// ANIS 3.0 — Focus Guardian panel: Pomodoro study enforcer with a strict-parent
// voice, daily goal, and a 7-day session history. Runs 100% locally.
// Honest limit: strict mode changes ANIS's tone, reminders and session rules;
// it cannot lock the PC — that needs the local bridge and owner approval.

import { useCallback, useEffect, useMemo, useState } from "react";
import { Pause, Play, RotateCcw, ShieldAlert, Square, Timer, TriangleAlert } from "lucide-react";
import {
  abortSession,
  appendHistory,
  clampFocusConfig,
  createFocusState,
  dailyGoalMet,
  DEFAULT_FOCUS_CONFIG,
  FOCUS_CONFIG_KEY,
  FOCUS_HISTORY_KEY,
  FOCUS_STATE_KEY,
  formatClock,
  guardianLine,
  pauseSession,
  progressRatio,
  remainingMs,
  resumeSession,
  rolloverDay,
  sessionsOn,
  startBreak,
  startFocusSession,
  tickFocus,
  todayKey,
  type FocusCompletion,
  type FocusConfig,
  type FocusHistoryEntry,
  type FocusState,
} from "@/lib/anis/focus";

function loadConfig(): FocusConfig {
  try {
    const raw = window.localStorage.getItem(FOCUS_CONFIG_KEY);
    if (!raw) return DEFAULT_FOCUS_CONFIG;
    const parsed = JSON.parse(raw) as Partial<FocusConfig>;
    return clampFocusConfig({ ...DEFAULT_FOCUS_CONFIG, ...parsed });
  } catch {
    return DEFAULT_FOCUS_CONFIG;
  }
}

function loadState(): FocusState {
  try {
    const raw = window.localStorage.getItem(FOCUS_STATE_KEY);
    if (!raw) return createFocusState();
    const parsed = JSON.parse(raw) as FocusState;
    return rolloverDay({ ...createFocusState(), ...parsed });
  } catch {
    return createFocusState();
  }
}

function loadHistory(): FocusHistoryEntry[] {
  try {
    const raw = window.localStorage.getItem(FOCUS_HISTORY_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as FocusHistoryEntry[];
    return Array.isArray(parsed) ? parsed.slice(-30) : [];
  } catch {
    return [];
  }
}

const RADIUS = 88;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

export function FocusPanel() {
  const [cfg, setCfg] = useState<FocusConfig>(loadConfig);
  const [state, setState] = useState<FocusState>(loadState);
  const [history, setHistory] = useState<FocusHistoryEntry[]>(loadHistory);
  const [now, setNow] = useState(() => Date.now());
  const [lastCompleted, setLastCompleted] = useState<FocusCompletion>(null);

  const saveConfig = (next: FocusConfig) => {
    const clamped = clampFocusConfig(next);
    setCfg(clamped);
    try {
      window.localStorage.setItem(FOCUS_CONFIG_KEY, JSON.stringify(clamped));
    } catch {
      /* storage unavailable */
    }
  };

  const persistState = useCallback((s: FocusState) => {
    setState(s);
    try {
      window.localStorage.setItem(FOCUS_STATE_KEY, JSON.stringify(s));
    } catch {
      /* storage unavailable */
    }
  }, []);

  const recordCompletedFocus = useCallback(
    (s: FocusState) => {
      setHistory((prev) => {
        const next = appendHistory(prev, s.dayKey, cfg.focusMinutes);
        try {
          window.localStorage.setItem(FOCUS_HISTORY_KEY, JSON.stringify(next));
        } catch {
          /* storage unavailable */
        }
        return next;
      });
    },
    [cfg.focusMinutes],
  );

  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(t);
  }, []);

  useEffect(() => {
    const r = tickFocus(state, cfg, now);
    if (r.completed) {
      setLastCompleted(r.completed);
      if (r.completed === "focus") recordCompletedFocus(r.state);
      if (typeof Notification !== "undefined" && Notification.permission === "granted") {
        new Notification(
          r.completed === "focus" ? "ANIS — focus session complete" : "ANIS — break over",
          {
            body: guardianLine("completed", r.state.sessionsToday, cfg.strictMode),
          },
        );
      }
    }
    if (r.state !== state) persistState(r.state);
  }, [now, state, cfg, persistState, recordCompletedFocus]);

  const remaining = remainingMs(state, now);
  const ratio = progressRatio(state, cfg, now);
  const goalMet = dailyGoalMet(state, cfg);
  const totalToday = Math.max(state.sessionsToday, sessionsOn(history, todayKey(new Date(now))));

  const last7 = useMemo(() => {
    const days: Array<{ key: string; label: string; sessions: number }> = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date(now - i * 86_400_000);
      const key = todayKey(d);
      days.push({
        key,
        label: ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"][d.getDay()] ?? "?",
        sessions: sessionsOn(history, key),
      });
    }
    return days;
  }, [history, now]);

  const maxSessions = Math.max(1, ...last7.map((d) => d.sessions));

  const requestNotify = async () => {
    if (typeof Notification === "undefined") return;
    if (Notification.permission === "default") await Notification.requestPermission();
  };

  return (
    <div className="space-y-4">
      <div className="hud-card p-4">
        <div className="flex items-center gap-2">
          <Timer className="h-4 w-4 text-primary" />
          <span className="hud-label">FOCUS GUARDIAN — STUDY ENFORCER</span>
        </div>
        <p className="mt-1 text-xs text-muted-foreground">
          Pomodoro sessions with a guardian voice. Strict mode = ANIS pushes like a parent: firm
          tone, no-escape reminders, honest session counts. Everything is local — ANIS cannot lock
          your PC without the local bridge and your explicit approval.
        </p>

        <div className="mt-3 flex flex-col items-center gap-4 sm:flex-row sm:items-center">
          <div className="relative h-[200px] w-[200px] shrink-0">
            <svg viewBox="0 0 200 200" className="h-full w-full -rotate-90">
              <circle
                cx="100"
                cy="100"
                r={RADIUS}
                className="fill-none stroke-border"
                strokeWidth="10"
              />
              <circle
                cx="100"
                cy="100"
                r={RADIUS}
                className={`fill-none transition-[stroke-dashoffset] duration-300 ${
                  state.phase === "break" ? "stroke-emerald-400" : "stroke-cyan-400"
                }`}
                strokeWidth="10"
                strokeLinecap="round"
                strokeDasharray={CIRCUMFERENCE}
                strokeDashoffset={CIRCUMFERENCE * (1 - ratio)}
              />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <span className="font-mono text-3xl font-bold text-foreground">
                {state.phase === "idle" ? "--:--" : formatClock(remaining)}
              </span>
              <span className="mt-0.5 font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
                {state.phase === "idle" ? "ready" : state.phase === "focus" ? "focus" : "break"}
              </span>
            </div>
          </div>

          <div className="flex-1 space-y-2">
            <div className="flex flex-wrap gap-2">
              {state.phase === "idle" && (
                <button
                  type="button"
                  onClick={() => {
                    void requestNotify();
                    persistState(startFocusSession(state, cfg, Date.now()));
                  }}
                  className="flex items-center gap-1.5 rounded-lg border border-cyan-500/40 bg-cyan-500/10 px-3 py-2 font-mono text-[11px] text-cyan-300 hover:bg-cyan-500/20"
                >
                  <Play className="h-3.5 w-3.5" /> START FOCUS ({cfg.focusMinutes} min)
                </button>
              )}
              {state.phase !== "idle" && state.pausedRemainingMs === null && (
                <button
                  type="button"
                  onClick={() => persistState(pauseSession(state, Date.now()))}
                  className="flex items-center gap-1.5 rounded-lg border border-border px-3 py-2 font-mono text-[11px] text-muted-foreground hover:bg-secondary"
                >
                  <Pause className="h-3.5 w-3.5" /> PAUSE
                </button>
              )}
              {state.phase !== "idle" && state.pausedRemainingMs === null && (
                <button
                  type="button"
                  onClick={() => persistState(abortSession(state))}
                  className="flex items-center gap-1.5 rounded-lg border border-rose-500/40 px-3 py-2 font-mono text-[11px] text-rose-300 hover:bg-rose-500/10"
                >
                  <Square className="h-3.5 w-3.5" /> ABORT
                </button>
              )}
              {state.phase === "idle" && (
                <button
                  type="button"
                  onClick={() => persistState(startBreak(state, cfg, Date.now()))}
                  className="flex items-center gap-1.5 rounded-lg border border-emerald-500/40 px-3 py-2 font-mono text-[11px] text-emerald-300 hover:bg-emerald-500/10"
                >
                  <RotateCcw className="h-3.5 w-3.5" /> TAKE BREAK NOW
                </button>
              )}
            </div>

            <div className="rounded-lg border border-border/60 bg-secondary/20 p-2.5">
              <div className="flex items-center gap-1.5 text-[11px] font-semibold text-foreground">
                {cfg.strictMode && <ShieldAlert className="h-3.5 w-3.5 text-amber-300" />}
                GUARDIAN
              </div>
              <p className="mt-0.5 text-[11px] text-muted-foreground">
                {lastCompleted === "focus"
                  ? guardianLine("completed", state.sessionsToday, cfg.strictMode)
                  : state.phase === "focus"
                    ? guardianLine("during", state.sessionsToday, cfg.strictMode)
                    : goalMet
                      ? "Daily goal met, sir. Anything more is extra credit."
                      : "Press START FOCUS when you are ready. I will keep the time."}
              </p>
            </div>

            <div>
              <div className="flex items-center justify-between text-[11px] text-muted-foreground">
                <span>
                  Sessions today: {state.sessionsToday} / {cfg.dailyGoalSessions}
                  {goalMet && <span className="ml-1 text-emerald-300">· GOAL MET</span>}
                </span>
                <span>{totalToday * cfg.focusMinutes} focus minutes logged today</span>
              </div>
              <div className="mt-1 h-2 overflow-hidden rounded-full bg-secondary">
                <div
                  className={`h-full rounded-full transition-all ${goalMet ? "bg-emerald-400" : "bg-cyan-400"}`}
                  style={{
                    width: `${Math.min(100, (state.sessionsToday / cfg.dailyGoalSessions) * 100)}%`,
                  }}
                />
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="hud-card p-4">
        <span className="hud-label">SESSION RULES</span>
        <div className="mt-2 grid gap-3 sm:grid-cols-4">
          <label className="text-[11px] text-muted-foreground" htmlFor="anis-focus-min">
            Focus minutes
            <input
              id="anis-focus-min"
              type="number"
              min={5}
              max={120}
              value={cfg.focusMinutes}
              onChange={(e) => saveConfig({ ...cfg, focusMinutes: Number(e.target.value) })}
              className="mt-1 w-full rounded border border-border bg-background px-2 py-1 font-mono text-foreground outline-none focus:ring-2 focus:ring-primary"
            />
          </label>
          <label className="text-[11px] text-muted-foreground" htmlFor="anis-break-min">
            Break minutes
            <input
              id="anis-break-min"
              type="number"
              min={1}
              max={60}
              value={cfg.breakMinutes}
              onChange={(e) => saveConfig({ ...cfg, breakMinutes: Number(e.target.value) })}
              className="mt-1 w-full rounded border border-border bg-background px-2 py-1 font-mono text-foreground outline-none focus:ring-2 focus:ring-primary"
            />
          </label>
          <label className="text-[11px] text-muted-foreground" htmlFor="anis-focus-goal">
            Daily goal (sessions)
            <input
              id="anis-focus-goal"
              type="number"
              min={1}
              max={20}
              value={cfg.dailyGoalSessions}
              onChange={(e) => saveConfig({ ...cfg, dailyGoalSessions: Number(e.target.value) })}
              className="mt-1 w-full rounded border border-border bg-background px-2 py-1 font-mono text-foreground outline-none focus:ring-2 focus:ring-primary"
            />
          </label>
          <label
            className="flex items-end gap-2 text-[11px] text-muted-foreground"
            htmlFor="anis-focus-strict"
          >
            <input
              id="anis-focus-strict"
              type="checkbox"
              checked={cfg.strictMode}
              onChange={(e) => saveConfig({ ...cfg, strictMode: e.target.checked })}
              className="mb-1.5"
            />
            <span className="mb-1">
              Strict-parent mode
              <span className="block text-[10px] text-amber-300/80">
                Firm tone · break discipline · no-nonsense reminders
              </span>
            </span>
          </label>
        </div>
      </div>

      <div className="hud-card p-4">
        <span className="hud-label">LAST 7 DAYS</span>
        <div className="mt-2 flex h-24 items-end gap-2">
          {last7.map((d) => (
            <div key={d.key} className="flex flex-1 flex-col items-center gap-1">
              <div
                className={`w-full rounded-t ${d.sessions > 0 ? "bg-cyan-400/70" : "bg-secondary/40"}`}
                style={{ height: `${Math.max(6, (d.sessions / maxSessions) * 72)}px` }}
                title={`${d.sessions} session(s)`}
              />
              <span className="font-mono text-[9px] text-muted-foreground">{d.label}</span>
              <span className="font-mono text-[9px] text-foreground">{d.sessions}</span>
            </div>
          ))}
        </div>
        <p className="mt-2 flex items-start gap-1 text-[10px] text-muted-foreground">
          <TriangleAlert className="mt-0.5 h-3 w-3 shrink-0 text-amber-300" />
          History is stored only in this browser (localStorage). Clearing site data clears it.
        </p>
      </div>
    </div>
  );
}
