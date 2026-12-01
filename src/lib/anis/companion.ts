// ANIS 3.0 — Android Companion pairing protocol (desktop side).
// A short-lived pairing code is shown on the desktop; the phone companion
// (browser PWA at /companion over the LAN address) exchanges the code once for
// an expiring device session. No password or reusable key is ever embedded in
// the QR/code. Remote requests arrive as approval-gated tasks.

export type DeviceState = "PENDING_CONFIRMATION" | "PAIRED" | "REVOKED" | "EXPIRED";

export interface PairedDevice {
  id: string;
  name: string;
  pairedAt: number;
  lastSeenAt: number | null;
  expiresAt: number;
  state: DeviceState;
  grantedScopes: string[];
}

export interface PairingCode {
  code: string;
  createdAt: number;
  expiresAt: number;
  consumed: boolean;
}

export interface RemoteRequest {
  id: string;
  deviceId: string;
  instruction: string;
  createdAt: number;
  state: "RECEIVED" | "AWAITING_DESKTOP_APPROVAL" | "APPROVED" | "DENIED" | "EXECUTED" | "FAILED";
  requiresApproval: boolean;
}

const PAIRING_TTL_MS = 5 * 60 * 1000;
const SESSION_TTL_MS = 24 * 60 * 60 * 1000;

let activePairing: PairingCode | null = null;
const devices: PairedDevice[] = [];
const remoteRequests: RemoteRequest[] = [];

function generateCode(): string {
  // 6-digit numeric code, short-lived, single-use.
  return String(Math.floor(100000 + Math.random() * 900000));
}

export function startPairing(deviceName: string): PairingCode {
  const code: PairingCode = {
    code: generateCode(),
    createdAt: Date.now(),
    expiresAt: Date.now() + PAIRING_TTL_MS,
    consumed: false,
  };
  activePairing = code;
  return code;
}

export function getActivePairing(): PairingCode | null {
  if (!activePairing) return null;
  if (activePairing.consumed || Date.now() > activePairing.expiresAt) return null;
  return activePairing;
}

/** Phone side: submit the code. Device stays PENDING until desktop confirms. */
export function submitPairingCode(code: string, deviceName: string): PairedDevice | null {
  if (!activePairing || activePairing.consumed) return null;
  if (Date.now() > activePairing.expiresAt) return null;
  if (activePairing.code !== code.trim()) return null;
  activePairing.consumed = true;
  const device: PairedDevice = {
    id: `dev-${Date.now()}-${Math.floor(Math.random() * 1e6)}`,
    name: deviceName || "Android device",
    pairedAt: Date.now(),
    lastSeenAt: Date.now(),
    expiresAt: Date.now() + SESSION_TTL_MS,
    state: "PENDING_CONFIRMATION",
    grantedScopes: ["task.request", "status.read", "remote.stop"],
  };
  devices.push(device);
  return device;
}

/** Desktop side: the owner confirms the device shown. */
export function confirmDevice(deviceId: string): PairedDevice {
  const d = devices.find((x) => x.id === deviceId);
  if (!d) throw new Error("DEVICE_NOT_FOUND");
  if (d.state !== "PENDING_CONFIRMATION") throw new Error("NOT_PENDING");
  d.state = "PAIRED";
  return d;
}

export function revokeDevice(deviceId: string): void {
  const d = devices.find((x) => x.id === deviceId);
  if (d) d.state = "REVOKED";
}

export function revokeAllDevices(): void {
  devices.forEach((d) => (d.state = "REVOKED"));
}

export function listDevices(): PairedDevice[] {
  return devices.map((d) => ({
    ...d,
    state: d.state === "PAIRED" && Date.now() > d.expiresAt ? "EXPIRED" : d.state,
  }));
}

export function deviceIsTrusted(deviceId: string): boolean {
  const d = devices.find((x) => x.id === deviceId);
  return !!d && d.state === "PAIRED" && Date.now() < d.expiresAt;
}

// --------------------------------------------------------------------------- //
// Remote requests — always gated on the desktop
// --------------------------------------------------------------------------- //

export function receiveRemoteRequest(deviceId: string, instruction: string): RemoteRequest | null {
  if (!deviceIsTrusted(deviceId)) return null;
  // State-changing work always needs desktop approval; read-only status reads don't.
  const requiresApproval = !/^(status|battery|network|storage|tasks)\b/i.test(instruction.trim());
  const req: RemoteRequest = {
    id: `req-${Date.now()}`,
    deviceId,
    instruction: instruction.trim(),
    createdAt: Date.now(),
    state: requiresApproval ? "AWAITING_DESKTOP_APPROVAL" : "APPROVED",
    requiresApproval,
  };
  remoteRequests.unshift(req);
  if (remoteRequests.length > 100) remoteRequests.length = 100;
  return req;
}

export function approveRemoteRequest(id: string): void {
  const r = remoteRequests.find((x) => x.id === id);
  if (!r) throw new Error("REQUEST_NOT_FOUND");
  if (r.state !== "AWAITING_DESKTOP_APPROVAL") throw new Error("NOT_AWAITING");
  r.state = "APPROVED";
}

export function denyRemoteRequest(id: string): void {
  const r = remoteRequests.find((x) => x.id === id);
  if (!r) throw new Error("REQUEST_NOT_FOUND");
  r.state = "DENIED";
}

export function listRemoteRequests(): RemoteRequest[] {
  return [...remoteRequests];
}

export function connectionHealth(deviceId: string): "online" | "stale" | "offline" {
  const d = devices.find((x) => x.id === deviceId);
  if (!d || d.state !== "PAIRED") return "offline";
  if (!d.lastSeenAt) return "offline";
  const delta = Date.now() - d.lastSeenAt;
  if (delta < 60_000) return "online";
  if (delta < 10 * 60_000) return "stale";
  return "offline";
}

export function touchDevice(deviceId: string): void {
  const d = devices.find((x) => x.id === deviceId);
  if (d) d.lastSeenAt = Date.now();
}
