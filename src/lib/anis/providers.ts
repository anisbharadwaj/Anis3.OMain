// ANIS 3.0 — Single Provider Router.
// Every AI call (chat, agents, skills, workers) routes through here.
// Priority: local Ollama first, then owner-configured free-tier providers,
// then Gemini with an owner key. The Lovable gateway stays available as a
// clearly labelled optional fallback. No hidden paid fallback. No silent
// provider switching: the selected provider is always visible to the owner.

export type ProviderId =
  | "ollama"
  | "gemini"
  | "openrouter"
  | "groq"
  | "mistral"
  | "cohere"
  | "cloudflare"
  | "lovable-gateway";

export type ProviderHealth = "REACHABLE" | "UNREACHABLE" | "NOT_CONFIGURED" | "DEGRADED";

export interface ChatMessageInput {
  role: "user" | "assistant" | "system";
  content: string;
}

export interface NormalizedProviderError {
  kind:
    | "INVALID_KEY"
    | "PERMISSION_DENIED"
    | "QUOTA_EXHAUSTED"
    | "RATE_LIMITED"
    | "BILLING_REQUIRED"
    | "MODEL_NOT_FOUND"
    | "PROVIDER_UNAVAILABLE"
    | "TIMEOUT"
    | "CANCELLED"
    | "NETWORK"
    | "UNKNOWN";
  message: string;
  retryable: boolean;
}

export interface ChatOptions {
  model: string;
  messages: ChatMessageInput[];
  system?: string;
  temperature?: number;
  maxTokens?: number;
  signal?: AbortSignal;
}

export interface ChatResult {
  text: string;
  provider: ProviderId;
  model: string;
  inputTokens: number | null;
  outputTokens: number | null;
  latencyMs: number;
}

export interface ProviderAdapter {
  id: ProviderId;
  label: string;
  requiresKey: boolean;
  healthCheck(): Promise<ProviderHealth>;
  listModels(): Promise<string[]>;
  chat(options: ChatOptions): Promise<ChatResult>;
}

// ---------------------------------------------------------------------------
// Error normalization — map provider responses to honest statuses.
// ---------------------------------------------------------------------------

export function normalizeError(status: number, providerMessage: string): NormalizedProviderError {
  if (status === 401 || status === 403) {
    const kind =
      status === 403 && /permission|denied|not.*allowed/i.test(providerMessage)
        ? "PERMISSION_DENIED"
        : "INVALID_KEY";
    return { kind, message: providerMessage, retryable: false };
  }
  if (status === 402)
    return { kind: "BILLING_REQUIRED", message: providerMessage, retryable: false };
  if (status === 404)
    return { kind: "MODEL_NOT_FOUND", message: providerMessage, retryable: false };
  if (status === 429) {
    const kind = /quota|exhaust|credit|billing/i.test(providerMessage)
      ? "QUOTA_EXHAUSTED"
      : "RATE_LIMITED";
    return { kind, message: providerMessage, retryable: kind === "RATE_LIMITED" };
  }
  if (status >= 500)
    return { kind: "PROVIDER_UNAVAILABLE", message: providerMessage, retryable: true };
  return { kind: "UNKNOWN", message: providerMessage, retryable: false };
}

// ---------------------------------------------------------------------------
// Ollama adapter — the owner's local server at 127.0.0.1:11434. No API key.
// ---------------------------------------------------------------------------

export class OllamaAdapter implements ProviderAdapter {
  id: ProviderId = "ollama";
  label = "Ollama (local)";
  requiresKey = false;

  constructor(
    private readonly baseUrl: string = "http://127.0.0.1:11434",
    private readonly fetchImpl: typeof fetch = fetch,
  ) {}

  async healthCheck(): Promise<ProviderHealth> {
    try {
      const res = await this.fetchImpl(`${this.baseUrl}/api/tags`, {
        signal: AbortSignal.timeout(2500),
      });
      return res.ok ? "REACHABLE" : "DEGRADED";
    } catch {
      return "UNREACHABLE";
    }
  }

  async listModels(): Promise<string[]> {
    const res = await this.fetchImpl(`${this.baseUrl}/api/tags`);
    if (!res.ok) return [];
    const data = (await res.json()) as { models?: Array<{ name?: string }> };
    return (data.models ?? []).map((m) => m.name ?? "").filter(Boolean);
  }

  async chat(options: ChatOptions): Promise<ChatResult> {
    const started = Date.now();
    const messages = options.system
      ? [{ role: "system" as const, content: options.system }, ...options.messages]
      : options.messages;
    const res = await this.fetchImpl(`${this.baseUrl}/api/chat`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        model: options.model,
        messages,
        stream: false,
        options: {
          temperature: options.temperature ?? 0.8,
          ...(options.maxTokens ? { num_predict: options.maxTokens } : {}),
        },
      }),
      signal: options.signal,
    });
    if (!res.ok) {
      const msg = await res.text().catch(() => `Ollama responded ${res.status}`);
      throw normalizeError(res.status, msg.slice(0, 300));
    }
    const data = (await res.json()) as {
      message?: { content?: string };
      prompt_eval_count?: number;
      eval_count?: number;
    };
    return {
      text: data.message?.content ?? "",
      provider: "ollama",
      model: options.model,
      inputTokens: data.prompt_eval_count ?? null,
      outputTokens: data.eval_count ?? null,
      latencyMs: Date.now() - started,
    };
  }
}

/**
 * Errors that mean "this model could not LOAD on this machine" (out of RAM,
 * backend allocation failure, loader crash) rather than "the server is
 * down". For these it is worth trying another installed, smaller model.
 */
export function isModelLoadFailure(err: unknown): boolean {
  if (!err || typeof err !== "object" || !("kind" in err)) return false;
  const e = err as NormalizedProviderError;
  if (e.kind !== "PROVIDER_UNAVAILABLE" && e.kind !== "UNKNOWN") return false;
  return /allocat|loading model|load model|terminated|memory|llama[-_ ]?server/i.test(e.message);
}

/** Preference order for fallback: smaller models first. */
const OLLAMA_FALLBACK_ORDER = ["llama3.2:3b", "qwen3:4b", "qwen2.5:7b"];

export class OllamaResilientAdapter extends OllamaAdapter {
  override async chat(options: ChatOptions): Promise<ChatResult> {
    try {
      return await super.chat(options);
    } catch (err) {
      if (options.signal?.aborted || !isModelLoadFailure(err)) throw err;
      let installed: string[] = [];
      try {
        installed = await this.listModels();
      } catch {
        installed = [];
      }
      const preferred = [
        ...OLLAMA_FALLBACK_ORDER.filter((m) => installed.includes(m)),
        ...installed.filter((m) => !OLLAMA_FALLBACK_ORDER.includes(m)),
      ].filter((m) => m && m !== options.model);
      let lastError: unknown = err;
      for (const model of preferred.slice(0, 3)) {
        try {
          return await super.chat({ ...options, model });
        } catch (nextErr) {
          if (options.signal?.aborted) throw nextErr;
          lastError = nextErr;
          if (!isModelLoadFailure(nextErr)) throw nextErr;
        }
      }
      throw lastError;
    }
  }
}

// ---------------------------------------------------------------------------
// OpenAI-compatible adapters: OpenRouter, Groq (owner keys, server-side only).
// ---------------------------------------------------------------------------

export class OpenAICompatibleAdapter implements ProviderAdapter {
  id: ProviderId;
  label: string;
  requiresKey = true;

  constructor(
    id: Exclude<ProviderId, "ollama">,
    label: string,
    private readonly baseUrl: string,
    private readonly getKey: () => string | null,
    private readonly fetchImpl: typeof fetch = fetch,
  ) {
    this.id = id;
    this.label = label;
  }

  private headers(): HeadersInit {
    const key = this.getKey();
    if (!key)
      throw {
        kind: "NOT_CONFIGURED",
        message: "No API key configured for this provider.",
        retryable: false,
      };
    return {
      "Content-Type": "application/json",
      Authorization: `Bearer ${key}`,
    };
  }

  async healthCheck(): Promise<ProviderHealth> {
    if (!this.getKey()) return "NOT_CONFIGURED";
    try {
      const res = await this.fetchImpl(this.baseUrl.replace(/\/$/, "") + "/models", {
        headers: this.headers(),
        signal: AbortSignal.timeout(5000),
      });
      return res.ok ? "REACHABLE" : "DEGRADED";
    } catch {
      return "UNREACHABLE";
    }
  }

  async listModels(): Promise<string[]> {
    if (!this.getKey()) return [];
    const res = await this.fetchImpl(this.baseUrl.replace(/\/$/, "") + "/models", {
      headers: this.headers(),
    });
    if (!res.ok) return [];
    const data = (await res.json()) as { data?: Array<{ id?: string }> };
    return (data.data ?? []).map((m) => m.id ?? "").filter(Boolean);
  }

  async chat(options: ChatOptions): Promise<ChatResult> {
    const started = Date.now();
    const messages = options.system
      ? [{ role: "system" as const, content: options.system }, ...options.messages]
      : options.messages;
    const res = await this.fetchImpl(this.baseUrl.replace(/\/$/, "") + "/chat/completions", {
      method: "POST",
      headers: this.headers(),
      body: JSON.stringify({
        model: options.model,
        messages,
        stream: false,
        temperature: options.temperature ?? 0.8,
        ...(options.maxTokens ? { max_tokens: options.maxTokens } : {}),
      }),
      signal: options.signal,
    });
    if (!res.ok) {
      const msg = await res.text().catch(() => `Provider responded ${res.status}`);
      throw normalizeError(res.status, msg.slice(0, 300));
    }
    const data = (await res.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
      usage?: { prompt_tokens?: number; completion_tokens?: number };
    };
    return {
      text: data.choices?.[0]?.message?.content ?? "",
      provider: this.id,
      model: options.model,
      inputTokens: data.usage?.prompt_tokens ?? null,
      outputTokens: data.usage?.completion_tokens ?? null,
      latencyMs: Date.now() - started,
    };
  }
}

// ---------------------------------------------------------------------------
// Lovable gateway adapter — optional, clearly labelled fallback.
// ---------------------------------------------------------------------------

export interface GatewayChatFn {
  (
    input: { model: string; messages: ChatMessageInput[] },
    opts: { signal?: AbortSignal },
  ): Promise<AsyncIterable<{ choices?: Array<{ delta?: { content?: string } }> }>>;
}

export class LovableGatewayAdapter implements ProviderAdapter {
  id: ProviderId = "lovable-gateway";
  label = "Lovable AI Gateway (optional fallback)";
  requiresKey = false;

  constructor(
    private readonly gateway: GatewayChatFn,
    private readonly defaultModel = "google/gemini-3.8-flash",
  ) {}

  async healthCheck(): Promise<ProviderHealth> {
    return typeof this.gateway === "function" ? "REACHABLE" : "NOT_CONFIGURED";
  }

  async listModels(): Promise<string[]> {
    return [this.defaultModel];
  }

  async chat(options: ChatOptions): Promise<ChatResult> {
    const started = Date.now();
    const messages = options.system
      ? [{ role: "system" as const, content: options.system }, ...options.messages]
      : options.messages;
    const stream = await this.gateway(
      { model: options.model || this.defaultModel, messages },
      { signal: options.signal },
    );
    let text = "";
    for await (const event of stream) {
      const delta = event.choices?.[0]?.delta?.content;
      if (typeof delta === "string") text += delta;
    }
    return {
      text,
      provider: "lovable-gateway",
      model: options.model || this.defaultModel,
      inputTokens: null,
      outputTokens: null,
      latencyMs: Date.now() - started,
    };
  }
}

// ---------------------------------------------------------------------------
// Gemini adapter — calls the owner's stored key through the hardened
// gemini-brain Edge Function (the browser never touches the key).
// ---------------------------------------------------------------------------

// ---------------------------------------------------------------------------
// Gemini brain endpoint resolution
// ---------------------------------------------------------------------------

export interface BrainEndpoint {
  url: string | null;
  headers: Record<string, string>;
}

/**
 * Resolves the gemini-brain Edge Function endpoint and the headers needed to
 * call it from a trusted backend. Priority: explicit env URL, then the public
 * VITE_SUPABASE_URL + /functions/v1/gemini-brain. Supabase functions require
 * the (public) anon key as Bearer/apikey — without it the platform returns 401
 * even though the Gemini key itself is stored server-side.
 */
export function brainEndpointConfig(input: {
  envBrainUrl?: string | null;
  supabaseUrl?: string | null;
  supabaseAnonKey?: string | null;
}): BrainEndpoint {
  const direct = input.envBrainUrl?.trim() || null;
  const base = input.supabaseUrl?.trim() || "";
  const derived =
    /^https:\/\/.+/.test(base) && !base.includes("placeholder")
      ? `${base.replace(/\/+$/, "")}/functions/v1/gemini-brain`
      : null;
  const url = direct || derived;
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  const key = input.supabaseAnonKey?.trim() || "";
  if (url && key && !key.includes("placeholder")) {
    headers["Authorization"] = `Bearer ${key}`;
    headers["apikey"] = key;
  }
  return { url, headers };
}

export interface BrainInvokeResult {
  ok: boolean;
  configured?: boolean | undefined;
  models?: string[] | undefined;
  text?: string | undefined;
  error?: string | undefined;
  status?: number | undefined;
}

export class GeminiBrainAdapter implements ProviderAdapter {
  id: ProviderId = "gemini";
  label = "Google Gemini (owner key, server-held)";
  requiresKey = true;

  constructor(
    private readonly invokeFn: (body: Record<string, unknown>) => Promise<BrainInvokeResult>,
  ) {}

  async healthCheck(): Promise<ProviderHealth> {
    const res = await this.invokeFn({ op: "status" }).catch(() => null);
    if (!res) return "UNREACHABLE";
    return res.configured ? "REACHABLE" : "NOT_CONFIGURED";
  }

  async listModels(): Promise<string[]> {
    const res = await this.invokeFn({ op: "status" }).catch(() => null);
    return res?.models ?? [];
  }

  async chat(options: ChatOptions): Promise<ChatResult> {
    const started = Date.now();
    const res = await this.invokeFn({
      op: "chat",
      model: options.model,
      system: options.system ?? "",
      messages: options.messages.map((m) => ({ role: m.role, content: m.content })),
    });
    if (!res.ok) {
      throw normalizeError(res.status ?? 502, res.error ?? "Gemini brain call failed.");
    }
    return {
      text: res.text ?? "",
      provider: "gemini",
      model: options.model,
      inputTokens: null,
      outputTokens: null,
      latencyMs: Date.now() - started,
    };
  }
}

// ---------------------------------------------------------------------------
// Gemini DIRECT adapter — calls Google from this trusted server with a key
// from the owner's LOCAL key file (config/api_keys.json). Used when the file
// has a Gemini key, so chat works even with no Supabase vault configured.
// ---------------------------------------------------------------------------

const GEMINI_LIST_URL = "https://generativelanguage.googleapis.com/v1beta/models";

export class GeminiDirectAdapter implements ProviderAdapter {
  id: ProviderId = "gemini";
  label = "Google Gemini (local key file)";
  requiresKey = true;

  constructor(
    private readonly getKey: () => string | null,
    private readonly fetchImpl: typeof fetch = fetch,
  ) {}

  async healthCheck(): Promise<ProviderHealth> {
    const models = await this.listModels();
    return models.length > 0 ? "REACHABLE" : "NOT_CONFIGURED";
  }

  async listModels(): Promise<string[]> {
    const key = this.getKey();
    if (!key) return [];
    try {
      const res = await this.fetchImpl(GEMINI_LIST_URL, {
        headers: { "x-goog-api-key": key },
        signal: AbortSignal.timeout(8000),
      });
      if (!res.ok) return [];
      const data = (await res.json()) as { models?: Array<{ name?: string }> };
      return (data.models ?? [])
        .map((m) => (m.name ?? "").replace(/^models\//, ""))
        .filter((n) => n && n.includes("gemini"));
    } catch {
      return [];
    }
  }

  async chat(options: ChatOptions): Promise<ChatResult> {
    const started = Date.now();
    const key = this.getKey();
    if (!key) {
      throw {
        kind: "PROVIDER_UNAVAILABLE",
        message: "No Gemini key in the local key file.",
        retryable: false,
      } as NormalizedProviderError;
    }
    const contents = options.messages.map((m) => ({
      role: m.role === "assistant" ? "model" : "user",
      parts: [{ text: m.content }],
    }));
    const payload: Record<string, unknown> = {
      contents,
      generationConfig: {
        temperature: options.temperature ?? 0.8,
        ...(options.maxTokens ? { maxOutputTokens: options.maxTokens } : {}),
      },
    };
    if (options.system) payload["systemInstruction"] = { parts: [{ text: options.system }] };
    const model = options.model || "gemini-2.0-flash";
    const res = await this.fetchImpl(
      `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-goog-api-key": key },
        body: JSON.stringify(payload),
        ...(options.signal ? { signal: options.signal } : {}),
      },
    );
    if (!res.ok) {
      const msg = await res.text().catch(() => `Google responded ${res.status}`);
      throw normalizeError(res.status, msg.slice(0, 300));
    }
    const data = (await res.json()) as {
      candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
      usageMetadata?: { promptTokenCount?: number; candidatesTokenCount?: number };
    };
    return {
      text: data.candidates?.[0]?.content?.parts?.map((p) => p.text ?? "").join("") ?? "",
      provider: "gemini",
      model,
      inputTokens: data.usageMetadata?.promptTokenCount ?? null,
      outputTokens: data.usageMetadata?.candidatesTokenCount ?? null,
      latencyMs: Date.now() - started,
    };
  }
}

// ---------------------------------------------------------------------------
// Vault-backed OpenAI-compatible adapters (OpenRouter, Groq, Mistral) — call
// the gemini-brain Edge Function's proxy op so the key stays in the server
// vault and the browser/server code never handles the raw key value.
// ---------------------------------------------------------------------------

export const BRAIN_PROXY_PROVIDERS = ["openrouter", "groq", "mistral"] as const;

export type BrainProxyProvider = (typeof BRAIN_PROXY_PROVIDERS)[number];

export class BrainProxyAdapter implements ProviderAdapter {
  id: ProviderId;
  label: string;
  requiresKey = true;

  constructor(
    id: BrainProxyProvider,
    label: string,
    private readonly invokeFn: (body: Record<string, unknown>) => Promise<BrainInvokeResult>,
  ) {
    this.id = id;
    this.label = label;
  }

  async healthCheck(): Promise<ProviderHealth> {
    const res = await this.invokeFn({ op: "status", provider: this.id }).catch(() => null);
    if (!res) return "UNREACHABLE";
    return res.configured ? "REACHABLE" : "NOT_CONFIGURED";
  }

  async listModels(): Promise<string[]> {
    const res = await this.invokeFn({ op: "status", provider: this.id }).catch(() => null);
    return res?.models ?? [];
  }

  async chat(options: ChatOptions): Promise<ChatResult> {
    const started = Date.now();
    const res = await this.invokeFn({
      op: "proxy",
      provider: this.id,
      model: options.model,
      system: options.system ?? "",
      messages: options.messages.map((m) => ({ role: m.role, content: m.content })),
    });
    if (!res.ok) {
      throw normalizeError(res.status ?? 502, res.error ?? "Vault proxy call failed.");
    }
    return {
      text: res.text ?? "",
      provider: this.id,
      model: options.model,
      inputTokens: null,
      outputTokens: null,
      latencyMs: Date.now() - started,
    };
  }
}

// ---------------------------------------------------------------------------
// Router
// ---------------------------------------------------------------------------

export interface RouterConfig {
  /** Order matters: earlier entries are tried first. */
  priority: ProviderId[];
  /** Owner-selected default local model (e.g. qwen3:4b). */
  localModel: string;
  /** Cloud models are only tried when their provider is verified+enabled. */
  enabledProviders: ProviderId[];
}

export const DEFAULT_ROUTER_CONFIG: RouterConfig = {
  priority: ["ollama", "gemini", "lovable-gateway"],
  localModel: "qwen3:4b",
  enabledProviders: ["ollama", "lovable-gateway"],
};

export interface RouterAttempt {
  provider: ProviderId;
  status: "success" | "skipped" | "failed";
  reason?: string;
}

export interface RoutedChatResult extends ChatResult {
  attempts: RouterAttempt[];
  fellBack: boolean;
}

export class ProviderRouter {
  constructor(
    private readonly adapters: ProviderAdapter[],
    private readonly config: RouterConfig = DEFAULT_ROUTER_CONFIG,
  ) {}

  setConfig(config: RouterConfig): void {
    this.config = config;
  }

  adapterFor(id: ProviderId): ProviderAdapter | undefined {
    return this.adapters.find((a) => a.id === id);
  }

  /** Resolve a chat request through the configured priority chain. */
  async chat(options: Omit<ChatOptions, "model"> & { model?: string }): Promise<RoutedChatResult> {
    const attempts: RouterAttempt[] = [];
    const chain = this.config.priority.filter((p) => this.config.enabledProviders.includes(p));

    if (chain.length === 0) {
      throw new Error("No AI provider is enabled. Configure Ollama or a provider key in Settings.");
    }

    for (const providerId of chain) {
      const adapter = this.adapterFor(providerId);
      if (!adapter) {
        attempts.push({
          provider: providerId,
          status: "skipped",
          reason: "adapter not registered",
        });
        continue;
      }
      if (adapter.requiresKey && providerId !== "gemini") {
        attempts.push({ provider: providerId, status: "skipped", reason: "no key configured" });
        continue;
      }
      try {
        const health = await adapter.healthCheck();
        if (health !== "REACHABLE") {
          attempts.push({ provider: providerId, status: "skipped", reason: `provider ${health}` });
          continue;
        }
        const model =
          providerId === "ollama"
            ? (options.model ?? this.config.localModel)
            : (options.model ?? (await adapter.listModels())[0]);
        if (!model) {
          attempts.push({ provider: providerId, status: "skipped", reason: "no model available" });
          continue;
        }
        const result = await adapter.chat({ ...options, model });
        attempts.push({ provider: providerId, status: "success" });
        return {
          ...result,
          attempts,
          fellBack: attempts.filter((a) => a.status === "skipped").length > 0,
        };
      } catch (err) {
        if (err && typeof err === "object" && "kind" in err) {
          const e = err as NormalizedProviderError;
          attempts.push({
            provider: providerId,
            status: "failed",
            reason: `${e.kind}: ${e.message}`,
          });
          if (e.kind === "CANCELLED") throw err;
        } else {
          attempts.push({
            provider: providerId,
            status: "failed",
            reason: err instanceof Error ? err.message : String(err),
          });
        }
      }
    }

    throw new Error(
      `All providers failed. Attempts: ${attempts.map((a) => `${a.provider}=${a.status}${a.reason ? ` (${a.reason})` : ""}`).join("; ")}`,
    );
  }

  /** Live status of every registered adapter for the Settings UI. */
  async status(): Promise<
    Array<{ provider: ProviderId; label: string; health: ProviderHealth; models: string[] }>
  > {
    return Promise.all(
      this.adapters.map(async (a) => ({
        provider: a.id,
        label: a.label,
        health: await a.healthCheck(),
        models: a.healthCheck === undefined ? [] : await a.listModels().catch(() => []),
      })),
    );
  }
}
