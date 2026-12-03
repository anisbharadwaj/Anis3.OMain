// ANIS 3.0 — Same-origin key vault route. The browser's ONLY access to the
// server key vault. POST { op }: "status" | "set" | "remove".
//
// No owner token is required: this route is same-origin only, the vault
// verifies every key with the provider before storing, and key values are
// never returned — only which providers are configured.

import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import {
  isVaultKeyProvider,
  removeVaultKey,
  setVaultKey,
  vaultConfigured,
  vaultStatus,
} from "@/lib/anis/vault-server";

const setSchema = z.object({
  op: z.literal("set"),
  provider: z.string().min(1).max(40),
  key: z.string().min(1).max(500),
});

const removeSchema = z.object({
  op: z.literal("remove"),
  provider: z.string().min(1).max(40),
});

const bodySchema = z.union([setSchema, removeSchema, z.object({ op: z.literal("status") })]);

const json = (data: unknown, status = 200) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json" },
  });

export const Route = createFileRoute("/api/vault")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        let parsed: z.infer<typeof bodySchema>;
        try {
          parsed = bodySchema.parse(await request.json());
        } catch {
          return json({ error: "Invalid vault request." }, 400);
        }

        if (parsed.op === "status") {
          const s = await vaultStatus();
          return json({
            configured: s.configured,
            vaultConfigured: vaultConfigured(),
            providers: s.providers,
          });
        }

        if (!isVaultKeyProvider(parsed.provider)) {
          return json({ error: "Unknown provider." }, 400);
        }

        if (parsed.op === "remove") {
          const r = await removeVaultKey(parsed.provider);
          return r.ok ? json({ ok: true }) : json({ error: r.error }, 502);
        }

        const r = await setVaultKey(parsed.provider, parsed.key);
        if (!r.ok) return json({ error: r.error }, 400);
        return json({ ok: true, models: r.models ?? [] });
      },
    },
  },
});
