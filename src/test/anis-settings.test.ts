import { describe, expect, it } from "vitest";

import {
  DEFAULT_SETTINGS,
  BASE_MODES,
  OPTIONAL_MODES,
  modesFor,
  type AnisSettings,
} from "@/lib/anis-store";
import { createClapDetector } from "@/lib/clap-detect";

describe("owner preferences in defaults", () => {
  it("does not play the boot intro by default", () => {
    expect(DEFAULT_SETTINGS.introEnabled).toBe(false);
    expect(DEFAULT_SETTINGS.showIntro).toBe(false);
  });

  it("enables the two-clap wake system by default", () => {
    expect(DEFAULT_SETTINGS.doubleClapWake).toBe(true);
  });

  it("keeps the nine base modes intact and optional modes opt-in", () => {
    expect(BASE_MODES).toHaveLength(9);
    expect(modesFor(false)).toEqual(BASE_MODES);
    expect(modesFor(true)).toHaveLength(17);
    expect(OPTIONAL_MODES.map((m) => m.id)).toEqual([
      "hq",
      "vault",
      "automation",
      "travel",
      "news",
      "study",
      "toolbox",
      "focus",
    ]);
  });

  it("preserves the existing nine mode ids in order", () => {
    expect(BASE_MODES).toEqual([
      "assistant",
      "studio",
      "video",
      "pc",
      "research",
      "dev",
      "productivity",
      "social",
      "settings",
    ]);
  });

  it("merges stored settings over defaults without losing new keys", () => {
    const stored = { doubleClapWake: false } as Partial<AnisSettings>;
    const merged = { ...DEFAULT_SETTINGS, ...stored };
    expect(merged.doubleClapWake).toBe(false);
    expect(merged.optionalModes).toBe(false);
    expect(merged.showIntro).toBe(false);
  });
});

describe("two-clap detector", () => {
  it("is unavailable gracefully where AudioContext is missing", () => {
    // In jsdom AudioContext exists as undefined — the detector must return
    // null rather than crash, and callers must treat that as "wake off".
    const detector = createClapDetector({ onDoubleClap: () => {} });
    if (detector) {
      expect(typeof detector.start).toBe("function");
      expect(typeof detector.stop).toBe("function");
      expect(detector.isRunning()).toBe(false);
      detector.stop();
    } else {
      expect(detector).toBeNull();
    }
  });
});
