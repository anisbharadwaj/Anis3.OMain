import { createClient } from "@supabase/supabase-js";

const url =
  (import.meta.env.VITE_SUPABASE_URL as string | undefined) ?? "https://placeholder.supabase.co";
const anonKey =
  (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined) ?? "placeholder-anon-key";

export const SUPABASE_CONFIGURED =
  Boolean(import.meta.env.VITE_SUPABASE_URL) && Boolean(import.meta.env.VITE_SUPABASE_ANON_KEY);

export const supabase = createClient(url, anonKey);

export const GEMINI_FN = `${url}/functions/v1/gemini-brain`;

export interface GeminiStatus {
  configured: boolean;
  models: string[];
}

async function callBrain<T>(body: Record<string, unknown>, ownerToken?: string): Promise<T> {
  const res = await fetch(GEMINI_FN, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${anonKey}`,
      apikey: anonKey,
      ...(ownerToken ? { "x-anis-owner-token": ownerToken } : {}),
    },
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({ error: `Request failed (${res.status})` }));
  if (!res.ok)
    throw new Error((data as { error?: string }).error ?? `Request failed (${res.status})`);
  return data as T;
}

export const SERVER_HELD_PROVIDERS = ["gemini", "openrouter", "groq", "mistral"] as const;

export const brain = {
  status: (provider?: string) =>
    callBrain<GeminiStatus>(provider ? { op: "status", provider } : { op: "status" }),
  verify: (key: string, ownerToken?: string, provider?: string) =>
    callBrain<{ ok: boolean; models?: string[]; error?: string }>(
      provider ? { op: "verify", key, provider } : { op: "verify", key },
      ownerToken,
    ),
  setKey: (key: string, ownerToken?: string, provider?: string) =>
    callBrain<{ ok: boolean; models?: string[]; error?: string }>(
      provider ? { op: "setkey", key, provider } : { op: "setkey", key },
      ownerToken,
    ),
  removeKey: (ownerToken?: string, provider?: string) =>
    callBrain<{ ok: boolean }>(
      provider ? { op: "removekey", provider } : { op: "removekey" },
      ownerToken,
    ),
  chat: (opts: { model: string; system: string; messages: { role: string; content: string }[] }) =>
    callBrain<{ text: string; input_tokens: number | null; output_tokens: number | null }>({
      op: "chat",
      ...opts,
    }),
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
  const res = await fetch(GEMINI_FN, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${anonKey}`,
      apikey: anonKey,
    },
    body: JSON.stringify({ op: "chat_stream", ...opts }),
    signal,
  });
  if (!res.ok) {
    const data = await res.json().catch(() => ({ error: `Request failed (${res.status})` }));
    throw new Error((data as { error?: string }).error ?? `Request failed (${res.status})`);
  }
  const reader = res.body!.getReader();
  const decoder = new TextDecoder();
  let text = "";
  let input_tokens: number | null = null;
  let output_tokens: number | null = null;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    const chunk = decoder.decode(value, { stream: true });
    let rest = chunk;
    // usage metadata arrives as a \u0000META{...} marker
    const metaIdx = rest.indexOf("\u0000META");
    if (metaIdx >= 0) {
      const metaStr = rest.slice(metaIdx + 5);
      rest = rest.slice(0, metaIdx);
      try {
        const meta = JSON.parse(metaStr);
        input_tokens = meta.promptTokenCount ?? input_tokens;
        output_tokens = meta.candidatesTokenCount ?? output_tokens;
      } catch {
        /* ignore */
      }
    }
    if (rest) {
      text += rest;
      onChunk(rest);
    }
  }
  return { text, input_tokens, output_tokens };
}
