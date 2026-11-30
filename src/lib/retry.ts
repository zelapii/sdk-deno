import { ZelAIError } from "./errors.ts";

/** Options for retry behavior. */
export interface RetryOptions {
  /** Minimum attempts (at least 2). */
  attempts?: number;
  /** Base delay in milliseconds. */
  delayMs?: number;
  /** Maximum delay in milliseconds. */
  maxDelayMs?: number;
  /** Exponential backoff multiplier. */
  backoff?: number;
  /** Whether to randomize delay. */
  jitter?: boolean;
  /** Predicate deciding whether to retry. */
  shouldRetry?: (error: unknown, attempt: number) => boolean | Promise<boolean>;
  /** Callback before retry delay. */
  onRetry?: (error: unknown, attempt: number, delayMs: number) => void | Promise<void>;
}

/** Result returned by retry helpers. */
export interface RetryResult<T> {
  /** Successful value. */
  value: T;
  /** Attempts used. */
  attempts: number;
}

/** Retries a function with backoff. */
export async function withRetry<T>(fn: (attempt: number) => Promise<T> | T, options: RetryOptions = {}): Promise<T> {
  const attempts = Math.max(2, options.attempts ?? 2);
  let lastErr: unknown;
  for (let attempt = 1; attempt <= attempts; attempt++) {
    try {
      return await fn(attempt);
    } catch (err) {
      lastErr = err;
      const retryable = options.shouldRetry ? await options.shouldRetry(err, attempt) : defaultShouldRetry(err);
      if (attempt >= attempts || !retryable) throw err;
      const base = options.delayMs ?? 250;
      const max = options.maxDelayMs ?? 5000;
      const backoff = options.backoff ?? 2;
      let delay = Math.min(max, base * Math.pow(backoff, attempt - 1));
      if (options.jitter !== false) delay = Math.round(delay * (0.75 + Math.random() * 0.5));
      await options.onRetry?.(err, attempt, delay);
      await sleep(delay);
    }
  }
  throw lastErr instanceof Error ? lastErr : new ZelAIError("Retry failed", { cause: lastErr });
}

/** Creates a configured retry wrapper. */
export function createRetry(options: RetryOptions = {}): <T>(fn: (attempt: number) => Promise<T> | T, override?: RetryOptions) => Promise<T> {
  return <T>(fn: (attempt: number) => Promise<T> | T, override: RetryOptions = {}) => withRetry(fn, { ...options, ...override });
}

function defaultShouldRetry(err: unknown): boolean {
  if (err instanceof ZelAIError) {
    if (err.status === 408 || err.status === 409 || err.status === 425 || err.status === 429) return true;
    if (err.status !== undefined && err.status >= 500) return true;
    return err.status === undefined; // network/timeout/parse-like wrapper
  }
  return err instanceof Error;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
