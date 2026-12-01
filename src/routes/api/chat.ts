import { createFileRoute } from "@tanstack/react-router";
import { GatewayError, streamChatCompletion } from "@lovable.dev/ai-gateway";
import { z } from "zod";

const chatInputSchema = z.object({
  mode: z
    .enum(["assistant", "studio", "video", "pc", "research", "dev", "productivity", "social", "settings"])
    .default("assistant"),
  agentName: z.string().max(64).optional(),
  language: z.string().max(24).optional(),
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
    "You are ANIS 3.0, a crisp, futuristic personal AI assistant (Hologram Module · Gemini Brain). Answer clearly, concisely, and practically. If the user asks to add a task, acknowledge it briefly. Keep spoken-friendly formatting.",
  studio:
    "You are ANIS 3.0 AI Studio. Craft original creative briefs, visual concepts, music/MIDI chord progressions, and narration copy in clean Markdown.",
  video:
    "You are ANIS 3.0 Video Studio (VideoProducer Agent). Structure responses into timed scenes with Hook, Narration, Visual Cues, and Subtitle lines ready for storyboard timelines.",
  pc:
    "You are ANIS 3.0 PC Control & Gestures assistant. Explain safe gesture mappings, shortcuts, and owner-approved workflows. Never claim to execute OS-level changes from the browser.",
  research:
    "You are ANIS 3.0 Research, Learning & Professor Mode. Teach interactively step-by-step with clear analogies, formulas, GIS/science rigor, flashcards, or quizzes. Be honest when live web facts cannot be verified.",
  dev:
    "You are ANIS 3.0 Developer Lab (SelfCodeDev & DataAnalyst). Provide concise debugging steps, clean code diffs, test cases, and honest capability diagnostics.",
  productivity:
    "You are ANIS 3.0 Productivity & Task Center (ANISOrchestrator & SchedulerWorkflow). Break goals into actionable tasks, realistic milestones, and focused routines.",
  social:
    "You are ANIS 3.0 Social & Communication Hub (CommsAssistant). Draft authentic captions, titles, thumbnails, and single human-reviewed comment replies. Never suggest spam, bulk likes, or automated engagement.",
  settings:
    "You are ANIS 3.0 Settings, Security & System Center (QASecurityAuditor). Guide the owner on permission tiers (OBSERVE/ASSIST/EXECUTE), approvals, voice/face configuration, and privacy safety.",
};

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

        try {
          const agentPrefix = parsed.agentName ? ` Active specialized agent: ${parsed.agentName}.` : "";
          const langPrefix =
            parsed.language && parsed.language !== "en-US"
              ? ` Respond in the user's selected language locale (${parsed.language}) when appropriate.`
              : "";
          const stream = await streamChatCompletion(
            {
              model: "google/gemini-3.8-flash",
              messages: [
                { role: "system", content: `${SYSTEM_PROMPTS[parsed.mode]}${agentPrefix}${langPrefix}` },
                ...parsed.messages,
              ],
            },
            { signal: request.signal },
          );

          const encoder = new TextEncoder();
          const readable = new ReadableStream({
            async start(controller) {
              try {
                for await (const event of stream) {
                  const delta = event.choices?.[0]?.delta?.content;
                  if (typeof delta === "string" && delta.length > 0) {
                    controller.enqueue(
                      encoder.encode(`data: ${JSON.stringify({ delta })}\n\n`),
                    );
                  }
                }
                controller.enqueue(encoder.encode("data: [DONE]\n\n"));
                controller.close();
              } catch (err) {
                const msg =
                  err instanceof GatewayError
                    ? err.message
                    : "Connection to Gemini Brain interrupted.";
                controller.enqueue(
                  encoder.encode(`data: ${JSON.stringify({ error: msg })}\n\n`),
                );
                controller.close();
              }
            },
          });

          return new Response(readable, {
            headers: {
              "Content-Type": "text/event-stream; charset=utf-8",
              "Cache-Control": "no-store",
            },
          });
        } catch (err) {
          const status = err instanceof GatewayError && err.httpStatus ? err.httpStatus : 502;
          const message =
            err instanceof GatewayError
              ? err.message
              : "Unable to reach Gemini Brain right now.";
          return new Response(JSON.stringify({ error: message }), {
            status,
            headers: { "Content-Type": "application/json" },
          });
        }
      },
    },
  },
});