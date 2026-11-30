# ZelAI Deno SDK

[![JSR](https://jsr.io/badges/@zelapi/sdk)](https://jsr.io/@zelapi/sdk)

The official Deno/TypeScript SDK for [ZelAI](https://zelapi.eu.cc) — an OpenAI-compatible API.

- **Repo**: https://github.com/zelapii/sdk-deno
- **JSR**: https://jsr.io/@zelapi/sdk
- **Base URL**: `https://zelapi.eu.cc/v1`

## Install / Import

```ts
import ZelAI from "jsr:@zelapi/sdk";
```

Pin a version:

```ts
import ZelAI from "jsr:@zelapi/sdk@0.2.0";
```

## Requirements

- Deno 2.x
- Network access to `zelapi.eu.cc`

## Quickstart

```ts
import ZelAI from "jsr:@zelapi/sdk";

const client = new ZelAI({
  apiKey: Deno.env.get("ZELAI_API_KEY"), // optional for keyless models
});

const completion = await client.chat.completions.create({
  model: "deepseek-v4.1-flash-free",
  messages: [{ role: "user", content: "Hello from ZelAI" }],
});

console.log(completion.choices[0]?.message?.content);
```

## Streaming

```ts
const stream = await client.chat.completions.create({
  model: "deepseek-v4.1-flash-free",
  messages: [{ role: "user", content: "Write a short poem" }],
  stream: true,
});

for await (const chunk of stream) {
  await Deno.stdout.write(new TextEncoder().encode(chunk.choices[0]?.delta?.content ?? ""));
}
```

## Configuration

```ts
import { ZelAI } from "jsr:@zelapi/sdk";

const client = new ZelAI({
  apiKey: Deno.env.get("ZELAI_API_KEY"),
  baseURL: "https://zelapi.eu.cc/v1",
  timeoutMs: 60_000,
  defaultHeaders: { "X-App": "my-app" },
  fetch: globalThis.fetch,
});
```

## Available Resources

### Models

```ts
const models = await client.models.list();
const model = await client.models.retrieve("deepseek-v4.1-flash-free");
```

### Chat / Responses / Messages / System One

```ts
await client.chat.completions.create({ model: "...", messages: [{ role: "user", content: "Hi" }] });
await client.responses.create({ model: "...", input: "..." });
await client.messages.create({ model: "...", messages: [{ role: "user", content: "..." }] });
await client.systemOne.create({
  model: "typesafe/jev-1.13",
  state: "User cannot checkout",
  questions: {
    is_bug: { type: "noul", instructions: "Is this a software defect?", criteria: { true: "Bug", false: "Not bug" } },
  },
});
```

### Account

Account endpoints require a full-access ZelAI key.

```ts
const created = await client.account.keys.create({ name: "CI key", permission: "full" });
const keys = await client.account.keys.list();
const credit = await client.account.credit({ limit: 20 });
const logs = await client.account.logs({ days: 30, limit: 50, status: "all" });
const templates = await client.account.templates.list();
```

### Images / Video / Audio

```ts
await client.images.generate({ model: "z-image-turbo", prompt: "A calm lake", size: "1024x1024" });
await client.images.edit({ model: "...", image: "data:image/png;base64,...", prompt: "Add red hat" });
await client.videos.generate({ model: "...", prompt: "A paper boat", duration: 5 });

const audio = await client.audio.speech.create({ model: "kokoro-82m", input: "Hi", voice: "alloy" });
await client.audio.transcriptions.create({ model: "whisper-1", file: "data:audio/mpeg;base64,..." });
await client.audio.translations.create({ model: "whisper-1", file: "data:audio/mpeg;base64,..." });
```

## Error Handling

```ts
import { ZelAI, ZelAIError } from "jsr:@zelapi/sdk";

try {
  await new ZelAI().models.list();
} catch (err) {
  if (err instanceof ZelAIError) {
    console.error(err.status, err.code, err.type, err.message, err.retryAfter);
  }
}
```

## Retries

```ts
import { withRetry } from "jsr:@zelapi/sdk";

const result = await withRetry(() => client.models.list(), { attempts: 2, delayMs: 250 });
```

## Subpath Exports

| Export | Purpose |
|---|---|
| `jsr:@zelapi/sdk` | Main client + all exports |
| `jsr:@zelapi/sdk/account` | Account resource classes |
| `jsr:@zelapi/sdk/retry` | Retry helpers |

## Development

```bash
deno task check
deno task test
deno task doc
```

## License

Apache-2.0
