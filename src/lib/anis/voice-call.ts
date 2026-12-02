// ANIS 3.0 — Phone calling sessions ("Call my AI by my mobile").
// The phone opens an authenticated voice session on the paired Direct Connect
// transport and speaks to ANIS. The pipeline on the PC is:
//
//   phone mic → STT → text → ProviderRouter (/api/chat chain) → reply → TTS
//
// This module owns the session state machine, the caption log, barge-in
// handling and the STOP semantics. It does NOT pretend to reach a PSTN
// telephone network — that is a separate, paid, regulated integration and is
// explicitly NOT part of this implementation.

import type { VoiceSessionState } from "./direct-connect";

export interface VoiceCaption {
  id: string;
  at: string;
  role: "owner" | "anis";
  text: string;
  final: boolean;
}

export interface VoiceSession {
  id: string;
  deviceId: string;
  state: VoiceSessionState;
  startedAt: number;
  endedAt: number | null;
  captions: VoiceCaption[];
  /** Text the phone typed instead of speaking. */
  typedFallbacks: number;
  /** Set when the session was stopped or interrupted. */
  stopReason: string | null;
  pcOnline: boolean;
}

export interface VoiceSessionInit {
  sessionId: string;
  deviceId: string;
  pcOnline: boolean;
  now?: number;
}

function captionId(now: number, index: number): string {
  return `cap_${now}_${index}`;
}

export class VoiceCallSession {
  readonly id: string;
  readonly deviceId: string;
  state: VoiceSessionState;
  startedAt: number;
  endedAt: number | null = null;
  captions: VoiceCaption[] = [];
  typedFallbacks = 0;
  stopReason: string | null = null;
  pcOnline: boolean;

  constructor(init: VoiceSessionInit) {
    this.id = init.sessionId;
    this.deviceId = init.deviceId;
    this.pcOnline = init.pcOnline;
    this.startedAt = init.now ?? Date.now();
    this.state = init.pcOnline ? "CONNECTING" : "OFFLINE";
  }

  /** The PC being offline is stated plainly, never simulated. */
  attach(now: number = Date.now()): void {
    if (this.state === "STOPPED" || this.endedAt !== null) return;
    this.state = this.pcOnline ? "LISTENING" : "OFFLINE";
    this.pushCaption("anis", "PC offline — ANIS cannot answer while the computer is off.", true, now);
  }

  private pushCaption(role: VoiceCaption["role"], text: string, final: boolean, now: number): void {
    this.captions.push({
      id: captionId(now, this.captions.length),
      at: new Date(now).toISOString(),
      role,
      text,
      final,
    });
  }

  /** Partial transcription while the owner is still speaking. */
  partialTranscript(text: string, now: number = Date.now()): void {
    if (this.state === "STOPPED") return;
    this.state = "TRANSCRIBING";
    this.pushCaption("owner", text, false, now);
  }

  /** Final transcript — the text that is sent to the ANIS provider router. */
  finalTranscript(text: string, now: number = Date.now()): VoiceCaption {
    if (this.state === "STOPPED") {
      return {
        id: captionId(now, this.captions.length),
        at: new Date(now).toISOString(),
        role: "owner",
        text,
        final: true,
      };
    }
    this.state = "THINKING";
    this.pushCaption("owner", text, true, now);
    return this.captions[this.captions.length - 1]!;
  }

  typedMessage(text: string, now: number = Date.now()): void {
    this.typedFallbacks += 1;
    this.finalTranscript(text, now);
  }

  /** ANIS is speaking — barge-in is allowed unless it was disabled. */
  beginSpeaking(now: number = Date.now()): void {
    if (this.state === "STOPPED") return;
    this.state = "SPEAKING";
    this.pushCaption("anis", "", false, now);
  }

  replyCaptions(lines: string[], now: number = Date.now()): void {
    if (this.state === "STOPPED") return;
    for (const line of lines) this.pushCaption("anis", line, true, now);
  }

  /** The owner interrupted ANIS mid-answer. */
  bargeIn(now: number = Date.now()): void {
    if (this.state === "STOPPED") return;
    this.state = "LISTENING";
    this.pushCaption("anis", "(interrupted)", true, now);
  }

  /**
   * STOP: cancels the current pipeline stage immediately. Later writes from
   * that stage are rejected — a cancelled session never becomes "SPEAKING"
   * again.
   */
  stop(reason = "owner pressed STOP", now: number = Date.now()): void {
    this.state = "STOPPED";
    this.stopReason = reason;
    this.endedAt = now;
  }

  hangUp(reason = "owner hung up", now: number = Date.now()): void {
    this.stop(reason, now);
  }

  get isLive(): boolean {
    return this.state !== "STOPPED" && this.endedAt === null;
  }

  get isSpeaking(): boolean {
    return this.state === "SPEAKING";
  }

  snapshot(): VoiceSession {
    return {
      id: this.id,
      deviceId: this.deviceId,
      state: this.state,
      startedAt: this.startedAt,
      endedAt: this.endedAt,
      captions: [...this.captions],
      typedFallbacks: this.typedFallbacks,
      stopReason: this.stopReason,
      pcOnline: this.pcOnline,
    };
  }
}

/**
 * Splits a reply into caption lines suitable for the phone screen and for
 * TTS chunking. Never returns an empty line.
 */
export function toCaptionLines(text: string, maxChars = 120): string[] {
  const lines: string[] = [];
  for (const paragraph of text.split(/\n+/)) {
    const trimmed = paragraph.trim();
    if (!trimmed) continue;
    if (trimmed.length <= maxChars) {
      lines.push(trimmed);
      continue;
    }
    let rest = trimmed;
    while (rest.length > maxChars) {
      let cut = rest.lastIndexOf(" ", maxChars);
      if (cut <= 0) cut = maxChars;
      lines.push(rest.slice(0, cut).trim());
      rest = rest.slice(cut).trim();
    }
    if (rest) lines.push(rest);
  }
  return lines;
}

/**
 * Decides whether the phone may start a voice session. The PC must be online
 * AND the device must be paired — a revoked or expired device is refused.
 */
export function canStartVoiceSession(input: {
  deviceState: string;
  pcOnline: boolean;
}): { allowed: boolean; reason: string | null } {
  if (input.deviceState !== "PAIRED") {
    return { allowed: false, reason: "This phone is not paired with the PC." };
  }
  if (!input.pcOnline) {
    return { allowed: false, reason: "The PC is offline — ANIS cannot answer while the computer is off." };
  }
  return { allowed: true, reason: null };
}
