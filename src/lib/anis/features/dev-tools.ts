// ANIS 3.0 — Developer tools kit.
// Implements features 33–42: code explainer, git helper, regex tester,
// JSON formatter/validator with JSONPath-lite, error-fix assistant, snippet
// vault, local API tester, cron scheduler, webhooks inbox and the ANIS
// plugin system.
//
// All of it is deterministic and local. The plugin system is a sandboxed
// capability manifest — it never executes arbitrary code.

import { createHmac, timingSafeEqual } from "node:crypto";

import type { MemoryStore } from "./productivity";

// ---------------------------------------------------------------------------
// 33. Code explainer
// ---------------------------------------------------------------------------

export interface CodeFacts {
  language: string;
  lines: number;
  functions: string[];
  classes: string[];
  imports: string[];
  controlFlow: string[];
  comments: number;
}

const LANGUAGE_HINTS: Array<{ language: string; test: RegExp }> = [
  { language: "typescript", test: /:\s*(string|number|boolean|void)\b|\binterface\s+\w+|:\s*\w+\s*=>/ },
  { language: "python", test: /^\s*def\s+\w+\s*\(|^\s*import\s+\w+$/m },
  { language: "rust", test: /\bfn\s+\w+\s*\(|let\s+mut\s+\w+/ },
  { language: "go", test: /\bfunc\s+\w+\s*\(/ },
  { language: "java", test: /\bpublic\s+(static\s+)?(void|class)\b/ },
  { language: "csharp", test: /\busing\s+System\b|\bnamespace\s+\w+/ },
  { language: "cpp", test: /#include\s*<|\bstd::/ },
  { language: "sql", test: /\bSELECT\b[\s\S]*\bFROM\b/i },
];

export function detectLanguage(source: string): string {
  for (const hint of LANGUAGE_HINTS) if (hint.test.test(source)) return hint.language;
  if (/^[{[]/.test(source.trim())) return "json";
  return "text";
}

export function analyzeCode(source: string): CodeFacts {
  const lines = source.split("\n");
  const facts: CodeFacts = {
    language: detectLanguage(source),
    lines: lines.length,
    functions: [],
    classes: [],
    imports: [],
    controlFlow: [],
    comments: 0,
  };
  const fnPatterns: Array<[RegExp, string]> = [
    [/\bfunction\s+([A-Za-z_$][\w$]*)/g, "function"],
    [/(?:const|let|var)\s+([A-Za-z_$][\w$]*)\s*=\s*(?:async\s*)?\(/g, "arrow function"],
    [/\bdef\s+([A-Za-z_][\w]*)/g, "def"],
    [/\bfn\s+([A-Za-z_][\w]*)/g, "fn"],
    [/\bfunc\s+([A-Za-z_][\w]*)/g, "func"],
    [/\b(?:public|private|protected)\s+[\w<>\[\]]+\s+([A-Za-z_][\w]*)\s*\(/g, "method"],
  ];
  for (const [pattern, kind] of fnPatterns) {
    for (const match of source.matchAll(pattern)) {
      if (match[1]) facts.functions.push(`${match[1]} (${kind})`);
    }
  }
  facts.functions = [...new Set(facts.functions)];
  for (const match of source.matchAll(/\b(?:class|interface|struct|type)\s+([A-Za-z_$][\w$]*)/g)) {
    if (match[1]) facts.classes.push(match[1]);
  }
  facts.classes = [...new Set(facts.classes)];
  for (const match of source.matchAll(
    /(?:^|\n)\s*(?:import\s+([^\n;]+)|from\s+([^\s]+)\s+import|use\s+([\w:]+)|#include\s*[<"]([^>"]+)[>"])/g,
  )) {
    const value = match[1] ?? match[2] ?? match[3] ?? match[4];
    if (value) facts.imports.push(value.trim());
  }
  facts.imports = [...new Set(facts.imports)];
  const control = [
    /\bif\b/,
    /\bfor\b/,
    /\bwhile\b/,
    /\bswitch\b/,
    /\btry\b/,
    /\bcatch\b/,
    /\bawait\b/,
    /\byield\b/,
  ];
  for (const [index, pattern] of control.entries()) {
    if (pattern.test(source)) {
      facts.controlFlow.push(
        ["if", "loop", "loop", "switch", "try/catch", "try/catch", "await", "generator"][index]!,
      );
    }
  }
  facts.comments = (source.match(/\/\/|#(?!\!)/g) ?? []).length;
  return facts;
}

export function explainCode(source: string): string {
  const facts = analyzeCode(source);
  const parts = [
    `This looks like ${facts.language} code across ${facts.lines} lines.`,
    facts.functions.length
      ? `It defines ${facts.functions.length} function(s): ${facts.functions.join(", ")}.`
      : "No function definitions were detected.",
    facts.classes.length
      ? `It declares ${facts.classes.length} type(s)/class(es): ${facts.classes.join(", ")}.`
      : "",
    facts.imports.length ? `It pulls in ${facts.imports.length} import(s): ${facts.imports.join(", ")}.` : "",
    facts.controlFlow.length ? `Control flow used: ${facts.controlFlow.join(", ")}.` : "",
    facts.comments ? `There are ${facts.comments} comment line(s).` : "",
  ];
  return parts.filter(Boolean).join(" ");
}

// ---------------------------------------------------------------------------
// 34. Git helper
// ---------------------------------------------------------------------------

export interface GitStatusLine {
  status: string;
  path: string;
}

export function parseGitStatus(text: string): GitStatusLine[] {
  return text
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => line.length > 3)
    .map((line) => ({
      status: line.slice(0, 2).trim(),
      path: line.slice(3).trim(),
    }));
}

export interface GitCommit {
  hash: string;
  author: string;
  date: string;
  subject: string;
}

export function parseGitLog(text: string): GitCommit[] {
  const commits: GitCommit[] = [];
  for (const line of text.split("\n")) {
    const m = line.match(
      /^([0-9a-f]{7,40})\s+\|\s+(.+?)\s+\|\s+(.+?)\s+\|\s+(.*)$/,
    );
    if (m) {
      commits.push({
        hash: m[1]!,
        author: m[2]!.trim(),
        date: m[3]!.trim(),
        subject: m[4]!.trim(),
      });
    }
  }
  return commits;
}

export function explainGitBranch(branch: string, upstream: string | null): string {
  if (!upstream) {
    return `Branch "${branch}" has no upstream. It will not push anywhere until you set one.`;
  }
  const [ahead, behind] = upstream.split("/").map((v) => Number(v) || 0);
  if (ahead && behind) {
    return `Branch "${branch}" has diverged from its upstream: ${ahead} commit(s) ahead and ${behind} behind.`;
  }
  if (ahead) return `Branch "${branch}" is ${ahead} commit(s) ahead of upstream.`;
  if (behind) return `Branch "${branch}" is ${behind} commit(s) behind upstream.`;
  return `Branch "${branch}" is in sync with upstream.`;
}

/** Drafts a commit message from a real diff — never invents changes. */
export function draftCommitMessage(diff: string, branch: string): string {
  const files = [
    ...new Set(
      diff
        .split("\n")
        .filter((l) => l.startsWith("+++ b/"))
        .map((l) => l.slice(6).trim()),
    ),
  ];
  if (files.length === 0) return "chore: update working tree";
  const added = (diff.match(/^\+[^+]/gm) ?? []).length;
  const removed = (diff.match(/^-[^-]/gm) ?? []).length;
  const scope = files.length === 1 ? files[0]!.split("/").pop() : `${files.length} files`;
  return `feat(${scope}): update ${files.join(", ")}\n\n+${added} / -${removed} lines on ${branch}.`;
}

// ---------------------------------------------------------------------------
// 35. Regex tester
// ---------------------------------------------------------------------------

export interface RegexMatch {
  index: number;
  length: number;
  groups: string[];
}

export function testRegex(pattern: string, input: string, flags = "g"): {
  matches: RegexMatch[];
  error: string | null;
} {
  try {
    const re = new RegExp(pattern, flags);
    const matches: RegexMatch[] = [];
    let match: RegExpExecArray | null;
    let guard = 0;
    while ((match = re.exec(input)) !== null) {
      matches.push({
        index: match.index,
        length: match[0].length,
        groups: match.slice(1).map((g) => g ?? ""),
      });
      if (match[0].length === 0) re.lastIndex += 1;
      if (++guard > 10_000) break;
    }
    return { matches, error: null };
  } catch (err) {
    return { matches: [], error: err instanceof Error ? err.message : "invalid pattern" };
  }
}

export function explainRegex(pattern: string): string {
  const parts: string[] = [];
  if (pattern.startsWith("^")) parts.push("anchored to the start of the string");
  if (pattern.endsWith("$")) parts.push("anchored to the end of the string");
  if (pattern.includes("\\d")) parts.push("\\d matches any digit");
  if (pattern.includes("\\w")) parts.push("\\w matches any word character");
  if (pattern.includes("\\s")) parts.push("\\s matches whitespace");
  if (pattern.includes(".*")) parts.push(".* matches any characters greedily");
  if (pattern.includes("+")) parts.push("+ means one or more of the previous item");
  if (pattern.includes("*")) parts.push("* means zero or more of the previous item");
  if (pattern.includes("?")) parts.push("? makes the previous item optional");
  if (pattern.includes("|")) parts.push("| separates alternatives");
  if (pattern.includes("(") && pattern.includes(")")) parts.push("( ) groups the pattern");
  if (pattern.includes("[") && pattern.includes("]")) parts.push("[ ] matches one character from the set");
  return parts.length ? parts.join("; ") + "." : "No notable constructs detected.";
}

// ---------------------------------------------------------------------------
// 36. JSON formatter / validator / JSONPath-lite
// ---------------------------------------------------------------------------

export function formatJson(text: string): { ok: boolean; result?: string; error?: string } {
  try {
    const parsed = JSON.parse(text);
    return { ok: true, result: JSON.stringify(parsed, null, 2) };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : "invalid JSON" };
  }
}

/** JSONPath-lite: `a.b[0].c` and `a.b[*].c`. */
export function queryJsonPath(value: unknown, path: string): unknown[] {
  const segments = path
    .replace(/\[(\*|\d+)\]/g, ".$1")
    .split(".")
    .filter(Boolean);
  let current: unknown[] = [value];
  for (const segment of segments) {
    const next: unknown[] = [];
    for (const item of current) {
      if (item === null || item === undefined) continue;
      if (segment === "*") {
        if (Array.isArray(item)) next.push(...item);
        else if (typeof item === "object") next.push(...Object.values(item as object));
        continue;
      }
      if (Array.isArray(item) && /^\d+$/.test(segment)) {
        const indexed = item[Number(segment)];
        if (indexed !== undefined) next.push(indexed);
        continue;
      }
      if (typeof item === "object") {
        const val = (item as Record<string, unknown>)[segment];
        if (val !== undefined) next.push(val);
      }
    }
    current = next;
  }
  return current;
}

// ---------------------------------------------------------------------------
// 37. Error-fix assistant
// ---------------------------------------------------------------------------

export interface FixSuggestion {
  cause: string;
  steps: string[];
  confidence: "high" | "medium" | "low";
}

const ERROR_RULES: Array<{ test: RegExp; suggestion: FixSuggestion }> = [
  {
    test: /Cannot find module ['"]([^'"]+)['"]/,
    suggestion: {
      cause: "A dependency is not installed or the import path is wrong.",
      steps: [
        "Check the import path spelling and casing.",
        "Install the missing package with the project's package manager.",
        "Re-run the type check.",
      ],
      confidence: "high",
    },
  },
  {
    test: /Type '([^']+)' is not assignable to type '([^']+)'/,
    suggestion: {
      cause: "A value has a different type than the declaration expects.",
      steps: [
        "Look at the exact expression named in the error.",
        "Narrow or convert the value instead of casting it blindly.",
        "Re-run the type check.",
      ],
      confidence: "high",
    },
  },
  {
    test: /ECONNREFUSED|connect ECONNREFUSED/,
    suggestion: {
      cause: "Nothing is listening on the target port.",
      steps: [
        "Confirm the service process is running.",
        "Check the host and port in the configuration.",
        "Retry the request.",
      ],
      confidence: "high",
    },
  },
  {
    test: /ETIMEDOUT|timeout/i,
    suggestion: {
      cause: "The request did not complete inside the timeout.",
      steps: [
        "Check whether the upstream service is responding.",
        "Increase the timeout only if the service is genuinely slow.",
        "Retry with backoff.",
      ],
      confidence: "medium",
    },
  },
  {
    test: /out of memory|OOM|allocat/i,
    suggestion: {
      cause: "The process ran out of memory.",
      steps: [
        "Close memory-heavy applications.",
        "Use a smaller model or reduce the working set.",
        "Re-run the operation.",
      ],
      confidence: "high",
    },
  },
  {
    test: /EACCES|permission denied/i,
    suggestion: {
      cause: "The process lacks permission for the requested path or operation.",
      steps: [
        "Confirm the target path exists.",
        "Run the operation from a location you own.",
        "Do not work around this by elevating privileges.",
      ],
      confidence: "medium",
    },
  },
  {
    test: /ENOENT|no such file or directory/i,
    suggestion: {
      cause: "The referenced file or directory does not exist.",
      steps: [
        "Verify the path.",
        "Create the missing directory or file if it is expected.",
        "Re-run the command.",
      ],
      confidence: "high",
    },
  },
  {
    test: /401|unauthorized|invalid api key/i,
    suggestion: {
      cause: "The API key is missing, wrong or expired.",
      steps: [
        "Verify the key in Settings → Providers & API Doctor.",
        "Confirm the key is for the provider being called.",
        "Re-run the provider health check.",
      ],
      confidence: "high",
    },
  },
  {
    test: /429|rate limit|quota/i,
    suggestion: {
      cause: "The provider rate limit or quota was reached.",
      steps: [
        "Wait for the limit window to reset.",
        "Do not switch to a paid provider without owner approval.",
        "Retry with backoff.",
      ],
      confidence: "high",
    },
  },
];

export function suggestFix(errorText: string): FixSuggestion {
  for (const rule of ERROR_RULES) {
    if (rule.test.test(errorText)) return rule.suggestion;
  }
  return {
    cause: "The error did not match any known pattern.",
    steps: [
      "Read the full error text and the line it points at.",
      "Reproduce it in isolation.",
      "Check the recent changes to the affected code.",
    ],
    confidence: "low",
  };
}

// ---------------------------------------------------------------------------
// 38. Snippet vault
// ---------------------------------------------------------------------------

export interface Snippet {
  id: string;
  title: string;
  language: string;
  code: string;
  tags: string[];
  createdAt: string;
}

export function saveSnippet(
  store: MemoryStore,
  input: { title: string; language: string; code: string; tags?: string[] },
): Snippet {
  const snippet: Snippet = {
    id: `snip_${Date.now().toString(36)}`,
    title: input.title.trim(),
    language: input.language.trim() || detectLanguage(input.code),
    code: input.code,
    tags: input.tags ?? [],
    createdAt: new Date().toISOString(),
  };
  const all = store.read<Snippet[]>("snippets") ?? [];
  store.write("snippets", [snippet, ...all]);
  return snippet;
}

export function searchSnippets(store: MemoryStore, query: string): Snippet[] {
  const all = store.read<Snippet[]>("snippets") ?? [];
  const q = query.trim().toLowerCase();
  if (!q) return all;
  return all.filter(
    (s) =>
      s.title.toLowerCase().includes(q) ||
      s.code.toLowerCase().includes(q) ||
      s.language.toLowerCase().includes(q) ||
      s.tags.some((t) => t.toLowerCase().includes(q)),
  );
}

// ---------------------------------------------------------------------------
// 39. Local API tester
// ---------------------------------------------------------------------------

export interface ApiRequestPlan {
  method: string;
  url: string;
  headers: Record<string, string>;
  body: string | null;
}

/** Blocks private and loopback targets — the tester is not an SSRF hole. */
export function validateApiTarget(url: string): { ok: boolean; reason: string | null } {
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return { ok: false, reason: "The URL is not valid." };
  }
  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    return { ok: false, reason: "Only http and https are allowed." };
  }
  const host = parsed.hostname.toLowerCase();
  if (host === "localhost" || host === "127.0.0.1" || host === "::1" || host.endsWith(".local")) {
    return { ok: false, reason: "Loopback and .local targets are blocked by policy." };
  }
  if (/^10\./.test(host) || /^192\.168\./.test(host) || /^172\.(1[6-9]|2\d|3[01])\./.test(host)) {
    return { ok: false, reason: "Private network targets are blocked by policy." };
  }
  if (/^169\.254\./.test(host) || host === "metadata.google.internal") {
    return { ok: false, reason: "Link-local metadata targets are blocked by policy." };
  }
  return { ok: true, reason: null };
}

export function buildApiRequest(input: {
  method: string;
  url: string;
  headers?: Record<string, string>;
  body?: unknown;
}): { ok: boolean; plan?: ApiRequestPlan; reason?: string } {
  const check = validateApiTarget(input.url);
  if (!check.ok) return { ok: false, reason: check.reason ?? "Target blocked." };
  const method = input.method.toUpperCase();
  const hasBody = method !== "GET" && method !== "HEAD";
  return {
    ok: true,
    plan: {
      method,
      url: input.url,
      headers: { "Content-Type": "application/json", ...(input.headers ?? {}) },
      body: hasBody ? JSON.stringify(input.body ?? {}, null, 2) : null,
    },
  };
}

// ---------------------------------------------------------------------------
// 40. Cron / scheduler
// ---------------------------------------------------------------------------

export interface CronSchedule {
  minute: number;
  hour: number;
  dayOfMonth: number;
  month: number;
  dayOfWeek: number;
}

/** Fields that were left as "*" match any value. */
export interface CronWildcardSchedule {
  minute: number | "*";
  hour: number | "*";
  dayOfMonth: number | "*";
  month: number | "*";
  dayOfWeek: number | "*";
}

const CRON_FIELD_LIMITS: Array<[number, number]> = [
  [0, 59], // minute
  [0, 23], // hour
  [1, 31], // day of month
  [1, 12], // month
  [0, 6], // day of week
];

function parseCronField(field: string, min: number, max: number): number | "*" | null {
  if (field === "*") return "*";
  if (!/^\d+$/.test(field)) return null;
  const value = Number(field);
  if (!Number.isInteger(value) || value < min || value > max) return null;
  return value;
}

/**
 * Parses a five-field cron expression. Wildcards are preserved as "*" so the
 * parser never claims a schedule that is narrower than the real one.
 */
export function parseCron(expr: string): CronWildcardSchedule | null {
  const parts = expr.trim().split(/\s+/);
  if (parts.length !== 5) return null;
  const parsed = parts.map((p, i) => {
    const limits = CRON_FIELD_LIMITS[i]!;
    return parseCronField(p, limits[0], limits[1]);
  });
  if (parsed.some((p) => p === null)) return null;
  const [minute, hour, dom, month, dow] = parsed as Array<number | "*">;
  return { minute, hour, dayOfMonth: dom, month, dayOfWeek: dow };
}

export function cronMatches(schedule: CronSchedule, date: Date): boolean {
  return (
    date.getMinutes() === schedule.minute &&
    date.getHours() === schedule.hour &&
    date.getDate() === schedule.dayOfMonth &&
    date.getMonth() + 1 === schedule.month &&
    date.getDay() === schedule.dayOfWeek
  );
}

export interface ScheduledJob {
  id: string;
  cron: string;
  task: string;
  /** "always" needs no per-run approval; anything else asks each run. */
  approvalPolicy: "always" | "per-run";
  enabled: boolean;
}

export function nextRun(cron: string, from: Date): Date | null {
  const schedule = parseCron(cron);
  if (!schedule) return null;
  const candidate = new Date(from);
  candidate.setSeconds(0, 0);
  for (let i = 0; i < 60 * 24 * 366; i++) {
    candidate.setMinutes(candidate.getMinutes() + 1);
    if (cronMatches(schedule, candidate)) return candidate;
  }
  return null;
}

// ---------------------------------------------------------------------------
// 41. Webhooks inbox
// ---------------------------------------------------------------------------

export interface WebhookEvent {
  id: string;
  name: string;
  receivedAt: string;
  verified: boolean;
  payload: unknown;
}

export function verifyWebhookSignature(
  secret: string,
  body: string,
  signature: string,
): boolean {
  const expected = createHmac("sha256", secret).update(body).digest("hex");
  const a = Buffer.from(expected);
  const b = Buffer.from(signature.replace(/^sha256=/, ""));
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

export function receiveWebhook(
  store: MemoryStore,
  input: { name: string; body: string; signature: string; secret: string },
): WebhookEvent {
  const verified = verifyWebhookSignature(input.secret, input.body, input.signature);
  let payload: unknown = null;
  try {
    payload = JSON.parse(input.body);
  } catch {
    payload = input.body;
  }
  const event: WebhookEvent = {
    id: `wh_${Date.now().toString(36)}`,
    name: input.name,
    receivedAt: new Date().toISOString(),
    verified,
    payload,
  };
  const all = store.read<WebhookEvent[]>("webhooks") ?? [];
  store.write("webhooks", [event, ...all].slice(0, 100));
  return event;
}

// ---------------------------------------------------------------------------
// 42. ANIS plugin system
// ---------------------------------------------------------------------------

export interface PluginManifest {
  id: string;
  name: string;
  version: string;
  /** Capabilities the plugin may request. Each must be on the allowlist. */
  capabilities: string[];
  entry: string;
}

export const PLUGIN_CAPABILITY_ALLOWLIST = [
  "task.create",
  "note.create",
  "reminder.create",
  "list.append",
  "search.run",
  "http.get",
] as const;

export type PluginValidation =
  | { ok: true; manifest: PluginManifest }
  | { ok: false; error: string };

export function validatePluginManifest(raw: unknown): PluginValidation {
  if (typeof raw !== "object" || raw === null) return { ok: false, error: "MANIFEST_NOT_OBJECT" };
  const m = raw as Partial<PluginManifest>;
  if (!m.id || !/^[a-z0-9._-]+$/.test(m.id)) return { ok: false, error: "INVALID_PLUGIN_ID" };
  if (!m.name) return { ok: false, error: "PLUGIN_NAME_REQUIRED" };
  if (!m.version || !/^\d+\.\d+\.\d+$/.test(m.version)) {
    return { ok: false, error: "PLUGIN_VERSION_MUST_BE_SEMVER" };
  }
  if (!m.entry || !/^[a-z0-9._/-]+$/i.test(m.entry)) {
    return { ok: false, error: "INVALID_PLUGIN_ENTRY" };
  }
  const capabilities = Array.isArray(m.capabilities) ? m.capabilities : [];
  for (const cap of capabilities) {
    if (!PLUGIN_CAPABILITY_ALLOWLIST.includes(cap as (typeof PLUGIN_CAPABILITY_ALLOWLIST)[number])) {
      return { ok: false, error: `CAPABILITY_NOT_ALLOWED: ${cap}` };
    }
  }
  return {
    ok: true,
    manifest: {
      id: m.id,
      name: m.name,
      version: m.version,
      entry: m.entry,
      capabilities,
    },
  };
}

/** Sandboxed call surface — a plugin can only use allowlisted capabilities. */
export function invokePlugin(
  manifest: PluginManifest,
  capability: string,
  payload: unknown,
  handlers: Partial<Record<string, (payload: unknown) => unknown>>,
): { ok: boolean; result?: unknown; error?: string } {
  if (!manifest.capabilities.includes(capability)) {
    return { ok: false, error: `CAPABILITY_NOT_GRANTED: ${capability}` };
  }
  if (!PLUGIN_CAPABILITY_ALLOWLIST.includes(capability as (typeof PLUGIN_CAPABILITY_ALLOWLIST)[number])) {
    return { ok: false, error: `CAPABILITY_NOT_ALLOWED: ${capability}` };
  }
  const handler = handlers[capability];
  if (!handler) return { ok: false, error: "NO_HANDLER_REGISTERED" };
  return { ok: true, result: handler(payload) };
}
