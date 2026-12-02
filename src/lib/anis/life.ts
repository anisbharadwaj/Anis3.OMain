// ANIS 3.0 — Study & Life HQ: study routine, time management, screen-time
// analysis, guardian (accountability) mode, end-of-day reports and safe
// quick power actions.
//
// Honesty rules enforced here:
// - ANIS can remind, restrict its own fun features and report. It cannot
//   physically force the owner to study and never claims to.
// - Screen time is measured only from explicit samples (local bridge
//   foreground-window reads) or owner/manual device reports. Nothing is
//   silently monitored.
// - Power actions (shutdown/restart/sleep/lock) require ONE explicit
//   confirmation tap. "Reset PC" never executes — it only opens the
//   official Windows Recovery settings page.
// - Mass/multiplied messaging and automated liking are not provided:
//   they violate platform terms and risk account bans. ANIS offers
//   drafted messages with one approved send instead.

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export type ScreenCategory = "study" | "coding" | "social" | "entertainment" | "games" | "other";

export interface Subject {
  id: string;
  name: string;
  color: string;
  weeklyTargetMinutes: number;
  createdAt: string;
}

export interface ClassPeriod {
  id: string;
  day: number; // 0=Sun .. 6=Sat
  start: string; // "09:00"
  end: string;
  subjectId: string;
}

export interface StudySession {
  id: string;
  subjectId: string;
  startedAt: string;
  endedAt: string | null;
  minutes: number;
  focus: "good" | "ok" | "distracted" | null;
}

export interface Assignment {
  id: string;
  title: string;
  subjectId: string | null;
  due: string; // ISO date (yyyy-mm-dd)
  done: boolean;
  doneAt: string | null;
}

export interface Exam {
  id: string;
  title: string;
  subjectId: string | null;
  date: string; // ISO date
}

export interface Habit {
  id: string;
  name: string;
  targetPerWeek: number;
  history: string[]; // ISO dates checked in
}

export interface TimeBlock {
  id: string;
  date: string; // ISO date
  start: string;
  end: string;
  label: string;
  kind: "study" | "break" | "fun" | "other";
  done: boolean;
}

export interface ScreenTimeEntry {
  id: string;
  date: string;
  app: string;
  category: ScreenCategory;
  minutes: number;
  source: "bridge-sample" | "manual" | "device-report";
}

export interface RevisionItem {
  id: string;
  subjectId: string;
  topic: string;
  nextDue: string;
  intervalDays: number;
  doneCount: number;
}

export interface GuardianConfig {
  enabled: boolean;
  strictness: "gentle" | "nudge" | "strict";
  studyStart: string; // "16:00"
  studyEnd: string; // "20:00"
  dailyStudyTargetMinutes: number;
  activeDays: number[]; // 0..6
}

export interface SleepConfig {
  bedtime: string;
  wakeTime: string;
}

export interface PomodoroConfig {
  workMinutes: number;
  breakMinutes: number;
}

export interface ScreenBudget {
  category: ScreenCategory;
  minutesPerDay: number;
}

export interface DailyReport {
  date: string;
  studyMinutes: number;
  sessionCount: number;
  habitsDone: number;
  habitsTotal: number;
  assignmentsDone: number;
  assignmentsOverdue: number;
  topScreen: { app: string; category: ScreenCategory; minutes: number }[];
  screenTotalMinutes: number;
  budgetBreaches: { category: ScreenCategory; minutes: number; limit: number }[];
  focusScore: number;
  guardianMessage: string;
}

export type PowerActionId = "shutdown" | "restart" | "sleep" | "lock" | "reset";

export interface PowerActionPlan {
  action: PowerActionId;
  summary: string;
  effect: string;
  reversible: boolean;
  requiresSingleConfirm: boolean;
  execution: "bridge-power" | "settings-link";
  bridgeAction?: string;
  settingsUri?: string;
  command?: string;
}

export interface RapidAction {
  kind: "open-url" | "open-app";
  value: string;
}

export interface RapidBatchPlan {
  steps: { kind: RapidAction["kind"]; value: string; summary: string }[];
  rejected: { value: string; reason: string }[];
  requiresSingleConfirm: true;
  note: string;
}

// ---------------------------------------------------------------------------
// Keyword classifiers
// ---------------------------------------------------------------------------

const CATEGORY_KEYWORDS: [ScreenCategory, string[]][] = [
  [
    "study",
    [
      "word",
      "excel",
      "powerpoint",
      "onenote",
      "notion",
      "anki",
      "pdf",
      "obsidian",
      "libreoffice",
      "zoom",
      "meet",
      "teams",
      "classroom",
    ],
  ],
  [
    "coding",
    [
      "code",
      "devecou",
      "devenv",
      "pycharm",
      "terminal",
      "powershell",
      "cmd",
      "git",
      "cmd.exe",
      "windowsterminal",
      "sublime",
      "intellij",
      "androidstudio",
    ],
  ],
  [
    "social",
    [
      "whatsapp",
      "instagram",
      "facebook",
      "messenger",
      "telegram",
      "snapchat",
      "twitter",
      "x.",
      "reddit",
    ],
  ],
  [
    "games",
    ["steam", "epicgames", "riotclient", "valorant", "minecraft", "roblox", "fortnite", "gamebar"],
  ],
  [
    "entertainment",
    ["chrome", "msedge", "firefox", "youtube", "netflix", "spotify", "primevideo", "vlc"],
  ],
];

export function classifyApp(app: string): ScreenCategory {
  const a = app.toLowerCase();
  for (const [category, keywords] of CATEGORY_KEYWORDS) {
    if (keywords.some((k) => a.includes(k))) return category;
  }
  return "other";
}

// ---------------------------------------------------------------------------
// State (module-level, persisted to localStorage when available)
// ---------------------------------------------------------------------------

interface LifeState {
  subjects: Subject[];
  periods: ClassPeriod[];
  sessions: StudySession[];
  assignments: Assignment[];
  exams: Exam[];
  habits: Habit[];
  blocks: TimeBlock[];
  screenTime: ScreenTimeEntry[];
  revisions: RevisionItem[];
  pomodoroCycles: Record<string, number>; // date -> completed cycles
  budgets: ScreenBudget[];
  guardian: GuardianConfig;
  sleep: SleepConfig;
  pomodoro: PomodoroConfig;
  activeSession: StudySession | null;
  activePomodoroStartedAt: string | null;
}

const DEFAULT_GUARDIAN: GuardianConfig = {
  enabled: false,
  strictness: "nudge",
  studyStart: "16:00",
  studyEnd: "20:00",
  dailyStudyTargetMinutes: 120,
  activeDays: [1, 2, 3, 4, 5],
};

function initialState(): LifeState {
  return {
    subjects: [],
    periods: [],
    sessions: [],
    assignments: [],
    exams: [],
    habits: [],
    blocks: [],
    screenTime: [],
    revisions: [],
    pomodoroCycles: {},
    budgets: [],
    guardian: { ...DEFAULT_GUARDIAN },
    sleep: { bedtime: "22:30", wakeTime: "06:30" },
    pomodoro: { workMinutes: 25, breakMinutes: 5 },
    activeSession: null,
    activePomodoroStartedAt: null,
  };
}

let state: LifeState = initialState();

const STORAGE_KEY = "anis3_life";
let storageEnabled = false;

export function initLifeStorage(): void {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<LifeState>;
      state = { ...initialState(), ...parsed };
    }
    storageEnabled = true;
  } catch {
    storageEnabled = false;
  }
}

function persist(): void {
  if (!storageEnabled) return;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    storageEnabled = false;
  }
}

function uid(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.floor(Math.random() * 1e6)}`;
}

export function isoDate(d: Date = new Date()): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

// ---------------------------------------------------------------------------
// 1-2. Subjects
// ---------------------------------------------------------------------------

export function addSubject(name: string, weeklyTargetMinutes = 300, color = "#7c5cff"): Subject {
  const trimmed = name.trim();
  if (!trimmed) throw new Error("SUBJECT_NAME_REQUIRED");
  const s: Subject = {
    id: uid("sub"),
    name: trimmed,
    color,
    weeklyTargetMinutes,
    createdAt: new Date().toISOString(),
  };
  state.subjects.push(s);
  persist();
  return s;
}

export function removeSubject(id: string): void {
  state.subjects = state.subjects.filter((s) => s.id !== id);
  persist();
}

export function listSubjects(): Subject[] {
  return [...state.subjects];
}

// ---------------------------------------------------------------------------
// 3. Timetable
// ---------------------------------------------------------------------------

export function addPeriod(day: number, start: string, end: string, subjectId: string): ClassPeriod {
  if (day < 0 || day > 6) throw new Error("INVALID_DAY");
  if (subjectId && !state.subjects.some((s) => s.id === subjectId))
    throw new Error("UNKNOWN_SUBJECT");
  const p: ClassPeriod = { id: uid("per"), day, start, end, subjectId };
  state.periods.push(p);
  persist();
  return p;
}

export function removePeriod(id: string): void {
  state.periods = state.periods.filter((p) => p.id !== id);
  persist();
}

export function getTimetableForDay(day: number): ClassPeriod[] {
  return state.periods.filter((p) => p.day === day).sort((a, b) => a.start.localeCompare(b.start));
}

// ---------------------------------------------------------------------------
// 4-5. Study sessions
// ---------------------------------------------------------------------------

export function startStudySession(subjectId: string): StudySession {
  if (state.activeSession) throw new Error("SESSION_ALREADY_ACTIVE");
  if (subjectId && !state.subjects.some((s) => s.id === subjectId))
    throw new Error("UNKNOWN_SUBJECT");
  const session: StudySession = {
    id: uid("ses"),
    subjectId,
    startedAt: new Date().toISOString(),
    endedAt: null,
    minutes: 0,
    focus: null,
  };
  state.activeSession = session;
  persist();
  return session;
}

export function endStudySession(focus: StudySession["focus"] = "good"): StudySession {
  const active = state.activeSession;
  if (!active) throw new Error("NO_ACTIVE_SESSION");
  const minutes = Math.max(
    1,
    Math.round((Date.now() - new Date(active.startedAt).getTime()) / 60000),
  );
  const ended: StudySession = { ...active, endedAt: new Date().toISOString(), minutes, focus };
  state.sessions.push(ended);
  state.activeSession = null;
  persist();
  return ended;
}

export function getActiveSession(): StudySession | null {
  return state.activeSession;
}

export function listSessions(): StudySession[] {
  return [...state.sessions];
}

export function studyMinutesOn(date: string): number {
  return state.sessions
    .filter((s) => s.endedAt && isoDate(new Date(s.endedAt)) === date)
    .reduce((sum, s) => sum + s.minutes, 0);
}

export function studyStreak(): number {
  let streak = 0;
  const cursor = new Date();
  for (let i = 0; i < 365; i++) {
    const d = isoDate(cursor);
    if (studyMinutesOn(d) > 0) {
      streak++;
    } else if (i > 0 || studyMinutesOn(isoDate(new Date())) === 0) {
      if (i === 0) {
        // today may not have started yet — check yesterday before breaking
      } else {
        break;
      }
    }
    cursor.setDate(cursor.getDate() - 1);
  }
  return streak;
}

// ---------------------------------------------------------------------------
// 6. Homework / assignments
// ---------------------------------------------------------------------------

export function addAssignment(
  title: string,
  due: string,
  subjectId: string | null = null,
): Assignment {
  const trimmed = title.trim();
  if (!trimmed) throw new Error("ASSIGNMENT_TITLE_REQUIRED");
  const a: Assignment = {
    id: uid("asg"),
    title: trimmed,
    subjectId,
    due,
    done: false,
    doneAt: null,
  };
  state.assignments.push(a);
  persist();
  return a;
}

export function completeAssignment(id: string): void {
  const a = state.assignments.find((x) => x.id === id);
  if (!a) throw new Error("UNKNOWN_ASSIGNMENT");
  a.done = true;
  a.doneAt = new Date().toISOString();
  persist();
}

export function listAssignments(): Assignment[] {
  return [...state.assignments];
}

export function overdueAssignments(today: string = isoDate()): Assignment[] {
  return state.assignments.filter((a) => !a.done && a.due < today);
}

// ---------------------------------------------------------------------------
// 7. Exams
// ---------------------------------------------------------------------------

export function addExam(title: string, date: string, subjectId: string | null = null): Exam {
  const trimmed = title.trim();
  if (!trimmed) throw new Error("EXAM_TITLE_REQUIRED");
  const e: Exam = { id: uid("exm"), title: trimmed, subjectId, date };
  state.exams.push(e);
  persist();
  return e;
}

export function removeExam(id: string): void {
  state.exams = state.exams.filter((e) => e.id !== id);
  persist();
}

export function daysUntilExam(id: string, today: string = isoDate()): number | null {
  const e = state.exams.find((x) => x.id === id);
  if (!e) return null;
  const diff = new Date(e.date + "T00:00:00").getTime() - new Date(today + "T00:00:00").getTime();
  return Math.round(diff / 86400000);
}

export function listExams(): Exam[] {
  return [...state.exams];
}

// ---------------------------------------------------------------------------
// 8. Habits
// ---------------------------------------------------------------------------

export function addHabit(name: string, targetPerWeek = 7): Habit {
  const trimmed = name.trim();
  if (!trimmed) throw new Error("HABIT_NAME_REQUIRED");
  const h: Habit = { id: uid("hab"), name: trimmed, targetPerWeek, history: [] };
  state.habits.push(h);
  persist();
  return h;
}

export function checkInHabit(id: string, date: string = isoDate()): void {
  const h = state.habits.find((x) => x.id === id);
  if (!h) throw new Error("UNKNOWN_HABIT");
  if (!h.history.includes(date)) {
    h.history.push(date);
    persist();
  }
}

export function habitStreak(id: string, today: string = isoDate()): number {
  const h = state.habits.find((x) => x.id === id);
  if (!h) return 0;
  let streak = 0;
  const cursor = new Date(today + "T00:00:00");
  for (let i = 0; i < 365; i++) {
    const d = isoDate(cursor);
    if (h.history.includes(d)) streak++;
    else if (i > 0 || !h.history.includes(today)) break;
    cursor.setDate(cursor.getDate() - 1);
  }
  return streak;
}

export function listHabits(): Habit[] {
  return [...state.habits];
}

// ---------------------------------------------------------------------------
// 9. Day plan / time blocks
// ---------------------------------------------------------------------------

export function addTimeBlock(
  date: string,
  start: string,
  end: string,
  label: string,
  kind: TimeBlock["kind"],
): TimeBlock {
  const trimmed = label.trim();
  if (!trimmed) throw new Error("BLOCK_LABEL_REQUIRED");
  const b: TimeBlock = { id: uid("blk"), date, start, end, label: trimmed, kind, done: false };
  state.blocks.push(b);
  persist();
  return b;
}

export function completeTimeBlock(id: string): void {
  const b = state.blocks.find((x) => x.id === id);
  if (!b) throw new Error("UNKNOWN_BLOCK");
  b.done = true;
  persist();
}

export function getDayPlan(date: string): TimeBlock[] {
  return state.blocks.filter((b) => b.date === date).sort((a, b) => a.start.localeCompare(b.start));
}

// ---------------------------------------------------------------------------
// 10. Pomodoro
// ---------------------------------------------------------------------------

export function setPomodoro(workMinutes: number, breakMinutes: number): void {
  if (workMinutes < 5 || breakMinutes < 1) throw new Error("INVALID_POMODORO");
  state.pomodoro = { workMinutes, breakMinutes };
  persist();
}

export function startPomodoro(): string {
  if (state.activePomodoroStartedAt) throw new Error("POMODORO_ALREADY_ACTIVE");
  state.activePomodoroStartedAt = new Date().toISOString();
  persist();
  return state.activePomodoroStartedAt;
}

export function completePomodoroCycle(): { cyclesToday: number; breakMinutes: number } {
  if (!state.activePomodoroStartedAt) throw new Error("NO_ACTIVE_POMODORO");
  const elapsed = (Date.now() - new Date(state.activePomodoroStartedAt).getTime()) / 60000;
  if (elapsed < state.pomodoro.workMinutes * 0.5)
    throw new Error("POMODORO_TOO_SHORT — a cycle needs at least half the configured work time");
  const today = isoDate();
  state.pomodoroCycles[today] = (state.pomodoroCycles[today] ?? 0) + 1;
  state.activePomodoroStartedAt = null;
  persist();
  return { cyclesToday: state.pomodoroCycles[today], breakMinutes: state.pomodoro.breakMinutes };
}

export function pomodoroCyclesOn(date: string): number {
  return state.pomodoroCycles[date] ?? 0;
}

// ---------------------------------------------------------------------------
// 11-13. Screen time
// ---------------------------------------------------------------------------

export function logScreenTime(
  app: string,
  minutes: number,
  date: string = isoDate(),
  source: ScreenTimeEntry["source"] = "manual",
): ScreenTimeEntry {
  const trimmed = app.trim();
  if (!trimmed) throw new Error("APP_NAME_REQUIRED");
  if (minutes <= 0) throw new Error("MINUTES_MUST_BE_POSITIVE");
  const entry: ScreenTimeEntry = {
    id: uid("scr"),
    date,
    app: trimmed,
    category: classifyApp(trimmed),
    minutes,
    source,
  };
  state.screenTime.push(entry);
  persist();
  return entry;
}

export function recordBridgeSample(
  app: string,
  seconds: number,
  date: string = isoDate(),
): ScreenTimeEntry {
  return logScreenTime(app, Math.max(1, Math.round(seconds / 60)), date, "bridge-sample");
}

export function screenTimeOn(date: string): ScreenTimeEntry[] {
  return state.screenTime.filter((e) => e.date === date);
}

export function screenMinutesByCategory(date: string): Record<ScreenCategory, number> {
  const totals: Record<ScreenCategory, number> = {
    study: 0,
    coding: 0,
    social: 0,
    entertainment: 0,
    games: 0,
    other: 0,
  };
  for (const e of screenTimeOn(date)) totals[e.category] += e.minutes;
  return totals;
}

export function topScreenApps(
  date: string,
  limit = 5,
): { app: string; category: ScreenCategory; minutes: number }[] {
  const byApp = new Map<string, { app: string; category: ScreenCategory; minutes: number }>();
  for (const e of screenTimeOn(date)) {
    const cur = byApp.get(e.app);
    if (cur) cur.minutes += e.minutes;
    else byApp.set(e.app, { app: e.app, category: e.category, minutes: e.minutes });
  }
  return [...byApp.values()].sort((a, b) => b.minutes - a.minutes).slice(0, limit);
}

export function screenTotalMinutes(date: string): number {
  return screenTimeOn(date).reduce((sum, e) => sum + e.minutes, 0);
}

export function setScreenBudget(category: ScreenCategory, minutesPerDay: number): void {
  if (minutesPerDay < 0) throw new Error("INVALID_BUDGET");
  const existing = state.budgets.find((b) => b.category === category);
  if (existing) existing.minutesPerDay = minutesPerDay;
  else state.budgets.push({ category, minutesPerDay });
  persist();
}

export function listScreenBudgets(): ScreenBudget[] {
  return [...state.budgets];
}

export function screenBudgetBreaches(
  date: string,
): { category: ScreenCategory; minutes: number; limit: number }[] {
  const totals = screenMinutesByCategory(date);
  return state.budgets
    .filter((b) => totals[b.category] > b.minutesPerDay)
    .map((b) => ({ category: b.category, minutes: totals[b.category], limit: b.minutesPerDay }));
}

// ---------------------------------------------------------------------------
// 14. Guardian mode (accountability — honest about its limits)
// ---------------------------------------------------------------------------

export function setGuardian(config: Partial<GuardianConfig>): GuardianConfig {
  state.guardian = { ...state.guardian, ...config };
  persist();
  return { ...state.guardian };
}

export function getGuardian(): GuardianConfig {
  return { ...state.guardian };
}

export function isStudyHours(now: Date = new Date()): boolean {
  const g = state.guardian;
  if (!g.enabled) return false;
  if (!g.activeDays.includes(now.getDay())) return false;
  const mins = now.getHours() * 60 + now.getMinutes();
  const [sh, sm] = g.studyStart.split(":").map(Number);
  const [eh, em] = g.studyEnd.split(":").map(Number);
  return mins >= sh * 60 + sm && mins < eh * 60 + em;
}

export function guardianAllowsFun(now: Date = new Date()): boolean {
  if (!isStudyHours(now)) return true;
  const today = isoDate(now);
  return studyMinutesOn(today) >= state.guardian.dailyStudyTargetMinutes;
}

export function guardianNudge(now: Date = new Date()): string {
  const g = state.guardian;
  if (!g.enabled) return "Guardian mode is off. Turn it on and ANIS will keep you accountable.";
  const today = isoDate(now);
  const done = studyMinutesOn(today);
  const remaining = Math.max(0, g.dailyStudyTargetMinutes - done);
  if (remaining === 0)
    return "Target reached for today. ANIS is proud of you — anything extra is bonus marks.";
  if (isStudyHours(now)) {
    if (g.strictness === "gentle")
      return `Study hours are on. ${remaining} minutes left today — even 25 minutes of focus counts. ANIS believes in you.`;
    if (g.strictness === "nudge")
      return `It is study time. ${remaining} minutes remaining of your ${g.dailyStudyTargetMinutes}-minute target. Open a session — ANIS will sit with you.`;
    return `Study time. No excuses. ${remaining} minutes left. ANIS will not open the fun stuff until today's target is done — that is the deal you set.`;
  }
  return `Outside study hours. Today: ${done}/${g.dailyStudyTargetMinutes} minutes. Tomorrow's target awaits.`;
}

// ---------------------------------------------------------------------------
// 15. Sleep schedule
// ---------------------------------------------------------------------------

export function setSleep(bedtime: string, wakeTime: string): void {
  state.sleep = { bedtime, wakeTime };
  persist();
}

export function bedtimeCheck(now: Date = new Date()): { late: boolean; message: string } {
  const mins = now.getHours() * 60 + now.getMinutes();
  const [bh, bm] = state.sleep.bedtime.split(":").map(Number);
  const bed = bh * 60 + bm;
  const diff = mins - bed;
  if (diff > 0 && diff <= 120)
    return {
      late: true,
      message: `It is past your ${state.sleep.bedtime} bedtime. Screens off soon — tomorrow needs you sharp.`,
    };
  if (diff > 120)
    return {
      late: true,
      message: `It is well past bedtime (${state.sleep.bedtime}). ANIS is switching to night mode: finish up and sleep.`,
    };
  return { late: false, message: `Bedtime is ${state.sleep.bedtime}. You are on schedule.` };
}

// ---------------------------------------------------------------------------
// 16. Revision scheduler (spaced intervals)
// ---------------------------------------------------------------------------

export function scheduleRevision(subjectId: string, topic: string, firstDue: string): RevisionItem {
  const item: RevisionItem = {
    id: uid("rev"),
    subjectId,
    topic: topic.trim(),
    nextDue: firstDue,
    intervalDays: 1,
    doneCount: 0,
  };
  state.revisions.push(item);
  persist();
  return item;
}

export function completeRevision(id: string, today: string = isoDate()): RevisionItem {
  const r = state.revisions.find((x) => x.id === id);
  if (!r) throw new Error("UNKNOWN_REVISION");
  r.doneCount++;
  r.intervalDays = Math.min(r.intervalDays * 2, 60);
  const next = new Date(today + "T00:00:00");
  next.setDate(next.getDate() + r.intervalDays);
  r.nextDue = isoDate(next);
  persist();
  return r;
}

export function revisionsDue(today: string = isoDate()): RevisionItem[] {
  return state.revisions.filter((r) => r.nextDue <= today);
}

export function listRevisions(): RevisionItem[] {
  return [...state.revisions];
}

// ---------------------------------------------------------------------------
// 17. Focus score + achievements
// ---------------------------------------------------------------------------

export function focusScore(date: string = isoDate()): number {
  const g = state.guardian;
  const study = Math.min(1, studyMinutesOn(date) / Math.max(1, g.dailyStudyTargetMinutes)) * 50;
  const habits = state.habits.length
    ? (state.habits.filter((h) => h.history.includes(date)).length / state.habits.length) * 20
    : 20;
  const pomos = Math.min(1, pomodoroCyclesOn(date) / 4) * 15;
  const overdue = overdueAssignments(date).length;
  const assignments = Math.max(0, 15 - overdue * 5);
  return Math.round(Math.min(100, study + habits + pomos + assignments));
}

export function achievements(): { id: string; label: string; earned: boolean }[] {
  const streak = studyStreak();
  const cycles = Object.values(state.pomodoroCycles).reduce((a, b) => a + b, 0);
  const done = state.assignments.filter((a) => a.done).length;
  return [
    {
      id: "first-session",
      label: "First study session logged",
      earned: state.sessions.length >= 1,
    },
    { id: "streak-3", label: "3-day study streak", earned: streak >= 3 },
    { id: "streak-7", label: "7-day study streak", earned: streak >= 7 },
    { id: "streak-30", label: "30-day study streak", earned: streak >= 30 },
    { id: "pomodoro-10", label: "10 pomodoro cycles", earned: cycles >= 10 },
    { id: "pomodoro-50", label: "50 pomodoro cycles", earned: cycles >= 50 },
    { id: "assignments-10", label: "10 assignments completed", earned: done >= 10 },
    {
      id: "guardian-week",
      label: "Guardian mode active for a week",
      earned: state.guardian.enabled && state.sessions.length >= 7,
    },
  ];
}

// ---------------------------------------------------------------------------
// 18. Daily report + 19. Weekly report + 20. Morning briefing
// ---------------------------------------------------------------------------

export function generateDailyReport(date: string = isoDate()): DailyReport {
  const top = topScreenApps(date);
  const breaches = screenBudgetBreaches(date);
  const overdue = overdueAssignments(date).length;
  const study = studyMinutesOn(date);
  const score = focusScore(date);
  let verdict: string;
  if (score >= 80) verdict = "Excellent day. This is the standard — keep it.";
  else if (score >= 50) verdict = "Good progress. A little more focus tomorrow makes it great.";
  else verdict = "Below target. ANIS is not angry — but tomorrow starts with a study session.";
  const guardianMessage = state.guardian.enabled
    ? `${guardianNudge(new Date(date + "T12:00:00"))} Focus score: ${score}/100.`
    : `Guardian mode is off — turn it on if you want ANIS to hold you accountable. Focus score: ${score}/100.`;
  return {
    date,
    studyMinutes: study,
    sessionCount: state.sessions.filter((s) => s.endedAt && isoDate(new Date(s.endedAt)) === date)
      .length,
    habitsDone: state.habits.filter((h) => h.history.includes(date)).length,
    habitsTotal: state.habits.length,
    assignmentsDone: state.assignments.filter(
      (a) => a.done && a.doneAt && isoDate(new Date(a.doneAt)) === date,
    ).length,
    assignmentsOverdue: overdue,
    topScreen: top,
    screenTotalMinutes: screenTotalMinutes(date),
    budgetBreaches: breaches,
    focusScore: score,
    guardianMessage: `${verdict} ${guardianMessage}`,
  };
}

export function generateWeeklyReport(endDate: string = isoDate()): {
  days: DailyReport[];
  weekStudyMinutes: number;
  avgFocusScore: number;
} {
  const days: DailyReport[] = [];
  const cursor = new Date(endDate + "T00:00:00");
  for (let i = 0; i < 7; i++) {
    days.unshift(generateDailyReport(isoDate(cursor)));
    cursor.setDate(cursor.getDate() - 1);
  }
  const weekStudyMinutes = days.reduce((s, d) => s + d.studyMinutes, 0);
  const avgFocusScore = Math.round(days.reduce((s, d) => s + d.focusScore, 0) / days.length);
  return { days, weekStudyMinutes, avgFocusScore };
}

export function morningBriefing(date: string = isoDate()): string {
  const plan = getDayPlan(date);
  const due = revisionsDue(date);
  const overdue = overdueAssignments(date);
  const examsSoon = state.exams
    .map((e) => ({ e, d: daysUntilExam(e.id, date) }))
    .filter((x) => x.d !== null && x.d >= 0 && x.d <= 14)
    .sort((a, b) => (a.d ?? 0) - (b.d ?? 0));
  const parts: string[] = [];
  parts.push(`Good morning. Today's plan has ${plan.length} block${plan.length === 1 ? "" : "s"}.`);
  if (overdue.length)
    parts.push(
      `${overdue.length} assignment${overdue.length === 1 ? " is" : "s are"} overdue: ${overdue.map((a) => a.title).join(", ")}.`,
    );
  if (due.length)
    parts.push(`${due.length} revision topic${due.length === 1 ? "" : "s"} due today.`);
  if (examsSoon.length)
    parts.push(
      `Nearest exam: ${examsSoon[0].e.title} in ${examsSoon[0].d} day${examsSoon[0].d === 1 ? "" : "s"}.`,
    );
  if (state.guardian.enabled)
    parts.push(
      `Guardian mode is on: study hours ${state.guardian.studyStart}–${state.guardian.studyEnd}, target ${state.guardian.dailyStudyTargetMinutes} minutes.`,
    );
  return parts.join(" ");
}

// ---------------------------------------------------------------------------
// 21. Safe quick power actions (single confirm — never zero-confirm for
// shutdown/restart; reset is a settings link only)
// ---------------------------------------------------------------------------

export function powerActionPlan(action: PowerActionId): PowerActionPlan {
  switch (action) {
    case "shutdown":
      return {
        action,
        summary: "Shut down this PC",
        effect: "Windows will close all apps and power off in ~5 seconds.",
        reversible: false,
        requiresSingleConfirm: true,
        execution: "bridge-power",
        bridgeAction: "power.shutdown",
        command: "shutdown /s /t 5",
      };
    case "restart":
      return {
        action,
        summary: "Restart this PC",
        effect: "Windows will close all apps and reboot in ~5 seconds.",
        reversible: false,
        requiresSingleConfirm: true,
        execution: "bridge-power",
        bridgeAction: "power.restart",
        command: "shutdown /r /t 5",
      };
    case "sleep":
      return {
        action,
        summary: "Put this PC to sleep",
        effect: "The computer enters sleep state; any key wakes it.",
        reversible: true,
        requiresSingleConfirm: true,
        execution: "bridge-power",
        bridgeAction: "power.sleep",
        command: "rundll32.exe powrprof.dll,SetSuspendState 0,1,0",
      };
    case "lock":
      return {
        action,
        summary: "Lock this PC",
        effect: "Windows returns to the lock screen. Your session stays open.",
        reversible: true,
        requiresSingleConfirm: true,
        execution: "bridge-power",
        bridgeAction: "power.lock",
        command: "rundll32.exe user32.dll,LockWorkStation",
      };
    case "reset":
      return {
        action,
        summary: "Open Windows Recovery (Reset) settings",
        effect:
          "ANIS only opens the official Windows Recovery page. It never executes a reset itself — you choose and confirm every step there.",
        reversible: true,
        requiresSingleConfirm: true,
        execution: "settings-link",
        settingsUri: "ms-settings:recovery",
      };
  }
}

// ---------------------------------------------------------------------------
// 22. Rapid batches — navigation/open steps only, one combined confirm.
// Mass messaging, auto-liking and auto-typing into other apps are rejected.
// ---------------------------------------------------------------------------

const RAPID_BLOCKED = [
  "message",
  "send",
  "like",
  "subscribe",
  "comment",
  "post",
  "follow",
  "type",
  "delete",
  "reset",
  "format",
];

export function planRapidBatch(actions: RapidAction[]): RapidBatchPlan {
  const steps: RapidBatchPlan["steps"] = [];
  const rejected: RapidBatchPlan["rejected"] = [];
  for (const a of actions.slice(0, 10)) {
    const lowered = a.value.toLowerCase();
    if (RAPID_BLOCKED.some((w) => lowered.includes(w))) {
      rejected.push({
        value: a.value,
        reason: `ANIS does not automate "${a.value}" — mass or automated engagement violates platform rules and risks your account.`,
      });
      continue;
    }
    if (a.kind === "open-url" && /^https?:\/\//i.test(a.value)) {
      steps.push({ kind: a.kind, value: a.value, summary: `Open ${a.value}` });
    } else if (a.kind === "open-app" && /^[a-z0-9 ._-]+$/i.test(a.value)) {
      steps.push({ kind: a.kind, value: a.value, summary: `Open app ${a.value}` });
    } else {
      rejected.push({
        value: a.value,
        reason: "Unsupported rapid action. Only opening URLs and apps is batched.",
      });
    }
  }
  return {
    steps,
    rejected,
    requiresSingleConfirm: true,
    note: "Rapid batch runs opening steps only, in order, after ONE confirmation. Messaging, liking and typing into other apps are never automated.",
  };
}

// ---------------------------------------------------------------------------
// 23-30. Insights & data
// ---------------------------------------------------------------------------

export function weekStudyMinutes(endDate: string = isoDate()): number {
  return generateWeeklyReport(endDate).weekStudyMinutes;
}

export function distractionInsights(date: string = isoDate()): string[] {
  const totals = screenMinutesByCategory(date);
  const total = screenTotalMinutes(date);
  const insights: string[] = [];
  if (total === 0) {
    insights.push(
      "No screen-time samples logged for today yet. Connect the local bridge or log manually for analysis.",
    );
    return insights;
  }
  const fun = totals.social + totals.entertainment + totals.games;
  const studyish = totals.study + totals.coding;
  insights.push(`Total tracked: ${total} min (fun: ${fun} min, study/coding: ${studyish} min).`);
  const top = topScreenApps(date, 1)[0];
  if (top) insights.push(`Biggest single app: ${top.app} (${top.minutes} min, ${top.category}).`);
  if (fun > studyish)
    insights.push("Fun time exceeded study time today. Guardian mode would like a word.");
  else insights.push("Study/coding time led fun time today. Well balanced.");
  for (const b of screenBudgetBreaches(date))
    insights.push(`Budget exceeded: ${b.category} at ${b.minutes} min (limit ${b.limit}).`);
  return insights;
}

export function exportLifeData(): string {
  return JSON.stringify(state, null, 2);
}

export function importLifeData(json: string): void {
  const parsed = JSON.parse(json) as Partial<LifeState>;
  state = { ...initialState(), ...parsed };
  persist();
}

export function resetLifeData(): void {
  state = initialState();
  persist();
}
