// ANIS 3.0 — ANIS Direct Connect protocol.
// A native, framed transport between a paired phone and the owner's PC.
// Not "open a browser and visit a LAN URL": the phone opens a real socket to
// the PC's Direct Connect service and performs a cryptographic handshake.
//
// Frame format (length-prefixed, transport agnostic):
//   4 bytes big-endian payload length | UTF-8 JSON payload
//
// Every frame carries a `type`. The handshake is:
//   1. phone  → HELLO      { deviceName, model, publicKey, nonce }
//   2. service → CHALLENGE { nonce, salt }
//   3. phone  → PAIR      { code, deviceId, proof }
//      proof = HMAC-SHA256(deviceTokenDerivedFromCode) — the phone proves it
//      knows the code without sending a reusable credential.
//   4. service → PAIRED    { deviceToken, sessionKeyId, heartbeatIntervalMs }
//   5. both   → HEARTBEAT every 15s; session expires after 60s of silence.
//   6. phone  → REQUEST   { id, kind, payload }
//   7. service → RESULT    { id, ok, data }
// Revocation: the service answers any frame from a revoked device with
// REVOKED and closes the socket immediately.

import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";

export const PROTOCOL_VERSION = 1;
export const MAX_FRAME_BYTES = 1_000_000;

export type DirectConnectFrame =
  | { type: "HELLO"; version: number; deviceName: string; model: string | null; publicKey: string; nonce: string }
  | { type: "CHALLENGE"; nonce: string; salt: string }
  | { type: "PAIR"; code: string; deviceId: string; proof: string }
  | { type: "PAIRED"; deviceToken: string; sessionKeyId: string; heartbeatIntervalMs: number }
  | { type: "HEARTBEAT"; at: string }
  | { type: "REQUEST"; id: string; kind: string; payload: unknown }
  | { type: "RESULT"; id: string; ok: boolean; data: unknown }
  | { type: "REVOKED"; reason: string }
  | { type: "ERROR"; code: string; message: string };

export function encodeFrame(frame: DirectConnectFrame): Buffer {
  const body = Buffer.from(JSON.stringify(frame), "utf-8");
  if (body.length > MAX_FRAME_BYTES) throw new Error("FRAME_TOO_LARGE");
  const header = Buffer.alloc(4);
  header.writeUInt32BE(body.length, 0);
  return Buffer.concat([header, body]);
}

/** Incremental decoder: feed it chunks, get complete frames back. */
export class FrameDecoder {
  private buffer = Buffer.alloc(0);

  push(chunk: Buffer): DirectConnectFrame[] {
    this.buffer = Buffer.concat([this.buffer, chunk]);
    const frames: DirectConnectFrame[] = [];
    for (;;) {
      if (this.buffer.length < 4) break;
      const length = this.buffer.readUInt32BE(0);
      if (length > MAX_FRAME_BYTES) {
        this.buffer = Buffer.alloc(0);
        throw new Error("FRAME_TOO_LARGE");
      }
      if (this.buffer.length < 4 + length) break;
      const body = this.buffer.subarray(4, 4 + length).toString("utf-8");
      this.buffer = this.buffer.subarray(4 + length);
      frames.push(JSON.parse(body) as DirectConnectFrame);
    }
    return frames;
  }
}

/**
 * The pairing proof. The phone never transmits a reusable credential: it
 * proves knowledge of the one-time code by HMAC-ing the challenge nonce
 * with a key derived from that code.
 */
export function pairingProof(code: string, salt: string, challengeNonce: string): string {
  const key = createHmac("sha256", `anis-pair|${code.trim().toUpperCase()}`).update(salt).digest();
  return createHmac("sha256", key).update(challengeNonce).digest("base64url");
}

export function verifyPairingProof(
  code: string,
  salt: string,
  challengeNonce: string,
  proof: string,
): boolean {
  const expected = pairingProof(code, salt, challengeNonce);
  const a = Buffer.from(expected);
  const b = Buffer.from(proof);
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

/** Session key derived from the device token and the public key exchange. */
export function deriveSessionKey(
  deviceToken: string,
  publicKey: string,
  salt: string,
  info = "anis-direct-connect-session-v1",
): string {
  return createHmac("sha256", deviceToken)
    .update(`${info}|${salt}|${publicKey}`)
    .digest("base64url");
}

export function randomNonce(bytes = 16): string {
  return randomBytes(bytes).toString("base64url");
}

// ---------------------------------------------------------------------------
// Frame integrity
// ---------------------------------------------------------------------------

export function frameMac(key: string, payload: unknown): string {
  return createHmac("sha256", key).update(JSON.stringify(payload)).digest("base64url");
}

export function verifyFrameMac(key: string, payload: unknown, mac: string): boolean {
  const expected = Buffer.from(frameMac(key, payload));
  const given = Buffer.from(mac);
  if (expected.length !== given.length) return false;
  return timingSafeEqual(expected, given);
}

// ---------------------------------------------------------------------------
// Voice session frames (Section 5)
// ---------------------------------------------------------------------------

export type VoiceFrame =
  | { type: "VOICE_START"; sessionId: string }
  | { type: "VOICE_AUDIO"; sessionId: string; seq: number; codec: "opus"; data: string }
  | { type: "VOICE_STT_PARTIAL"; sessionId: string; text: string }
  | { type: "VOICE_STT_FINAL"; sessionId: string; text: string }
  | { type: "VOICE_TEXT"; sessionId: string; text: string }
  | { type: "VOICE_REPLY"; sessionId: string; text: string; captions: string[] }
  | { type: "VOICE_TTS"; sessionId: string; codec: "opus"; data: string }
  | { type: "VOICE_BARGE_IN"; sessionId: string }
  | { type: "VOICE_STOP"; sessionId: string }
  | { type: "VOICE_END"; sessionId: string; reason: string }
  | { type: "VOICE_STATE"; sessionId: string; state: VoiceSessionState; detail: string | null };

export type VoiceSessionState =
  | "IDLE"
  | "CONNECTING"
  | "LISTENING"
  | "TRANSCRIBING"
  | "THINKING"
  | "SPEAKING"
  | "STOPPED"
  | "OFFLINE"
  | "ERROR";

export function isVoiceFrame(value: unknown): value is VoiceFrame {
  return typeof value === "object" && value !== null && typeof (value as { type?: unknown }).type === "string";
}
