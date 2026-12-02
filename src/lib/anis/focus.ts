// ANIS 3.0 — Focus Guardian: pure Pomodoro/study-enforcement logic.
// A deterministic timer state machine plus a strict-parent guardian voice.
// Everything runs locally: no cloud calls, no data leaves the device.
// Honest limit: strict mode changes ANIS's tone, reminders and session rules;
// it cannot lock the PC — that needs the local bridge and owner approval.

export interface FocusConfig {
  focusMinutes: number;
  breakMinutes: number;
  dailyGoalSessions: number;
  strictMode: boolean;
}

export const DEFAULT_FOCUS_CONFIG: FocusConfig = {
  focusMinutes: 25,
  breakMinutes: 5,
  dailyGoalSessions: 6,
  strictMode: true,
};

export type FocusPhase = "idle" | "focus" | "break";

export interface FocusState {
  phase: FocusPhase;
  phaseEndsAt: number | null;
  pausedRemainingMs: number | null;
  sessionsToday: number;
  dayKey: string;
}

export type FocusCompletion = "focus" | "break" | null;

export interface FocusHistoryEntry {
  dayKey: string;
  sessions: number;
  focusMinutes: number;
}

export const FOCUS_CONFIG_KEY = "anis3_focus_config";
export const FOCUS_STATE_KEY = "anis3_focus_state";
export const FOCUS_HISTORY_KEY = "anis3_focus_history";

export function todayKey(d: Date = new Date()): string {
  const y = d.getFullYear();
  const m = `${d.getMonth() + 1}`.padStart(2, "0");
  const day = `${d.getDate()}`.padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export function createFocusState(now: number = Date.now()): FocusState {
  return {
    phase: "idle",
    phaseEndsAt: null,
    pausedRemainingMs: null,
    sessionsToday: 0,
    dayKey: todayKey(new Date(now)),
  };
}

/** Resets the daily counter when the calendar day changes. */
export function rolloverDay(state: FocusState, now: number = Date.now()): FocusState {
  const key = todayKey(new Date(now));
  if (state.dayKey === key) return state;
  return { ...state, dayKey: key, sessionsToday: 0 };
}

export function clampFocusConfig(cfg: FocusConfig): FocusConfig {
  const clampMin = (v: number, lo: number, hi: number) =>
    Number.isFinite(v) ? Math.min(hi, Math.max(lo, Math.round(v))) : lo;
  return {
    focusMinutes: clampMin(cfg.focusMinutes, 5, 120),
    breakMinutes: clampMin(cfg.breakMinutes, 1, 60),
    dailyGoalSessions: clampMin(cfg.dailyGoalSessions, 1, 20),
    strictMode: cfg.strictMode,
  };
}

export function startFocusSession(state: FocusState, cfg: FocusConfig, now: number): FocusState {
  if (state.phase === "focus") return state;
  const rolled = rolloverDay(state, now);
  return {
    ...rolled,
    phase: "focus",
    phaseEndsAt: now + cfg.focusMinutes * 60_000,
    pausedRemainingMs: null,
  };
}

export function startBreak(state: FocusState, cfg: FocusConfig, now: number): FocusState {
  if (state.phase === "break") return state;
  return {
    ...state,
    phase: "break",
    phaseEndsAt: now + cfg.breakMinutes * 60_000,
    pausedRemainingMs: null,
  };
}

/**
 * Advances the timer. When a focus phase completes it counts the session and
 * auto-starts the break; when a break completes ANIS returns to idle so the
 * owner consciously begins the next session.
 */
export function tickFocus(
  state: FocusState,
  cfg: FocusConfig,
  now: number = Date.now(),
): { state: FocusState; completed: FocusCompletion } {
  if (state.phase === "idle" || state.phaseEndsAt === null || state.pausedRemainingMs !== null) {
    return { state: rolloverDay(state, now), completed: null };
  }
  if (now < state.phaseEndsAt) return { state: rolloverDay(state, now), completed: null };
  if (state.phase === "focus") {
    return {
      state: {
        ...rolloverDay(state, now),
        phase: "break",
        phaseEndsAt: now + cfg.breakMinutes * 60_000,
        sessionsToday: state.sessionsToday + 1,
      },
      completed: "focus",
    };
  }
  return {
    state: { ...rolloverDay(state, now), phase: "idle", phaseEndsAt: null },
    completed: "break",
  };
}

export function remainingMs(state: FocusState, now: number = Date.now()): number {
  if (state.phase === "idle") return 0;
  if (state.pausedRemainingMs !== null) return state.pausedRemainingMs;
  if (state.phaseEndsAt === null) return 0;
  return Math.max(0, state.phaseEndsAt - now);
}

/** 0..1 progress through the current phase (for the countdown ring). */
export function progressRatio(
  state: FocusState,
  cfg: FocusConfig,
  now: number = Date.now(),
): number {
  const total = state.phase === "focus" ? cfg.focusMinutes * 60_000 : cfg.breakMinutes * 60_000;
  if (state.phase === "idle") return 0;
  const left = remainingMs(state, now);
  return Math.min(1, Math.max(0, 1 - left / total));
}

export function pauseSession(state: FocusState, now: number = Date.now()): FocusState {
  if (state.phase === "idle" || state.pausedRemainingMs !== null) return state;
  return { ...state, pausedRemainingMs: remainingMs(state, now) };
}

export function resumeSession(state: FocusState, now: number = Date.now()): FocusState {
  if (state.pausedRemainingMs === null) return state;
  return {
    ...state,
    phaseEndsAt: now + state.pausedRemainingMs,
    pausedRemainingMs: null,
  };
}

export function abortSession(state: FocusState): FocusState {
  return { ...state, phase: "idle", phaseEndsAt: null, pausedRemainingMs: null };
}

export function formatClock(ms: number): string {
  const total = Math.ceil(ms / 1000);
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${`${m}`.padStart(2, "0")}:${`${s}`.padStart(2, "0")}`;
}

export function appendHistory(
  history: FocusHistoryEntry[],
  dayKey: string,
  focusMinutes: number,
): FocusHistoryEntry[] {
  const existing = history.find((h) => h.dayKey === dayKey);
  const next: FocusHistoryEntry = existing
    ? {
        ...existing,
        sessions: existing.sessions + 1,
        focusMinutes: existing.focusMinutes + focusMinutes,
      }
    : { dayKey, sessions: 1, focusMinutes };
  return [...history.filter((h) => h.dayKey !== dayKey), next].slice(-30);
}

export function sessionsOn(history: FocusHistoryEntry[], dayKey: string): number {
  return history.find((h) => h.dayKey === dayKey)?.sessions ?? 0;
}

export function dailyGoalMet(state: FocusState, cfg: FocusConfig): boolean {
  return state.sessionsToday >= cfg.dailyGoalSessions;
}

const STRICT_FOCUS_LINES = [
  "Sit back down, sir. The session is not finished.",
  "No phone, no excuses. Eyes on your work.",
  "I said focus. Future-you is watching.",
  "This is exactly why the timer exists. Back to it.",
  "One session at a time. You are not done yet.",
];

const CALM_FOCUS_LINES = [
  "You are doing great — keep going.",
  "Steady progress beats bursts. Stay with it.",
  "Deep breath. One page, one problem, one step.",
  "I am right here timing it with you.",
  "Almost there — finish strong.",
];

const STRICT_DONE_LINES = [
  "Session complete. Break started — hydrate, then return.",
  "Good. That is what discipline looks like. Short break now.",
  "One more session in the books. Do not stretch the break.",
];

const CALM_DONE_LINES = [
  "Session complete — well done! Take your break.",
  "Nice work, sir. Recharge for a moment.",
  "That is progress. Enjoy the short break.",
];

/** Deterministic guardian line — picks by session count so tests stay stable. */
export function guardianLine(
  kind: "during" | "completed",
  sessionsToday: number,
  strict: boolean,
): string {
  const bank =
    kind === "during"
      ? strict
        ? STRICT_FOCUS_LINES
        : CALM_FOCUS_LINES
      : strict
        ? STRICT_DONE_LINES
        : CALM_DONE_LINES;
  const idx = Math.abs(sessionsToday) % bank.length;
  const line = bank[idx];
  return line ?? bank[0] ?? "";
}
