// ANIS 3.0 — Optional mode panels 10–12:
//   Agent Headquarters · Knowledge Vault · Automation Workshop
// These render real registry/ledger/workflow data. They never fake agent
// activity: a worker that is not executing is shown as REGISTERED/IDLE.

import { useEffect, useMemo, useState } from "react";
import {
  Activity,
  Bot,
  CheckCircle2,
  Clock,
  Database,
  Pause,
  Play,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  Workflow,
} from "lucide-react";
import {
  ANIS_EXECUTIVE,
  DEPARTMENT_LEADERS,
  migrationReport,
  type AgentRunState,
} from "@/lib/anis/workforce";
import { SKILL_COUNT } from "@/lib/anis/skills";
import { anisLedger, anisOrchestrator } from "@/lib/anis/runtime";
import type { TaskRecord } from "@/lib/anis/task-ledger";
import { downloadJsonFile } from "@/lib/anis-store";

const STATE_STYLES: Record<AgentRunState, string> = {
  REGISTERED: "text-slate-400",
  IDLE: "text-slate-400",
  QUEUED: "text-amber-300",
  RUNNING: "text-cyan-300",
  WAITING_APPROVAL: "text-amber-300",
  PAUSED: "text-slate-500",
  FAILED: "text-rose-300",
  BLOCKED: "text-rose-300",
  COMPLETED: "text-emerald-300",
};

// ---------------------------------------------------------------------------
// Mode 10 — Agent Headquarters
// ---------------------------------------------------------------------------

export function AgentHeadquartersPanel() {
  const [version, setVersion] = useState(0);
  const [openLeader, setOpenLeader] = useState<string | null>(DEPARTMENT_LEADERS[0]?.id ?? null);
  const [queue, setQueue] = useState<TaskRecord[]>([]);

  useEffect(() => {
    setQueue(anisLedger.all());
    const timer = window.setInterval(() => {
      setQueue(anisLedger.all());
      setVersion((v) => v + 1);
    }, 5000);
    return () => window.clearInterval(timer);
  }, []);

  const paused = anisOrchestrator.getLimits().pausedDepartments;
  const migration = useMemo(() => migrationReport(), [version]);

  const stateCount = (state: AgentRunState) => queue.filter((t) => t.state === state).length;

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto">
      <div className="hud-card p-4">
        <div className="mb-2 flex items-center gap-2">
          <Bot className="h-4 w-4 text-primary" />
          <span className="hud-label">ANIS EXECUTIVE OVERVIEW</span>
        </div>
        <p className="text-xs text-muted-foreground">
          {ANIS_EXECUTIVE.name} — {ANIS_EXECUTIVE.role}. One assistant identity;{" "}
          {DEPARTMENT_LEADERS.length} department leaders; {DEPARTMENT_LEADERS.length * 10}{" "}
          specialist workers; {SKILL_COUNT} registered skills.
        </p>
        <div className="mt-3 grid grid-cols-2 gap-2 font-mono text-[11px] sm:grid-cols-4 lg:grid-cols-6">
          {(
            [
              "QUEUED",
              "RUNNING",
              "WAITING_APPROVAL",
              "PAUSED",
              "FAILED",
              "COMPLETED",
            ] as AgentRunState[]
          ).map((s) => (
            <div key={s} className="rounded-lg border border-border/60 bg-secondary/30 px-2 py-1.5">
              <div className={`text-xs font-bold ${STATE_STYLES[s]}`}>{stateCount(s)}</div>
              <div className="text-[9px] tracking-wider text-muted-foreground">
                {s.replace("_", " ")}
              </div>
            </div>
          ))}
        </div>
      </div>

      {DEPARTMENT_LEADERS.map((leader) => {
        const isPaused = paused.includes(leader.id);
        const isOpen = openLeader === leader.id;
        return (
          <div key={leader.id} className="hud-card p-3.5">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setOpenLeader(isOpen ? null : leader.id)}
                className="flex min-w-0 flex-1 items-center gap-2 text-left"
                aria-expanded={isOpen}
              >
                <span className="hud-label truncate">{leader.name}</span>
                <span className="rounded-full border border-border px-1.5 py-0.5 font-mono text-[9px] text-muted-foreground">
                  10 WORKERS
                </span>
              </button>
              <button
                type="button"
                onClick={() => {
                  if (isPaused) anisOrchestrator.resumeDepartment(leader.id);
                  else anisOrchestrator.pauseDepartment(leader.id);
                  setVersion((v) => v + 1);
                }}
                className={`flex items-center gap-1 rounded-md border px-2 py-1 font-mono text-[10px] transition-colors ${
                  isPaused
                    ? "border-emerald-500/40 text-emerald-300 hover:bg-emerald-500/10"
                    : "border-amber-500/40 text-amber-300 hover:bg-amber-500/10"
                }`}
              >
                {isPaused ? <Play className="h-3 w-3" /> : <Pause className="h-3 w-3" />}
                {isPaused ? "RESUME" : "PAUSE DEPT"}
              </button>
            </div>
            <p className="mt-1 text-[11px] text-muted-foreground">{leader.department}</p>

            {isOpen && (
              <div className="mt-3 grid grid-cols-1 gap-1.5 sm:grid-cols-2 lg:grid-cols-5">
                {leader.workers.map((worker) => (
                  <div
                    key={worker.id}
                    className="rounded-lg border border-border/60 bg-secondary/20 p-2"
                  >
                    <div className="font-mono text-[11px] font-semibold text-foreground">
                      {worker.name}
                    </div>
                    <div className="font-mono text-[9px] text-muted-foreground">{worker.id}</div>
                    <div className="mt-1 flex items-center gap-1 font-mono text-[9px]">
                      <span className={STATE_STYLES.REGISTERED}>● REGISTERED</span>
                      <span className="text-muted-foreground">· {worker.tier}</span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        );
      })}

      <div className="hud-card p-4">
        <div className="mb-2 flex items-center gap-2">
          <Activity className="h-4 w-4 text-primary" />
          <span className="hud-label">LEGACY AGENT MIGRATION MAP (30 IDS)</span>
        </div>
        <div className="hud-scroll max-h-56 space-y-1 overflow-y-auto font-mono text-[10px] text-muted-foreground">
          {migration.map((m) => (
            <div key={m.legacyId} className="flex flex-wrap gap-1">
              <span className="text-foreground">{m.legacyId}</span>
              <span>→</span>
              <span className="text-primary">{m.canonical.join(" + ")}</span>
              <span>({m.leader ?? "ANIS executive"})</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Mode 11 — Knowledge Vault
// ---------------------------------------------------------------------------

export function KnowledgeVaultPanel() {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<TaskRecord[]>([]);

  const runSearch = (q: string) => {
    setQuery(q);
    setResults(q.trim() ? anisLedger.search(q) : anisLedger.all().slice(0, 30));
  };

  useEffect(() => {
    setResults(anisLedger.all().slice(0, 30));
  }, []);

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto">
      <div className="hud-card p-4">
        <div className="mb-3 flex items-center gap-2">
          <Database className="h-4 w-4 text-primary" />
          <span className="hud-label">KNOWLEDGE VAULT — TASK MEMORY & ARTIFACTS</span>
        </div>
        <div className="flex gap-2">
          <div className="relative flex-1">
            <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
            <input
              value={query}
              onChange={(e) => runSearch(e.target.value)}
              placeholder="Search completed tasks, requests, outcomes… (try: what did you finish)"
              className="w-full rounded-lg border border-border bg-background py-2 pl-8 pr-3 text-sm text-foreground outline-none focus:ring-2 focus:ring-primary"
            />
          </div>
          <button
            type="button"
            onClick={() => downloadJsonFile("anis-knowledge-vault-export.json", anisLedger.all())}
            className="rounded-lg border border-border px-3 py-2 font-mono text-[11px] text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
          >
            EXPORT
          </button>
        </div>
      </div>

      {results.length === 0 && (
        <div className="hud-card p-6 text-center text-xs text-muted-foreground">
          No task memory yet. Tasks recorded by ANIS appear here with checkpoints, evidence and
          outcomes.
        </div>
      )}

      {results.map((task) => (
        <div key={task.id} className="hud-card p-3.5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-sm font-semibold text-foreground">{task.title}</span>
            <span
              className={`rounded-full border border-border px-2 py-0.5 font-mono text-[9px] ${STATE_STYLES[task.state as AgentRunState] ?? "text-slate-400"}`}
            >
              {task.state}
            </span>
            <span className="ml-auto flex items-center gap-1 font-mono text-[10px] text-muted-foreground">
              <Clock className="h-3 w-3" /> {new Date(task.createdAt).toLocaleString()}
            </span>
            <button
              type="button"
              aria-label={`Delete task memory ${task.title}`}
              onClick={() => {
                anisLedger.cancel(task.id, "Deleted by owner in Knowledge Vault");
                runSearch(query);
              }}
              className="rounded p-1 text-muted-foreground transition-colors hover:text-rose-300"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          </div>
          <p className="mt-1 text-[11px] text-muted-foreground">“{task.originalRequest}”</p>
          {task.completion && (
            <p className="mt-1 text-[11px] text-emerald-300/80">
              ✓ {task.completion.outcomeSummary}
            </p>
          )}
          {task.checkpoints.length > 0 && (
            <p className="mt-1 font-mono text-[10px] text-muted-foreground">
              {task.checkpoints.length} checkpoint(s) · last:{" "}
              {task.checkpoints[task.checkpoints.length - 1].step}
            </p>
          )}
        </div>
      ))}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Mode 12 — Automation Workshop
// ---------------------------------------------------------------------------

interface WorkflowStep {
  kind: string;
  detail: string;
}

interface AnisWorkflow {
  id: string;
  name: string;
  steps: WorkflowStep[];
  history: Array<{
    at: string;
    result: "dry-run-ok" | "dry-run-failed" | "needs-approval" | "executed";
  }>;
}

const WORKFLOW_KEY = "anis3_workflows_v1";
const ACTION_ALLOWLIST = [
  "open-settings-page",
  "organize-files",
  "focus-session",
  "draft-social-post",
  "speak-text",
  "run-agent-prompt",
];

function loadWorkflows(): AnisWorkflow[] {
  try {
    const raw = window.localStorage.getItem(WORKFLOW_KEY);
    return raw ? (JSON.parse(raw) as AnisWorkflow[]) : [];
  } catch {
    return [];
  }
}

function saveWorkflows(list: AnisWorkflow[]): void {
  try {
    window.localStorage.setItem(WORKFLOW_KEY, JSON.stringify(list));
  } catch {
    // storage quota
  }
}

export function AutomationWorkshopPanel() {
  const [workflows, setWorkflows] = useState<AnisWorkflow[]>([]);
  const [name, setName] = useState("");
  const [stepsText, setStepsText] = useState("");

  useEffect(() => {
    setWorkflows(loadWorkflows());
  }, []);

  const update = (next: AnisWorkflow[]) => {
    setWorkflows(next);
    saveWorkflows(next);
  };

  const validate = (steps: WorkflowStep[]): { ok: boolean; problems: string[] } => {
    const problems: string[] = [];
    if (steps.length === 0) problems.push("Workflow has no steps.");
    if (steps.length > 20) problems.push("Workflows are bounded to 20 steps.");
    steps.forEach((s, i) => {
      if (!ACTION_ALLOWLIST.includes(s.kind))
        problems.push(`Step ${i + 1}: unknown action "${s.kind}".`);
    });
    return { ok: problems.length === 0, problems };
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto">
      <div className="hud-card p-4">
        <div className="mb-2 flex items-center gap-2">
          <Workflow className="h-4 w-4 text-primary" />
          <span className="hud-label">AUTOMATION WORKSHOP</span>
        </div>
        <p className="text-xs text-muted-foreground">
          Build owner-approved automation sequences. Every state-changing step still requires
          individual approval at run time. Actions available: {ACTION_ALLOWLIST.join(", ")}.
        </p>
      </div>

      <div className="hud-card p-4">
        <div className="grid gap-2 sm:grid-cols-[1fr_2fr_auto]">
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Workflow name"
            className="rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground outline-none focus:ring-2 focus:ring-primary"
          />
          <input
            value={stepsText}
            onChange={(e) => setStepsText(e.target.value)}
            placeholder="Steps, one per line: kind | detail"
            className="rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground outline-none focus:ring-2 focus:ring-primary"
          />
          <button
            type="button"
            onClick={() => {
              const steps: WorkflowStep[] = stepsText
                .split("\n")
                .map((line) => line.split("|", 2))
                .filter((parts) => parts[0]?.trim())
                .map((parts) => ({ kind: parts[0].trim(), detail: (parts[1] ?? "").trim() }));
              if (!name.trim() || steps.length === 0) return;
              update([
                ...loadWorkflows(),
                { id: `wf_${Date.now()}`, name: name.trim(), steps, history: [] },
              ]);
              setName("");
              setStepsText("");
            }}
            className="hud-glow-btn flex items-center justify-center gap-1 rounded-lg px-4 py-2 text-xs font-semibold"
          >
            <Plus className="h-3.5 w-3.5" /> CREATE
          </button>
        </div>
      </div>

      {workflows.length === 0 && (
        <div className="hud-card p-6 text-center text-xs text-muted-foreground">
          No workflows saved yet.
        </div>
      )}

      {workflows.map((wf) => {
        const validation = validate(wf.steps);
        return (
          <div key={wf.id} className="hud-card p-3.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-sm font-semibold text-foreground">{wf.name}</span>
              <span className="font-mono text-[10px] text-muted-foreground">
                {wf.steps.length} steps
              </span>
              <div className="ml-auto flex gap-1.5">
                <button
                  type="button"
                  onClick={() =>
                    update(
                      loadWorkflows().map((w) =>
                        w.id === wf.id
                          ? {
                              ...w,
                              history: [
                                {
                                  at: new Date().toISOString(),
                                  result: validation.ok
                                    ? ("dry-run-ok" as const)
                                    : ("dry-run-failed" as const),
                                },
                                ...w.history,
                              ],
                            }
                          : w,
                      ),
                    )
                  }
                  className="rounded-md border border-border px-2 py-1 font-mono text-[10px] text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
                >
                  DRY RUN
                </button>
                <button
                  type="button"
                  onClick={() =>
                    update(
                      loadWorkflows().map((w) =>
                        w.id === wf.id
                          ? {
                              ...w,
                              history: [
                                { at: new Date().toISOString(), result: "needs-approval" as const },
                                ...w.history,
                              ],
                            }
                          : w,
                      ),
                    )
                  }
                  className="rounded-md border border-amber-500/40 px-2 py-1 font-mono text-[10px] text-amber-300 transition-colors hover:bg-amber-500/10"
                >
                  REQUEST RUN
                </button>
                <button
                  type="button"
                  aria-label={`Delete workflow ${wf.name}`}
                  onClick={() => update(loadWorkflows().filter((w) => w.id !== wf.id))}
                  className="rounded p-1 text-muted-foreground transition-colors hover:text-rose-300"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
            <ul className="mt-2 space-y-1 font-mono text-[10px] text-muted-foreground">
              {wf.steps.map((s, i) => (
                <li key={i} className="flex items-center gap-1.5">
                  <CheckCircle2
                    className={`h-3 w-3 ${validation.ok ? "text-emerald-400" : "text-rose-400"}`}
                  />
                  {s.kind} — {s.detail || "(no detail)"}
                </li>
              ))}
            </ul>
            {!validation.ok && (
              <ul className="mt-1.5 space-y-0.5 font-mono text-[10px] text-rose-300">
                {validation.problems.map((p, i) => (
                  <li key={i}>! {p}</li>
                ))}
              </ul>
            )}
            {wf.history.length > 0 && (
              <p className="mt-2 font-mono text-[10px] text-muted-foreground">
                <RefreshCw className="mr-1 inline h-3 w-3" />
                {wf.history
                  .slice(0, 3)
                  .map((h) => `${new Date(h.at).toLocaleTimeString()} ${h.result}`)
                  .join(" · ")}
              </p>
            )}
          </div>
        );
      })}
    </div>
  );
}
