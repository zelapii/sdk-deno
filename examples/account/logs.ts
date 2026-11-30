import ZelAI from "../../mod.ts";
const client = new ZelAI({ apiKey: Deno.env.get("ZELAI_API_KEY") });
console.log(await client.account.logs({ days: 30, limit: 20, status: "all" }));
