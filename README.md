# ZelAI Deno SDK

[![JSR](https://jsr.io/badges/@zelapi/sdk)](https://jsr.io/@zelapi/sdk)
[![JSR Score](https://jsr.io/badges/@zelapi/sdk/score)](https://jsr.io/@zelapi/sdk)

SDK Deno/TypeScript resmi untuk [ZelAI](https://zelapi.eu.cc) — OpenAI-compatible API.

- **Repo**: https://github.com/zelapii/sdk-deno
- **JSR**: https://jsr.io/@zelapi/sdk
- **Base URL**: `https://zelapi.eu.cc/v1`

## Install / Import

```ts
import ZelAI from "jsr:@zelapi/sdk";
// atau pin version:
// import ZelAI from "jsr:@zelapi/sdk@0.1.2";
```

Lokal dari repo ini:

```ts
import ZelAI from "./mod.ts";
```

## Permissions

```bash
deno run --allow-net --allow-env main.ts
```

## Quickstart

```ts
import ZelAI from "jsr:@zelapi/sdk";

const client = new ZelAI({
  apiKey: Deno.env.get("ZELAI_API_KEY"), // opsional untuk model keyless
});

const completion = await client.chat.completions.create({
  model: "deepseek-v4.1-flash-free",
  messages: [{ role: "user", content: "Halo dari ZelAI" }],
});

console.log(completion.choices[0]?.message?.content);
```

## Konfigurasi

```ts
import { ZelAI } from "jsr:@zelapi/sdk";

const client = new ZelAI({
  apiKey: Deno.env.get("ZELAI_API_KEY"),
  baseURL: "https://zelapi.eu.cc/v1",
  timeoutMs: 60_000,
  defaultHeaders: { "X-App": "my-deno-app" },
  fetch: globalThis.fetch,
});
```

| Opsi | Tipe | Default | Keterangan |
|---|---|---|---|
| `apiKey` | `string` | `ZELAI_API_KEY` env | Bearer token |
| `baseURL` | `string` | `https://zelapi.eu.cc/v1` | Base URL API |
| `timeoutMs` | `number` | `60000` | Timeout request |
| `defaultHeaders` | `Record<string,string>` | `{}` | Header tambahan |
| `fetch` | `typeof fetch` | `globalThis.fetch` | Custom fetch |

## Resources

### Chat Completions

```ts
const res = await client.chat.completions.create({
  model: "deepseek-v4.1-flash-free",
  messages: [
    { role: "system", content: "You are helpful." },
    { role: "user", content: "Jelaskan Deno dalam 3 poin." },
  ],
});
console.log(res.choices[0]?.message?.content);
```

### Streaming (SSE)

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

### Models

```ts
const models = await client.models.list();
const model = await client.models.retrieve("deepseek-v4.1-flash-free");
```

### Responses / Messages / System One

```ts
await client.responses.create({ model, input: "..." });
await client.messages.create({ model, messages: [{ role: "user", content: "..." }] });
await client.systemOne.create({
  model: "typesafe/jev-1.13",
  state: "User cannot checkout",
  questions: { is_bug: { type: "noul", instructions: "Is this a software defect?", criteria: { true: "Bug", false: "Not bug" } } },
});
```

### Images / Video / Audio

```ts
await client.images.generate({ model, prompt: "A calm lake", size: "1024x1024" });
await client.images.edit({ model, image: "data:image/png;base64,...", prompt: "Add red hat" });
await client.videos.generate({ model, prompt: "A paper boat floating", duration: 5 });

const audio = await client.audio.speech.create({ model: "kokoro-82m", input: "Hi", voice: "alloy" });
await Deno.writeFile("out.mp3", new Uint8Array(audio));
await client.audio.transcriptions.create({ model: "whisper-1", file: "data:audio/mpeg;base64,..." });
await client.audio.translations.create({ model: "whisper-1", file: "data:audio/mpeg;base64,..." });
```

## Request Options

```ts
await client.chat.completions.create(
  { model, messages },
  { signal: AbortSignal.timeout(10_000), headers: { "X-Trace-Id": "abc" }, timeoutMs: 10_000 },
);
```

## Error Handling

```ts
import { ZelAIError } from "jsr:@zelapi/sdk";

try {
  await client.models.list();
} catch (err) {
  if (err instanceof ZelAIError) {
    console.error(err.status, err.code, err.type, err.message, err.apiKeyUrl, err.retryAfter);
  }
}
```

| Field | Keterangan |
|---|---|
| `status` | HTTP status |
| `code` / `type` | Kode/tipe error API |
| `message` | Pesan error |
| `apiKeyUrl` | URL konfigurasi API key |
| `retryAfter` | Detik retry saat 429 |
| `details` / `body` / `headers` | Detail response |
| `cause` | Error asli |

## Development

```bash
deno check mod.ts
deno test --allow-net
deno doc --lint mod.ts
deno publish --dry-run --allow-dirty
```

## License

MIT
