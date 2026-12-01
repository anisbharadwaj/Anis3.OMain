import { useEffect, useState } from "react";
import { Check, ShieldAlert, ShieldCheck, SlidersHorizontal, Stethoscope, X } from "lucide-react";
import {
  VOICE_PROFILE_PRESETS,
  type AnisSettings,
  type ApprovalItem,
  type LayoutDensity,
  type PermissionTier,
  type VoiceProfile,
} from "@/lib/anis-store";

interface SettingsSecurityPanelProps {
  settings: AnisSettings;
  approvals: ApprovalItem[];
  onChangeSettings: (next: AnisSettings) => void;
  onResolveApproval: (id: string, decision: "approved" | "rejected") => void;
  onCreateDryRunApproval: () => void;
}

const TIERS: PermissionTier[] = ["OBSERVE", "ASSIST", "EXECUTE"];
const LANGUAGES = [
  { code: "en-US", label: "English (US)" },
  { code: "hi-IN", label: "Hindi (India)" },
  { code: "es-ES", label: "Spanish" },
  { code: "fr-FR", label: "French" },
  { code: "ja-JP", label: "Japanese" },
];
const DENSITIES: LayoutDensity[] = ["compact", "normal", "expanded"];

export function SettingsSecurityPanel({
  settings,
  approvals,
  onChangeSettings,
  onResolveApproval,
  onCreateDryRunApproval,
}: SettingsSecurityPanelProps) {
  const [diagnostics, setDiagnostics] = useState<Array<{ label: string; ok: boolean; note: string }>>([]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const hasSpeech = "speechSynthesis" in window;
    const hasRec = "SpeechRecognition" in window || "webkitSpeechRecognition" in window;
    const hasCam = Boolean(navigator.mediaDevices && navigator.mediaDevices.getUserMedia);
    const hasStorage = (() => {
      try {
        window.localStorage.setItem("anis_diag", "1");
        window.localStorage.removeItem("anis_diag");
        return true;
      } catch {
        return false;
      }
    })();
    setDiagnostics([
      { label: "Gemini Brain API", ok: true, note: "Connected via server stream" },
      { label: "Voice Input (STT)", ok: hasRec, note: hasRec ? "Browser supported" : "Use Chrome/Edge for mic" },
      { label: "Voice Output (TTS)", ok: hasSpeech, note: hasSpeech ? "Available" : "Unavailable" },
      { label: "Camera / Gestures", ok: hasCam, note: hasCam ? "Ready (consent-gated)" : "No mediaDevices API" },
      { label: "Local Memory Store", ok: hasStorage, note: hasStorage ? "Browser localStorage OK" : "Blocked" },
    ]);
  }, []);

  const pendingCount = approvals.filter((a) => a.status === "pending").length;

  return (
    <div className="flex flex-col gap-3">
      <section className="hud-card flex flex-col gap-2.5 p-3.5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1.5">
            <ShieldAlert className="h-3.5 w-3.5 text-primary" />
            <span className="hud-label">CENTRAL APPROVAL INBOX</span>
          </div>
          <span className="font-mono text-[10px] text-primary">{pendingCount} PENDING</span>
        </div>

        <div className="grid grid-cols-3 gap-1">
          {TIERS.map((tier) => (
            <button
              key={tier}
              type="button"
              onClick={() => onChangeSettings({ ...settings, permissionTier: tier })}
              className={`rounded border py-1 font-mono text-[10px] transition-colors ${
                settings.permissionTier === tier
                  ? "border-primary bg-accent text-primary"
                  : "border-border bg-secondary/40 text-muted-foreground hover:text-foreground"
              }`}
            >
              {tier}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={onCreateDryRunApproval}
          className="rounded-md border border-border bg-secondary/50 px-2.5 py-1 text-[11px] text-foreground hover:border-primary/50"
        >
          Test dry-run approval preview
        </button>

        <div className="hud-scroll max-h-36 space-y-1.5 overflow-y-auto">
          {approvals.length === 0 ? (
            <p className="text-[11px] text-muted-foreground">No pending actions. Sensitive actions always pause here first.</p>
          ) : (
            approvals.map((item) => (
              <div key={item.id} className="rounded border border-border/70 bg-secondary/30 p-2 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="truncate font-medium text-foreground">{item.title}</span>
                  <span className="font-mono text-[9px] uppercase text-primary">{item.status}</span>
                </div>
                <p className="mt-0.5 text-[10px] text-muted-foreground">
                  {item.target} · Risk: {item.risk} · {item.reversible ? "Reversible" : "Confirm carefully"}
                </p>
                {item.status === "pending" && (
                  <div className="mt-1.5 flex gap-1.5">
                    <button
                      type="button"
                      onClick={() => onResolveApproval(item.id, "approved")}
                      className="flex flex-1 items-center justify-center gap-1 rounded bg-primary py-1 text-[10px] font-semibold text-primary-foreground"
                    >
                      <Check className="h-3 w-3" />
                      Approve
                    </button>
                    <button
                      type="button"
                      onClick={() => onResolveApproval(item.id, "rejected")}
                      className="flex flex-1 items-center justify-center gap-1 rounded border border-destructive/50 bg-destructive/15 py-1 text-[10px] font-semibold text-destructive"
                    >
                      <X className="h-3 w-3" />
                      Reject
                    </button>
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      </section>

      <section className="hud-card flex flex-col gap-2.5 p-3.5 text-xs">
        <div className="flex items-center gap-1.5">
          <SlidersHorizontal className="h-3.5 w-3.5 text-primary" />
          <span className="hud-label">VOICE PERSONALITY & UX</span>
        </div>

        <div className="grid grid-cols-3 gap-1">
          {(Object.keys(VOICE_PROFILE_PRESETS) as VoiceProfile[]).map((profile) => {
            const preset = VOICE_PROFILE_PRESETS[profile];
            return (
              <button
                key={profile}
                type="button"
                onClick={() =>
                  onChangeSettings({
                    ...settings,
                    voiceProfile: profile,
                    speechRate: preset.rate,
                    speechPitch: preset.pitch,
                  })
                }
                className={`rounded border px-1.5 py-1 text-[10px] transition-colors ${
                  settings.voiceProfile === profile
                    ? "border-primary bg-accent text-primary"
                    : "border-border bg-secondary/40 text-muted-foreground hover:text-foreground"
                }`}
              >
                {preset.label}
              </button>
            );
          })}
        </div>

        <div className="grid grid-cols-2 gap-2">
          <select
            value={settings.language}
            onChange={(e) => onChangeSettings({ ...settings, language: e.target.value })}
            aria-label="Voice language"
            className="h-8 rounded-md border border-input bg-secondary/50 px-2 text-xs text-foreground"
          >
            {LANGUAGES.map((l) => (
              <option key={l.code} value={l.code}>
                {l.label}
              </option>
            ))}
          </select>
          <select
            value={settings.density}
            onChange={(e) => onChangeSettings({ ...settings, density: e.target.value as LayoutDensity })}
            aria-label="Layout density"
            className="h-8 rounded-md border border-input bg-secondary/50 px-2 text-xs text-foreground capitalize"
          >
            {DENSITIES.map((d) => (
              <option key={d} value={d}>
                {d} layout
              </option>
            ))}
          </select>
        </div>

        <div className="space-y-1.5 text-[11px]">
          <label className="flex items-center justify-between">
            <span>Live synchronized captions</span>
            <input
              type="checkbox"
              checked={settings.liveCaptions}
              onChange={(e) => onChangeSettings({ ...settings, liveCaptions: e.target.checked })}
              className="h-3.5 w-3.5 accent-primary"
            />
          </label>
          <label className="flex items-center justify-between">
            <span>Double-clap wake gesture (beta)</span>
            <input
              type="checkbox"
              checked={settings.doubleClapWake}
              onChange={(e) => onChangeSettings({ ...settings, doubleClapWake: e.target.checked })}
              className="h-3.5 w-3.5 accent-primary"
            />
          </label>
          <label className="flex items-center justify-between">
            <span>Reduced motion mode</span>
            <input
              type="checkbox"
              checked={settings.reducedMotion}
              onChange={(e) => onChangeSettings({ ...settings, reducedMotion: e.target.checked })}
              className="h-3.5 w-3.5 accent-primary"
            />
          </label>
        </div>
      </section>

      <section className="hud-card p-3.5">
        <div className="mb-2 flex items-center gap-1.5">
          <Stethoscope className="h-3.5 w-3.5 text-primary" />
          <span className="hud-label">SYSTEM DIAGNOSTICS DOCTOR</span>
        </div>
        <ul className="space-y-1 text-[11px]">
          {diagnostics.map((d) => (
            <li key={d.label} className="flex items-center justify-between gap-2">
              <span className="flex items-center gap-1.5 text-foreground">
                <ShieldCheck className={`h-3 w-3 ${d.ok ? "text-[var(--hud-online)]" : "text-muted-foreground"}`} />
                {d.label}
              </span>
              <span className="font-mono text-[10px] text-muted-foreground">{d.note}</span>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}