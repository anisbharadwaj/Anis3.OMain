import { createFileRoute } from "@tanstack/react-router";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  deviceSecretHash,
  deviceTokenFor,
  forgetDevice,
  rememberDeviceId,
} from "@/lib/anis/companion-secret";
import {
  sendRemoteRequest,
  submitPairingCode,
  type PairedDevice,
} from "@/lib/anis/companion";
import { taskLedger } from "@/lib/anis/task-ledger";

/**
 * ANIS 3.0 — Android companion page (open on the phone over the local
 * network).
 *
 * This browser page is the FALLBACK transport. The primary transport is the
 * native Direct Connect service (local-bridge/direct_connect.py); this page
 * exists so a phone with no native client can still pair and send
 * approval-gated requests. It talks to the same server-side registry as the
 * desktop panel, so both sides always agree on device state.
 *
 * Every state-changing request waits for explicit desktop approval. When the
 * desktop is not reachable the page says so plainly rather than simulating.
 */

type Phase = "UNPAIRED" | "AWAITING_CONFIRMATION" | "PAIRED";

function CompanionPage() {
  const [code, setCode] = useState("");
  const [device, setDevice] = useState<PairedDevice | null>(null);
  const [phase, setPhase] = useState<Phase>("UNPAIRED");
  const [error, setError] = useState<string | null>(null);
  const [instruction, setInstruction] = useState("");
  const [sent, setSent] = useState<string | null>(null);
  const [online, setOnline] = useState(true);

  const tasks = useMemo(() => taskLedger.all().slice(0, 10), [device, sent]);

  const pair = useCallback(async (rawCode: string, label: string) => {
    setError(null);
    try {
      const secretHash = await deviceSecretHash();
      const d = await submitPairingCode({
        code: rawCode.trim(),
        deviceName: label,
        secretHash,
      });
      rememberDeviceId(d.id);
      setDevice(d);
      setPhase("AWAITING_CONFIRMATION");
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Invalid or expired code. Generate a new one on the desktop.",
      );
    }
  }, []);

  // QR pairing: the desktop QR encodes ?code=XXXXXXXX — prefill and pair once.
  useEffect(() => {
    const fromQr = new URLSearchParams(window.location.search).get("code");
    if (!fromQr) return;
    setCode(fromQr.toUpperCase());
    void pair(fromQr, "Android phone (QR)");
  }, [pair]);

  // Poll until the owner confirms on the desktop.
  useEffect(() => {
    if (phase !== "AWAITING_CONFIRMATION" || !device) return;
    const id = window.setInterval(async () => {
      try {
        const token = await deviceTokenFor(device.id);
        const res = await fetch("/api/companion", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ op: "status", token }),
        });
        if (!res.ok) {
          setOnline(false);
          return;
        }
        setOnline(true);
        const data = (await res.json()) as { device?: PairedDevice };
        if (data.device?.state === "PAIRED") {
          setDevice(data.device);
          setPhase("PAIRED");
        } else if (data.device?.state === "REVOKED" || data.device?.state === "EXPIRED") {
          setError("This device was revoked on the desktop.");
          setPhase("UNPAIRED");
          forgetDevice();
        }
      } catch {
        setOnline(false);
      }
    }, 3000);
    return () => window.clearInterval(id);
  }, [phase, device]);

  if (phase !== "PAIRED") {
    return (
      <div className="mx-auto max-w-md p-6 text-slate-200">
        <h1 className="text-xl font-semibold text-cyan-300">ANIS Companion</h1>
        <p className="mt-2 text-sm text-slate-400">
          Enter the pairing code shown on your desktop. Make sure the phone is on the same network
          as the desktop.
        </p>
        <p className="mt-1 text-xs text-slate-500">
          This browser page is the fallback transport. The native Android build connects over
          Direct Connect; both use the same pairing registry.
        </p>
        <input
          value={code}
          onChange={(e) => setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 8))}
          placeholder="8-character code"
          inputMode="text"
          autoCapitalize="characters"
          className="mt-3 w-full rounded bg-black/40 px-3 py-2 text-center font-mono text-2xl tracking-widest"
        />
        <button
          onClick={() => void pair(code, "Android phone")}
          disabled={code.trim().length < 4}
          className="mt-3 w-full rounded bg-violet-700 px-4 py-2 text-white hover:bg-violet-600 disabled:opacity-40"
        >
          Pair with desktop
        </button>
        {phase === "AWAITING_CONFIRMATION" && (
          <p className="mt-3 rounded bg-amber-500/10 p-2 text-xs text-amber-200">
            Pairing request sent. Confirm this device on the desktop (PC Control → Companion), then
            this page will continue automatically.
          </p>
        )}
        {error && <p className="mt-2 text-xs text-rose-300">{error}</p>}
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-md space-y-4 p-6 text-slate-200">
      <h1 className="text-xl font-semibold text-cyan-300">ANIS Companion</h1>
      <p className="text-xs text-slate-400">
        {device?.name} · paired · desktop connection:{" "}
        <span className={online ? "text-emerald-300" : "text-rose-300"}>
          {online ? "online" : "offline"}
        </span>
      </p>
      {!online && (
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
          disabled={!instruction.trim() || !online}
          onClick={() => {
            if (!device) return;
            void sendRemoteRequest(device.id, instruction)
              .then((req) => {
                setSent(
                  `${req.instruction} → ${req.state.replace(/_/g, " ")} (the desktop must approve before anything runs)`,
                );
                setInstruction("");
              })
              .catch((err: unknown) =>
                setSent(err instanceof Error ? err.message : "Request failed."),
              );
          }}
        >
          Send request
        </button>
        {sent && <p className="mt-1 text-[11px] text-emerald-300">{sent}</p>}
        <p className="mt-1 text-[11px] text-slate-500">
          Every request waits for approval on the desktop before anything runs.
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
