import ZelAI from "../../mod.ts";

const client = new ZelAI({ apiKey: Deno.env.get("ZELAI_API_KEY") });
const res = await client.chat.completions.create({
  model: Deno.env.get("ZELAI_MODEL") ?? "deepseek-v4.1-flash-free",
  messages: [{ role: "user", content: "Hello from Deno example" }],
});
console.log(res.choices[0]?.message?.content);
