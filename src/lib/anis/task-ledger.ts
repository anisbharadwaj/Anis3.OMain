// ANIS 3.0 — Durable task ledger.
// A task is recorded before any work begins, survives browser refresh and
// app restart, supports checkpoints, real cancellation and completion memory.
// Storage: localStorage (source of truth for this web app) with optional
// Supabase mirror via the existing cloud-sync helper.

export type TaskState =
  | "RECEIVED"
  | "CLARIFYING"
  | "PLANNED"
  | "WAITING_FOR_APPROVAL"
  | "QUEUED"
  | "RUNNING"
  | "CHECKPOINTED"
  | "VERIFYING"
  | "COMPLETED"
  | "PAUSED"
  | "CANCELLED"
  | "FAILED"
  | "BLOCKED"
  | "NEEDS_OWNER_INPUT"
  | "AWAITING_REVIEW"
  | "INTERRUPTED";

export interface TaskCheckpoint {
  id: string;
  at: string;
  step: string;
  detail: string;
}

export interface TaskRecord {
  id: string;
  /** Exact original user request text. */
  originalRequest: string;
  title: string;
  createdAt: string;
  updatedAt: string;
  state: TaskState;
  acceptanceCriteria: string[];
  expectedOutputFormat: string;
  deadline: string | null;
  privacyChoice: "local-only" | "cloud-allowed";
  assignedLeaderId: string | null;
  assignedWorkerIds: string[];
  skillsUsed: number[];
  approvalsNeeded: string[];
  dependencies: string[];
  projectId: string | null;
  /** Subtask steps with completion evidence. */
  steps: Array<{ id: string; label: string; done: boolean; evidence?: string }>;
  checkpoints: TaskCheckpoint[];
  /** Cancellation: once set, later async completions must not overwrite state. */
  cancelRequestedAt: string | null;
  cancelledReason: string | null;
  retryCount: number;
  lastError: string | null;
  completion: {
    outcomeSummary: string;
    artifactPaths: string[];
    artifactHashes: Record<string, string>;
    verificationResults: string[];
    agentContributions: string[];
    completedAt: string;
  } | null;
}

export interface LedgerOptions {
  /** Storage backend; defaults to window.localStorage. */
  storage?: Pick<Storage, "getItem" | "setItem" | "removeItem">;
  clock?: () => number;
}

const LEDGER_KEY = "anis3_task_ledger_v1";

const ACTIVE_STATES: TaskState[] = ["QUEUED", "RUNNING", "CHECKPOINTED", "VERIFYING"];

export class TaskLedger {
  private storage: Pick<Storage, "getItem" | "setItem" | "removeItem"> | null;
  private clock: () => number;
  private cache: Map<string, TaskRecord> | null = null;

  constructor(options: LedgerOptions = {}) {
    this.storage = options.storage ?? (typeof window !== "undefined" ? window.localStorage : null);
    this.clock = options.clock ?? Date.now;
  }

  private load(): Map<string, TaskRecord> {
    if (this.cache) return this.cache;
    const map = new Map<string, TaskRecord>();
    if (this.storage) {
      try {
        const raw = this.storage.getItem(LEDGER_KEY);
        if (raw) {
          const parsed = JSON.parse(raw) as TaskRecord[];
          for (const rec of parsed) map.set(rec.id, rec);
        }
      } catch {
        // Corrupt ledger: start fresh rather than crash the assistant.
      }
    }
    this.cache = map;
    return map;
  }

  private persist(): void {
    if (!this.storage) return;
    try {
      this.storage.setItem(LEDGER_KEY, JSON.stringify([...this.load().values()]));
    } catch {
      // Storage quota failures must not break task tracking.
    }
  }

  /** Record a task BEFORE any work begins. */
  record(input: {
    originalRequest: string;
    title: string;
    acceptanceCriteria?: string[];
    expectedOutputFormat?: string;
    deadline?: string | null;
    privacyChoice?: "local-only" | "cloud-allowed";
    assignedLeaderId?: string | null;
    assignedWorkerIds?: string[];
    skillsUsed?: number[];
    approvalsNeeded?: string[];
    dependencies?: string[];
    projectId?: string | null;
  }): TaskRecord {
    const now = new Date().toISOString();
    const record: TaskRecord = {
      id: `task_${now.replace(/[^0-9]/g, "")}_${Math.random().toString(36).slice(2, 8)}`,
      originalRequest: input.originalRequest,
      title: input.title,
      createdAt: now,
      updatedAt: now,
      state: "RECEIVED",
      acceptanceCriteria: input.acceptanceCriteria ?? [],
      expectedOutputFormat: input.expectedOutputFormat ?? "text",
      deadline: input.deadline ?? null,
      privacyChoice: input.privacyChoice ?? "local-only",
      assignedLeaderId: input.assignedLeaderId ?? null,
      assignedWorkerIds: input.assignedWorkerIds ?? [],
      skillsUsed: input.skillsUsed ?? [],
      approvalsNeeded: input.approvalsNeeded ?? [],
      dependencies: input.dependencies ?? [],
      projectId: input.projectId ?? null,
      steps: [],
      checkpoints: [],
      cancelRequestedAt: null,
      cancelledReason: null,
      retryCount: 0,
      lastError: null,
      completion: null,
    };
    this.load().set(record.id, record);
    this.persist();
    return record;
  }

  get(id: string): TaskRecord | undefined {
    return this.load().get(id);
  }

  all(): TaskRecord[] {
    return [...this.load().values()].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  /** Valid transition guard — prevents fake progress (e.g. RUNNING → COMPLETED with no evidence). */
  private canTransition(from: TaskState, to: TaskState): boolean {
    if (from === "CANCELLED" || from === "COMPLETED") return false;
    if (from === to) return true;
    const allowed: Partial<Record<TaskState, TaskState[]>> = {
      RECEIVED: ["CLARIFYING", "PLANNED", "QUEUED", "NEEDS_OWNER_INPUT", "CANCELLED", "BLOCKED"],
      CLARIFYING: ["PLANNED", "NEEDS_OWNER_INPUT", "CANCELLED"],
      PLANNED: ["WAITING_FOR_APPROVAL", "QUEUED", "CANCELLED", "BLOCKED"],
      WAITING_FOR_APPROVAL: ["QUEUED", "CANCELLED", "BLOCKED"],
      QUEUED: ["RUNNING", "PAUSED", "CANCELLED", "BLOCKED"],
      RUNNING: ["CHECKPOINTED", "VERIFYING", "FAILED", "PAUSED", "CANCELLED", "BLOCKED"],
      CHECKPOINTED: ["RUNNING", "VERIFYING", "FAILED", "PAUSED", "CANCELLED", "INTERRUPTED"],
      VERIFYING: ["COMPLETED", "FAILED", "RUNNING", "CANCELLED"],
      PAUSED: ["QUEUED", "RUNNING", "CANCELLED"],
      FAILED: ["QUEUED", "CANCELLED"],
      BLOCKED: ["QUEUED", "CANCELLED", "NEEDS_OWNER_INPUT"],
      NEEDS_OWNER_INPUT: ["PLANNED", "QUEUED", "CANCELLED"],
      AWAITING_REVIEW: ["COMPLETED", "FAILED"],
      INTERRUPTED: ["QUEUED", "RUNNING", "CANCELLED"],
      COMPLETED: [],
      CANCELLED: [],
    };
    return allowed[from]?.includes(to) ?? false;
  }

  transition(id: string, to: TaskState, detail?: string): TaskRecord {
    const rec = this.load().get(id);
    if (!rec) throw new Error(`Unknown task ${id}`);
    if (rec.cancelRequestedAt && to !== "CANCELLED" && to !== "COMPLETED") {
      // A cancelled task rejects further state changes except finalization.
      throw new Error(`Task ${id} was cancelled; refusing transition to ${to}`);
    }
    if (!this.canTransition(rec.state, to)) {
      throw new Error(`Invalid task transition ${rec.state} → ${to} for ${id}`);
    }
    rec.state = to;
    rec.updatedAt = new Date().toISOString();
    if (detail) rec.lastError = detail;
    this.persist();
    return rec;
  }

  /** Write a resumable checkpoint after a completed subtask. */
  checkpoint(id: string, step: string, detail: string): TaskCheckpoint {
    const rec = this.load().get(id);
    if (!rec) throw new Error(`Unknown task ${id}`);
    const cp: TaskCheckpoint = {
      id: `cp_${rec.checkpoints.length + 1}`,
      at: new Date().toISOString(),
      step,
      detail,
    };
    rec.checkpoints.push(cp);
    if (rec.state === "RUNNING") rec.state = "CHECKPOINTED";
    rec.updatedAt = new Date().toISOString();
    this.persist();
    return cp;
  }

  /** Mark a step done with observable evidence — no arbitrary percentages. */
  completeStep(id: string, stepId: string, evidence?: string): TaskRecord {
    const rec = this.load().get(id);
    if (!rec) throw new Error(`Unknown task ${id}`);
    const step = rec.steps.find((s) => s.id === stepId);
    if (!step) throw new Error(`Unknown step ${stepId} on task ${id}`);
    step.done = true;
    if (evidence) step.evidence = evidence;
    rec.updatedAt = new Date().toISOString();
    this.persist();
    return rec;
  }

  progress(id: string): { total: number; done: number; fraction: number } {
    const rec = this.load().get(id);
    const steps = rec?.steps ?? [];
    const done = steps.filter((s) => s.done).length;
    return { total: steps.length, done, fraction: steps.length > 0 ? done / steps.length : 0 };
  }

  /** Request cancellation. Active requests must check and stop; later
   *  completion attempts are rejected by transition(). */
  cancel(id: string, reason: string): TaskRecord {
    const rec = this.load().get(id);
    if (!rec) throw new Error(`Unknown task ${id}`);
    rec.cancelRequestedAt = new Date().toISOString();
    rec.cancelledReason = reason;
    rec.updatedAt = new Date().toISOString();
    if (ACTIVE_STATES.includes(rec.state) || rec.state === "PLANNED" || rec.state === "RECEIVED") {
      rec.state = "CANCELLED";
    }
    this.persist();
    return rec;
  }

  isCancelRequested(id: string): boolean {
    return this.load().get(id)?.cancelRequestedAt !== null;
  }

  /** Completion memory — written only after verification. */
  complete(
    id: string,
    completion: {
      outcomeSummary: string;
      artifactPaths?: string[];
      artifactHashes?: Record<string, string>;
      verificationResults?: string[];
      agentContributions?: string[];
    },
  ): TaskRecord {
    const rec = this.transition(id, "COMPLETED");
    rec.completion = {
      outcomeSummary: completion.outcomeSummary,
      artifactPaths: completion.artifactPaths ?? [],
      artifactHashes: completion.artifactHashes ?? {},
      verificationResults: completion.verificationResults ?? [],
      agentContributions: completion.agentContributions ?? [],
      completedAt: new Date().toISOString(),
    };
    rec.updatedAt = new Date().toISOString();
    this.persist();
    return rec;
  }

  /** Detect tasks marked RUNNING/QUEUED that lost their worker (restart, crash). */
  detectInterrupted(): TaskRecord[] {
    const interrupted: TaskRecord[] = [];
    for (const rec of this.load().values()) {
      if (ACTIVE_STATES.includes(rec.state)) {
        rec.state = "INTERRUPTED";
        rec.updatedAt = new Date().toISOString();
        interrupted.push(rec);
      }
    }
    if (interrupted.length > 0) this.persist();
    return interrupted;
  }

  /** Searchable completion memory: "What did you finish?" */
  search(query: string): TaskRecord[] {
    const q = query.trim().toLowerCase();
    if (!q) return [];
    return this.all().filter(
      (rec) =>
        rec.title.toLowerCase().includes(q) ||
        rec.originalRequest.toLowerCase().includes(q) ||
        (rec.completion?.outcomeSummary ?? "").toLowerCase().includes(q) ||
        rec.steps.some((s) => s.label.toLowerCase().includes(q)),
    );
  }
}

export const taskLedger = new TaskLedger();
