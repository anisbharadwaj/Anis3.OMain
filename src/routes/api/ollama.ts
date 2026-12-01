// ANIS 3.0 — Server-side proxy for the owner's local Ollama server.
// Keeps browser↔Ollama traffic same-origin (no CORS issues, no key needed —
// the local API requires none). Read-only health/discovery plus chat.

import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";

const OLLAMA_BASE = process.env.ANIS_OLLAMA_URL ?? "http://127.0.0.1:11434";

const chatSchema = z.object({
  op: z.literal("chat"),
  model: z.string().min(1).max(120),
  messages: z
    .array(
      z.object({
        role: z.enum(["system", "user", "assistant"]),
        content: z.string().min(1).max(32_000),
      }),
    )
    .min(1)
    .max(60),
  temperature: z.number().min(0).max(2).optional(),
  stream: z.boolean().optional(),
});

const showSchema = z.object({
  op: z.literal("show"),
  model: z.string().min(1).max(120),
});

const bodySchema = z.union([chatSchema, showSchema]);

async function probeOllama(path: string, init?: RequestInit): Promise<Response> {
  try {
    return await fetch(`${OLLAMA_BASE}${path}`, {
      ...init,
      signal: AbortSignal.timeout(init?.body ? 120_000 : 4_000),
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "unknown error";
    return new Response(
      JSON.stringify({
        error: `Ollama is not reachable at ${OLLAMA_BASE}. Open the Ollama Windows app (or run "ollama serve") and try again.`,
        detail: message,
      }),
      { status: 503, headers: { "Content-Type": "application/json" } },
    );
  }
}

export const Route = createFileRoute("/api/ollama")({
  server: {
    handlers: {
      // GET /api/ollama → health + installed model inventory (/api/tags).
      GET: async () => {
        const res = await probeOllama("/api/tags");
        if (!res.ok) return res;
        const data = (await res.json()) as { models?: Array<Record<string, unknown>> };
        return new Response(
          JSON.stringify({
            reachable: true,
            baseUrl: OLLAMA_BASE,
            models: data.models ?? [],
          }),
          { headers: { "Content-Type": "application/json" } },
        );
      },

      // POST /api/ollama { op: "show" | "chat" }
      POST: async ({ request }) => {
        let parsed: z.infer<typeof bodySchema>;
        try {
          parsed = bodySchema.parse(await request.json());
        } catch {
          return new Response(JSON.stringify({ error: "Invalid request body." }), {
            status: 400,
            headers: { "Content-Type": "application/json" },
          });
        }

        if (parsed.op === "show") {
          const res = await probeOllama("/api/show", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ model: parsed.model }),
          });
          if (!res.ok) return res;
          return new Response(res.body, {
            headers: { "Content-Type": "application/json" },
          });
        }

        // chat — stream passthrough when requested, JSON otherwise.
        const stream = parsed.stream === true;
        const upstream = await probeOllama("/api/chat", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            model: parsed.model,
            messages: parsed.messages,
            stream,
            options: { temperature: parsed.temperature ?? 0.8 },
          }),
        });
        if (!upstream.ok) return upstream;

        if (!stream) {
          const data = (await upstream.json()) as {
            message?: { content?: string };
            prompt_eval_count?: number;
            eval_count?: number;
          };
          return new Response(
            JSON.stringify({
              text: data.message?.content ?? "",
              input_tokens: data.prompt_eval_count ?? null,
              output_tokens: data.eval_count ?? null,
              provider: "ollama",
              model: parsed.model,
            }),
            { headers: { "Content-Type": "application/json" } },
          );
        }

        return new Response(upstream.body, {
          headers: {
            "Content-Type": "application/x-ndjson; charset=utf-8",
            "Cache-Control": "no-store",
          },
        });
      },
    },
  },
});
