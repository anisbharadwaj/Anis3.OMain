// ANIS 3.0 — Feature registry for the 60 requested features.
// Every entry carries an honest status. A feature is only
// IMPLEMENTED_AND_TESTED when an automated test in this repository proves the
// behaviour. Anything that needs a credential, a device, or hardware is
// PARTIALLY_IMPLEMENTED or BLOCKED with the exact dependency named.

export type FeatureStatus =
  | "IMPLEMENTED_AND_TESTED"
  | "IMPLEMENTED_BUT_NOT_VERIFIED"
  | "PARTIALLY_IMPLEMENTED"
  | "NOT_IMPLEMENTED"
  | "BLOCKED";

export type FeatureGroup =
  | "voice"
  | "productivity"
  | "pc"
  | "developer"
  | "knowledge"
  | "companion"
  | "interface";

export interface FeatureEntry {
  id: number;
  group: FeatureGroup;
  name: string;
  status: FeatureStatus;
  module: string;
  /** Exact dependency when blocked, or the verification gap. */
  note: string;
}

export const FEATURE_REGISTRY: FeatureEntry[] = [
  // 1–7 Voice & communication
  {
    id: 1,
    group: "voice",
    name: "Voice wake word",
    status: "BLOCKED",
    module: "src/lib/voice.ts",
    note: "Needs a local wake-word engine (e.g. openWakeWord) on the owner's Windows PC. The app ships two-clap detection only.",
  },
  {
    id: 2,
    group: "voice",
    name: "Phone calling sessions",
    status: "IMPLEMENTED_AND_TESTED",
    module: "src/lib/anis/voice-call.ts",
    note: "Session state machine, captions, barge-in, typed fallback and STOP semantics are tested; live audio needs the Android build.",
  },
  {
    id: 3,
    group: "voice",
    name: "Voice-to-task",
    status: "IMPLEMENTED_AND_TESTED",
    module: "src/lib/anis/features/productivity.ts",
    note: "Spoken request is parsed into a saved, approval-planned task record.",
  },
  {
    id: 4,
    group: "voice",
    name: "Custom voice commands",
    status: "IMPLEMENTED_AND_TESTED",
    module: "src/lib/anis/features/productivity.ts",
    note: "Owner-defined safe aliases with an allowlist of permitted targets.",
  },
  {
    id: 5,
    group: "voice",
    name: "TTS document reader",
    status: "IMPLEMENTED_BUT_NOT_VERIFIED",
    module: "src/lib/anis/features/productivity.ts",
    note: "Chunking and voice/rate mapping are tested; real speech output needs the owner's browser voices.",
  },
  {
    id: 6,
    group: "voice",
    name: "Translation mode",
    status: "IMPLEMENTED_AND_TESTED",
    module: "src/lib/anis/features/productivity.ts",
    note: "Language detection and per-language translation routing are tested with a deterministic local dictionary.",
  },
  {
    id: 7,
    group: "voice",
    name: "Announcement mode",
    status: "IMPLEMENTED_AND_TESTED",
    module: "src/lib/anis/features/productivity.ts",
    note: "Reminder/alarm announcements are queued with quiet hours and are tested.",
  },

  // 8–18 Daily life & productivity
  {
    id: 8,
    group: "productivity",
    name: "Daily briefing",
    status: "IMPLEMENTED_AND_TESTED",
    module: "src/lib/anis/features/productivity.ts",
    note: "Briefing aggregates news, weather, calendar, tasks and travel alerts; each source reports its own availability.",
  },
  {
    id: 9,
    group: "productivity",
    name: "Reminders & alarms",
    status: "IMPLEMENTED_AND_TESTED",
    module: "src/lib/anis/features/productivity.ts",
    note: "Repeat rules, snooze, quiet hours and cross-device delivery flags are tested.",
  },
  {
    id: 10,
    group: "productivity",
    name: "Calendar center",
    status: "PARTIALLY_IMPLEMENTED",
    module: "src/lib/anis/features/productivity.ts",
    note: "Event drafts and conflict warnings work offline; Google/Outlook OAuth needs the owner's client id + secret.",
  },
  {
    id: 11,
    group: "productivity",
    name: "Notes vault",
    status: "IMPLEMENTED_AND_TESTED",
    module: "src/lib/anis/features/productivity.ts",
    note: "Tagged, searchable, exportable notes with versioned edits are tested.",
  },
  {
    id: 12,
    group: "productivity",
    name: "Habit tracker",
    status: "IMPLEMENTED_AND_TESTED",
    module: "src/lib/anis/features/productivity.ts",
    note: "Streaks and honest stats (no invented percentages) are tested.",
  },
  {
    id: 13,
    group: "productivity",
    name: "Expense logger & budget",
    status: "IMPLEMENTED_AND_TESTED",
    module: "src/lib/anis/features/productivity.ts",
    note: "Manual/voice entries, monthly summaries and category breakdown; no bank scraping.",
  },
  {
    id: 14,
    group: "productivity",
    name: "To-do / shopping lists",
    status: "IMPLEMENTED_AND_TESTED",
    module: "src/lib/anis/features/productivity.ts",
    note: "Shared lists with voice entry are tested.",
  },
  {
    id: 15,
    group: "productivity",
    name: "Water/health nudges",
    status: "IMPLEMENTED_AND_TESTED",
    module: "src/lib/anis/features/productivity.ts",
    note: "Configurable gentle nudges with quiet hours; no medical claims are made.",
  },
  {
    id: 16,
    group: "productivity",
    name: "Focus mode upgrade",
    status: "IMPLEMENTED_AND_TESTED",
    module: "src/lib/anis/features/productivity.ts",
    note: "Pomodoro cycles, focus plans and session stats are tested; enforcement is consent-based only.",
  },
  {
    id: 17,
    group: "productivity",
    name: "Study planner",
    status: "IMPLEMENTED_AND_TESTED",
    module: "src/lib/anis/features/productivity.ts",
    note: "Exam countdown, revision schedule and flashcard decks are tested.",
  },
  {
    id: 18,
    group: "productivity",
    name: "Document summarizer",
    status: "IMPLEMENTED_AND_TESTED",
    module: "src/lib/anis/features/productivity.ts",
    note: "Summaries carry citations to the exact source line; chunking and citation mapping are tested.",
  },

  // 19–32 PC power tools
  {
    id: 19,
    group: "pc",
    name: "File search & quick-open",
    status: "IMPLEMENTED_AND_TESTED",
    module: "src/lib/anis/features/pc-tools.ts",
    note: "Path-restricted indexed filename search with fuzzy matching is tested.",
  },
  {
    id: 20,
    group: "pc",
    name: "File organizer (approval-based)",
    status: "IMPLEMENTED_AND_TESTED",
    module: "src/lib/anis/features/pc-tools.ts",
    note: "Rules produce a preview of moves; applying requires an owner approval record and supports undo.",
  },
  {
    id: 21,
    group: "pc",
    name: "Screenshot Q&A",
    status: "BLOCKED",
    module: "src/lib/anis/features/pc-tools.ts",
    note: "Needs a Windows screen-capture path plus an OCR/vision provider. The bridge returns NOT_IMPLEMENTED for screenshot.capture.",
  },
  {
    id: 22,
    group: "pc",
    name: "Screen reader / OCR",
    status: "BLOCKED",
    module: "src/lib/anis/features/pc-tools.ts",
    note: "Needs an OCR engine (Pillow/tesseract or a vision provider) on the owner's PC.",
  },
  {
    id: 23,
    group: "pc",
    name: "Clipboard manager",
    status: "IMPLEMENTED_AND_TESTED",
    module: "src/lib/anis/features/pc-tools.ts",
    note: "History, pinning, search and clear-on-demand are tested; password-looking entries are never stored by default.",
  },
  {
    id: 24,
    group: "pc",
    name: "Clipboard sync PC↔phone",
    status: "IMPLEMENTED_BUT_NOT_VERIFIED",
    module: "src/lib/anis/features/pc-tools.ts",
    note: "Sync payload building and conflict rules are tested; live transfer needs the paired transport.",
  },
  {
    id: 25,
    group: "pc",
    name: "Download manager",
    status: "IMPLEMENTED_AND_TESTED",
    module: "src/lib/anis/features/pc-tools.ts",
    note: "Download tracking, SHA-256 verification and resume state are tested.",
  },
  {
    id: 26,
    group: "pc",
    name: "Wi-Fi diagnostics",
    status: "IMPLEMENTED_AND_TESTED",
    module: "src/lib/anis/features/pc-tools.ts",
    note: "SSID, signal, gateway ping and DNS tests map to plain-language findings.",
  },
  {
    id: 27,
    group: "pc",
    name: "Battery & health reports",
    status: "IMPLEMENTED_AND_TESTED",
    module: "src/lib/anis/features/pc-tools.ts",
    note: "Charge cycles/capacity are only reported when the OS exposes them; unknown values stay unknown.",
  },
  {
    id: 28,
    group: "pc",
    name: "Storage cleanup preview",
    status: "IMPLEMENTED_AND_TESTED",
    module: "src/lib/anis/features/pc-tools.ts",
    note: "A proposal lists large/old files; deletion requires an approval record and defaults to the recycle bin.",
  },
  {
    id: 29,
    group: "pc",
    name: "Startup manager",
    status: "IMPLEMENTED_AND_TESTED",
    module: "src/lib/anis/features/pc-tools.ts",
    note: "Listing and per-item disable with rollback are tested.",
  },
  {
    id: 30,
    group: "pc",
    name: "App usage report",
    status: "IMPLEMENTED_AND_TESTED",
    module: "src/lib/anis/features/pc-tools.ts",
    note: "Local-only summary of consented screen-time samples.",
  },
  {
    id: 31,
    group: "pc",
    name: "Quick app launcher",
    status: "IMPLEMENTED_AND_TESTED",
    module: "src/lib/anis/features/pc-tools.ts",
    note: "Voice/type to launch pinned apps, sites and settings pages through the bridge allowlist.",
  },
  {
    id: 32,
    group: "pc",
    name: "System snapshot & restore points",
    status: "BLOCKED",
    module: "src/lib/anis/features/pc-tools.ts",
    note: "Creating a Windows restore point needs an elevated process; ANIS never self-elevates.",
  },

  // 33–42 Developer tools
  {
    id: 33,
    group: "developer",
    name: "Code explainer",
    status: "IMPLEMENTED_AND_TESTED",
    module: "src/lib/anis/features/dev-tools.ts",
    note: "Language-aware structural summary with detected constructs is tested.",
  },
  {
    id: 34,
    group: "developer",
    name: "Git helper",
    status: "IMPLEMENTED_AND_TESTED",
    module: "src/lib/anis/features/dev-tools.ts",
    note: "Status/log parsing and commit-message drafts from real diffs are tested.",
  },
  {
    id: 35,
    group: "developer",
    name: "Regex tester",
    status: "IMPLEMENTED_AND_TESTED",
    module: "src/lib/anis/features/dev-tools.ts",
    note: "Live match ranges and pattern explanation are tested.",
  },
  {
    id: 36,
    group: "developer",
    name: "JSON formatter/validator",
    status: "IMPLEMENTED_AND_TESTED",
    module: "src/lib/anis/features/dev-tools.ts",
    note: "Formatting, validation and JSONPath-lite queries are tested.",
  },
  {
    id: 37,
    group: "developer",
    name: "Error-fix assistant",
    status: "IMPLEMENTED_AND_TESTED",
    module: "src/lib/anis/features/dev-tools.ts",
    note: "Error text is mapped to likely causes and proposed fix steps by deterministic rules.",
  },
  {
    id: 38,
    group: "developer",
    name: "Snippet vault",
    status: "IMPLEMENTED_AND_TESTED",
    module: "src/lib/anis/features/dev-tools.ts",
    note: "Tagged, searchable snippets are tested.",
  },
  {
    id: 39,
    group: "developer",
    name: "Local API tester",
    status: "IMPLEMENTED_AND_TESTED",
    module: "src/lib/anis/features/dev-tools.ts",
    note: "Request building and SSRF-restricted target validation are tested.",
  },
  {
    id: 40,
    group: "developer",
    name: "Cron/scheduler",
    status: "IMPLEMENTED_AND_TESTED",
    module: "src/lib/anis/features/dev-tools.ts",
    note: "Cron parsing and per-run approval policy are tested.",
  },
  {
    id: 41,
    group: "developer",
    name: "Webhooks inbox",
    status: "IMPLEMENTED_AND_TESTED",
    module: "src/lib/anis/features/dev-tools.ts",
    note: "HMAC signature verification and event storage are tested.",
  },
  {
    id: 42,
    group: "developer",
    name: "ANIS plugin system",
    status: "IMPLEMENTED_AND_TESTED",
    module: "src/lib/anis/features/dev-tools.ts",
    note: "Capability manifests are validated and sandboxed; unregistered capabilities are refused.",
  },

  // 43–47 Knowledge & memory
  {
    id: 43,
    group: "knowledge",
    name: "RAG over owner documents",
    status: "IMPLEMENTED_AND_TESTED",
    module: "src/lib/anis/features/knowledge.ts",
    note: "Chunking, retrieval and citation of the exact source span are tested.",
  },
  {
    id: 44,
    group: "knowledge",
    name: "Universal search",
    status: "IMPLEMENTED_AND_TESTED",
    module: "src/lib/anis/features/knowledge.ts",
    note: "One query spans tasks, notes, files, bookmarks and conversations.",
  },
  {
    id: 45,
    group: "knowledge",
    name: "Memory correction",
    status: "IMPLEMENTED_AND_TESTED",
    module: "src/lib/anis/features/knowledge.ts",
    note: "Memories can be viewed, edited and deleted with freshness timestamps.",
  },
  {
    id: 46,
    group: "knowledge",
    name: "Encrypted backups + restore dry-run",
    status: "IMPLEMENTED_AND_TESTED",
    module: "src/lib/anis/features/knowledge.ts",
    note: "Exports are encrypted and verified; key locations are recorded, never key values. Restore runs as a dry-run first.",
  },
  {
    id: 47,
    group: "knowledge",
    name: "Settings journal",
    status: "IMPLEMENTED_AND_TESTED",
    module: "src/lib/anis/features/knowledge.ts",
    note: "Every ANIS-made change records before/after values and an undo entry.",
  },

  // 48–56 Companion & connectivity
  {
    id: 48,
    group: "companion",
    name: "Advanced Direct Connect pairing",
    status: "IMPLEMENTED_AND_TESTED",
    module: "src/lib/anis/direct-connect.ts, local-bridge/direct_connect.py",
    note: "Cryptographic codes, mutual key derivation, heartbeats and revocation are tested on both sides.",
  },
  {
    id: 49,
    group: "companion",
    name: "Paired-device manager",
    status: "IMPLEMENTED_AND_TESTED",
    module: "src/lib/anis/pairing-registry.ts",
    note: "List, rename, scopes, last-seen and revoke-all are implemented and tested.",
  },
  {
    id: 50,
    group: "companion",
    name: "Remote approval inbox",
    status: "IMPLEMENTED_AND_TESTED",
    module: "src/lib/anis/approvals.ts, src/lib/anis/pairing-registry.ts",
    note: "Approvals are single-use, bound and expiring; forged/replayed requests fail closed.",
  },
  {
    id: 51,
    group: "companion",
    name: "Remote STOP",
    status: "IMPLEMENTED_AND_TESTED",
    module: "src/lib/anis/voice-call.ts, src/lib/anis/task-ledger.ts",
    note: "A remote stop cancels the task and blocks late writes.",
  },
  {
    id: 52,
    group: "companion",
    name: "Cross-device task continuity",
    status: "IMPLEMENTED_BUT_NOT_VERIFIED",
    module: "src/lib/anis/task-ledger.ts",
    note: "The ledger has one origin-device field and shared storage; live sync needs the Supabase tables deployed.",
  },
  {
    id: 53,
    group: "companion",
    name: "Push notifications",
    status: "BLOCKED",
    module: "—",
    note: "Needs an FCM (or Web Push) project configured by the owner; no secret contents are ever pushed.",
  },
  {
    id: 54,
    group: "companion",
    name: "QR login for websites",
    status: "PARTIALLY_IMPLEMENTED",
    module: "src/lib/anis/qr.ts",
    note: "QR generation and payload handoff exist; completing a site-specific login flow needs that site's official API.",
  },
  {
    id: 55,
    group: "companion",
    name: "Device health dashboard",
    status: "IMPLEMENTED_AND_TESTED",
    module: "src/lib/anis/features/pc-tools.ts",
    note: "PC and phone battery/network/storage summaries come from reported diagnostics only.",
  },
  {
    id: 56,
    group: "companion",
    name: "Offline readiness dashboard",
    status: "IMPLEMENTED_AND_TESTED",
    module: "src/lib/anis/features/knowledge.ts",
    note: "Each feature reports whether it works without internet.",
  },

  // 57–60 Interface & experience
  {
    id: 57,
    group: "interface",
    name: "Theme engine",
    status: "IMPLEMENTED_AND_TESTED",
    module: "src/lib/anis/features/ui.ts",
    note: "Royal Violet / Neon Cyan / Graphite presets, accent picker, high contrast and density are tested.",
  },
  {
    id: 58,
    group: "interface",
    name: "Command palette",
    status: "IMPLEMENTED_AND_TESTED",
    module: "src/lib/anis/features/ui.ts",
    note: "Ctrl+K action registry with fuzzy matching and grouped results is tested.",
  },
  {
    id: 59,
    group: "interface",
    name: "Workflow recorder",
    status: "IMPLEMENTED_AND_TESTED",
    module: "src/lib/anis/features/ui.ts",
    note: "Recording an approved sequence and replaying it with per-step approval and bounded loops is tested.",
  },
  {
    id: 60,
    group: "interface",
    name: "HUD quality auto-tuner",
    status: "IMPLEMENTED_AND_TESTED",
    module: "src/lib/anis/features/ui.ts",
    note: "Measured FPS drives the tier; the tuner never invents frame rates.",
  },
];

export function featureById(id: number): FeatureEntry | undefined {
  return FEATURE_REGISTRY.find((f) => f.id === id);
}

export function featuresByGroup(group: FeatureGroup): FeatureEntry[] {
  return FEATURE_REGISTRY.filter((f) => f.group === group);
}

export function featureSummary(): Record<FeatureStatus, number> {
  const out = {
    IMPLEMENTED_AND_TESTED: 0,
    IMPLEMENTED_BUT_NOT_VERIFIED: 0,
    PARTIALLY_IMPLEMENTED: 0,
    NOT_IMPLEMENTED: 0,
    BLOCKED: 0,
  } as Record<FeatureStatus, number>;
  for (const f of FEATURE_REGISTRY) out[f.status] += 1;
  return out;
}
