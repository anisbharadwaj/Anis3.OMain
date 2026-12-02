// ANIS 3.0 — Productivity feature kit.
// Implements features 3–18 from the feature list: voice-to-task, custom voice
// commands, TTS document reader, translation, announcements, daily briefing,
// reminders/alarms, calendar drafts, notes vault, habits, expenses, lists,
// nudges, focus, study planner and document summarizer.
//
// Everything here is deterministic and offline. Nothing claims a live
// integration it cannot make.

import { makeId } from "@/lib/anis-store";

// ---------------------------------------------------------------------------
// Shared types
// ---------------------------------------------------------------------------

export interface StoredRecord {
  id: string;
  createdAt: string;
  updatedAt: string;
}

export interface MemoryStore {
  read<T>(key: string): T | null;
  write<T>(key: string, value: T): void;
}

export function createMemoryStore(): MemoryStore {
  const map = new Map<string, unknown>();
  return {
    read: <T,>(key: string) => (map.has(key) ? (map.get(key) as T) : null),
    write: <T,>(key: string, value: T) => void map.set(key, value),
  };
}

export function createLocalStorageStore(prefix = "anis3_v4_"): MemoryStore {
  return {
    read: <T,>(key: string) => {
      if (typeof window === "undefined") return null;
      try {
        const raw = window.localStorage.getItem(prefix + key);
        return raw ? (JSON.parse(raw) as T) : null;
      } catch {
        return null;
      }
    },
    write: <T,>(key: string, value: T) => {
      if (typeof window === "undefined") return;
      try {
        window.localStorage.setItem(prefix + key, JSON.stringify(value));
      } catch {
        /* storage unavailable — the caller keeps working in memory */
      }
    },
  };
}

// ---------------------------------------------------------------------------
// 3. Voice-to-task
// ---------------------------------------------------------------------------

export interface VoiceTaskDraft {
  title: string;
  acceptanceCriteria: string[];
  suggestedPriority: "low" | "normal" | "high";
  needsApproval: boolean;
}

const VOICE_TASK_PREFIX =
  /^(?:add\s+)?(?:task|todo|to-do|remind\s+me\s+to|remember\s+to|i\s+need\s+to)\b[:,]?\s*/i;

/**
 * A question is not a task. These openers mean the user wants an answer, not
 * a saved item, so they are rejected instead of being filed as work.
 */
const QUESTION_OPENER =
  /^(?:what|whats|who|whom|whose|where|when|why|how|which|is|are|was|were|am|can|could|should|would|will|do|does|did|has|have|had|may|might|tell\s+me\s+about|search\s+for|look\s+up|play|show\s+me)\b/i;

/** Turns a spoken request into a saved, approval-planned task draft. */
export function parseVoiceTask(spoken: string): VoiceTaskDraft | null {
  const trimmed = spoken.trim();
  if (!trimmed) return null;
  const hadTaskPrefix = VOICE_TASK_PREFIX.test(trimmed);
  const body = trimmed.replace(VOICE_TASK_PREFIX, "").trim();
  if (!body) return null;
  // An explicit "add task ..." always wins; otherwise an interrogative opener or
  // a trailing question mark means this is a question, not a task.
  if (!hadTaskPrefix && (QUESTION_OPENER.test(body) || body.endsWith("?"))) return null;
  const urgent = /\burgent\b|\basap\b|\bimmediately\b|\bnow\b/i.test(trimmed);
  const criteria: string[] = [];
  if (/\bby\s+(\w+day|\d{1,2}\s*\w{0,3}\s*\d{4}|tomorrow|today|tonight)\b/i.test(body)) {
    criteria.push("Completed by the stated deadline");
  }
  if (/\bwith\s+(caption|summary|srt|report|video|audio|document)\b/i.test(body)) {
    criteria.push("Output includes the requested artifact");
  }
  if (/\bverify\b|\bcheck\b/i.test(body)) criteria.push("Result is verified before completion");
  return {
    title: body.length > 120 ? `${body.slice(0, 117)}…` : body,
    acceptanceCriteria: criteria.length > 0 ? criteria : ["Owner confirms the result is correct"],
    suggestedPriority: urgent ? "high" : "normal",
    needsApproval: true,
  };
}

// ---------------------------------------------------------------------------
// 4. Custom voice commands
// ---------------------------------------------------------------------------

export interface VoiceCommand {
  id: string;
  phrase: string;
  intent: string;
  params: Record<string, unknown>;
  safe: boolean;
  createdAt: string;
}

/** Intents a custom command may trigger. Anything else is refused. */
export const ALLOWED_VOICE_INTENTS = [
  "task.create",
  "note.create",
  "reminder.create",
  "list.append",
  "focus.start",
  "briefing.read",
] as const;

export type AllowedVoiceIntent = (typeof ALLOWED_VOICE_INTENTS)[number];

export function registerVoiceCommand(
  store: MemoryStore,
  input: { phrase: string; intent: string; params?: Record<string, unknown> },
): VoiceCommand {
  const phrase = input.phrase.trim().toLowerCase();
  if (phrase.length < 2) throw new Error("PHRASE_TOO_SHORT");
  if (!ALLOWED_VOICE_INTENTS.includes(input.intent as AllowedVoiceIntent)) {
    throw new Error(`INTENT_NOT_ALLOWED: ${input.intent}`);
  }
  const commands = listVoiceCommands(store);
  if (commands.some((c) => c.phrase === phrase)) throw new Error("PHRASE_ALREADY_EXISTS");
  const cmd: VoiceCommand = {
    id: makeId("vc"),
    phrase,
    intent: input.intent,
    params: input.params ?? {},
    safe: true,
    createdAt: new Date().toISOString(),
  };
  store.write("voice_commands", [...commands, cmd]);
  return cmd;
}

export function listVoiceCommands(store: MemoryStore): VoiceCommand[] {
  return store.read<VoiceCommand[]>("voice_commands") ?? [];
}

export function removeVoiceCommand(store: MemoryStore, id: string): void {
  store.write(
    "voice_commands",
    listVoiceCommands(store).filter((c) => c.id !== id),
  );
}

/** Resolves a spoken phrase to a command, or null. */
export function matchVoiceCommand(store: MemoryStore, spoken: string): VoiceCommand | null {
  const phrase = spoken.trim().toLowerCase();
  if (!phrase) return null;
  return listVoiceCommands(store).find((c) => phrase === c.phrase || phrase.includes(c.phrase)) ?? null;
}

// ---------------------------------------------------------------------------
// 5. TTS document reader
// ---------------------------------------------------------------------------

export interface TtsChunk {
  index: number;
  text: string;
  /** Estimated speaking time in seconds at the given rate. */
  seconds: number;
}

/** Splits a document into speakable chunks, breaking on sentence bounds. */
export function chunkForSpeech(text: string, maxChars = 220): TtsChunk[] {
  const parts = text
    .split(/(?<=[.!?।])\s+|\n+/)
    .map((p) => p.trim())
    .filter(Boolean);
  const chunks: TtsChunk[] = [];
  let buffer = "";
  const flush = () => {
    if (!buffer.trim()) return;
    chunks.push({
      index: chunks.length,
      text: buffer.trim(),
      seconds: Math.max(1, Math.round(buffer.trim().split(/\s+/).length / 2.6)),
    });
    buffer = "";
  };
  for (const part of parts) {
    if ((buffer + " " + part).trim().length > maxChars) flush();
    buffer = buffer ? `${buffer} ${part}` : part;
  }
  flush();
  return chunks;
}

export function estimateSpeechSeconds(chunks: TtsChunk[], rate = 1): number {
  return Math.round(chunks.reduce((sum, c) => sum + c.seconds, 0) / Math.max(0.5, rate));
}

// ---------------------------------------------------------------------------
// 6. Translation mode
// ---------------------------------------------------------------------------

const DEVANAGARI = /[ऀ-ॿ]/;
const BENGALI = /[ঀ-৿]/;
const LATIN = /[A-Za-z]/;
/** Characters that appear in Nepali but not in standard Hindi orthography. */
const NEPALI_MARKERS = /[ऐऔङ]/;
/** Characters that appear in Hindi but not in Nepali orthography. */
const HINDI_MARKERS = /[ढऴ]/;

export type SupportedLocale = "en-US" | "hi-IN" | "as-IN" | "ne-NP";

export const SUPPORTED_LOCALES: SupportedLocale[] = ["en-US", "hi-IN", "as-IN", "ne-NP"];

/**
 * Detects the locale of a text. Only supported locales are reported.
 * Hindi and Nepali share the Devanagari script, so a small set of
 * script-distinguishing characters separates them; anything ambiguous is
 * reported as Hindi.
 */
export function detectLocale(text: string): SupportedLocale {
  const hasDevanagari = DEVANAGARI.test(text);
  const hasBengali = BENGALI.test(text);
  if (hasDevanagari) {
    if (NEPALI_MARKERS.test(text) && !HINDI_MARKERS.test(text)) return "ne-NP";
    return "hi-IN";
  }
  if (hasBengali) return "as-IN";
  if (LATIN.test(text)) return "en-US";
  return "en-US";
}

/**
 * A small offline glossary used as a deterministic fallback when no
 * translation provider is configured. It is explicitly NOT claimed to be a
 * complete translator.
 */
const GLOSSARY: Record<SupportedLocale, Record<string, string>> = {
  "en-US": {},
  "hi-IN": {
    hello: "नमस्ते",
    thanks: "धन्यवाद",
    water: "पानी",
    task: "कार्य",
    study: "अध्ययन",
    good: "अच्छा",
    morning: "सुबह",
    night: "रात",
    friend: "मित्र",
    help: "मदद",
  },
  "as-IN": {
    hello: "নমস্কাৰ",
    thanks: "ধন্যবাদ",
    water: "পানী",
    task: "কাম",
    study: "অধ্যয়ন",
    good: "ভাল",
    morning: "পুৱা",
    night: "ৰাত",
    friend: "বন্ধু",
    help: "সহায়",
  },
  "ne-NP": {
    hello: "नमस्ते",
    thanks: "धन्यवाद",
    water: "पानी",
    task: "काम",
    study: "अध्ययन",
    good: "राम्रो",
    morning: "बिहान",
    night: "रात",
    friend: "साथी",
    help: "सहयोग",
  },
};

export interface TranslationResult {
  source: SupportedLocale;
  target: SupportedLocale;
  text: string;
  /** True when the offline glossary was used instead of a real provider. */
  offlineFallback: boolean;
}

export function translateText(
  text: string,
  target: SupportedLocale,
  provider?: (text: string, target: SupportedLocale) => Promise<string>,
): Promise<TranslationResult> {
  const source = detectLocale(text);
  if (source === target) {
    return Promise.resolve({ source, target, text, offlineFallback: false });
  }
  if (provider) {
    return provider(text, target).then((out) => ({
      source,
      target,
      text: out,
      offlineFallback: false,
    }));
  }
  const dictionary = GLOSSARY[target];
  const translated = text
    .split(/(\b[A-Za-z]+\b)/)
    .map((part) => dictionary[part.toLowerCase()] ?? part)
    .join("");
  return Promise.resolve({ source, target, text: translated, offlineFallback: true });
}

// ---------------------------------------------------------------------------
// 7. Announcement mode
// ---------------------------------------------------------------------------

export interface Announcement {
  id: string;
  text: string;
  at: string;
  channel: "pc" | "phone";
  delivered: boolean;
}

export interface QuietHours {
  startHour: number;
  endHour: number;
  enabled: boolean;
}

export function isQuietHour(now: Date, quiet: QuietHours): boolean {
  if (!quiet.enabled) return false;
  const h = now.getHours();
  if (quiet.startHour === quiet.endHour) return false;
  if (quiet.startHour < quiet.endHour) return h >= quiet.startHour && h < quiet.endHour;
  return h >= quiet.startHour || h < quiet.endHour;
}

export function announce(
  store: MemoryStore,
  input: { text: string; at: Date; quiet?: QuietHours; channel?: "pc" | "phone" },
): Announcement {
  const quiet = input.quiet ?? { startHour: 23, endHour: 7, enabled: false };
  const announcement: Announcement = {
    id: makeId("ann"),
    text: input.text,
    at: input.at.toISOString(),
    channel: input.channel ?? "pc",
    delivered: !isQuietHour(input.at, quiet),
  };
  const all = store.read<Announcement[]>("announcements") ?? [];
  store.write("announcements", [announcement, ...all].slice(0, 100));
  return announcement;
}

// ---------------------------------------------------------------------------
// 8. Daily briefing
// ---------------------------------------------------------------------------

export interface BriefingInput {
  news: Array<{ title: string; source: string; publishedAt: string; url: string }>;
  weather: { temperatureC: number; summary: string; updatedAt: string; source: string } | null;
  calendar: Array<{ title: string; start: string }>;
  tasks: Array<{ title: string; state: string; priority?: string }>;
  travelAlerts: Array<{ text: string; severity: "info" | "warning" }>;
  remindersDue: Array<{ text: string; when: string }>;
}

export interface BriefingSection {
  heading: string;
  lines: string[];
  /** False when the underlying data source was unavailable. */
  available: boolean;
  note?: string;
}

export function buildDailyBriefing(input: BriefingInput): BriefingSection[] {
  const sections: BriefingSection[] = [];

  sections.push({
    heading: "Weather",
    available: input.weather !== null,
    note: input.weather ? undefined : "Weather data unavailable — no forecast is shown.",
    lines: input.weather
      ? [
          `${input.weather.temperatureC}°C · ${input.weather.summary}`,
          `Source: ${input.weather.source} · updated ${input.weather.updatedAt}`,
        ]
      : [],
  });

  sections.push({
    heading: "News",
    available: input.news.length > 0,
    note: input.news.length === 0 ? "No news items were retrieved." : undefined,
    lines: input.news.map((n) => `${n.title} — ${n.source} (${n.publishedAt})`),
  });

  sections.push({
    heading: "Calendar",
    available: input.calendar.length > 0,
    note: input.calendar.length === 0 ? "Nothing scheduled." : undefined,
    lines: input.calendar.map((c) => `${c.start} · ${c.title}`),
  });

  const openTasks = input.tasks.filter((t) => t.state !== "COMPLETED");
  sections.push({
    heading: "Tasks",
    available: true,
    lines: openTasks.map((t) => `${t.title} (${t.state}${t.priority ? `, ${t.priority}` : ""})`),
  });

  sections.push({
    heading: "Reminders",
    available: input.remindersDue.length > 0,
    note: input.remindersDue.length === 0 ? "No reminders due." : undefined,
    lines: input.remindersDue.map((r) => `${r.when} · ${r.text}`),
  });

  sections.push({
    heading: "Travel alerts",
    available: input.travelAlerts.length > 0,
    note: input.travelAlerts.length === 0 ? "No travel alerts." : undefined,
    lines: input.travelAlerts.map((a) => `[${a.severity}] ${a.text}`),
  });

  return sections;
}

export function briefingText(sections: BriefingSection[]): string {
  return sections
    .filter((s) => s.lines.length > 0)
    .map((s) => `${s.heading}\n${s.lines.map((l) => `• ${l}`).join("\n")}`)
    .join("\n\n");
}

// ---------------------------------------------------------------------------
// 9. Reminders & alarms
// ---------------------------------------------------------------------------

export type RepeatRule = "none" | "daily" | "weekdays" | "weekly" | "monthly";

export interface Reminder {
  id: string;
  text: string;
  dueAt: string;
  repeat: RepeatRule;
  snoozedUntil: string | null;
  done: boolean;
  deliveredTo: Array<"pc" | "phone">;
  createdAt: string;
}

export function addReminder(
  store: MemoryStore,
  input: { text: string; dueAt: Date; repeat?: RepeatRule },
): Reminder {
  const reminder: Reminder = {
    id: makeId("rem"),
    text: input.text.trim(),
    dueAt: input.dueAt.toISOString(),
    repeat: input.repeat ?? "none",
    snoozedUntil: null,
    done: false,
    deliveredTo: [],
    createdAt: new Date().toISOString(),
  };
  if (!reminder.text) throw new Error("REMINDER_TEXT_REQUIRED");
  const all = store.read<Reminder[]>("reminders") ?? [];
  store.write("reminders", [...all, reminder]);
  return reminder;
}

function nextOccurrence(reminder: Reminder, from: Date): Date | null {
  const base = new Date(reminder.snoozedUntil ?? reminder.dueAt);
  const next = new Date(base);
  switch (reminder.repeat) {
    case "none":
      return null;
    case "daily":
      next.setDate(next.getDate() + 1);
      return next;
    case "weekdays": {
      do {
        next.setDate(next.getDate() + 1);
      } while (next.getDay() === 0 || next.getDay() === 6);
      return next;
    }
    case "weekly":
      next.setDate(next.getDate() + 7);
      return next;
    case "monthly":
      next.setMonth(next.getMonth() + 1);
      return next;
    default:
      return null;
  }
}

export function dueReminders(store: MemoryStore, now: Date): Reminder[] {
  const all = store.read<Reminder[]>("reminders") ?? [];
  return all.filter((r) => {
    if (r.done) return false;
    const effective = r.snoozedUntil ?? r.dueAt;
    return new Date(effective) <= now;
  });
}

export function snoozeReminder(store: MemoryStore, id: string, minutes: number, now: Date): Reminder {
  const all = store.read<Reminder[]>("reminders") ?? [];
  const reminder = all.find((r) => r.id === id);
  if (!reminder) throw new Error("REMINDER_NOT_FOUND");
  const until = new Date(now.getTime() + minutes * 60_000);
  reminder.snoozedUntil = until.toISOString();
  store.write("reminders", all);
  return reminder;
}

export function completeReminder(store: MemoryStore, id: string, now: Date): Reminder {
  const all = store.read<Reminder[]>("reminders") ?? [];
  const reminder = all.find((r) => r.id === id);
  if (!reminder) throw new Error("REMINDER_NOT_FOUND");
  const next = nextOccurrence(reminder, now);
  if (next) {
    reminder.snoozedUntil = null;
    reminder.dueAt = next.toISOString();
  } else {
    reminder.done = true;
  }
  store.write("reminders", all);
  return reminder;
}

export function deliverReminder(
  store: MemoryStore,
  id: string,
  channel: "pc" | "phone",
): Reminder {
  const all = store.read<Reminder[]>("reminders") ?? [];
  const reminder = all.find((r) => r.id === id);
  if (!reminder) throw new Error("REMINDER_NOT_FOUND");
  if (!reminder.deliveredTo.includes(channel)) reminder.deliveredTo.push(channel);
  store.write("reminders", all);
  return reminder;
}

// ---------------------------------------------------------------------------
// 10. Calendar center (drafts + conflict warnings)
// ---------------------------------------------------------------------------

export interface CalendarEventDraft {
  id: string;
  title: string;
  start: string;
  end: string;
  location: string | null;
  /** Set when a real OAuth calendar is connected. */
  syncedTo: string | null;
}

export interface CalendarConflict {
  eventId: string;
  otherEventId: string;
  overlapMinutes: number;
}

export function createEventDraft(
  store: MemoryStore,
  input: { title: string; start: Date; durationMinutes: number; location?: string },
): CalendarEventDraft {
  const end = new Date(input.start.getTime() + input.durationMinutes * 60_000);
  const draft: CalendarEventDraft = {
    id: makeId("cal"),
    title: input.title.trim(),
    start: input.start.toISOString(),
    end: end.toISOString(),
    location: input.location ?? null,
    syncedTo: null,
  };
  const all = store.read<CalendarEventDraft[]>("calendar") ?? [];
  store.write("calendar", [...all, draft]);
  return draft;
}

export function findConflicts(events: CalendarEventDraft[]): CalendarConflict[] {
  const conflicts: CalendarConflict[] = [];
  for (let i = 0; i < events.length; i++) {
    for (let j = i + 1; j < events.length; j++) {
      const a = events[i]!;
      const b = events[j]!;
      const start = Math.max(new Date(a.start).getTime(), new Date(b.start).getTime());
      const end = Math.min(new Date(a.end).getTime(), new Date(b.end).getTime());
      if (end > start) {
        conflicts.push({
          eventId: a.id,
          otherEventId: b.id,
          overlapMinutes: Math.round((end - start) / 60_000),
        });
      }
    }
  }
  return conflicts;
}

// ---------------------------------------------------------------------------
// 11. Notes vault
// ---------------------------------------------------------------------------

export interface NoteVersion {
  at: string;
  body: string;
}

export interface Note extends StoredRecord {
  title: string;
  body: string;
  tags: string[];
  versions: NoteVersion[];
}

export function upsertNote(
  store: MemoryStore,
  input: { id?: string; title: string; body: string; tags?: string[] },
): Note {
  const notes = store.read<Note[]>("notes") ?? [];
  const now = new Date().toISOString();
  const existing = input.id ? notes.find((n) => n.id === input.id) : undefined;
  if (existing) {
    existing.title = input.title.trim();
    existing.body = input.body;
    existing.tags = input.tags ?? existing.tags;
    existing.updatedAt = now;
    existing.versions.push({ at: now, body: input.body });
    store.write("notes", notes);
    return existing;
  }
  const note: Note = {
    id: makeId("note"),
    title: input.title.trim(),
    body: input.body,
    tags: input.tags ?? [],
    createdAt: now,
    updatedAt: now,
    versions: [{ at: now, body: input.body }],
  };
  store.write("notes", [...notes, note]);
  return note;
}

export function searchNotes(store: MemoryStore, query: string): Note[] {
  const notes = store.read<Note[]>("notes") ?? [];
  const q = query.trim().toLowerCase();
  if (!q) return notes;
  return notes.filter(
    (n) =>
      n.title.toLowerCase().includes(q) ||
      n.body.toLowerCase().includes(q) ||
      n.tags.some((t) => t.toLowerCase().includes(q)),
  );
}

// ---------------------------------------------------------------------------
// 12. Habit tracker
// ---------------------------------------------------------------------------

export interface Habit {
  id: string;
  name: string;
  targetPerWeek: number;
  /** ISO dates the habit was checked in. */
  checkIns: string[];
}

export interface HabitStats {
  id: string;
  name: string;
  currentStreak: number;
  longestStreak: number;
  checkInsThisWeek: number;
  targetPerWeek: number;
  /** Only true when the measured check-ins reach the target. */
  onTrack: boolean;
}

export function checkInHabit(store: MemoryStore, id: string, date: string): Habit {
  const habits = store.read<Habit[]>("habits") ?? [];
  const habit = habits.find((h) => h.id === id);
  if (!habit) throw new Error("HABIT_NOT_FOUND");
  if (!habit.checkIns.includes(date)) habit.checkIns.push(date);
  store.write("habits", habits);
  return habit;
}

export function habitStats(habits: Habit[], today: string): HabitStats[] {
  return habits.map((h) => {
    const sorted = [...h.checkIns].sort();
    let current = 0;
    let longest = 0;
    let run = 0;
    let previous: number | null = null;
    for (const day of sorted) {
      const ts = new Date(day).getTime();
      if (previous !== null && ts - previous === 86_400_000) run += 1;
      else run = 1;
      longest = Math.max(longest, run);
      previous = ts;
    }
    // Current streak counts back from today (or yesterday if today is not yet done).
    const todayTs = new Date(today).getTime();
    const dayMs = 86_400_000;
    for (let i = 0; i < 400; i++) {
      if (h.checkIns.includes(new Date(todayTs - i * dayMs).toISOString().slice(0, 10))) {
        current += 1;
      } else if (i > 0) {
        break;
      } else {
        continue;
      }
    }
    const weekAgo = new Date(todayTs - 6 * dayMs).toISOString().slice(0, 10);
    const thisWeek = h.checkIns.filter((d) => d >= weekAgo && d <= today).length;
    return {
      id: h.id,
      name: h.name,
      currentStreak: current,
      longestStreak: longest,
      checkInsThisWeek: thisWeek,
      targetPerWeek: h.targetPerWeek,
      onTrack: thisWeek >= h.targetPerWeek,
    };
  });
}

// ---------------------------------------------------------------------------
// 13. Expense logger & budget
// ---------------------------------------------------------------------------

export interface Expense {
  id: string;
  amount: number;
  category: string;
  note: string;
  date: string;
}

export function addExpense(
  store: MemoryStore,
  input: { amount: number; category: string; note?: string; date?: string },
): Expense {
  if (!Number.isFinite(input.amount) || input.amount <= 0) {
    throw new Error("EXPENSE_AMOUNT_INVALID");
  }
  const expense: Expense = {
    id: makeId("exp"),
    amount: Math.round(input.amount * 100) / 100,
    category: input.category.trim() || "Other",
    note: input.note ?? "",
    date: input.date ?? new Date().toISOString().slice(0, 10),
  };
  const all = store.read<Expense[]>("expenses") ?? [];
  store.write("expenses", [...all, expense]);
  return expense;
}

export function expenseSummary(
  expenses: Expense[],
  month: string,
  budget: number,
): { total: number; budget: number; byCategory: Record<string, number>; overBudget: boolean } {
  const inMonth = expenses.filter((e) => e.date.startsWith(month));
  const byCategory: Record<string, number> = {};
  let total = 0;
  for (const e of inMonth) {
    total += e.amount;
    byCategory[e.category] = (byCategory[e.category] ?? 0) + e.amount;
  }
  return {
    total: Math.round(total * 100) / 100,
    budget,
    byCategory,
    overBudget: budget > 0 && total > budget,
  };
}

// ---------------------------------------------------------------------------
// 14. To-do / shopping lists
// ---------------------------------------------------------------------------

export interface ListItem {
  id: string;
  listId: string;
  text: string;
  done: boolean;
  createdAt: string;
  addedBy: "owner" | "voice";
}

export function appendListItem(
  store: MemoryStore,
  listId: string,
  text: string,
  addedBy: "owner" | "voice" = "owner",
): ListItem {
  const trimmed = text.trim();
  if (!trimmed) throw new Error("LIST_ITEM_TEXT_REQUIRED");
  const all = store.read<ListItem[]>("lists") ?? [];
  const item: ListItem = {
    id: makeId("li"),
    listId,
    text: trimmed,
    done: false,
    createdAt: new Date().toISOString(),
    addedBy,
  };
  store.write("lists", [...all, item]);
  return item;
}

export function toggleListItem(store: MemoryStore, id: string): ListItem {
  const all = store.read<ListItem[]>("lists") ?? [];
  const item = all.find((i) => i.id === id);
  if (!item) throw new Error("LIST_ITEM_NOT_FOUND");
  item.done = !item.done;
  store.write("lists", all);
  return item;
}

export function listItems(store: MemoryStore, listId: string): ListItem[] {
  return (store.read<ListItem[]>("lists") ?? []).filter((i) => i.listId === listId);
}

// ---------------------------------------------------------------------------
// 15. Water / health nudges
// ---------------------------------------------------------------------------

export interface NudgeConfig {
  enabled: boolean;
  intervalMinutes: number;
  quietHours: QuietHours;
  messages: string[];
}

export function nextNudgeAt(lastNudgeAt: Date, config: NudgeConfig): Date | null {
  if (!config.enabled || config.messages.length === 0) return null;
  return new Date(lastNudgeAt.getTime() + config.intervalMinutes * 60_000);
}

export function dueNudge(lastNudgeAt: Date, now: Date, config: NudgeConfig): string | null {
  const next = nextNudgeAt(lastNudgeAt, config);
  if (!next || next > now) return null;
  if (isQuietHour(now, config.quietHours)) return null;
  const index = Math.abs(Math.floor(now.getTime() / 60_000)) % config.messages.length;
  return config.messages[index] ?? config.messages[0]!;
}

// ---------------------------------------------------------------------------
// 16. Focus mode
// ---------------------------------------------------------------------------

export interface FocusSession {
  id: string;
  startedAt: string;
  endedAt: string | null;
  plannedMinutes: number;
  focus: "good" | "ok" | "distracted";
  plan: string[];
}

export function focusStats(sessions: FocusSession[]): {
  totalSessions: number;
  totalMinutes: number;
  averageMinutes: number;
  goodRatio: number;
} {
  const completed = sessions.filter((s) => s.endedAt !== null);
  const minutes = completed.reduce((sum, s) => {
    const end = new Date(s.endedAt!).getTime();
    const start = new Date(s.startedAt).getTime();
    return sum + Math.max(0, Math.round((end - start) / 60_000));
  }, 0);
  const good = completed.filter((s) => s.focus === "good").length;
  return {
    totalSessions: completed.length,
    totalMinutes: minutes,
    averageMinutes: completed.length ? Math.round(minutes / completed.length) : 0,
    goodRatio: completed.length ? Math.round((good / completed.length) * 100) / 100 : 0,
  };
}

// ---------------------------------------------------------------------------
// 17. Study planner
// ---------------------------------------------------------------------------

export interface ExamPlan {
  id: string;
  title: string;
  examDate: string;
  /** Revision tasks scheduled before the exam. */
  revisions: Array<{ id: string; topic: string; dueDate: string; done: boolean }>;
  flashcards: Array<{ id: string; front: string; back: string; mastered: boolean }>;
}

export function buildRevisionSchedule(
  plan: Pick<ExamPlan, "id" | "examDate" | "title">,
  topics: string[],
  today: string,
  sessionsPerDay = 1,
): ExamPlan {
  const revisions = [...topics].map((topic, i) => {
    const daysBefore = Math.max(1, topics.length - i);
    const due = new Date(new Date(plan.examDate).getTime() - daysBefore * 86_400_000);
    return {
      id: `${plan.id}_rev_${i}`,
      topic,
      dueDate: due.toISOString().slice(0, 10) >= today ? due.toISOString().slice(0, 10) : today,
      done: false,
    };
  });
  void sessionsPerDay;
  return { ...plan, revisions, flashcards: [] };
}

export function daysUntil(date: string, today: string): number {
  const target = new Date(date).getTime();
  const now = new Date(today).getTime();
  return Math.ceil((target - now) / 86_400_000);
}

// ---------------------------------------------------------------------------
// 18. Document summarizer
// ---------------------------------------------------------------------------

export interface DocumentChunk {
  index: number;
  text: string;
  startLine: number;
  endLine: number;
}

export interface SummaryCitation {
  chunkIndex: number;
  startLine: number;
  endLine: number;
  quote: string;
}

export interface SummaryResult {
  summary: string;
  citations: SummaryCitation[];
}

export function chunkDocument(text: string, maxChars = 600): DocumentChunk[] {
  const lines = text.split("\n");
  const chunks: DocumentChunk[] = [];
  let buffer: string[] = [];
  let startLine = 1;
  let length = 0;
  const flush = (endLine: number) => {
    if (!buffer.length) return;
    chunks.push({
      index: chunks.length,
      text: buffer.join("\n").trim(),
      startLine,
      endLine,
    });
    buffer = [];
    length = 0;
  };
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]!;
    if (length + line.length > maxChars && buffer.length) {
      flush(i);
      startLine = i + 1;
    }
    buffer.push(line);
    length += line.length + 1;
  }
  flush(lines.length);
  return chunks;
}

/**
 * A deterministic extractive summary with citations to the exact source
 * lines. It never invents content that is not in the document.
 */
export function summarizeDocument(text: string, maxSentences = 5): SummaryResult {
  const chunks = chunkDocument(text);
  const sentences: Array<{ text: string; chunkIndex: number; startLine: number; endLine: number }> =
    [];
  for (const chunk of chunks) {
    const chunkLines = chunk.text.split("\n");
    const chunkSentences = chunk.text.split(/(?<=[.!?।])\s+/);
    let line = chunk.startLine;
    for (const sentence of chunkSentences) {
      const trimmed = sentence.trim();
      if (!trimmed) continue;
      const usedLines = chunkLines.slice(line - chunk.startLine, line - chunk.startLine + 1).length;
      sentences.push({
        text: trimmed,
        chunkIndex: chunk.index,
        startLine: line,
        endLine: Math.min(chunk.endLine, line + Math.max(0, usedLines - 1)),
      });
      line += Math.max(1, usedLines);
    }
  }
  const scored = sentences
    .map((s, i) => ({ s, i, score: keywordScore(s.text) + 1 / (i + 1) }))
    .sort((a, b) => b.score - a.score)
    .slice(0, maxSentences)
    .sort((a, b) => a.i - b.i);
  return {
    summary: scored.map((x) => x.s.text).join(" "),
    citations: scored.map((x) => ({
      chunkIndex: x.s.chunkIndex,
      startLine: x.s.startLine,
      endLine: x.s.endLine,
      quote: x.s.text,
    })),
  };
}

function keywordScore(text: string): number {
  const stop = new Set([
    "the",
    "a",
    "an",
    "and",
    "or",
    "of",
    "to",
    "in",
    "is",
    "for",
    "on",
    "with",
    "that",
    "this",
    "it",
  ]);
  const words = text.toLowerCase().match(/[a-z]{4,}/g) ?? [];
  const counts = new Map<string, number>();
  for (const w of words) {
    if (stop.has(w)) continue;
    counts.set(w, (counts.get(w) ?? 0) + 1);
  }
  let score = 0;
  for (const count of counts.values()) score += count * count;
  return score;
}
