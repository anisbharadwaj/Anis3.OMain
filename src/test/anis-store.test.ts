import { describe, expect, it } from "vitest";
import { buildSrtFromScenes, extractTaskCommand, VOICE_PROFILE_PRESETS } from "@/lib/anis-store";
import { ANIS_AGENTS } from "@/lib/anis-agents";

describe("extractTaskCommand", () => {
  it("extracts task title from 'Task: buy milk'", () => {
    expect(extractTaskCommand("Task: buy milk")).toBe("buy milk");
  });

  it("extracts task title from 'Remind me to call Alex'", () => {
    expect(extractTaskCommand("Remind me to call Alex")).toBe("call Alex");
  });

  it("returns null for normal conversation prompts", () => {
    expect(extractTaskCommand("What is the speed of light?")).toBeNull();
  });
});

describe("ANIS 3.0 Master Prompt capabilities", () => {
  it("registers all 20 specialized agents", () => {
    expect(ANIS_AGENTS).toHaveLength(20);
  });

  it("includes all 6 voice personality presets", () => {
    expect(Object.keys(VOICE_PROFILE_PRESETS)).toEqual([
      "cute",
      "warm",
      "energetic",
      "friendly",
      "calm",
      "professional",
    ]);
  });

  it("builds valid sequential SRT captions from video scenes", () => {
    const srt = buildSrtFromScenes([
      {
        id: "1",
        title: "Hook",
        durationSec: 5,
        narration: "Welcome to ANIS.",
        visualCue: "Orb close-up",
      },
      {
        id: "2",
        title: "Demo",
        durationSec: 10,
        narration: "Control 20 agents.",
        visualCue: "HUD overview",
      },
    ]);
    expect(srt).toContain("00:00:00,000 --> 00:00:05,000\nWelcome to ANIS.");
    expect(srt).toContain("00:00:05,000 --> 00:00:15,000\nControl 20 agents.");
  });
});
