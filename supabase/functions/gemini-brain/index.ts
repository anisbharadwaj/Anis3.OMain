// ANIS 3.0 — Gemini brain edge function (hardened).
// Holds the owner's Gemini API key server-side. The browser never sees the key.
//
// Security rules enforced here:
//   1. Strict origin allowlist (no wildcard CORS). Configure the app origins
//      in the ANIS_ALLOWED_ORIGINS function secret (comma-separated).
//   2. Owner-only secret administration: setkey / removekey / verify require
//      the ANIS_OWNER_TOKEN function secret in the x-anis-owner-token header.
//   3. Gemini key is sent in the x-goog-api-key header, never in the URL.
//   4. No key values are returned or logged.
//
// Routes:
//   POST { op: "status" }                              -> is key configured + model list
//   POST { op: "verify", key }        [owner]          -> verify a candidate key
//   POST { op: "setkey", key }        [owner]          -> store key (validated first)
//   POST { op: "removekey" }          [owner]          -> delete key
//   POST { op: "chat", model, messages, system }        -> non-streamed reply (JSON)
//   POST { op: "chat_stream", ... }                     -> SSE stream of text chunks
import { createClient } from "npm:@supabase/supabase-js@2";

const KEY_NAME = "gemini_api_key";

async function getKey(admin: ReturnType<typeof createClient>): Promise<string | null> {
  const { data } = await admin
    .from("server_secrets")
    .select("value")
    .eq("name", KEY_NAME)
    .maybeSingle();
  return (data?.value as string) ?? null;
}

async function setKey(admin: ReturnType<typeof createClient>, key: string | null) {
  if (key) {
    await admin
      .from("server_secrets")
      .upsert({ name: KEY_NAME, value: key, updated_at: new Date().toISOString() });
  } else {
    await admin.from("server_secrets").delete().eq("name", KEY_NAME);
  }
  cachedKeyCheck = null;
}

function allowedOrigins(): string[] {
  return (Deno.env.get("ANIS_ALLOWED_ORIGINS") ?? "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
}

function corsHeaders(req: Request): Record<string, string> {
  const origin = req.headers.get("Origin") ?? "";
  const allowed = allowedOrigins();
  const isAllowed = allowed.includes(origin);
  return {
    ...(isAllowed ? { "Access-Control-Allow-Origin": origin } : {}),
    Vary: "Origin",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers":
      "Content-Type, Authorization, Apikey, X-Client-Info, x-anis-owner-token",
    "Access-Control-Max-Age": "86400",
  };
}

const json = (req: Request, body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders(req), "Content-Type": "application/json" },
  });

const GEMINI_LIST = "https://generativelanguage.googleapis.com/v1beta/models";
const DEFAULT_MODEL = "gemini-2.0-flash";

let cachedKeyCheck: { at: number; configured: boolean; models?: string[] } | null = null;

async function listModels(key: string): Promise<string[]> {
  try {
    // Key travels in the authorization header, never in the URL query string.
    const res = await fetch(GEMINI_LIST, { headers: { "x-goog-api-key": key } });
    if (!res.ok) return [];
    const data = await res.json();
    return (data.models ?? [])
      .map((m: { name?: string }) => (m.name ?? "").replace(/^models\//, ""))
      .filter((n: string) => n && n.includes("gemini"));
  } catch {
    return [];
  }
}

function toContents(messages: { role: string; content: string }[]) {
  return messages.map((m) => ({
    role: m.role === "assistant" ? "model" : "user",
    parts: [{ text: m.content }],
  }));
}

async function verifyKey(key: string): Promise<{ ok: boolean; models: string[]; error?: string }> {
  try {
    const res = await fetch(GEMINI_LIST, { headers: { "x-goog-api-key": key } });
    if (res.status === 400 || res.status === 401) {
      return { ok: false, models: [], error: "Key rejected by Google (invalid or API disabled)." };
    }
    if (res.status === 403) {
      return {
        ok: false,
        models: [],
        error: "Key accepted shape but permission denied (API may be disabled for this project).",
      };
    }
    if (res.status === 429) {
      return { ok: false, models: [], error: "Quota exhausted for this key." };
    }
    if (!res.ok) {
      return { ok: false, models: [], error: `Google responded ${res.status}.` };
    }
    const data = await res.json();
    const models = (data.models ?? [])
      .map((m: { name?: string }) => (m.name ?? "").replace(/^models\//, ""))
      .filter((n: string) => n && n.includes("gemini"));
    return { ok: models.length > 0, models };
  } catch (e) {
    return { ok: false, models: [], error: e instanceof Error ? e.message : "Network error" };
  }
}

function isOwner(req: Request): boolean {
  const expected = Deno.env.get("ANIS_OWNER_TOKEN");
  if (!expected) return false; // owner token not configured -> admin ops disabled
  const provided = req.headers.get("x-anis-owner-token") ?? "";
  if (provided.length !== expected.length) return false;
  let diff = 0;
  for (let i = 0; i < expected.length; i++) diff |= expected.charCodeAt(i) ^ provided.charCodeAt(i);
  return diff === 0;
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS")
    return new Response(null, { status: 204, headers: corsHeaders(req) });

  if (req.method !== "POST") return json(req, { error: "POST only" }, 405);

  const admin = createClient(
    Deno.env.get("SUPABASE_URL") ?? "",
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "",
  );

  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return json(req, { error: "Invalid JSON body" }, 400);
  }
  const op = String(body.op ?? "");

  const OWNER_OPS = new Set(["verify", "setkey", "removekey"]);
  if (OWNER_OPS.has(op)) {
    if (!isOwner(req)) {
      return json(
        req,
        {
          error:
            "Owner authorization required. Configure the ANIS_OWNER_TOKEN function secret and send it in the x-anis-owner-token header.",
        },
        403,
      );
    }
  }

  try {
    if (op === "status") {
      const key = await getKey(admin);
      if (!key) return json(req, { configured: false, models: [] });
      if (cachedKeyCheck?.configured && Date.now() - cachedKeyCheck.at < 60_000) {
        return json(req, { configured: true, models: cachedKeyCheck.models });
      }
      const models = await listModels(key);
      cachedKeyCheck = { at: Date.now(), configured: models.length > 0, models };
      return json(req, { configured: models.length > 0, models });
    }

    if (op === "verify") {
      const key = String(body.key ?? "").trim();
      if (!key) return json(req, { ok: false, error: "No key provided." });
      const result = await verifyKey(key);
      return json(req, result);
    }

    if (op === "setkey") {
      const key = String(body.key ?? "").trim();
      if (!key) return json(req, { ok: false, error: "No key provided." });
      const result = await verifyKey(key);
      if (!result.ok)
        return json(req, { ok: false, error: result.error ?? "Verification failed." });
      await setKey(admin, key);
      cachedKeyCheck = { at: Date.now(), configured: true, models: result.models };
      return json(req, { ok: true, models: result.models });
    }

    if (op === "removekey") {
      await setKey(admin, null);
      return json(req, { ok: true });
    }

    if (op === "chat" || op === "chat_stream") {
      const key = await getKey(admin);
      if (!key) return json(req, { error: "GEMINI NOT CONFIGURED" }, 400);

      const messages = Array.isArray(body.messages)
        ? (body.messages as { role: string; content: string }[]).filter(
            (m) => m && typeof m.content === "string" && m.content.length < 60_000,
          )
        : [];
      if (messages.length === 0) return json(req, { error: "No messages" }, 400);
      if (messages.length > 60) messages.splice(0, messages.length - 60);

      const model = typeof body.model === "string" && body.model ? body.model : DEFAULT_MODEL;
      const system = typeof body.system === "string" ? body.system.slice(0, 20_000) : "";

      const method = op === "chat" ? "generateContent" : "streamGenerateContent?alt=sse";
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:${method}`;
      const payload: Record<string, unknown> = {
        contents: toContents(messages),
        generationConfig: { temperature: 0.8, maxOutputTokens: 4096 },
      };
      if (system) payload.systemInstruction = { parts: [{ text: system }] };

      const upstream = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-goog-api-key": key },
        body: JSON.stringify(payload),
      });

      if (!upstream.ok) {
        let msg = `Gemini error ${upstream.status}`;
        try {
          const err = await upstream.json();
          msg = err?.error?.message ?? msg;
        } catch {
          // keep default
        }
        const status = upstream.status === 429 ? 429 : upstream.status === 503 ? 503 : 502;
        return json(req, { error: msg }, status);
      }

      if (op === "chat") {
        const data = await upstream.json();
        const text =
          data?.candidates?.[0]?.content?.parts
            ?.map((p: { text?: string }) => p.text ?? "")
            .join("") ?? "";
        const usage = data?.usageMetadata ?? {};
        return json(req, {
          text,
          input_tokens: usage.promptTokenCount ?? null,
          output_tokens: usage.candidatesTokenCount ?? null,
        });
      }

      // SSE passthrough stream
      const stream = new ReadableStream({
        async start(controller) {
          const reader = upstream.body?.getReader();
          const decoder = new TextDecoder();
          let buffer = "";
          try {
            while (reader) {
              const { done, value } = await reader.read();
              if (done) break;
              buffer += decoder.decode(value, { stream: true });
              const lines = buffer.split("\n");
              buffer = lines.pop() ?? "";
              for (const line of lines) {
                const trimmed = line.trim();
                if (!trimmed.startsWith("data:")) continue;
                const dataStr = trimmed.slice(5).trim();
                if (!dataStr || dataStr === "[DONE]") continue;
                try {
                  const chunk = JSON.parse(dataStr);
                  const text =
                    chunk?.candidates?.[0]?.content?.parts
                      ?.map((p: { text?: string }) => p.text ?? "")
                      .join("") ?? "";
                  if (text) controller.enqueue(new TextEncoder().encode(text));
                  if (chunk?.usageMetadata) {
                    controller.enqueue(
                      new TextEncoder().encode(`\u0000META${JSON.stringify(chunk.usageMetadata)}`),
                    );
                  }
                } catch {
                  // skip malformed chunk
                }
              }
            }
          } catch {
            // upstream ended
          }
          controller.close();
        },
      });
      return new Response(stream, {
        headers: {
          ...corsHeaders(req),
          "Content-Type": "text/plain; charset=utf-8",
          "Cache-Control": "no-cache",
        },
      });
    }

    return json(req, { error: "Unknown op" }, 400);
  } catch (e) {
    return json(req, { error: e instanceof Error ? e.message : "Internal error" }, 500);
  }
});
