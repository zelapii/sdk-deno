import ZelAI from "../../mod.ts";
const client = new ZelAI({ apiKey: Deno.env.get("ZELAI_API_KEY") });
console.log(await client.account.credit({ limit: 20 }));
