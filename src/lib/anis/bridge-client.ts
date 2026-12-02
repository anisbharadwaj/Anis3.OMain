// ANIS 3.0 — Client for the local Windows bridge (local-bridge/server.py).
// The bridge binds to 127.0.0.1:8770, requires pairing, and rejects unknown
// origins.
//
// Mutating actions no longer accept a client-supplied `approved: true`.
// The owner approves the exact action in the UI, the bridge issues a
// single-use approval record bound to that action and its exact parameters,
// and the action call presents the approval id. The record is consumed
// atomically on first use.

const BRIDGE_URL = "http://127.0.0.1:8770";
const TOKEN_KEY = "anis3_bridge_session";
const DEVICE_ID = "local-desktop";

export async function bridgeHealth(): Promise<boolean> {
  try {
    const res = await fetch(`${BRIDGE_URL}/health`);
    return res.ok;
  } catch {
    return false;
  }
}

export interface ScreentimeSample {
  process: string | null;
  title: string;
}

export async function screentimeSample(): Promise<ScreentimeSample | null> {
  try {
    return await callBridgeAction<ScreentimeSample>("screentime.sample.read", {}, false);
  } catch {
    return null;
  }
}

export async function bridgePair(pairingToken: string): Promise<boolean> {
  const res = await fetch(`${BRIDGE_URL}/pair`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ pairing_token: pairingToken }),
  });
  if (!res.ok) return false;
  const data = (await res.json()) as { session_token: string };
  sessionStorage.setItem(TOKEN_KEY, data.session_token);
  return true;
}

export interface ApprovalGrant {
  approvalId: string;
  action: string;
  expiresAt: number;
}

async function bridgePost<T>(path: string, body: unknown): Promise<T> {
  const token = sessionStorage.getItem(TOKEN_KEY);
  if (!token) throw new Error("BRIDGE_NOT_PAIRED");
  const res = await fetch(`${BRIDGE_URL}${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-ANIS-Bridge-Token": token },
    body: JSON.stringify(body),
  });
  const data = (await res.json().catch(() => ({}))) as T & { error?: string };
  if (!res.ok || data.error) throw new Error(String(data.error ?? res.status));
  return data;
}

/**
 * Ask the bridge for a single-use approval record for this EXACT action and
 * these EXACT parameters. Call only after the owner has approved the action
 * that was displayed to them.
 */
export async function requestApproval(
  action: string,
  params: Record<string, unknown>,
  taskId?: string | null,
): Promise<ApprovalGrant> {
  const data = await bridgePost<{
    approval_id: string;
    action: string;
    expires_at: number;
  }>("/approval", {
    action,
    params,
    device_id: DEVICE_ID,
    task_id: taskId ?? null,
    owner: "owner",
  });
  return { approvalId: data.approval_id, action: data.action, expiresAt: data.expires_at * 1000 };
}

/**
 * Perform an action. Read-only actions run directly. State-changing actions
 * need an approval id obtained from requestApproval() after the owner has
 * approved that exact action.
 */
export async function callBridgeAction<T = unknown>(
  action: string,
  params: Record<string, unknown>,
  approved: boolean,
  approvalId?: string,
): Promise<T> {
  if (approved && !approvalId) {
    throw new Error("APPROVAL_ID_REQUIRED — the owner must approve the exact action first.");
  }
  return bridgePost<T>("/action", {
    action,
    params,
    approved,
    approval_id: approvalId ?? "",
    device_id: DEVICE_ID,
  });
}

export function bridgeUnpair(): void {
  sessionStorage.removeItem(TOKEN_KEY);
}
