// ANIS 3.0 — Social Media Command Center.
// One registry for connected accounts, notifications and the publishing
// pipeline. Honest by construction: an account is CONNECTED only after a real
// OAuth completion callback; drafts never publish without per-destination
// approval; nothing is ever marked published until the destination confirms.

export type SocialPlatform = "instagram" | "facebook" | "youtube" | "whatsapp";

export type ConnectionState =
  "DISCONNECTED" | "AWAITING_AUTHORIZATION" | "CONNECTED" | "TOKEN_EXPIRED" | "REVOKED" | "ERROR";

export interface SocialAccount {
  id: string;
  platform: SocialPlatform;
  displayName: string;
  state: ConnectionState;
  grantedScopes: string[];
  tokenExpiresAt: number | null;
  lastSyncAt: number | null;
  lastError: string | null;
  /** Where the official authorization page opens (never a password field). */
  authorizeUrl: string;
  dataAccessNote: string;
}

export type NotificationCategory =
  "important" | "messages" | "comments" | "mentions" | "updates" | "promotions" | "other";

export interface SocialNotification {
  id: string;
  platform: SocialPlatform;
  category: NotificationCategory;
  title: string;
  summary: string;
  occurredAt: number;
  sourceUrl: string | null;
  /** true when the data came from an official API; false = needs the official app/site. */
  fromOfficialApi: boolean;
}

export type PublishDestinationState =
  | "NOT_PREPARED"
  | "PREPARED"
  | "AWAITING_APPROVAL"
  | "APPROVED"
  | "PUBLISHING"
  | "PUBLISHED"
  | "FAILED"
  | "BLOCKED_NO_CONNECTION";

export interface PublishDestination {
  platform: SocialPlatform;
  state: PublishDestinationState;
  title: string;
  caption: string;
  hashtags: string[];
  aspectRatio: string | null;
  requirements: string[];
  approvedAt: number | null;
  publishedUrl: string | null;
  failureReason: string | null;
}

export interface PublishingJob {
  id: string;
  videoPath: string;
  createdAt: number;
  destinations: PublishDestination[];
  resultLinks: Record<string, string>;
}

const OFFICIAL_AUTHORIZE_URLS: Record<SocialPlatform, string> = {
  instagram: "https://www.instagram.com/accounts/login/",
  facebook: "https://www.facebook.com/login/",
  youtube: "https://accounts.google.com/SignIn",
  whatsapp: "https://web.whatsapp.com/",
};

const DATA_ACCESS_NOTES: Record<SocialPlatform, string> = {
  instagram:
    "ANIS uses only the official Instagram authorization flow. It never asks for your password. Content in your account is subject to Instagram's terms; browser-guided actions do not grant API automation rights.",
  facebook:
    "ANIS uses only the official Facebook authorization flow. It never asks for your password. Page/post actions require the permissions you grant and Facebook's approved interfaces.",
  youtube:
    "ANIS uses Google's official sign-in and YouTube Data API scopes. Uploads happen only through the API and only after your final confirmation.",
  whatsapp:
    "ANIS opens WhatsApp Web in Edge and can only summarize messages you explicitly select or authorize. It never intercepts end-to-end encrypted traffic and never sends automatically.",
};

export function officialAuthorizeUrl(platform: SocialPlatform): string {
  return OFFICIAL_AUTHORIZE_URLS[platform];
}

export function dataAccessNote(platform: SocialPlatform): string {
  return DATA_ACCESS_NOTES[platform];
}

let accounts: SocialAccount[] = [];
const notificationFilters = new Set<NotificationCategory>();
const publishingJobs: PublishingJob[] = [];
const actionAudit: { ts: number; platform: string; action: string; approved: boolean }[] = [];

export function listAccounts(): SocialAccount[] {
  return [...accounts];
}

export function getAccount(platform: SocialPlatform): SocialAccount | undefined {
  return accounts.find((a) => a.platform === platform);
}

/** Begin connecting: the UI opens the official page; nothing is stored yet. */
export function beginAuthorization(platform: SocialPlatform): SocialAccount {
  const existing = getAccount(platform);
  if (existing && existing.state === "CONNECTED") return existing;
  const account: SocialAccount = {
    id: `${platform}-${Date.now()}`,
    platform,
    displayName: "",
    state: "AWAITING_AUTHORIZATION",
    grantedScopes: [],
    tokenExpiresAt: null,
    lastSyncAt: null,
    lastError: null,
    authorizeUrl: OFFICIAL_AUTHORIZE_URLS[platform],
    dataAccessNote: DATA_ACCESS_NOTES[platform],
  };
  accounts = [account, ...accounts.filter((a) => a.platform !== platform)];
  return account;
}

/** Called only when a real OAuth completion callback supplied tokens. */
export function completeAuthorization(
  platform: SocialPlatform,
  grantedScopes: string[],
  tokenExpiresAt: number | null,
  displayName: string,
): SocialAccount {
  const account = getAccount(platform);
  if (!account) throw new Error("AUTH_NOT_STARTED");
  account.state = "CONNECTED";
  account.grantedScopes = [...grantedScopes];
  account.tokenExpiresAt = tokenExpiresAt;
  account.displayName = displayName;
  account.lastSyncAt = Date.now();
  account.lastError = null;
  return account;
}

export function markTokenExpired(platform: SocialPlatform, reason: string): void {
  const account = getAccount(platform);
  if (!account) return;
  account.state = "TOKEN_EXPIRED";
  account.lastError = reason;
}

export function revokeAccount(platform: SocialPlatform): void {
  const account = getAccount(platform);
  if (!account) return;
  account.state = "REVOKED";
  account.grantedScopes = [];
  account.tokenExpiresAt = null;
}

export function revokeAll(): void {
  accounts.forEach((a) => revokeAccount(a.platform));
}

export function isUsable(platform: SocialPlatform): boolean {
  const a = getAccount(platform);
  if (!a || a.state !== "CONNECTED") return false;
  return a.tokenExpiresAt === null || a.tokenExpiresAt > Date.now();
}

export function setNotificationFilter(categories: NotificationCategory[]): void {
  notificationFilters.clear();
  categories.forEach((c) => notificationFilters.add(c));
}

export function getNotificationFilters(): NotificationCategory[] {
  return [...notificationFilters];
}

export function filterNotifications(items: SocialNotification[]): SocialNotification[] {
  if (notificationFilters.size === 0) return items;
  return items.filter((n) => notificationFilters.has(n.category));
}

export function recordNotification(n: SocialNotification): void {
  // Deduplicate by id.
  if (!itemsSeen.has(n.id)) itemsSeen.add(n.id);
}

const itemsSeen = new Set<string>();

export function auditAction(platform: string, action: string, approved: boolean): void {
  actionAudit.push({ ts: Date.now(), platform, action, approved });
}

export function getAudit(): { ts: number; platform: string; action: string; approved: boolean }[] {
  return [...actionAudit];
}

// --------------------------------------------------------------------------- //
// Publishing pipeline
// --------------------------------------------------------------------------- //

const PLATFORM_REQUIREMENTS: Record<SocialPlatform, string[]> = {
  instagram: [
    "Reels/feed: 9:16 or 1:1 preferred",
    "Caption limit ~2,200 chars",
    "Cover frame supported for Reels",
  ],
  facebook: [
    "16:9 or 1:1 performs best",
    "Description supports longer text",
    "Scheduling available for pages",
  ],
  youtube: [
    "16:9 recommended",
    "Title ≤ 100 chars",
    "Description, tags, captions supported",
    "Visibility: private/draft first",
  ],
  whatsapp: ["Status: 9:16, ~30s per slide", "Direct video share via app share sheet only"],
};

export function createPublishingJob(
  videoPath: string,
  destinations: SocialPlatform[],
): PublishingJob {
  const job: PublishingJob = {
    id: `pub-${Date.now()}`,
    videoPath,
    createdAt: Date.now(),
    destinations: destinations.map((platform) => ({
      platform,
      state: isUsable(platform) ? "PREPARED" : "BLOCKED_NO_CONNECTION",
      title: "",
      caption: "",
      hashtags: [],
      aspectRatio: null,
      requirements: PLATFORM_REQUIREMENTS[platform],
      approvedAt: null,
      publishedUrl: null,
      failureReason: isUsable(platform)
        ? null
        : "Account not connected — complete official authorization first.",
    })),
    resultLinks: {},
  };
  publishingJobs.unshift(job);
  return job;
}

export function getJob(id: string): PublishingJob | undefined {
  return publishingJobs.find((j) => j.id === id);
}

export function listJobs(): PublishingJob[] {
  return [...publishingJobs];
}

export function prepareDestination(
  jobId: string,
  platform: SocialPlatform,
  content: { title: string; caption: string; hashtags: string[]; aspectRatio: string | null },
): void {
  const job = getJob(jobId);
  const dest = job?.destinations.find((d) => d.platform === platform);
  if (!dest) throw new Error("DEST_NOT_FOUND");
  if (dest.state === "BLOCKED_NO_CONNECTION") return;
  dest.title = content.title;
  dest.caption = content.caption;
  dest.hashtags = [...content.hashtags];
  dest.aspectRatio = content.aspectRatio;
  dest.state = "AWAITING_APPROVAL";
}

/** The owner approves ONE destination, seeing the exact content. */
export function approveDestination(jobId: string, platform: SocialPlatform): void {
  const dest = getJob(jobId)?.destinations.find((d) => d.platform === platform);
  if (!dest) throw new Error("DEST_NOT_FOUND");
  if (dest.state !== "AWAITING_APPROVAL") throw new Error("NOT_AWAITING_APPROVAL");
  dest.state = "APPROVED";
  dest.approvedAt = Date.now();
  auditAction(platform, "publish.approve", true);
}

/** The real adapter (YouTube API etc.) calls this after the platform confirms. */
export function confirmPublished(jobId: string, platform: SocialPlatform, url: string): void {
  const dest = getJob(jobId)?.destinations.find((d) => d.platform === platform);
  if (!dest) throw new Error("DEST_NOT_FOUND");
  if (dest.state !== "APPROVED" && dest.state !== "PUBLISHING") throw new Error("NOT_APPROVED");
  dest.state = "PUBLISHED";
  dest.publishedUrl = url;
  auditAction(platform, "publish.confirmed", true);
}

export function failDestination(jobId: string, platform: SocialPlatform, reason: string): void {
  const dest = getJob(jobId)?.destinations.find((d) => d.platform === platform);
  if (!dest) return;
  dest.state = "FAILED";
  dest.failureReason = reason;
  auditAction(platform, "publish.failed", true);
}

export function exportStatus(): Record<string, string> {
  const out: Record<string, string> = {};
  accounts.forEach((a) => (out[a.platform] = a.state));
  return out;
}
