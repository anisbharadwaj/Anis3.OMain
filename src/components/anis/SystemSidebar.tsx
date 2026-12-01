import { Link } from "@tanstack/react-router";
import {
  Bot,
  Database,
  GraduationCap,
  Map,
  Newspaper,
  Workflow,
  Accessibility,
  Aperture,
  AudioWaveform,
  BookOpen,
  Code2,
  Download,
  Film,
  ListChecks,
  Monitor,
  Share2,
  SlidersHorizontal,
  Wrench,
} from "lucide-react";
import type { AnisMode } from "@/lib/anis-store";
import { OPTIONAL_MODES } from "@/lib/anis-store";
import type { SystemTelemetry } from "@/lib/anis-telemetry";
import { CoreHologramPreview } from "./MiniHologramAndGlobe";

interface SystemSidebarProps {
  telemetry: SystemTelemetry;
  mode: AnisMode;
  optionalModesEnabled: boolean;
  onSelectMode: (mode: AnisMode) => void;
  onExportData: () => void;
}

function RadialGauge({ value, label, unit }: { value: number; label: string; unit?: string }) {
  const pct = Math.max(0, Math.min(100, value));
  const r = 20;
  const circ = 2 * Math.PI * r;
  const offset = circ * (1 - pct / 100);

  return (
    <div className="flex flex-col items-center gap-1">
      <div className="relative h-12 w-12">
        <svg viewBox="0 0 48 48" className="h-12 w-12 -rotate-90">
          <circle
            cx="24"
            cy="24"
            r={r}
            fill="none"
            stroke="currentColor"
            strokeWidth="3"
            className="text-secondary"
          />
          <circle
            cx="24"
            cy="24"
            r={r}
            fill="none"
            stroke="currentColor"
            strokeWidth="3"
            strokeDasharray={circ}
            strokeDashoffset={offset}
            strokeLinecap="round"
            className="text-primary transition-all duration-300"
          />
        </svg>
        <span className="absolute inset-0 flex items-center justify-center font-mono text-[11px] font-semibold text-foreground">
          {value}
          {unit ?? ""}
        </span>
      </div>
      <span className="font-mono text-[9px] tracking-[0.14em] text-muted-foreground">{label}</span>
    </div>
  );
}

const MODES: Array<{ id: AnisMode; label: string; desc: string; icon: typeof AudioWaveform }> = [
  {
    id: "assistant",
    label: "1. Assistant & Voice",
    desc: "Chat, voice & everyday commands",
    icon: AudioWaveform,
  },
  {
    id: "studio",
    label: "2. AI Studio",
    desc: "Creative briefs, concepts & audio",
    icon: Aperture,
  },
  {
    id: "video",
    label: "3. Video Studio",
    desc: "Storyboard, timeline & SRT captions",
    icon: Film,
  },
  { id: "pc", label: "4. PC Control", desc: "Camera, 10 gestures & STOP", icon: Monitor },
  {
    id: "research",
    label: "5. Professor Mode",
    desc: "Tutor, math, flashcards & notes",
    icon: BookOpen,
  },
  {
    id: "dev",
    label: "6. Developer Lab",
    desc: "Diagnostics & honest capability status",
    icon: Code2,
  },
  {
    id: "productivity",
    label: "7. Productivity & Agents",
    desc: "20 agents, Pomodoro & habits",
    icon: ListChecks,
  },
  {
    id: "social",
    label: "8. Social & Comms",
    desc: "Drafts, previews & post approval",
    icon: Share2,
  },
  {
    id: "settings",
    label: "9. System & Security",
    desc: "Approvals, faces, voice & doctor",
    icon: SlidersHorizontal,
  },
];

const OPTIONAL_ICONS: Record<string, typeof Bot> = {
  hq: Bot,
  vault: Database,
  automation: Workflow,
  travel: Map,
  news: Newspaper,
  study: GraduationCap,
  toolbox: Wrench,
};

export function SystemSidebar({
  telemetry,
  mode,
  optionalModesEnabled,
  onSelectMode,
  onExportData,
}: SystemSidebarProps) {
  const visibleModes = [
    ...MODES,
    ...(optionalModesEnabled
      ? OPTIONAL_MODES.map((m) => ({
          id: m.id,
          label: m.label,
          desc:
            m.id === "hq"
              ? "10 leaders · 100 workers · live job queue"
              : m.id === "vault"
                ? "Search task memory, artifacts & notes"
                : m.id === "travel"
                  ? "OSM routes, weather, official booking links"
                  : m.id === "news"
                    ? "RSS briefing + pending tasks"
                    : "Owner-approved automation sequences",
          icon: OPTIONAL_ICONS[m.id] ?? Bot,
        }))
      : []),
  ];
  return (
    <aside className="flex flex-col gap-3">
      <section className="hud-card p-3.5">
        <div className="hud-label mb-3">SYSTEM</div>
        <div className="mb-3 grid grid-cols-3 gap-2">
          <RadialGauge value={telemetry.memoryPercent} label="MEMORY" unit="%" />
          <RadialGauge value={telemetry.batteryPercent} label="BATTERY" unit="%" />
          <RadialGauge value={Math.min(100, telemetry.fps)} label="FPS" />
        </div>
        <dl className="space-y-1.5 font-mono text-[11px]">
          <div className="flex justify-between">
            <dt className="text-muted-foreground">CPU CORES</dt>
            <dd className="text-foreground">{telemetry.cpuCores}</dd>
          </div>
          <div className="flex justify-between">
            <dt className="text-muted-foreground">DEVICE RAM</dt>
            <dd className="text-foreground">{telemetry.deviceRam}</dd>
          </div>
          <div className="flex justify-between">
            <dt className="text-muted-foreground">NETWORK</dt>
            <dd className="text-foreground">{telemetry.network}</dd>
          </div>
          <div className="flex justify-between">
            <dt className="text-muted-foreground">POWER</dt>
            <dd className="text-foreground">{telemetry.power}</dd>
          </div>
        </dl>
      </section>

      <section className="hud-card p-3.5">
        <div className="mb-1 flex items-center justify-between">
          <span className="hud-label">CORE HOLOGRAM</span>
          <Accessibility className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
        </div>
        <CoreHologramPreview />
        <Link
          to="/hologram"
          className="mt-1 block text-center font-mono text-[11px] tracking-[0.16em] text-primary transition-opacity hover:opacity-80"
        >
          OPEN HOLOGRAM SUIT →
        </Link>
      </section>

      <section className="hud-card flex flex-1 flex-col p-3.5">
        <div className="hud-label mb-2">{visibleModes.length} OPERATING MODES</div>
        <nav
          className="hud-scroll flex max-h-[340px] flex-col gap-1 overflow-y-auto pr-0.5"
          aria-label="ANIS modes"
        >
          {visibleModes.map((item) => {
            const Icon = item.icon;
            const active = mode === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectMode(item.id)}
                className={`flex items-start gap-2 rounded-md px-2 py-1.5 text-left transition-colors ${
                  active
                    ? "border border-primary/40 bg-accent text-accent-foreground"
                    : "border border-transparent text-foreground/85 hover:bg-secondary/60"
                }`}
              >
                <Icon
                  className={`mt-0.5 h-4 w-4 shrink-0 ${active ? "text-primary" : "text-muted-foreground"}`}
                />
                <span className="min-w-0">
                  <span className="block truncate text-xs font-medium">{item.label}</span>
                  <span className="block truncate text-[10px] text-muted-foreground">
                    {item.desc}
                  </span>
                </span>
              </button>
            );
          })}
        </nav>
        <div className="mt-3 border-t border-border pt-2.5">
          <button
            type="button"
            onClick={onExportData}
            className="flex w-full items-center gap-2 rounded-md px-2.5 py-1.5 text-xs text-muted-foreground transition-colors hover:bg-secondary/60 hover:text-foreground"
          >
            <Download className="h-3.5 w-3.5" />
            <span>Export my data</span>
          </button>
        </div>
      </section>
    </aside>
  );
}
