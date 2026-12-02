import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import {
  connectionHealth,
  deviceIsTrusted,
  getActivePairing,
  listDevices,
  receiveRemoteRequest,
  submitPairingCode,
  touchDevice,
  type PairedDevice,
} from "@/lib/anis/companion";
import { taskLedger } from "@/lib/anis/task-ledger";

/**
 * ANIS 3.0 — Android companion page (open on the phone over the local
 * network). Pairs with the desktop using the 6-digit code, then shows task
 * status and sends approval-gated remote requests. When the desktop is not
 * reachable, this page says so plainly.
 */

function CompanionPage() {
  const [code, setCode] = useState("");
  const [device, setDevice] = useState<PairedDevice | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [instruction, setInstruction] = useState("");
  const [sent, setSent] = useState<string | null>(null);

  // QR pairing: the desktop QR encodes ?code=NNNNNN — prefill and pair once.
  useEffect(() => {
    const fromQr = new URLSearchParams(window.location.search).get("code");
    if (!fromQr) return;
    setCode(fromQr);
    const d = submitPairingCode(fromQr, "Android phone (QR)");
    if (d) {
      setDevice(d);
      setError(
        "Pairing request sent. Confirm this device on the desktop (PC Control → Companion).",
      );
    }
  }, []);

  const tasks = useMemo(() => taskLedger.all().slice(0, 10), [device, sent]);

  const pair = () => {
    const d = submitPairingCode(code, "Android phone");
    if (!d) {
      setError(
        "Invalid or expired code. Generate a new one on the desktop (PC Control → Companion).",
      );
      return;
    }
    setError(null);
    setDevice(d);
  };

  if (!device || device.state !== "PAIRED") {
    return (
      <div className="mx-auto max-w-md p-6 text-slate-200">
        <h1 className="text-xl font-semibold text-cyan-300">ANIS Companion</h1>
        <p className="mt-2 text-sm text-slate-400">
          Enter the 6-digit pairing code shown on your desktop. Make sure the phone is on the same
          network as the desktop and the ANIS local bridge is running.
        </p>
        <input
          value={code}
          onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
          placeholder="6-digit code"
          inputMode="numeric"
          className="mt-3 w-full rounded bg-black/40 px-3 py-2 text-center font-mono text-2xl tracking-widest"
        />
        <button
          onClick={pair}
          className="mt-3 w-full rounded bg-violet-700 px-4 py-2 text-white hover:bg-violet-600"
        >
          Pair with desktop
        </button>
        {error && <p className="mt-2 text-xs text-rose-300">{error}</p>}
      </div>
    );
  }

  const health = connectionHealth(device.id);
  const trusted = deviceIsTrusted(device.id);

  return (
    <div className="mx-auto max-w-md space-y-4 p-6 text-slate-200">
      <h1 className="text-xl font-semibold text-cyan-300">ANIS Companion</h1>
      <p className="text-xs text-slate-400">
        {device.name} · {trusted ? "paired" : "untrusted"} · desktop connection:{" "}
        <span
          className={
            health === "online"
              ? "text-emerald-300"
              : health === "stale"
                ? "text-amber-300"
                : "text-rose-300"
          }
        >
          {health}
        </span>
      </p>
      {health === "offline" && (
        <p className="rounded bg-rose-900/30 p-2 text-xs text-rose-300">
          Desktop is not reachable. ANIS cannot receive commands right now — this is shown honestly,
          not simulated.
        </p>
      )}
      <section className="rounded-lg border border-white/10 bg-white/5 p-3">
        <h2 className="text-sm font-semibold text-cyan-200">Task status</h2>
        {tasks.length === 0 ? (
          <p className="mt-1 text-xs text-slate-500">No tasks yet.</p>
        ) : (
          <ul className="mt-1 space-y-1 text-xs">
            {tasks.map((t) => (
              <li key={t.id}>
                {t.title} · <span className="text-slate-500">{t.state}</span>
              </li>
            ))}
          </ul>
        )}
      </section>
      <section className="rounded-lg border border-white/10 bg-white/5 p-3">
        <h2 className="text-sm font-semibold text-cyan-200">Send request to ANIS</h2>
        <input
          value={instruction}
          onChange={(e) => setInstruction(e.target.value)}
          placeholder="e.g. status, battery, check tasks…"
          className="mt-1 w-full rounded bg-black/30 px-2 py-1 text-xs"
        />
        <button
          className="mt-2 w-full rounded bg-cyan-700/70 px-3 py-1 text-xs text-white hover:bg-cyan-700 disabled:opacity-40"
          disabled={!instruction.trim() || health === "offline"}
          onClick={() => {
            touchDevice(device.id);
            const req = receiveRemoteRequest(device.id, instruction);
            setSent(
              req
                ? `${req.instruction} → ${req.state.replace(/_/g, " ")} (waits for desktop approval if state-changing)`
                : null,
            );
            setInstruction("");
          }}
        >
          Send request
        </button>
        {sent && <p className="mt-1 text-[11px] text-emerald-300">{sent}</p>}
        <p className="mt-1 text-[11px] text-slate-500">
          State-changing requests always require approval on the desktop before anything runs.
        </p>
      </section>
      <section className="rounded-lg border border-white/10 bg-white/5 p-3 text-xs text-slate-400">
        <h2 className="text-sm font-semibold text-cyan-200">Phone guidance</h2>
        <p className="mt-1">
          ANIS uses only official Android capabilities: it guides you to Settings screens (battery,
          network, storage, permissions) rather than bypassing Android security. Notification access
          is only read after you explicitly grant it, and message drafting always ends with you
          sending.
        </p>
      </section>
    </div>
  );
}

export const Route = createFileRoute("/companion")({
  component: CompanionPage,
});
