import { ZelAIError } from "../lib/errors.ts";
import { parseSSE } from "../lib/stream.ts";
import type {
  AccountCredit, AccountKey, AccountKeyCreateParams, AccountKeyList, AccountLogs,
  AccountTemplate, AccountTemplateCreateParams, AccountTemplateList,
  AudioSpeechParams, AudioTranscriptionParams, AudioTranslationParams,
  ChatCompletion, ChatCompletionChunk, ChatCompletionCreateParams,
  ImageEditParams, ImageGenerationParams, ModelList, RequestOptions,
  SystemOneCreateParams, VideoGenerationParams, ZelAIClientOptions,
} from "../models/types.ts";

/** Default ZelAI API base URL. */
export const DEFAULT_BASE_URL = "https://zelapi.web.id/v1";
/** Default request timeout in milliseconds. */
export const DEFAULT_TIMEOUT_MS = 60_000;

/** ZelAI API client for Deno/TypeScript. */
export class ZelAI {
  /** apiKey. */
  readonly apiKey?: string;
  /** baseURL. */
  readonly baseURL: string;
  /** timeoutMs. */
  readonly timeoutMs: number;
  /** fetchImpl. */
  readonly fetchImpl: typeof fetch;
  /** defaultHeaders. */
  readonly defaultHeaders: Record<string, string>;

  /** models. */
  readonly models: ModelsResource;
  /** chat. */
  readonly chat: ChatResource;
  /** responses. */
  readonly responses: ResponsesResource;
  /** messages. */
  readonly messages: MessagesResource;
  /** systemOne. */
  readonly systemOne: SystemOneResource;
  /** images. */
  readonly images: ImagesResource;
  /** videos. */
  readonly videos: VideosResource;
  /** audio. */
  readonly audio: AudioResource;
  /** account. */
  readonly account: AccountResource;

  /** Creates a new instance. */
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
    this.account = new AccountResource(this);
  }

  /** request. */
  async request<T>(path: string, init: {
    /** method. */
    method?: string; body?: unknown;
    /** query. */
    query?: Record<string, string | number | boolean | undefined>;
    /** headers. */
    headers?: Record<string, string>; signal?: AbortSignal; timeoutMs?: number; raw?: boolean;
  } = {}): Promise<T> {
    const url = buildURL(this.baseURL, path, init.query);
    const headers: Record<string, string> = { Accept: "application/json", ...this.defaultHeaders, ...init.headers };
    if (this.apiKey) headers.Authorization = `Bearer ${this.apiKey}`;
    const hasBody = init.body !== undefined;
    if (hasBody && !hasHeader(headers, "content-type")) headers["Content-Type"] = "application/json";
    const { signal, cleanup } = mergeSignals(init.signal, init.timeoutMs ?? this.timeoutMs);
    try {
      const response = await this.fetchImpl(url, {
        /** method. */
        method: init.method ?? (hasBody ? "POST" : "GET"),
        headers, body: hasBody ? JSON.stringify(init.body) : undefined, signal,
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

  /** requestStream. */
  async requestStream<T>(path: string, init: {
    /** body. */
    body?: unknown; headers?: Record<string, string>; signal?: AbortSignal; timeoutMs?: number;
  } = {}): Promise<AsyncGenerator<T>> {
    const response = await this.request<Response>(path, {
      /** method. */
      method: "POST", body: init.body, headers: { Accept: "text/event-stream", ...init.headers },
      /** signal. */
      signal: init.signal, timeoutMs: init.timeoutMs, raw: true,
    });
    return parseSSE<T>(response);
  }
}

/** ModelsResource. */
export class ModelsResource {
  /** Creates a new instance. */
  constructor(private readonly client: ZelAI) {}
  /** list. */
  list(options?: RequestOptions): Promise<ModelList> { return this.client.request<ModelList>("/models", { method: "GET", ...options }); }
  /** retrieve. */
  retrieve(model: string, options?: RequestOptions): Promise<unknown> { return this.client.request(`/models/${encodeURIComponent(model)}`, { method: "GET", ...options }); }
}

/** ChatCompletionsResource. */
export class ChatCompletionsResource {
  /** Creates a new instance. */
  constructor(private readonly client: ZelAI) {}
  /** create. */
  create(params: ChatCompletionCreateParams & { stream: true }, options?: RequestOptions): Promise<AsyncGenerator<ChatCompletionChunk>>;
  /** create. */
  create(params: ChatCompletionCreateParams & { stream?: false }, options?: RequestOptions): Promise<ChatCompletion>;
  /** create. */
  create(params: ChatCompletionCreateParams, options?: RequestOptions): Promise<ChatCompletion | AsyncGenerator<ChatCompletionChunk>>;
  /** create. */
  create(params: ChatCompletionCreateParams, options?: RequestOptions) {
    if (params.stream) return this.client.requestStream<ChatCompletionChunk>("/chat/completions", { body: params, ...options });
    return this.client.request<ChatCompletion>("/chat/completions", { method: "POST", body: params, ...options });
  }
}

/** ChatResource. */
export class ChatResource {
  /** readonly. */
  /** completions. */
  readonly completions: ChatCompletionsResource;
  /** Creates a new instance. */
  constructor(client: ZelAI) { this.completions = new ChatCompletionsResource(client); }
}
/** ResponsesResource. */
export class ResponsesResource {
  /** Creates a new instance. */
  constructor(private readonly client: ZelAI) {}
  /** create. */
  create(params: Record<string, unknown>, options?: RequestOptions): Promise<unknown> { return this.client.request("/responses", { method: "POST", body: params, ...options }); }
}
/** MessagesResource. */
export class MessagesResource {
  /** Creates a new instance. */
  constructor(private readonly client: ZelAI) {}
  /** create. */
  create(params: Record<string, unknown>, options?: RequestOptions): Promise<unknown> { return this.client.request("/messages", { method: "POST", body: params, ...options }); }
}
/** SystemOneResource. */
export class SystemOneResource {
  /** Creates a new instance. */
  constructor(private readonly client: ZelAI) {}
  /** create. */
  create(params: SystemOneCreateParams, options?: RequestOptions): Promise<unknown> { return this.client.request("/systemone", { method: "POST", body: params, ...options }); }
}
/** ImagesResource. */
export class ImagesResource {
  /** Creates a new instance. */
  constructor(private readonly client: ZelAI) {}
  /** generate. */
  generate(params: ImageGenerationParams, options?: RequestOptions): Promise<unknown> { return this.client.request("/images/generations", { method: "POST", body: params, ...options }); }
  /** edit. */
  edit(params: ImageEditParams, options?: RequestOptions): Promise<unknown> { return this.client.request("/images/edits", { method: "POST", body: params, ...options }); }
}
/** VideosResource. */
export class VideosResource {
  /** Creates a new instance. */
  constructor(private readonly client: ZelAI) {}
  /** generate. */
  generate(params: VideoGenerationParams, options?: RequestOptions): Promise<unknown> { return this.client.request("/videos/generations", { method: "POST", body: params, ...options }); }
}

/** AudioResource. */
export class AudioResource {
  /** speech. */
  /** speech. */
  readonly speech: AudioSpeechResource;
  /** transcriptions. */
  readonly transcriptions: AudioTranscriptionsResource;
  /** translations. */
  readonly translations: AudioTranslationsResource;
  /** Creates a new instance. */
  constructor(client: ZelAI) { this.speech = new AudioSpeechResource(client); this.transcriptions = new AudioTranscriptionsResource(client); this.translations = new AudioTranslationsResource(client); }
}
/** AudioSpeechResource. */
export class AudioSpeechResource {
  /** Creates a new instance. */
  constructor(private readonly client: ZelAI) {}
  /** create. */
  async create(params: AudioSpeechParams, options?: RequestOptions): Promise<ArrayBuffer> {
    const response = await this.client.request<Response>("/audio/speech", { method: "POST", body: params, raw: true, ...options });
    try { return await response.arrayBuffer(); } catch (err) { throw toZelAIError(err, "Failed to read audio response"); }
  }
}
/** AudioTranscriptionsResource. */
export class AudioTranscriptionsResource {
  /** Creates a new instance. */
  constructor(private readonly client: ZelAI) {}
  /** create. */
  create(params: AudioTranscriptionParams, options?: RequestOptions): Promise<unknown> { return this.client.request("/audio/transcriptions", { method: "POST", body: params, ...options }); }
}
/** AudioTranslationsResource. */
export class AudioTranslationsResource {
  /** Creates a new instance. */
  constructor(private readonly client: ZelAI) {}
  /** create. */
  create(params: AudioTranslationParams, options?: RequestOptions): Promise<unknown> { return this.client.request("/audio/translations", { method: "POST", body: params, ...options }); }
}

/** AccountResource. */
export class AccountResource {
  /** keys. */
  readonly keys: AccountKeysResource;
  /** templates. */
  readonly templates: AccountTemplatesResource;
  /** Creates a new instance. */
  constructor(private readonly client: ZelAI) { this.keys = new AccountKeysResource(client); this.templates = new AccountTemplatesResource(client); }
  /** credit. */
  credit(query?: { limit?: number }, options?: RequestOptions): Promise<AccountCredit> { return this.client.request<AccountCredit>("/account/credit", { method: "GET", query: query as any, ...options }); }
  /** logs. */
  logs(query?: { days?: number; limit?: number; offset?: number; model?: string; status?: string; sort?: string; order?: string }, options?: RequestOptions): Promise<AccountLogs> { return this.client.request<AccountLogs>("/account/logs", { method: "GET", query: query as any, ...options }); }
}
/** AccountKeysResource. */
export class AccountKeysResource {
  /** Creates a new instance. */
  constructor(private readonly client: ZelAI) {}
  /** create. */
  create(params: AccountKeyCreateParams, options?: RequestOptions): Promise<AccountKey> { return this.client.request<AccountKey>("/account/keys", { method: "POST", body: params, ...options }); }
  /** list. */
  list(query?: { workspace?: string }, options?: RequestOptions): Promise<AccountKeyList | AccountKey[]> { return this.client.request("/account/keys", { method: "GET", query: query as any, ...options }); }
  /** revoke. */
  revoke(id: string, options?: RequestOptions): Promise<unknown> { return this.client.request(`/account/keys/${encodeURIComponent(id)}`, { method: "DELETE", query: { action: "revoke" }, ...options }); }
  /** delete. */
  delete(id: string, options?: RequestOptions): Promise<unknown> { return this.client.request(`/account/keys/${encodeURIComponent(id)}`, { method: "DELETE", query: { action: "delete" }, ...options }); }
}
/** AccountTemplatesResource. */
export class AccountTemplatesResource {
  /** Creates a new instance. */
  constructor(private readonly client: ZelAI) {}
  /** create. */
  create(params: AccountTemplateCreateParams, options?: RequestOptions): Promise<AccountTemplate> { return this.client.request<AccountTemplate>("/account/templates", { method: "POST", body: params, ...options }); }
  /** list. */
  list(options?: RequestOptions): Promise<AccountTemplateList | AccountTemplate[]> { return this.client.request("/account/templates", { method: "GET", ...options }); }
}

function normalizeBaseURL(baseURL: string): string { return baseURL.replace(/\/+$/, ""); }
function buildURL(baseURL: string, path: string, query?: Record<string, string | number | boolean | undefined>): string {
  const url = new URL(baseURL + (path.startsWith("/") ? path : `/${path}`));
  if (query) for (const [k, v] of Object.entries(query)) if (v !== undefined) url.searchParams.set(k, String(v));
  return url.toString();
}
function hasHeader(headers: Record<string, string>, name: string): boolean { const lower = name.toLowerCase(); return Object.keys(headers).some((k) => k.toLowerCase() === lower); }
async function safeBody(response: Response): Promise<unknown> {
  const ct = response.headers.get("content-type") || "";
  if (ct.includes("application/json")) { try { return await response.json(); } catch { return await safeText(response); } }
  return await safeText(response);
}
async function safeText(response: Response): Promise<string | undefined> { try { return await response.text(); } catch { return undefined; } }
async function parseResponseBody<T>(response: Response): Promise<T> {
  const ct = response.headers.get("content-type") || "";
  if (ct.includes("application/json")) {
    try { return await response.json() as T; } catch (err) { throw new ZelAIError("Failed to parse JSON response", { status: response.status, headers: response.headers, cause: err }); }
  }
  try { return await response.text() as T; } catch (err) { throw new ZelAIError("Failed to read response body", { status: response.status, headers: response.headers, cause: err }); }
}
function mergeSignals(signal: AbortSignal | undefined, timeoutMs: number): { signal: AbortSignal; cleanup: () => void } {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(new Error("timeout")), timeoutMs);
  const onAbort = () => controller.abort(signal?.reason);
  if (signal) { if (signal.aborted) controller.abort(signal.reason); else signal.addEventListener("abort", onAbort, { once: true }); }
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
