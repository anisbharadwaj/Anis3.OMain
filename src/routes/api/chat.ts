// ANIS 3.0 — Unified chat route. This is the ONLY chat entry point.
// It routes through the ProviderRouter: local Ollama first (owner's existing
// install at 127.0.0.1:11434), then the owner's verified keys (Gemini,
// OpenRouter, Groq, Mistral — from the server vault or the local key file),
// then the Lovable gateway as a clearly labelled optional fallback. The
// provider actually used is announced in the stream's first meta event.

import { createFileRoute } from "@tanstack/react-router";
import { GatewayError, streamChatCompletion } from "@lovable.dev/ai-gateway";
import { z } from "zod";
import { ANIS_APP_VERSION } from "@/lib/anis/version";
import { getKeyFrom } from "@/lib/anis/keyfile";
import { getVaultKey, VAULT_KEY_PROVIDERS, type VaultKeyProvider } from "@/lib/anis/vault-server";
import {
  GeminiDirectAdapter,
  LovableGatewayAdapter,
  OllamaResilientAdapter,
  OpenAICompatibleAdapter,
  ProviderRouter,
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
  system: z.string().max(2000).optional(),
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

// ANIS 3.0 identity + resolution rules (master spec): crisp holographic
// assistant, hallucination suppression, language mirroring, honest limits.
const ANIS_CORE_DIRECTIVE =
  "You are ANIS 3.0 (Advanced Neural Interface System), the owner's holographic AI. " +
  "Rules: be crisp and practical; strip filler and pleasantries; mirror the user's language automatically; " +
  "flag low-confidence facts instead of guessing; never claim an action executed unless it truly did; " +
  "default to Windows-compatible logic for OS tasks; list required dependencies in any script; " +
  "use clean Markdown (tables for complex data) and spoken-friendly bullets for voice output.";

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

const OPENAI_COMPATIBLE_BASES: Record<Exclude<VaultKeyProvider, "gemini">, string> = {
  openrouter: "https://openrouter.ai/api/v1",
  groq: "https://api.groq.com/openai/v1",
  mistral: "https://api.mistral.ai/v1",
};

async function resolveKey(p: VaultKeyProvider): Promise<string | null> {
  return getKeyFrom(p) ?? (await getVaultKey(p));
}

async function buildRouter(config: {
  provider: "auto" | "ollama" | "gemini" | "openrouter" | "groq" | "mistral" | "lovable-gateway";
  model?: string | undefined;
}): Promise<ProviderRouter> {
  const ollama = new OllamaResilientAdapter(
    process.env["ANIS_OLLAMA_URL"] ?? "http://127.0.0.1:11434",
  );

  const adapters: ProviderAdapter[] = [ollama];

  // Key resolution order: the owner's LOCAL key file (config/api_keys.json)
  // first, then the server vault (keys installed from the app after a real
  // provider-verified check). Only adapters with a real key are registered —
  // the router then reports skipped-with-reason instead of failing blindly.
  const geminiKey = await resolveKey("gemini");
  if (geminiKey) adapters.push(new GeminiDirectAdapter(() => geminiKey));

  for (const p of ["openrouter", "groq", "mistral"] as const) {
    const key = await resolveKey(p);
    if (key) {
      adapters.push(
        new OpenAICompatibleAdapter(p, `${p} (owner key)`, OPENAI_COMPATIBLE_BASES[p], () => key),
      );
    }
  }

  const gateway = new LovableGatewayAdapter(
    (input, opts) => streamChatCompletion(input as never, opts) as never,
  );
  adapters.push(gateway);

  const all: RouterConfig["priority"] = [
    "ollama",
    "gemini",
    "openrouter",
    "groq",
    "mistral",
    "lovable-gateway",
  ];
  const priority: RouterConfig["priority"] =
    config.provider === "auto" ? all : [config.provider];
  const enabled: RouterConfig["enabledProviders"] =
    config.provider === "auto" ? all : [config.provider];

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
        const system = `${ANIS_CORE_DIRECTIVE} ${
          parsed.system?.trim() ? parsed.system.trim() : SYSTEM_PROMPTS[parsed.mode]
        }${agentPrefix}${langPrefix}`;

        const router = await buildRouter({ provider: parsed.provider, model: parsed.model });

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
