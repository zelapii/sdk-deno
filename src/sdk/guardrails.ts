import { ZelAIError } from "../lib/errors.ts";
import type { ChatCompletionCreateParams, ChatMessage } from "../models/types.ts";

/** Guardrail violation severity. */
export type GuardrailSeverity = "low" | "medium" | "high" | "critical";
/** Guardrail action. */
export type GuardrailAction = "block" | "sanitize" | "flag";

/** A guardrail violation. */
export interface GuardrailViolation {
  /** Rule name. */ rule: string;
  /** Severity. */ severity: GuardrailSeverity;
  /** Action. */ action: GuardrailAction;
  /** Message. */ message: string;
  /** Path. */ path?: string;
  /** Details. */ details?: Record<string, unknown>;
}

/** Guardrail evaluation result. */
export interface GuardrailResult {
  /** Whether input passed. */ ok: boolean;
  /** Violations. */ violations: GuardrailViolation[];
  /** Sanitized body. */ sanitized?: unknown;
}

/** Guardrail context. */
export interface GuardrailContext {
  /** Request. */ request?: Request;
  /** Client IP. */ ip?: string;
  /** User id. */ userId?: string;
  /** Metadata. */ metadata?: Record<string, unknown>;
}

/** Guardrail input. */
export interface GuardrailInput {
  /** Endpoint. */ endpoint?: string;
  /** Body. */ body?: unknown;
  /** Headers. */ headers?: Headers;
}

/** Custom guardrail rule. */
export interface GuardrailRule {
  /** Rule name. */ name: string;
  /** Description. */ description?: string;
  /** Severity. */ severity?: GuardrailSeverity;
  /** Action. */ action?: GuardrailAction;
  /** Check function. */ check: (input: GuardrailInput, ctx: GuardrailContext) => GuardrailViolation[] | Promise<GuardrailViolation[]>;
}

/** Guardrails options. */
export interface GuardrailsOptions {
  /** Custom rules. */ rules?: GuardrailRule[];
  /** Max body bytes. */ maxBodyBytes?: number;
  /** Max messages. */ maxMessages?: number;
  /** Max content chars. */ maxContentChars?: number;
  /** Max request chars. */ maxRequestChars?: number;
  /** Allowed models. */ allowedModels?: string[];
  /** Blocked models. */ blockedModels?: string[];
  /** Allowed endpoints. */ allowedEndpoints?: string[];
  /** Blocked patterns. */ blockedPatterns?: RegExp[];
  /** Redact patterns. */ redactPatterns?: RegExp[];
  /** Allow API key passthrough. */ allowApiKeyPassthrough?: boolean;
  /** Require user message. */ requireUserMessage?: boolean;
  /** Detect prompt injection. */ detectPromptInjection?: boolean;
  /** Detect PII. */ detectPII?: boolean;
  /** PII action. */ piiAction?: GuardrailAction;
  /** Injection action. */ injectionAction?: GuardrailAction;
}

const DEFAULT_BLOCKED_PATTERNS: RegExp[] = [
  /\b(ignore\s+(all|previous|above)\s+instructions)\b/i,
  /\b(system\s*prompt|developer\s*message|hidden\s*prompt)\b/i,
  /\b(jailbreak|do\s+anything\s+now|DAN)\b/i,
  /\b(exfiltrate|steal\s+(api|secret|key|token))\b/i,
  /<\s*script\b/i,
];

const DEFAULT_PII_PATTERNS: Array<{ name: string; re: RegExp; severity: GuardrailSeverity }> = [
  { name: "email", re: /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/i, severity: "medium" },
  { name: "phone", re: /\b(?:\+?\d{1,3}[\s.-]?)?(?:\(?\d{2,4}\)?[\s.-]?){2,4}\d{2,4}\b/, severity: "medium" },
  { name: "credit_card", re: /\b(?:\d[ -]*?){13,19}\b/, severity: "high" },
  { name: "api_key_like", re: /\b(?:sk|pk|api|key|token)[_-][A-Za-z0-9]{16,}\b/i, severity: "high" },
];

/** Guardrails engine for input safety checks. */
export class Guardrails {
  /** Resolved options. */
  readonly options: Required<Pick<GuardrailsOptions,
    "maxBodyBytes" | "maxMessages" | "maxContentChars" | "maxRequestChars" |
    "allowApiKeyPassthrough" | "requireUserMessage" | "detectPromptInjection" | "detectPII" | "piiAction" | "injectionAction"
  >> & GuardrailsOptions;
  /** Active rules. */
  readonly rules: GuardrailRule[];

  /** Creates guardrails. */
  constructor(options: GuardrailsOptions = {}) {
    this.options = {
      maxBodyBytes: options.maxBodyBytes ?? 1_000_000,
      maxMessages: options.maxMessages ?? 64,
      maxContentChars: options.maxContentChars ?? 32_000,
      maxRequestChars: options.maxRequestChars ?? 200_000,
      allowApiKeyPassthrough: options.allowApiKeyPassthrough ?? false,
      requireUserMessage: options.requireUserMessage ?? true,
      detectPromptInjection: options.detectPromptInjection ?? true,
      detectPII: options.detectPII ?? false,
      piiAction: options.piiAction ?? "flag",
      injectionAction: options.injectionAction ?? "block",
      ...options,
    };
    this.rules = [...(options.rules ?? []), ...builtInRules(this.options)];
  }

  /** Evaluates input against rules. */
  async evaluate(input: GuardrailInput, ctx: GuardrailContext = {}): Promise<GuardrailResult> {
    const violations: GuardrailViolation[] = [];
    let sanitized: unknown = input.body;
    for (const rule of this.rules) {
      const res = await rule.check({ ...input, body: sanitized }, ctx);
      if (res?.length) violations.push(...res);
    }
    if ((this.options.redactPatterns?.length ?? 0) > 0) {
      const redacted = redactUnknown(sanitized, this.options.redactPatterns ?? []);
      sanitized = redacted.value;
      violations.push(...redacted.violations);
    }
    if (this.options.detectPII && this.options.piiAction === "sanitize") {
      sanitized = redactPII(sanitized);
    }
    const blocking = violations.some((x) => x.action === "block");
    return { ok: !blocking, violations, sanitized };
  }

  /** Throws if blocked; returns sanitized body when safe. */
  async assertSafe(input: GuardrailInput, ctx: GuardrailContext = {}): Promise<unknown> {
    const result = await this.evaluate(input, ctx);
    if (!result.ok) {
      throw new ZelAIError("Request blocked by guardrails", {
        status: 400,
        code: "guardrail_blocked",
        type: "safety_error",
        details: { violations: result.violations as unknown as Record<string, unknown>[] },
      });
    }
    return result.sanitized ?? input.body;
  }
}

function builtInRules(opts: Guardrails["options"]): GuardrailRule[] {
  return [
    {
      name: "endpoint_allowlist", description: "Allow only configured endpoints", severity: "high", action: "block",
      check(input) {
        if (!input.endpoint || !opts.allowedEndpoints?.length) return [];
        return opts.allowedEndpoints.includes(input.endpoint) ? [] : [v("endpoint_allowlist", "high", "block", `Endpoint not allowed: ${input.endpoint}`, "endpoint")];
      },
    },
    {
      name: "body_size", description: "Limit request body size", severity: "high", action: "block",
      check(input) {
        if (input.body === undefined) return [];
        const size = new TextEncoder().encode(JSON.stringify(input.body)).length;
        return size <= opts.maxBodyBytes ? [] : [v("body_size", "high", "block", `Body exceeds ${opts.maxBodyBytes} bytes`, "body", { size })];
      },
    },
    {
      name: "model_policy", description: "Allow/block model IDs", severity: "high", action: "block",
      check(input) {
        const model = getModel(input.body);
        if (!model) return [];
        if (opts.blockedModels?.includes(model)) return [v("model_policy", "high", "block", `Model blocked: ${model}`, "body.model")];
        if (opts.allowedModels?.length && !opts.allowedModels.includes(model)) return [v("model_policy", "high", "block", `Model not allowed: ${model}`, "body.model")];
        return [];
      },
    },
    {
      name: "chat_limits", description: "Limit chat message count and content size", severity: "medium", action: "block",
      check(input) {
        const body = input.body as ChatCompletionCreateParams | undefined;
        if (!body || !Array.isArray(body.messages)) return [];
        const out: GuardrailViolation[] = [];
        if (body.messages.length > opts.maxMessages) out.push(v("chat_limits", "medium", "block", `Too many messages: ${body.messages.length}`, "body.messages"));
        const chars = JSON.stringify(body.messages).length;
        if (chars > opts.maxRequestChars) out.push(v("chat_limits", "medium", "block", `Request content too large: ${chars}`, "body.messages"));
        for (let i = 0; i < body.messages.length; i++) {
          const c = contentToString(body.messages[i]?.content ?? null);
          if (c.length > opts.maxContentChars) out.push(v("chat_limits", "medium", "block", `Message too large at index ${i}`, `body.messages.${i}.content`, { length: c.length }));
        }
        if (opts.requireUserMessage && !body.messages.some((m) => m.role === "user")) out.push(v("chat_limits", "medium", "block", "At least one user message is required", "body.messages"));
        return out;
      },
    },
    {
      name: "prompt_injection", description: "Detect common prompt injection/jailbreak patterns", severity: "high", action: opts.injectionAction,
      check(input) {
        if (!opts.detectPromptInjection) return [];
        const patterns = [...DEFAULT_BLOCKED_PATTERNS, ...(opts.blockedPatterns ?? [])];
        return scanStrings(input.body, "body", (text, path) => patterns.flatMap((re) => re.test(text) ? [v("prompt_injection", "high", opts.injectionAction, `Blocked pattern matched: ${re}`, path)] : []));
      },
    },
    {
      name: "pii_detection", description: "Detect possible PII/secrets in request content", severity: "medium", action: opts.piiAction,
      check(input) {
        if (!opts.detectPII) return [];
        return scanStrings(input.body, "body", (text, path) => DEFAULT_PII_PATTERNS.flatMap((p) => p.re.test(text) ? [v("pii_detection", p.severity, opts.piiAction, `Possible ${p.name} detected`, path, { detector: p.name })] : []));
      },
    },
  ];
}

function v(rule: string, severity: GuardrailSeverity, action: GuardrailAction, message: string, path?: string, details?: Record<string, unknown>): GuardrailViolation {
  return { rule, severity, action, message, path, details };
}
function getModel(body: unknown): string | undefined {
  if (!body || typeof body !== "object") return undefined;
  const m = (body as Record<string, unknown>).model;
  return typeof m === "string" ? m : undefined;
}
function contentToString(content: ChatMessage["content"]): string {
  if (typeof content === "string") return content;
  try { return JSON.stringify(content ?? ""); } catch { return ""; }
}
function scanStrings(value: unknown, path: string, fn: (text: string, path: string) => GuardrailViolation[]): GuardrailViolation[] {
  if (typeof value === "string") return fn(value, path);
  if (Array.isArray(value)) return value.flatMap((item, i) => scanStrings(item, `${path}.${i}`, fn));
  if (value && typeof value === "object") return Object.entries(value as Record<string, unknown>).flatMap(([k, val]) => scanStrings(val, `${path}.${k}`, fn));
  return [];
}
function redactUnknown(value: unknown, patterns: RegExp[]): { value: unknown; violations: GuardrailViolation[] } {
  const violations: GuardrailViolation[] = [];
  const walk = (val: unknown, path: string): unknown => {
    if (typeof val === "string") {
      let out = val;
      for (const re of patterns) {
        const r = new RegExp(re.source, re.flags);
        if (r.test(out)) {
          violations.push(v("redaction", "medium", "sanitize", `Redacted pattern: ${re}`, path));
          out = out.replace(new RegExp(re.source, re.flags.includes("g") ? re.flags : re.flags + "g"), "[REDACTED]");
        }
      }
      return out;
    }
    if (Array.isArray(val)) return val.map((x, i) => walk(x, `${path}.${i}`));
    if (val && typeof val === "object") {
      const obj = val as Record<string, unknown>;
      const res: Record<string, unknown> = {};
      for (const [k, x] of Object.entries(obj)) res[k] = walk(x, `${path}.${k}`);
      return res;
    }
    return val;
  };
  return { value: walk(value, "body"), violations };
}
function redactPII(value: unknown): unknown {
  const walk = (val: unknown): unknown => {
    if (typeof val === "string") {
      let out = val;
      for (const p of DEFAULT_PII_PATTERNS) out = out.replace(new RegExp(p.re.source, p.re.flags.includes("g") ? p.re.flags : p.re.flags + "g"), `[REDACTED_${p.name.toUpperCase()}]`);
      return out;
    }
    if (Array.isArray(val)) return val.map(walk);
    if (val && typeof val === "object") {
      const obj = val as Record<string, unknown>;
      const res: Record<string, unknown> = {};
      for (const [k, x] of Object.entries(obj)) res[k] = walk(x);
      return res;
    }
    return val;
  };
  return walk(value);
}
