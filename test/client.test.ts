import { assertEquals, assertRejects } from "jsr:@std/assert";
import ZelAI, { ZelAIError, withRetry } from "../mod.ts";

Deno.test("ZelAIError.fromResponse parses body", () => {
  const err = ZelAIError.fromResponse(401, { error: { code: "api_key_required", type: "invalid_request_error", message: "Key required" } }, new Headers());
  assertEquals(err.status, 401);
  assertEquals(err.code, "api_key_required");
});

Deno.test("withRetry retries at least twice", async () => {
  let n = 0;
  const v = await withRetry(() => {
    n++;
    if (n < 2) throw new Error("x");
    return "ok";
  }, { attempts: 2, delayMs: 1 });
  assertEquals(v, "ok");
  assertEquals(n, 2);
});

Deno.test("request builds auth header and parses json", async () => {
  const fetchImpl: typeof fetch = async (input, init) => {
    const req = new Request(input, init);
    assertEquals(req.headers.get("authorization"), "Bearer test");
    return new Response(JSON.stringify({ ok: true }), { status: 200, headers: { "content-type": "application/json" } });
  };
  const client = new ZelAI({ apiKey: "test", fetch: fetchImpl, baseURL: "https://example.test/v1" });
  const res = await client.request<{ ok: boolean }>("/models");
  assertEquals(res.ok, true);
});

Deno.test("streaming parses SSE", async () => {
  const sse = "data: {\"choices\":[{\"delta\":{\"content\":\"hi\"}}]}\n\n" +
    "data: [DONE]\n\n";
  const fetchImpl: typeof fetch = async () =>
    new Response(sse, { status: 200, headers: { "content-type": "text/event-stream" } });
  const client = new ZelAI({ apiKey: "test", fetch: fetchImpl, baseURL: "https://example.test/v1" });
  const stream = await client.chat.completions.create({
    model: "m",
    messages: [{ role: "user", content: "hi" }],
    stream: true,
  });
  const chunks: string[] = [];
  for await (const c of stream) chunks.push(c.choices[0]?.delta?.content ?? "");
  assertEquals(chunks.join(""), "hi");
});
