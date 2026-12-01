// ANIS 3.0 — Executive orchestrator.
// Implements the typed delegation contract, resource-aware concurrency
// limits and department pause/controls. The 110 internal roles are an
// available workforce, not 110 simultaneous model calls.

import {
  DEPARTMENT_LEADERS,
  getLeader,
  getWorker,
  type DepartmentLeaderSpec,
  type WorkerSpec,
} from "./workforce";

export interface DelegationContract {
  taskId: string;
  parentTaskId: string | null;
  leaderId: string;
  workerId: string;
  objective: string;
  inputReferences: string[];
  outputContract: string;
  constraints: string[];
  permissionScope: string[];
  deadline: string | null;
  timeoutMs: number;
  retryBudget: number;
  checkpointPath: string | null;
  acceptanceTestId: string;
}

export interface WorkerJobResult {
  contract: DelegationContract;
  status: "COMPLETED" | "FAILED" | "CANCELLED";
  evidence: string;
  error?: string;
  durationMs: number;
}

export type WorkerExecutor = (contract: DelegationContract, signal: AbortSignal) => Promise<string>;

export interface OrchestratorLimits {
  maxConcurrentJobs: number;
  maxConcurrentModelCalls: number;
  pausedDepartments: string[];
  disabledWorkers: string[];
}

export const DEFAULT_LIMITS: OrchestratorLimits = {
  maxConcurrentJobs: 2,
  maxConcurrentModelCalls: 1,
  pausedDepartments: [],
  disabledWorkers: [],
};

export interface SystemLoad {
  cpuPercent: number | null;
  ramPercent: number | null;
  batteryPercent: number | null;
}

export interface ResourcePolicy {
  /** Pause noncritical work above these thresholds when sensors report them. */
  maxCpuPercent: number;
  maxRamPercent: number;
  minBatteryPercent: number | null;
}

export const DEFAULT_RESOURCE_POLICY: ResourcePolicy = {
  maxCpuPercent: 92,
  maxRamPercent: 90,
  minBatteryPercent: 15,
};

export function loadAllowsWork(
  load: SystemLoad,
  policy: ResourcePolicy,
): { allowed: boolean; reason?: string } {
  if (load.cpuPercent !== null && load.cpuPercent > policy.maxCpuPercent) {
    return {
      allowed: false,
      reason: `CPU at ${load.cpuPercent}% exceeds the ${policy.maxCpuPercent}% guard.`,
    };
  }
  if (load.ramPercent !== null && load.ramPercent > policy.maxRamPercent) {
    return {
      allowed: false,
      reason: `RAM at ${load.ramPercent}% exceeds the ${policy.maxRamPercent}% guard.`,
    };
  }
  if (load.batteryPercent !== null && load.batteryPercent < (policy.minBatteryPercent ?? 0)) {
    return {
      allowed: false,
      reason: `Battery at ${load.batteryPercent}% is below the work threshold.`,
    };
  }
  return { allowed: true };
}

export function buildContract(input: {
  taskId: string;
  parentTaskId?: string | null;
  leaderId: string;
  workerId: string;
  objective: string;
  outputContract: string;
  acceptanceTestId?: string;
}): DelegationContract {
  const leader = getLeader(input.leaderId);
  const worker = getWorker(input.workerId);
  if (!leader) throw new Error(`Unknown leader ${input.leaderId}`);
  if (!worker) throw new Error(`Unknown worker ${input.workerId}`);
  if (worker.leaderId !== leader.id) {
    throw new Error(`Worker ${worker.id} does not report to leader ${leader.id}`);
  }
  return {
    taskId: input.taskId,
    parentTaskId: input.parentTaskId ?? null,
    leaderId: leader.id,
    workerId: worker.id,
    objective: input.objective,
    inputReferences: [],
    outputContract: input.outputContract,
    constraints: [
      "Stay within assigned scope",
      "Return evidence, not claims",
      "No permission self-grants",
    ],
    permissionScope: worker.tools,
    deadline: null,
    timeoutMs: worker.timeoutMs,
    retryBudget: worker.maxRetries,
    checkpointPath: null,
    acceptanceTestId: input.acceptanceTestId ?? `at_${worker.id}`,
  };
}

/** Capability-based worker matching — by tools and task type, not by name. */
export function matchWorkers(taskType: string, requiredTool: string): WorkerSpec[] {
  return getLeader(taskType)?.workers.filter((w) => w.tools.includes(requiredTool)) ?? [];
}

function cloneLimits(l: OrchestratorLimits): OrchestratorLimits {
  return {
    ...l,
    pausedDepartments: [...l.pausedDepartments],
    disabledWorkers: [...l.disabledWorkers],
  };
}

export class Orchestrator {
  private limits: OrchestratorLimits = cloneLimits(DEFAULT_LIMITS);
  private running = 0;
  private queue: Array<{
    contract: DelegationContract;
    executor: WorkerExecutor;
    resolve: (r: WorkerJobResult) => void;
    reject: (e: unknown) => void;
    controller: AbortController;
    priority: number;
  }> = [];

  setLimits(limits: Partial<OrchestratorLimits>): void {
    const merged = cloneLimits({ ...this.limits, ...limits });
    this.limits = merged;
  }

  getLimits(): OrchestratorLimits {
    return this.limits;
  }

  pauseDepartment(leaderId: string): void {
    if (!this.limits.pausedDepartments.includes(leaderId)) {
      this.limits.pausedDepartments.push(leaderId);
    }
  }

  resumeDepartment(leaderId: string): void {
    this.limits.pausedDepartments = this.limits.pausedDepartments.filter((id) => id !== leaderId);
  }

  queueDepth(): number {
    return this.queue.length;
  }

  activeJobs(): number {
    return this.running;
  }

  /**
   * Delegate one bounded deliverable to a worker. Jobs are executed with a
   * global concurrency cap; PC-changing or external steps must still pass the
   * owner approval gate before their executor runs.
   */
  delegate(
    contract: DelegationContract,
    executor: WorkerExecutor,
    options: { priority?: number; preCancelled?: boolean } = {},
  ): Promise<WorkerJobResult> {
    if (options.preCancelled) {
      return Promise.resolve({
        contract,
        status: "CANCELLED",
        evidence: "",
        error: "Cancelled before dispatch",
        durationMs: 0,
      });
    }
    const leader = getLeader(contract.leaderId);
    if (leader && this.limits.pausedDepartments.includes(leader.id)) {
      return Promise.resolve({
        contract,
        status: "CANCELLED",
        evidence: "",
        error: `Department ${leader.id} is paused`,
        durationMs: 0,
      });
    }
    const worker = getWorker(contract.workerId);
    if (worker && this.limits.disabledWorkers.includes(worker.id)) {
      return Promise.resolve({
        contract,
        status: "CANCELLED",
        evidence: "",
        error: `Worker ${worker.id} is disabled`,
        durationMs: 0,
      });
    }

    return new Promise<WorkerJobResult>((resolve, reject) => {
      this.queue.push({
        contract,
        executor,
        resolve,
        reject,
        controller: new AbortController(),
        priority: options.priority ?? 0,
      });
      this.queue.sort((a, b) => b.priority - a.priority);
      this.pump();
    });
  }

  private pump(): void {
    while (this.running < this.limits.maxConcurrentJobs && this.queue.length > 0) {
      const job = this.queue.shift();
      if (!job) return;
      this.running += 1;
      void this.runJob(job);
    }
  }

  private async runJob(job: {
    contract: DelegationContract;
    executor: WorkerExecutor;
    resolve: (r: WorkerJobResult) => void;
    reject: (e: unknown) => void;
    controller: AbortController;
  }): Promise<void> {
    const started = Date.now();
    const timeout = setTimeout(() => job.controller.abort(), job.contract.timeoutMs);
    try {
      const evidence = await job.executor(job.contract, job.controller.signal);
      job.resolve({
        contract: job.contract,
        status: "COMPLETED",
        evidence,
        durationMs: Date.now() - started,
      });
    } catch (err) {
      const cancelled = job.controller.signal.aborted;
      job.resolve({
        contract: job.contract,
        status: cancelled ? "CANCELLED" : "FAILED",
        evidence: "",
        error: err instanceof Error ? err.message : String(err),
        durationMs: Date.now() - started,
      });
    } finally {
      clearTimeout(timeout);
      this.running -= 1;
      this.pump();
    }
  }

  /** Cancel everything queued/running (emergency stop). */
  cancelAll(): number {
    const queued = this.queue.length;
    for (const job of this.queue) {
      job.resolve({
        contract: job.contract,
        status: "CANCELLED",
        evidence: "",
        error: "Cancelled by owner (emergency stop)",
        durationMs: 0,
      });
    }
    this.queue = [];
    return queued;
  }
}
