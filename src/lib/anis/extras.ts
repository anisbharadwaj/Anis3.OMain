// ANIS 3.0 — Ecosystem extras: universal search, quiet hours, command
// shortcuts, unified privacy switchboard, session center, journey checklist.

import { taskLedger } from "./task-ledger";

// --------------------------------------------------------------------------- //
// Universal ANIS Search
// --------------------------------------------------------------------------- //

export interface SearchResult {
  kind: "task" | "note" | "bookmark" | "trip" | "message";
  id: string;
  title: string;
  detail: string;
}

export function universalSearch(query: string): SearchResult[] {
  const q = query.trim().toLowerCase();
  if (!q) return [];
  const out: SearchResult[] = [];
  for (const t of taskLedger.all()) {
    if (
      t.originalRequest.toLowerCase().includes(q) ||
      t.title.toLowerCase().includes(q) ||
      t.id.toLowerCase().includes(q)
    ) {
      out.push({
        kind: "task",
        id: t.id,
        title: t.title.slice(0, 80),
        detail: `Task · ${t.state}`,
      });
    }
  }
  return out.slice(0, 30);
}

// --------------------------------------------------------------------------- //
// Quiet hours
// --------------------------------------------------------------------------- //

export interface QuietHours {
  enabled: boolean;
  fromHour: number; // 0-23
  toHour: number;
}

let quietHours: QuietHours = { enabled: false, fromHour: 22, toHour: 7 };

export function setQuietHours(q: QuietHours): void {
  if (q.fromHour < 0 || q.fromHour > 23 || q.toHour < 0 || q.toHour > 23)
    throw new Error("INVALID_HOUR");
  quietHours = { ...q };
}

export function getQuietHours(): QuietHours {
  return { ...quietHours };
}

export function isQuietNow(now = new Date()): boolean {
  if (!quietHours.enabled) return false;
  const h = now.getHours();
  if (quietHours.fromHour <= quietHours.toHour)
    return h >= quietHours.fromHour && h < quietHours.toHour;
  return h >= quietHours.fromHour || h < quietHours.toHour;
}

// --------------------------------------------------------------------------- //
// Personal command shortcuts (safe aliases for frequent workflows)
// --------------------------------------------------------------------------- //

export interface CommandShortcut {
  alias: string;
  expandsTo: string;
  createdAt: number;
}

const shortcuts: CommandShortcut[] = [];

export function addShortcut(alias: string, expandsTo: string): CommandShortcut {
  const clean = alias.trim().toLowerCase();
  if (!clean || !expandsTo.trim()) throw new Error("INVALID_SHORTCUT");
  const s: CommandShortcut = { alias: clean, expandsTo: expandsTo.trim(), createdAt: Date.now() };
  const idx = shortcuts.findIndex((x) => x.alias === clean);
  if (idx >= 0) shortcuts[idx] = s;
  else shortcuts.push(s);
  return s;
}

export function removeShortcut(alias: string): void {
  const idx = shortcuts.findIndex((x) => x.alias === alias.trim().toLowerCase());
  if (idx >= 0) shortcuts.splice(idx, 1);
}

export function listShortcuts(): CommandShortcut[] {
  return [...shortcuts];
}

export function expandCommand(text: string): string {
  const trimmed = text.trim();
  const match = /^([\w-]+)\b/.exec(trimmed.toLowerCase());
  if (!match) return trimmed;
  const s = shortcuts.find((x) => x.alias === match[1]);
  return s ? s.expandsTo + trimmed.slice(match[1].length) : trimmed;
}

// --------------------------------------------------------------------------- //
// Unified privacy switchboard
// --------------------------------------------------------------------------- //

export type PrivacyChannel =
  "camera" | "microphone" | "location" | "browser" | "mobilePairing" | "notifications";

const privacyState: Record<PrivacyChannel, boolean> = {
  camera: false,
  microphone: true,
  location: false,
  browser: true,
  mobilePairing: false,
  notifications: true,
};

export function setPrivacy(channel: PrivacyChannel, enabled: boolean): void {
  privacyState[channel] = enabled;
}

export function getPrivacy(): Record<PrivacyChannel, boolean> {
  return { ...privacyState };
}

export function privacyAllows(channel: PrivacyChannel): boolean {
  return privacyState[channel];
}

// --------------------------------------------------------------------------- //
// Session center
// --------------------------------------------------------------------------- //

export interface DesktopSession {
  id: string;
  kind: "local" | "companion-device";
  label: string;
  startedAt: number;
  active: boolean;
}

const sessions: DesktopSession[] = [
  {
    id: "sess-local",
    kind: "local",
    label: "This desktop session",
    startedAt: Date.now(),
    active: true,
  },
];

export function listSessions(): DesktopSession[] {
  return sessions.map((s) => ({ ...s }));
}

export function endSession(id: string): void {
  const s = sessions.find((x) => x.id === id);
  if (s && s.kind !== "local") s.active = false;
}

// --------------------------------------------------------------------------- //
// Journey checklist
// --------------------------------------------------------------------------- //

export interface ChecklistItem {
  text: string;
  done: boolean;
}

export function createChecklist(items: string[]): ChecklistItem[] {
  return items.map((text) => ({ text, done: false }));
}

export const DEFAULT_TRAVEL_CHECKLIST = [
  "ID / passport",
  "Tickets or booking reference",
  "Phone charger + power bank",
  "Medicines",
  "Cash / cards",
  "Water bottle",
];
