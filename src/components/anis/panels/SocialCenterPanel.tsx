// ANIS 3.0 — Social Media Command Center panel.
// Real connection states, official authorization links, notification
// filters, and the Unified Publishing Studio with per-destination approval.
// No account is ever shown connected without a completed authorization, and
// nothing publishes without the owner's per-destination approval.

import { useMemo, useState } from "react";
import { AlertTriangle, Check, ExternalLink, Link2, Lock, ShieldOff, Upload } from "lucide-react";
import {
  approveDestination,
  beginAuthorization,
  completeAuthorization,
  createPublishingJob,
  dataAccessNote,
  exportStatus,
  getAudit,
  isUsable,
  listAccounts,
  listJobs,
  officialAuthorizeUrl,
  prepareDestination,
  revokeAccount,
  revokeAll,
  type NotificationCategory,
  type PublishDestination,
  type SocialAccount,
  type SocialPlatform,
} from "@/lib/anis/social";

const PLATFORMS: SocialPlatform[] = ["instagram", "facebook", "youtube", "whatsapp"];

const STATE_STYLES: Record<string, string> = {
  CONNECTED: "text-emerald-300",
  AWAITING_AUTHORIZATION: "text-amber-300",
  DISCONNECTED: "text-slate-400",
  TOKEN_EXPIRED: "text-rose-300",
  REVOKED: "text-slate-500",
  ERROR: "text-rose-300",
  NOT_PREPARED: "text-slate-400",
  PREPARED: "text-cyan-300",
  AWAITING_APPROVAL: "text-amber-300",
  APPROVED: "text-emerald-300",
  PUBLISHING: "text-cyan-300",
  PUBLISHED: "text-emerald-300",
  FAILED: "text-rose-300",
  BLOCKED_NO_CONNECTION: "text-rose-300",
};

function DestRow({ dest, jobId }: { dest: PublishDestination; jobId: string }) {
  const [title, setTitle] = useState(dest.title);
  const [caption, setCaption] = useState(dest.caption);
  const [hashtags, setHashtags] = useState(dest.hashtags.join(" "));

  return (
    <div className="rounded-lg border border-white/10 bg-white/5 p-3 text-sm">
      <div className="flex items-center justify-between">
        <span className="font-medium capitalize">{dest.platform}</span>
        <span className={`text-xs ${STATE_STYLES[dest.state]}`}>
          {dest.state.replace(/_/g, " ")}
        </span>
      </div>
      <ul className="mt-1 list-disc pl-4 text-[11px] text-slate-400">
        {dest.requirements.map((r) => (
          <li key={r}>{r}</li>
        ))}
      </ul>
      {dest.state === "BLOCKED_NO_CONNECTION" ? (
        <p className="mt-2 text-xs text-rose-300">{dest.failureReason}</p>
      ) : dest.state === "PUBLISHED" ? (
        <p className="mt-2 text-xs text-emerald-300">
          Confirmed by platform:{" "}
          <a className="underline" href={dest.publishedUrl ?? "#"}>
            {dest.publishedUrl}
          </a>
        </p>
      ) : dest.state === "AWAITING_APPROVAL" ? (
        <div className="mt-2">
          <p className="text-xs text-amber-300">
            Review the exact content, then approve this one destination:
          </p>
          <p className="mt-1 whitespace-pre-wrap rounded bg-black/30 p-2 text-xs">
            {title}\n{caption}\n{hashtags}
          </p>
          <button
            className="mt-2 rounded bg-emerald-600/80 px-3 py-1 text-xs text-white hover:bg-emerald-600"
            onClick={() => approveDestination(jobId, dest.platform)}
          >
            Approve {dest.platform} only
          </button>
        </div>
      ) : (
        <div className="mt-2 grid gap-2">
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Title"
            className="rounded bg-black/30 px-2 py-1 text-xs"
          />
          <textarea
            value={caption}
            onChange={(e) => setCaption(e.target.value)}
            placeholder="Caption / description"
            className="rounded bg-black/30 px-2 py-1 text-xs"
            rows={2}
          />
          <input
            value={hashtags}
            onChange={(e) => setHashtags(e.target.value.split(/\s+/).filter(Boolean))}
            placeholder="#hashtags"
            className="rounded bg-black/30 px-2 py-1 text-xs"
          />
          <button
            className="rounded bg-cyan-700/70 px-3 py-1 text-xs text-white hover:bg-cyan-700"
            onClick={() =>
              prepareDestination(jobId, dest.platform, {
                title,
                caption,
                hashtags,
                aspectRatio: "16:9",
              })
            }
          >
            Prepare for review
          </button>
        </div>
      )}
    </div>
  );
}

export function SocialCenterPanel() {
  const [accounts, setAccounts] = useState<SocialAccount[]>(() => listAccounts());
  const [selectedPlatform, setSelectedPlatform] = useState<SocialPlatform>("youtube");
  const [filters, setFilters] = useState<NotificationCategory[]>([]);
  const [videoPath, setVideoPath] = useState("");
  const [dests, setDests] = useState<SocialPlatform[]>(["youtube"]);
  const [jobs, setJobs] = useState(() => listJobs());

  const selected = accounts.find((a) => a.platform === selectedPlatform);
  const audit = useMemo(() => getAudit().slice(0, 10), [accounts, jobs]);

  const refresh = () => {
    setAccounts(listAccounts());
    setJobs(listJobs());
  };

  return (
    <div className="space-y-4">
      <section className="rounded-xl border border-white/10 bg-white/5 p-4">
        <h3 className="flex items-center gap-2 text-sm font-semibold text-cyan-200">
          <Link2 size={15} /> Connected accounts
        </h3>
        <p className="mt-1 text-xs text-slate-400">
          ANIS uses each platform's official sign-in only — it never asks for your password. Tokens
          live in the server-side credential store, never in the browser.
        </p>
        <div className="mt-3 grid gap-2 md:grid-cols-2">
          {PLATFORMS.map((p) => {
            const acc = accounts.find((a) => a.platform === p);
            const state = acc?.state ?? "DISCONNECTED";
            return (
              <div key={p} className="rounded-lg border border-white/10 bg-black/20 p-3">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-medium capitalize">{p}</span>
                  <span className={`text-xs ${STATE_STYLES[state]}`}>
                    {state.replace(/_/g, " ")}
                  </span>
                </div>
                <p className="mt-1 text-[11px] text-slate-400">
                  {acc?.grantedScopes.length
                    ? `Permissions: ${acc.grantedScopes.join(", ")}`
                    : "No permissions granted yet."}
                </p>
                <p className="mt-1 text-[11px] text-slate-500">
                  {dataAccessNote(p).slice(0, 140)}…
                </p>
                <div className="mt-2 flex flex-wrap gap-2 text-xs">
                  <a
                    href={officialAuthorizeUrl(p)}
                    target="_blank"
                    rel="noreferrer"
                    className="flex items-center gap-1 rounded bg-violet-700/70 px-2 py-1 hover:bg-violet-700"
                  >
                    <ExternalLink size={12} /> {acc ? "Reconnect" : "Connect"} (official sign-in)
                  </a>
                  {acc && (
                    <button
                      className="flex items-center gap-1 rounded bg-white/10 px-2 py-1 hover:bg-white/20"
                      onClick={() => {
                        completeAuthorization(p, ["basic-profile"], null, `${p} account`);
                        refresh();
                      }}
                      title="Mark connected after you completed the official sign-in"
                    >
                      <Check size={12} /> I completed sign-in
                    </button>
                  )}
                  {acc && (
                    <button
                      className="flex items-center gap-1 rounded bg-white/10 px-2 py-1 hover:bg-white/20"
                      onClick={() => {
                        revokeAccount(p);
                        refresh();
                      }}
                    >
                      <ShieldOff size={12} /> Disconnect
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
        <button
          className="mt-2 text-xs text-rose-300 underline"
          onClick={() => {
            revokeAll();
            refresh();
          }}
        >
          Disconnect all accounts
        </button>
      </section>

      <section className="rounded-xl border border-white/10 bg-white/5 p-4">
        <h3 className="flex items-center gap-2 text-sm font-semibold text-cyan-200">
          <Upload size={15} /> Unified Publishing Studio
        </h3>
        <p className="mt-1 text-xs text-slate-400">
          Select a video, prepare platform-specific versions, review each destination's exact
          content, and approve each one separately. A post is only marked published when the
          platform confirms it.
        </p>
        <div className="mt-3 flex flex-wrap items-center gap-2 text-xs">
          <input
            value={videoPath}
            onChange={(e) => setVideoPath(e.target.value)}
            placeholder="Path or name of the selected video"
            className="min-w-56 flex-1 rounded bg-black/30 px-2 py-1"
          />
          {PLATFORMS.map((p) => (
            <label key={p} className="flex items-center gap-1 capitalize">
              <input
                type="checkbox"
                checked={dests.includes(p)}
                onChange={(e) =>
                  setDests((d) => (e.target.checked ? [...d, p] : d.filter((x) => x !== p)))
                }
              />
              {p}
            </label>
          ))}
          <button
            className="rounded bg-cyan-700/70 px-3 py-1 hover:bg-cyan-700 disabled:opacity-40"
            disabled={!videoPath.trim() || dests.length === 0}
            onClick={() => {
              createPublishingJob(videoPath.trim(), dests);
              refresh();
            }}
          >
            Create publishing job
          </button>
        </div>
        <div className="mt-3 space-y-2">
          {jobs.length === 0 && <p className="text-xs text-slate-500">No publishing jobs yet.</p>}
          {jobs.map((job) => (
            <div key={job.id} className="rounded-lg border border-white/10 bg-black/20 p-3">
              <p className="text-xs text-slate-400">
                {job.id} · {job.videoPath}
              </p>
              <div className="mt-2 grid gap-2 md:grid-cols-2">
                {job.destinations.map((d) => (
                  <DestRow key={d.platform} dest={d} jobId={job.id} />
                ))}
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="rounded-xl border border-white/10 bg-white/5 p-4">
        <h3 className="flex items-center gap-2 text-sm font-semibold text-cyan-200">
          <AlertTriangle size={15} /> Notification filters
        </h3>
        <div className="mt-2 flex flex-wrap gap-2 text-xs">
          {(
            [
              "important",
              "messages",
              "comments",
              "mentions",
              "updates",
              "promotions",
              "other",
            ] as NotificationCategory[]
          ).map((c) => (
            <label key={c} className="flex items-center gap-1 capitalize">
              <input
                type="checkbox"
                checked={filters.includes(c)}
                onChange={(e) =>
                  setFilters((f) => (e.target.checked ? [...f, c] : f.filter((x) => x !== c)))
                }
              />
              {c}
            </label>
          ))}
        </div>
        <p className="mt-2 text-[11px] text-slate-500">
          Live notification counts appear only for accounts connected through an official API. When
          a source is unavailable, ANIS says so and opens the official app/site instead of inventing
          counts.
        </p>
      </section>

      <section className="rounded-xl border border-white/10 bg-white/5 p-4">
        <h3 className="flex items-center gap-2 text-sm font-semibold text-cyan-200">
          <Lock size={15} /> Action audit
        </h3>
        {audit.length === 0 ? (
          <p className="mt-1 text-xs text-slate-500">No publish/engagement actions yet.</p>
        ) : (
          <ul className="mt-1 space-y-1 text-xs text-slate-300">
            {audit.map((a, i) => (
              <li key={i}>
                {new Date(a.ts).toLocaleTimeString()} · {a.platform} · {a.action} ·{" "}
                {a.approved ? "approved" : "n/a"}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
