/**
 * Account resources for ZelAI API keys, credit, logs, and prompt templates.
 *
 * @example
 * ```ts
 * import ZelAI from "jsr:@zelapi/sdk";
 *
 * const client = new ZelAI({ apiKey: Deno.env.get("ZELAI_API_KEY") });
 * const keys = await client.account.keys.list();
 * console.log(keys);
 * ```
 *
 * @module
 */
export * from "./sdk/account.ts";
