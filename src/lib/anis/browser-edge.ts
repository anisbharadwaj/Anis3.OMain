// ANIS 3.0 — Microsoft Edge Control Center (web side).
// Commands are sent to the local bridge, which launches/controls Edge through
// a user-session Playwright/CDP connection. The web app never opens debugging
// ports itself and never injects scripts into sensitive pages.

export interface BrowserActivityEntry {
  ts: number;
  action: string;
  target: string;
  result: "ok" | "blocked" | "error";
  detail?: string;
}

export interface EdgeCommand {
  action:
    | "edge.open" // open Edge or a URL
    | "edge.search" // open a search results page
    | "edge.bookmark" // save a bookmark locally
    | "edge.read_selection" // read a page the OWNER selects (never credentials pages)
    | "edge.screenshot" // user-requested page screenshot
    | "edge.media.play"
    | "edge.media.pause";
  params: Record<string, string>;
}

const SENSITIVE_PATTERNS = [
  /bank/i,
  /pay\b|payment|checkout/i,
  /login|signin|sign-in|authenticate/i,
  /identity|aadhaar|passport|tax/i,
  /otp|verify.*account/i,
];

/** Client-side guard: sensitive pages are always owner-interactive. */
export function isSensitiveUrl(url: string): boolean {
  return SENSITIVE_PATTERNS.some((r) => r.test(url));
}

export function planEdgeCommand(
  action: EdgeCommand["action"],
  params: Record<string, string>,
): { ok: true; needsApproval: boolean; summary: string } | { ok: false; reason: string } {
  switch (action) {
    case "edge.open": {
      const url = params.url ?? "";
      if (!/^https?:\/\//i.test(url)) return { ok: false, reason: "INVALID_URL" };
      return {
        ok: true,
        needsApproval: false,
        summary: `Open ${url} in Microsoft Edge`,
      };
    }
    case "edge.search":
      if (!params.query?.trim()) return { ok: false, reason: "EMPTY_QUERY" };
      return { ok: true, needsApproval: false, summary: `Search the web for "${params.query}"` };
    case "edge.bookmark":
      return {
        ok: true,
        needsApproval: false,
        summary: `Save bookmark: ${params.title ?? params.url ?? ""}`,
      };
    case "edge.read_selection":
      if (params.url && isSensitiveUrl(params.url)) {
        return {
          ok: false,
          reason: "SENSITIVE_PAGE: ANIS never reads sign-in, payment, banking or identity pages.",
        };
      }
      return {
        ok: true,
        needsApproval: true,
        summary: `Read the page content you selected (${params.url ?? "current tab"}) and summarize it`,
      };
    case "edge.screenshot":
      return {
        ok: true,
        needsApproval: true,
        summary: "Capture a screenshot of the page you selected",
      };
    case "edge.media.play":
    case "edge.media.pause":
      return {
        ok: true,
        needsApproval: false,
        summary: action === "edge.media.play" ? "Play media in Edge" : "Pause media in Edge",
      };
    default:
      return { ok: false, reason: "UNKNOWN_ACTION" };
  }
}

const activityLog: BrowserActivityEntry[] = [];

export function logActivity(entry: BrowserActivityEntry): void {
  activityLog.unshift(entry);
  if (activityLog.length > 200) activityLog.length = 200;
}

export function getActivityLog(): BrowserActivityEntry[] {
  return [...activityLog];
}

export interface Bookmark {
  id: string;
  title: string;
  url: string;
  addedAt: number;
  collection: string;
}

const bookmarks: Bookmark[] = [];

export function addBookmark(title: string, url: string, collection = "General"): Bookmark {
  const b: Bookmark = { id: `bm-${Date.now()}`, title, url, addedAt: Date.now(), collection };
  bookmarks.unshift(b);
  return b;
}

export function listBookmarks(): Bookmark[] {
  return [...bookmarks];
}

export function searchUrl(query: string): string {
  return `https://www.bing.com/search?q=${encodeURIComponent(query)}`;
}

export function researchCollection(name: string): { name: string; items: Bookmark[] } {
  return { name, items: bookmarks.filter((b) => b.collection === name) };
}
