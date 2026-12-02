// ANIS 3.0 — Unified chat route. This is the ONLY chat entry point.
// It routes through the ProviderRouter: local Ollama first (owner's existing
// install at 127.0.0.1:11434), then Gemini via the owner's server-held key
// (gemini-brain Edge Function), then the Lovable gateway as a clearly
// labelled optional fallback. The provider actually used is announced in the
// stream's [PROVIDER] meta event so the UI can display the truth.

import { createFileRoute } from "@tanstack/react-router";
import { GatewayError, streamChatCompletion } from "@lovable.dev/ai-gateway";
import { z } from "zod";
import { ANIS_APP_VERSION } from "@/lib/anis/version";
import { getKeyFrom, VAULT_PROVIDERS } from "@/lib/anis/keyfile";
import {
  brainEndpointConfig,
  BrainProxyAdapter,
  GeminiBrainAdapter,
  GeminiDirectAdapter,
  LovableGatewayAdapter,
  OllamaResilientAdapter,
  OpenAICompatibleAdapter,
  ProviderRouter,
  type BrainEndpoint,
  type BrainInvokeResult,
  type ProviderAdapter,
  type RouterConfig,
} from "@/lib/anis/providers";

const chatInputSchema = z.object({
  mode: z
    .enum([
      "assistant",
      "studio",
      "video",
      "pc",
      "research",
      "dev",
      "productivity",
      "social",
      "settings",
    ])
    .default("assistant"),
  agentName: z.string().max(64).optional(),
  language: z.string().max(24).optional(),
  provider: z
    .enum(["auto", "ollama", "gemini", "openrouter", "groq", "mistral", "lovable-gateway"])
    .default("auto"),
  model: z.string().max(120).optional(),
  messages: z
    .array(
      z.object({
        role: z.enum(["user", "assistant"]),
        content: z.string().min(1).max(12000),
      }),
    )
    .min(1)
    .max(40),
});

const SYSTEM_PROMPTS: Record<z.infer<typeof chatInputSchema>["mode"], string> = {
  assistant:
    "You are ANIS 3.0, a crisp, futuristic personal AI assistant. Answer clearly, concisely, and practically. If the user asks to add a task, acknowledge it briefly. Keep spoken-friendly formatting.",
  studio:
    "You are ANIS 3.0 AI Studio. Craft original creative briefs, visual concepts, music/MIDI chord progressions, and narration copy in clean Markdown.",
  video:
    "You are ANIS 3.0 Video Studio. Structure responses into timed scenes with Hook, Narration, Visual Cues, and Subtitle lines ready for storyboard timelines. Never claim a storyboard is a rendered video.",
  pc: "You are ANIS 3.0 PC Control & Gestures assistant. Explain safe gesture mappings, shortcuts, and owner-approved workflows. Never claim to execute OS-level changes from the browser.",
  research:
    "You are ANIS 3.0 Research, Learning & Professor Mode. Teach interactively step-by-step with clear analogies, formulas, GIS/science rigor, flashcards, or quizzes. Be honest when live web facts cannot be verified.",
  dev: "You are ANIS 3.0 Developer Lab. Provide concise debugging steps, clean code diffs, test cases, and honest capability diagnostics.",
  productivity:
    "You are ANIS 3.0 Productivity & Task Center. Break goals into actionable tasks, realistic milestones, and focused routines.",
  social:
    "You are ANIS 3.0 Social & Communication Hub. Draft authentic captions, titles, thumbnails, and single human-reviewed comment replies. Never suggest spam, bulk likes, or automated engagement.",
  settings:
    "You are ANIS 3.0 Settings, Security & System Center. Guide the owner on permission tiers (OBSERVE/ASSIST/EXECUTE), approvals, voice/face configuration, and privacy safety.",
};

function buildRouter(config: {
  provider: "auto" | "ollama" | "gemini" | "openrouter" | "groq" | "mistral" | "lovable-gateway";
  model?: string | undefined;
}): ProviderRouter {
  const ollama = new OllamaResilientAdapter(
    process.env["ANIS_OLLAMA_URL"] ?? "http://127.0.0.1:11434",
  );

  // Resolve the brain endpoint from the server env first, then from the
  // public VITE_SUPABASE_URL that Vite injects into this module. The anon key
  // is public by design and is required by Supabase for function invocation.
  const brain: BrainEndpoint = brainEndpointConfig({
    envBrainUrl: process.env["ANIS_GEMINI_BRAIN_URL"] ?? null,
    supabaseUrl: import.meta.env["VITE_SUPABASE_URL"] ?? null,
    supabaseAnonKey:
      process.env["ANIS_SUPABASE_ANON_KEY"] ?? import.meta.env["VITE_SUPABASE_ANON_KEY"] ?? null,
  });

  const brainInvoke =
    (extra: Record<string, unknown>) =>
    async (body: Record<string, unknown>): Promise<BrainInvokeResult> => {
      if (!brain.url)
        return {
          ok: false,
          error:
            "gemini-brain endpoint not configured — set VITE_SUPABASE_URL (+ VITE_SUPABASE_ANON_KEY) in .env and restart the dev server.",
          status: 503,
        };
      const res = await fetch(brain.url, {
        method: "POST",
        headers: brain.headers,
        body: JSON.stringify({ ...body, ...extra }),
        signal: AbortSignal.timeout(90_000),
      }).catch((err: unknown) => {
        throw new Error(err instanceof Error ? err.message : "gemini-brain unreachable");
      });
      const data = (await res.json().catch(() => ({}))) as {
        error?: string;
        configured?: boolean;
        models?: string[];
        text?: string;
      };
      if (!res.ok)
        return { ok: false, error: data.error ?? `gemini-brain ${res.status}`, status: res.status };
      return { ok: true, configured: data.configured, models: data.models, text: data.text };
    };

  const invoke = brainInvoke({});

  // Key resolution: the owner's LOCAL key file (config/api_keys.json) wins —
  // it lives on this machine and needs no owner token or cloud vault.
  // Without a local key, providers fall back to the Supabase vault (keys
  // installed from the app or env secrets) via the gemini-brain function.
  const adapters: ProviderAdapter[] = [ollama];
  if (getKeyFrom("gemini")) {
    adapters.push(new GeminiDirectAdapter(() => getKeyFrom("gemini")));
  } else {
    adapters.push(new GeminiBrainAdapter(invoke));
  }
  for (const p of VAULT_PROVIDERS.filter((v) => v !== "gemini")) {
    if (getKeyFrom(p)) {
      const base =
        p === "openrouter"
          ? "https://openrouter.ai/api/v1"
          : p === "groq"
            ? "https://api.groq.com/openai/v1"
            : "https://api.mistral.ai/v1";
      adapters.push(
        new OpenAICompatibleAdapter(p, `${p} (local key file)`, base, () => getKeyFrom(p)),
      );
    } else {
      adapters.push(new BrainProxyAdapter(p, `${p} (owner key, server-held)`, invoke));
    }
  }

  const gateway = new LovableGatewayAdapter(
    (input, opts) => streamChatCompletion(input as never, opts) as never,
  );
  adapters.push(gateway);

  let priority: RouterConfig["priority"];
  let enabled: RouterConfig["enabledProviders"];
  if (config.provider === "auto") {
    priority = ["ollama", "gemini", "openrouter", "groq", "mistral", "lovable-gateway"];
    enabled = ["ollama", "gemini", "openrouter", "groq", "mistral", "lovable-gateway"];
  } else {
    priority = [config.provider];
    enabled = [config.provider];
  }

  return new ProviderRouter(adapters, {
    priority,
    enabledProviders: enabled,
    localModel: config.model ?? "qwen3:4b",
  });
}

function encoder() {
  return new TextEncoder();
}

export const Route = createFileRoute("/api/chat")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        let parsed: z.infer<typeof chatInputSchema>;
        try {
          const body = await request.json();
          parsed = chatInputSchema.parse(body);
        } catch {
          return new Response(JSON.stringify({ error: "Invalid chat request." }), {
            status: 400,
            headers: { "Content-Type": "application/json" },
          });
        }

        const agentPrefix = parsed.agentName
          ? ` Active specialized agent: ${parsed.agentName}.`
          : "";
        const langPrefix =
          parsed.language && parsed.language !== "en-US"
            ? ` Respond in the user's selected language locale (${parsed.language}) when appropriate.`
            : "";
        const system = `${SYSTEM_PROMPTS[parsed.mode]}${agentPrefix}${langPrefix}`;

        const router = buildRouter({ provider: parsed.provider, model: parsed.model });

        try {
          const result = await router.chat({
            system,
            messages: parsed.messages,
            model: parsed.model,
            signal: request.signal,
          });

          const enc = encoder();
          const readable = new ReadableStream({
            async start(controller) {
              controller.enqueue(
                enc.encode(
                  `data: ${JSON.stringify({
                    provider: result.provider,
                    model: result.model,
                    fellBack: result.fellBack,
                    attempts: result.attempts,
                  })}\n\n`,
                ),
              );
              // Stream the completed text in word chunks so the UI keeps its
              // streaming behaviour regardless of the provider's own support.
              const words = result.text.split(/(\s+)/);
              let buffer = "";
              for (const w of words) {
                buffer += w;
                if (buffer.length >= 24) {
                  controller.enqueue(enc.encode(`data: ${JSON.stringify({ delta: buffer })}\n\n`));
                  buffer = "";
                }
              }
              if (buffer)
                controller.enqueue(enc.encode(`data: ${JSON.stringify({ delta: buffer })}\n\n`));
              controller.enqueue(enc.encode("data: [DONE]\n\n"));
              controller.close();
            },
          });

          return new Response(readable, {
            headers: {
              "Content-Type": "text/event-stream; charset=utf-8",
              "Cache-Control": "no-store",
              "X-ANIS-Provider": result.provider,
            },
          });
        } catch (err) {
          const raw =
            err instanceof GatewayError
              ? err.message
              : err instanceof Error
                ? err.message
                : "Unable to reach any configured AI provider right now.";
          const message = /allocat|out of memory|llama-server|error loading model/i.test(raw)
            ? `${raw} — HINT: your PC could not load the local model into RAM. Close memory-heavy apps (or use a smaller Ollama model like llama3.2:3b); a cloud provider will answer automatically once its key is installed in Settings → API Keys & Doctor.`
            : raw;
          const status = err instanceof GatewayError && err.httpStatus ? err.httpStatus : 502;
          return new Response(JSON.stringify({ error: message, version: ANIS_APP_VERSION }), {
            status,
            headers: { "Content-Type": "application/json" },
          });
        }
      },
    },
  },
});
