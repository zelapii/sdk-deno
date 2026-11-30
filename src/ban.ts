/**
 * Ban, rate-limit, and IP-account binding utilities.
 *
 * @example
 * ```ts
 * import { BanManager, MemoryBanStore } from "jsr:@zelapi/sdk/ban";
 *
 * const bans = new BanManager({ store: new MemoryBanStore(), ipAccountBinding: true });
 * const decision = await bans.check({ ip: "1.2.3.4", accountId: "u1", path: "/login", method: "POST" });
 * console.log(decision.allowed);
 * ```
 *
 * @module
 */
export * from "./sdk/ban.ts";
