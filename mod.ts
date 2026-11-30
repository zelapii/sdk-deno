/**
 * ZelAI Deno/TypeScript SDK.
 *
 * @example
 * ```ts
 * import ZelAI from "jsr:@zelapi/sdk";
 * const client = new ZelAI({ apiKey: Deno.env.get("ZELAI_API_KEY") });
 * const res = await client.chat.completions.create({
 *   model: "deepseek-v4.1-flash-free",
 *   messages: [{ role: "user", content: "Hello" }],
 * });
 * ```
 * @module
 */
export {
  ZelAI, ModelsResource, ChatResource, ChatCompletionsResource, ResponsesResource,
  MessagesResource, SystemOneResource, ImagesResource, VideosResource, AudioResource,
  AudioSpeechResource, AudioTranscriptionsResource, AudioTranslationsResource,
  AccountResource, AccountKeysResource, AccountTemplatesResource,
  DEFAULT_BASE_URL, DEFAULT_TIMEOUT_MS,
} from "./src/sdk/client.ts";
export { ZelAIError } from "./src/lib/errors.ts";
export { parseSSE } from "./src/lib/stream.ts";
export { withRetry, createRetry } from "./src/lib/retry.ts";
export { Guardrails } from "./src/sdk/guardrails.ts";
export { BanManager, MemoryBanStore, assertNotBanned } from "./src/sdk/ban.ts";
export { createZelAIWorker } from "./src/sdk/worker.ts";
export type { RetryOptions, RetryResult } from "./src/lib/retry.ts";
export type * from "./src/models/types.ts";
export type * from "./src/sdk/guardrails.ts";
export type * from "./src/sdk/ban.ts";
export type * from "./src/sdk/worker.ts";

import { ZelAI } from "./src/sdk/client.ts";
/** Default ZelAI client export. */
export default ZelAI;
