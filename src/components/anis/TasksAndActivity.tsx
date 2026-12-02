import { useState } from "react";
import { Check, ListTodo, Plus, Trash2 } from "lucide-react";
import type { ActivityEntry, AnisTask } from "@/lib/anis-store";

interface TasksAndActivityProps {
  tasks: AnisTask[];
  activity: ActivityEntry[];
  onAddTask: (title: string) => void;
  onToggleTask: (id: string) => void;
  onDeleteTask: (id: string) => void;
}

export function TasksAndActivity({
  tasks,
  activity,
  onAddTask,
  onToggleTask,
  onDeleteTask,
}: TasksAndActivityProps) {
  const [text, setText] = useState("");
  const openCount = tasks.filter((t) => !t.completed).length;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = text.trim();
    if (!clean) return;
    onAddTask(clean);
    setText("");
  };

  return (
    <div className="grid grid-cols-1 gap-3 lg:grid-cols-[1fr_320px]">
      <section className="hud-card p-3.5">
        <div className="mb-2.5 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <ListTodo className="h-3.5 w-3.5 text-primary" />
            <span className="hud-label">TASKS &amp; REMINDERS</span>
          </div>
          <span className="font-mono text-[11px] tracking-[0.14em] text-muted-foreground">{openCount} OPEN</span>
        </div>

        <form onSubmit={handleSubmit} className="flex items-center gap-2">
          <input
            type="text"
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="Add a task..."
            aria-label="New task"
            className="h-9 min-w-0 flex-1 rounded-md border border-input bg-secondary/40 px-3 text-xs text-foreground placeholder:text-muted-foreground focus:border-primary focus:outline-none"
          />
          <button
            type="submit"
            aria-label="Add task"
            className="hud-glow-btn flex h-9 w-9 shrink-0 items-center justify-center rounded-md"
          >
            <Plus className="h-4 w-4" />
          </button>
        </form>

        {tasks.length === 0 ? (
          <p className="mt-2.5 text-xs text-muted-foreground">
            No tasks yet. Type one above or say “Task: buy milk”.
          </p>
        ) : (
          <ul className="hud-scroll mt-3 max-h-36 space-y-1.5 overflow-y-auto pr-1">
            {tasks.map((task) => (
              <li
                key={task.id}
                className="flex items-center justify-between gap-2 rounded-md border border-border/70 bg-secondary/30 px-2.5 py-1.5 text-xs"
              >
                <button
                  type="button"
                  onClick={() => onToggleTask(task.id)}
                  className="flex min-w-0 flex-1 items-center gap-2 text-left"
                >
                  <span
                    className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border ${
                      task.completed
                        ? "border-primary bg-primary text-primary-foreground"
                        : "border-muted-foreground/60"
                    }`}
                  >
                    {task.completed && <Check className="h-3 w-3" />}
                  </span>
                  <span className={task.completed ? "truncate text-muted-foreground line-through" : "truncate text-foreground"}>
                    {task.title}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => onDeleteTask(task.id)}
                  aria-label={`Delete task ${task.title}`}
                  className="text-muted-foreground transition-colors hover:text-destructive"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="hud-card flex flex-col p-3.5">
        <h3 className="hud-label mb-2">ACTIVITY LOG</h3>
        {activity.length === 0 ? (
          <p className="text-xs text-muted-foreground">Actions you take appear here.</p>
        ) : (
          <ul className="hud-scroll max-h-36 space-y-1.5 overflow-y-auto pr-1 font-mono text-[11px]">
            {activity.map((entry) => (
              <li key={entry.id} className="flex items-baseline justify-between gap-2 border-b border-border/50 pb-1 last:border-b-0">
                <span className="truncate text-foreground/90">{entry.text}</span>
                <span className="shrink-0 text-[10px] text-muted-foreground">{entry.timestamp}</span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}