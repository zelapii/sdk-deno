/** A JSON-compatible value. */
export type JsonValue = string | number | boolean | null | JsonObject | JsonValue[];
/** A JSON object with string keys and JSON-compatible values. */
export interface JsonObject {
  /** Property value. */
  [key: string]: JsonValue | undefined;
}

/** Per-request options supported by SDK methods. */
export interface RequestOptions {
  /** Abort signal for cancelling the request. */
  signal?: AbortSignal;
  /** Additional request headers. */
  headers?: Record<string, string>;
  /** Request timeout in milliseconds. */
  /** Default timeout in milliseconds. */
  timeoutMs?: number;
}

/** Configuration options for creating a ZelAI client. */
export interface ZelAIClientOptions {
  /** API key; defaults to ZELAI_API_KEY env var when available. */
  apiKey?: string;
  /** Base API URL, defaults to https://zelapi.eu.cc/v1. */
  baseURL?: string;
  /** Default timeout in milliseconds. */
  timeoutMs?: number;
  /** Custom fetch implementation. */
  fetch?: typeof fetch;
  /** Default headers sent with every request. */
  defaultHeaders?: Record<string, string>;
}

/** Pricing information for a model, when provided by the API. */
export interface ModelPricing {
  /** Input token price. */
  input?: number;
  /** Output token price. */
  output?: number;
  /** Cached token price. */
  cached?: number;
  /** Reasoning token price. */
  reasoning?: number;
  /** Cache creation price. */
  cache_creation?: number;
  /** Additional properties. */
  [key: string]: number | undefined;
}

/** A model returned by the ZelAI models API. */
export interface Model {
  /** Model identifier. */
  id: string;
  /** Object type. */
  object: "model";
  /** Unix creation timestamp. */
  created?: number;
  /** Model owner identifier. */
  owned_by?: string;
  /** Whether the model requires an API key. */
  requires_api_key?: boolean;
  /** Whether the model is flagged as flagship. */
  flagship?: boolean;
  /** Model pricing information. */
  pricing?: ModelPricing;
  /** Maximum context window size. */
  context_window?: number;
  /** Additional properties. */
  [key: string]: unknown;
}

/** List response for models. */
export interface ModelList {
  /** Object type. */
  object: "list";
  /** Models returned by the API. */
  data: Model[];
}

/** Role of a chat message author. */
export type ChatRole = "system" | "user" | "assistant" | "tool" | "developer";

/** A chat message used in chat completion requests/responses. */
export interface ChatMessage {
  /** Role of the message author. */
  role: ChatRole;
  /** Message content. */
  content: string | null | Array<Record<string, unknown>>;
  /** Optional participant name. */
  name?: string;
  /** Tool call identifier for tool messages. */
  tool_call_id?: string;
  /** Tool calls emitted by the assistant. */
  tool_calls?: Array<Record<string, unknown>>;
  /** Additional properties. */
  [key: string]: unknown;
}

/** Parameters for creating a chat completion. */
export interface ChatCompletionCreateParams {
  /** Model identifier. */
  model: string;
  /** Messages to send to the model. */
  messages: ChatMessage[];
  /** Whether to stream the response as SSE. */
  stream?: boolean;
  /** Sampling temperature. */
  temperature?: number;
  /** Nucleus sampling probability. */
  top_p?: number;
  /** Maximum tokens to generate. */
  max_tokens?: number;
  /** Tool definitions available to the model. */
  tools?: Array<Record<string, unknown>>;
  /** Tool selection strategy. */
  tool_choice?: unknown;
  /** Requested response format. */
  response_format?: unknown;
  /** Stop sequence(s). */
  stop?: string | string[];
  /** Additional properties. */
  [key: string]: unknown;
}

/** A single choice in a chat completion response. */
export interface ChatCompletionChoice {
  /** Choice index. */
  index: number;
  /** Completed message for non-streaming responses. */
  message?: ChatMessage;
  /** Incremental message delta for streaming responses. */
  delta?: Partial<ChatMessage> & { content?: string | null };
  /** Reason the model stopped generating. */
  finish_reason?: string | null;
  /** Log probability information, when provided. */
  logprobs?: unknown;
  /** Additional properties. */
  [key: string]: unknown;
}

/** A chat completion response. */
export interface ChatCompletion {
  /** Model identifier. */
  id?: string;
  /** Object type. */
  object?: string;
  /** Unix creation timestamp. */
  created?: number;
  /** Model identifier. */
  model?: string;
  /** Generated choices. */
  choices: ChatCompletionChoice[];
  /** Token usage information, when provided. */
  usage?: Record<string, unknown>;
  /** Additional properties. */
  [key: string]: unknown;
}

/** A streamed chat completion chunk. */
export interface ChatCompletionChunk extends ChatCompletion {
  /** Object type. */
  object: "chat.completion.chunk" | string;
}

/** Standard ZelAI/OpenAI-style error response body. */
export interface ZelAIErrorBody {
  /** Error payload. */
  error?: {
    /** Error type or question type. */
    type?: string;
    /** Error code. */
    code?: string;
    /** Completed message for non-streaming responses. */
    message?: string;
    /** URL for obtaining/configuring an API key. */
    api_key_url?: string;
    /** Retry delay in seconds. */
    retry_after?: number;
    /** Additional error details. */
    details?: Record<string, unknown>;
    /** Additional properties. */
    [key: string]: unknown;
  };
  /** Additional properties. */
  [key: string]: unknown;
}

/** Question definition for System One requests. */
export interface SystemOneQuestion {
  /** Error type or question type. */
  type: "noul" | "choice" | "score";
  /** Instructions for the question. */
  instructions: string;
  /** Evaluation criteria. */
  criteria: Record<string, string> | string[];
}

/** Parameters for creating a System One request. */
export interface SystemOneCreateParams {
  /** Model identifier. */
  model: string;
  /** State/context to evaluate. */
  state: string;
  /** Questions to evaluate. */
  questions: Record<string, SystemOneQuestion>;
  /** Additional properties. */
  [key: string]: unknown;
}

/** Parameters for image generation. */
export interface ImageGenerationParams {
  /** Model identifier. */
  model: string;
  /** Prompt describing the desired output. */
  prompt: string;
  /** Output size. */
  size?: string;
  /** Output quality. */
  quality?: string;
  /** Number of outputs to generate. */
  n?: number;
  /** Additional properties. */
  [key: string]: unknown;
}

/** Parameters for image editing. */
export interface ImageEditParams {
  /** Model identifier. */
  model: string;
  /** Input image data/URL as accepted by API. */
  image: string;
  /** Prompt describing the desired output. */
  prompt: string;
  /** Additional properties. */
  [key: string]: unknown;
}

/** Parameters for video generation. */
export interface VideoGenerationParams {
  /** Model identifier. */
  model: string;
  /** Prompt describing the desired output. */
  prompt: string;
  /** Video duration in seconds. */
  duration?: number;
  /** Additional properties. */
  [key: string]: unknown;
}

/** Parameters for text-to-speech audio generation. */
export interface AudioSpeechParams {
  /** Model identifier. */
  model: string;
  /** Input token price. */
  input: string;
  /** Voice identifier. */
  voice: string;
  /** Requested response format. */
  response_format?: string;
  /** Additional properties. */
  [key: string]: unknown;
}

/** Parameters for audio transcription. */
export interface AudioTranscriptionParams {
  /** Model identifier. */
  model: string;
  /** Input file data/URL as accepted by API. */
  file: string;
  /** Additional properties. */
  [key: string]: unknown;
}

/** Parameters for audio translation. */
export interface AudioTranslationParams {
  /** Model identifier. */
  model: string;
  /** Input file data/URL as accepted by API. */
  file: string;
  /** Additional properties. */
  [key: string]: unknown;
}
