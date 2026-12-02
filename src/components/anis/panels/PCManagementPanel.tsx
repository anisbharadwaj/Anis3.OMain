// ANIS 3.0 — PC Management Center panel.
// Read-only diagnostics run from real bridge data; every state-changing step
// (open settings, repair actions) is shown with current/proposed values and
// requires individual owner approval. Nothing is auto-repaired.

import { useState } from "react";
import { CheckCircle2, Cpu, Monitor, Wrench } from "lucide-react";
import {
  approveStep,
  buildRepairPlan,
  completeStep,
  diagnose,
  SETTINGS_PAGES,
  settingsUri,
  type RepairPlan,
} from "@/lib/anis/pc";
import { callBridgeAction, requestApproval } from "@/lib/anis/bridge-client";

interface SystemSnapshot {
  platform?: string;
  disk?: { total_gb?: number; free_gb?: number };
  internet?: boolean;
  cpu_count?: number;
  processes?: { name: string; pid: string; memory: string }[];
  error?: string;
}

export function PCManagementPanel() {
  const [snapshot, setSnapshot] = useState<SystemSnapshot | null>(null);
  const [snapshotError, setSnapshotError] = useState<string | null>(null);
  const [plan, setPlan] = useState<RepairPlan | null>(null);
  const [query, setQuery] = useState("");
  const [processes, setProcesses] = useState<{ name: string; pid: string; memory: string }[]>([]);

  const runDiagnostics = async () => {
    setSnapshotError(null);
    try {
      const inventory = (await callBridgeAction(
        "system.inventory.read",
        {},
        false,
      )) as SystemSnapshot;
      const health = (await callBridgeAction("system.health.read", {}, false)) as SystemSnapshot;
      setSnapshot({ ...inventory, ...health });
    } catch (err) {
      setSnapshotError(
        err instanceof Error
          ? `${err.message} — start the local bridge: powershell -File scripts\\START_ANIS_LOCAL_BRIDGE.ps1`
          : "Bridge unavailable",
      );
    }
  };

  const runRepairScan = async () => {
    await runDiagnostics();
    const findings = diagnose({
      diskFreeGb: snapshot?.disk?.free_gb,
      diskTotalGb: snapshot?.disk?.total_gb,
      internet: snapshot?.internet,
    });
    setPlan(buildRepairPlan(findings));
  };

  const listProcesses = async () => {
    try {
      const res = (await callBridgeAction("process.list.read", {}, false)) as {
        processes?: SystemSnapshot["processes"];
      };
      setProcesses(res.processes ?? []);
    } catch {
      setSnapshotError("Process list requires the local bridge (read-only).");
    }
  };

  const filtered = SETTINGS_PAGES.filter((p) =>
    p.label.toLowerCase().includes(query.toLowerCase()),
  );

  return (
    <div className="space-y-4">
      <section className="rounded-xl border border-white/10 bg-white/5 p-4">
        <h3 className="flex items-center gap-2 text-sm font-semibold text-cyan-200">
          <Monitor size={15} /> System information (read-only)
        </h3>
        <button
          className="mt-2 rounded bg-cyan-700/70 px-3 py-1 text-xs text-white hover:bg-cyan-700"
          onClick={runDiagnostics}
        >
          Run read-only diagnostics
        </button>
        {snapshotError && <p className="mt-2 text-xs text-rose-300">{snapshotError}</p>}
        {snapshot && !snapshot.error && (
          <dl className="mt-3 grid grid-cols-2 gap-2 text-xs md:grid-cols-3">
            <div>
              <dt className="text-slate-500">OS</dt>
              <dd>{snapshot.platform ?? "—"}</dd>
            </div>
            <div>
              <dt className="text-slate-500">CPU cores</dt>
              <dd>{snapshot.cpu_count ?? "—"}</dd>
            </div>
            <div>
              <dt className="text-slate-500">Disk</dt>
              <dd>
                {snapshot.disk?.free_gb ?? "?"} GB free of {snapshot.disk?.total_gb ?? "?"} GB
              </dd>
            </div>
            <div>
              <dt className="text-slate-500">Internet</dt>
              <dd>
                {snapshot.internet === undefined
                  ? "—"
                  : snapshot.internet
                    ? "connected"
                    : "offline"}
              </dd>
            </div>
          </dl>
        )}
        <button className="mt-2 text-xs text-slate-400 underline" onClick={listProcesses}>
          List running processes (read-only)
        </button>
        {processes.length > 0 && (
          <ul className="mt-2 max-h-40 space-y-1 overflow-auto text-[11px] text-slate-300">
            {processes.slice(0, 50).map((p) => (
              <li key={p.pid}>
                {p.name} · PID {p.pid} · {p.memory}
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="rounded-xl border border-white/10 bg-white/5 p-4">
        <h3 className="flex items-center gap-2 text-sm font-semibold text-cyan-200">
          <Cpu size={15} /> Windows Settings browser
        </h3>
        <p className="mt-1 text-xs text-slate-400">
          ANIS opens the official Settings page. It distinguishes reading (safe) from changing
          (always asks first).
        </p>
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search settings pages…"
          className="mt-2 w-full rounded bg-black/30 px-2 py-1 text-xs"
        />
        <ul className="mt-2 grid gap-1 text-xs md:grid-cols-2">
          {filtered.map((p) => (
            <li key={p.key}>
              <button
                className="w-full rounded px-2 py-1 text-left hover:bg-white/10"
                onClick={() => {
                  const uri = settingsUri(p.key);
                  if (!uri) return;
                  const params = { page: uri.replace("ms-settings:", "") };
                  void (async () => {
                    const grant = await requestApproval("settings.open", params);
                    await callBridgeAction("settings.open", params, true, grant.approvalId);
                  })().catch(() => {
                    /* the bridge reports the reason; nothing happens without approval */
                  });
                }}
              >
                <span className="text-slate-200">{p.label}</span>
                <span className="ml-1 text-slate-500">— {p.note}</span>
              </button>
            </li>
          ))}
        </ul>
      </section>

      <section className="rounded-xl border border-white/10 bg-white/5 p-4">
        <h3 className="flex items-center gap-2 text-sm font-semibold text-cyan-200">
          <Wrench size={15} /> System Repair Assistant
        </h3>
        <button
          className="mt-2 rounded bg-cyan-700/70 px-3 py-1 text-xs text-white hover:bg-cyan-700"
          onClick={runRepairScan}
        >
          Check my PC and plan repairs
        </button>
        {plan && (
          <div className="mt-3 space-y-2">
            <ul className="space-y-1 text-xs">
              {plan.findings.map((f) => (
                <li
                  key={f.id}
                  className={
                    f.severity === "critical"
                      ? "text-rose-300"
                      : f.severity === "info"
                        ? "text-emerald-300"
                        : "text-amber-300"
                  }
                >
                  [{f.severity.toUpperCase()}] {f.observation}{" "}
                  <span className="text-slate-500">Likely cause: {f.likelyCause}</span>
                </li>
              ))}
            </ul>
            {plan.steps.map((s) => (
              <div
                key={s.index}
                className="rounded-lg border border-white/10 bg-black/20 p-2 text-xs"
              >
                <div className="flex items-center justify-between">
                  <span>
                    Step {s.index}: {s.description}
                  </span>
                  <span
                    className={
                      s.state === "EXECUTED"
                        ? "text-emerald-300"
                        : s.state === "APPROVED"
                          ? "text-cyan-300"
                          : "text-amber-300"
                    }
                  >
                    {s.state}
                  </span>
                </div>
                <p className="mt-1 font-mono text-[11px] text-slate-400">{s.command}</p>
                <p className="text-[11px] text-slate-500">Verification: {s.verification}</p>
                {s.rollback && <p className="text-[11px] text-slate-500">Rollback: {s.rollback}</p>}
                {s.state === "PENDING" && (
                  <button
                    className="mt-1 rounded bg-emerald-600/80 px-2 py-0.5 text-white hover:bg-emerald-600"
                    onClick={() => {
                      approveStep(plan, s.index);
                      setPlan({ ...plan });
                    }}
                  >
                    Approve this step
                  </button>
                )}
                {s.state === "APPROVED" && (
                  <button
                    className="mt-1 rounded bg-cyan-700/70 px-2 py-0.5 text-white hover:bg-cyan-700"
                    onClick={async () => {
                      const params = {
                        page: (s.command ?? "").replace("start ", "").replace("ms-settings:", ""),
                      };
                      const ok = await (async () => {
                        const grant = await requestApproval("settings.open", params);
                        await callBridgeAction("settings.open", params, true, grant.approvalId);
                        return true;
                      })()
                        .then(() => true)
                        .catch(() => false);
                      completeStep(plan, s.index, ok);
                      setPlan({ ...plan });
                    }}
                  >
                    <CheckCircle2 size={11} className="mr-1 inline" /> Execute approved step
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
