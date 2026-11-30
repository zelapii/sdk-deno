import { ZelAI } from "./client.ts";
import { ZelAIError } from "../lib/errors.ts";
import { Guardrails, type GuardrailResult } from "./guardrails.ts";
import { BanManager, MemoryBanStore, type BanStore, type BanEvaluation } from "./ban.ts";

/** Worker env bindings. */
export interface WorkerEnv {
  /** ZelAI API key. */ ZELAI_API_KEY?: string;
  /** ZelAI base URL. */ ZELAI_BASE_URL?: string;
  /** Worker auth token. */ WORKER_AUTH_TOKEN?: string;
  /** Ban store. */ BAN_STORE?: BanStore;
  /** Additional bindings. */ [key: string]: unknown;
}

/** Worker auth context. */
export interface WorkerAuthContext {
  /** Request. */ request: Request;
  /** Env. */ env: WorkerEnv;
  /** Bearer token. */ token?: string;
  /** Client IP. */ ip?: string;
  /** Account id. */ accountId?: string;
  /** API key id. */ apiKeyId?: string;
}

/** Worker security context. */
export interface WorkerSecurityContext extends WorkerAuthContext {
  /** Path. */ path: string;
  /** Method. */ method: string;
  /** Body. */ body?: unknown;
}

/** Worker hooks. */
export interface WorkerHooks {
  /** Before request. */ beforeRequest?: (req: Request, body: unknown, env: WorkerEnv) => Promise<void> | void;
  /** After response. */ afterResponse?: (response: Response, env: WorkerEnv) => Promise<Response | void> | void;
  /** On error. */ onError?: (error: unknown, req: Request, env: WorkerEnv) => Promise<Response | void> | void;
  /** Identify account. */ identifyAccount?: (ctx: WorkerSecurityContext) => Promise<string | undefined> | string | undefined;
  /** Identify API key. */ identifyApiKey?: (ctx: WorkerSecurityContext) => Promise<string | undefined> | string | undefined;
  /** On ban. */ onBan?: (evaluation: BanEvaluation, ctx: WorkerSecurityContext) => Promise<void> | void;
}

/** Worker security options. */
export interface WorkerSecurityOptions {
  /** Ban store. */ banStore?: BanStore;
  /** Ban manager. */ banManager?: BanManager;
  /** IP-account binding. */ ipAccountBinding?: boolean;
  /** Login path patterns. */ loginPathPatterns?: RegExp[];
  /** Signup path patterns. */ signupPathPatterns?: RegExp[];
  /** Auth path patterns. */ authPathPatterns?: RegExp[];
  /** Login rate limit. */ loginRateLimit?: { limit: number; windowSeconds: number; banAfter?: number; banSeconds?: number };
  /** Signup rate limit. */ signupRateLimit?: { limit: number; windowSeconds: number; banAfter?: number; banSeconds?: number };
  /** API rate limit. */ apiRateLimit?: { limit: number; windowSeconds: number; banAfter?: number; banSeconds?: number };
  /** Auto ban on guardrail. */ autoBanOnGuardrail?: boolean;
  /** Auto ban on spam. */ autoBanOnSpam?: boolean;
}

/** CORS options. */
export interface CorsOptions {
  /** Origin. */ origin?: string;
  /** Allow headers. */ allowHeaders?: string;
  /** Allow methods. */ allowMethods?: string;
  /** Max age. */ maxAge?: number;
}

/** Create worker options. */
export interface CreateZelAIWorkerOptions {
  /** Base path. */ basePath?: string;
  /** Client. */ client?: ZelAI;
  /** Get client. */ getClient?: (env: WorkerEnv) => ZelAI;
  /** Guardrails. */ guardrails?: Guardrails | false;
  /** CORS. */ cors?: boolean | CorsOptions;
  /** Authenticate. */ authenticate?: (ctx: WorkerAuthContext) => Promise<boolean> | boolean;
  /** Allowed endpoints. */ allowEndpoints?: string[];
  /** Expose errors. */ exposeErrors?: boolean;
  /** Hooks. */ hooks?: WorkerHooks;
  /** Security. */ security?: WorkerSecurityOptions | false;
}

const DEFAULT_ALLOWED_ENDPOINTS = [
  "/chat/completions", "/responses", "/messages", "/models", "/systemone",
  "/images/generations", "/images/edits", "/videos/generations",
  "/audio/speech", "/audio/transcriptions", "/audio/translations",
];

/** Creates a ZelAI-compatible worker gateway. */
export function createZelAIWorker(options: CreateZelAIWorkerOptions = {}): { fetch(request: Request, env?: WorkerEnv, ctx?: unknown): Promise<Response> } {
  const basePath = normalizePath(options.basePath ?? "/v1");
  const guardrails = options.guardrails === false ? undefined : options.guardrails ?? new Guardrails({ detectPromptInjection: true, detectPII: false });
  const allowed = new Set((options.allowEndpoints ?? DEFAULT_ALLOWED_ENDPOINTS).map(normalizeEndpoint));
  const defaultBanStore = new MemoryBanStore();

  return {
    /** Fetch handler. */
    async fetch(request: Request, env: WorkerEnv = {}, _ctx?: unknown): Promise<Response> {
      const cors = corsHeaders(options.cors);
      if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: cors });
      try {
        const url = new URL(request.url);
        if (!url.pathname.startsWith(basePath)) return jsonErr(404, "not_found_error", "not_found", "Not found", cors);
        const endpoint = normalizeEndpoint(url.pathname.slice(basePath.length) || "/");
        if (endpoint === "/health") return json({ ok: true }, 200, cors);
        if (!allowed.has(endpoint)) return jsonErr(404, "invalid_request_error", "endpoint_not_allowed", `Endpoint not allowed: ${endpoint}`, cors);

        const method = request.method.toUpperCase();
        if (method !== "GET" && method !== "POST") return jsonErr(405, "invalid_request_error", "method_not_allowed", "Method not allowed", cors);

        let body: unknown = undefined;
        if (method !== "GET") body = await parseBody(request);

        const ip = getClientIp(request);
        const authToken = getBearer(request);
        const secCtx: WorkerSecurityContext = { request, env, token: authToken, ip, path: endpoint, method, body };
        secCtx.accountId = await options.hooks?.identifyAccount?.(secCtx);
        secCtx.apiKeyId = await options.hooks?.identifyApiKey?.(secCtx) ?? (authToken ? hashId(authToken) : undefined);

        const banManager = getBanManager(options, env, defaultBanStore);
        if (banManager) {
          const banEval = await banManager.check({ ip, accountId: secCtx.accountId, apiKey: secCtx.apiKeyId, path: endpoint, method, userAgent: request.headers.get("user-agent") ?? undefined });
          if (!banEval.allowed) { await options.hooks?.onBan?.(banEval, secCtx); return banResponse(banEval, cors); }
        }

        if (options.authenticate) {
          const ok = await options.authenticate({ request, env, token: authToken, ip, accountId: secCtx.accountId, apiKeyId: secCtx.apiKeyId });
          if (!ok) return jsonErr(401, "authentication_error", "unauthorized", "Unauthorized", cors);
        } else if (env.WORKER_AUTH_TOKEN) {
          if (authToken !== env.WORKER_AUTH_TOKEN) return jsonErr(401, "authentication_error", "unauthorized", "Unauthorized", cors);
        }

        await options.hooks?.beforeRequest?.(request, body, env);

        if (guardrails) {
          const guardrailResult = await guardrails.evaluate({ endpoint, body, headers: request.headers }, { request, ip, userId: secCtx.accountId });
          if (!guardrailResult.ok) {
            if (banManager && options.security !== false && (options.security?.autoBanOnGuardrail ?? true)) {
              const severity = guardrailResult.violations.some((v) => v.severity === "critical" || v.severity === "high");
              if (severity) await banManager.reportSpam({ ip, accountId: secCtx.accountId, apiKey: secCtx.apiKeyId, path: endpoint, method }, 2, "abuse");
            }
            return guardrailErrorResponse(guardrailResult, cors);
          }
          body = guardrailResult.sanitized ?? body;
        }

        const client = resolveClient(options, env);
        const upstreamHeaders = pickUpstreamHeaders(request.headers);
        const response = await dispatch(client, endpoint, method, body, upstreamHeaders);
        const finalResponse = applyCors(response, cors);
        const hooked = await options.hooks?.afterResponse?.(finalResponse, env);
        return hooked ?? finalResponse;
      } catch (err) {
        const hooked = await options.hooks?.onError?.(err, request, env);
        if (hooked) return applyCors(hooked, cors);
        return errorResponse(err, cors, options.exposeErrors ?? false);
      }
    },
  };
}

function getBanManager(options: CreateZelAIWorkerOptions, env: WorkerEnv, fallback: BanStore): BanManager | undefined {
  if (options.security === false) return undefined;
  const sec = options.security ?? {};
  if (sec.banManager) return sec.banManager;
  const store = sec.banStore ?? (env.BAN_STORE as BanStore | undefined) ?? fallback;
  return new BanManager({
    store, ipAccountBinding: sec.ipAccountBinding ?? true,
    loginPathPatterns: sec.loginPathPatterns, signupPathPatterns: sec.signupPathPatterns, authPathPatterns: sec.authPathPatterns,
    loginRateLimit: sec.loginRateLimit, signupRateLimit: sec.signupRateLimit, apiRateLimit: sec.apiRateLimit,
    autoBanOnSpam: sec.autoBanOnSpam ?? true,
  });
}
function resolveClient(options: CreateZelAIWorkerOptions, env: WorkerEnv): ZelAI {
  if (options.getClient) return options.getClient(env);
  if (options.client) return options.client;
  return new ZelAI({ apiKey: env.ZELAI_API_KEY, baseURL: env.ZELAI_BASE_URL });
}
async function dispatch(client: ZelAI, endpoint: string, method: string, body: unknown, headers: Record<string, string>): Promise<Response> {
  const opts = { headers };
  if (endpoint === "/models" && method === "GET") return json(await client.models.list(opts));
  const m = endpoint.match(/^\/models\/(.+)$/);
  if (m && method === "GET") return json(await client.models.retrieve(decodeURIComponent(m[1]!), opts));
  if (method !== "POST") return jsonErr(405, "invalid_request_error", "method_not_allowed", "Method not allowed");
  const payload = (body ?? {}) as Record<string, unknown>;
  switch (endpoint) {
    case "/chat/completions":
      if (payload.stream === true) return sseResponse(await client.chat.completions.create(payload as any, opts) as AsyncGenerator<unknown>);
      return json(await client.chat.completions.create(payload as any, opts));
    case "/responses": return json(await client.responses.create(payload, opts));
    case "/messages": return json(await client.messages.create(payload, opts));
    case "/systemone": return json(await client.systemOne.create(payload as any, opts));
    case "/images/generations": return json(await client.images.generate(payload as any, opts));
    case "/images/edits": return json(await client.images.edit(payload as any, opts));
    case "/videos/generations": return json(await client.videos.generate(payload as any, opts));
    case "/audio/speech": return new Response(await client.audio.speech.create(payload as any, opts), { status: 200, headers: { "Content-Type": "audio/mpeg" } });
    case "/audio/transcriptions": return json(await client.audio.transcriptions.create(payload as any, opts));
    case "/audio/translations": return json(await client.audio.translations.create(payload as any, opts));
    default: return jsonErr(404, "invalid_request_error", "endpoint_not_implemented", `Endpoint not implemented: ${endpoint}`);
  }
}
function sseResponse(stream: AsyncGenerator<unknown>): Response {
  const encoder = new TextEncoder();
  const rs = new ReadableStream<Uint8Array>({
    async start(controller) {
      try {
        for await (const chunk of stream) controller.enqueue(encoder.encode(`data: ${JSON.stringify(chunk)}\n\n`));
        controller.enqueue(encoder.encode("data: [DONE]\n\n"));
        controller.close();
      } catch (err) {
        const msg = err instanceof Error ? err.message : "stream_error";
        controller.enqueue(encoder.encode(`data: ${JSON.stringify({ error: { message: msg } })}\n\n`));
        controller.close();
      }
    },
  });
  return new Response(rs, { status: 200, headers: { "Content-Type": "text/event-stream; charset=utf-8", "Cache-Control": "no-cache", Connection: "keep-alive" } });
}
async function parseBody(request: Request): Promise<unknown> {
  const ct = request.headers.get("content-type") || "";
  const text = await request.text();
  if (!text) return undefined;
  if (ct.includes("application/json") || ct === "") {
    try { return JSON.parse(text); } catch (e) { throw new ZelAIError("Invalid JSON body", { status: 400, code: "invalid_json", type: "invalid_request_error", cause: e }); }
  }
  try { return JSON.parse(text); } catch { throw new ZelAIError("Invalid JSON body", { status: 400, code: "invalid_json", type: "invalid_request_error" }); }
}
function pickUpstreamHeaders(headers: Headers): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [k, v] of headers.entries()) { const lk = k.toLowerCase(); if (lk === "authorization" || lk.startsWith("x-") || lk === "user-agent") out[k] = v; }
  return out;
}
function getBearer(request: Request): string | undefined { const h = request.headers.get("authorization"); if (!h) return undefined; const m = h.match(/^Bearer\s+(.+)$/i); return m?.[1]; }
function getClientIp(request: Request): string | undefined { return request.headers.get("cf-connecting-ip") || request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || undefined; }
function hashId(value: string): string { let h = 2166136261; for (let i = 0; i < value.length; i++) { h ^= value.charCodeAt(i); h = Math.imul(h, 16777619); } return "h_" + (h >>> 0).toString(16); }
function corsHeaders(cors: CreateZelAIWorkerOptions["cors"]): Record<string, string> {
  if (cors === false) return {};
  const c = typeof cors === "object" ? cors : {};
  return { "Access-Control-Allow-Origin": c.origin ?? "*", "Access-Control-Allow-Methods": c.allowMethods ?? "GET,POST,OPTIONS", "Access-Control-Allow-Headers": c.allowHeaders ?? "Content-Type,Authorization,X-Requested-With", "Access-Control-Max-Age": String(c.maxAge ?? 86400) };
}
function applyCors(response: Response, cors: Record<string, string>): Response {
  if (!Object.keys(cors).length) return response;
  const h = new Headers(response.headers);
  for (const [k, v] of Object.entries(cors)) h.set(k, v);
  return new Response(response.body, { status: response.status, statusText: response.statusText, headers: h });
}
function json(data: unknown, status = 200, headers: Record<string, string> = {}): Response { return new Response(JSON.stringify(data), { status, headers: { "Content-Type": "application/json; charset=utf-8", ...headers } }); }
function jsonErr(status: number, type: string, code: string, message: string, headers: Record<string, string> = {}, extra: Record<string, unknown> = {}): Response { return json({ error: { message, type, code, ...extra } }, status, headers); }
function errorResponse(err: unknown, cors: Record<string, string>, expose: boolean): Response {
  if (err instanceof ZelAIError) {
    const status = err.status ?? 500;
    return json({ error: { message: err.message, type: err.type ?? (status >= 500 ? "api_error" : "invalid_request_error"), code: err.code, api_key_url: err.apiKeyUrl, retry_after: err.retryAfter, details: err.details, ...(expose ? { cause: err.cause instanceof Error ? err.cause.message : undefined } : {}) } }, status, cors);
  }
  const message = expose && err instanceof Error ? err.message : "Internal server error";
  return jsonErr(500, "api_error", "internal_error", message, cors);
}
function guardrailErrorResponse(result: GuardrailResult, cors: Record<string, string>): Response { return json({ error: { message: "Request blocked by guardrails", type: "safety_error", code: "guardrail_blocked", details: { violations: result.violations } } }, 400, cors); }
function banResponse(evaluation: BanEvaluation, cors: Record<string, string>): Response {
  const b = evaluation.banned;
  const status = b ? 403 : 429;
  return json({ error: { message: b?.message || "Access denied", type: "security_error", code: b ? `banned_${b.subjectType}` : "rate_limited", details: { ban: b, rateLimit: evaluation.rateLimit, actions: evaluation.actions } } }, status, cors);
}
function normalizePath(p: string): string { return "/" + p.replace(/^\/+|\/+$/g, ""); }
function normalizeEndpoint(p: string): string { return "/" + p.replace(/^\/+|\/+$/g, ""); }
