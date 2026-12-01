import { useEffect, useState } from "react";
import { Bot, CheckCircle2, Circle, Flame, Pause, Play, Plus, RotateCcw, Search, Trash2 } from "lucide-react";
import { ANIS_AGENTS } from "@/lib/anis-agents";
import { makeId, type HabitItem } from "@/lib/anis-store";

interface ProductivityAgentsPanelProps {
  activeAgent: string | null;
  habits: HabitItem[];
  onChangeHabits: (next: HabitItem[]) => void;
  onRunAgent: (agentName: string, prompt: string) => void;
}

export function ProductivityAgentsPanel({
  activeAgent,
  habits,
  onChangeHabits,
  onRunAgent,
}: ProductivityAgentsPanelProps) {
  const [query, setQuery] = useState("");
  const [habitName, setHabitName] = useState("");
  const [pomodoroSec, setPomodoroSec] = useState(25 * 60);
  const [pomodoroRunning, setPomodoroRunning] = useState(false);
  const [isBreak, setIsBreak] = useState(false);

  useEffect(() => {
    if (!pomodoroRunning) return;
    const id = window.setInterval(() => {
      setPomodoroSec((prev) => {
        if (prev <= 1) {
          setPomodoroRunning(false);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [pomodoroRunning]);

  const mins = String(Math.floor(pomodoroSec / 60)).padStart(2, "0");
  const secs = String(pomodoroSec % 60).padStart(2, "0");

  const filteredAgents = ANIS_AGENTS.filter(
    (a) =>
      a.name.toLowerCase().includes(query.toLowerCase()) ||
      a.role.toLowerCase().includes(query.toLowerCase()),
  );

  const handleAddHabit = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = habitName.trim();
    if (!clean) return;
    onChangeHabits([{ id: makeId("habit"), name: clean, streak: 0, doneToday: false }, ...habits]);
    setHabitName("");
  };

  const handleToggleHabit = (id: string) => {
    onChangeHabits(
      habits.map((h) => {
        if (h.id !== id) return h;
        const nextDone = !h.doneToday;
        return { ...h, doneToday: nextDone, streak: nextDone ? h.streak + 1 : Math.max(0, h.streak - 1) };
      }),
    );
  };

  return (
    <div className="flex flex-col gap-3">
      <section className="hud-card p-3.5">
        <div className="mb-2 flex items-center justify-between">
          <span className="hud-label">POMODORO FOCUS</span>
          <span className="font-mono text-[10px] text-primary">{isBreak ? "BREAK 5M" : "FOCUS 25M"}</span>
        </div>
        <div className="flex items-center justify-between gap-2">
          <span className="font-mono text-2xl font-bold tracking-wider text-foreground">
            {mins}:{secs}
          </span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setPomodoroRunning((r) => !r)}
              className="hud-glow-btn flex items-center gap-1 rounded-md px-2.5 py-1.5 text-xs font-semibold"
            >
              {pomodoroRunning ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
              <span>{pomodoroRunning ? "Pause" : "Start"}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setPomodoroRunning(false);
                const nextBreak = !isBreak;
                setIsBreak(nextBreak);
                setPomodoroSec(nextBreak ? 5 * 60 : 25 * 60);
              }}
              className="rounded-md border border-border px-2 py-1.5 text-[11px] text-muted-foreground hover:text-foreground"
            >
              {isBreak ? "25m" : "5m"}
            </button>
            <button
              type="button"
              aria-label="Reset timer"
              onClick={() => {
                setPomodoroRunning(false);
                setPomodoroSec(isBreak ? 5 * 60 : 25 * 60);
              }}
              className="rounded-md border border-border p-1.5 text-muted-foreground hover:text-foreground"
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </section>

      <section className="hud-card p-3.5">
        <div className="mb-2 flex items-center justify-between">
          <span className="hud-label">DAILY HABITS</span>
          <span className="font-mono text-[10px] text-muted-foreground">{habits.length} TRACKED</span>
        </div>
        <form onSubmit={handleAddHabit} className="mb-2 flex gap-1.5">
          <input
            type="text"
            value={habitName}
            onChange={(e) => setHabitName(e.target.value)}
            placeholder="Add a daily habit..."
            className="h-8 flex-1 rounded-md border border-input bg-secondary/40 px-2.5 text-xs text-foreground placeholder:text-muted-foreground focus:border-primary focus:outline-none"
          />
          <button
            type="submit"
            disabled={!habitName.trim()}
            aria-label="Add habit"
            className="rounded-md border border-primary/40 bg-accent/60 px-2.5 text-primary hover:bg-primary hover:text-primary-foreground disabled:opacity-40"
          >
            <Plus className="h-3.5 w-3.5" />
          </button>
        </form>
        <div className="hud-scroll max-h-28 space-y-1 overflow-y-auto">
          {habits.length === 0 ? (
            <p className="text-[11px] text-muted-foreground">Track study, coding, or wellness streaks here.</p>
          ) : (
            habits.map((h) => (
              <div
                key={h.id}
                className="flex items-center justify-between gap-2 rounded border border-border/60 bg-secondary/30 px-2 py-1 text-xs"
              >
                <button
                  type="button"
                  onClick={() => handleToggleHabit(h.id)}
                  className="flex min-w-0 flex-1 items-center gap-1.5 text-left"
                >
                  {h.doneToday ? (
                    <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-[var(--hud-online)]" />
                  ) : (
                    <Circle className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                  )}
                  <span className={h.doneToday ? "truncate text-muted-foreground line-through" : "truncate text-foreground"}>
                    {h.name}
                  </span>
                </button>
                <span className="flex items-center gap-0.5 font-mono text-[10px] text-primary">
                  <Flame className="h-3 w-3" />
                  {h.streak}
                </span>
                <button
                  type="button"
                  onClick={() => onChangeHabits(habits.filter((x) => x.id !== h.id))}
                  aria-label={`Delete ${h.name}`}
                  className="text-muted-foreground hover:text-destructive"
                >
                  <Trash2 className="h-3 w-3" />
                </button>
              </div>
            ))
          )}
        </div>
      </section>

      <section className="hud-card flex flex-col gap-2 p-3.5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1.5">
            <Bot className="h-3.5 w-3.5 text-primary" />
            <span className="hud-label">20 SPECIALIZED AGENTS</span>
          </div>
          <span className="font-mono text-[10px] text-primary">{filteredAgents.length}/20</span>
        </div>
        <div className="relative">
          <Search className="pointer-events-none absolute top-2 left-2.5 h-3.5 w-3.5 text-muted-foreground" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filter 20 agents..."
            className="h-7.5 w-full rounded-md border border-input bg-secondary/40 pr-2.5 pl-8 text-xs text-foreground placeholder:text-muted-foreground focus:border-primary focus:outline-none"
          />
        </div>
        <div className="hud-scroll max-h-56 space-y-1.5 overflow-y-auto pr-0.5">
          {filteredAgents.map((agent) => {
            const isRunning = activeAgent === agent.name;
            return (
              <div
                key={agent.id}
                className={`rounded-md border px-2.5 py-1.5 text-xs ${
                  isRunning ? "border-primary/60 bg-accent/50" : "border-border/70 bg-secondary/30"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="truncate font-semibold text-foreground">{agent.name}</span>
                  <div className="flex items-center gap-1.5">
                    <span className="rounded bg-secondary px-1.5 py-0.5 font-mono text-[9px] text-muted-foreground">
                      {agent.tier}
                    </span>
                    <button
                      type="button"
                      onClick={() => onRunAgent(agent.name, agent.quickPrompt)}
                      className="rounded border border-primary/40 bg-accent/60 px-2 py-0.5 font-mono text-[10px] text-primary hover:bg-primary hover:text-primary-foreground"
                    >
                      RUN
                    </button>
                  </div>
                </div>
                <p className="mt-0.5 text-[10px] text-muted-foreground">{agent.role}</p>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}