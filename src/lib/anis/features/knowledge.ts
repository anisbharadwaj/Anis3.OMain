// ANIS 3.0 — Knowledge & memory kit.
// Implements features 43–47: RAG over owner documents, universal search,
// memory correction, encrypted backups with a restore dry-run, the settings
// journal, and the offline readiness dashboard (feature 56).
//
// Backups never contain key values — only the location of where keys live.

import { createCipheriv, createDecipheriv, createHash, randomBytes, timingSafeEqual } from "node:crypto";

import type { MemoryStore } from "./productivity";

// ---------------------------------------------------------------------------
// 43. RAG over owner documents
// ---------------------------------------------------------------------------

export interface RagDocument {
  id: string;
  path: string;
  title: string;
  content: string;
}

export interface RagChunk {
  documentId: string;
  path: string;
  chunkIndex: number;
  text: string;
  startLine: number;
  endLine: number;
}

export interface RagAnswer {
  answer: string;
  citations: Array<{ path: string; chunkIndex: number; startLine: number; endLine: number; quote: string }>;
}

export function chunkForRetrieval(doc: RagDocument, maxChars = 700): RagChunk[] {
  const lines = doc.content.split("\n");
  const chunks: RagChunk[] = [];
  let buffer: string[] = [];
  let startLine = 1;
  let length = 0;
  const flush = (endLine: number) => {
    if (!buffer.length) return;
    chunks.push({
      documentId: doc.id,
      path: doc.path,
      chunkIndex: chunks.length,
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

function tokens(text: string): string[] {
  return (text.toLowerCase().match(/[a-z0-9]{3,}/g) ?? []).filter(
    (t) => !["the", "and", "for", "with", "that", "this", "from", "are", "was"].includes(t),
  );
}

/** BM25-ish scoring over the selected documents. */
export function retrieve(
  query: string,
  documents: RagDocument[],
  topK = 4,
): RagChunk[] {
  const chunks = documents.flatMap((d) => chunkForRetrieval(d));
  if (chunks.length === 0) return [];
  const qTokens = tokens(query);
  if (qTokens.length === 0) return [];
  const docFreq = new Map<string, number>();
  for (const chunk of chunks) {
    for (const token of new Set(tokens(chunk.text))) {
      docFreq.set(token, (docFreq.get(token) ?? 0) + 1);
    }
  }
  const avgLen = chunks.reduce((sum, c) => sum + tokens(c.text).length, 0) / chunks.length;
  const scored = chunks.map((chunk) => {
    const cTokens = tokens(chunk.text);
    let score = 0;
    for (const q of qTokens) {
      const tf = cTokens.filter((t) => t === q).length;
      if (tf === 0) continue;
      const df = docFreq.get(q) ?? 1;
      const idf = Math.log(1 + (chunks.length - df + 0.5) / (df + 0.5));
      score += (tf * (k1 + 1)) / (tf + k1 * (1 - b + (b * cTokens.length) / Math.max(1, avgLen))) * idf;
    }
    return { chunk, score };
  });
  return scored
    .filter((s) => s.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, topK)
    .map((s) => s.chunk);
}

/**
 * Answers a question from the retrieved chunks and cites the exact source
 * span for every claim. When nothing is retrieved, it says so.
 */
export function answerWithCitations(query: string, documents: RagDocument[], topK = 4): RagAnswer {
  const chunks = retrieve(query, documents, topK);
  if (chunks.length === 0) {
    return {
      answer: "I could not find anything about that in the selected documents.",
      citations: [],
    };
  }
  const sentences: Array<{ text: string; chunk: RagChunk }> = [];
  for (const chunk of chunks) {
    for (const sentence of chunk.text.split(/(?<=[.!?।])\s+/)) {
      const trimmed = sentence.trim();
      if (trimmed) sentences.push({ text: trimmed, chunk });
    }
  }
  const qTokens = new Set(tokens(query));
  const ranked = sentences
    .map((s, i) => {
      const overlap = tokens(s.text).filter((t) => qTokens.has(t)).length;
      return { s, i, score: overlap * 10 + 1 / (i + 1) };
    })
    .filter((x) => x.score > 1)
    .sort((a, b) => b.score - a.score)
    .slice(0, 4)
    .sort((a, b) => a.i - b.i);
  return {
    answer: ranked.map((x) => x.s.text).join(" "),
    citations: ranked.map((x) => ({
      path: x.s.chunk.path,
      chunkIndex: x.s.chunk.chunkIndex,
      startLine: x.s.chunk.startLine,
      endLine: x.s.chunk.endLine,
      quote: x.s.text,
    })),
  };
}

// ---------------------------------------------------------------------------
// 44. Universal search
// ---------------------------------------------------------------------------

export interface SearchSource {
  tasks?: Array<{ id: string; title: string; body: string }>;
  notes?: Array<{ id: string; title: string; body: string }>;
  files?: Array<{ id: string; title: string; body: string }>;
  bookmarks?: Array<{ id: string; title: string; body: string }>;
  conversations?: Array<{ id: string; title: string; body: string }>;
}

export interface SearchHit {
  source: "task" | "note" | "file" | "bookmark" | "conversation";
  id: string;
  title: string;
  snippet: string;
  score: number;
}

export function universalSearch(query: string, sources: SearchSource, limit = 20): SearchHit[] {
  const q = query.trim().toLowerCase();
  if (!q) return [];
  const qTokens = q.split(/\s+/).filter(Boolean);
  const hits: SearchHit[] = [];
  const push = (source: SearchHit["source"], items: SearchSource["tasks"]) => {
    for (const item of items ?? []) {
      const title = item.title.toLowerCase();
      const body = item.body.toLowerCase();
      let score = 0;
      if (title.includes(q)) score += 10;
      for (const token of qTokens) {
        if (title.includes(token)) score += 4;
        if (body.includes(token)) score += 1;
      }
      if (score === 0) continue;
      const idx = Math.max(0, body.indexOf(qTokens[0] ?? q));
      hits.push({
        source,
        id: item.id,
        title: item.title,
        snippet: item.body.slice(Math.max(0, idx - 30), idx + 90),
        score,
      });
    }
  };
  push("task", sources.tasks);
  push("note", sources.notes);
  push("file", sources.files);
  push("bookmark", sources.bookmarks);
  push("conversation", sources.conversations);
  return hits.sort((a, b) => b.score - a.score).slice(0, limit);
}

// ---------------------------------------------------------------------------
// 45. Memory correction
// ---------------------------------------------------------------------------

export interface MemoryItem {
  id: string;
  subject: string;
  value: string;
  learnedAt: string;
  updatedAt: string;
  /** How many times the owner corrected this memory. */
  corrections: number;
}

export function rememberFact(
  store: MemoryStore,
  input: { subject: string; value: string },
  now: Date,
): MemoryItem {
  const all = store.read<MemoryItem[]>("memories") ?? [];
  const existing = all.find((m) => m.subject.toLowerCase() === input.subject.toLowerCase());
  const iso = now.toISOString();
  if (existing) {
    existing.value = input.value;
    existing.updatedAt = iso;
    existing.corrections += 1;
    store.write("memories", all);
    return existing;
  }
  const item: MemoryItem = {
    id: `mem_${now.getTime().toString(36)}`,
    subject: input.subject,
    value: input.value,
    learnedAt: iso,
    updatedAt: iso,
    corrections: 0,
  };
  store.write("memories", [...all, item]);
  return item;
}

export function forgetFact(store: MemoryStore, id: string): void {
  const all = store.read<MemoryItem[]>("memories") ?? [];
  store.write("memories", all.filter((m) => m.id !== id));
}

export function listMemories(store: MemoryStore): MemoryItem[] {
  return (store.read<MemoryItem[]>("memories") ?? []).sort((a, b) =>
    b.updatedAt.localeCompare(a.updatedAt),
  );
}

// ---------------------------------------------------------------------------
// 46. Encrypted backups + restore dry-run
// ---------------------------------------------------------------------------

export interface BackupManifest {
  version: string;
  createdAt: string;
  /** Checksums of each section, never of key values. */
  sections: Record<string, { bytes: number; sha256: string }>;
  /** Where secrets live — locations only, never the values. */
  secretLocations: string[];
}

export interface BackupPayload {
  tasks: unknown[];
  notes: unknown[];
  memories: unknown[];
  settings: unknown;
}

export function buildBackupManifest(
  payload: BackupPayload,
  createdAt: Date,
  secretLocations: string[],
): BackupManifest {
  const sections: BackupManifest["sections"] = {};
  for (const [name, value] of Object.entries(payload)) {
    const json = JSON.stringify(value);
    sections[name] = { bytes: Buffer.byteLength(json, "utf-8"), sha256: createHash("sha256").update(json).digest("hex") };
  }
  return {
    version: "3.5.0",
    createdAt: createdAt.toISOString(),
    sections,
    secretLocations,
  };
}

export function encryptBackup(plaintext: string, passphrase: string): string {
  const salt = randomBytes(16);
  const iv = randomBytes(12);
  const key = createHash("sha256").update(`${salt.toString("hex")}:${passphrase}`).digest();
  const cipher = createCipheriv("aes-256-gcm", key, iv);
  const encrypted = Buffer.concat([cipher.update(plaintext, "utf-8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return JSON.stringify({
    algorithm: "aes-256-gcm",
    salt: salt.toString("hex"),
    iv: iv.toString("hex"),
    tag: tag.toString("hex"),
    data: encrypted.toString("base64"),
  });
}

export function decryptBackup(envelope: string, passphrase: string): string {
  const parsed = JSON.parse(envelope) as {
    salt: string;
    iv: string;
    tag: string;
    data: string;
  };
  const salt = Buffer.from(parsed.salt, "hex");
  const key = createHash("sha256").update(`${salt.toString("hex")}:${passphrase}`).digest();
  const decipher = createDecipheriv("aes-256-gcm", key, Buffer.from(parsed.iv, "hex"));
  decipher.setAuthTag(Buffer.from(parsed.tag, "hex"));
  return Buffer.concat([
    decipher.update(Buffer.from(parsed.data, "base64")),
    decipher.final(),
  ]).toString("utf-8");
}

export interface RestoreDryRun {
  ok: boolean;
  missingSections: string[];
  mismatchedSections: string[];
  restorableSections: string[];
}

/** Verifies the backup can be restored BEFORE anything is written back. */
export function restoreDryRun(
  envelope: string,
  passphrase: string,
  manifest: BackupManifest,
): RestoreDryRun {
  let plaintext: string;
  try {
    plaintext = decryptBackup(envelope, passphrase);
  } catch {
    return { ok: false, missingSections: [], mismatchedSections: [], restorableSections: [] };
  }
  const payload = JSON.parse(plaintext) as Record<string, unknown>;
  const missing: string[] = [];
  const mismatched: string[] = [];
  const restorable: string[] = [];
  for (const [name, meta] of Object.entries(manifest.sections)) {
    if (!(name in payload)) {
      missing.push(name);
      continue;
    }
    const json = JSON.stringify(payload[name]);
    const hash = createHash("sha256").update(json).digest("hex");
    if (hash !== meta.sha256) mismatched.push(name);
    else restorable.push(name);
  }
  return {
    ok: missing.length === 0 && mismatched.length === 0,
    missingSections: missing,
    mismatchedSections: mismatched,
    restorableSections: restorable,
  };
}

// ---------------------------------------------------------------------------
// 47. Settings journal
// ---------------------------------------------------------------------------

export interface JournalEntry {
  id: string;
  at: string;
  setting: string;
  before: unknown;
  after: unknown;
  /** Present when the change can be undone. */
  undo: { setting: string; value: unknown } | null;
  source: "owner" | "anis";
}

export function recordSettingChange(
  store: MemoryStore,
  input: { setting: string; before: unknown; after: unknown; source?: "owner" | "anis" },
  now: Date,
): JournalEntry {
  const entry: JournalEntry = {
    id: `jr_${now.getTime().toString(36)}`,
    at: now.toISOString(),
    setting: input.setting,
    before: input.before,
    after: input.after,
    undo: { setting: input.setting, value: input.before },
    source: input.source ?? "owner",
  };
  const all = store.read<JournalEntry[]>("journal") ?? [];
  store.write("journal", [entry, ...all].slice(0, 500));
  return entry;
}

export function listJournal(store: MemoryStore): JournalEntry[] {
  return store.read<JournalEntry[]>("journal") ?? [];
}

export function latestUndo(store: MemoryStore): JournalEntry | null {
  return listJournal(store).find((e) => e.undo !== null) ?? null;
}

// ---------------------------------------------------------------------------
// 56. Offline readiness dashboard
// ---------------------------------------------------------------------------

export interface OfflineCapability {
  feature: string;
  worksOffline: boolean;
  reason: string;
}

export function offlineReadiness(): OfflineCapability[] {
  return [
    { feature: "Local task ledger", worksOffline: true, reason: "Stored on this device." },
    { feature: "Notes, habits, expenses and lists", worksOffline: true, reason: "Local storage only." },
    { feature: "Ollama chat (when the local model is running)", worksOffline: true, reason: "Runs on this PC." },
    { feature: "PC read-only diagnostics", worksOffline: true, reason: "Served by the loopback bridge." },
    { feature: "Weather and news", worksOffline: false, reason: "Needs a live provider connection." },
    { feature: "Social publishing", worksOffline: false, reason: "Needs the platform's official API." },
    { feature: "Phone calling", worksOffline: false, reason: "Needs the PC to be online and connected." },
    { feature: "Document summarisation over large corpora", worksOffline: false, reason: "Uses the model provider chain." },
  ];
}

export function constantTimeEquals(a: string, b: string): boolean {
  const ba = Buffer.from(a);
  const bb = Buffer.from(b);
  if (ba.length !== bb.length) return false;
  return timingSafeEqual(ba, bb);
}
