// ANIS 3.0 — Android Companion pairing panel (desktop side).
// QR code + short-lived 6-digit pairing code, device confirmation, revocation,
// remote request inbox with per-request approval. The QR encodes the LAN
// companion URL with the single-use code — no password, no reusable key.
// "Install as phone app" uses the browser's own PWA install flow when offered.

import { useEffect, useRef, useState } from "react";
import { Download, MonitorSmartphone, QrCode, ShieldBan, ShieldCheck } from "lucide-react";
import { drawQrToCanvas, makeQrMatrix, pairingPayload } from "@/lib/anis/qr";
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

interface InstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

export function CompanionPanel() {
  const [pairing, setPairing] = useState<PairingCode | null>(null);
  const [devices, setDevices] = useState<PairedDevice[]>(() => listDevices());
  const [requests, setRequests] = useState<RemoteRequest[]>(() => listRemoteRequests());
  const [installEvent, setInstallEvent] = useState<InstallPromptEvent | null>(null);
  const qrCanvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const t = setInterval(() => {
      setDevices(listDevices());
      setRequests(listRemoteRequests());
      setPairing(getActivePairing());
    }, 2000);
    return () => clearInterval(t);
  }, []);

  useEffect(() => {
    const onPrompt = (e: Event) => {
      e.preventDefault();
      setInstallEvent(e as InstallPromptEvent);
    };
    window.addEventListener("beforeinstallprompt", onPrompt);
    return () => window.removeEventListener("beforeinstallprompt", onPrompt);
  }, []);

  useEffect(() => {
    if (!pairing || !qrCanvasRef.current) return;
    try {
      const matrix = makeQrMatrix(pairingPayload(window.location.origin, pairing.code));
      drawQrToCanvas(qrCanvasRef.current, matrix, 220);
    } catch {
      // QR draw failure must not break pairing — the numeric code still works.
    }
  }, [pairing]);

  return (
    <div className="space-y-4">
      <section className="rounded-xl border border-white/10 bg-white/5 p-4">
        <h3 className="flex items-center gap-2 text-sm font-semibold text-cyan-200">
          <MonitorSmartphone size={15} /> Pair your Android phone
        </h3>
        <p className="mt-1 text-xs text-slate-400">
          Scan the QR with your phone camera, or start pairing and enter the 6-digit code at the
          same address on your phone (same Wi-Fi). The code is single-use and contains no password
          or reusable key.
        </p>
        {installEvent && (
          <button
            className="mt-2 flex items-center gap-1.5 rounded bg-violet-700/70 px-3 py-1.5 text-xs text-white hover:bg-violet-700"
            onClick={() => {
              void installEvent.prompt();
              setInstallEvent(null);
            }}
          >
            <Download size={13} /> Install ANIS as a phone app (no browser bar)
          </button>
        )}
        {!pairing ? (
          <button
            className="mt-2 rounded bg-cyan-700/70 px-3 py-1 text-xs text-white hover:bg-cyan-700"
            onClick={() => setPairing(startPairing("Android phone"))}
          >
            Start pairing
          </button>
        ) : (
          <div className="mt-2 rounded-lg bg-black/30 p-3">
            <div className="flex flex-wrap items-center gap-4">
              <canvas
                ref={qrCanvasRef}
                className="rounded-lg border-4 border-white bg-white"
                aria-label="Pairing QR code"
              />
              <div>
                <p className="flex items-center gap-1 text-[11px] text-slate-400">
                  <QrCode size={12} /> Scan to pair, or enter this code:
                </p>
                <p className="mt-1 font-mono text-3xl tracking-widest text-cyan-300">
                  {pairing.code}
                </p>
                <p className="mt-1 text-[11px] text-slate-500">
                  Expires {new Date(pairing.expiresAt).toLocaleTimeString()} · single-use
                </p>
              </div>
            </div>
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
