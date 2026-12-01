// ANIS 3.0 — Video Forge: AI-assisted short-video factory (pure logic).
// Script + hook generation runs through Gemini when a key is configured and
// falls back to a curated local hook library when it is not. Rendering and
// recording live in VideoForgePanel (canvas + MediaRecorder); this module
// holds everything that can be unit-tested without a browser.
//
// Honesty rules:
// - No live "trending" feed exists: Instagram/TikTok expose no official
//   trending API, so viral analysis is AI reasoning on the owner's topic plus
//   a curated hook-pattern library — never claimed to be live trend data.
// - Automated posting to Instagram is refused by design: Meta's personal-
//   account API does not support feed posting. Publishing = one approved tap
//   that copies the caption and opens instagram.com.

// ---------------------------------------------------------------------------
// Scene model
// ---------------------------------------------------------------------------

export type SceneStyle = "neon" | "bold" | "minimal";

export interface ForgeScene {
  id: string;
  hook: string;
  onScreen: string;
  narration: string;
  seconds: number;
  style: SceneStyle;
}

export interface ForgeScript {
  topic: string;
  hook: string;
  scenes: ForgeScene[];
  totalSeconds: number;
  source: "AI" | "LOCAL";
}

function uid(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.floor(Math.random() * 1e6).toString(36)}`;
}

const MIN_SCENE_SECONDS = 1.5;
const MAX_SCENE_SECONDS = 12;
const MAX_TOTAL_SECONDS = 90;

export function clampScene(s: ForgeScene): ForgeScene {
  return {
    ...s,
    seconds: Math.min(
      MAX_SCENE_SECONDS,
      Math.max(MIN_SCENE_SECONDS, Number(s.seconds) || MIN_SCENE_SECONDS),
    ),
    hook: String(s.hook ?? "").slice(0, 200),
    onScreen: String(s.onScreen ?? "").slice(0, 120),
    narration: String(s.narration ?? "").slice(0, 500),
    style: (["neon", "bold", "minimal"] as const).includes(s.style) ? s.style : "neon",
  };
}

export function totalDuration(scenes: ForgeScene[]): number {
  return scenes.reduce((a, s) => a + s.seconds, 0);
}

/** Scene index at time t (seconds); -1 when past the end. */
export function sceneAt(scenes: ForgeScene[], t: number): number {
  let acc = 0;
  for (const s of scenes) {
    acc += s.seconds;
    if (t < acc) return scenes.indexOf(s);
  }
  return -1;
}

// ---------------------------------------------------------------------------
// Curated hook-pattern library (pattern + why it works). Not live trend data.
// ---------------------------------------------------------------------------

export interface HookTemplate {
  pattern: string;
  why: string;
  category: "curiosity" | "problem" | "result" | "contrarian" | "list" | "story";
}

export const HOOK_LIBRARY: HookTemplate[] = [
  {
    pattern: "Nobody talks about this, but {topic} changes everything.",
    why: "Curiosity gap",
    category: "curiosity",
  },
  {
    pattern: "I tried {topic} for 30 days. Here's what happened.",
    why: "Result promise",
    category: "result",
  },
  {
    pattern: "Stop doing {topic} like this. Do it like this instead.",
    why: "Correction hook",
    category: "problem",
  },
  {
    pattern: "3 things about {topic} that feel illegal to know.",
    why: "Forbidden knowledge",
    category: "list",
  },
  {
    pattern: "You're 1 habit away from mastering {topic}.",
    why: "Proximity promise",
    category: "result",
  },
  {
    pattern: "Everyone is wrong about {topic}. Here's the truth.",
    why: "Contrarian claim",
    category: "contrarian",
  },
  {
    pattern: "The 10-second rule that makes {topic} effortless.",
    why: "Micro-commitment",
    category: "problem",
  },
  {
    pattern: "If you only learn one thing about {topic}, make it this.",
    why: "Focus promise",
    category: "curiosity",
  },
  {
    pattern: "This {topic} mistake costs you hours every week.",
    why: "Loss aversion",
    category: "problem",
  },
  {
    pattern: "From zero to {topic} — the exact plan I'd follow today.",
    why: "Roadmap promise",
    category: "story",
  },
];

/** Deterministic per (topic, date) selection so previews match exports. */
export function pickHooks(topic: string, count = 3, salt = ""): HookTemplate[] {
  const clean = topic.trim().toLowerCase();
  let hash = 0;
  for (const ch of clean + salt) hash = (hash * 31 + ch.charCodeAt(0)) >>> 0;
  const picked: HookTemplate[] = [];
  const used = new Set<number>();
  let h = hash;
  while (picked.length < Math.min(count, HOOK_LIBRARY.length)) {
    const idx = h % HOOK_LIBRARY.length;
    const tpl = HOOK_LIBRARY[idx];
    if (!used.has(idx) && tpl !== undefined) {
      used.add(idx);
      picked.push(tpl);
    }
    h = (h * 1103515245 + 12345) >>> 0;
  }
  return picked;
}

export function fillHook(pattern: string, topic: string): string {
  return pattern.split("{topic}").join(topic.trim());
}

// ---------------------------------------------------------------------------
// Local fallback script builder
// ---------------------------------------------------------------------------

export function buildLocalScript(topic: string, style: SceneStyle = "neon"): ForgeScript {
  const clean = topic.trim() || "your goal";
  const hooks = pickHooks(clean, 1, "script");
  const hook = fillHook(hooks[0]!.pattern, clean);
  const scenes: ForgeScene[] = [
    clampScene({
      id: uid("sc"),
      hook,
      onScreen: hook,
      narration: hook,
      seconds: 3,
      style,
    }),
    clampScene({
      id: uid("sc"),
      hook,
      onScreen: "Why it matters",
      narration: `Most people skip the basics of ${clean}. That is exactly why it feels hard. Here is the short version that actually works.`,
      seconds: 6,
      style,
    }),
    clampScene({
      id: uid("sc"),
      hook,
      onScreen: "1 · Start small · 2 · Stay daily · 3 · Track it",
      narration: `Step one: start smaller than feels impressive. Step two: repeat it daily, even badly. Step three: track it, because what gets measured gets done.`,
      seconds: 7,
      style,
    }),
    clampScene({
      id: uid("sc"),
      hook,
      onScreen: "Follow for part 2 →",
      narration: `Save this so you actually come back to it, and follow for the deep dive on ${clean}.`,
      seconds: 4,
      style,
    }),
  ];
  return { topic: clean, hook, scenes, totalSeconds: totalDuration(scenes), source: "LOCAL" };
}

// ---------------------------------------------------------------------------
// AI script pipeline (Gemini brain)
// ---------------------------------------------------------------------------

export const MAX_AI_SCENE_LINES = 6;

export function aiScriptPrompt(topic: string, style: SceneStyle): { system: string; user: string } {
  return {
    system:
      "You are ANIS's short-video director. Reply with STRICT JSON only — no markdown fences, no commentary. " +
      'Shape: {"hook":"...", "scenes":[{"onScreen":"max 60 chars","narration":"1-2 spoken sentences","seconds":3.5,"style":"neon|bold|minimal"}]} ' +
      "Rules: 3-5 scenes, total under 60 seconds, first scene is the strongest hook, last scene is the call to action. " +
      "Spoken text must sound natural when read aloud.",
    user: `Topic: ${topic.trim()}. Visual style: ${style}. Language: simple, energetic, universal.`,
  };
}

/** Parses and sanitizes model output; throws a plain Error on unusable JSON. */
export function parseAiScenes(raw: string): { hook: string; scenes: ForgeScene[] } {
  let text = raw.trim();
  const fence = text.match(/```(?:json)?\s*([\s\S]*?)```/);
  if (fence) text = fence[1]!.trim();
  const start = text.indexOf("{");
  const end = text.lastIndexOf("}");
  if (start === -1 || end <= start) throw new Error("MODEL_RETURNED_NO_JSON");
  let parsed: unknown;
  try {
    parsed = JSON.parse(text.slice(start, end + 1));
  } catch {
    throw new Error("MODEL_RETURNED_INVALID_JSON");
  }
  const obj = parsed as { hook?: unknown; scenes?: unknown };
  const hook = typeof obj.hook === "string" && obj.hook.trim() ? obj.hook.trim().slice(0, 200) : "";
  if (!Array.isArray(obj.scenes) || obj.scenes.length === 0)
    throw new Error("MODEL_RETURNED_NO_SCENES");
  const scenes = (obj.scenes as unknown[])
    .slice(0, MAX_AI_SCENE_LINES)
    .map((s) => {
      const o = s as Record<string, unknown>;
      return clampScene({
        id: uid("sc"),
        hook: hook || (typeof o["onScreen"] === "string" ? o["onScreen"] : "ANIS"),
        onScreen: typeof o["onScreen"] === "string" ? o["onScreen"] : "",
        narration: typeof o["narration"] === "string" ? o["narration"] : "",
        seconds: typeof o["seconds"] === "number" ? o["seconds"] : 3,
        style: (["neon", "bold", "minimal"] as const).includes(o["style"] as SceneStyle)
          ? (o["style"] as SceneStyle)
          : "neon",
      });
    })
    .filter((s) => s.onScreen || s.narration);
  if (!scenes.length) throw new Error("MODEL_RETURNED_EMPTY_SCENES");
  let capped = totalDuration(scenes);
  const trimmed = scenes.map((s) => {
    if (capped <= MAX_TOTAL_SECONDS) return s;
    const cut = Math.max(MIN_SCENE_SECONDS, s.seconds - (capped - MAX_TOTAL_SECONDS));
    capped -= s.seconds - cut;
    return { ...s, seconds: cut };
  });
  return { hook: hook || trimmed[0]!.onScreen, scenes: trimmed };
}

// ---------------------------------------------------------------------------
// Caption + hashtags (local deterministic; AI variant handled in the panel)
// ---------------------------------------------------------------------------

export interface CaptionPack {
  caption: string;
  hashtags: string[];
  platform: "instagram" | "youtube" | "facebook";
}

const PLATFORM_TAG_CAPS: Record<CaptionPack["platform"], number> = {
  instagram: 12,
  youtube: 6,
  facebook: 5,
};

export function topicToTags(topic: string, count: number): string[] {
  const base = topic
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, "")
    .split(/\s+/)
    .filter((w) => w.length > 2);
  const tags = base.slice(0, Math.max(0, count - 3)).map((w) => `#${w}`);
  return [...tags, "#anisai", "#reels", "#viral"].slice(0, Math.max(3, count));
}

export function generateCaption(
  topic: string,
  hook: string,
  platform: CaptionPack["platform"],
): CaptionPack {
  const clean = topic.trim() || "this";
  const h = (hook || fillHook(pickHooks(clean, 1)[0]!.pattern, clean)).trim();
  const body =
    platform === "youtube"
      ? `${h}\n\nWatch the full breakdown — and tell me in the comments which part surprised you.`
      : `${h}\n\nSave this 🔖 and send it to someone who needs it. Which point hit hardest? 👇`;
  return {
    caption: body,
    hashtags: topicToTags(clean, PLATFORM_TAG_CAPS[platform]),
    platform,
  };
}

// ---------------------------------------------------------------------------
// Recording codec choice (pure — injected support probe keeps it testable)
// ---------------------------------------------------------------------------

export const RECORDER_MIME_CANDIDATES = [
  'video/mp4;codecs="avc1.42E01E,mp4a.40.2"',
  "video/mp4",
  "video/webm;codecs=vp9,opus",
  "video/webm;codecs=vp8,opus",
  "video/webm",
] as const;

/**
 * Picks the best supported recording container. MP4 is preferred because
 * Instagram/YouTube accept it directly; WebM is the honest fallback and the
 * UI labels which one was produced.
 */
export function chooseRecorderMime(
  supported: (m: string) => boolean,
): { mime: string; container: "mp4" | "webm" } | null {
  for (const m of RECORDER_MIME_CANDIDATES) {
    if (supported(m)) return { mime: m, container: m.startsWith("video/mp4") ? "mp4" : "webm" };
  }
  return null;
}

export function recordingFileName(date: Date, container: "mp4" | "webm"): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  const hh = String(date.getHours()).padStart(2, "0");
  const mm = String(date.getMinutes()).padStart(2, "0");
  return `anis-reel-${y}${m}${d}-${hh}${mm}.${container}`;
}
