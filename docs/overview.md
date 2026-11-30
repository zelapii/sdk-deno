# Overview

`@zelapi/sdk` is the official Deno/TypeScript SDK for ZelAI.

## Capabilities
- Chat completions (streaming SSE)
- Models, responses, messages, systemone
- Images, videos, audio
- Account: keys, credit, logs, templates
- Normalized errors (`ZelAIError`)
- Retry helper (`withRetry`)

## Import
```ts
import ZelAI, { ZelAIError, withRetry } from "jsr:@zelapi/sdk";
```
