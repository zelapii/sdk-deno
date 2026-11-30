/**
 * ZelAI Deno/TypeScript SDK.
 *
 * Provides a typed client for the ZelAI OpenAI-compatible API, including chat
 * completions, streaming SSE, models, responses, messages, images, videos,
 * audio, and System One endpoints.
 *
 * @example
 * ```ts
 * import ZelAI from "jsr:@zelapi/sdk-deno";
 *
 * const client = new ZelAI({ apiKey: Deno.env.get("ZELAI_API_KEY") });
 * const completion = await client.chat.completions.create({
 *   model: "deepseek-v4.1-flash-free",
 *   messages: [{ role: "user", content: "Hello from ZelAI" }],
 * });
 * console.log(completion.choices[0]?.message?.content);
 * ```
 *
 * @module
 */
export {
  ZelAI,
  ModelsResource,
  ChatResource,
  ChatCompletionsResource,
  ResponsesResource,
  MessagesResource,
  SystemOneResource,
  ImagesResource,
  VideosResource,
  AudioResource,
  AudioSpeechResource,
  AudioTranscriptionsResource,
  AudioTranslationsResource,
  DEFAULT_BASE_URL,
  DEFAULT_TIMEOUT_MS,
} from "./src/client.ts";
export { ZelAIError } from "./src/errors.ts";
export { parseSSE } from "./src/stream.ts";
export type {
  AudioSpeechParams,
  AudioTranscriptionParams,
  AudioTranslationParams,
  ChatCompletion,
  ChatCompletionChunk,
  ChatCompletionChoice,
  ChatCompletionCreateParams,
  ChatMessage,
  ChatRole,
  ImageEditParams,
  ImageGenerationParams,
  JsonObject,
  JsonValue,
  Model,
  ModelList,
  ModelPricing,
  RequestOptions,
  SystemOneCreateParams,
  SystemOneQuestion,
  VideoGenerationParams,
  ZelAIClientOptions,
  ZelAIErrorBody,
} from "./src/types.ts";

import { ZelAI } from "./src/client.ts";
/** Default ZelAI client export. */
export default ZelAI;
