import { useState } from "react";
import { Save, ShieldCheck, Trash2 } from "lucide-react";
import type { AnisNote } from "@/lib/anis-store";

interface NotebookPanelProps {
  kind: "studio" | "research";
  notes: AnisNote[];
  onSaveNote: (title: string, body: string, existingId?: string) => void;
  onDeleteNote: (id: string) => void;
  onRunPrompt: (prompt: string) => void;
}

const STUDIO_PROMPTS = [
  { label: "Write a 30-second…", full: "Write a 30-second launch video script with a strong opening hook, visuals, and CTA." },
  { label: "Make a storyboard…", full: "Make a 5-scene storyboard with camera angles, narration, and pacing." },
  { label: "Write subtitles and…", full: "Write punchy subtitles and social captions for a short creative reel." },
];

const RESEARCH_PROMPTS = [
  { label: "Explain simply, with…", full: "Explain this topic simply with an analogy and 3 key takeaways." },
  { label: "Make 5 flashcards…", full: "Make 5 concise Q&A flashcards I can review to master this concept." },
  { label: "Make a 5-question…", full: "Make a 5-question multiple-choice quiz with an answer key." },
];

export function NotebookPanel({ kind, notes, onSaveNote, onDeleteNote, onRunPrompt }: NotebookPanelProps) {
  const [editingId, setEditingId] = useState<string | undefined>(undefined);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");

  const prompts = kind === "studio" ? STUDIO_PROMPTS : RESEARCH_PROMPTS;
  const filtered = notes.filter((n) => n.kind === kind);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanTitle = title.trim() || (kind === "studio" ? "Untitled creative brief" : "Untitled study note");
    if (!body.trim()) return;
    onSaveNote(cleanTitle, body.trim(), editingId);
    setEditingId(undefined);
    setTitle("");
    setBody("");
  };

  return (
    <section className="hud-card flex flex-col gap-2.5 p-3.5">
      <div className="hud-label">{kind === "studio" ? "CREATIVE STUDIO" : "RESEARCH NOTEBOOK"}</div>
      <div className="flex flex-wrap gap-1.5">
        {prompts.map((p) => (
          <button
            key={p.label}
            type="button"
            onClick={() => onRunPrompt(p.full)}
            className="rounded-md border border-border bg-secondary/50 px-2 py-1 text-[11px] text-foreground/90 transition-colors hover:border-primary/50 hover:text-primary"
          >
            {p.label}
          </button>
        ))}
      </div>

      <form onSubmit={handleSave} className="space-y-2">
        <div>
          <label className="hud-label mb-1 block text-[10px]">TITLE</label>
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder={kind === "studio" ? "My creative project" : "Topic or study note"}
            className="h-8 w-full rounded-md border border-input bg-secondary/40 px-2.5 text-xs text-foreground placeholder:text-muted-foreground focus:border-primary focus:outline-none"
          />
        </div>
        <div>
          <label className="hud-label mb-1 block text-[10px]">NOTES (MARKDOWN)</label>
          <textarea
            rows={4}
            value={body}
            onChange={(e) => setBody(e.target.value)}
            placeholder={kind === "studio" ? "# Brief\n\n## Scenes" : "# Key takeaways\n\n- "}
            className="w-full rounded-md border border-input bg-secondary/40 p-2.5 font-mono text-xs text-foreground placeholder:text-muted-foreground focus:border-primary focus:outline-none"
          />
        </div>
        <button
          type="submit"
          disabled={!body.trim()}
          className="flex w-full items-center justify-center gap-1.5 rounded-md border border-primary/40 bg-accent/60 py-1.5 text-xs font-medium text-primary transition-colors hover:bg-primary hover:text-primary-foreground disabled:opacity-40"
        >
          <Save className="h-3.5 w-3.5" />
          <span>{editingId ? "Update note" : "Save note"}</span>
        </button>
      </form>

      {filtered.length > 0 && (
        <div className="hud-scroll max-h-32 space-y-1.5 overflow-y-auto border-t border-border pt-2">
          {filtered.map((note) => (
            <div
              key={note.id}
              className="flex items-center justify-between gap-2 rounded border border-border/70 bg-secondary/30 px-2 py-1.5 text-xs"
            >
              <button
                type="button"
                onClick={() => {
                  setEditingId(note.id);
                  setTitle(note.title);
                  setBody(note.body);
                }}
                className="min-w-0 flex-1 truncate text-left text-foreground hover:text-primary"
              >
                {note.title}
              </button>
              <button
                type="button"
                onClick={() => onDeleteNote(note.id)}
                aria-label={`Delete ${note.title}`}
                className="text-muted-foreground hover:text-destructive"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}

const CAPABILITIES: Array<{ title: string; detail: string; available: boolean }> = [
  { title: "Gemini chat (streaming)", detail: "Google Gemini 3.8 Flash through the app's AI connection", available: true },
  { title: "Research & Learning mode", detail: "Structured study briefs, flashcards, and quizzes saved locally", available: true },
  { title: "Voice input & spoken replies", detail: "Microphone speech-to-text and system voice (Edge/Chrome)", available: true },
  { title: "10 hand gestures", detail: "MediaPipe hand tracking, controls the ANIS window", available: true },
  { title: "Hologram suit gestures", detail: "Pinch-grab 16 parts, snap back, fist charge, blast, rotate", available: true },
  { title: "Install as desktop app", detail: "Own window, desktop and Start menu icon via PWA", available: true },
  { title: "Tasks, notes, chat history", detail: "Saved on this computer with full JSON export", available: true },
  { title: "Emergency STOP (Ctrl+Alt+S)", detail: "Immediately stops voice, camera, gesture, and AI output", available: true },
  { title: "Real system telemetry", detail: "Battery, memory, cores, network, frame rate where shared", available: true },
  { title: "Windows pointer / app control", detail: "An installed web app cannot move the OS mouse or open programs", available: false },
  { title: "Python backend, SQLite, PowerShell installer", detail: "This project is a web app; OS-native binaries are not bundled", available: false },
];

export function DeveloperLabPanel() {
  return (
    <section className="hud-card flex flex-1 flex-col p-3.5">
      <div className="mb-3 flex items-center gap-2">
        <ShieldCheck className="h-4 w-4 text-primary" />
        <span className="hud-label">CAPABILITY STATUS</span>
      </div>
      <div className="hud-scroll flex-1 space-y-2.5 overflow-y-auto pr-1">
        {CAPABILITIES.map((c) => (
          <div key={c.title} className="border-b border-border/60 pb-2 last:border-b-0">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-foreground">{c.title}</span>
              <span
                className={`shrink-0 font-mono text-[10px] tracking-[0.14em] ${
                  c.available ? "text-[var(--hud-online)]" : "text-muted-foreground"
                }`}
              >
                {c.available ? "AVAILABLE" : "NOT POSSIBLE HERE"}
              </span>
            </div>
            <p className="mt-0.5 text-[11px] text-muted-foreground">{c.detail}</p>
          </div>
        ))}
      </div>
    </section>
  );
}