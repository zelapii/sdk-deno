import { ZelAIError } from "../lib/errors.ts";

/** Ban subject type. */
export type BanSubjectType = "ip" | "account" | "apiKey";
/** Ban reason. */
export type BanReason = "spam" | "abuse" | "multi_account_ip" | "rate_limit_exceeded" | "manual" | "suspicious";

/** Ban record. */
export interface BanRecord {
  /** Subject type. */ subjectType: BanSubjectType;
  /** Subject. */ subject: string;
  /** Reason. */ reason: BanReason;
  /** Message. */ message?: string;
  /** Created at ms. */ createdAt: number;
  /** Expires at ms. */ expiresAt?: number;
  /** Metadata. */ meta?: Record<string, unknown>;
}

/** Ban check result. */
export interface BanCheckResult {
  /** Banned. */
  banned: boolean;
  /** Record. */
  record?: BanRecord;
}

/** Rate limit result. */
export interface RateLimitResult {
  /** Allowed. */ allowed: boolean;
  /** Limit. */ limit: number;
  /** Remaining. */ remaining: number;
  /** Reset at ms. */ resetAt: number;
  /** Retry after seconds. */ retryAfter: number;
}

/** Ban store interface. */
export interface BanStore {
  /** Get. */ get(key: string): Promise<string | null>;
  /** Put. */ put(key: string, value: string, ttlSeconds?: number): Promise<void>;
  /** Delete. */ del?(key: string): Promise<void>;
}

/** In-memory ban store (development only). */
export class MemoryBanStore implements BanStore {
  private readonly map = new Map<string, { value: string; expiresAt?: number }>();
  /** Get. */ async get(key: string): Promise<string | null> {
    const v = this.map.get(key);
    if (!v) return null;
    if (v.expiresAt && v.expiresAt <= Date.now()) { this.map.delete(key); return null; }
    return v.value;
  }
  /** Put. */ async put(key: string, value: string, ttlSeconds?: number): Promise<void> {
    this.map.set(key, { value, expiresAt: ttlSeconds ? Date.now() + ttlSeconds * 1000 : undefined });
  }
  /** Delete. */ async del(key: string): Promise<void> { this.map.delete(key); }
}

/** Ban manager options. */
export interface BanManagerOptions {
  /** Store. */ store: BanStore;
  /** Prefix. */ prefix?: string;
  /** Ban TTL seconds. */ banTtlSeconds?: number;
  /** IP account binding. */ ipAccountBinding?: boolean;
  /** Auth path patterns. */ authPathPatterns?: RegExp[];
  /** Login path patterns. */ loginPathPatterns?: RegExp[];
  /** Signup path patterns. */ signupPathPatterns?: RegExp[];
  /** Login rate limit. */ loginRateLimit?: { limit: number; windowSeconds: number; banAfter?: number; banSeconds?: number };
  /** Signup rate limit. */ signupRateLimit?: { limit: number; windowSeconds: number; banAfter?: number; banSeconds?: number };
  /** API rate limit. */ apiRateLimit?: { limit: number; windowSeconds: number; banAfter?: number; banSeconds?: number };
  /** Spam score threshold. */ spamScoreThreshold?: number;
  /** Auto ban on spam. */ autoBanOnSpam?: boolean;
}

/** Decision context. */
export interface BanDecisionContext {
  /** IP. */ ip?: string;
  /** Account id. */ accountId?: string;
  /** API key id. */ apiKey?: string;
  /** Path. */ path: string;
  /** Method. */ method: string;
  /** User agent. */ userAgent?: string;
  /** Now ms. */ now?: number;
}

/** Ban evaluation. */
export interface BanEvaluation {
  /** Allowed. */ allowed: boolean;
  /** Banned record. */ banned?: BanRecord;
  /** Rate limit. */ rateLimit?: RateLimitResult;
  /** Actions. */ actions: string[];
}

const DEFAULT_LOGIN_PATHS = [/\/(login|signin|sign-in|auth\/login)(\/|$)/i];
const DEFAULT_SIGNUP_PATHS = [/\/(signup|sign-up|register|auth\/register)(\/|$)/i];

/** Ban manager for bans, rate limits, and IP-account binding. */
export class BanManager {
  /** Resolved options. */
  readonly opts: Required<Pick<BanManagerOptions, "prefix" | "ipAccountBinding" | "spamScoreThreshold" | "autoBanOnSpam">> & BanManagerOptions;
  /** Creates ban manager. */
  constructor(options: BanManagerOptions) {
    this.opts = {
      prefix: options.prefix ?? "zelai:ban:",
      ipAccountBinding: options.ipAccountBinding ?? true,
      spamScoreThreshold: options.spamScoreThreshold ?? 5,
      autoBanOnSpam: options.autoBanOnSpam ?? true,
      loginRateLimit: options.loginRateLimit ?? { limit: 10, windowSeconds: 60, banAfter: 30, banSeconds: 3600 },
      signupRateLimit: options.signupRateLimit ?? { limit: 5, windowSeconds: 600, banAfter: 10, banSeconds: 86400 },
      apiRateLimit: options.apiRateLimit ?? { limit: 120, windowSeconds: 60, banAfter: 400, banSeconds: 3600 },
      ...options,
    };
  }

  /** Checks request against bans/rate limits/binding. */
  async check(ctx: BanDecisionContext): Promise<BanEvaluation> {
    const now = ctx.now ?? Date.now();
    const actions: string[] = [];
    for (const [type, subject] of subjects(ctx)) {
      const rec = await this.getBan(type, subject, now);
      if (rec) return { allowed: false, banned: rec, actions: [...actions, `banned:${type}`] };
    }
    const rl = await this.applyRateLimits(ctx, now, actions);
    if (!rl.allowed) {
      const rec = await this.getBan("ip", ctx.ip ?? "unknown", now) || rl.banned;
      return { allowed: false, banned: rec, rateLimit: rl.rateLimit, actions };
    }
    if (this.opts.ipAccountBinding && ctx.ip && ctx.accountId && this.isAuthPath(ctx.path)) {
      const bind = await this.enforceIpAccountBinding(ctx.ip, ctx.accountId, now, ctx);
      actions.push(...bind.actions);
      if (!bind.allowed) return { allowed: false, banned: bind.banned, actions };
    }
    return { allowed: true, rateLimit: rl.rateLimit, actions };
  }

  /** Reports spam score and auto-bans when threshold reached. */
  async reportSpam(ctx: BanDecisionContext, score = 1, reason: BanReason = "spam"): Promise<BanRecord | undefined> {
    const key = this.k("spam", ctx.ip ?? ctx.apiKey ?? ctx.accountId ?? "unknown");
    const raw = await this.opts.store.get(key);
    const next = (raw ? Number(raw) || 0 : 0) + score;
    await this.opts.store.put(key, String(next), 3600);
    if (this.opts.autoBanOnSpam && next >= this.opts.spamScoreThreshold) {
      const records: BanRecord[] = [];
      if (ctx.ip) records.push(await this.ban("ip", ctx.ip, reason, "Auto-banned for spam", { score: next }));
      if (ctx.accountId) records.push(await this.ban("account", ctx.accountId, reason, "Auto-banned for spam", { score: next }));
      if (ctx.apiKey) records.push(await this.ban("apiKey", ctx.apiKey, reason, "Auto-banned for spam", { score: next }));
      return records[0];
    }
    return undefined;
  }

  /** Creates a ban record. */
  async ban(subjectType: BanSubjectType, subject: string, reason: BanReason, message?: string, meta?: Record<string, unknown>, ttlSeconds?: number): Promise<BanRecord> {
    const rec: BanRecord = { subjectType, subject, reason, message, createdAt: Date.now(), expiresAt: ttlSeconds ? Date.now() + ttlSeconds * 1000 : undefined, meta };
    await this.opts.store.put(this.k("ban", subjectType, normalize(subject)), JSON.stringify(rec), ttlSeconds ?? this.opts.banTtlSeconds);
    return rec;
  }
  /** Removes a ban. */ async unban(subjectType: BanSubjectType, subject: string): Promise<void> { await this.opts.store.del?.(this.k("ban", subjectType, normalize(subject))); }
  /** Gets ban record. */
  async getBan(subjectType: BanSubjectType, subject: string, now: number = Date.now()): Promise<BanRecord | undefined> {
    const raw = await this.opts.store.get(this.k("ban", subjectType, normalize(subject)));
    if (!raw) return undefined;
    try {
      const rec = JSON.parse(raw) as BanRecord;
      if (rec.expiresAt && rec.expiresAt <= now) { await this.opts.store.del?.(this.k("ban", subjectType, normalize(subject))); return undefined; }
      return rec;
    } catch { return undefined; }
  }
  /** Is banned. */ async isBanned(subjectType: BanSubjectType, subject: string): Promise<boolean> { return !!(await this.getBan(subjectType, subject)); }

  /** Enforces IP-account binding. */
  private async enforceIpAccountBinding(ip: string, accountId: string, now: number, ctx: BanDecisionContext): Promise<BanEvaluation> {
    const ipKey = this.k("ip-account", normalize(ip));
    const accountKey = this.k("account-ip", normalize(accountId));
    const boundAccount = await this.opts.store.get(ipKey);
    const boundIp = await this.opts.store.get(accountKey);
    const actions: string[] = [];
    if (boundAccount && boundAccount !== normalize(accountId)) {
      const rec = await this.ban("ip", ip, "multi_account_ip", "1 IP is allowed for 1 account only", { existingAccount: boundAccount, attemptedAccount: normalize(accountId), path: ctx.path });
      await this.ban("account", accountId, "multi_account_ip", "Account detected from IP already bound to another account", { ip, existingAccount: boundAccount });
      actions.push("ban:ip:multi_account", "ban:account:multi_account");
      return { allowed: false, banned: rec, actions };
    }
    if (boundIp && boundIp !== normalize(ip)) actions.push("warn:account-ip-mismatch");
    if (!boundAccount) await this.opts.store.put(ipKey, normalize(accountId));
    if (!boundIp) await this.opts.store.put(accountKey, normalize(ip));
    return { allowed: true, actions };
  }

  /** Applies rate limits. */
  private async applyRateLimits(ctx: BanDecisionContext, now: number, actions: string[]): Promise<{ allowed: true; rateLimit?: RateLimitResult } | { allowed: false; rateLimit: RateLimitResult; banned?: BanRecord }> {
    const checks: Array<{ name: string; subject: string; cfg?: BanManagerOptions["loginRateLimit"]; reason: BanReason }> = [];
    if (ctx.ip && this.isLoginPath(ctx.path)) checks.push({ name: "login", subject: `ip:${ctx.ip}`, cfg: this.opts.loginRateLimit, reason: "rate_limit_exceeded" });
    if (ctx.ip && this.isSignupPath(ctx.path)) checks.push({ name: "signup", subject: `ip:${ctx.ip}`, cfg: this.opts.signupRateLimit, reason: "rate_limit_exceeded" });
    if (ctx.ip) checks.push({ name: "api", subject: `ip:${ctx.ip}`, cfg: this.opts.apiRateLimit, reason: "abuse" });
    let lastRl: RateLimitResult | undefined;
    for (const c of checks) {
      if (!c.cfg) continue;
      const rl = await this.hitRateLimit(c.name, c.subject, c.cfg.limit, c.cfg.windowSeconds, now);
      lastRl = rl;
      if (!rl.allowed) {
        actions.push(`ratelimit:${c.name}`);
        let banned: BanRecord | undefined;
        const totalKey = this.k("rlcount", c.name, normalize(c.subject));
        const count = Number(await this.opts.store.get(totalKey) ?? "0");
        if (c.cfg.banAfter && count >= c.cfg.banAfter) {
          if (ctx.ip) banned = await this.ban("ip", ctx.ip, c.reason, `Rate limit exceeded for ${c.name}`, { count, path: ctx.path }, c.cfg.banSeconds);
          if (ctx.accountId) await this.ban("account", ctx.accountId, c.reason, `Rate limit exceeded for ${c.name}`, { count, path: ctx.path }, c.cfg.banSeconds);
          if (ctx.apiKey) await this.ban("apiKey", ctx.apiKey, c.reason, `Rate limit exceeded for ${c.name}`, { count, path: ctx.path }, c.cfg.banSeconds);
          actions.push(`ban:${c.name}`);
        }
        return { allowed: false as const, rateLimit: rl, banned };
      }
    }
    return { allowed: true as const, rateLimit: lastRl };
  }

  /** Hits rate limit bucket. */
  private async hitRateLimit(name: string, subject: string, limit: number, windowSeconds: number, now: number): Promise<RateLimitResult> {
    const bucket = Math.floor(now / (windowSeconds * 1000));
    const key = this.k("rl", name, normalize(subject), String(bucket));
    const countKey = this.k("rlcount", name, normalize(subject));
    const raw = await this.opts.store.get(key);
    const count = (raw ? Number(raw) || 0 : 0) + 1;
    await this.opts.store.put(key, String(count), windowSeconds + 5);
    const total = (Number(await this.opts.store.get(countKey) ?? "0") || 0) + 1;
    await this.opts.store.put(countKey, String(total), windowSeconds * 10);
    const resetAt = (bucket + 1) * windowSeconds * 1000;
    const remaining = Math.max(0, limit - count);
    return { allowed: count <= limit, limit, remaining, resetAt, retryAfter: Math.max(1, Math.ceil((resetAt - now) / 1000)) };
  }

  /** Checks login path. */
  private isLoginPath(path: string): boolean { return (this.opts.loginPathPatterns ?? DEFAULT_LOGIN_PATHS).some((re) => re.test(path)); }
  /** Checks signup path. */
  private isSignupPath(path: string): boolean { return (this.opts.signupPathPatterns ?? DEFAULT_SIGNUP_PATHS).some((re) => re.test(path)); }
  /** Checks auth path. */
  private isAuthPath(path: string): boolean { return [...(this.opts.authPathPatterns ?? []), ...(this.opts.loginPathPatterns ?? DEFAULT_LOGIN_PATHS), ...(this.opts.signupPathPatterns ?? DEFAULT_SIGNUP_PATHS)].some((re) => re.test(path)); }
  /** Builds key. */
  private k(...parts: string[]): string { return this.opts.prefix + parts.join(":"); }
}

function subjects(ctx: BanDecisionContext): Array<[BanSubjectType, string]> {
  const out: Array<[BanSubjectType, string]> = [];
  if (ctx.ip) out.push(["ip", ctx.ip]);
  if (ctx.accountId) out.push(["account", ctx.accountId]);
  if (ctx.apiKey) out.push(["apiKey", ctx.apiKey]);
  return out;
}
function normalize(v: string): string { return v.trim().toLowerCase(); }

/** Throws ZelAIError when evaluation is banned/rate-limited. */
export function assertNotBanned(evaluation: BanEvaluation): void {
  if (evaluation.allowed) return;
  const rec = evaluation.banned;
  throw new ZelAIError(rec?.message || "Access banned", {
    status: 403, code: `banned_${rec?.subjectType ?? "access"}`, type: "security_error",
    details: { ban: rec as unknown as Record<string, unknown>, actions: evaluation.actions, rateLimit: evaluation.rateLimit as unknown as Record<string, unknown> },
  });
}
