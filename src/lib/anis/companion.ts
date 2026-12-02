// ANIS 3.0 — Android Companion pairing client (browser side).
//
// The pairing registry itself lives on the SERVER (src/lib/anis/pairing-registry.ts)
// so the desktop panel, the phone PWA and any other tab all share ONE state.
// This module is only the thin transport in front of /api/companion.
//
// Nothing here generates codes locally any more: a code is issued by the
// server from a cryptographic RNG, is single-use, short-lived and
// attempt-limited.

import type { PairedDevice, RemoteRequest } from "@/lib/anis/pairing-registry";

export type { PairedDevice, RemoteRequest };

export interface PairingCode {
  code: string;
  createdAt: number;
  expiresAt: number;
  consumed: boolean;
  attempts: number;
}

export interface CompanionSnapshot {
  devices: PairedDevice[];
  requests: RemoteRequest[];
  pairing: PairingCode | null;
}

async function call<T>(body: Record<string, unknown>): Promise<T> {
  const res = await fetch("/api/companion", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const data = (await res.json().catch(() => ({}))) as T & { error?: string };
  if (!res.ok) throw new Error(data.error ?? `Companion request failed (${res.status}).`);
  return data;
}

export async function fetchSnapshot(): Promise<CompanionSnapshot> {
  const res = await fetch("/api/companion");
  if (!res.ok) throw new Error(`Companion snapshot failed (${res.status}).`);
  return (await res.json()) as CompanionSnapshot;
}

export async function startPairing(): Promise<PairingCode> {
  return call<PairingCode>({ op: "start_pairing" });
}

export async function submitPairingCode(input: {
  code: string;
  deviceName: string;
  model?: string | null;
  lanAddress?: string | null;
  publicKey?: string | null;
  secretHash?: string | null;
}): Promise<PairedDevice> {
  return call<PairedDevice>({ op: "submit_code", ...input });
}

export async function confirmDevice(deviceId: string): Promise<PairedDevice> {
  return call<PairedDevice>({ op: "confirm_device", deviceId });
}

export async function revokeDevice(deviceId: string): Promise<void> {
  await call({ op: "revoke_device", deviceId });
}

export async function revokeAllDevices(): Promise<void> {
  await call({ op: "revoke_all" });
}

export async function heartbeat(token: string): Promise<PairedDevice> {
  const res = await call<{ ok: boolean; device: PairedDevice }>({ op: "heartbeat", token });
  return res.device;
}

export async function sendRemoteRequest(
  deviceId: string,
  instruction: string,
): Promise<RemoteRequest> {
  return call<RemoteRequest>({ op: "request", deviceId, instruction });
}

export async function approveRemoteRequest(id: string): Promise<RemoteRequest> {
  return call<RemoteRequest>({ op: "approve_request", requestId: id });
}

export async function denyRemoteRequest(id: string): Promise<RemoteRequest> {
  return call<RemoteRequest>({ op: "deny_request", requestId: id });
}
