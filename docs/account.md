# Account

Requires full-access ZelAI key.

```ts
const client = new ZelAI({ apiKey: Deno.env.get("ZELAI_API_KEY") });
await client.account.keys.create({ name: "CI key", permission: "full" });
await client.account.keys.list();
await client.account.keys.revoke("key_id");
await client.account.keys.delete("key_id");
await client.account.credit({ limit: 20 });
await client.account.logs({ days: 30, limit: 50, status: "all" });
await client.account.templates.create({ name: "Support", template: "Answer {{message}}" });
await client.account.templates.list();
```
