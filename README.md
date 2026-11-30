# ZelAI Deno SDK

[![JSR](https://jsr.io/badges/@zelapi/sdk-deno)](https://jsr.io/@zelapi/sdk-deno)
[![JSR Score](https://jsr.io/badges/@zelapi/sdk-deno/score)](https://jsr.io/@zelapi/sdk-deno)

SDK Deno/TypeScript resmi untuk [ZelAI](https://zelapi.eu.cc) — API OpenAI-compatible dengan base URL tunggal.

- Repo: https://github.com/zelapii/sdk-deno
- JSR: https://jsr.io/@zelapi/sdk-deno
- Base URL: `https://zelapi.eu.cc/v1`

## Install / Import

```ts
import ZelAI from "jsr:@zelapi/sdk-deno";
// atau pin version:
// import ZelAI from "jsr:@zelapi/sdk-deno@0.1.1";
```

Untuk development lokal dari repo ini:

```ts
import ZelAI from "./mod.ts";
```

## Permissions

```bash
deno run --allow-net --allow-env main.ts
```

- `--allow-net`: request ke ZelAI API.
- `--allow-env`: membaca `ZELAI_API_KEY` (opsional; jika tidak ada permission/env, SDK tetap bisa dipakai untuk model keyless).

## Quickstart

```ts
import ZelAI from "jsr:@zelapi/sdk-deno";

const client = new ZelAI({
  apiKey: Deno.env.get("ZELAI_API_KEY"), // opsional untuk model keyless
});

const completion = await client.chat.completions.create({
  model: "deepseek-v4.1-flash-free",
  messages: [{ role: "user", content: "Halo dari ZelAI" }],
});

console.log(completion.choices[0]?.message?.content);
```

## Konfigurasi Client

```ts
import { ZelAI } from "jsr:@zelapi/sdk-deno";

const client = new ZelAI({
  apiKey: Deno.env.get("ZELAI_API_KEY"),
  baseURL: "https://zelapi.eu.cc/v1",
  timeoutMs: 60_000,
  defaultHeaders: { "X-App": "my-deno-app" },
  fetch: globalThis.fetch, // bisa diganti custom fetch
});
```

| Opsi | Tipe | Default | Keterangan |
|---|---|---|---|
| `apiKey` | `string` | `Deno.env.get("ZELAI_API_KEY")` | API key Bearer token |
| `baseURL` | `string` | `https://zelapi.eu.cc/v1` | Base URL API |
| `timeoutMs` | `number` | `60000` | Timeout per request |
| `defaultHeaders` | `Record<string,string>` | `{}` | Header tambahan |
| `fetch` | `typeof fetch` | `globalThis.fetch` | Custom fetch implementation |

## Chat Completions

```ts
const res = await client.chat.completions.create({
  model: "deepseek-v4.1-flash-free",
  messages: [
    { role: "system", content: "You are helpful." },
    { role: "user", content: "Jelaskan Deno dalam 3 poin." },
  ],
  temperature: 0.7,
});

console.log(res.choices[0]?.message?.content);
```

## Streaming (SSE)

```ts
const stream = await client.chat.completions.create({
  model: "deepseek-v4.1-flash-free",
  messages: [{ role: "user", content: "Tulis 3 kalimat" }],
  stream: true,
});

for await (const chunk of stream) {
  const delta = chunk.choices[0]?.delta?.content ?? "";
  await Deno.stdout.write(new TextEncoder().encode(delta));
}
```

## Models

```ts
const models = await client.models.list();
console.log(models.data.map((m) => ({ id: m.id, requires_api_key: m.requires_api_key })));

const model = await client.models.retrieve("deepseek-v4.1-flash-free");
console.log(model);
```

> Jangan hardcode model ID. Gunakan katalog live `/v1/models`.

## Resources API

```ts
// Chat / text
await client.chat.completions.create({ model, messages });
await client.responses.create({ model, input: "..." });
await client.messages.create({ model, messages: [{ role: "user", content: "..." }] });

// System One
await client.systemOne.create({
  model: "typesafe/jev-1.13",
  state: "User cannot checkout",
  questions: {
    is_bug: {
      type: "noul",
      instructions: "Is this a software defect?",
      criteria: { true: "Bug", false: "Not bug" },
    },
  },
});

// Images
await client.images.generate({ model, prompt: "A calm lake", size: "1024x1024" });
await client.images.edit({ model, image: "data:image/png;base64,...", prompt: "Add red hat" });

// Video
await client.videos.generate({ model, prompt: "A paper boat floating", duration: 5 });

// Audio
const audio = await client.audio.speech.create({ model: "kokoro-82m", input: "Hi", voice: "alloy" });
await Deno.writeFile("out.mp3", new Uint8Array(audio));

await client.audio.transcriptions.create({ model: "whisper-1", file: "data:audio/mpeg;base64,..." });
await client.audio.translations.create({ model: "whisper-1", file: "data:audio/mpeg;base64,..." });
```

## Request Options

Semua method menerima opsi request (signal, headers, timeoutMs):

```ts
await client.chat.completions.create(
  { model: "deepseek-v4.1-flash-free", messages: [{ role: "user", content: "Hi" }] },
  {
    signal: AbortSignal.timeout(10_000),
    headers: { "X-Trace-Id": "trace-123" },
    timeoutMs: 10_000,
  },
);
```

## Error Handling

SDK melempar `ZelAIError` untuk error API, timeout/abort, parse, dan transport.

```ts
import { ZelAIError } from "jsr:@zelapi/sdk-deno";

try {
  await client.chat.completions.create({
    model: "some-paid-model",
    messages: [{ role: "user", content: "Hi" }],
  });
} catch (err) {
  if (err instanceof ZelAIError) {
    console.error({
      status: err.status,
      code: err.code,
      type: err.type,
      message: err.message,
      apiKeyUrl: err.apiKeyUrl,
      retryAfter: err.retryAfter,
      details: err.details,
    });

    if (err.status === 401) {
      // cek apiKeyUrl / set ZELAI_API_KEY
    }
    if (err.status === 429 && err.retryAfter) {
      // tunggu err.retryAfter detik lalu retry
    }
  } else {
    throw err;
  }
}
```

### Field ZelAIError

| Field | Keterangan |
|---|---|
| `status` | HTTP status code |
| `code` | Kode error API |
| `type` | Tipe error API |
| `message` | Pesan error |
| `apiKeyUrl` | URL untuk mendapatkan/config API key |
| `retryAfter` | Detik tunggu saat rate limit |
| `details` | Detail tambahan dari API |
| `headers` | Response headers |
| `body` | Raw response body |
| `cause` | Error asli (network/parse/abort) |

## Catatan Penting

- Beberapa endpoint bisa mengembalikan `501 *_upstream_not_configured` tergantung konfigurasi upstream.
- Hormati `Retry-After` saat `429`.
- Jangan hardcode model ID; cek `requires_api_key` dari katalog model.
- Simpan API key di env/secret, jangan commit ke repo.

## Development

```bash
deno check mod.ts
deno test --allow-net
deno doc --lint mod.ts
deno publish --dry-run --allow-dirty
```

## License

MIT
