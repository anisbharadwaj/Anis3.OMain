// ANIS 3.0 — Interface & experience kit.
// Implements features 57–60: the theme engine, the Ctrl+K command palette
// registry, the workflow recorder and the HUD quality auto-tuner.

import type { MemoryStore } from "./productivity";

// ---------------------------------------------------------------------------
// 57. Theme engine
// ---------------------------------------------------------------------------

export type ThemePreset = "royal-violet" | "neon-cyan" | "graphite";
export type Density = "compact" | "normal" | "expanded";

export interface ThemeSettings {
  preset: ThemePreset;
  accent: string;
  highContrast: boolean;
  density: Density;
}

export interface ThemeTokens {
  background: string;
  surface: string;
  surfaceRaised: string;
  text: string;
  textMuted: string;
  accent: string;
  accentText: string;
  border: string;
  danger: string;
  success: string;
  warning: string;
  spacingUnit: number;
  radius: number;
}

export const THEME_PRESETS: Record<ThemePreset, Omit<ThemeSettings, "accent" | "highContrast" | "density">> = {
  "royal-violet": { preset: "royal-violet" },
  "neon-cyan": { preset: "neon-cyan" },
  graphite: { preset: "graphite" },
};

export const DEFAULT_THEME: ThemeSettings = {
  preset: "royal-violet",
  accent: "#7c5cff",
  highContrast: false,
  density: "normal",
};

const PRESET_TOKENS: Record<ThemePreset, ThemeTokens> = {
  "royal-violet": {
    background: "#0b0a17",
    surface: "#151329",
    surfaceRaised: "#1e1b3a",
    text: "#eef0ff",
    textMuted: "#a3a0c8",
    accent: "#7c5cff",
    accentText: "#ffffff",
    border: "#2c2854",
    danger: "#ff6b81",
    success: "#4ade80",
    warning: "#fbbf24",
    spacingUnit: 4,
    radius: 12,
  },
  "neon-cyan": {
    background: "#04131a",
    surface: "#08202b",
    surfaceRaised: "#0d2f3f",
    text: "#e6fbff",
    textMuted: "#8fb8c4",
    accent: "#22d3ee",
    accentText: "#03181f",
    border: "#14414f",
    danger: "#fb7185",
    success: "#2dd4bf",
    warning: "#facc15",
    spacingUnit: 4,
    radius: 10,
  },
  graphite: {
    background: "#101113",
    surface: "#191b1f",
    surfaceRaised: "#22252b",
    text: "#f2f3f5",
    textMuted: "#9aa0aa",
    accent: "#6b7280",
    accentText: "#ffffff",
    border: "#2c3038",
    danger: "#ef4444",
    success: "#22c55e",
    warning: "#eab308",
    spacingUnit: 4,
    radius: 8,
  },
};

const HIGH_CONTRAST_OVERRIDES: Partial<ThemeTokens> = {
  background: "#000000",
  surface: "#0a0a0a",
  surfaceRaised: "#141414",
  text: "#ffffff",
  textMuted: "#e0e0e0",
  border: "#ffffff",
};

const DENSITY_SPACING: Record<Density, number> = {
  compact: 3,
  normal: 4,
  expanded: 6,
};

export function resolveTheme(settings: ThemeSettings): ThemeTokens {
  const base = PRESET_TOKENS[settings.preset] ?? PRESET_TOKENS["royal-violet"];
  const tokens: ThemeTokens = {
    ...base,
    accent: settings.accent || base.accent,
    spacingUnit: DENSITY_SPACING[settings.density],
  };
  if (settings.highContrast) Object.assign(tokens, HIGH_CONTRAST_OVERRIDES);
  return tokens;
}

export function themeCssVariables(tokens: ThemeTokens): Record<string, string> {
  return {
    "--anis-bg": tokens.background,
    "--anis-surface": tokens.surface,
    "--anis-surface-raised": tokens.surfaceRaised,
    "--anis-text": tokens.text,
    "--anis-text-muted": tokens.textMuted,
    "--anis-accent": tokens.accent,
    "--anis-accent-text": tokens.accentText,
    "--anis-border": tokens.border,
    "--anis-danger": tokens.danger,
    "--anis-success": tokens.success,
    "--anis-warning": tokens.warning,
    "--anis-space": `${tokens.spacingUnit}px`,
    "--anis-radius": `${tokens.radius}px`,
  };
}

export function loadTheme(store: MemoryStore): ThemeSettings {
  return store.read<ThemeSettings>("theme") ?? { ...DEFAULT_THEME };
}

export function saveTheme(store: MemoryStore, settings: ThemeSettings): ThemeSettings {
  store.write("theme", settings);
  return settings;
}

// ---------------------------------------------------------------------------
// 58. Command palette
// ---------------------------------------------------------------------------

export interface CommandAction {
  id: string;
  title: string;
  group: string;
  keywords: string[];
  /** Shortcut hint, e.g. "Ctrl+K". */
  shortcut?: string;
  /** Disabled actions are shown but cannot be run. */
  disabledReason?: string;
}

export interface CommandResult extends CommandAction {
  score: number;
}

export function registerCommand(store: MemoryStore, command: CommandAction): CommandAction {
  const all = store.read<CommandAction[]>("commands") ?? [];
  const existing = all.findIndex((c) => c.id === command.id);
  if (existing >= 0) {
    const next = [...all];
    next[existing] = command;
    store.write("commands", next);
    return command;
  }
  store.write("commands", [...all, command]);
  return command;
}

export function listCommands(store: MemoryStore): CommandAction[] {
  return store.read<CommandAction[]>("commands") ?? [];
}

/** Fuzzy match: exact > prefix > substring > subsequence. */
export function matchCommands(
  commands: CommandAction[],
  query: string,
  limit = 12,
): CommandResult[] {
  const q = query.trim().toLowerCase();
  if (!q) {
    return commands.slice(0, limit).map((c) => ({ ...c, score: 0 }));
  }
  const scored: CommandResult[] = [];
  for (const command of commands) {
    const haystack = `${command.title} ${command.group} ${command.keywords.join(" ")}`.toLowerCase();
    let score = 0;
    if (command.title.toLowerCase() === q) score = 100;
    else if (command.title.toLowerCase().startsWith(q)) score = 80;
    else if (haystack.includes(q)) score = 60;
    else if (subsequence(haystack, q)) score = 30;
    else continue;
    if (command.disabledReason) score -= 5;
    scored.push({ ...command, score });
  }
  return scored.sort((a, b) => b.score - a.score).slice(0, limit);
}

function subsequence(text: string, query: string): boolean {
  let i = 0;
  for (const ch of query) {
    i = text.indexOf(ch, i);
    if (i === -1) return false;
    i += 1;
  }
  return true;
}

// ---------------------------------------------------------------------------
// 59. Workflow recorder
// ---------------------------------------------------------------------------

export interface WorkflowStep {
  id: string;
  action: string;
  params: Record<string, unknown>;
  /** Each step needs its own approval when the workflow is replayed. */
  requiresApproval: boolean;
  executed: boolean;
}

export interface Workflow {
  id: string;
  name: string;
  steps: WorkflowStep[];
  /** Bounded loops: the workflow never repeats more than this many times. */
  maxLoops: number;
  createdAt: string;
}

export function recordWorkflow(
  store: MemoryStore,
  input: { name: string; steps: Array<{ action: string; params?: Record<string, unknown> }> },
  now: Date,
): Workflow {
  const workflow: Workflow = {
    id: `wf_${now.getTime().toString(36)}`,
    name: input.name.trim(),
    steps: input.steps.map((s, i) => ({
      id: `ws_${i}`,
      action: s.action,
      params: s.params ?? {},
      requiresApproval: true,
      executed: false,
    })),
    maxLoops: 1,
    createdAt: now.toISOString(),
  };
  const all = store.read<Workflow[]>("workflows") ?? [];
  store.write("workflows", [...all, workflow]);
  return workflow;
}

export interface ReplayOutcome {
  workflowId: string;
  executedSteps: string[];
  pendingApproval: { stepId: string; action: string } | null;
  finished: boolean;
}

export function replayWorkflow(
  workflow: Workflow,
  approveStep: (step: WorkflowStep) => boolean,
): ReplayOutcome {
  const executed: string[] = [];
  for (const step of workflow.steps) {
    if (step.requiresApproval) {
      const approved = approveStep(step);
      if (!approved) {
        return {
          workflowId: workflow.id,
          executedSteps: executed,
          pendingApproval: { stepId: step.id, action: step.action },
          finished: false,
        };
      }
    }
    executed.push(step.id);
  }
  return {
    workflowId: workflow.id,
    executedSteps: executed,
    pendingApproval: null,
    finished: true,
  };
}

// ---------------------------------------------------------------------------
// 60. HUD quality auto-tuner
// ---------------------------------------------------------------------------

export type HudQuality = "low" | "balanced" | "high" | "cinematic";

export const HUD_QUALITY_ORDER: HudQuality[] = ["low", "balanced", "high", "cinematic"];

/** Frame samples must be measured — the tuner never invents them. */
export interface FrameSample {
  at: number;
  fps: number;
}

export interface HudTuneResult {
  quality: HudQuality;
  measuredFps: number | null;
  changed: boolean;
  reason: string;
}

export function measureFps(samples: FrameSample[], windowMs = 2000): number | null {
  if (samples.length < 2) return null;
  const sorted = [...samples].sort((a, b) => a.at - b.at);
  const cutoff = sorted[sorted.length - 1]!.at - windowMs;
  const inWindow = sorted.filter((s) => s.at >= cutoff);
  if (inWindow.length < 2) return null;
  const elapsed = inWindow[inWindow.length - 1]!.at - inWindow[0]!.at;
  if (elapsed <= 0) return null;
  const totalFrames = inWindow.reduce((sum, s) => sum + s.fps, 0);
  return Math.round((totalFrames / inWindow.length) * 10) / 10;
}

export function tuneHudQuality(
  current: HudQuality,
  samples: FrameSample[],
  options: { windowMs?: number; minSamples?: number } = {},
): HudTuneResult {
  const minSamples = options.minSamples ?? 5;
  if (samples.length < minSamples) {
    return {
      quality: current,
      measuredFps: null,
      changed: false,
      reason: "Not enough measured frames yet — the HUD tier is unchanged.",
    };
  }
  const fps = measureFps(samples, options.windowMs ?? 2000);
  if (fps === null) {
    return {
      quality: current,
      measuredFps: null,
      changed: false,
      reason: "Frame rate could not be measured — the HUD tier is unchanged.",
    };
  }
  const index = HUD_QUALITY_ORDER.indexOf(current);
  let target = index;
  if (fps < 24) target = 0;
  else if (fps < 40) target = Math.min(index, 1);
  else if (fps < 55) target = Math.min(index, 2);
  else target = Math.min(index, 3);
  const quality = HUD_QUALITY_ORDER[target]!;
  return {
    quality,
    measuredFps: fps,
    changed: quality !== current,
    reason:
      quality !== current
        ? `Measured ${fps} FPS — the HUD tier moved to ${quality}.`
        : `Measured ${fps} FPS — the HUD tier stays at ${current}.`,
  };
}
