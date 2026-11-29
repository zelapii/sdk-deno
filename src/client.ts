import { ZelAIError } from "./errors.ts";
import { parseSSE } from "./stream.ts";
import type {
  AudioSpeechParams,
  AudioTranscriptionParams,
  AudioTranslationParams,
  ChatCompletion,
  ChatCompletionChunk,
  ChatCompletionCreateParams,
  ImageEditParams,
  ImageGenerationParams,
  ModelList,
  RequestOptions,
  SystemOneCreateParams,
  VideoGenerationParams,
  ZelAIClientOptions,
} from "./types.ts";

/** Default ZelAI API base URL. */
export const DEFAULT_BASE_URL = "https://zelapi.eu.cc/v1";
/** Default request timeout in milliseconds. */
export const DEFAULT_TIMEOUT_MS = 60_000;

/** ZelAI API client for Deno/TypeScript. */
export class ZelAI {
  /** API key used for authenticated requests. */
  readonly apiKey?: string;
  /** Normalized base URL for API requests. */
  readonly baseURL: string;
  /** Default timeout in milliseconds. */
  readonly timeoutMs: number;
  /** Fetch implementation used by the client. */
  readonly fetchImpl: typeof fetch;
  /** Default headers included in every request. */
  readonly defaultHeaders: Record<string, string>;

  /** Models API resource. */
  readonly models: ModelsResource;
  /** Chat API resource. */
  readonly chat: ChatResource;
  /** Responses API resource. */
  readonly responses: ResponsesResource;
  /** Messages API resource. */
  readonly messages: MessagesResource;
  /** System One API resource. */
  readonly systemOne: SystemOneResource;
  /** Images API resource. */
  readonly images: ImagesResource;
  /** Videos API resource. */
  readonly videos: VideosResource;
  /** Audio API resource. */
  readonly audio: AudioResource;

  /** Creates a new ZelAI client. */
  constructor(options: ZelAIClientOptions = {}) {
    this.apiKey = options.apiKey ?? readEnvApiKey();
    this.baseURL = normalizeBaseURL(options.baseURL ?? DEFAULT_BASE_URL);
    this.timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
    this.fetchImpl = options.fetch ?? globalThis.fetch;
    if (!this.fetchImpl) throw new ZelAIError("No fetch implementation found.");
    this.defaultHeaders = { ...options.defaultHeaders };

    this.models = new ModelsResource(this);
    this.chat = new ChatResource(this);
    this.responses = new ResponsesResource(this);
    this.messages = new MessagesResource(this);
    this.systemOne = new SystemOneResource(this);
    this.images = new ImagesResource(this);
    this.videos = new VideosResource(this);
    this.audio = new AudioResource(this);
  }

  /** Sends a request to the ZelAI API and returns parsed response data. */
  async request<T>(path: string, init: {
    /** HTTP method. */
    method?: string;
    /** Request body, JSON-serialized when provided. */
    body?: unknown;
    /** Query parameters. */
    query?: Record<string, string | number | boolean | undefined>;
    /** Additional headers. */
    headers?: Record<string, string>;
    /** Abort signal. */
    signal?: AbortSignal;
    /** Per-request timeout in milliseconds. */
    timeoutMs?: number;
    /** Return raw Response instead of parsed body. */
    raw?: boolean;
  } = {}): Promise<T> {
    const url = buildURL(this.baseURL, path, init.query);
    const headers: Record<string, string> = {
      Accept: "application/json",
      ...this.defaultHeaders,
      ...init.headers,
    };
    if (this.apiKey) headers.Authorization = `Bearer ${this.apiKey}`;
    const hasBody = init.body !== undefined;
    if (hasBody && !hasHeader(headers, "content-type")) headers["Content-Type"] = "application/json";

    const { signal, cleanup } = mergeSignals(init.signal, init.timeoutMs ?? this.timeoutMs);
    try {
      const response = await this.fetchImpl(url, {
        method: init.method ?? (hasBody ? "POST" : "GET"),
        headers,
        body: hasBody ? JSON.stringify(init.body) : undefined,
        signal,
      });
      if (!response.ok) throw ZelAIError.fromResponse(response.status, await safeBody(response), response.headers);
      if (init.raw) return response as T;
      if (response.status === 204) return undefined as T;
      return await parseResponseBody<T>(response);
    } catch (err) {
      throw toZelAIError(err);
    } finally {
      cleanup();
    }
  }

  /** Sends a streaming request and returns an SSE async generator. */
  async requestStream<T>(path: string, init: {
    /** Request body, JSON-serialized when provided. */
    body?: unknown;
    /** Additional headers. */
    headers?: Record<string, string>;
    /** Abort signal. */
    signal?: AbortSignal;
    /** Per-request timeout in milliseconds. */
    timeoutMs?: number;
  } = {}): Promise<AsyncGenerator<T>> {
    const response = await this.request<Response>(path, {
      method: "POST",
      body: init.body,
      headers: { Accept: "text/event-stream", ...init.headers },
      signal: init.signal,
      timeoutMs: init.timeoutMs,
      raw: true,
    });
    return parseSSE<T>(response);
  }
}

/** Resource for model catalog endpoints. */
export class ModelsResource {
  /** Creates the resource. */
  constructor(private readonly client: ZelAI) {}
  /** Lists available models. */
  list(options?: RequestOptions): Promise<ModelList> {
    return this.client.request<ModelList>("/models", { method: "GET", ...options });
  }
  /** Retrieves a model by ID. */
  retrieve(model: string, options?: RequestOptions): Promise<unknown> {
    return this.client.request(`/models/${encodeURIComponent(model)}`, { method: "GET", ...options });
  }
}

/** Resource for chat completion endpoints. */
export class ChatCompletionsResource {
  /** Creates the resource. */
  constructor(private readonly client: ZelAI) {}
  /** Creates a streaming chat completion. */
  create(params: ChatCompletionCreateParams & { stream: true }, options?: RequestOptions): Promise<AsyncGenerator<ChatCompletionChunk>>;
  /** Creates a non-streaming chat completion. */
  create(params: ChatCompletionCreateParams & { stream?: false }, options?: RequestOptions): Promise<ChatCompletion>;
  /** Creates a chat completion. */
  create(params: ChatCompletionCreateParams, options?: RequestOptions): Promise<ChatCompletion | AsyncGenerator<ChatCompletionChunk>>;
  create(params: ChatCompletionCreateParams, options?: RequestOptions) {
    if (params.stream) return this.client.requestStream<ChatCompletionChunk>("/chat/completions", { body: params, ...options });
    return this.client.request<ChatCompletion>("/chat/completions", { method: "POST", body: params, ...options });
  }
}

/** Resource for chat endpoints. */
export class ChatResource {
  /** Chat completions resource. */
  readonly completions: ChatCompletionsResource;
  /** Creates a chat resource. */
  constructor(client: ZelAI) { this.completions = new ChatCompletionsResource(client); }
}

/** Resource for responses endpoints. */
export class ResponsesResource {
  /** Creates the resource. */
  constructor(private readonly client: ZelAI) {}
  /** Creates a response. */
  create(params: Record<string, unknown>, options?: RequestOptions): Promise<unknown> {
    return this.client.request("/responses", { method: "POST", body: params, ...options });
  }
}

/** Resource for messages endpoints. */
export class MessagesResource {
  /** Creates the resource. */
  constructor(private readonly client: ZelAI) {}
  /** Creates a message. */
  create(params: Record<string, unknown>, options?: RequestOptions): Promise<unknown> {
    return this.client.request("/messages", { method: "POST", body: params, ...options });
  }
}

/** Resource for System One endpoints. */
export class SystemOneResource {
  /** Creates the resource. */
  constructor(private readonly client: ZelAI) {}
  /** Creates a System One decision response. */
  create(params: SystemOneCreateParams, options?: RequestOptions): Promise<unknown> {
    return this.client.request("/systemone", { method: "POST", body: params, ...options });
  }
}

/** Resource for image endpoints. */
export class ImagesResource {
  /** Creates the resource. */
  constructor(private readonly client: ZelAI) {}
  /** Generates an image. */
  generate(params: ImageGenerationParams, options?: RequestOptions): Promise<unknown> {
    return this.client.request("/images/generations", { method: "POST", body: params, ...options });
  }
  /** Edits an image. */
  edit(params: ImageEditParams, options?: RequestOptions): Promise<unknown> {
    return this.client.request("/images/edits", { method: "POST", body: params, ...options });
  }
}

/** Resource for video endpoints. */
export class VideosResource {
  /** Creates the resource. */
  constructor(private readonly client: ZelAI) {}
  /** Generates a video. */
  generate(params: VideoGenerationParams, options?: RequestOptions): Promise<unknown> {
    return this.client.request("/videos/generations", { method: "POST", body: params, ...options });
  }
}

/** Resource for audio endpoints. */
export class AudioResource {
  /** Speech generation resource. */
  readonly speech: AudioSpeechResource;
  /** Audio transcription resource. */
  readonly transcriptions: AudioTranscriptionsResource;
  /** Audio translation resource. */
  readonly translations: AudioTranslationsResource;
  /** Creates an audio resource. */
  constructor(client: ZelAI) {
    this.speech = new AudioSpeechResource(client);
    this.transcriptions = new AudioTranscriptionsResource(client);
    this.translations = new AudioTranslationsResource(client);
  }
}

/** Resource for speech synthesis. */
export class AudioSpeechResource {
  /** Creates the resource. */
  constructor(private readonly client: ZelAI) {}
  /** Generates speech audio and returns an ArrayBuffer. */
  async create(params: AudioSpeechParams, options?: RequestOptions): Promise<ArrayBuffer> {
    const response = await this.client.request<Response>("/audio/speech", { method: "POST", body: params, raw: true, ...options });
    try { return await response.arrayBuffer(); }
    catch (err) { throw toZelAIError(err, "Failed to read audio response"); }
  }
}

/** Resource for audio transcriptions. */
export class AudioTranscriptionsResource {
  /** Creates the resource. */
  constructor(private readonly client: ZelAI) {}
  /** Creates an audio transcription. */
  create(params: AudioTranscriptionParams, options?: RequestOptions): Promise<unknown> {
    return this.client.request("/audio/transcriptions", { method: "POST", body: params, ...options });
  }
}

/** Resource for audio translations. */
export class AudioTranslationsResource {
  /** Creates the resource. */
  constructor(private readonly client: ZelAI) {}
  /** Creates an audio translation. */
  create(params: AudioTranslationParams, options?: RequestOptions): Promise<unknown> {
    return this.client.request("/audio/translations", { method: "POST", body: params, ...options });
  }
}

function normalizeBaseURL(baseURL: string): string { return baseURL.replace(/\/+$/, ""); }

function buildURL(baseURL: string, path: string, query?: Record<string, string | number | boolean | undefined>): string {
  const url = new URL(baseURL + (path.startsWith("/") ? path : `/${path}`));
  if (query) for (const [k, v] of Object.entries(query)) if (v !== undefined) url.searchParams.set(k, String(v));
  return url.toString();
}

function hasHeader(headers: Record<string, string>, name: string): boolean {
  const lower = name.toLowerCase();
  return Object.keys(headers).some((k) => k.toLowerCase() === lower);
}

async function safeBody(response: Response): Promise<unknown> {
  const ct = response.headers.get("content-type") || "";
  if (ct.includes("application/json")) { try { return await response.json(); } catch { return await safeText(response); } }
  return await safeText(response);
}

async function safeText(response: Response): Promise<string | undefined> {
  try { return await response.text(); } catch { return undefined; }
}

async function parseResponseBody<T>(response: Response): Promise<T> {
  const ct = response.headers.get("content-type") || "";
  if (ct.includes("application/json")) {
    try { return await response.json() as T; }
    catch (err) { throw new ZelAIError("Failed to parse JSON response", { status: response.status, headers: response.headers, cause: err }); }
  }
  try { return await response.text() as T; }
  catch (err) { throw new ZelAIError("Failed to read response body", { status: response.status, headers: response.headers, cause: err }); }
}

function mergeSignals(signal: AbortSignal | undefined, timeoutMs: number): { signal: AbortSignal; cleanup: () => void } {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(new Error("timeout")), timeoutMs);
  const onAbort = () => controller.abort(signal?.reason);
  if (signal) {
    if (signal.aborted) controller.abort(signal.reason);
    else signal.addEventListener("abort", onAbort, { once: true });
  }
  return { signal: controller.signal, cleanup: () => { clearTimeout(timeout); signal?.removeEventListener("abort", onAbort); } };
}

function isAbortError(err: unknown): boolean { return err instanceof Error && (err.name === "AbortError" || err.message === "timeout"); }

function toZelAIError(err: unknown, fallback = "Request failed"): ZelAIError {
  if (err instanceof ZelAIError) return err;
  if (isAbortError(err)) return new ZelAIError("Request timed out or was aborted", { cause: err });
  return new ZelAIError(err instanceof Error ? err.message : fallback, { cause: err });
}

function readEnvApiKey(): string | undefined {
  try { return Deno.env.get("ZELAI_API_KEY") ?? undefined; } catch { return undefined; }
}
