/**
 * Cloudflare Worker/Deno gateway handler for ZelAI with guardrails and security controls.
 *
 * @example
 * ```ts
 * import { createZelAIWorker } from "jsr:@zelapi/sdk/worker";
 *
 * export default createZelAIWorker({
 *   basePath: "/v1",
 * });
 * ```
 *
 * @module
 */
export * from "./sdk/worker.ts";
