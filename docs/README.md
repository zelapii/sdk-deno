# ZelAI Deno SDK Docs for AI Agents

## Rules
- Do not hardcode model IDs; use `client.models.list()` or config.
- Never expose `ZELAI_API_KEY` in browser/public client code.
- Handle `ZelAIError` (`status`, `code`, `type`, `retryAfter`).
- Use `withRetry` for transient failures; respect 429 `retryAfter`.
- Account endpoints require a full-access ZelAI key.

## Key Files
- `mod.ts` - public exports
- `src/sdk/client.ts` - client and resources (includes account)
- `src/lib/errors.ts` - `ZelAIError`
- `src/lib/stream.ts` - SSE parser
- `src/lib/retry.ts` - retry helper
- `src/models/types.ts` - public types

## Commands
```bash
deno task check
deno task test
deno task doc
```
