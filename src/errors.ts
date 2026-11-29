import type { ZelAIErrorBody } from "./types.ts";

/** Error thrown by the ZelAI SDK for API, transport, timeout, and parse failures. */
export class ZelAIError extends Error {
  /** HTTP status code, when available. */
  readonly status?: number;
  /** API error code, when available. */
  readonly code?: string;
  /** API error type, when available. */
  readonly type?: string;
  /** URL for obtaining/configuring an API key, when provided by API. */
  readonly apiKeyUrl?: string;
  /** Retry delay in seconds, when provided by API or Retry-After header. */
  readonly retryAfter?: number;
  /** Additional API error details. */
  readonly details?: Record<string, unknown>;
  /** Response headers associated with the error. */
  readonly headers?: Headers;
  /** Raw response body or payload associated with the error. */
  readonly body?: unknown;

  /** Creates a ZelAIError. */
  constructor(message: string, init: {
    /** HTTP status code. */
    status?: number;
    /** API error code. */
    code?: string;
    /** API error type. */
    type?: string;
    /** API key URL. */
    apiKeyUrl?: string;
    /** Retry delay in seconds. */
    retryAfter?: number;
    /** Additional error details. */
    details?: Record<string, unknown>;
    /** Response headers. */
    headers?: Headers;
    /** Raw response body. */
    body?: unknown;
    /** Underlying cause. */
    cause?: unknown;
  } = {}) {
    super(message, init.cause ? { cause: init.cause } : undefined);
    this.name = "ZelAIError";
    this.status = init.status;
    this.code = init.code;
    this.type = init.type;
    this.apiKeyUrl = init.apiKeyUrl;
    this.retryAfter = init.retryAfter;
    this.details = init.details;
    this.headers = init.headers;
    this.body = init.body;
  }

  /** Builds a ZelAIError from an HTTP error response. */
  static fromResponse(status: number, body: unknown, headers: Headers): ZelAIError {
    const err = (body as ZelAIErrorBody | undefined)?.error;
    const retryAfterHeader = headers.get("retry-after");
    const retryAfter = err?.retry_after ?? (retryAfterHeader ? Number(retryAfterHeader) : undefined);
    const message = err?.message || `ZelAI API request failed with status ${status}`;
    return new ZelAIError(message, {
      status,
      code: err?.code,
      type: err?.type,
      apiKeyUrl: err?.api_key_url,
      retryAfter: Number.isFinite(retryAfter) ? retryAfter : undefined,
      details: err?.details,
      headers,
      body,
    });
  }
}
