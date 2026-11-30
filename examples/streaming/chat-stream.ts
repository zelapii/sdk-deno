import ZelAI from "../../mod.ts";

const client = new ZelAI({ apiKey: Deno.env.get("ZELAI_API_KEY") });
const stream = await client.chat.completions.create({
  model: Deno.env.get("ZELAI_MODEL") ?? "deepseek-v4.1-flash-free",
  messages: [{ role: "user", content: "Write a short poem" }],
  stream: true,
});
for await (const chunk of stream) {
  await Deno.stdout.write(new TextEncoder().encode(chunk.choices[0]?.delta?.content ?? ""));
}
console.log();
