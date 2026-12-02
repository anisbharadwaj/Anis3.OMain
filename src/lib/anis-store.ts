import { morningBriefing } from "@/lib/anis/life";

export type AnisMode =
  | "assistant"
  | "studio"
  | "video"
  | "pc"
  | "research"
  | "dev"
  | "productivity"
  | "social"
  | "settings"
  | "hq"
  | "vault"
  | "automation"
  | "travel"
  | "news"
  | "study"
  | "toolbox"
  | "focus";

/** Optional modes 10–12 are hidden unless the owner enables them. */
export const BASE_MODES: AnisMode[] = [
  "assistant",
  "studio",
  "video",
  "pc",
  "research",
  "dev",
  "productivity",
  "social",
  "settings",
];

export const OPTIONAL_MODES: Array<{ id: AnisMode; label: string }> = [
  { id: "hq", label: "10. Agent Headquarters" },
  { id: "vault", label: "11. Knowledge Vault" },
  { id: "automation", label: "12. Automation Workshop" },
  { id: "travel", label: "13. Travel & Navigation" },
  { id: "news", label: "14. Daily Briefing" },
  { id: "study", label: "15. Study & Life HQ" },
  { id: "toolbox", label: "16. Toolbox" },
  { id: "focus", label: "17. Focus Guardian" },
];

export function modesFor(optionalEnabled: boolean): AnisMode[] {
  return optionalEnabled ? [...BASE_MODES, ...OPTIONAL_MODES.map((m) => m.id)] : BASE_MODES;
}

export type CoreStatus = "ONLINE" | "LISTENING" | "THINKING" | "SPEAKING" | "STOPPED";
export type AnisFaceStyle = "orb" | "wireglobe" | "particle" | "reactor" | "prism" | "aurora";
export type AnisMood =
  | "idle"
  | "listening"
  | "thinking"
  | "speaking"
  | "happy"
  | "warning"
  | "success"
  | "executing"
  | "paused"
  | "error";
export type PermissionTier = "OBSERVE" | "ASSIST" | "EXECUTE";
export type VoiceProfile = "cute" | "warm" | "energetic" | "friendly" | "calm" | "professional";
export type LayoutDensity = "compact" | "normal" | "expanded";

export interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  createdAt: string;
}

export interface AnisTask {
  id: string;
  title: string;
  completed: boolean;
  assignedAgent?: string;
  priority?: "low" | "normal" | "high";
  createdAt: string;
}

export interface AnisNote {
  id: string;
  kind: "studio" | "research";
  title: string;
  body: string;
  updatedAt: string;
}

export interface ActivityEntry {
  id: string;
  text: string;
  timestamp: string;
}

export interface VideoScene {
  id: string;
  title: string;
  durationSec: number;
  narration: string;
  visualCue: string;
}

export interface ApprovalItem {
  id: string;
  title: string;
  target: string;
  action: string;
  risk: "low" | "medium" | "high";
  reversible: boolean;
  status: "pending" | "approved" | "rejected";
  createdAt: string;
}

export interface SocialDraft {
  id: string;
  platform: "Instagram" | "YouTube" | "X" | "LinkedIn";
  aspect: "9:16" | "16:9" | "1:1";
  title: string;
  caption: string;
  status: "draft" | "awaiting_approval" | "ready";
  createdAt: string;
}

export interface HabitItem {
  id: string;
  name: string;
  streak: number;
  doneToday: boolean;
}

export interface AnisSettings {
  speakReplies: boolean;
  speechRate: number;
  speechPitch: number;
  voiceName: string;
  pinchSensitivity: number;
  faceStyle: AnisFaceStyle;
  voiceProfile: VoiceProfile;
  language: string;
  permissionTier: PermissionTier;
  doubleClapWake: boolean;
  optionalModes: boolean;
  liveCaptions: boolean;
  density: LayoutDensity;
  reducedMotion: boolean;
  ownerName: string;
  voiceLanguages: string[];
  introEnabled: boolean;
  introMusic: boolean;
  eyeLockEnabled: boolean;
  showIntro: boolean;
  greetingLanguage: string;
  holographicHud: boolean;
  hudQuality: "low" | "balanced" | "high" | "cinematic";
  hudFaceColor: string;
  hudEyeColor: string;
  hudGlow: number;
  hudParticleDensity: number;
  hudWidth: number;
  hudSide: "left" | "right";
}

export const STORAGE_KEYS = {
  messages: "anis3_messages_v1",
  tasks: "anis3_tasks_v1",
  notes: "anis3_notes_v1",
  activity: "anis3_activity_v1",
  settings: "anis3_settings_v1",
  scenes: "anis3_video_scenes_v1",
  approvals: "anis3_approvals_v1",
  social: "anis3_social_drafts_v1",
  habits: "anis3_habits_v1",
} as const;

export const DEFAULT_SETTINGS: AnisSettings = {
  speakReplies: true,
  speechRate: 1.05,
  speechPitch: 1.18,
  voiceName: "",
  pinchSensitivity: 0.55,
  faceStyle: "orb",
  voiceProfile: "cute",
  language: "en-US",
  permissionTier: "ASSIST",
  doubleClapWake: true,
  optionalModes: false,
  liveCaptions: true,
  density: "normal",
  reducedMotion: false,
  ownerName: "Anis Bharadwaj",
  voiceLanguages: ["en-US", "hi-IN", "as-IN", "ne-NP"],
  // The owner asked for no intro sequence on startup.
  introEnabled: false,
  introMusic: false,
  eyeLockEnabled: false,
  showIntro: false,
  greetingLanguage: "en-US",
  // Holographic HUD — compact side panel by default, hidden until activated.
  holographicHud: false,
  hudQuality: "balanced",
  hudFaceColor: "#7c5cff",
  hudEyeColor: "#22d3ee",
  hudGlow: 0.6,
  hudParticleDensity: 0.5,
  hudWidth: 320,
  hudSide: "right",
};

export const ANIS_LANGUAGES: Array<{ code: string; label: string; native: string }> = [
  { code: "en-US", label: "English", native: "English" },
  { code: "hi-IN", label: "Hindi", native: "हिन्दी" },
  { code: "as-IN", label: "Assamese", native: "অসমীয়া" },
  { code: "ne-NP", label: "Nepali", native: "नेपाली" },
  { code: "bn-IN", label: "Bengali", native: "বাংলা" },
  { code: "mr-IN", label: "Marathi", native: "मराठी" },
  { code: "ta-IN", label: "Tamil", native: "தமிழ்" },
  { code: "te-IN", label: "Telugu", native: "తెలుగు" },
  { code: "gu-IN", label: "Gujarati", native: "ગુજરાતી" },
  { code: "kn-IN", label: "Kannada", native: "ಕನ್ನಡ" },
  { code: "ml-IN", label: "Malayalam", native: "മലയാളം" },
  { code: "pa-IN", label: "Punjabi", native: "ਪੰਜਾਬੀ" },
  { code: "ur-PK", label: "Urdu", native: "اردو" },
  { code: "es-ES", label: "Spanish", native: "Español" },
  { code: "fr-FR", label: "French", native: "Français" },
  { code: "ja-JP", label: "Japanese", native: "日本語" },
];

export const GREETINGS: Record<string, { morning: string; afternoon: string; evening: string }> = {
  "en-US": {
    morning: "Good morning, Sir! How may I help you today? What's your plan for today?",
    afternoon: "Good afternoon, Sir! How may I help you today? What's your plan for today?",
    evening: "Good evening, Sir! How may I help you today? What's your plan for today?",
  },
  "hi-IN": {
    morning: "सुप्रभात, सर! आज मैं आपकी क्या मदद कर सकता हूँ? आज की आपकी क्या प्लान है?",
    afternoon: "नमस्कार, सर! आज मैं आपकी क्या मदद कर सकता हूँ? आज की आपकी क्या प्लान है?",
    evening: "शुभ संध्या, सर! आज मैं आपकी क्या मदद कर सकता हूँ? आज की आपकी क्या प्लान है?",
  },
  "as-IN": {
    morning: "শুদ গুধাঁনি, চাহঁদেব! আজি মই আপোনাক কেনেকৈ সহায় কৰিব পাৰোঁ? আজিৰ আপোনাৰ পৰিকল্পনা কি?",
    afternoon: "নমস্কাৰ, চাহঁদেব! আজি মই আপোনাক কেনেকৈ সহায় কৰিব পাৰোঁ? আজিৰ আপোনাৰ পৰিকল্পনা কি?",
    evening: "শুভ সন্ধিয়া, চাহঁদেব! আজি মই আপোনাক কেনেকৈ সহায় কৰিব পাৰোঁ? আজিৰ আপোনাৰ পৰিকল্পনা কি?",
  },
  "ne-NP": {
    morning: "शुभ प्रभात, सर! आज म तपाईंलाई कसरी सहयोग गर्न सक्छु? आजको तपाईंको योजना के हो?",
    afternoon: "नमस्ते, सर! आज म तपाईंलाई कसरी सहयोग गर्न सक्छु? आजको तपाईंको योजना के हो?",
    evening: "शुभ साँझ, सर! आज म तपाईंलाई कसरी सहयोग गर्न सक्छु? आजको तपाईंको योजना के हो?",
  },
};

export function greetingFor(language: string, hour: number): string {
  const set = GREETINGS[language] ?? GREETINGS["en-US"];
  if (hour < 12) return set.morning;
  if (hour < 17) return set.afternoon;
  return set.evening;
}

export const VOICE_PROFILE_PRESETS: Record<
  VoiceProfile,
  { label: string; rate: number; pitch: number }
> = {
  cute: { label: "Cute", rate: 1.08, pitch: 1.22 },
  warm: { label: "Warm", rate: 0.96, pitch: 0.94 },
  energetic: { label: "Energetic", rate: 1.18, pitch: 1.12 },
  friendly: { label: "Friendly", rate: 1.05, pitch: 1.04 },
  calm: { label: "Calm", rate: 0.9, pitch: 0.92 },
  professional: { label: "Professional", rate: 1.0, pitch: 0.98 },
};

export function buildSrtFromScenes(scenes: VideoScene[]): string {
  let cursor = 0;
  const fmt = (sec: number) => {
    const hrs = Math.floor(sec / 3600);
    const mins = Math.floor((sec % 3600) / 60);
    const secs = Math.floor(sec % 60);
    return `${String(hrs).padStart(2, "0")}:${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")},000`;
  };
  return scenes
    .map((s, idx) => {
      const start = cursor;
      const end = cursor + Math.max(1, Math.round(s.durationSec));
      cursor = end;
      return `${idx + 1}\n${fmt(start)} --> ${fmt(end)}\n${s.narration.trim() || s.title}\n`;
    })
    .join("\n");
}

export function downloadTextFile(
  filename: string,
  content: string,
  mime = "text/plain;charset=utf-8",
): void {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export const INITIAL_GREETING: ChatMessage = {
  id: "anis-greeting",
  role: "assistant",
  content: "Hello, I'm ANIS. How can I assist you today?",
  createdAt: "2026-01-01T00:00:00.000Z",
};

export { ANIS_APP_VERSION } from "@/lib/anis/version";

// Time-of-day greeting, composed client-side after mount (never during SSR
// render, so hydration never mismatches). Includes the day-plan briefing
// from Study & Life HQ when it has data.
export function buildGreetingMessage(now: Date = new Date()): ChatMessage {
  const h = now.getHours();
  const part =
    h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : h < 21 ? "Good evening" : "Working late";
  let briefing = "";
  try {
    briefing = morningBriefing(now).replace(/^Good (morning|afternoon|evening)\.\s*/, "");
  } catch {
    briefing = "";
  }
  return {
    id: "anis-greeting",
    role: "assistant",
    content: `${part}, Anis sir. ${briefing} How may I help you?`.replace(/\s+/g, " ").trim(),
    createdAt: now.toISOString(),
  };
}

export function makeId(prefix: string): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return `${prefix}_${crypto.randomUUID()}`;
  }
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

export function loadFromStorage<T>(key: string, fallback: T): T {
  if (typeof window === "undefined") return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    if (raw === null) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function saveToStorage<T>(key: string, value: T): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota failures
  }
}

export function extractTaskCommand(text: string): string | null {
  const match = text.trim().match(/^(?:add\s+task|task|remind\s+me\s+to)\s*[:,-]?\s+(.+)$/i);
  const extracted = match?.[1]?.trim();
  return extracted && extracted.length > 0 ? extracted : null;
}

export function downloadJsonFile(filename: string, data: unknown): void {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}
