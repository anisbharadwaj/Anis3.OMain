// Tests for the Focus Guardian pure logic (timer state machine + guardian voice).

import {
  abortSession,
  appendHistory,
  clampFocusConfig,
  createFocusState,
  dailyGoalMet,
  DEFAULT_FOCUS_CONFIG,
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
  type FocusHistoryEntry,
} from "@/lib/anis/focus";

const MIN = 60_000;

describe("focus timer state machine", () => {
  const cfg = { focusMinutes: 25, breakMinutes: 5, dailyGoalSessions: 4, strictMode: true };
  const t0 = Date.UTC(2026, 11, 1, 10, 0, 0);

  it("starts a focus session ending exactly focusMinutes later", () => {
    const s = startFocusSession(createFocusState(t0), cfg, t0);
    expect(s.phase).toBe("focus");
    expect(s.phaseEndsAt).toBe(t0 + 25 * MIN);
    expect(remainingMs(s, t0 + 10 * MIN)).toBe(15 * MIN);
  });

  it("completing focus counts a session and auto-starts the break", () => {
    const s = startFocusSession(createFocusState(t0), cfg, t0);
    const r = tickFocus(s, cfg, t0 + 25 * MIN + 1);
    expect(r.completed).toBe("focus");
    expect(r.state.phase).toBe("break");
    expect(r.state.sessionsToday).toBe(1);
    expect(r.state.phaseEndsAt).toBe(t0 + 25 * MIN + 1 + 5 * MIN);
  });

  it("completing break returns to idle without counting a session", () => {
    const s = startFocusSession(createFocusState(t0), cfg, t0);
    const afterFocus = tickFocus(s, cfg, t0 + 25 * MIN + 1).state;
    const r = tickFocus(afterFocus, cfg, t0 + 30 * MIN + 2);
    expect(r.completed).toBe("break");
    expect(r.state.phase).toBe("idle");
    expect(r.state.sessionsToday).toBe(1);
  });

  it("does not double-count when ticked repeatedly after completion", () => {
    const s = startFocusSession(createFocusState(t0), cfg, t0);
    const r1 = tickFocus(s, cfg, t0 + 26 * MIN);
    const r2 = tickFocus(r1.state, cfg, t0 + 40 * MIN);
    expect(r1.state.sessionsToday).toBe(1);
    expect(r2.state.sessionsToday).toBe(1);
  });

  it("pause holds the remaining time and resume reschedules the end", () => {
    const s = startFocusSession(createFocusState(t0), cfg, t0);
    const paused = pauseSession(s, t0 + 10 * MIN);
    expect(paused.pausedRemainingMs).toBe(15 * MIN);
    expect(remainingMs(paused, t0 + 20 * MIN)).toBe(15 * MIN);
    const resumed = resumeSession(paused, t0 + 20 * MIN);
    expect(resumed.pausedRemainingMs).toBeNull();
    expect(resumed.phaseEndsAt).toBe(t0 + 20 * MIN + 15 * MIN);
  });

  it("abort returns to idle without counting a session", () => {
    const s = startFocusSession(createFocusState(t0), cfg, t0);
    const a = abortSession(s);
    expect(a.phase).toBe("idle");
    expect(a.phaseEndsAt).toBeNull();
    expect(a.sessionsToday).toBe(0);
  });

  it("rolling over to a new day resets the daily counter", () => {
    const s = {
      ...createFocusState(t0),
      sessionsToday: 3,
      phase: "focus" as const,
      phaseEndsAt: t0 + 1000,
    };
    const nextDay = rolloverDay(s, t0 + 24 * 60 * MIN);
    expect(nextDay.sessionsToday).toBe(0);
    expect(nextDay.dayKey).toBe(todayKey(new Date(t0 + 24 * 60 * MIN)));
  });

  it("progressRatio stays within 0..1", () => {
    const s = startFocusSession(createFocusState(t0), cfg, t0);
    expect(progressRatio(s, cfg, t0)).toBe(0);
    expect(progressRatio(s, cfg, t0 + 10 * MIN)).toBeCloseTo(0.4, 5);
    expect(progressRatio(s, cfg, t0 + 30 * MIN)).toBe(1);
    expect(progressRatio(createFocusState(t0), cfg, t0)).toBe(0);
  });

  it("clamps config to sane bounds", () => {
    const c = clampFocusConfig({
      focusMinutes: 0,
      breakMinutes: 999,
      dailyGoalSessions: -3,
      strictMode: false,
    });
    expect(c.focusMinutes).toBe(5);
    expect(c.breakMinutes).toBe(60);
    expect(c.dailyGoalSessions).toBe(1);
    expect(clampFocusConfig(DEFAULT_FOCUS_CONFIG)).toEqual(DEFAULT_FOCUS_CONFIG);
  });

  it("formats the clock as mm:ss", () => {
    expect(formatClock(25 * MIN)).toBe("25:00");
    expect(formatClock(65_500)).toBe("01:06");
    expect(formatClock(0)).toBe("00:00");
  });
});

describe("focus history and guardian voice", () => {
  it("records one entry per day and accumulates sessions", () => {
    let h: FocusHistoryEntry[] = [];
    h = appendHistory(h, "2026-12-01", 25);
    h = appendHistory(h, "2026-12-01", 25);
    h = appendHistory(h, "2026-12-02", 50);
    expect(h).toHaveLength(2);
    expect(sessionsOn(h, "2026-12-01")).toBe(2);
    expect(sessionsOn(h, "2026-12-03")).toBe(0);
    const d1 = h.find((x) => x.dayKey === "2026-12-01");
    expect(d1?.focusMinutes).toBe(50);
  });

  it("goal is met only at or above the configured count", () => {
    const cfg = { focusMinutes: 25, breakMinutes: 5, dailyGoalSessions: 3, strictMode: true };
    const s = { ...createFocusState(), sessionsToday: 3 };
    expect(dailyGoalMet(s, cfg)).toBe(true);
    expect(dailyGoalMet({ ...s, sessionsToday: 2 }, cfg)).toBe(false);
  });

  it("strict mode uses firmer guardian lines than calm mode", () => {
    const strict = guardianLine("during", 0, true);
    const calm = guardianLine("during", 0, false);
    expect(strict).toMatch(/sir|Back to it|focus/i);
    expect(strict).not.toBe(calm);
    expect(guardianLine("completed", 1, true).length).toBeGreaterThan(0);
    expect(guardianLine("completed", 1, true)).not.toBe(guardianLine("completed", 1, false));
  });

  it("guardian line selection is deterministic and never empty", () => {
    for (let i = 0; i < 12; i++) {
      expect(guardianLine("during", i, true).length).toBeGreaterThan(0);
      expect(guardianLine("completed", i, false).length).toBeGreaterThan(0);
    }
    expect(guardianLine("during", 0, true)).toBe(guardianLine("during", 0, true));
  });

  it("startBreak is explicit and break completion needs no session", () => {
    const cfg = { focusMinutes: 25, breakMinutes: 5, dailyGoalSessions: 4, strictMode: true };
    const b = startBreak(createFocusState(), cfg, 1000);
    expect(b.phase).toBe("break");
    expect(b.sessionsToday).toBe(0);
  });
});
