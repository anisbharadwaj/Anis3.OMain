import { useState } from "react";
import { CheckCircle2, Clock, Plus, Send, Share2, Sparkles, Trash2 } from "lucide-react";
import { makeId, type SocialDraft } from "@/lib/anis-store";

interface SocialHubPanelProps {
  drafts: SocialDraft[];
  onChangeDrafts: (next: SocialDraft[]) => void;
  onRequestApproval: (draft: SocialDraft) => void;
  onRunAgentPrompt: (agentName: string, prompt: string) => void;
}

const PLATFORMS: SocialDraft["platform"][] = ["Instagram", "YouTube", "X", "LinkedIn"];
const ASPECTS: SocialDraft["aspect"][] = ["9:16", "16:9", "1:1"];

export function SocialHubPanel({
  drafts,
  onChangeDrafts,
  onRequestApproval,
  onRunAgentPrompt,
}: SocialHubPanelProps) {
  const [platform, setPlatform] = useState<SocialDraft["platform"]>("Instagram");
  const [aspect, setAspect] = useState<SocialDraft["aspect"]>("9:16");
  const [title, setTitle] = useState("");
  const [caption, setCaption] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const selected = drafts.find((d) => d.id === selectedId) ?? drafts[0] ?? null;

  const handleCreateDraft = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanTitle = title.trim();
    const cleanCaption = caption.trim();
    if (!cleanTitle || !cleanCaption) return;
    const next: SocialDraft = {
      id: makeId("social"),
      platform,
      aspect,
      title: cleanTitle,
      caption: cleanCaption,
      status: "draft",
      createdAt: new Date().toISOString(),
    };
    onChangeDrafts([next, ...drafts]);
    setSelectedId(next.id);
    setTitle("");
    setCaption("");
  };

  return (
    <section className="hud-card flex flex-col gap-3 p-3.5">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <Share2 className="h-3.5 w-3.5 text-primary" />
          <span className="hud-label">SOCIAL & COMMS HUB</span>
        </div>
        <span className="font-mono text-[10px] text-muted-foreground">HUMAN APPROVAL ONLY</span>
      </div>

      <div className="flex flex-wrap gap-1.5">
        <button
          type="button"
          onClick={() =>
            onRunAgentPrompt(
              "CommsAssistant",
              `Draft an authentic ${platform} (${aspect}) post title, hook, and caption ready for my manual review.`,
            )
          }
          className="flex items-center gap-1 rounded-md border border-primary/40 bg-accent/60 px-2 py-1 text-[11px] font-medium text-primary hover:bg-primary hover:text-primary-foreground"
        >
          <Sparkles className="h-3 w-3" />
          <span>Draft with CommsAssistant</span>
        </button>
        <button
          type="button"
          onClick={() =>
            onRunAgentPrompt(
              "CommsAssistant",
              "Write a thoughtful, human-reviewed reply to a viewer comment asking how ANIS 3.0 works.",
            )
          }
          className="rounded-md border border-border bg-secondary/50 px-2 py-1 text-[11px] text-foreground hover:border-primary/50"
        >
          Comment reply helper
        </button>
      </div>

      <form onSubmit={handleCreateDraft} className="space-y-2 border-t border-border/70 pt-2.5">
        <div className="grid grid-cols-2 gap-1.5">
          <select
            value={platform}
            onChange={(e) => setPlatform(e.target.value as SocialDraft["platform"])}
            aria-label="Platform"
            className="h-8 rounded-md border border-input bg-secondary/50 px-2 text-xs text-foreground"
          >
            {PLATFORMS.map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </select>
          <select
            value={aspect}
            onChange={(e) => setAspect(e.target.value as SocialDraft["aspect"])}
            aria-label="Aspect ratio"
            className="h-8 rounded-md border border-input bg-secondary/50 px-2 font-mono text-xs text-foreground"
          >
            {ASPECTS.map((a) => (
              <option key={a} value={a}>
                {a} Safe Frame
              </option>
            ))}
          </select>
        </div>
        <input
          type="text"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Post / Reel title"
          className="h-8 w-full rounded-md border border-input bg-secondary/40 px-2.5 text-xs text-foreground placeholder:text-muted-foreground focus:border-primary focus:outline-none"
        />
        <textarea
          rows={2}
          value={caption}
          onChange={(e) => setCaption(e.target.value)}
          placeholder="Write caption (reviewed by you before posting)..."
          className="w-full rounded-md border border-input bg-secondary/40 p-2 text-xs text-foreground placeholder:text-muted-foreground focus:border-primary focus:outline-none"
        />
        <button
          type="submit"
          disabled={!title.trim() || !caption.trim()}
          className="flex w-full items-center justify-center gap-1.5 rounded-md border border-primary/40 bg-accent/60 py-1.5 text-xs font-medium text-primary hover:bg-primary hover:text-primary-foreground disabled:opacity-40"
        >
          <Plus className="h-3.5 w-3.5" />
          <span>Save draft</span>
        </button>
      </form>

      {selected && (
        <div className="rounded-md border border-border bg-secondary/25 p-2.5">
          <div className="mb-1.5 flex items-center justify-between text-[10px] font-mono text-muted-foreground">
            <span>
              PREVIEW · {selected.platform.toUpperCase()} ({selected.aspect})
            </span>
            <span className="text-primary">{selected.status.replace("_", " ").toUpperCase()}</span>
          </div>
          <div
            className={`mx-auto flex flex-col justify-between rounded border border-dashed border-primary/45 bg-background/80 p-2.5 text-center ${
              selected.aspect === "9:16" ? "w-32 min-h-[120px]" : selected.aspect === "1:1" ? "w-36 min-h-[100px]" : "w-full min-h-[82px]"
            }`}
          >
            <span className="font-mono text-[9px] tracking-widest text-primary/80">SAFE MARGIN ZONE</span>
            <p className="text-xs font-semibold text-foreground">{selected.title}</p>
            <p className="line-clamp-2 text-[10px] text-muted-foreground">{selected.caption}</p>
          </div>
          {selected.status === "draft" && (
            <button
              type="button"
              onClick={() => onRequestApproval(selected)}
              className="mt-2 flex w-full items-center justify-center gap-1.5 rounded-md bg-primary px-2.5 py-1.5 text-xs font-semibold text-primary-foreground hover:opacity-90"
            >
              <Send className="h-3 w-3" />
              <span>Send to Approval Inbox</span>
            </button>
          )}
        </div>
      )}

      <div className="hud-scroll max-h-32 space-y-1.5 overflow-y-auto">
        {drafts.map((d) => (
          <div
            key={d.id}
            className="flex items-center justify-between gap-2 rounded border border-border/70 bg-secondary/30 px-2 py-1.5 text-xs"
          >
            <button
              type="button"
              onClick={() => setSelectedId(d.id)}
              className="flex min-w-0 flex-1 items-center gap-1.5 text-left"
            >
              {d.status === "ready" ? (
                <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-[var(--hud-online)]" />
              ) : (
                <Clock className="h-3.5 w-3.5 shrink-0 text-primary" />
              )}
              <span className="truncate text-foreground">
                [{d.platform}] {d.title}
              </span>
            </button>
            <button
              type="button"
              onClick={() => onChangeDrafts(drafts.filter((x) => x.id !== d.id))}
              aria-label={`Delete ${d.title}`}
              className="text-muted-foreground hover:text-destructive"
            >
              <Trash2 className="h-3 w-3" />
            </button>
          </div>
        ))}
      </div>
    </section>
  );
}