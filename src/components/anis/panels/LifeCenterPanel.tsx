// ANIS 3.0 — Study & Life HQ: study routine, homework, exams, habits,
// pomodoro, screen-time analysis, guardian (accountability) mode, daily
// reports and safe quick power actions.
//
// Honesty rules shown in the UI:
// - Guardian mode reminds and restricts ANIS's own fun features; it cannot
//   physically force the owner.
// - Power actions need one confirmation tap. Reset only opens Windows
//   Recovery settings.
// - Mobile screen time needs manual entry or a Digital Wellbeing report;
//   nothing is silently monitored.

import { useEffect, useMemo, useState } from "react";
import {
  AlarmClock,
  BatteryCharging,
  Bed,
  BookOpen,
  Brain,
  CalendarDays,
  CheckCircle2,
  Flame,
  GraduationCap,
  Hourglass,
  MonitorSmartphone,
  Play,
  Power,
  RefreshCw,
  Square,
  Timer,
  TrendingUp,
} from "lucide-react";
import {
  achievements,
  addAssignment,
  addExam,
  addHabit,
  addSubject,
  addTimeBlock,
  bedtimeCheck,
  checkInHabit,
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
  isoDate,
  listAssignments,
  listExams,
  listHabits,
  listRevisions,
  listScreenBudgets,
  listSessions,
  listSubjects,
  logScreenTime,
  morningBriefing,
  overdueAssignments,
  planRapidBatch,
  pomodoroCyclesOn,
  powerActionPlan,
  recordBridgeSample,
  revisionsDue,
  scheduleRevision,
  screenMinutesByCategory,
  setGuardian,
  setPomodoro,
  setScreenBudget,
  startPomodoro,
  startStudySession,
  studyMinutesOn,
  studyStreak,
  topScreenApps,
  type DailyReport,
  type PowerActionId,
  type RapidAction,
  type ScreenCategory,
} from "@/lib/anis/life";
import { callBridgeAction, bridgeHealth, requestApproval, screentimeSample } from "@/lib/anis/bridge-client";

type Tab = "today" | "study" | "work" | "screen" | "guardian" | "power";

const TABS: { id: Tab; label: string }[] = [
  { id: "today", label: "Today" },
  { id: "study", label: "Study" },
  { id: "work", label: "Homework & Exams" },
  { id: "screen", label: "Screen Time" },
  { id: "guardian", label: "Guardian" },
  { id: "power", label: "Quick Actions" },
];

const CATEGORIES: ScreenCategory[] = [
  "study",
  "coding",
  "social",
  "entertainment",
  "games",
  "other",
];

export function LifeCenterPanel() {
  const [tab, setTab] = useState<Tab>("today");
  const [tick, setTick] = useState(0);
  const refresh = () => setTick((t) => t + 1);

  useEffect(() => {
    const id = window.setInterval(() => setTick((t) => t + 1), 30000);
    return () => window.clearInterval(id);
  }, []);

  return (
    <div className="space-y-4" data-tick={tick}>
      <div className="rounded-xl border border-white/10 bg-black/30 p-4">
        <div className="flex items-center gap-2 text-violet-300">
          <GraduationCap className="h-5 w-5" />
          <h2 className="text-lg font-semibold">Study & Life HQ</h2>
        </div>
        <p className="mt-1 text-xs text-white/50">
          ANIS keeps you accountable — it reminds, reports and restricts its own fun features. It
          cannot physically force you, and it never silently monitors anything.
        </p>
        <div className="mt-3 flex flex-wrap gap-2">
          {TABS.map((t) => (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                tab === t.id
                  ? "bg-violet-500/80 text-white"
                  : "bg-white/5 text-white/60 hover:bg-white/10"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>
      {tab === "today" && <TodayTab refresh={refresh} />}
      {tab === "study" && <StudyTab refresh={refresh} />}
      {tab === "work" && <WorkTab refresh={refresh} />}
      {tab === "screen" && <ScreenTab refresh={refresh} />}
      {tab === "guardian" && <GuardianTab refresh={refresh} />}
      {tab === "power" && <PowerTab refresh={refresh} />}
    </div>
  );
}

function TodayTab({ refresh }: { refresh: () => void }) {
  const today = isoDate();
  const report = useMemo(() => generateDailyReport(today), [today]);
  const streak = studyStreak();
  const score = focusScore(today);
  const insights = distractionInsights(today);
  const active = getActiveSession();
  const funAllowed = guardianAllowsFun();

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <StatCard
          icon={<Timer className="h-4 w-4" />}
          label="Study today"
          value={`${studyMinutesOn(today)} min`}
        />
        <StatCard
          icon={<Flame className="h-4 w-4" />}
          label="Streak"
          value={`${streak} day${streak === 1 ? "" : "s"}`}
        />
        <StatCard
          icon={<TrendingUp className="h-4 w-4" />}
          label="Focus score"
          value={`${score}/100`}
        />
        <StatCard
          icon={<Hourglass className="h-4 w-4" />}
          label="Pomodoros"
          value={`${pomodoroCyclesOn(today)}`}
        />
      </div>
      <div className="rounded-xl border border-white/10 bg-black/30 p-4">
        <h3 className="text-sm font-semibold text-white/80">Morning briefing</h3>
        <p className="mt-1 text-sm text-white/60">{morningBriefing(today)}</p>
      </div>
      <div className="rounded-xl border border-white/10 bg-black/30 p-4">
        <h3 className="text-sm font-semibold text-white/80">End-of-day report (live)</h3>
        <p className="mt-1 text-sm text-white/70">{report.guardianMessage}</p>
        <ul className="mt-2 space-y-1 text-xs text-white/50">
          <li>
            Sessions: {report.sessionCount} · Habits: {report.habitsDone}/{report.habitsTotal} ·
            Assignments done today: {report.assignmentsDone}
          </li>
          <li>
            Overdue: {report.assignmentsOverdue} · Screen tracked: {report.screenTotalMinutes} min
          </li>
          {report.budgetBreaches.map((b) => (
            <li key={b.category} className="text-amber-300/80">
              Budget exceeded — {b.category}: {b.minutes} min (limit {b.limit} min)
            </li>
          ))}
        </ul>
      </div>
      <div className="rounded-xl border border-white/10 bg-black/30 p-4">
        <h3 className="text-sm font-semibold text-white/80">Screen-time insights</h3>
        <ul className="mt-1 space-y-1 text-xs text-white/55">
          {insights.map((i, idx) => (
            <li key={idx}>• {i}</li>
          ))}
        </ul>
      </div>
      <div className="rounded-xl border border-white/10 bg-black/30 p-4">
        <h3 className="text-sm font-semibold text-white/80">Achievements</h3>
        <div className="mt-2 flex flex-wrap gap-2">
          {achievements().map((a) => (
            <span
              key={a.id}
              className={`rounded-full px-3 py-1 text-xs ${
                a.earned ? "bg-emerald-500/20 text-emerald-200" : "bg-white/5 text-white/35"
              }`}
            >
              {a.earned ? "★ " : "○ "}
              {a.label}
            </span>
          ))}
        </div>
      </div>
      {active && (
        <div className="rounded-xl border border-violet-400/30 bg-violet-500/10 p-4">
          <p className="text-sm text-violet-200">
            Study session running since {new Date(active.startedAt).toLocaleTimeString()} — press
            End in the Study tab to bank the minutes.
          </p>
        </div>
      )}
      {!funAllowed && (
        <div className="rounded-xl border border-amber-400/30 bg-amber-500/10 p-4">
          <p className="text-sm text-amber-200">
            Guardian mode: study target not reached yet — ANIS is holding the fun features until the
            target is met (or study hours end).
          </p>
        </div>
      )}
      <button
        onClick={refresh}
        className="flex items-center gap-2 text-xs text-white/40 hover:text-white/70"
      >
        <RefreshCw className="h-3 w-3" /> refresh
      </button>
    </div>
  );
}

function StatCard({ icon, label, value }: { icon: React.ReactNode; label: string; value: string }) {
  return (
    <div className="rounded-xl border border-white/10 bg-black/30 p-3">
      <div className="flex items-center gap-1.5 text-xs text-white/45">
        {icon} {label}
      </div>
      <div className="mt-1 text-lg font-semibold text-white/90">{value}</div>
    </div>
  );
}

function StudyTab({ refresh }: { refresh: () => void }) {
  const subjects = listSubjects();
  const [subjectName, setSubjectName] = useState("");
  const [revisionTopic, setRevisionTopic] = useState("");
  const [pomodoroWork, setPomodoroWork] = useState(25);
  const [pomodoroBreak, setPomodoroBreak] = useState(5);
  const active = getActiveSession();
  const today = isoDate();
  const dueRevisions = revisionsDue(today);

  return (
    <div className="space-y-4">
      <div className="rounded-xl border border-white/10 bg-black/30 p-4">
        <h3 className="text-sm font-semibold text-white/80">Subjects</h3>
        <div className="mt-2 flex flex-wrap gap-2">
          {subjects.map((s) => (
            <span
              key={s.id}
              className="rounded-full bg-violet-500/20 px-3 py-1 text-xs text-violet-200"
            >
              {s.name} · {s.weeklyTargetMinutes} min/wk
            </span>
          ))}
          {subjects.length === 0 && (
            <span className="text-xs text-white/40">No subjects yet — add one below.</span>
          )}
        </div>
        <div className="mt-3 flex gap-2">
          <input
            value={subjectName}
            onChange={(e) => setSubjectName(e.target.value)}
            placeholder="New subject (e.g. Mathematics)"
            className="flex-1 rounded-lg bg-white/5 px-3 py-2 text-sm text-white/80 outline-none placeholder:text-white/30"
          />
          <button
            onClick={() => {
              if (subjectName.trim()) {
                addSubject(subjectName);
                setSubjectName("");
                refresh();
              }
            }}
            className="rounded-lg bg-violet-500/70 px-3 py-2 text-xs font-medium text-white hover:bg-violet-500"
          >
            Add
          </button>
        </div>
      </div>

      <div className="rounded-xl border border-white/10 bg-black/30 p-4">
        <h3 className="flex items-center gap-2 text-sm font-semibold text-white/80">
          <BookOpen className="h-4 w-4" /> Study session
        </h3>
        {active ? (
          <div className="mt-2 flex items-center gap-3">
            <p className="flex-1 text-sm text-white/60">
              Running since {new Date(active.startedAt).toLocaleTimeString()}
            </p>
            <button
              onClick={() => {
                endStudySession("good");
                refresh();
              }}
              className="flex items-center gap-1 rounded-lg bg-red-500/70 px-3 py-2 text-xs font-medium text-white hover:bg-red-500"
            >
              <Square className="h-3 w-3" /> End session
            </button>
          </div>
        ) : (
          <div className="mt-2 flex flex-wrap gap-2">
            {subjects.map((s) => (
              <button
                key={s.id}
                onClick={() => {
                  startStudySession(s.id);
                  refresh();
                }}
                className="flex items-center gap-1 rounded-lg bg-emerald-500/70 px-3 py-2 text-xs font-medium text-white hover:bg-emerald-500"
              >
                <Play className="h-3 w-3" /> Start {s.name}
              </button>
            ))}
          </div>
        )}
        <p className="mt-2 text-xs text-white/40">
          Recent:{" "}
          {listSessions()
            .slice(-3)
            .reverse()
            .map((s) => `${s.minutes} min`)
            .join(", ") || "none yet"}
        </p>
      </div>

      <div className="rounded-xl border border-white/10 bg-black/30 p-4">
        <h3 className="flex items-center gap-2 text-sm font-semibold text-white/80">
          <Timer className="h-4 w-4" /> Pomodoro
        </h3>
        <div className="mt-2 flex flex-wrap items-center gap-2 text-sm text-white/60">
          <label>
            work
            <input
              type="number"
              min={5}
              value={pomodoroWork}
              onChange={(e) => setPomodoroWork(Number(e.target.value) || 25)}
              className="ml-1 w-16 rounded bg-white/5 px-2 py-1 text-white/80"
            />
          </label>
          <label>
            break
            <input
              type="number"
              min={1}
              value={pomodoroBreak}
              onChange={(e) => setPomodoroBreak(Number(e.target.value) || 5)}
              className="ml-1 w-16 rounded bg-white/5 px-2 py-1 text-white/80"
            />
          </label>
          <button
            onClick={() => {
              setPomodoro(pomodoroWork, pomodoroBreak);
              refresh();
            }}
            className="rounded-lg bg-white/10 px-3 py-1.5 text-xs text-white/80 hover:bg-white/20"
          >
            Save
          </button>
          <button
            onClick={() => {
              startPomodoro();
              refresh();
            }}
            className="rounded-lg bg-violet-500/70 px-3 py-1.5 text-xs font-medium text-white hover:bg-violet-500"
          >
            Start cycle
          </button>
          <button
            onClick={() => {
              try {
                completePomodoroCycle();
              } catch (e) {
                window.alert(e instanceof Error ? e.message : "Pomodoro error");
              }
              refresh();
            }}
            className="rounded-lg bg-emerald-500/70 px-3 py-1.5 text-xs font-medium text-white hover:bg-emerald-500"
          >
            Completed a cycle
          </button>
          <span className="text-xs text-white/40">today: {pomodoroCyclesOn(today)}</span>
        </div>
      </div>

      <div className="rounded-xl border border-white/10 bg-black/30 p-4">
        <h3 className="flex items-center gap-2 text-sm font-semibold text-white/80">
          <Brain className="h-4 w-4" /> Revision (spaced)
        </h3>
        <div className="mt-2 flex gap-2">
          <input
            value={revisionTopic}
            onChange={(e) => setRevisionTopic(e.target.value)}
            placeholder="Topic (e.g. Quadratic equations)"
            className="flex-1 rounded-lg bg-white/5 px-3 py-2 text-sm text-white/80 outline-none placeholder:text-white/30"
          />
          <button
            onClick={() => {
              if (revisionTopic.trim() && subjects[0]) {
                scheduleRevision(subjects[0].id, revisionTopic, today);
                setRevisionTopic("");
                refresh();
              }
            }}
            className="rounded-lg bg-violet-500/70 px-3 py-2 text-xs font-medium text-white hover:bg-violet-500"
          >
            Schedule
          </button>
        </div>
        <ul className="mt-2 space-y-1 text-xs text-white/55">
          {listRevisions().map((r) => (
            <li key={r.id} className="flex items-center justify-between">
              <span>
                {r.topic} — next {r.nextDue} (every {r.intervalDays}d)
              </span>
              {dueRevisions.some((d) => d.id === r.id) && (
                <button
                  onClick={() => {
                    completeRevision(r.id);
                    refresh();
                  }}
                  className="flex items-center gap-1 rounded bg-emerald-500/40 px-2 py-0.5 text-white"
                >
                  <CheckCircle2 className="h-3 w-3" /> done
                </button>
              )}
            </li>
          ))}
        </ul>
      </div>

      <div className="rounded-xl border border-white/10 bg-black/30 p-4">
        <h3 className="flex items-center gap-2 text-sm font-semibold text-white/80">
          <AlarmClock className="h-4 w-4" /> Habits
        </h3>
        <div className="mt-2 space-y-1">
          {listHabits().map((h) => (
            <div key={h.id} className="flex items-center justify-between text-sm text-white/70">
              <span>{h.name}</span>
              <div className="flex items-center gap-2">
                <span className="text-xs text-white/40">
                  streak {h.history.length > 0 ? "·" : ""}
                </span>
                <button
                  onClick={() => {
                    checkInHabit(h.id);
                    refresh();
                  }}
                  className="rounded bg-emerald-500/40 px-2 py-0.5 text-xs text-white"
                >
                  ✓ today
                </button>
              </div>
            </div>
          ))}
        </div>
        <button
          onClick={() => {
            addHabit(`Habit ${listHabits().length + 1}`);
            refresh();
          }}
          className="mt-2 rounded-lg bg-white/10 px-3 py-1.5 text-xs text-white/80 hover:bg-white/20"
        >
          + Add habit
        </button>
      </div>
    </div>
  );
}

function WorkTab({ refresh }: { refresh: () => void }) {
  const [title, setTitle] = useState("");
  const [due, setDue] = useState(isoDate());
  const [examTitle, setExamTitle] = useState("");
  const [examDate, setExamDate] = useState(isoDate());
  const assignments = listAssignments();
  const overdue = overdueAssignments();

  return (
    <div className="space-y-4">
      <div className="rounded-xl border border-white/10 bg-black/30 p-4">
        <h3 className="flex items-center gap-2 text-sm font-semibold text-white/80">
          <CalendarDays className="h-4 w-4" /> Homework / assignments
        </h3>
        {overdue.length > 0 && (
          <p className="mt-1 text-xs text-red-300/80">{overdue.length} overdue — do these first.</p>
        )}
        <ul className="mt-2 space-y-1 text-sm text-white/65">
          {assignments.map((a) => {
            const days = Math.round(
              (new Date(a.due + "T00:00:00").getTime() - new Date().getTime()) / 86400000,
            );
            return (
              <li key={a.id} className="flex items-center justify-between">
                <span
                  className={a.done ? "line-through text-white/35" : days < 0 ? "text-red-300" : ""}
                >
                  {a.title} — due {a.due}
                  {days >= 0 && !a.done ? ` (${days}d)` : ""}
                </span>
                {!a.done && (
                  <button
                    onClick={() => {
                      completeAssignment(a.id);
                      refresh();
                    }}
                    className="rounded bg-emerald-500/40 px-2 py-0.5 text-xs text-white"
                  >
                    done
                  </button>
                )}
              </li>
            );
          })}
          {assignments.length === 0 && (
            <li className="text-xs text-white/40">Nothing tracked yet.</li>
          )}
        </ul>
        <div className="mt-3 flex gap-2">
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Assignment"
            className="flex-1 rounded-lg bg-white/5 px-3 py-2 text-sm text-white/80 outline-none placeholder:text-white/30"
          />
          <input
            type="date"
            value={due}
            onChange={(e) => setDue(e.target.value)}
            className="rounded-lg bg-white/5 px-3 py-2 text-sm text-white/80"
          />
          <button
            onClick={() => {
              if (title.trim()) {
                addAssignment(title, due);
                setTitle("");
                refresh();
              }
            }}
            className="rounded-lg bg-violet-500/70 px-3 py-2 text-xs font-medium text-white hover:bg-violet-500"
          >
            Add
          </button>
        </div>
      </div>

      <div className="rounded-xl border border-white/10 bg-black/30 p-4">
        <h3 className="text-sm font-semibold text-white/80">Exam countdown</h3>
        <ul className="mt-2 space-y-1 text-sm text-white/65">
          {listExams().map((e) => {
            const d = daysUntilExam(e.id);
            return (
              <li key={e.id}>
                {e.title} —{" "}
                {d === null ? "?" : d < 0 ? "past" : `${d} day${d === 1 ? "" : "s"} left`} ({e.date}
                )
              </li>
            );
          })}
          {listExams().length === 0 && <li className="text-xs text-white/40">No exams tracked.</li>}
        </ul>
        <div className="mt-3 flex gap-2">
          <input
            value={examTitle}
            onChange={(e) => setExamTitle(e.target.value)}
            placeholder="Exam"
            className="flex-1 rounded-lg bg-white/5 px-3 py-2 text-sm text-white/80 outline-none placeholder:text-white/30"
          />
          <input
            type="date"
            value={examDate}
            onChange={(e) => setExamDate(e.target.value)}
            className="rounded-lg bg-white/5 px-3 py-2 text-sm text-white/80"
          />
          <button
            onClick={() => {
              if (examTitle.trim()) {
                addExam(examTitle, examDate);
                setExamTitle("");
                refresh();
              }
            }}
            className="rounded-lg bg-violet-500/70 px-3 py-2 text-xs font-medium text-white hover:bg-violet-500"
          >
            Add
          </button>
        </div>
      </div>

      <div className="rounded-xl border border-white/10 bg-black/30 p-4">
        <h3 className="text-sm font-semibold text-white/80">Today's plan (time blocks)</h3>
        <ul className="mt-2 space-y-1 text-sm text-white/65">
          {getDayPlan(isoDate()).map((b) => (
            <li key={b.id} className="flex items-center justify-between">
              <span className={b.done ? "line-through text-white/35" : ""}>
                {b.start}–{b.end} · {b.label} ({b.kind})
              </span>
              {!b.done && (
                <button
                  onClick={() => {
                    completeTimeBlock(b.id);
                    refresh();
                  }}
                  className="rounded bg-emerald-500/40 px-2 py-0.5 text-xs text-white"
                >
                  done
                </button>
              )}
            </li>
          ))}
          {getDayPlan(isoDate()).length === 0 && (
            <li className="text-xs text-white/40">No blocks planned today.</li>
          )}
        </ul>
        <button
          onClick={() => {
            addTimeBlock(isoDate(), "16:00", "17:00", "Study block", "study");
            refresh();
          }}
          className="mt-2 rounded-lg bg-white/10 px-3 py-1.5 text-xs text-white/80 hover:bg-white/20"
        >
          + Add 16:00–17:00 study block
        </button>
      </div>
    </div>
  );
}

function ScreenTab({ refresh }: { refresh: () => void }) {
  const today = isoDate();
  const [app, setApp] = useState("");
  const [minutes, setMinutes] = useState(30);
  const [sampling, setSampling] = useState(false);
  const budgets = listScreenBudgets();
  const totals = screenMinutesByCategory(today);
  const top = topScreenApps(today);

  const startSampling = () => {
    setSampling(true);
    const loop = async () => {
      for (let i = 0; i < 60 && sampling; i++) {
        try {
          if (!(await bridgeHealth())) break;
          const sample = await screentimeSample();
          if (sample?.process) recordBridgeSample(sample.process, 60);
        } catch {
          break;
        }
        await new Promise((r) => setTimeout(r, 60000));
      }
      setSampling(false);
      refresh();
    };
    void loop();
  };

  return (
    <div className="space-y-4">
      <div className="rounded-xl border border-white/10 bg-black/30 p-4">
        <h3 className="flex items-center gap-2 text-sm font-semibold text-white/80">
          <MonitorSmartphone className="h-4 w-4" /> PC screen time — {today}
        </h3>
        <div className="mt-2 grid grid-cols-2 gap-2 text-xs md:grid-cols-3">
          {CATEGORIES.map((c) => (
            <div key={c} className="rounded-lg bg-white/5 p-2">
              <div className="text-white/45">{c}</div>
              <div className="text-sm font-semibold text-white/85">{totals[c]} min</div>
            </div>
          ))}
        </div>
        {top.length > 0 && (
          <ul className="mt-2 space-y-1 text-xs text-white/55">
            {top.map((t) => (
              <li key={t.app}>
                • {t.app}: {t.minutes} min ({t.category})
              </li>
            ))}
          </ul>
        )}
        <div className="mt-3 flex flex-wrap gap-2">
          <button
            onClick={() => (sampling ? (setSampling(false), refresh()) : startSampling())}
            className={`rounded-lg px-3 py-2 text-xs font-medium text-white ${
              sampling ? "bg-red-500/70 hover:bg-red-500" : "bg-emerald-500/70 hover:bg-emerald-500"
            }`}
          >
            {sampling ? "Stop sampling (bridge)" : "Sample foreground app (needs bridge)"}
          </button>
          <span className="text-xs text-white/40">
            Samples the foreground app once per minute while active. Read-only — window contents are
            never read.
          </span>
        </div>
        <div className="mt-3 flex gap-2">
          <input
            value={app}
            onChange={(e) => setApp(e.target.value)}
            placeholder="Manual entry: app name"
            className="flex-1 rounded-lg bg-white/5 px-3 py-2 text-sm text-white/80 outline-none placeholder:text-white/30"
          />
          <input
            type="number"
            min={1}
            value={minutes}
            onChange={(e) => setMinutes(Number(e.target.value) || 1)}
            className="w-20 rounded-lg bg-white/5 px-3 py-2 text-sm text-white/80"
          />
          <button
            onClick={() => {
              if (app.trim()) {
                logScreenTime(app, minutes);
                setApp("");
                refresh();
              }
            }}
            className="rounded-lg bg-violet-500/70 px-3 py-2 text-xs font-medium text-white hover:bg-violet-500"
          >
            Log
          </button>
        </div>
      </div>

      <div className="rounded-xl border border-white/10 bg-black/30 p-4">
        <h3 className="text-sm font-semibold text-white/80">
          Daily budgets (minutes per category)
        </h3>
        <div className="mt-2 grid grid-cols-2 gap-2 md:grid-cols-3">
          {CATEGORIES.map((c) => {
            const b = budgets.find((x) => x.category === c);
            return (
              <div key={c} className="rounded-lg bg-white/5 p-2">
                <div className="text-xs text-white/45">{c}</div>
                <input
                  type="number"
                  min={0}
                  placeholder="—"
                  value={b?.minutesPerDay ?? ""}
                  onChange={(e) => {
                    const v = Number(e.target.value);
                    if (!Number.isNaN(v)) setScreenBudget(c, v);
                    refresh();
                  }}
                  className="mt-1 w-full rounded bg-white/5 px-2 py-1 text-sm text-white/80"
                />
              </div>
            );
          })}
        </div>
        <p className="mt-2 text-xs text-white/40">
          When a budget is exceeded, ANIS warns you and reports it in the daily summary. It does not
          force-kill apps without your approval.
        </p>
      </div>

      <div className="rounded-xl border border-amber-400/20 bg-amber-500/5 p-4">
        <h3 className="flex items-center gap-2 text-sm font-semibold text-amber-200/90">
          <BatteryCharging className="h-4 w-4" /> Mobile screen time
        </h3>
        <p className="mt-1 text-xs text-amber-100/60">
          ANIS cannot silently read your phone's screen time — Android only exposes it through
          Digital Wellbeing. Open{" "}
          <span className="font-mono">Settings → Digital Wellbeing &amp; parental controls</span> on
          your phone, read today's total, and log it here:
        </p>
        <button
          onClick={() => {
            const mins = window.prompt("Total phone screen time today (minutes):");
            if (mins) {
              logScreenTime("Phone (Digital Wellbeing)", Number(mins) || 0);
              refresh();
            }
          }}
          className="mt-2 rounded-lg bg-amber-500/30 px-3 py-2 text-xs font-medium text-amber-100 hover:bg-amber-500/50"
        >
          Log phone total
        </button>
      </div>
    </div>
  );
}

function GuardianTab({ refresh }: { refresh: () => void }) {
  const g = getGuardian();
  const [target, setTarget] = useState(g.dailyStudyTargetMinutes);
  const [start, setStart] = useState(g.studyStart);
  const [end, setEnd] = useState(g.studyEnd);
  const [strictness, setStrictness] = useState(g.strictness);
  const sleep = bedtimeCheck();

  return (
    <div className="space-y-4">
      <div className="rounded-xl border border-white/10 bg-black/30 p-4">
        <h3 className="text-sm font-semibold text-white/80">
          Guardian mode {g.enabled ? "· ON" : "· OFF"}
        </h3>
        <p className="mt-1 text-xs text-white/50">{guardianNudge()}</p>
        <div className="mt-3 grid grid-cols-2 gap-3 text-sm text-white/70 md:grid-cols-4">
          <label>
            Study start
            <input
              value={start}
              onChange={(e) => setStart(e.target.value)}
              className="mt-1 w-full rounded bg-white/5 px-2 py-1 text-white/80"
            />
          </label>
          <label>
            Study end
            <input
              value={end}
              onChange={(e) => setEnd(e.target.value)}
              className="mt-1 w-full rounded bg-white/5 px-2 py-1 text-white/80"
            />
          </label>
          <label>
            Daily target (min)
            <input
              type="number"
              value={target}
              onChange={(e) => setTarget(Number(e.target.value) || 60)}
              className="mt-1 w-full rounded bg-white/5 px-2 py-1 text-white/80"
            />
          </label>
          <label>
            Strictness
            <select
              value={strictness}
              onChange={(e) => setStrictness(e.target.value as typeof strictness)}
              className="mt-1 w-full rounded bg-white/5 px-2 py-1 text-white/80"
            >
              <option value="gentle">gentle</option>
              <option value="nudge">nudge</option>
              <option value="strict">strict</option>
            </select>
          </label>
        </div>
        <div className="mt-3 flex gap-2">
          <button
            onClick={() => {
              setGuardian({
                enabled: true,
                studyStart: start,
                studyEnd: end,
                dailyStudyTargetMinutes: target,
                strictness,
              });
              refresh();
            }}
            className="rounded-lg bg-violet-500/70 px-3 py-2 text-xs font-medium text-white hover:bg-violet-500"
          >
            {g.enabled ? "Update" : "Turn on"}
          </button>
          {g.enabled && (
            <button
              onClick={() => {
                setGuardian({ enabled: false });
                refresh();
              }}
              className="rounded-lg bg-white/10 px-3 py-2 text-xs text-white/80 hover:bg-white/20"
            >
              Turn off
            </button>
          )}
        </div>
        <p className="mt-2 text-xs text-white/40">
          During study hours ANIS shows nudges, reports honestly in the daily summary, and holds its
          own fun features until the target is met. It cannot lock your PC or force you — that is a
          limit, not a bug.
        </p>
      </div>
      <div className="rounded-xl border border-white/10 bg-black/30 p-4">
        <h3 className="flex items-center gap-2 text-sm font-semibold text-white/80">
          <Bed className="h-4 w-4" /> Sleep schedule
        </h3>
        <p className="mt-1 text-sm text-white/60">{sleep.message}</p>
      </div>
      <div className="rounded-xl border border-white/10 bg-black/30 p-4">
        <h3 className="text-sm font-semibold text-white/80">Weekly report</h3>
        <p className="mt-1 text-sm text-white/60">{morningBriefing()}</p>
      </div>
    </div>
  );
}

function PowerTab({ refresh }: { refresh: () => void }) {
  const [pending, setPending] = useState<PowerActionId | null>(null);
  const [batchInput, setBatchInput] = useState("");
  const [batchResult, setBatchResult] = useState<string>("");

  const ACTIONS: { id: PowerActionId; label: string; danger?: boolean }[] = [
    { id: "lock", label: "Lock PC" },
    { id: "sleep", label: "Sleep" },
    { id: "restart", label: "Restart", danger: true },
    { id: "shutdown", label: "Shut down", danger: true },
    { id: "reset", label: "Reset (opens Windows Recovery)", danger: true },
  ];

  const confirmAndRun = async (id: PowerActionId) => {
    const plan = powerActionPlan(id);
    const ok = window.confirm(
      `${plan.summary}\n\n${plan.effect}\n\nReversible: ${plan.reversible ? "yes" : "no"}\n\nConfirm this one action?`,
    );
    if (!ok) return;
    try {
      if (plan.execution === "bridge-power" && plan.bridgeAction) {
        const grant = await requestApproval(plan.bridgeAction, {});
        await callBridgeAction(plan.bridgeAction, {}, true, grant.approvalId);
      } else if (plan.settingsUri) {
        const grant = await requestApproval("recovery.open", {});
        await callBridgeAction("recovery.open", {}, true, grant.approvalId);
      }
      window.alert(`Done: ${plan.summary}`);
    } catch (e) {
      window.alert(
        e instanceof Error
          ? `${e.message}\n\nThe local bridge must be running for PC actions. Start it with scripts\\START_ANIS_LOCAL_BRIDGE.ps1`
          : "Bridge unavailable",
      );
    }
    setPending(null);
    refresh();
  };

  const runBatch = () => {
    const actions: RapidAction[] = batchInput
      .split(";")
      .map((s) => s.trim())
      .filter(Boolean)
      .map((s) =>
        /^https?:\/\//i.test(s) ? { kind: "open-url", value: s } : { kind: "open-app", value: s },
      );
    const plan = planRapidBatch(actions);
    const lines = [
      ...plan.steps.map((s) => `✓ ${s.summary}`),
      ...plan.rejected.map((r) => `✗ ${r.value}: ${r.reason}`),
      plan.note,
    ];
    setBatchResult(lines.join("\n"));
    refresh();
  };

  return (
    <div className="space-y-4">
      <div className="rounded-xl border border-white/10 bg-black/30 p-4">
        <h3 className="flex items-center gap-2 text-sm font-semibold text-white/80">
          <Power className="h-4 w-4" /> Quick power actions
        </h3>
        <p className="mt-1 text-xs text-white/50">
          Each action asks ONE confirmation — no long approval ceremony, but never zero
          confirmations (a misheard voice command must never power off your PC). Needs the local
          bridge running.
        </p>
        <div className="mt-3 flex flex-wrap gap-2">
          {ACTIONS.map((a) => (
            <button
              key={a.id}
              onClick={() => {
                setPending(a.id);
                void confirmAndRun(a.id);
              }}
              className={`rounded-lg px-3 py-2 text-xs font-medium text-white ${
                a.danger ? "bg-red-500/60 hover:bg-red-500" : "bg-white/10 hover:bg-white/20"
              }`}
            >
              {a.label}
            </button>
          ))}
        </div>
        {pending && <p className="mt-2 text-xs text-white/40">Confirming: {pending}…</p>}
      </div>

      <div className="rounded-xl border border-white/10 bg-black/30 p-4">
        <h3 className="text-sm font-semibold text-white/80">Rapid batch (open things fast)</h3>
        <p className="mt-1 text-xs text-white/50">
          Separate steps with <span className="font-mono">;</span> — URLs open in Edge, app names
          launch. One confirmation runs the whole batch. Messaging, liking and typing into other
          apps are rejected: automating them violates platform rules and risks your accounts.
        </p>
        <textarea
          value={batchInput}
          onChange={(e) => setBatchInput(e.target.value)}
          rows={2}
          placeholder="https://web.whatsapp.com; notepad; https://youtube.com/results?search_query=study+with+me"
          className="mt-2 w-full rounded-lg bg-white/5 px-3 py-2 text-sm text-white/80 outline-none placeholder:text-white/30"
        />
        <button
          onClick={runBatch}
          className="mt-2 rounded-lg bg-violet-500/70 px-3 py-2 text-xs font-medium text-white hover:bg-violet-500"
        >
          Plan batch
        </button>
        {batchResult && (
          <pre className="mt-2 whitespace-pre-wrap rounded-lg bg-black/40 p-3 text-xs text-white/60">
            {batchResult}
          </pre>
        )}
      </div>
    </div>
  );
}
