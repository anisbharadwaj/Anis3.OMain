import { useState } from "react";
import { Download, Film, Play, Plus, Sparkles, Trash2 } from "lucide-react";
import { buildSrtFromScenes, downloadTextFile, makeId, type VideoScene } from "@/lib/anis-store";

interface VideoStudioPanelProps {
  scenes: VideoScene[];
  onChangeScenes: (next: VideoScene[]) => void;
  onSpeakPreview: (text: string) => void;
  onRunAgentPrompt: (agentName: string, prompt: string) => void;
}

export function VideoStudioPanel({
  scenes,
  onChangeScenes,
  onSpeakPreview,
  onRunAgentPrompt,
}: VideoStudioPanelProps) {
  const [title, setTitle] = useState("");
  const [durationSec, setDurationSec] = useState("8");
  const [narration, setNarration] = useState("");
  const [visualCue, setVisualCue] = useState("");

  const totalSec = scenes.reduce((sum, s) => sum + Math.max(1, s.durationSec), 0);

  const handleAddScene = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanTitle = title.trim();
    const parsedDur = Number(durationSec);
    if (!cleanTitle || !Number.isFinite(parsedDur) || parsedDur < 1 || parsedDur > 600) return;
    const next: VideoScene = {
      id: makeId("scene"),
      title: cleanTitle,
      durationSec: Math.round(parsedDur),
      narration: narration.trim() || cleanTitle,
      visualCue: visualCue.trim() || "Medium shot, clean cyan lighting",
    };
    onChangeScenes([...scenes, next]);
    setTitle("");
    setDurationSec("8");
    setNarration("");
    setVisualCue("");
  };

  const handleExportSrt = () => {
    if (scenes.length === 0) return;
    downloadTextFile("anis-video-captions.srt", buildSrtFromScenes(scenes));
  };

  return (
    <section className="hud-card flex flex-col gap-3 p-3.5">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <Film className="h-3.5 w-3.5 text-primary" />
          <span className="hud-label">VIDEO STUDIO & TIMELINE</span>
        </div>
        <span className="font-mono text-[10px] text-primary">{totalSec}s TOTAL</span>
      </div>

      <div className="flex flex-wrap gap-1.5">
        <button
          type="button"
          onClick={() =>
            onRunAgentPrompt(
              "VideoProducer",
              "Generate a 4-scene 40-second video storyboard with hook, narration, visual cues, and subtitle lines.",
            )
          }
          className="flex items-center gap-1 rounded-md border border-primary/40 bg-accent/60 px-2 py-1 text-[11px] font-medium text-primary hover:bg-primary hover:text-primary-foreground"
        >
          <Sparkles className="h-3 w-3" />
          <span>Draft script (VideoProducer)</span>
        </button>
        <button
          type="button"
          disabled={scenes.length === 0}
          onClick={handleExportSrt}
          className="flex items-center gap-1 rounded-md border border-border bg-secondary/50 px-2 py-1 text-[11px] text-foreground hover:border-primary/50 disabled:opacity-40"
        >
          <Download className="h-3 w-3" />
          <span>Export .SRT</span>
        </button>
        <button
          type="button"
          disabled={scenes.length === 0}
          onClick={() => onSpeakPreview(scenes.map((s) => s.narration).join(". "))}
          className="flex items-center gap-1 rounded-md border border-border bg-secondary/50 px-2 py-1 text-[11px] text-foreground hover:border-primary/50 disabled:opacity-40"
        >
          <Play className="h-3 w-3" />
          <span>Voice-over</span>
        </button>
      </div>

      {scenes.length > 0 && (
        <div className="flex h-2 w-full overflow-hidden rounded-full bg-secondary">
          {scenes.map((s, idx) => (
            <div
              key={s.id}
              title={`${s.title} (${s.durationSec}s)`}
              style={{ width: `${(s.durationSec / Math.max(1, totalSec)) * 100}%` }}
              className={idx % 2 === 0 ? "bg-primary/80" : "bg-primary/45"}
            />
          ))}
        </div>
      )}

      <form onSubmit={handleAddScene} className="space-y-2 border-t border-border/70 pt-2.5">
        <div className="grid grid-cols-[minmax(0,1fr)_72px] gap-1.5">
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Scene title (e.g. Opening Hook)"
            className="h-8 rounded-md border border-input bg-secondary/40 px-2.5 text-xs text-foreground placeholder:text-muted-foreground focus:border-primary focus:outline-none"
          />
          <input
            type="number"
            min={1}
            max={600}
            value={durationSec}
            onChange={(e) => setDurationSec(e.target.value)}
            aria-label="Scene duration in seconds"
            className="h-8 rounded-md border border-input bg-secondary/40 px-2 font-mono text-xs text-foreground focus:border-primary focus:outline-none"
          />
        </div>
        <input
          type="text"
          value={narration}
          onChange={(e) => setNarration(e.target.value)}
          placeholder="Narration / subtitle line"
          className="h-8 w-full rounded-md border border-input bg-secondary/40 px-2.5 text-xs text-foreground placeholder:text-muted-foreground focus:border-primary focus:outline-none"
        />
        <input
          type="text"
          value={visualCue}
          onChange={(e) => setVisualCue(e.target.value)}
          placeholder="Visual cue (camera angle, shot)"
          className="h-8 w-full rounded-md border border-input bg-secondary/40 px-2.5 text-xs text-foreground placeholder:text-muted-foreground focus:border-primary focus:outline-none"
        />
        <button
          type="submit"
          disabled={!title.trim()}
          className="flex w-full items-center justify-center gap-1.5 rounded-md border border-primary/40 bg-accent/60 py-1.5 text-xs font-medium text-primary hover:bg-primary hover:text-primary-foreground disabled:opacity-40"
        >
          <Plus className="h-3.5 w-3.5" />
          <span>Add scene to timeline</span>
        </button>
      </form>

      <div className="hud-scroll max-h-44 space-y-1.5 overflow-y-auto pr-0.5">
        {scenes.length === 0 ? (
          <p className="text-[11px] text-muted-foreground">No scenes yet. Add a scene or draft a script with VideoProducer.</p>
        ) : (
          scenes.map((scene, idx) => (
            <div
              key={scene.id}
              className="rounded-md border border-border/70 bg-secondary/30 px-2.5 py-2 text-xs"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="truncate font-medium text-foreground">
                  {idx + 1}. {scene.title}
                </span>
                <div className="flex items-center gap-1.5">
                  <span className="font-mono text-[10px] text-primary">{scene.durationSec}s</span>
                  <button
                    type="button"
                    onClick={() => onChangeScenes(scenes.filter((s) => s.id !== scene.id))}
                    aria-label={`Delete ${scene.title}`}
                    className="text-muted-foreground hover:text-destructive"
                  >
                    <Trash2 className="h-3 w-3" />
                  </button>
                </div>
              </div>
              <p className="mt-1 text-[11px] text-foreground/85">“{scene.narration}”</p>
              <p className="mt-0.5 text-[10px] text-muted-foreground">Visual: {scene.visualCue}</p>
            </div>
          ))
        )}
      </div>
    </section>
  );
}