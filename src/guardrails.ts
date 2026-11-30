/**
 * Guardrails for validating and sanitizing ZelAI request payloads.
 *
 * @example
 * ```ts
 * import { Guardrails } from "jsr:@zelapi/sdk/guardrails";
 *
 * const guardrails = new Guardrails({ detectPromptInjection: true, injectionAction: "block" });
 * const safeBody = await guardrails.assertSafe({
 *   endpoint: "/chat/completions",
 *   body: { model: "deepseek-v4.1-flash-free", messages: [{ role: "user", content: "Hello" }] },
 * });
 * console.log(safeBody);
 * ```
 *
 * @module
 */
export * from "./sdk/guardrails.ts";
