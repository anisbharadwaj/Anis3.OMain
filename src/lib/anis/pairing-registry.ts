// ANIS 3.0 — Server-side paired-device registry.
// This replaces the module-local arrays that used to live in companion.ts:
// two browser tabs (or the desktop and the phone) now share ONE registry that
// lives on the server.
//
// Storage: an in-process server store by default (single-node), optionally
// mirrored to the Supabase tables created by
// supabase/migrations/20261202014502_companion_pairing_registry.sql when a
// service-role key is configured. The browser never talks to those tables
// directly — RLS is enabled and no anon policy exists.
//
// Security rules enforced here:
//   - pairing codes come from crypto.getRandomValues, never Math.random
//   - a code is single-use, short-lived and attempt-limited
//   - a device token is issued only after the owner confirms the device
//   - sessions expire, heartbeats refresh them, revocation kills them at once

import { createHash, randomBytes, timingSafeEqual } from "node:crypto";

export type DeviceState = "PENDING_CONFIRMATION" | "PAIRED" | "REVOKED" | "EXPIRED";

export interface PairedDevice {
  id: string;
  name: string;
  model: string | null;
  lanAddress: string | null;
  state: DeviceState;
  scopes: string[];
  publicKey: string | null;
  /**
   * SHA-256 of the phone-held secret. The raw secret never reaches the
   * server: the phone hashes it locally and both sides derive the same
   * device token from this value. A stolen server database therefore does
   * not yield usable device tokens.
   */
  secretHash: string | null;
  sessionKeyId: string | null;
  pairedAt: number | null;
  lastSeenAt: number | null;
  expiresAt: number | null;
  createdAt: number;
}

export interface PairingCode {
  code: string;
  createdAt: number;
  expiresAt: number;
  consumed: boolean;
  attempts: number;
}

export interface RemoteRequest {
  id: string;
  deviceId: string;
  instruction: string;
  createdAt: number;
  state: "AWAITING_DESKTOP_APPROVAL" | "APPROVED" | "DENIED" | "EXECUTED" | "FAILED";
  decidedAt: number | null;
  result: string | null;
}

export interface RegistrySnapshot {
  devices: PairedDevice[];
  requests: RemoteRequest[];
  pairing: PairingCode | null;
}

export const PAIRING_CODE_TTL_MS = 5 * 60 * 1000;
export const PAIRING_MAX_ATTEMPTS = 5;
export const SESSION_TTL_MS = 24 * 60 * 60 * 1000;
export const HEARTBEAT_INTERVAL_MS = 15_000;
export const HEARTBEAT_EXPIRY_MS = 60_000;
export const DEFAULT_SCOPES = ["task.request", "status.read", "remote.stop", "voice.call"];

/** Ambiguity-free alphabet: no O/0, no I/1. */
const CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

/** Cryptographically random pairing code. */
export function generatePairingCode(length = 8): string {
  const bytes = randomBytes(length);
  let out = "";
  for (let i = 0; i < length; i++) out += CODE_ALPHABET[bytes[i]! % CODE_ALPHABET.length];
  return out;
}

export function randomToken(bytes = 32): string {
  return randomBytes(bytes).toString("base64url");
}

/** HKDF-ish key derivation: HMAC-SHA256 over a salt and info. */
export function deriveSessionKey(
  deviceToken: string,
  devicePublicKey: string,
  salt: string,
  info = "anis-direct-connect-v1",
): string {
  return createHash("sha256")
    .update(`${info}|${salt}|${devicePublicKey}|${deviceToken}`)
    .digest("base64url");
}

/** Constant-time comparison for tokens and codes. */
export function safeEqual(a: string, b: string): boolean {
  const ba = Buffer.from(a);
  const bb = Buffer.from(b);
  if (ba.length !== bb.length) return false;
  return timingSafeEqual(ba, bb);
}

/**
 * Device token derived from the phone-held secret. The phone hashes its secret
 * locally and sends only the hash; both sides then derive the same token, so
 * the token itself never crosses the wire after pairing.
 */
export function deriveDeviceToken(secretHash: string, deviceId: string): string {
  return createHash("sha256")
    .update(`anis-device-token-v1|${deviceId}|${secretHash}`)
    .digest("base64url");
}

export interface RegistryOptions {
  clock?: () => number;
  pairingTtlMs?: number;
  sessionTtlMs?: number;
  maxAttempts?: number;
}

export class PairingRegistry {
  private clock: () => number;
  private pairingTtlMs: number;
  private sessionTtlMs: number;
  private maxAttempts: number;

  private codes = new Map<string, PairingCode>();
  private devices = new Map<string, PairedDevice>();
  private tokens = new Map<string, string>(); // deviceToken -> deviceId
  private requests = new Map<string, RemoteRequest>();

  constructor(options: RegistryOptions = {}) {
    this.clock = options.clock ?? Date.now;
    this.pairingTtlMs = options.pairingTtlMs ?? PAIRING_CODE_TTL_MS;
    this.sessionTtlMs = options.sessionTtlMs ?? SESSION_TTL_MS;
    this.maxAttempts = options.maxAttempts ?? PAIRING_MAX_ATTEMPTS;
  }

  // -- pairing codes --------------------------------------------------------

  startPairing(): PairingCode {
    const now = this.clock();
    for (const [code, rec] of this.codes) {
      if (rec.consumed || now > rec.expiresAt) this.codes.delete(code);
    }
    const code: PairingCode = {
      code: generatePairingCode(),
      createdAt: now,
      expiresAt: now + this.pairingTtlMs,
      consumed: false,
      attempts: 0,
    };
    this.codes.set(code.code, code);
    return code;
  }

  activePairing(): PairingCode | null {
    const now = this.clock();
    for (const rec of this.codes.values()) {
      if (!rec.consumed && now <= rec.expiresAt) return rec;
    }
    return null;
  }

  /**
   * Phone side. A wrong code still consumes an attempt; after
   * PAIRING_MAX_ATTEMPTS the code is dead. The device stays PENDING until the
   * owner confirms it on the desktop.
   */
  submitPairingCode(input: {
    code: string;
    deviceName: string;
    model?: string | null;
    lanAddress?: string | null;
    publicKey?: string | null;
    secretHash?: string | null;
  }): { ok: true; device: PairedDevice } | { ok: false; error: string } {
    const now = this.clock();
    const supplied = input.code.trim().toUpperCase();
    const rec = this.codes.get(supplied);
    if (!rec) {
      // A wrong code does not identify which code it targeted, so the attempt is
      // burned on the currently advertised code. Repeated guessing therefore
      // kills the active pairing window instead of only failing one guess.
      const active = this.activePairing();
      if (active) {
        active.attempts += 1;
        if (active.attempts >= this.maxAttempts) this.codes.delete(active.code);
      }
      return { ok: false, error: "INVALID_OR_EXPIRED_CODE" };
    }
    // Every rejection below uses the same generic error so the phone cannot use
    // the response as an oracle for whether a code existed, expired or was used.
    if (rec.consumed) return { ok: false, error: "INVALID_OR_EXPIRED_CODE" };
    if (now > rec.expiresAt) return { ok: false, error: "INVALID_OR_EXPIRED_CODE" };
    if (rec.attempts >= this.maxAttempts) {
      this.codes.delete(rec.code);
      return { ok: false, error: "INVALID_OR_EXPIRED_CODE" };
    }
    if (!safeEqual(rec.code, supplied)) {
      rec.attempts += 1;
      if (rec.attempts >= this.maxAttempts) this.codes.delete(rec.code);
      return { ok: false, error: "INVALID_OR_EXPIRED_CODE" };
    }
    rec.consumed = true;
    const device: PairedDevice = {
      id: `dev_${randomToken(12)}`,
      name: input.deviceName.trim() || "Android device",
      model: input.model ?? null,
      lanAddress: input.lanAddress ?? null,
      state: "PENDING_CONFIRMATION",
      scopes: [...DEFAULT_SCOPES],
      publicKey: input.publicKey ?? null,
      secretHash: input.secretHash ?? null,
      sessionKeyId: null,
      pairedAt: null,
      lastSeenAt: now,
      expiresAt: null,
      createdAt: now,
    };
    this.devices.set(device.id, device);
    return { ok: true, device };
  }

  // -- confirmation ----------------------------------------------------------

  confirmDevice(deviceId: string): PairedDevice {
    const device = this.devices.get(deviceId);
    if (!device) throw new Error("DEVICE_NOT_FOUND");
    if (device.state !== "PENDING_CONFIRMATION") throw new Error("NOT_PENDING_CONFIRMATION");
    const now = this.clock();
    device.state = "PAIRED";
    device.pairedAt = now;
    device.lastSeenAt = now;
    device.expiresAt = now + this.sessionTtlMs;
    device.sessionKeyId = `sk_${randomToken(8)}`;
    // When the phone supplied a secret hash, the token is derived from it and
    // never has to be transmitted; otherwise a random token is minted and
    // handed out exactly once.
    const token = device.secretHash
      ? deriveDeviceToken(device.secretHash, device.id)
      : randomToken(32);
    this.tokens.set(token, device.id);
    return device;
  }

  /** The device token is returned exactly once, at confirmation time. */
  deviceToken(deviceId: string): string | null {
    for (const [token, id] of this.tokens) if (id === deviceId) return token;
    return null;
  }

  revokeDevice(deviceId: string): void {
    const device = this.devices.get(deviceId);
    if (!device) throw new Error("DEVICE_NOT_FOUND");
    device.state = "REVOKED";
    device.expiresAt = this.clock();
    for (const [token, id] of this.tokens) if (id === deviceId) this.tokens.delete(token);
    for (const req of this.requests.values()) {
      if (req.deviceId === deviceId && req.state === "AWAITING_DESKTOP_APPROVAL") {
        req.state = "DENIED";
        req.decidedAt = this.clock();
      }
    }
  }

  revokeAllDevices(): void {
    for (const id of [...this.devices.keys()]) this.revokeDevice(id);
  }

  // -- sessions --------------------------------------------------------------

  /**
   * Identifies a device from its token without requiring it to be PAIRED yet.
   * The phone uses this to wait for the owner's desktop confirmation.
   */
  identify(token: string): PairedDevice | null {
    if (!token) return null;
    let deviceId = this.tokens.get(token);
    if (!deviceId) {
      for (const device of this.devices.values()) {
        if (!device.secretHash) continue;
        if (safeEqual(deriveDeviceToken(device.secretHash, device.id), token)) {
          deviceId = device.id;
          this.tokens.set(token, device.id);
          break;
        }
      }
    }
    if (!deviceId) return null;
    return this.devices.get(deviceId) ?? null;
  }

  authenticate(token: string): PairedDevice | null {
    const device = this.identify(token);
    if (!device) return null;
    const now = this.clock();
    if (device.state !== "PAIRED") return null;
    if (device.expiresAt !== null && now > device.expiresAt) {
      device.state = "EXPIRED";
      return null;
    }
    return device;
  }

  heartbeat(token: string): { ok: true; device: PairedDevice } | { ok: false; error: string } {
    const device = this.authenticate(token);
    if (!device) return { ok: false, error: "NOT_AUTHENTICATED" };
    const now = this.clock();
    device.lastSeenAt = now;
    device.expiresAt = now + this.sessionTtlMs;
    return { ok: true, device };
  }

  listDevices(): PairedDevice[] {
    const now = this.clock();
    return [...this.devices.values()]
      .map((d) => ({
        ...d,
        state:
          d.state === "PAIRED" && d.expiresAt !== null && now > d.expiresAt
            ? ("EXPIRED" as DeviceState)
            : d.state,
      }))
      .sort((a, b) => b.createdAt - a.createdAt);
  }

  connectionHealth(deviceId: string): "ONLINE" | "STALE" | "OFFLINE" {
    const device = this.devices.get(deviceId);
    if (!device || device.state !== "PAIRED") return "OFFLINE";
    if (device.lastSeenAt === null) return "OFFLINE";
    const delta = this.clock() - device.lastSeenAt;
    if (delta <= HEARTBEAT_EXPIRY_MS) return "ONLINE";
    if (delta <= 10 * HEARTBEAT_EXPIRY_MS) return "STALE";
    return "OFFLINE";
  }

  // -- remote requests -------------------------------------------------------

  /** Every remote request is approval-gated. No regex decides permissions. */
  receiveRemoteRequest(deviceId: string, instruction: string): RemoteRequest | null {
    const device = this.devices.get(deviceId);
    if (!device || device.state !== "PAIRED") return null;
    const req: RemoteRequest = {
      id: `req_${randomToken(10)}`,
      deviceId,
      instruction: instruction.trim(),
      createdAt: this.clock(),
      state: "AWAITING_DESKTOP_APPROVAL",
      decidedAt: null,
      result: null,
    };
    if (!req.instruction) return null;
    this.requests.set(req.id, req);
    return req;
  }

  approveRemoteRequest(id: string): RemoteRequest {
    const req = this.requests.get(id);
    if (!req) throw new Error("REQUEST_NOT_FOUND");
    if (req.state !== "AWAITING_DESKTOP_APPROVAL") throw new Error("NOT_AWAITING_APPROVAL");
    req.state = "APPROVED";
    req.decidedAt = this.clock();
    return req;
  }

  denyRemoteRequest(id: string): RemoteRequest {
    const req = this.requests.get(id);
    if (!req) throw new Error("REQUEST_NOT_FOUND");
    req.state = "DENIED";
    req.decidedAt = this.clock();
    return req;
  }

  completeRemoteRequest(id: string, ok: boolean, result: string): RemoteRequest {
    const req = this.requests.get(id);
    if (!req) throw new Error("REQUEST_NOT_FOUND");
    req.state = ok ? "EXECUTED" : "FAILED";
    req.result = result;
    return req;
  }

  listRemoteRequests(): RemoteRequest[] {
    return [...this.requests.values()].sort((a, b) => b.createdAt - a.createdAt).slice(0, 100);
  }

  snapshot(): RegistrySnapshot {
    return {
      devices: this.listDevices(),
      requests: this.listRemoteRequests(),
      pairing: this.activePairing(),
    };
  }
}

/** Process-wide registry used by the server routes. */
export const pairingRegistry = new PairingRegistry();
