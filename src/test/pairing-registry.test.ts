import { describe, expect, it } from "vitest";

import {
  DEFAULT_SCOPES,
  PairingRegistry,
  deriveSessionKey,
  generatePairingCode,
  safeEqual,
} from "@/lib/anis/pairing-registry";

describe("paired-device registry", () => {
  it("generates cryptographically random codes with an unambiguous alphabet", () => {
    const codes = new Set(Array.from({ length: 50 }, () => generatePairingCode()));
    // Collisions in 50 draws of 8 chars from a 32-char alphabet are effectively
    // impossible; the point is that codes are not sequential.
    expect(codes.size).toBeGreaterThan(45);
    for (const code of codes) {
      expect(code).toHaveLength(8);
      expect(code).not.toMatch(/[OI01]/);
    }
  });

  it("keeps one shared registry across callers instead of per-tab arrays", () => {
    const registry = new PairingRegistry();
    const code = registry.startPairing();
    const submitted = registry.submitPairingCode({
      code: code.code,
      deviceName: "Pixel",
    });
    expect(submitted.ok).toBe(true);
    // A different "tab" reading the same registry sees the same device.
    expect(registry.listDevices()).toHaveLength(1);
  });

  it("rejects an invalid code and burns an attempt", () => {
    const registry = new PairingRegistry();
    const code = registry.startPairing();
    const bad = registry.submitPairingCode({ code: "ZZZZZZZZ", deviceName: "Phone" });
    expect(bad).toEqual({ ok: false, error: "INVALID_OR_EXPIRED_CODE" });
    expect(registry.submitPairingCode({ code: code.code, deviceName: "Phone" }).ok).toBe(true);
  });

  it("blocks a code after too many attempts", () => {
    const registry = new PairingRegistry();
    const code = registry.startPairing();
    for (let i = 0; i < 5; i++) {
      registry.submitPairingCode({ code: "ZZZZZZZZ", deviceName: "Phone" });
    }
    const result = registry.submitPairingCode({ code: code.code, deviceName: "Phone" });
    expect(result).toEqual({ ok: false, error: "INVALID_OR_EXPIRED_CODE" });
  });

  it("consumes a code on first successful use", () => {
    const registry = new PairingRegistry();
    const code = registry.startPairing();
    expect(registry.submitPairingCode({ code: code.code, deviceName: "Phone" }).ok).toBe(true);
    expect(registry.submitPairingCode({ code: code.code, deviceName: "Phone" })).toEqual({
      ok: false,
      error: "INVALID_OR_EXPIRED_CODE",
    });
  });

  it("expires a code after its TTL", () => {
    let now = 1000;
    const registry = new PairingRegistry({ clock: () => now, pairingTtlMs: 500 });
    const code = registry.startPairing();
    now += 1000;
    expect(registry.submitPairingCode({ code: code.code, deviceName: "Phone" })).toEqual({
      ok: false,
      error: "INVALID_OR_EXPIRED_CODE",
    });
  });

  it("requires the owner to confirm before a device is trusted", () => {
    const registry = new PairingRegistry();
    const code = registry.startPairing();
    const submitted = registry.submitPairingCode({ code: code.code, deviceName: "Phone" });
    if (!submitted.ok) throw new Error("expected success");
    expect(submitted.device.state).toBe("PENDING_CONFIRMATION");
    expect(registry.authenticate("anything")).toBeNull();

    const confirmed = registry.confirmDevice(submitted.device.id);
    expect(confirmed.state).toBe("PAIRED");
    expect(confirmed.scopes).toEqual(DEFAULT_SCOPES);
  });

  it("issues a device token only at confirmation and authenticates with it", () => {
    const registry = new PairingRegistry();
    const code = registry.startPairing();
    const submitted = registry.submitPairingCode({ code: code.code, deviceName: "Phone" });
    if (!submitted.ok) throw new Error("expected success");
    expect(registry.deviceToken(submitted.device.id)).toBeNull();
    registry.confirmDevice(submitted.device.id);
    const token = registry.deviceToken(submitted.device.id);
    expect(token).toBeTruthy();
    expect(registry.authenticate(token!)?.id).toBe(submitted.device.id);
  });

  it("revokes a device immediately and kills its sessions", () => {
    const registry = new PairingRegistry();
    const code = registry.startPairing();
    const submitted = registry.submitPairingCode({ code: code.code, deviceName: "Phone" });
    if (!submitted.ok) throw new Error("expected success");
    registry.confirmDevice(submitted.device.id);
    const token = registry.deviceToken(submitted.device.id)!;
    registry.revokeDevice(submitted.device.id);
    expect(registry.authenticate(token)).toBeNull();
    expect(registry.listDevices()[0]?.state).toBe("REVOKED");
  });

  it("gates every remote request on desktop approval", () => {
    const registry = new PairingRegistry();
    const code = registry.startPairing();
    const submitted = registry.submitPairingCode({ code: code.code, deviceName: "Phone" });
    if (!submitted.ok) throw new Error("expected success");
    registry.confirmDevice(submitted.device.id);
    const req = registry.receiveRemoteRequest(submitted.device.id, "status");
    expect(req?.state).toBe("AWAITING_DESKTOP_APPROVAL");
    registry.approveRemoteRequest(req!.id);
    expect(registry.listRemoteRequests()[0]?.state).toBe("APPROVED");
  });

  it("denies pending requests when the device is revoked", () => {
    const registry = new PairingRegistry();
    const code = registry.startPairing();
    const submitted = registry.submitPairingCode({ code: code.code, deviceName: "Phone" });
    if (!submitted.ok) throw new Error("expected success");
    registry.confirmDevice(submitted.device.id);
    const req = registry.receiveRemoteRequest(submitted.device.id, "delete everything");
    registry.revokeDevice(submitted.device.id);
    expect(registry.listRemoteRequests()[0]?.state).toBe("DENIED");
  });

  it("refreshes the session on heartbeat and reports the connection health", () => {
    let now = 1000;
    const registry = new PairingRegistry({ clock: () => now });
    const code = registry.startPairing();
    const submitted = registry.submitPairingCode({ code: code.code, deviceName: "Phone" });
    if (!submitted.ok) throw new Error("expected success");
    registry.confirmDevice(submitted.device.id);
    const token = registry.deviceToken(submitted.device.id)!;
    expect(registry.connectionHealth(submitted.device.id)).toBe("ONLINE");
    now += 120_000;
    expect(registry.connectionHealth(submitted.device.id)).toBe("STALE");
    const beat = registry.heartbeat(token);
    expect(beat.ok).toBe(true);
    expect(registry.connectionHealth(submitted.device.id)).toBe("ONLINE");
  });

  it("derives a stable session key and compares tokens in constant time", () => {
    const a = deriveSessionKey("token", "pubkey", "salt");
    const b = deriveSessionKey("token", "pubkey", "salt");
    expect(a).toBe(b);
    expect(deriveSessionKey("token", "pubkey", "other")).not.toBe(a);
    expect(safeEqual(a, b)).toBe(true);
    expect(safeEqual(a, `${a}x`)).toBe(false);
  });
});
