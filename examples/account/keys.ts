import ZelAI from "../../mod.ts";
const client = new ZelAI({ apiKey: Deno.env.get("ZELAI_API_KEY") });
const keys = await client.account.keys.list();
console.log(keys);
