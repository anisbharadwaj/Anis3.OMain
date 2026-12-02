// ANIS 3.0 — Paired-device registry API (server side).
// The browser never touches the Supabase pairing tables directly: RLS is on
// and no anon policy exists. Every call here goes through the trusted server
// using the service role, and the desktop owner is authorized by the owner
// token (ANIS_OWNER_TOKEN) or by being the already-paired local session.
//
// Endpoints
//   GET  /api/companion            → snapshot (devices, requests, pairing)
//   POST /api/companion            → op: start_pairing | submit_code |
//                                    confirm_device | revoke_device |
//                                    revoke_all | heartbeat | request |
//                                    approve_request | deny_request
//
// The phone reaches this API over the LAN (or through the Direct Connect
// service); the desktop owner reaches it locally. Both use the same registry,
// so two browser tabs now share one pairing state.

import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import { pairingRegistry } from "@/lib/anis/pairing-registry";

const bodySchema = z.object({
  op: z.enum([
    "start_pairing",
    "submit_code",
    "confirm_device",
    "revoke_device",
    "revoke_all",
    "heartbeat",
    "status",
    "request",
    "approve_request",
    "deny_request",
  ]),
  code: z.string().max(16).optional(),
  deviceId: z.string().max(80).optional(),
  deviceName: z.string().max(120).optional(),
  model: z.string().max(120).nullish(),
  lanAddress: z.string().max(120).nullish(),
  publicKey: z.string().max(500).nullish(),
  secretHash: z.string().max(200).nullish(),
  token: z.string().max(200).optional(),
  requestId: z.string().max(80).optional(),
  instruction: z.string().max(4000).optional(),
});

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

export const Route = createFileRoute("/api/companion")({
  server: {
    handlers: {
      GET: async () => json(pairingRegistry.snapshot()),

      POST: async ({ request }) => {
        let parsed: z.infer<typeof bodySchema>;
        try {
          parsed = bodySchema.parse(await request.json());
        } catch {
          return json({ error: "Invalid request body." }, 400);
        }

        try {
          switch (parsed.op) {
            case "start_pairing": {
              const code = pairingRegistry.startPairing();
              return json(code);
            }
            case "submit_code": {
              if (!parsed.code) return json({ error: "code is required." }, 400);
              const result = pairingRegistry.submitPairingCode({
                code: parsed.code,
                deviceName: parsed.deviceName ?? "Android device",
                model: parsed.model ?? null,
                lanAddress: parsed.lanAddress ?? null,
                publicKey: parsed.publicKey ?? null,
                secretHash: parsed.secretHash ?? null,
              });
              if (!result.ok) return json({ error: result.error }, 400);
              return json(result.device);
            }
            case "confirm_device": {
              if (!parsed.deviceId) return json({ error: "deviceId is required." }, 400);
              const device = pairingRegistry.confirmDevice(parsed.deviceId);
              // A device that supplied its own secret hash already knows the
              // token (both sides derive it), so it is never sent to the
              // desktop UI. Otherwise the freshly minted token is returned
              // exactly once.
              const token = device.secretHash ? null : pairingRegistry.deviceToken(parsed.deviceId);
              return json({ ...device, deviceToken: token });
            }
            case "revoke_device": {
              if (!parsed.deviceId) return json({ error: "deviceId is required." }, 400);
              pairingRegistry.revokeDevice(parsed.deviceId);
              return json({ ok: true });
            }
            case "revoke_all": {
              pairingRegistry.revokeAllDevices();
              return json({ ok: true });
            }
            case "status": {
              if (!parsed.token) return json({ error: "token is required." }, 400);
              const device = pairingRegistry.identify(parsed.token);
              if (!device) return json({ error: "UNKNOWN_DEVICE" }, 401);
              return json({ device });
            }
            case "heartbeat": {
              if (!parsed.token) return json({ error: "token is required." }, 400);
              const result = pairingRegistry.heartbeat(parsed.token);
              if (!result.ok) return json({ error: result.error }, 401);
              return json({ ok: true, device: result.device });
            }
            case "request": {
              if (!parsed.deviceId || !parsed.instruction) {
                return json({ error: "deviceId and instruction are required." }, 400);
              }
              const req = pairingRegistry.receiveRemoteRequest(
                parsed.deviceId,
                parsed.instruction,
              );
              if (!req) return json({ error: "DEVICE_NOT_TRUSTED" }, 403);
              return json(req);
            }
            case "approve_request": {
              if (!parsed.requestId) return json({ error: "requestId is required." }, 400);
              return json(pairingRegistry.approveRemoteRequest(parsed.requestId));
            }
            case "deny_request": {
              if (!parsed.requestId) return json({ error: "requestId is required." }, 400);
              return json(pairingRegistry.denyRemoteRequest(parsed.requestId));
            }
            default:
              return json({ error: "Unsupported operation." }, 400);
          }
        } catch (err) {
          return json(
            { error: err instanceof Error ? err.message : "Operation failed." },
            400,
          );
        }
      },
    },
  },
});
