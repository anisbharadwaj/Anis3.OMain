// ANIS 3.0 — Shared runtime singletons for the UI layer.
// One orchestrator instance governs concurrency for the whole app.

import { Orchestrator, DEFAULT_LIMITS } from "./orchestrator";
import { TaskLedger } from "./task-ledger";

export const anisOrchestrator = new Orchestrator();
anisOrchestrator.setLimits(DEFAULT_LIMITS);

export const anisLedger = new TaskLedger();

/** Interrupted-task recovery probe — call once on app start. */
export function recoverInterruptedTasks(): number {
  return anisLedger.detectInterrupted().length;
}
