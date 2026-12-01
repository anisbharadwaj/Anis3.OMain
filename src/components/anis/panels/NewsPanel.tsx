// ANIS 3.0 — Daily Briefing panel: news from owner-configured feeds plus
// pending tasks and pending approvals. Nothing is invented: unreachable feeds
// are reported as unavailable.

import { useEffect, useState } from "react";
import { CloudSun, ExternalLink, Newspaper, RefreshCw } from "lucide-react";
import {
  fetchAllNews,
  freshnessLabel,
  listSources,
  removeSource,
  setSourceEnabled,
  type NewsItem,
} from "@/lib/anis/news";
import { taskLedger } from "@/lib/anis/task-ledger";

export function NewsPanel() {
  const [items, setItems] = useState<NewsItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [fetchedOnce, setFetchedOnce] = useState(false);
  const [sources, setSources] = useState(() => listSources());
  const pending = taskLedger
    .all()
    .filter((t) => t.state !== "COMPLETED" && t.state !== "CANCELLED");

  const load = async () => {
    setLoading(true);
    try {
      setItems(await fetchAllNews());
    } finally {
      setLoading(false);
      setFetchedOnce(true);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  return (
    <div className="space-y-4">
      <section className="rounded-xl border border-white/10 bg-white/5 p-4">
        <div className="flex items-center justify-between">
          <h3 className="flex items-center gap-2 text-sm font-semibold text-cyan-200">
            <Newspaper size={15} /> Latest news (RSS)
          </h3>
          <button
            className="flex items-center gap-1 rounded bg-white/10 px-2 py-1 text-xs hover:bg-white/20"
            onClick={load}
            disabled={loading}
          >
            <RefreshCw size={12} /> Refresh
          </button>
        </div>
        {loading && <p className="mt-2 text-xs text-slate-400">Fetching feeds…</p>}
        {fetchedOnce && !loading && items.length === 0 && (
          <p className="mt-2 text-xs text-amber-300">
            No feed items available right now — sources may be unreachable. ANIS will not fabricate
            news.
          </p>
        )}
        <ul className="mt-2 space-y-2">
          {items.slice(0, 20).map((item) => (
            <li key={item.id} className="rounded-lg border border-white/10 bg-black/20 p-2 text-xs">
              <a
                href={item.link}
                target="_blank"
                rel="noreferrer"
                className="flex items-start gap-1 font-medium text-slate-200 hover:text-cyan-300"
              >
                <ExternalLink size={11} className="mt-0.5 shrink-0" />
                {item.headline}
              </a>
              <p className="mt-0.5 text-[11px] text-slate-400">{item.summary}</p>
              <p className="mt-0.5 text-[10px] text-slate-500">
                {item.publisher} · {freshnessLabel(item)} · {item.category}
              </p>
            </li>
          ))}
        </ul>
      </section>

      <section className="rounded-xl border border-white/10 bg-white/5 p-4">
        <h3 className="text-sm font-semibold text-cyan-200">Pending tasks</h3>
        {pending.length === 0 ? (
          <p className="mt-1 text-xs text-slate-500">No pending tasks.</p>
        ) : (
          <ul className="mt-1 space-y-1 text-xs text-slate-300">
            {pending.slice(0, 10).map((t) => (
              <li key={t.id}>
                {t.title} · <span className="text-slate-500">{t.state}</span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="rounded-xl border border-white/10 bg-white/5 p-4">
        <h3 className="flex items-center gap-2 text-sm font-semibold text-cyan-200">
          <CloudSun size={15} /> News sources
        </h3>
        <ul className="mt-2 space-y-1 text-xs">
          {sources.map((s) => (
            <li
              key={s.id}
              className="flex items-center justify-between rounded bg-black/20 px-2 py-1"
            >
              <span className="text-slate-300">
                {s.name} <span className="text-slate-500">({s.category})</span>
              </span>
              <span className="flex gap-2">
                <button
                  className="underline"
                  onClick={() => {
                    setSourceEnabled(s.id, !s.enabled);
                    setSources(listSources());
                  }}
                >
                  {s.enabled ? "disable" : "enable"}
                </button>
                <button
                  className="text-rose-300 underline"
                  onClick={() => {
                    removeSource(s.id);
                    setSources(listSources());
                  }}
                >
                  remove
                </button>
              </span>
            </li>
          ))}
        </ul>
        <p className="mt-2 text-[11px] text-slate-500">
          Add any RSS/Atom feed. Every item shows publisher, time and link — old stories are
          deduplicated by link.
        </p>
      </section>
    </div>
  );
}
