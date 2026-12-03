import { createClient } from "@supabase/supabase-js";

const url =
  (import.meta.env.VITE_SUPABASE_URL as string | undefined) ?? "https://placeholder.supabase.co";
const anonKey =
  (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined) ?? "placeholder-anon-key";

export const SUPABASE_CONFIGURED =
  Boolean(import.meta.env.VITE_SUPABASE_URL) && Boolean(import.meta.env.VITE_SUPABASE_ANON_KEY);

export const supabase = createClient(url, anonKey);

export interface GeminiStatus {
  configured: boolean;
  models: string[];
}

export const SERVER_HELD_PROVIDERS = ["gemini", "openrouter", "groq", "mistral"] as const;

// ---------------------------------------------------------------------------
// Brain client — talks ONLY to same-origin ANIS server routes. The Gemini key
// lives in the server vault (or the owner's local key file); the browser never
// sees or sends key values anywhere except the one install call.
// ---------------------------------------------------------------------------

interface VaultProviderStatus {
  provider: string;
  configured: boolean;
  models: string[];
}

async function postJson<T>(path: string, body: unknown): Promise<T> {
  const res = await fetch(path, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const data = (await res.json().catch(() => ({}))) as T & { error?: string };
  if (!res.ok) throw new Error((data as { error?: string }).error ?? `Request failed (${res.status})`);
  return data as T;
}

/** Parse the /api/chat SSE stream, calling onChunk with text deltas. */
async function consumeChatSse(
  res: Response,
  onChunk: (t: string) => void,
): Promise<{ text: string; provider: string }> {
  const reader = res.body?.getReader();
  if (!reader) throw new Error("The chat server did not return a stream.");
  const decoder = new TextDecoder();
  let text = "";
  let provider = "";
  let buffer = "";
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const parts = buffer.split("\n\n");
    buffer = parts.pop() ?? "";
    for (const part of parts) {
      const line = part.trim();
      if (!line.startsWith("data:")) continue;
      const payload = line.slice(5).trim();
      if (payload === "[DONE]") continue;
      try {
        const evt = JSON.parse(payload) as { delta?: string; provider?: string; error?: string };
        if (evt.provider) provider = evt.provider;
        if (evt.error) throw new Error(evt.error);
        if (typeof evt.delta === "string" && evt.delta) {
          text += evt.delta;
          onChunk(evt.delta);
        }
      } catch (e) {
        if (e instanceof Error && e.message !== "Unexpected end of JSON input") {
          // error events surface; parse glitches are skipped
          if (/error/i.test(e.message) && !/Unexpected|JSON/i.test(e.message)) throw e;
        }
      }
    }
  }
  return { text, provider };
}

async function chatViaServer(opts: {
  model?: string;
  system: string;
  messages: { role: string; content: string }[];
}, onChunk: (t: string) => void, signal?: AbortSignal): Promise<{ text: string; input_tokens: number | null; output_tokens: number | null }> {
  const messages = opts.messages
    .filter((m) => (m.role === "user" || m.role === "assistant") && typeof m.content === "string" && m.content.length > 0)
    .map((m) => ({ role: m.role as "user" | "assistant", content: m.content.slice(0, 12000) }));
  if (messages.length === 0) throw new Error("No messages to send.");
  const res = await fetch("/api/chat", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      mode: "assistant",
      system: opts.system.slice(0, 20000),
      ...(opts.model ? { model: opts.model } : {}),
      messages,
    }),
    signal,
  });
  if (!res.ok) {
    const data = (await res.json().catch(() => ({}))) as { error?: string };
    throw new Error(data.error ?? `Request failed (${res.status})`);
  }
  const { text } = await consumeChatSse(res, onChunk);
  return { text, input_tokens: null, output_tokens: null };
}

export const brain = {
  /** Which vault-capable providers have a working key installed server-side. */
  status: async (): Promise<GeminiStatus> => {
    let vault: { providers: VaultProviderStatus[] } | null = null;
    try {
      vault = await postJson<{ providers: VaultProviderStatus[] }>("/api/vault", { op: "status" });
    } catch {
      vault = null;
    }
    let localConfigured = false;
    try {
      const res = await fetch("/api/keys");
      if (res.ok) {
        const data = (await res.json()) as { providers?: Array<{ provider: string; configured: boolean }> };
        localConfigured = (data.providers ?? []).some((p) => p.configured);
      }
    } catch {
      // local key file only exists on the owner's PC
    }
    const gemini = vault?.providers.find((p) => p.provider === "gemini");
    const models = gemini?.models ?? [];
    return {
      configured: Boolean(gemini?.configured) || localConfigured,
      models,
    };
  },

  /** Verify a candidate key with the provider (real validation call). */
  verify: async (key: string, _ownerToken?: string, provider?: string) =>
    postJson<{ ok?: boolean; status?: string; models?: string[]; message?: string; error?: string }>(
      "/api/doctor",
      { providerId: provider ?? "gemini", key },
    ),

  /** Install a verified key into the server vault (local key file fallback). */
  setKey: async (key: string, _ownerToken?: string, provider?: string): Promise<{ ok: boolean; models?: string[]; error?: string }> => {
    const p = provider ?? "gemini";
    try {
      return await postJson<{ ok: boolean; models?: string[] }>("/api/vault", {
        op: "set",
        provider: p,
        key,
      });
    } catch (vaultErr) {
      // Vault unavailable (e.g. running only on the owner's PC): the local
      // server key file keeps chat working without any cloud dependency.
      try {
        const r = await postJson<{ ok: boolean; providers?: unknown[] }>("/api/keys", {
          op: "save",
          provider: p,
          key,
        });
        if (r.ok) return { ok: true, models: [] };
      } catch {
        // fall through to the vault error
      }
      throw vaultErr instanceof Error ? vaultErr : new Error("Key install failed.");
    }
  },

  /** Remove a provider's key from the vault and the local key file. */
  removeKey: async (_ownerToken?: string, provider?: string) => {
    const providers = provider ? [provider] : SERVER_HELD_PROVIDERS;
    for (const p of providers) {
      try {
        await postJson("/api/vault", { op: "remove", provider: p });
      } catch {
        // vault may be unconfigured; still try the local file
      }
      try {
        await postJson("/api/keys", { op: "remove", provider: p });
      } catch {
        // local file may not exist off-PC
      }
    }
    return { ok: true };
  },

  /** One-shot chat (non-streamed result) through the unified chat route. */
  chat: async (opts: { model?: string; system: string; messages: { role: string; content: string }[] }) =>
    chatViaServer(opts, () => {}),
};

export interface StreamResult {
  text: string;
  input_tokens: number | null;
  output_tokens: number | null;
}

// Streams a chat reply. onChunk receives text as it arrives.
export async function streamChat(
  opts: { model: string; system: string; messages: { role: string; content: string }[] },
  onChunk: (t: string) => void,
  signal?: AbortSignal,
): Promise<StreamResult> {
  return chatViaServer(opts, onChunk, signal);
}
