import { assertEquals, assertRejects } from "jsr:@std/assert@1";
import { ZelAI, ZelAIError } from "../mod.ts";

Deno.test("chat completion", async () => {
  const server = Deno.serve({ port: 0 }, async (req) => {
    if (new URL(req.url).pathname !== "/v1/chat/completions") {
      return new Response("bad path", { status: 404 });
    }
    if (req.headers.get("authorization") !== "Bearer test-key") {
      return new Response("bad auth", { status: 401 });
    }
    const body = await req.json();
    if (body.model !== "m1") return new Response("bad model", { status: 400 });
    return Response.json({
      id: "1",
      object: "chat.completion",
      choices: [{ index: 0, message: { role: "assistant", content: "hi" }, finish_reason: "stop" }],
    });
  });
  try {
    const base = `http://127.0.0.1:${server.addr.port}/v1`;
    const client = new ZelAI({ apiKey: "test-key", baseURL: base });
    const res = await client.chat.completions.create({
      model: "m1",
      messages: [{ role: "user", content: "hello" }],
    });
    assertEquals(res.choices[0].message?.content, "hi");
  } finally {
    await server.shutdown();
  }
});

Deno.test("api error", async () => {
  const server = Deno.serve({ port: 0 }, () =>
    Response.json({ error: { code: "api_key_required", message: "missing key", api_key_url: "https://zelapi.eu.cc/login" } }, { status: 401 }));
  try {
    const client = new ZelAI({ baseURL: `http://127.0.0.1:${server.addr.port}/v1` });
    await assertRejects(
      () => client.models.list(),
      ZelAIError,
      "missing key",
    );
  } finally {
    await server.shutdown();
  }
});

Deno.test("stream", async () => {
  const encoder = new TextEncoder();
  const server = Deno.serve({ port: 0 }, () => {
    const body = new ReadableStream({
      start(controller) {
        controller.enqueue(encoder.encode("data: {\"choices\":[{\"delta\":{\"content\":\"he\"}}]}\n\n"));
        controller.enqueue(encoder.encode("data: {\"choices\":[{\"delta\":{\"content\":\"llo\"}}]}\n\n"));
        controller.enqueue(encoder.encode("data: [DONE]\n\n"));
        controller.close();
      },
    });
    return new Response(body, { headers: { "content-type": "text/event-stream" } });
  });
  try {
    const client = new ZelAI({ baseURL: `http://127.0.0.1:${server.addr.port}/v1` });
    const stream = await client.chat.completions.create({
      model: "m1",
      messages: [{ role: "user", content: "hi" }],
      stream: true,
    });
    let text = "";
    for await (const chunk of stream) text += chunk.choices[0]?.delta?.content ?? "";
    assertEquals(text, "hello");
  } finally {
    await server.shutdown();
  }
});
