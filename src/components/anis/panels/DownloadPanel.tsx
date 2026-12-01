// ANIS 3.0 — Download & Install panel.
// Honest installation journey: the page links to the real release artifact,
// shows version/checksum/requirements, and explains that Windows (not the
// browser) performs the actual installation. No fake progress animation.

import { Download, PackageCheck, ShieldCheck } from "lucide-react";

const RELEASE = {
  name: "ANIS 3.0",
  version: "3.0.0",
  windows: "Windows 10/11 (64-bit)",
  installerSize: "see release page (varies with bundled runtime)",
  releaseDate: "2026-12-01",
  checksum: "SHA-256 listed on the GitHub release page for each artifact",
};

const STEPS = [
  "Click Download — you go to the official GitHub Releases page for this repository.",
  "Download the installer (or run the PowerShell bootstrapper shown there).",
  "Verify the SHA-256 checksum shown on the release page.",
  "Open the downloaded file — Windows SmartScreen/UAC will ask you to confirm; that is expected and correct.",
  "Follow the genuine Windows installer; ANIS creates Desktop and Start Menu shortcuts.",
  "First launch runs ANIS setup (Ollama check, optional bridge pairing, API keys).",
];

export function DownloadPanel() {
  return (
    <div className="space-y-4">
      <section className="rounded-xl border border-white/10 bg-white/5 p-4">
        <h3 className="flex items-center gap-2 text-sm font-semibold text-cyan-200">
          <PackageCheck size={15} /> {RELEASE.name} — version {RELEASE.version}
        </h3>
        <dl className="mt-2 grid grid-cols-2 gap-2 text-xs md:grid-cols-3">
          <div>
            <dt className="text-slate-500">Supported OS</dt>
            <dd>{RELEASE.windows}</dd>
          </div>
          <div>
            <dt className="text-slate-500">Architecture</dt>
            <dd>x64</dd>
          </div>
          <div>
            <dt className="text-slate-500">Release date</dt>
            <dd>{RELEASE.releaseDate}</dd>
          </div>
          <div>
            <dt className="text-slate-500">Installer size</dt>
            <dd>{RELEASE.installerSize}</dd>
          </div>
          <div>
            <dt className="text-slate-500">Checksum</dt>
            <dd>{RELEASE.checksum}</dd>
          </div>
          <div>
            <dt className="text-slate-500">Changelog</dt>
            <dd>see release notes on the release page</dd>
          </div>
        </dl>
        <a
          href="https://github.com/anisbharadwaj/Anis3.OMain/releases/latest"
          target="_blank"
          rel="noreferrer"
          className="mt-3 inline-flex items-center gap-2 rounded bg-violet-700 px-4 py-2 text-sm text-white hover:bg-violet-600"
        >
          <Download size={14} /> Download ANIS 3.0 (official release)
        </a>
        <p className="mt-2 flex items-start gap-1 text-[11px] text-amber-300">
          <ShieldCheck size={12} className="mt-0.5 shrink-0" />A web page cannot silently install
          desktop software — by design. Windows shows its own confirmation (SmartScreen/UAC) and you
          approve the real installer. ANIS never bypasses that.
        </p>
      </section>

      <section className="rounded-xl border border-white/10 bg-white/5 p-4">
        <h3 className="text-sm font-semibold text-cyan-200">Installation steps</h3>
        <ol className="mt-2 list-decimal space-y-1 pl-4 text-xs text-slate-300">
          {STEPS.map((s) => (
            <li key={s}>{s}</li>
          ))}
        </ol>
        <p className="mt-2 text-[11px] text-slate-500">
          Prefer a script? On Windows:{" "}
          <code className="rounded bg-black/40 px-1">
            powershell -ExecutionPolicy Bypass -File scripts\INSTALL_ANIS_3_0.ps1
          </code>
        </p>
      </section>

      <section className="rounded-xl border border-white/10 bg-white/5 p-4">
        <h3 className="text-sm font-semibold text-cyan-200">Updates</h3>
        <p className="mt-1 text-xs text-slate-400">
          Check for updates manually from Settings → System. Updates preserve your task memory, API
          credentials and settings; the installer never deletes user data unless you explicitly
          authorize it. Rollback: reinstall the previous release from the same releases page.
        </p>
      </section>
    </div>
  );
}
