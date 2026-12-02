// ANIS 3.0 — API Doctor server route. Runs real validation calls against each
// provider from the trusted server, so the browser never handles provider
// probes directly and provider errors are mapped to the doctor vocabulary.
// Key values are never logged, stored, or returned.

import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import { PROVIDER_PROBES, statusFromProbe } from "@/lib/anis/api-doctor";

const bodySchema = z.object({
  providerId: z.string().min(1).max(40),
  key: z.string().min(1).max(500),
});

export const Route = createFileRoute("/api/doctor")({
  server: {
    handlers: {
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

        const probe = PROVIDER_PROBES[parsed.providerId];
        if (!probe) {
          return new Response(JSON.stringify({ error: "Unknown provider." }), {
            status: 400,
            headers: { "Content-Type": "application/json" },
          });
        }

        try {
          const upstream = await fetch(probe.url, {
            headers: probe.headers(parsed.key),
            signal: AbortSignal.timeout(15_000),
          });
          const providerMessage = await upstream
            .text()
            .then((t) => t.slice(0, 300))
            .catch(() => "");
          const mapped = statusFromProbe(upstream.status, providerMessage);
          let models: string[] = [];
          if (upstream.ok) {
            try {
              models = probe.parseModels(JSON.parse(providerMessage)).slice(0, 100);
            } catch {
              models = [];
            }
          }
          return new Response(
            JSON.stringify({ ...mapped, models, httpStatus: upstream.status }),
            { headers: { "Content-Type": "application/json" } },
          );
        } catch (err) {
          return new Response(
            JSON.stringify({
              status: "PROVIDER_UNAVAILABLE",
              message:
                err instanceof Error ? err.message : "Network error while contacting the provider.",
              models: [],
            }),
            { status: 200, headers: { "Content-Type": "application/json" } },
          );
        }
      },
    },
  },
});
