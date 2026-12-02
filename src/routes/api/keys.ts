// ANIS 3.0 — Local key-file management (Mark-LVII-style config/api_keys.json).
// Available only when ANIS runs on the owner's PC (the file lives next to the
// server). Key values are never returned — only which providers are set.

import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import { checkKeyFormat } from "@/lib/anis/api-doctor";
import {
  VAULT_PROVIDERS,
  keyFileStatus,
  removeKey,
  saveKey,
  type VaultProvider,
} from "@/lib/anis/keyfile";

const saveSchema = z.object({
  op: z.literal("save"),
  provider: z.enum(VAULT_PROVIDERS),
  key: z.string().min(1).max(500),
});

const removeSchema = z.object({
  op: z.literal("remove"),
  provider: z.enum(VAULT_PROVIDERS),
});

const bodySchema = z.union([saveSchema, removeSchema]);

function isVaultProvider(p: string): p is VaultProvider {
  return (VAULT_PROVIDERS as readonly string[]).includes(p);
}

export const Route = createFileRoute("/api/keys")({
  server: {
    handlers: {
      GET: async () => {
        return new Response(JSON.stringify({ providers: keyFileStatus() }), {
          headers: { "Content-Type": "application/json" },
        });
      },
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

        if (!isVaultProvider(parsed.provider)) {
          return new Response(JSON.stringify({ error: "Unknown provider." }), {
            status: 400,
            headers: { "Content-Type": "application/json" },
          });
        }

        try {
          if (parsed.op === "remove") {
            await removeKey(parsed.provider);
            return new Response(JSON.stringify({ ok: true, removed: parsed.provider }), {
              headers: { "Content-Type": "application/json" },
            });
          }

          const fmt = checkKeyFormat(parsed.provider, parsed.key);
          if (!fmt.ok) {
            return new Response(JSON.stringify({ error: fmt.reason ?? "Format check failed." }), {
              status: 400,
              headers: { "Content-Type": "application/json" },
            });
          }
          await saveKey(parsed.provider, parsed.key);
          return new Response(
            JSON.stringify({ ok: true, saved: parsed.provider, providers: keyFileStatus() }),
            { headers: { "Content-Type": "application/json" } },
          );
        } catch (err) {
          return new Response(
            JSON.stringify({
              error: err instanceof Error ? err.message : "Could not write the local key file.",
            }),
            { status: 500, headers: { "Content-Type": "application/json" } },
          );
        }
      },
    },
  },
});
