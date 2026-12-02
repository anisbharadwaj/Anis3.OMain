import { describe, expect, it } from "vitest";

import { VoiceCallSession, canStartVoiceSession, toCaptionLines } from "@/lib/anis/voice-call";

describe("phone calling sessions", () => {
  it("refuses to start when the PC is offline and says so plainly", () => {
    const session = new VoiceCallSession({ sessionId: "s1", deviceId: "d1", pcOnline: false });
    session.attach(1000);
    expect(session.state).toBe("OFFLINE");
    expect(session.captions[0]?.text).toMatch(/PC offline/);
  });

  it("refuses an unpaired device", () => {
    expect(canStartVoiceSession({ deviceState: "REVOKED", pcOnline: true })).toEqual({
      allowed: false,
      reason: "This phone is not paired with the PC.",
    });
    expect(canStartVoiceSession({ deviceState: "PAIRED", pcOnline: false }).reason).toMatch(
      /PC is offline/,
    );
    expect(canStartVoiceSession({ deviceState: "PAIRED", pcOnline: true })).toEqual({
      allowed: true,
      reason: null,
    });
  });

  it("captures partial then final transcription", () => {
    const session = new VoiceCallSession({ sessionId: "s1", deviceId: "d1", pcOnline: true });
    session.attach(1000);
    session.partialTranscript("add a task", 1001);
    expect(session.state).toBe("TRANSCRIBING");
    expect(session.captions.at(-1)?.final).toBe(false);
    session.finalTranscript("add a task to buy milk", 1002);
    expect(session.state).toBe("THINKING");
    expect(session.captions.at(-1)?.final).toBe(true);
  });

  it("records ANIS captions while speaking", () => {
    const session = new VoiceCallSession({ sessionId: "s1", deviceId: "d1", pcOnline: true });
    session.attach(1000);
    session.beginSpeaking(1001);
    expect(session.state).toBe("SPEAKING");
    session.replyCaptions(["Done — added to your list."], 1002);
    expect(session.captions.at(-1)).toMatchObject({ role: "anis", text: "Done — added to your list." });
  });

  it("supports barge-in and typed fallback", () => {
    const session = new VoiceCallSession({ sessionId: "s1", deviceId: "d1", pcOnline: true });
    session.attach(1000);
    session.beginSpeaking(1001);
    session.bargeIn(1002);
    expect(session.state).toBe("LISTENING");
    session.typedMessage("actually, add bread too", 1003);
    expect(session.typedFallbacks).toBe(1);
    expect(session.captions.at(-1)?.text).toContain("bread");
  });

  it("STOP cancels immediately and blocks later pipeline writes", () => {
    const session = new VoiceCallSession({ sessionId: "s1", deviceId: "d1", pcOnline: true });
    session.attach(1000);
    session.beginSpeaking(1001);
    session.stop("owner pressed STOP", 1002);
    expect(session.state).toBe("STOPPED");
    expect(session.isLive).toBe(false);
    const before = session.captions.length;
    session.beginSpeaking(1003);
    session.replyCaptions(["should not appear"], 1004);
    expect(session.captions.length).toBe(before);
  });

  it("splits long replies into caption lines", () => {
    const lines = toCaptionLines("A".repeat(300), 100);
    expect(lines.length).toBeGreaterThan(1);
    expect(lines.every((l) => l.length <= 100)).toBe(true);
    expect(toCaptionLines("  \n\n ")).toEqual([]);
  });
});
