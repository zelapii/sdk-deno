/** A JSON-compatible value. */
export type JsonValue = string | number | boolean | null | JsonObject | JsonValue[];
/** A JSON object with string keys and JSON-compatible values. */
export interface JsonObject {
  /** Additional properties. */
  [key: string]: JsonValue | undefined;
}

/** Per-request options supported by SDK methods. */
export interface RequestOptions {
  /** signal. */
  signal?: AbortSignal;
  /** headers. */
  headers?: Record<string, string>;
  /** timeoutMs. */
  timeoutMs?: number;
}

/** Configuration options for creating a ZelAI client. */
export interface ZelAIClientOptions {
  /** apiKey. */
  apiKey?: string;
  /** baseURL. */
  baseURL?: string;
  /** timeoutMs. */
  timeoutMs?: number;
  /** fetch. */
  fetch?: typeof fetch;
  /** defaultHeaders. */
  defaultHeaders?: Record<string, string>;
}

/** ModelPricing type. */
export interface ModelPricing {
  /** input. */
  /** input. */
  input?: number;
  /** output. */
  output?: number;
  /** cached. */
  cached?: number;
  /** reasoning. */
  reasoning?: number;
  /** cache_creation. */
  cache_creation?: number;
  /** Additional properties. */
  [key: string]: number | undefined;
}

/** Model type. */
export interface Model {
  /** id. */
  id: string;
  /** object. */
  object: "model";
  /** created. */
  created?: number;
  /** owned_by. */
  owned_by?: string;
  /** requires_api_key. */
  requires_api_key?: boolean;
  /** flagship. */
  flagship?: boolean;
  /** pricing. */
  pricing?: ModelPricing;
  /** context_window. */
  context_window?: number;
  /** Additional properties. */
  [key: string]: unknown;
}

/** ModelList type. */
export interface ModelList {
  /** object. */
  object: "list";
  /** data. */
  data: Model[];
}

/** ChatRole type. */
export type ChatRole = "system" | "user" | "assistant" | "tool" | "developer";
/** ChatMessage type. */
export interface ChatMessage {
  /** role. */
  role: ChatRole;
  /** content. */
  content: string | null | Array<Record<string, unknown>>;
  /** name. */
  name?: string;
  /** tool_call_id. */
  tool_call_id?: string;
  /** tool_calls. */
  tool_calls?: Array<Record<string, unknown>>;
  /** Additional properties. */
  [key: string]: unknown;
}

/** ChatCompletionCreateParams type. */
export interface ChatCompletionCreateParams {
  /** model. */
  model: string;
  /** messages. */
  messages: ChatMessage[];
  /** stream. */
  stream?: boolean;
  /** temperature. */
  temperature?: number;
  /** top_p. */
  top_p?: number;
  /** max_tokens. */
  max_tokens?: number;
  /** tools. */
  tools?: Array<Record<string, unknown>>;
  /** tool_choice. */
  tool_choice?: unknown;
  /** response_format. */
  response_format?: unknown;
  /** stop. */
  stop?: string | string[];
  /** Additional properties. */
  [key: string]: unknown;
}

/** ChatCompletionChoice type. */
export interface ChatCompletionChoice {
  /** index. */
  index: number;
  /** message. */
  message?: ChatMessage;
  /** delta. */
  delta?: Partial<ChatMessage> & { content?: string | null };
  /** finish_reason. */
  finish_reason?: string | null;
  /** logprobs. */
  logprobs?: unknown;
  /** Additional properties. */
  [key: string]: unknown;
}

/** ChatCompletion type. */
export interface ChatCompletion {
  /** id. */
  /** id. */
  id?: string;
  /** object. */
  object?: string;
  /** created. */
  created?: number;
  /** model. */
  model?: string;
  /** choices. */
  choices: ChatCompletionChoice[];
  /** usage. */
  usage?: Record<string, unknown>;
  /** Additional properties. */
  [key: string]: unknown;
}

/** ChatCompletionChunk type. */
export interface ChatCompletionChunk extends ChatCompletion {
  /** object. */
  object: "chat.completion.chunk" | string;
}

/** ZelAIErrorBody type. */
export interface ZelAIErrorBody {
  /** error. */
  error?: {
    /** type. */
    /** type. */
    type?: string;
    /** code. */
    code?: string;
    /** message. */
    message?: string;
    /** api_key_url. */
    api_key_url?: string;
    /** retry_after. */
    retry_after?: number;
    /** details. */
    details?: Record<string, unknown>;
    /** Additional properties. */
    [key: string]: unknown;
  };
  /** Additional properties. */
  [key: string]: unknown;
}

/** SystemOneQuestion type. */
export interface SystemOneQuestion {
  /** type. */
  type: "noul" | "choice" | "score";
  /** instructions. */
  instructions: string;
  /** criteria. */
  criteria: Record<string, string> | string[];
}
/** SystemOneCreateParams type. */
export interface SystemOneCreateParams {
  /** model. */
  model: string;
  /** state. */
  state: string;
  /** questions. */
  questions: Record<string, SystemOneQuestion>;
  /** Additional properties. */
  [key: string]: unknown;
}

/** ImageGenerationParams type. */
export interface ImageGenerationParams {
  /** model. */
  model: string;
  /** prompt. */
  prompt: string;
  /** size. */
  size?: string;
  /** quality. */
  quality?: string;
  /** n. */
  n?: number;
  /** Additional properties. */
  [key: string]: unknown;
}
/** ImageEditParams type. */
export interface ImageEditParams {
  /** model. */
  model: string;
  /** image. */
  image: string;
  /** prompt. */
  prompt: string;
  /** Additional properties. */
  [key: string]: unknown;
}
/** VideoGenerationParams type. */
export interface VideoGenerationParams {
  /** model. */
  model: string;
  /** prompt. */
  prompt: string;
  /** duration. */
  duration?: number;
  /** Additional properties. */
  [key: string]: unknown;
}
/** AudioSpeechParams type. */
export interface AudioSpeechParams {
  /** model. */
  model: string;
  /** input. */
  input: string;
  /** voice. */
  voice: string;
  /** response_format. */
  response_format?: string;
  /** Additional properties. */
  [key: string]: unknown;
}
/** AudioTranscriptionParams type. */
export interface AudioTranscriptionParams {
  /** model. */
  model: string;
  /** file. */
  file: string;
  /** Additional properties. */
  [key: string]: unknown;
}
/** AudioTranslationParams type. */
export interface AudioTranslationParams {
  /** model. */
  model: string;
  /** file. */
  file: string;
  /** Additional properties. */
  [key: string]: unknown;
}

/** AccountKeyCreateParams type. */
export interface AccountKeyCreateParams {
  /** name. */
  name: string;
  /** permission. */
  permission?: "full" | "read" | string;
  /** expiresAt. */
  expiresAt?: string;
  /** workspace. */
  workspace?: string;
  /** Additional properties. */
  [key: string]: unknown;
}
/** AccountKey type. */
export interface AccountKey {
  /** id. */
  id?: string;
  /** name. */
  name?: string;
  /** key. */
  key?: string;
  /** permission. */
  permission?: string;
  /** expiresAt. */
  expiresAt?: string | null;
  /** workspace. */
  workspace?: string;
  /** createdAt. */
  createdAt?: string;
  /** Additional properties. */
  [key: string]: unknown;
}
/** AccountKeyList type. */
export interface AccountKeyList {
  /** data. */
  data?: AccountKey[];
  /** keys. */
  keys?: AccountKey[];
  /** Additional properties. */
  [key: string]: unknown;
}
/** AccountCredit type. */
export interface AccountCredit {
  /** balance. */
  balance?: number;
  /** currency. */
  currency?: string;
  /** ledger. */
  ledger?: Array<Record<string, unknown>>;
  /** Additional properties. */
  [key: string]: unknown;
}
/** AccountLogItem type. */
export interface AccountLogItem {
  /** id. */
  id?: string;
  /** model. */
  model?: string;
  /** status. */
  status?: string;
  /** createdAt. */
  createdAt?: string;
  /** Additional properties. */
  [key: string]: unknown;
}
/** AccountLogs type. */
export interface AccountLogs {
  /** data. */
  data?: AccountLogItem[];
  /** logs. */
  logs?: AccountLogItem[];
  /** Additional properties. */
  [key: string]: unknown;
}
/** AccountTemplateCreateParams type. */
export interface AccountTemplateCreateParams {
  /** name. */
  name: string;
  /** description. */
  description?: string;
  /** instructions. */
  instructions?: string;
  /** template. */
  template?: string;
  /** Additional properties. */
  [key: string]: unknown;
}
/** AccountTemplate type. */
export interface AccountTemplate {
  /** id. */
  id?: string;
  /** name. */
  name?: string;
  /** description. */
  description?: string;
  /** instructions. */
  instructions?: string;
  /** template. */
  template?: string;
  /** Additional properties. */
  [key: string]: unknown;
}
/** AccountTemplateList type. */
export interface AccountTemplateList {
  /** data. */
  data?: AccountTemplate[];
  /** templates. */
  templates?: AccountTemplate[];
  /** Additional properties. */
  [key: string]: unknown;
}
