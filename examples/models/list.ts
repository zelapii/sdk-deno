import ZelAI from "../../mod.ts";
const client = new ZelAI({ apiKey: Deno.env.get("ZELAI_API_KEY") });
const models = await client.models.list();
console.log(models.data.slice(0, 10).map((m) => m.id));
