/**
 * Retry helpers for transient ZelAI SDK failures.
 *
 * @example
 * ```ts
 * import { withRetry } from "jsr:@zelapi/sdk/retry";
 *
 * const result = await withRetry(() => fetch("https://example.com"), {
 *   attempts: 2,
 *   delayMs: 250,
 * });
 * console.log(result.status);
 * ```
 *
 * @module
 */
export * from "./lib/retry.ts";
