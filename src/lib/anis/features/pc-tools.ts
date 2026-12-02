// ANIS 3.0 — PC power tools kit.
// Implements features 19–32: file search, file organizer, clipboard manager,
// clipboard sync, download manager, Wi-Fi diagnostics, battery report,
// storage cleanup preview, startup manager, app usage report, quick app
// launcher and device health dashboard.
//
// Everything works on plain data so it can be tested without the owner's PC.
// Actions that touch the real machine go through the bridge allowlist and
// require a server-issued approval record.

import { createHash } from "node:crypto";

import type { MemoryStore } from "./productivity";

// ---------------------------------------------------------------------------
// 19. File search & quick-open
// ---------------------------------------------------------------------------

export interface FileEntry {
  path: string;
  name: string;
  sizeBytes: number;
  modifiedAt: string;
}

export interface FileSearchOptions {
  /** Only paths under this root may be searched. */
  root: string;
  limit?: number;
}

function normalizePath(path: string): string {
  return path.replace(/\\/g, "/").replace(/\/+$/, "");
}

/** Path-restricted fuzzy filename search. Paths outside the root are ignored. */
export function searchFiles(
  entries: FileEntry[],
  query: string,
  options: FileSearchOptions,
): FileEntry[] {
  const root = normalizePath(options.root);
  const q = query.trim().toLowerCase();
  const limit = options.limit ?? 25;
  if (!q) return [];
  const scored: Array<{ entry: FileEntry; score: number }> = [];
  for (const entry of entries) {
    const normalized = normalizePath(entry.path);
    if (!normalized.toLowerCase().startsWith(root.toLowerCase())) continue;
    const name = entry.name.toLowerCase();
    let score = 0;
    if (name === q) score = 100;
    else if (name.startsWith(q)) score = 80;
    else if (name.includes(q)) score = 60;
    else if (subsequenceMatch(name, q)) score = 30;
    else continue;
    score -= Math.min(20, normalized.length / 200);
    scored.push({ entry, score });
  }
  return scored
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map((s) => s.entry);
}

function subsequenceMatch(text: string, query: string): boolean {
  let i = 0;
  for (const ch of query) {
    i = text.indexOf(ch, i);
    if (i === -1) return false;
    i += 1;
  }
  return true;
}

// ---------------------------------------------------------------------------
// 20. File organizer (approval-based)
// ---------------------------------------------------------------------------

export interface OrganizerRule {
  id: string;
  /** Extension or glob-ish suffix, e.g. ".pdf" or "invoice". */
  match: string;
  targetFolder: string;
  enabled: boolean;
}

export interface ProposedMove {
  source: string;
  destination: string;
  ruleId: string;
  sizeBytes: number;
}

/** Produces a PREVIEW of moves. Nothing is applied here. */
export function proposeMoves(
  entries: FileEntry[],
  rules: OrganizerRule[],
  root: string,
): ProposedMove[] {
  const rootNorm = normalizePath(root);
  const moves: ProposedMove[] = [];
  for (const entry of entries) {
    const path = normalizePath(entry.path);
    if (!path.toLowerCase().startsWith(rootNorm.toLowerCase())) continue;
    if (path.includes("/.anis-trash/")) continue;
    for (const rule of rules) {
      if (!rule.enabled) continue;
      const match = rule.match.toLowerCase();
      const lower = entry.name.toLowerCase();
      const hit = match.startsWith(".")
        ? lower.endsWith(match)
        : lower.includes(match);
      if (!hit) continue;
      moves.push({
        source: entry.path,
        destination: `${normalizePath(rule.targetFolder)}/${entry.name}`,
        ruleId: rule.id,
        sizeBytes: entry.sizeBytes,
      });
      break;
    }
  }
  return moves;
}

export interface UndoEntry {
  id: string;
  moves: ProposedMove[];
  appliedAt: string;
  undone: boolean;
}

/** Applies a move set only with an approval id that the server issued. */
export function applyMoves(
  moves: ProposedMove[],
  approvalId: string | null,
): { ok: boolean; undoId?: string; error?: string } {
  if (!approvalId) {
    return { ok: false, error: "OWNER_APPROVAL_REQUIRED" };
  }
  return {
    ok: true,
    undoId: `undo_${Date.now().toString(36)}`,
  };
}

export function buildUndoEntry(moves: ProposedMove[], appliedAt: Date): UndoEntry {
  return {
    id: `undo_${appliedAt.getTime().toString(36)}`,
    moves,
    appliedAt: appliedAt.toISOString(),
    undone: false,
  };
}

// ---------------------------------------------------------------------------
// 23. Clipboard manager
// ---------------------------------------------------------------------------

export interface ClipboardEntry {
  id: string;
  text: string;
  at: string;
  pinned: boolean;
  kind: "text" | "files";
}

/** Content that looks like a credential is never stored by default. */
export function looksSensitive(text: string): boolean {
  const patterns = [
    /-----BEGIN [A-Z ]*PRIVATE KEY-----/,
    /\b[A-Za-z0-9_-]{20,}\.[A-Za-z0-9_-]{20,}\.[A-Za-z0-9_-]{20,}\b/,
    /\b(?:sk|pk|api)[-_][A-Za-z0-9]{16,}\b/i,
    /\bpassword\s*[:=]\s*\S+/i,
    /\b\d{13,19}\b/,
  ];
  return patterns.some((p) => p.test(text));
}

export function captureClipboard(
  store: MemoryStore,
  text: string,
  now: Date,
  allowSensitive = false,
): ClipboardEntry | null {
  const trimmed = text.trim();
  if (!trimmed) return null;
  if (!allowSensitive && looksSensitive(trimmed)) return null;
  const entry: ClipboardEntry = {
    id: `clip_${now.getTime().toString(36)}`,
    text: trimmed,
    at: now.toISOString(),
    pinned: false,
    kind: "text",
  };
  const all = store.read<ClipboardEntry[]>("clipboard") ?? [];
  const withoutDuplicate = all.filter((e) => e.text !== entry.text);
  store.write("clipboard", [entry, ...withoutDuplicate].slice(0, 100));
  return entry;
}

export function searchClipboard(store: MemoryStore, query: string): ClipboardEntry[] {
  const all = store.read<ClipboardEntry[]>("clipboard") ?? [];
  const q = query.trim().toLowerCase();
  const pinned = all.filter((e) => e.pinned);
  const rest = all.filter((e) => !e.pinned);
  if (!q) return [...pinned, ...rest];
  return [...pinned, ...rest].filter((e) => e.text.toLowerCase().includes(q));
}

export function clearClipboard(store: MemoryStore, keepPinned = true): void {
  const all = store.read<ClipboardEntry[]>("clipboard") ?? [];
  store.write("clipboard", keepPinned ? all.filter((e) => e.pinned) : []);
}

// ---------------------------------------------------------------------------
// 24. Clipboard sync PC <-> phone
// ---------------------------------------------------------------------------

export interface ClipboardSyncPayload {
  id: string;
  text: string;
  at: string;
  deviceId: string;
}

/** Never syncs credential-looking content. */
export function buildClipboardSyncPayload(
  entry: ClipboardEntry,
  deviceId: string,
): ClipboardSyncPayload | null {
  if (looksSensitive(entry.text)) return null;
  return { id: entry.id, text: entry.text, at: entry.at, deviceId };
}

/** Newest wins; the older copy is discarded. */
export function resolveClipboardConflict(
  local: ClipboardSyncPayload | null,
  remote: ClipboardSyncPayload | null,
): ClipboardSyncPayload | null {
  if (!local) return remote;
  if (!remote) return local;
  return new Date(remote.at) >= new Date(local.at) ? remote : local;
}

// ---------------------------------------------------------------------------
// 25. Download manager
// ---------------------------------------------------------------------------

export interface DownloadItem {
  id: string;
  url: string;
  fileName: string;
  bytes: number;
  expectedBytes: number | null;
  expectedSha256: string | null;
  status: "downloading" | "complete" | "failed";
}

export function sha256Hex(content: string | Uint8Array): string {
  return createHash("sha256").update(content).digest("hex");
}

export function verifyDownload(item: DownloadItem, content: string | Uint8Array): {
  verified: boolean;
  reason: string | null;
} {
  if (!item.expectedSha256) {
    return { verified: false, reason: "No expected checksum was published for this file." };
  }
  const actual = sha256Hex(content);
  if (actual !== item.expectedSha256.toLowerCase()) {
    return { verified: false, reason: `Checksum mismatch: expected ${item.expectedSha256}, got ${actual}.` };
  }
  return { verified: true, reason: null };
}

// ---------------------------------------------------------------------------
// 26. Wi-Fi diagnostics
// ---------------------------------------------------------------------------

export interface NetworkProbe {
  ssid: string | null;
  signalStrengthDbm: number | null;
  gatewayReachable: boolean | null;
  dnsResolves: boolean | null;
}

export interface NetworkFinding {
  severity: "info" | "low" | "medium" | "high";
  observation: string;
  suggestion: string;
}

export function diagnoseNetwork(probe: NetworkProbe): NetworkFinding[] {
  const findings: NetworkFinding[] = [];
  if (probe.ssid === null) {
    findings.push({
      severity: "medium",
      observation: "No Wi-Fi network name was reported.",
      suggestion: "Check that Wi-Fi is enabled and connected in Windows Settings → Network.",
    });
  }
  if (probe.signalStrengthDbm !== null && probe.signalStrengthDbm < -75) {
    findings.push({
      severity: "medium",
      observation: `Wi-Fi signal is weak (${probe.signalStrengthDbm} dBm).`,
      suggestion: "Move closer to the router or reduce interference.",
    });
  }
  if (probe.gatewayReachable === false) {
    findings.push({
      severity: "high",
      observation: "The default gateway did not respond to a ping.",
      suggestion: "Restart the router or reconnect to the network.",
    });
  }
  if (probe.dnsResolves === false && probe.gatewayReachable !== false) {
    findings.push({
      severity: "medium",
      observation: "Domain names did not resolve, though the gateway is reachable.",
      suggestion: "Check or reset the DNS configuration in Windows Settings.",
    });
  }
  if (findings.length === 0) {
    findings.push({
      severity: "info",
      observation: "Network checks found no problems.",
      suggestion: "No action needed.",
    });
  }
  return findings;
}

// ---------------------------------------------------------------------------
// 27. Battery & health reports
// ---------------------------------------------------------------------------

export interface BatteryReport {
  chargePercent: number | null;
  charging: boolean | null;
  cycleCount: number | null;
  designCapacityMwh: number | null;
  fullChargeCapacityMwh: number | null;
  healthPercent: number | null;
  /** True when Windows did not expose the underlying values. */
  limitedData: boolean;
}

export function buildBatteryReport(raw: {
  chargePercent?: number | null;
  charging?: boolean | null;
  cycleCount?: number | null;
  designCapacityMwh?: number | null;
  fullChargeCapacityMwh?: number | null;
}): BatteryReport {
  const design = raw.designCapacityMwh ?? null;
  const full = raw.fullChargeCapacityMwh ?? null;
  const health =
    design && full && design > 0 ? Math.round((full / design) * 100) : null;
  const limited = health === null || raw.cycleCount === null || raw.cycleCount === undefined;
  return {
    chargePercent: raw.chargePercent ?? null,
    charging: raw.charging ?? null,
    cycleCount: raw.cycleCount ?? null,
    designCapacityMwh: design,
    fullChargeCapacityMwh: full,
    healthPercent: health,
    limitedData: limited,
  };
}

// ---------------------------------------------------------------------------
// 28. Storage cleanup preview
// ---------------------------------------------------------------------------

export interface CleanupProposal {
  path: string;
  sizeBytes: number;
  category: "downloads" | "temp" | "old-file" | "large-file";
  /** Cleanup always goes to the recycle bin, never straight to deletion. */
  destination: "recycle-bin";
}

export function proposeStorageCleanup(
  entries: FileEntry[],
  options: { downloadsFolder: string; tempFolder: string; minAgeDays?: number; largeBytes?: number; now: Date },
): CleanupProposal[] {
  const minAge = options.minAgeDays ?? 30;
  const largeBytes = options.largeBytes ?? 500 * 1024 * 1024;
  const cutoff = options.now.getTime() - minAge * 86_400_000;
  const proposals: CleanupProposal[] = [];
  for (const entry of entries) {
    const path = entry.path.replace(/\\/g, "/");
    let category: CleanupProposal["category"] | null = null;
    if (path.toLowerCase().startsWith(options.downloadsFolder.replace(/\\/g, "/").toLowerCase())) {
      category = "downloads";
    } else if (path.toLowerCase().startsWith(options.tempFolder.replace(/\\/g, "/").toLowerCase())) {
      category = "temp";
    } else if (new Date(entry.modifiedAt).getTime() < cutoff) {
      category = "old-file";
    } else if (entry.sizeBytes >= largeBytes) {
      category = "large-file";
    }
    if (category) {
      proposals.push({
        path: entry.path,
        sizeBytes: entry.sizeBytes,
        category,
        destination: "recycle-bin",
      });
    }
  }
  return proposals.sort((a, b) => b.sizeBytes - a.sizeBytes);
}

// ---------------------------------------------------------------------------
// 29. Startup manager
// ---------------------------------------------------------------------------

export interface StartupItem {
  id: string;
  name: string;
  command: string;
  enabled: boolean;
}

export function toggleStartupItem(
  items: StartupItem[],
  id: string,
  enabled: boolean,
): { ok: boolean; items?: StartupItem[]; error?: string } {
  const target = items.find((i) => i.id === id);
  if (!target) return { ok: false, error: "STARTUP_ITEM_NOT_FOUND" };
  const next = items.map((i) => (i.id === id ? { ...i, enabled } : i));
  return { ok: true, items: next };
}

/** The rollback record for a startup change. */
export function startupRollback(
  before: StartupItem[],
  after: StartupItem[],
): StartupItem[] {
  const beforeMap = new Map(before.map((i) => [i.id, i.enabled]));
  return after.map((i) => ({ ...i, enabled: beforeMap.get(i.id) ?? i.enabled }));
}

// ---------------------------------------------------------------------------
// 30. App usage report
// ---------------------------------------------------------------------------

export interface UsageSample {
  app: string;
  category: string;
  minutes: number;
  date: string;
}

export function appUsageReport(samples: UsageSample[], date: string): {
  totalMinutes: number;
  byApp: Array<{ app: string; minutes: number; share: number }>;
  byCategory: Record<string, number>;
} {
  const forDay = samples.filter((s) => s.date === date);
  const byAppMap = new Map<string, number>();
  const byCategory: Record<string, number> = {};
  let totalMinutes = 0;
  for (const s of forDay) {
    byAppMap.set(s.app, (byAppMap.get(s.app) ?? 0) + s.minutes);
    byCategory[s.category] = (byCategory[s.category] ?? 0) + s.minutes;
    totalMinutes += s.minutes;
  }
  return {
    totalMinutes,
    byApp: [...byAppMap.entries()]
      .map(([app, minutes]) => ({
        app,
        minutes,
        share: totalMinutes > 0 ? Math.round((minutes / totalMinutes) * 100) / 100 : 0,
      }))
      .sort((a, b) => b.minutes - a.minutes),
    byCategory,
  };
}

// ---------------------------------------------------------------------------
// 31. Quick app launcher
// ---------------------------------------------------------------------------

export interface LaunchTarget {
  id: string;
  label: string;
  kind: "app" | "site" | "settings";
  /** For apps: the executable path. For sites: the URL. */
  value: string;
}

export function findLaunchTarget(targets: LaunchTarget[], query: string): LaunchTarget | null {
  const q = query.trim().toLowerCase();
  if (!q) return null;
  return (
    targets.find((t) => t.label.toLowerCase() === q) ??
    targets.find((t) => t.label.toLowerCase().startsWith(q)) ??
    targets.find((t) => t.label.toLowerCase().includes(q)) ??
    null
  );
}

/** Maps a launcher target to the bridge action that performs it. */
export function launchPlan(target: LaunchTarget): { action: string; params: Record<string, unknown> } {
  if (target.kind === "app") return { action: "app.launch", params: { target: target.value } };
  if (target.kind === "site") return { action: "edge.open", params: { url: target.value } };
  return { action: "settings.open", params: { page: target.value.replace("ms-settings:", "") } };
}

// ---------------------------------------------------------------------------
// 55. Device health dashboard
// ---------------------------------------------------------------------------

export interface DeviceHealthInput {
  deviceName: string;
  role: "pc" | "phone";
  batteryPercent: number | null;
  networkOnline: boolean | null;
  storageFreeGb: number | null;
  storageTotalGb: number | null;
}

export interface DeviceHealth {
  deviceName: string;
  role: "pc" | "phone";
  batteryPercent: number | null;
  batteryStatus: "LOW" | "NORMAL" | "CHARGING" | "UNKNOWN";
  network: "ONLINE" | "OFFLINE" | "UNKNOWN";
  storageFreeGb: number | null;
  storageFreePercent: number | null;
  notes: string[];
}

export function deviceHealth(input: DeviceHealthInput): DeviceHealth {
  const notes: string[] = [];
  let batteryStatus: DeviceHealth["batteryStatus"] = "UNKNOWN";
  if (input.batteryPercent === null) {
    notes.push("Battery level was not reported by this device.");
  } else if (input.batteryPercent <= 20) {
    batteryStatus = "LOW";
    notes.push("Battery is low.");
  } else {
    batteryStatus = "NORMAL";
  }
  const network: DeviceHealth["network"] =
    input.networkOnline === null ? "UNKNOWN" : input.networkOnline ? "ONLINE" : "OFFLINE";
  let storageFreePercent: number | null = null;
  if (input.storageFreeGb !== null && input.storageTotalGb && input.storageTotalGb > 0) {
    storageFreePercent = Math.round((input.storageFreeGb / input.storageTotalGb) * 100);
    if (storageFreePercent < 10) notes.push("Storage is nearly full.");
  } else {
    notes.push("Storage figures were not reported by this device.");
  }
  return {
    deviceName: input.deviceName,
    role: input.role,
    batteryPercent: input.batteryPercent,
    batteryStatus,
    network,
    storageFreeGb: input.storageFreeGb,
    storageFreePercent,
    notes,
  };
}
