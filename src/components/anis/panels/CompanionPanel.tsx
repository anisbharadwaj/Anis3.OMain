// ANIS 3.0 — Android Companion pairing panel (desktop side).
// Short-lived 6-digit pairing code, device confirmation, revocation, remote
// request inbox with per-request approval. No reusable key inside the code.

import { useEffect, useState } from "react";
import { MonitorSmartphone, ShieldBan, ShieldCheck } from "lucide-react";
import {
  approveRemoteRequest,
  confirmDevice,
  connectionHealth,
  denyRemoteRequest,
  getActivePairing,
  listDevices,
  listRemoteRequests,
  revokeDevice,
  revokeAllDevices,
  startPairing,
  type PairingCode,
  type PairedDevice,
  type RemoteRequest,
} from "@/lib/anis/companion";

export function CompanionPanel() {
  const [pairing, setPairing] = useState<PairingCode | null>(null);
  const [devices, setDevices] = useState<PairedDevice[]>(() => listDevices());
  const [requests, setRequests] = useState<RemoteRequest[]>(() => listRemoteRequests());

  useEffect(() => {
    const t = setInterval(() => {
      setDevices(listDevices());
      setRequests(listRemoteRequests());
      setPairing(getActivePairing());
    }, 2000);
    return () => clearInterval(t);
  }, []);

  return (
    <div className="space-y-4">
      <section className="rounded-xl border border-white/10 bg-white/5 p-4">
        <h3 className="flex items-center gap-2 text-sm font-semibold text-cyan-200">
          <MonitorSmartphone size={15} /> Pair your Android phone
        </h3>
        <p className="mt-1 text-xs text-slate-400">
          1. Start pairing → ANIS shows a 6-digit code valid for 5 minutes. 2. On the phone, open
          the ANIS companion page over your local network and enter the code. 3. Confirm the device
          here. The code is single-use and contains no password or reusable key.
        </p>
        {!pairing ? (
          <button
            className="mt-2 rounded bg-cyan-700/70 px-3 py-1 text-xs text-white hover:bg-cyan-700"
            onClick={() => setPairing(startPairing("Android phone"))}
          >
            Start pairing
          </button>
        ) : (
          <div className="mt-2 rounded-lg bg-black/30 p-3">
            <p className="text-[11px] text-slate-400">
              Enter this code in the ANIS companion on your phone:
            </p>
            <p className="mt-1 font-mono text-3xl tracking-widest text-cyan-300">{pairing.code}</p>
            <p className="mt-1 text-[11px] text-slate-500">
              Expires {new Date(pairing.expiresAt).toLocaleTimeString()} · single-use
            </p>
          </div>
        )}
        <div className="mt-3 space-y-1">
          {devices.length === 0 && <p className="text-xs text-slate-500">No devices paired yet.</p>}
          {devices.map((d) => (
            <div
              key={d.id}
              className="flex items-center justify-between rounded bg-black/20 px-2 py-1 text-xs"
            >
              <span className="text-slate-300">
                {d.name} ·{" "}
                <span className={d.state === "PAIRED" ? "text-emerald-300" : "text-amber-300"}>
                  {d.state.replace(/_/g, " ")}
                </span>
                <span className="ml-1 text-slate-500">({connectionHealth(d.id)})</span>
              </span>
              <span className="flex gap-2">
                {d.state === "PENDING_CONFIRMATION" && (
                  <button
                    className="flex items-center gap-1 rounded bg-emerald-600/80 px-2 py-0.5 text-white hover:bg-emerald-600"
                    onClick={() => {
                      confirmDevice(d.id);
                      setDevices(listDevices());
                    }}
                  >
                    <ShieldCheck size={11} /> Confirm
                  </button>
                )}
                {d.state === "PAIRED" && (
                  <button
                    className="flex items-center gap-1 rounded bg-rose-700/70 px-2 py-0.5 text-white hover:bg-rose-700"
                    onClick={() => {
                      revokeDevice(d.id);
                      setDevices(listDevices());
                    }}
                  >
                    <ShieldBan size={11} /> Revoke
                  </button>
                )}
              </span>
            </div>
          ))}
          {devices.length > 0 && (
            <button
              className="text-xs text-rose-300 underline"
              onClick={() => {
                revokeAllDevices();
                setDevices(listDevices());
              }}
            >
              Revoke all devices (lost phone)
            </button>
          )}
        </div>
      </section>

      <section className="rounded-xl border border-white/10 bg-white/5 p-4">
        <h3 className="text-sm font-semibold text-cyan-200">Remote requests from phone</h3>
        <p className="mt-1 text-xs text-slate-400">
          State-changing requests always wait for your approval here on the desktop. If the desktop
          bridge is offline, the phone shows a clear disconnected state — ANIS never pretends to be
          reachable.
        </p>
        {requests.length === 0 ? (
          <p className="mt-2 text-xs text-slate-500">No remote requests yet.</p>
        ) : (
          <ul className="mt-2 space-y-1 text-xs">
            {requests.map((r) => (
              <li
                key={r.id}
                className="flex items-center justify-between rounded bg-black/20 px-2 py-1"
              >
                <span className="text-slate-300">
                  {r.instruction} ·{" "}
                  <span
                    className={
                      r.state === "APPROVED"
                        ? "text-emerald-300"
                        : r.state === "DENIED"
                          ? "text-rose-300"
                          : "text-amber-300"
                    }
                  >
                    {r.state.replace(/_/g, " ")}
                  </span>
                </span>
                {r.state === "AWAITING_DESKTOP_APPROVAL" && (
                  <span className="flex gap-1">
                    <button
                      className="rounded bg-emerald-600/80 px-2 py-0.5 text-white"
                      onClick={() => {
                        approveRemoteRequest(r.id);
                        setRequests(listRemoteRequests());
                      }}
                    >
                      Approve
                    </button>
                    <button
                      className="rounded bg-rose-700/70 px-2 py-0.5 text-white"
                      onClick={() => {
                        denyRemoteRequest(r.id);
                        setRequests(listRemoteRequests());
                      }}
                    >
                      Deny
                    </button>
                  </span>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
