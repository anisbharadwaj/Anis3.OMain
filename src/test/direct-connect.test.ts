import { describe, expect, it } from "vitest";

import {
  FrameDecoder,
  PROTOCOL_VERSION,
  deriveSessionKey,
  encodeFrame,
  frameMac,
  pairingProof,
  verifyFrameMac,
  verifyPairingProof,
} from "@/lib/anis/direct-connect";

describe("Direct Connect protocol", () => {
  it("round-trips a frame through the length-prefixed encoding", () => {
    const encoded = encodeFrame({ type: "HEARTBEAT", at: "2026-01-01T00:00:00.000Z" });
    const frames = new FrameDecoder().push(encoded);
    expect(frames).toHaveLength(1);
    expect(frames[0]).toEqual({ type: "HEARTBEAT", at: "2026-01-01T00:00:00.000Z" });
  });

  it("reassembles frames split across chunk boundaries", () => {
    const a = encodeFrame({ type: "HEARTBEAT", at: "1" });
    const b = encodeFrame({ type: "HEARTBEAT", at: "2" });
    const decoder = new FrameDecoder();
    const joined = Buffer.concat([a, b]);
    const first = decoder.push(joined.subarray(0, 3));
    expect(first).toHaveLength(0);
    const rest = decoder.push(joined.subarray(3));
    expect(rest).toHaveLength(2);
    expect(rest.map((f) => (f as { at: string }).at)).toEqual(["1", "2"]);
  });

  it("uses the documented protocol version", () => {
    expect(PROTOCOL_VERSION).toBe(1);
  });

  it("proves knowledge of the code without sending a reusable credential", () => {
    const code = "ABCD2345";
    const salt = "salt-value";
    const nonce = "challenge-nonce";
    const proof = pairingProof(code, salt, nonce);
    expect(verifyPairingProof(code, salt, nonce, proof)).toBe(true);
    expect(verifyPairingProof("WRONG123", salt, nonce, proof)).toBe(false);
    expect(verifyPairingProof(code, "other-salt", nonce, proof)).toBe(false);
    expect(verifyPairingProof(code, salt, "other-nonce", proof)).toBe(false);
  });

  it("derives the same session key on both sides", () => {
    const key = deriveSessionKey("device-token", "public-key", "salt");
    expect(key).toBe(deriveSessionKey("device-token", "public-key", "salt"));
    expect(key).not.toBe(deriveSessionKey("other-token", "public-key", "salt"));
  });

  it("authenticates frame payloads with a MAC", () => {
    const key = "session-key";
    const payload = { type: "REQUEST", id: "r1", kind: "status.read", payload: {} };
    const mac = frameMac(key, payload);
    expect(verifyFrameMac(key, payload, mac)).toBe(true);
    expect(verifyFrameMac(key, { ...payload, id: "r2" }, mac)).toBe(false);
    expect(verifyFrameMac("other-key", payload, mac)).toBe(false);
  });
});
