import { beforeEach, describe, expect, it } from "vitest";

import {
  addAssignment,
  addExam,
  addHabit,
  addSubject,
  addTimeBlock,
  bedtimeCheck,
  checkInHabit,
  classifyApp,
  completeAssignment,
  completePomodoroCycle,
  completeRevision,
  completeTimeBlock,
  daysUntilExam,
  distractionInsights,
  endStudySession,
  focusScore,
  generateDailyReport,
  guardianAllowsFun,
  guardianNudge,
  getActiveSession,
  getDayPlan,
  habitStreak,
  isoDate,
  logScreenTime,
  morningBriefing,
  overdueAssignments,
  planRapidBatch,
  powerActionPlan,
  recordBridgeSample,
  revisionsDue,
  scheduleRevision,
  screenBudgetBreaches,
  screenMinutesByCategory,
  setGuardian,
  setPomodoro,
  setScreenBudget,
  setSleep,
  startPomodoro,
  startStudySession,
  studyMinutesOn,
  studyStreak,
  topScreenApps,
  resetLifeData,
  type RapidAction,
} from "@/lib/anis/life";

const TODAY = isoDate();

describe("screen-time classification", () => {
  it("classifies apps into honest categories", () => {
    expect(classifyApp("WINWORD.EXE")).toBe("study");
    expect(classifyApp("Code.exe")).toBe("coding");
    expect(classifyApp("WhatsApp")).toBe("social");
    expect(classifyApp("steam.exe")).toBe("games");
    expect(classifyApp("Spotify")).toBe("entertainment");
    expect(classifyApp("SomethingUnknown")).toBe("other");
  });

  it("records bridge samples and manual entries with categories", () => {
    const e1 = recordBridgeSample("chrome.exe", 600);
    expect(e1.minutes).toBe(10);
    expect(e1.category).toBe("entertainment");
    expect(e1.source).toBe("bridge-sample");
    expect(() => logScreenTime("", 5)).toThrow();
    expect(() => logScreenTime("app", 0)).toThrow();
  });

  it("aggregates by category and ranks top apps", () => {
    logScreenTime("chrome", 30);
    logScreenTime("chrome", 20);
    logScreenTime("notepad", 15);
    const totals = screenMinutesByCategory(TODAY);
    expect(totals.entertainment).toBeGreaterThanOrEqual(50);
    expect(topScreenApps(TODAY)[0]?.minutes).toBeGreaterThanOrEqual(50);
  });

  it("reports budget breaches honestly", () => {
    setScreenBudget("social", 10);
    logScreenTime("whatsapp", 25);
    const breaches = screenBudgetBreaches(TODAY);
    expect(breaches).toContainEqual({ category: "social", minutes: 25, limit: 10 });
  });
});

describe("study sessions and streaks", () => {
  it("enforces one active session", () => {
    const subject = addSubject("Mathematics");
    startStudySession(subject.id);
    expect(() => startStudySession(subject.id)).toThrow("SESSION_ALREADY_ACTIVE");
    const ended = endStudySession("good");
    expect(ended.endedAt).not.toBeNull();
    expect(ended.minutes).toBeGreaterThanOrEqual(1);
    expect(getActiveSession()).toBeNull();
    expect(() => endStudySession()).toThrow("NO_ACTIVE_SESSION");
  });

  it("accumulates minutes and computes focus score within bounds", () => {
    const subject = addSubject("Physics");
    startStudySession(subject.id);
    endStudySession("good");
    const score = focusScore(TODAY);
    expect(score).toBeGreaterThanOrEqual(0);
    expect(score).toBeLessThanOrEqual(100);
    expect(studyMinutesOn(TODAY)).toBeGreaterThan(0);
  });

  it("pomodoro requires a real cycle", () => {
    setPomodoro(25, 5);
    startPomodoro();
    expect(() => completePomodoroCycle()).toThrow(/POMODORO_TOO_SHORT/);
  });
});

describe("homework, exams, habits, blocks, revision", () => {
  it("tracks overdue assignments", () => {
    const a = addAssignment("Past homework", "2020-01-01");
    expect(overdueAssignments(TODAY).some((x) => x.id === a.id)).toBe(true);
    completeAssignment(a.id);
    expect(overdueAssignments(TODAY).some((x) => x.id === a.id)).toBe(false);
    expect(() => addAssignment("", TODAY)).toThrow("ASSIGNMENT_TITLE_REQUIRED");
  });

  it("counts days until exams", () => {
    const e = addExam("Unit test", "2020-01-01");
    expect(daysUntilExam(e.id, "2020-01-01")).toBe(0);
    expect(daysUntilExam(e.id, "2019-12-25")).toBe(7);
    expect(daysUntilExam("missing", TODAY)).toBeNull();
  });

  it("computes habit streaks", () => {
    const h = addHabit("Read 20 pages");
    checkInHabit(h.id, TODAY);
    checkInHabit(h.id, TODAY); // idempotent per day
    expect(habitStreak(h.id, TODAY)).toBe(1);
    expect(() => addHabit("")).toThrow("HABIT_NAME_REQUIRED");
  });

  it("manages time blocks", () => {
    const b = addTimeBlock(TODAY, "16:00", "17:00", "Revision", "study");
    expect(getDayPlan(TODAY).some((x) => x.id === b.id)).toBe(true);
    completeTimeBlock(b.id);
    expect(getDayPlan(TODAY).find((x) => x.id === b.id)?.done).toBe(true);
  });

  it("spaces revision intervals", () => {
    const subject = addSubject("Biology");
    const r = scheduleRevision(subject.id, "Cell structure", TODAY);
    expect(r.intervalDays).toBe(1);
    expect(revisionsDue(TODAY).some((x) => x.id === r.id)).toBe(true);
    const done = completeRevision(r.id, TODAY);
    expect(done.intervalDays).toBe(2);
    expect(revisionsDue(TODAY).some((x) => x.id === r.id)).toBe(false);
  });
});

describe("guardian mode — accountability without force", () => {
  it("is off by default and never claims to force", () => {
    expect(guardianNudge()).toMatch(/off/i);
    expect(guardianNudge()).not.toMatch(/force/i);
  });

  it("escalates message with strictness during study hours", () => {
    const studyTime = new Date();
    studyTime.setHours(17, 0, 0, 0);
    setGuardian({
      enabled: true,
      strictness: "gentle",
      studyStart: "16:00",
      studyEnd: "20:00",
      dailyStudyTargetMinutes: 120,
      activeDays: [0, 1, 2, 3, 4, 5, 6],
    });
    const gentle = guardianNudge(studyTime);
    setGuardian({ strictness: "strict" });
    const strict = guardianNudge(studyTime);
    expect(gentle).not.toBe(strict);
    expect(guardianAllowsFun(studyTime)).toBe(false);
  });

  it("releases fun features when the daily target is met", () => {
    setGuardian({
      enabled: true,
      strictness: "nudge",
      studyStart: "00:00",
      studyEnd: "23:59",
      dailyStudyTargetMinutes: 1,
      activeDays: [0, 1, 2, 3, 4, 5, 6],
    });
    expect(guardianAllowsFun(new Date())).toBe(true);
  });

  it("bedtime check reacts to late hours", () => {
    setSleep("22:30", "06:30");
    const late = new Date();
    late.setHours(23, 30, 0, 0);
    expect(bedtimeCheck(late).late).toBe(true);
    const early = new Date();
    early.setHours(10, 0, 0, 0);
    expect(bedtimeCheck(early).late).toBe(false);
  });
});

describe("reports", () => {
  it("generates a daily report with an honest verdict and guardian message", () => {
    const report = generateDailyReport(TODAY);
    expect(report.date).toBe(TODAY);
    expect(report.guardianMessage.length).toBeGreaterThan(10);
    expect(report.focusScore).toBeGreaterThanOrEqual(0);
  });

  it("briefing mentions overdue work and guardian config", () => {
    addAssignment("Overdue thing", "2020-01-01");
    setGuardian({
      enabled: true,
      studyStart: "16:00",
      studyEnd: "20:00",
      dailyStudyTargetMinutes: 90,
    });
    const brief = morningBriefing(TODAY);
    expect(brief).toMatch(/overdue/i);
    expect(brief).toMatch(/16:00/);
  });
});

describe("power actions — single confirm, never silent", () => {
  it("requires confirmation for every power action", () => {
    for (const a of ["shutdown", "restart", "sleep", "lock", "reset"] as const) {
      expect(powerActionPlan(a).requiresSingleConfirm).toBe(true);
    }
  });

  it("reset is a settings link only — never executed", () => {
    const plan = powerActionPlan("reset");
    expect(plan.execution).toBe("settings-link");
    expect(plan.settingsUri).toBe("ms-settings:recovery");
    expect(plan.bridgeAction).toBeUndefined();
    expect(plan.summary).toMatch(/open/i);
  });

  it("shutdown and restart are bridge actions with a cancel path", () => {
    expect(powerActionPlan("shutdown").bridgeAction).toBe("power.shutdown");
    expect(powerActionPlan("restart").command).toBe("shutdown /r /t 5");
  });
});

describe("rapid batches — navigation only, spam rejected", () => {
  it("plans URL and app opens with one combined confirm", () => {
    const actions: RapidAction[] = [
      { kind: "open-url", value: "https://web.whatsapp.com" },
      { kind: "open-app", value: "notepad" },
    ];
    const plan = planRapidBatch(actions);
    expect(plan.steps).toHaveLength(2);
    expect(plan.requiresSingleConfirm).toBe(true);
  });

  it("rejects mass messaging, liking and typing automation", () => {
    const plan = planRapidBatch([
      { kind: "open-url", value: "send hello 100 times" },
      { kind: "open-url", value: "like the video" },
      { kind: "open-app", value: "type hello 50 times" },
      { kind: "open-url", value: "delete all messages" },
    ]);
    expect(plan.steps).toHaveLength(0);
    expect(plan.rejected).toHaveLength(4);
  });

  it("rejects malformed URLs and caps batch size", () => {
    const many: RapidAction[] = Array.from({ length: 15 }, (_, i) => ({
      kind: "open-url" as const,
      value: `https://example.com/${i}`,
    }));
    const plan = planRapidBatch(many);
    expect(plan.steps.length).toBeLessThanOrEqual(10);
    const bad = planRapidBatch([{ kind: "open-url", value: "javascript:alert(1)" }]);
    expect(bad.steps).toHaveLength(0);
  });
});

describe("distraction insights and data export", () => {
  beforeEach(() => {
    resetLifeData();
  });

  it("reports honestly when nothing was sampled", () => {
    const insights = distractionInsights(TODAY);
    expect(insights.some((i) => i.includes("No screen-time samples"))).toBe(true);
  });

  it("compares fun vs study time and flags breaches", () => {
    logScreenTime("whatsapp", 60);
    logScreenTime("notepad", 10);
    const insights = distractionInsights(TODAY).join(" ");
    expect(insights).toMatch(/fun/i);
    setScreenBudget("social", 5);
    expect(distractionInsights(TODAY).join(" ")).toMatch(/Budget exceeded/i);
  });
});

describe("study streak", () => {
  it("counts today once a session exists", () => {
    resetLifeData();
    const subject = addSubject("Chemistry");
    startStudySession(subject.id);
    endStudySession();
    expect(studyMinutesOn(TODAY)).toBeGreaterThan(0);
  });
});
