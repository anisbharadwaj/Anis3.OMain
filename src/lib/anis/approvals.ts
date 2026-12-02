// ANIS 3.0 — Server-issued approval records.
// A client-supplied `approved: true` authorizes nothing. Every state-changing
// action needs a record issued by the trusted server, bound to owner, device,
// task, exact action and the exact normalized parameters, short-lived and
// consumed atomically the first time it is used.
//
// The canonical parameter encoding below is mirrored byte-for-byte in
// local-bridge/server.py so both sides agree on what "the same parameters"
// means.

export interface ApprovalRequest {
  owner: string;
  deviceId: string;
  taskId: string | null;
  action: string;
  params: Record<string, unknown>;
  summary: string;
  target: string;
  risks: string[];
  dataLeavesDevice: boolean;
  expectedResult: string;
  irreversible: boolean;
}

export interface ApprovalRecord extends ApprovalRequest {
  id: string;
  paramsCanonical: string;
  issuedAt: number;
  expiresAt: number;
  consumedAt: number | null;
}

export type ApprovalRejection =
  | "APPROVAL_NOT_FOUND"
  | "APPROVAL_ALREADY_CONSUMED"
  | "APPROVAL_EXPIRED"
  | "APPROVAL_ACTION_MISMATCH"
  | "APPROVAL_PARAMS_MISMATCH"
  | "APPROVAL_DEVICE_MISMATCH"
  | "APPROVAL_TASK_MISMATCH";

export interface ApprovalCheckOk {
  ok: true;
  record: ApprovalRecord;
}
export interface ApprovalCheckFail {
  ok: false;
  reason: ApprovalRejection;
}
export type ApprovalCheck = ApprovalCheckOk | ApprovalCheckFail;

export const APPROVAL_TTL_MS = 5 * 60 * 1000;

/** Deterministic JSON: object keys sorted, arrays kept in order. */
export function canonicalParams(params: Record<string, unknown>): string {
  const encode = (value: unknown): unknown => {
    if (Array.isArray(value)) return value.map(encode);
    if (value && typeof value === "object") {
      const src = value as Record<string, unknown>;
      const out: Record<string, unknown> = {};
      for (const key of Object.keys(src).sort()) out[key] = encode(src[key]);
      return out;
    }
    return value;
  };
  return JSON.stringify(encode(params));
}

function randomId(prefix: string): string {
  const bytes = new Uint8Array(16);
  if (typeof crypto !== "undefined" && typeof crypto.getRandomValues === "function") {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < bytes.length; i++) bytes[i] = Math.floor(Math.random() * 256);
  }
  const hex = [...bytes].map((b) => b.toString(16).padStart(2, "0")).join("");
  return `${prefix}_${hex}`;
}

/** Issues an approval record. Only the trusted server calls this. */
export function issueApproval(
  request: ApprovalRequest,
  now: number = Date.now(),
  ttlMs: number = APPROVAL_TTL_MS,
): ApprovalRecord {
  if (!request.action.trim()) throw new Error("APPROVAL_ACTION_REQUIRED");
  if (!request.summary.trim()) throw new Error("APPROVAL_SUMMARY_REQUIRED");
  return {
    ...request,
    id: randomId("apr"),
    paramsCanonical: canonicalParams(request.params),
    issuedAt: now,
    expiresAt: now + ttlMs,
    consumedAt: null,
  };
}

/**
 * Validates an approval against the exact action it is about to perform.
 * Does NOT consume — call consumeApproval() after the action succeeded.
 */
export function checkApproval(
  record: ApprovalRecord | undefined,
  expected: { action: string; params: Record<string, unknown>; deviceId: string; taskId: string | null },
  now: number = Date.now(),
): ApprovalCheck {
  if (!record) return { ok: false, reason: "APPROVAL_NOT_FOUND" };
  if (record.consumedAt !== null) return { ok: false, reason: "APPROVAL_ALREADY_CONSUMED" };
  if (now > record.expiresAt) return { ok: false, reason: "APPROVAL_EXPIRED" };
  if (record.action !== expected.action) return { ok: false, reason: "APPROVAL_ACTION_MISMATCH" };
  if (record.paramsCanonical !== canonicalParams(expected.params)) {
    return { ok: false, reason: "APPROVAL_PARAMS_MISMATCH" };
  }
  if (record.deviceId !== expected.deviceId) {
    return { ok: false, reason: "APPROVAL_DEVICE_MISMATCH" };
  }
  if ((record.taskId ?? null) !== (expected.taskId ?? null)) {
    return { ok: false, reason: "APPROVAL_TASK_MISMATCH" };
  }
  return { ok: true, record };
}

/** Atomically consumes an approval. A second call always fails. */
export function consumeApproval(
  store: Map<string, ApprovalRecord>,
  id: string,
  expected: { action: string; params: Record<string, unknown>; deviceId: string; taskId: string | null },
  now: number = Date.now(),
): ApprovalCheck {
  const check = checkApproval(store.get(id), expected, now);
  if (!check.ok) return check;
  const record = check.record;
  record.consumedAt = now;
  store.set(id, record);
  return check;
}

export function listApprovals(store: Map<string, ApprovalRecord>): ApprovalRecord[] {
  return [...store.values()].sort((a, b) => b.issuedAt - a.issuedAt);
}

/** Human-readable summary used in the approval card shown to the owner. */
export function describeApproval(record: ApprovalRecord): {
  headline: string;
  detailLines: string[];
  warning: string | null;
} {
  const detailLines = [
    `Action: ${record.action}`,
    `Target: ${record.target || "—"}`,
    `Device: ${record.deviceId}`,
    record.taskId ? `Task: ${record.taskId}` : "Task: —",
    `Data leaves device: ${record.dataLeavesDevice ? "yes" : "no"}`,
    `Expected result: ${record.expectedResult}`,
    `Expires: ${new Date(record.expiresAt).toISOString()}`,
  ];
  const warning = record.irreversible
    ? "This action cannot be undone automatically."
    : record.dataLeavesDevice
      ? "Some data will leave this device as part of this action."
      : null;
  return { headline: record.summary, detailLines, warning };
}
