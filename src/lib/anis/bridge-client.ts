// ANIS 3.0 — Client for the local Windows bridge (local-bridge/server.py).
// The bridge binds to 127.0.0.1:8770, requires pairing, and rejects unknown
// origins. Every mutating action carries `approved: true` only after the owner
// approved that individual action in the UI.

const BRIDGE_URL = "http://127.0.0.1:8770";
const TOKEN_KEY = "anis3_bridge_session";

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

export async function callBridgeAction<T = unknown>(
  action: string,
  params: Record<string, unknown>,
  approved: boolean,
): Promise<T> {
  const token = sessionStorage.getItem(TOKEN_KEY);
  if (!token) throw new Error("BRIDGE_NOT_PAIRED");
  const res = await fetch(`${BRIDGE_URL}/action`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-ANIS-Bridge-Token": token },
    body: JSON.stringify({ action, params, approved }),
  });
  const data = (await res.json()) as T & { error?: string };
  if (!res.ok || data.error) throw new Error(String(data.error ?? res.status));
  return data;
}

export function bridgeUnpair(): void {
  sessionStorage.removeItem(TOKEN_KEY);
}
