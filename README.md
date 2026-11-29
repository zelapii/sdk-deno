# ZelAI Deno SDK

Repo: https://github.com/zelapii/sdk-deno

SDK Deno/TypeScript untuk [ZelAI](https://zelapi.eu.cc) OpenAI-compatible API.

## Import

```ts
import ZelAI from "./mod.ts";
// atau dari URL/JSR setelah dipublish:
// import ZelAI from "jsr:@zelapi/sdk";
```

## Quickstart

```ts
import ZelAI from "./mod.ts";

const client = new ZelAI({
  apiKey: Deno.env.get("ZELAI_API_KEY"), // opsional untuk model keyless
});

const completion = await client.chat.completions.create({
  model: "deepseek-v4.1-flash-free",
  messages: [{ role: "user", content: "Halo dari ZelAI" }],
});

console.log(completion.choices[0]?.message?.content);
```

## Streaming

```ts
const stream = await client.chat.completions.create({
  model: "deepseek-v4.1-flash-free",
  messages: [{ role: "user", content: "Tulis 3 kalimat" }],
  stream: true,
});

for await (const chunk of stream) {
  await Deno.stdout.write(new TextEncoder().encode(chunk.choices[0]?.delta?.content ?? ""));
}
```

## Resources

```ts
await client.models.list();
await client.models.retrieve("model-id");

await client.chat.completions.create({ model, messages });
await client.responses.create({ model, input: "..." });
await client.messages.create({ model, messages: [...] });
await client.systemOne.create({ model, state, questions });

await client.images.generate({ model, prompt });
await client.images.edit({ model, image, prompt });
await client.videos.generate({ model, prompt, duration: 5 });

const audio = await client.audio.speech.create({ model: "kokoro-82m", input: "Hi", voice: "alloy" });
await client.audio.transcriptions.create({ model: "whisper-1", file: "data:audio/mpeg;base64,..." });
await client.audio.translations.create({ model: "whisper-1", file: "data:audio/mpeg;base64,..." });
```

## Error Handling

```ts
import { ZelAIError } from "./mod.ts";

try {
  await client.models.list();
} catch (err) {
  if (err instanceof ZelAIError) {
    console.error(err.status, err.code, err.apiKeyUrl, err.retryAfter);
  }
}
```

## Catatan

- Default base URL: `https://zelapi.eu.cc/v1`
- Env key: `ZELAI_API_KEY` (dibaca via `Deno.env.get`, aman jika permission env tidak ada)
- Butuh permission jaringan saat request: `deno run --allow-net --allow-env your_script.ts`
