// Tests for Video Forge pure logic: scenes, hooks, AI output parsing,
// caption/hashtags and codec selection.

import {
  aiScriptPrompt,
  buildLocalScript,
  chooseRecorderMime,
  clampScene,
  fillHook,
  generateCaption,
  parseAiScenes,
  pickHooks,
  recordingFileName,
  sceneAt,
  totalDuration,
} from "@/lib/anis/video-forge";

describe("video forge — scenes + timing", () => {
  it("builds a local script with a hook, body and CTA under 90s", () => {
    const s = buildLocalScript("study like a topper");
    expect(s.source).toBe("LOCAL");
    expect(s.scenes.length).toBeGreaterThanOrEqual(3);
    expect(s.hook.toLowerCase()).toContain("study like a topper");
    expect(totalDuration(s.scenes)).toBeLessThanOrEqual(90);
  });

  it("maps time to the right scene", () => {
    const s = buildLocalScript("topic x");
    const d = s.scenes.map((sc) => sc.seconds);
    expect(sceneAt(s.scenes, 0)).toBe(0);
    expect(sceneAt(s.scenes, d[0]! - 0.1)).toBe(0);
    expect(sceneAt(s.scenes, d[0]! + 0.1)).toBe(1);
    expect(sceneAt(s.scenes, totalDuration(s.scenes) + 10)).toBe(-1);
  });

  it("clamps scene durations into the legal range", () => {
    const c = clampScene({
      id: "x",
      hook: "h",
      onScreen: "o",
      narration: "n",
      seconds: 500,
      style: "weird" as never,
    });
    expect(c.seconds).toBe(12);
    expect(c.style).toBe("neon");
  });
});

describe("video forge — hook library", () => {
  it("picks deterministic, distinct hooks per topic", () => {
    const a = pickHooks("pass every exam", 3);
    const b = pickHooks("pass every exam", 3);
    expect(a.map((h) => h.pattern)).toEqual(b.map((h) => h.pattern));
    expect(new Set(a.map((h) => h.pattern)).size).toBe(3);
  });

  it("fills the topic into every template", () => {
    const filled = fillHook("I tried {topic} for 30 days.", "cold showers");
    expect(filled).toBe("I tried cold showers for 30 days.");
    expect(fillHook("no placeholder", "x")).toBe("no placeholder");
  });
});

describe("video forge — AI output parsing", () => {
  it("parses strict JSON scenes", () => {
    const raw = JSON.stringify({
      hook: "Stop scrolling.",
      scenes: [
        { onScreen: "Stop scrolling", narration: "Stop scrolling.", seconds: 2.5, style: "neon" },
        { onScreen: "Point one", narration: "Here is the point.", seconds: 4, style: "bold" },
      ],
    });
    const r = parseAiScenes(raw);
    expect(r.hook).toBe("Stop scrolling.");
    expect(r.scenes).toHaveLength(2);
    expect(r.scenes[0]!.style).toBe("neon");
  });

  it("strips markdown fences and surrounding chatter", () => {
    const raw =
      'Here you go:\n```json\n{"hook":"h","scenes":[{"onScreen":"a","narration":"b","seconds":3}]}\n```';
    expect(parseAiScenes(raw).scenes).toHaveLength(1);
  });

  it("rejects unusable output with plain errors", () => {
    expect(() => parseAiScenes("no json here")).toThrow("MODEL_RETURNED_NO_JSON");
    expect(() => parseAiScenes('{"hook":"h","scenes":[]}')).toThrow("MODEL_RETURNED_NO_SCENES");
    expect(() => parseAiScenes("{broken}")).toThrow("MODEL_RETURNED_INVALID_JSON");
  });

  it("caps total duration at 90s and clamps each scene", () => {
    const scenes = Array.from({ length: 6 }, () => ({
      onScreen: "x",
      narration: "y",
      seconds: 30,
    }));
    const r = parseAiScenes(JSON.stringify({ hook: "h", scenes }));
    expect(totalDuration(r.scenes)).toBeLessThanOrEqual(90);
  });

  it("prompt demands strict JSON and scene rules", () => {
    const p = aiScriptPrompt("money habits", "bold");
    expect(p.system).toContain("STRICT JSON");
    expect(p.user).toContain("money habits");
    expect(p.user).toContain("bold");
  });
});

describe("video forge — captions + hashtags", () => {
  it("builds platform-appropriate captions with bounded hashtags", () => {
    const ig = generateCaption("morning routine", "Your mornings are broken.", "instagram");
    expect(ig.caption).toContain("Your mornings are broken.");
    expect(ig.hashtags.length).toBeLessThanOrEqual(12);
    expect(ig.hashtags.every((t) => t.startsWith("#"))).toBe(true);

    const yt = generateCaption("morning routine", "h", "youtube");
    expect(yt.hashtags.length).toBeLessThanOrEqual(6);
  });

  it("falls back to the hook library when the hook is empty", () => {
    const c = generateCaption("deep work", "", "instagram");
    expect(c.caption.length).toBeGreaterThan(10);
  });
});

describe("video forge — recording", () => {
  it("prefers mp4 and falls back to webm honestly", () => {
    const mp4 = chooseRecorderMime((m) => m.startsWith("video/"));
    expect(mp4?.container).toBe("mp4");
    const webmOnly = chooseRecorderMime((m) => m.startsWith("video/webm"));
    expect(webmOnly?.container).toBe("webm");
    expect(chooseRecorderMime(() => false)).toBeNull();
  });

  it("builds stable file names", () => {
    expect(recordingFileName(new Date(2026, 0, 5, 9, 7), "mp4")).toBe(
      "anis-reel-20260105-0907.mp4",
    );
  });
});
