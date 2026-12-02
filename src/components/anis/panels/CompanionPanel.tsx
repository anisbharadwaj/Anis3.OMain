// ANIS 3.0 — Android Companion pairing panel (desktop side).
//
// The pairing state lives on the SERVER (see src/lib/anis/pairing-registry.ts
// and /api/companion). This panel is a view over that shared registry, so the
// desktop, the phone and any other tab always agree on what is paired.
//
// The QR encodes the LAN companion URL with the single-use code — no password
// and no reusable key. "Install as phone app" uses the browser's own PWA
// install flow when the browser offers one.

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Download, MonitorSmartphone, QrCode, ShieldBan, ShieldCheck, Wifi } from "lucide-react";
import {
  drawQrToCanvas,
  detectLanIpv4,
  lanOrigin,
  makeQrMatrix,
  pairingPayload,
} from "@/lib/anis/qr";
import {
  approveRemoteRequest,
  confirmDevice,
  denyRemoteRequest,
  fetchSnapshot,
  revokeAllDevices,
  revokeDevice,
  startPairing,
  type CompanionSnapshot,
  type PairingCode,
  type PairedDevice,
  type RemoteRequest,
} from "@/lib/anis/companion";

const LAN_IP_KEY = "anis3_lan_ip";

interface InstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

function healthOf(device: PairedDevice): "online" | "stale" | "offline" {
  if (device.state !== "PAIRED") return "offline";
  if (!device.lastSeenAt) return "offline";
  const delta = Date.now() - device.lastSeenAt;
  if (delta < 60_000) return "online";
  if (delta < 10 * 60_000) return "stale";
  return "offline";
}

export function CompanionPanel() {
  const [pairing, setPairing] = useState<PairingCode | null>(null);
  const [devices, setDevices] = useState<PairedDevice[]>([]);
  const [requests, setRequests] = useState<RemoteRequest[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [installEvent, setInstallEvent] = useState<InstallPromptEvent | null>(null);
  const qrCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const [detectedIp, setDetectedIp] = useState<string | null>(null);
  const [manualIp, setManualIp] = useState(() => window.localStorage.getItem(LAN_IP_KEY) ?? "");

  // The QR must carry the PC's LAN IPv4 — "localhost" on the phone means the
  // phone itself. Auto-detect first; manual entry is the honest fallback.
  useEffect(() => {
    void detectLanIpv4().then((ip) => setDetectedIp(ip));
  }, []);

  const effectiveIp = manualIp.trim() || detectedIp || "";
  const serverPort = window.location.port || "80";

  const refresh = useCallback(async () => {
    try {
      const snap: CompanionSnapshot = await fetchSnapshot();
      setDevices(snap.devices);
      setRequests(snap.requests);
      setPairing(snap.pairing);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Pairing registry unreachable.");
    }
  }, []);

  useEffect(() => {
    void refresh();
    const t = window.setInterval(() => void refresh(), 2000);
    return () => window.clearInterval(t);
  }, [refresh]);

  useEffect(() => {
    const onPrompt = (e: Event) => {
      e.preventDefault();
      setInstallEvent(e as InstallPromptEvent);
    };
    window.addEventListener("beforeinstallprompt", onPrompt);
    return () => window.removeEventListener("beforeinstallprompt", onPrompt);
  }, []);

  useEffect(() => {
    if (!pairing || !qrCanvasRef.current || !effectiveIp) return;
    try {
      const matrix = makeQrMatrix(pairingPayload(lanOrigin(effectiveIp, serverPort), pairing.code));
      drawQrToCanvas(qrCanvasRef.current, matrix, 220);
    } catch {
      // QR draw failure must not break pairing — the code still works.
    }
  }, [pairing, effectiveIp, serverPort]);

  const setManualIpPersisted = useMemo(
    () => (value: string) => {
      setManualIp(value);
      try {
        window.localStorage.setItem(LAN_IP_KEY, value.trim());
      } catch {
        /* storage unavailable */
      }
    },
    [],
  );

  return (
    <div className="space-y-4">
      <section className="rounded-xl border border-white/10 bg-white/5 p-4">
        <h3 className="flex items-center gap-2 text-sm font-semibold text-cyan-200">
          <MonitorSmartphone size={15} /> Pair your Android phone
        </h3>
        <p className="mt-1 text-xs text-slate-400">
          Scan the QR with your phone camera, or open the address below on your phone. Phone and PC
          must be on the same Wi-Fi. The code is single-use, short-lived and contains no password or
          reusable key.
        </p>
        <p className="mt-1 text-xs text-slate-500">
          Pairing state is held on the server, so this panel, the phone and other tabs share one
          registry.
        </p>
        <div className="mt-2 rounded-lg border border-amber-500/30 bg-amber-500/10 p-2 text-[11px] text-amber-200">
          <p className="flex items-start gap-1.5">
            <Wifi size={13} className="mt-0.5 shrink-0" />
            <span>
              For the phone to reach this PC, the server must listen on your LAN: start it with{" "}
              <code className="rounded bg-black/30 px-1">npm run dev -- --host --port 8080</code>{" "}
              and allow Node.js through the Windows firewall prompt once. Or use the desktop
              shortcut from <code className="rounded bg-black/30 px-1">INSTALL_ANIS_3_0.ps1</code>,
              which already does this.
            </span>
          </p>
        </div>
        <div className="mt-2 flex flex-wrap items-center gap-2 text-[11px]">
          <label className="text-slate-400" htmlFor="anis-lan-ip">
            PC LAN IP (from <code className="rounded bg-black/30 px-1">ipconfig</code> → IPv4
            Address):
          </label>
          <input
            id="anis-lan-ip"
            value={manualIp}
            onChange={(e) => setManualIpPersisted(e.target.value)}
            placeholder={detectedIp ?? "192.168.1.42"}
            className="w-40 rounded border border-white/20 bg-black/30 px-2 py-1 font-mono text-slate-200 outline-none focus:border-cyan-400"
          />
          {effectiveIp ? (
            <span className="text-emerald-300">
              Using {manualIp.trim() || "auto-detected"} {manualIp.trim() ? "" : "· " + effectiveIp}
            </span>
          ) : (
            <span className="text-amber-300">
              Auto-detect failed (browser hides LAN IPs) — type your PC's IPv4 above.
            </span>
          )}
        </div>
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
            onClick={() => {
              void startPairing()
                .then((code) => {
                  setPairing(code);
                  setError(null);
                })
                .catch((err: unknown) =>
                  setError(err instanceof Error ? err.message : "Could not start pairing."),
                );
            }}
          >
            Start pairing
          </button>
        ) : (
          <div className="mt-2 rounded-lg bg-black/30 p-3">
            <div className="flex flex-wrap items-center gap-4">
              {effectiveIp ? (
                <canvas
                  ref={qrCanvasRef}
                  className="rounded-lg border-4 border-white bg-white"
                  aria-label="Pairing QR code"
                />
              ) : (
                <div className="flex h-[140px] w-[140px] items-center justify-center rounded-lg border-2 border-dashed border-slate-600 text-center text-[10px] text-slate-500">
                  QR ready once a LAN IP is set above
                </div>
              )}
              <div>
                <p className="flex items-center gap-1 text-[11px] text-slate-400">
                  <QrCode size={12} /> Scan to pair, or enter this code:
                </p>
                <p className="mt-1 font-mono text-3xl tracking-widest text-cyan-300">
                  {pairing.code}
                </p>
                {effectiveIp && (
                  <p className="mt-1 break-all font-mono text-[10px] text-slate-500">
                    {lanOrigin(effectiveIp, serverPort)}/companion?code={pairing.code}
                  </p>
                )}
                <p className="mt-1 text-[11px] text-slate-500">
                  Expires {new Date(pairing.expiresAt).toLocaleTimeString()} · single-use · 5 guesses
                  max
                </p>
              </div>
            </div>
          </div>
        )}
        {error && <p className="mt-2 text-[11px] text-rose-300">{error}</p>}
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
                <span className="ml-1 text-slate-500">({healthOf(d)})</span>
              </span>
              <span className="flex gap-2">
                {d.state === "PENDING_CONFIRMATION" && (
                  <button
                    className="flex items-center gap-1 rounded bg-emerald-600/80 px-2 py-0.5 text-white hover:bg-emerald-600"
                    onClick={() => {
                      void confirmDevice(d.id)
                        .then(() => refresh())
                        .catch((err: unknown) =>
                          setError(err instanceof Error ? err.message : "Confirmation failed."),
                        );
                    }}
                  >
                    <ShieldCheck size={11} /> Confirm
                  </button>
                )}
                {d.state === "PAIRED" && (
                  <button
                    className="flex items-center gap-1 rounded bg-rose-700/70 px-2 py-0.5 text-white hover:bg-rose-700"
                    onClick={() => {
                      void revokeDevice(d.id)
                        .then(() => refresh())
                        .catch(() => undefined);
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
                void revokeAllDevices()
                  .then(() => refresh())
                  .catch(() => undefined);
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
          Every request waits for your approval here on the desktop — there is no auto-approve path.
          If the desktop is offline the phone shows a clear disconnected state; ANIS never pretends
          to be reachable.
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
                      r.state === "APPROVED" || r.state === "EXECUTED"
                        ? "text-emerald-300"
                        : r.state === "DENIED" || r.state === "FAILED"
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
                        void approveRemoteRequest(r.id)
                          .then(() => refresh())
                          .catch(() => undefined);
                      }}
                    >
                      Approve
                    </button>
                    <button
                      className="rounded bg-rose-700/70 px-2 py-0.5 text-white"
                      onClick={() => {
                        void denyRemoteRequest(r.id)
                          .then(() => refresh())
                          .catch(() => undefined);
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
