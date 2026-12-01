import { useEffect, useRef, useState } from "react";
import {
  Check,
  Crown,
  Eye,
  Languages,
  Mic,
  ShieldAlert,
  ShieldCheck,
  SlidersHorizontal,
  Stethoscope,
  X,
} from "lucide-react";
import { toast } from "sonner";
import {
  ANIS_APP_VERSION,
  ANIS_LANGUAGES,
  VOICE_PROFILE_PRESETS,
  type AnisSettings,
  type ApprovalItem,
  type LayoutDensity,
  type PermissionTier,
  type VoiceProfile,
} from "@/lib/anis-store";
import { CommandHierarchyPanel } from "@/components/anis/CommandHierarchyPanel";
import { ProviderHubPanel } from "@/components/anis/panels/ProviderHubPanel";

interface SettingsSecurityPanelProps {
  settings: AnisSettings;
  approvals: ApprovalItem[];
  onChangeSettings: (next: AnisSettings) => void;
  onResolveApproval: (id: string, decision: "approved" | "rejected") => void;
  onCreateDryRunApproval: () => void;
  onOpenEyeLockSetup: () => void;
}

const TIERS: PermissionTier[] = ["OBSERVE", "ASSIST", "EXECUTE"];
const DENSITIES: LayoutDensity[] = ["compact", "normal", "expanded"];

type Tab = "command" | "voice" | "appearance" | "security" | "providers" | "diagnostics" | "hud";

const TABS: Array<{ id: Tab; label: string }> = [
  { id: "command", label: "Command" },
  { id: "voice", label: "Voice & Languages" },
  { id: "appearance", label: "Appearance" },
  { id: "security", label: "Security" },
  { id: "providers", label: "API Keys & Doctor" },
  { id: "diagnostics", label: "Diagnostics" },
  { id: "hud", label: "Holographic HUD" },
];

export function SettingsSecurityPanel({
  settings,
  approvals,
  onChangeSettings,
  onResolveApproval,
  onCreateDryRunApproval,
  onOpenEyeLockSetup,
}: SettingsSecurityPanelProps) {
  const [tab, setTab] = useState<Tab>("command");
  const [diagnostics, setDiagnostics] = useState<
    Array<{ label: string; ok: boolean; note: string }>
  >([]);
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);
  const userTouchedTab = useRef(false);
  const autoOpenedKeyTab = useRef(false);

  const selectTab = (next: Tab) => {
    userTouchedTab.current = true;
    setTab(next);
  };

  const geminiDiag = diagnostics.find((d) => d.label === "Gemini Brain API");
  const geminiResolved = Boolean(
    geminiDiag && geminiDiag.note !== "Checking live connection\u2026",
  );
  const geminiOk = geminiDiag?.ok ?? false;

  // If Gemini is not verified, open the key screen automatically (once, and
  // only while the owner has not chosen a tab themselves).
  useEffect(() => {
    if (autoOpenedKeyTab.current || userTouchedTab.current) return;
    if (geminiResolved && !geminiOk) {
      autoOpenedKeyTab.current = true;
      setTab("providers");
    }
  }, [geminiResolved, geminiOk]);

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
    // The Gemini indicator is filled by a real brain.status() probe below —
    // never hard-coded to "ok".
    setDiagnostics([
      { label: "Gemini Brain API", ok: false, note: "Checking live connection…" },
      {
        label: "Voice Input (STT)",
        ok: hasRec,
        note: hasRec ? "Browser supported" : "Use Chrome/Edge for mic",
      },
      { label: "Voice Output (TTS)", ok: hasSpeech, note: hasSpeech ? "Available" : "Unavailable" },
      {
        label: "Camera / Gestures",
        ok: hasCam,
        note: hasCam ? "Ready (consent-gated)" : "No mediaDevices API",
      },
      { label: "Local Memory Store", ok: hasStorage, note: hasStorage ? "OK" : "Blocked" },
    ]);
  }, []);

  useEffect(() => {
    if (!("speechSynthesis" in window)) return;
    const load = () => setVoices(window.speechSynthesis.getVoices());
    load();
    window.speechSynthesis.onvoiceschanged = load;
  }, []);

  // Live provider diagnostics — replaces the old hard-coded ok:true label.
  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const { brain, SUPABASE_CONFIGURED } = await import("@/lib/supabase");
        if (!SUPABASE_CONFIGURED) {
          setDiagnostics((prev) =>
            prev.map((d) =>
              d.label === "Gemini Brain API"
                ? {
                    label: d.label,
                    ok: false,
                    note: "Cloud not configured — create .env (VITE_SUPABASE_URL + ANON_KEY), then restart the dev server",
                  }
                : d,
            ),
          );
          return;
        }
        const s = await brain.status();
        if (!cancelled) {
          setDiagnostics((prev) =>
            prev.map((d) =>
              d.label === "Gemini Brain API"
                ? {
                    label: d.label,
                    ok: s.configured,
                    note: s.configured
                      ? `Verified server-side — ${s.models.length} models`
                      : "Reachable — no key stored yet. Add your key in Settings → Providers",
                  }
                : d,
            ),
          );
        }
      } catch {
        if (!cancelled) {
          setDiagnostics((prev) =>
            prev.map((d) =>
              d.label === "Gemini Brain API"
                ? {
                    label: d.label,
                    ok: false,
                    note: "Unreachable — check connection/Supabase config",
                  }
                : d,
            ),
          );
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const pendingCount = approvals.filter((a) => a.status === "pending").length;

  const testVoice = (lang: string) => {
    if (!("speechSynthesis" in window)) {
      toast.error("Speech synthesis is not available in this browser.");
      return;
    }
    window.speechSynthesis.cancel();
    const sample: Record<string, string> = {
      "en-US": "Hello Sir! I am ANIS, your personal AI.",
      "hi-IN": "नमस्ते सर! मैं आनिस हूँ, आपकी पर्सनल एआई।",
      "as-IN": "নমস্কাৰ! মই আনিছ, আপোনাৰ ব্যক্তিগত এআই।",
      "ne-NP": "नमस्ते सर! म आनिस हुँ, तपाईंको व्यक्तिगत एआई।",
    };
    const u = new SpeechSynthesisUtterance(sample[lang] ?? sample["en-US"]);
    u.lang = lang;
    u.rate = settings.speechRate;
    u.pitch = settings.speechPitch;
    const match =
      voices.find((v) => v.lang === lang) ??
      voices.find((v) => v.lang.startsWith(lang.split("-")[0]));
    if (match) u.voice = match;
    window.speechSynthesis.speak(u);
  };

  return (
    <div className="flex flex-col gap-3">
      <p className="text-right text-[10px] text-muted-foreground/60">
        ANIS 3.0 · v{ANIS_APP_VERSION}
      </p>
      <div className="rounded-lg border border-cyan-500/30 bg-cyan-500/5 p-2.5 text-[11px]">
        <div className="font-mono font-bold text-cyan-300">
          SELF-CHECK — RUNNING VERSION: {ANIS_APP_VERSION}
        </div>
        <p className="mt-0.5 text-muted-foreground">
          The current release is <strong>v3.2.1</strong>. If the version above is older, or the "API
          Keys &amp; Doctor" tab below is missing, this laptop is running stale code. Fix in
          PowerShell:
        </p>
        <pre className="mt-1 overflow-x-auto rounded bg-black/40 p-2 font-mono text-[10px] text-slate-300">
          {"cd <your-Anis3 folder> ; git pull ; npm install ; npm run dev -- --host --port 8080"}
        </pre>
        <p className="mt-1 text-[10px] text-amber-300/90">
          Vite reads .env only at startup — after pulling, fully stop the server (Ctrl+C) and start
          it again, then hard-refresh the browser (Ctrl+Shift+R).
        </p>
        {geminiResolved && !geminiOk && (
          <button
            type="button"
            onClick={() => selectTab("providers")}
            className="mt-2 w-full rounded-lg border border-amber-400/50 bg-amber-400/15 px-3 py-2 font-mono text-[11px] font-bold text-amber-200 hover:bg-amber-400/25"
          >
            ⚠ GEMINI IS NOT ACTIVE — ADD YOUR API KEY NOW →
          </button>
        )}
      </div>
      {/* Tabs */}
      <div className="flex flex-wrap gap-1">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => selectTab(t.id)}
            className={`rounded-md border px-2.5 py-1 text-[11px] transition-colors ${
              tab === t.id
                ? "border-primary bg-accent text-primary"
                : "border-border bg-secondary/30 text-muted-foreground hover:text-foreground"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === "command" && <CommandHierarchyPanel />}

      {tab === "providers" && <ProviderHubPanel />}

      {tab === "voice" && (
        <section className="hud-card flex flex-col gap-3 p-3.5 text-xs">
          <div className="flex items-center gap-1.5">
            <Languages className="h-3.5 w-3.5 text-primary" />
            <span className="hud-label">VOICE PERSONALITY & LANGUAGES</span>
          </div>

          <div>
            <div className="hud-label mb-1">SPEAKING STYLE</div>
            <div className="grid grid-cols-3 gap-1 sm:grid-cols-6">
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
          </div>

          <div>
            <div className="hud-label mb-1">
              SPEECH LANGUAGES (tap to set greeting & reply language)
            </div>
            <div className="grid grid-cols-2 gap-1 sm:grid-cols-4">
              {ANIS_LANGUAGES.map((l) => (
                <button
                  key={l.code}
                  type="button"
                  onClick={() => {
                    onChangeSettings({ ...settings, language: l.code, greetingLanguage: l.code });
                    testVoice(l.code);
                  }}
                  className={`rounded border px-2 py-1.5 text-left transition-colors ${
                    settings.language === l.code
                      ? "border-primary bg-accent text-primary"
                      : "border-border bg-secondary/30 text-foreground hover:border-primary/40"
                  }`}
                >
                  <div className="text-[11px] font-medium">{l.native}</div>
                  <div className="font-mono text-[9px] text-muted-foreground">{l.code}</div>
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <label className="flex items-center justify-between gap-2 rounded-md border border-border/70 bg-secondary/20 px-2.5 py-1.5">
              <span className="text-[11px]">Voice replies</span>
              <input
                type="checkbox"
                checked={settings.speakReplies}
                onChange={(e) => onChangeSettings({ ...settings, speakReplies: e.target.checked })}
                className="h-3.5 w-3.5 accent-primary"
              />
            </label>
            <label className="flex items-center justify-between gap-2 rounded-md border border-border/70 bg-secondary/20 px-2.5 py-1.5">
              <span className="text-[11px]">Live captions</span>
              <input
                type="checkbox"
                checked={settings.liveCaptions}
                onChange={(e) => onChangeSettings({ ...settings, liveCaptions: e.target.checked })}
                className="h-3.5 w-3.5 accent-primary"
              />
            </label>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <label className="text-[11px]">
              Rate: {settings.speechRate.toFixed(2)}
              <input
                type="range"
                min="0.6"
                max="1.6"
                step="0.05"
                value={settings.speechRate}
                onChange={(e) =>
                  onChangeSettings({ ...settings, speechRate: Number(e.target.value) })
                }
                className="mt-1 w-full accent-primary"
              />
            </label>
            <label className="text-[11px]">
              Pitch: {settings.speechPitch.toFixed(2)}
              <input
                type="range"
                min="0.6"
                max="1.8"
                step="0.05"
                value={settings.speechPitch}
                onChange={(e) =>
                  onChangeSettings({ ...settings, speechPitch: Number(e.target.value) })
                }
                className="mt-1 w-full accent-primary"
              />
            </label>
          </div>

          <div>
            <label className="hud-label mb-1 flex items-center gap-1.5">
              <Mic className="h-3 w-3" /> SYSTEM VOICE
            </label>
            <select
              value={settings.voiceName}
              onChange={(e) => onChangeSettings({ ...settings, voiceName: e.target.value })}
              aria-label="System voice"
              className="h-8 w-full rounded-md border border-input bg-secondary/50 px-2 text-xs text-foreground"
            >
              <option value="">Auto (best match for language)</option>
              {voices.map((v) => (
                <option key={v.name} value={v.name}>
                  {v.name} ({v.lang})
                </option>
              ))}
            </select>
          </div>

          <button
            type="button"
            onClick={() => testVoice(settings.language)}
            className="rounded-md border border-border bg-secondary/50 px-2.5 py-1.5 text-[11px] hover:border-primary/50"
          >
            Test current voice
          </button>
        </section>
      )}

      {tab === "appearance" && (
        <section className="hud-card flex flex-col gap-3 p-3.5 text-xs">
          <div className="flex items-center gap-1.5">
            <SlidersHorizontal className="h-3.5 w-3.5 text-primary" />
            <span className="hud-label">APPEARANCE & LAYOUT</span>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <select
              value={settings.density}
              onChange={(e) =>
                onChangeSettings({ ...settings, density: e.target.value as LayoutDensity })
              }
              aria-label="Layout density"
              className="h-8 rounded-md border border-input bg-secondary/50 px-2 text-xs text-foreground capitalize"
            >
              {DENSITIES.map((d) => (
                <option key={d} value={d}>
                  {d} layout
                </option>
              ))}
            </select>
            <select
              value={settings.faceStyle}
              onChange={(e) =>
                onChangeSettings({
                  ...settings,
                  faceStyle: e.target.value as AnisSettings["faceStyle"],
                })
              }
              aria-label="HUD face style"
              className="h-8 rounded-md border border-input bg-secondary/50 px-2 text-xs text-foreground capitalize"
            >
              {["orb", "wireglobe", "particle", "reactor", "prism", "aurora"].map((f) => (
                <option key={f} value={f}>
                  {f} face
                </option>
              ))}
            </select>
          </div>

          <label className="flex items-center justify-between rounded-md border border-border/70 bg-secondary/20 px-2.5 py-1.5">
            <span className="text-[11px]">Reduced motion</span>
            <input
              type="checkbox"
              checked={settings.reducedMotion}
              onChange={(e) => onChangeSettings({ ...settings, reducedMotion: e.target.checked })}
              className="h-3.5 w-3.5 accent-primary"
            />
          </label>
          <label className="flex items-center justify-between rounded-md border border-border/70 bg-secondary/20 px-2.5 py-1.5">
            <span className="text-[11px]">Play cinematic intro on startup</span>
            <input
              type="checkbox"
              checked={settings.introEnabled}
              onChange={(e) => onChangeSettings({ ...settings, introEnabled: e.target.checked })}
              className="h-3.5 w-3.5 accent-primary"
            />
          </label>
          <label className="flex items-center justify-between rounded-md border border-border/70 bg-secondary/20 px-2.5 py-1.5">
            <span className="text-[11px]">Intro background music</span>
            <input
              type="checkbox"
              checked={settings.introMusic}
              onChange={(e) => onChangeSettings({ ...settings, introMusic: e.target.checked })}
              className="h-3.5 w-3.5 accent-primary"
            />
          </label>
        </section>
      )}

      {tab === "security" && (
        <>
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
              className="rounded-md border border-border bg-secondary/50 px-2.5 py-1 text-[11px] hover:border-primary/50"
            >
              Test dry-run approval preview
            </button>

            <div className="hud-scroll max-h-40 space-y-1.5 overflow-y-auto">
              {approvals.length === 0 ? (
                <p className="text-[11px] text-muted-foreground">
                  No pending actions. Sensitive actions always pause here first.
                </p>
              ) : (
                approvals.map((item) => (
                  <div
                    key={item.id}
                    className="rounded border border-border/70 bg-secondary/30 p-2 text-xs"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate font-medium text-foreground">{item.title}</span>
                      <span className="font-mono text-[9px] uppercase text-primary">
                        {item.status}
                      </span>
                    </div>
                    <p className="mt-0.5 text-[10px] text-muted-foreground">
                      {item.target} · Risk: {item.risk} ·{" "}
                      {item.reversible ? "Reversible" : "Confirm carefully"}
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

          <section className="hud-card flex flex-col gap-2 p-3.5">
            <div className="flex items-center gap-1.5">
              <Eye className="h-3.5 w-3.5 text-primary" />
              <span className="hud-label">EYE-LOCK FOR SETTINGS</span>
            </div>
            <label className="flex items-center justify-between rounded-md border border-border/70 bg-secondary/20 px-2.5 py-1.5">
              <span className="text-[11px]">Require eye scan or PIN to open Settings</span>
              <input
                type="checkbox"
                checked={settings.eyeLockEnabled}
                onChange={(e) => {
                  onChangeSettings({ ...settings, eyeLockEnabled: e.target.checked });
                  if (e.target.checked) onOpenEyeLockSetup();
                }}
                className="h-3.5 w-3.5 accent-primary"
              />
            </label>
            <button
              type="button"
              onClick={onOpenEyeLockSetup}
              className="rounded-md border border-border bg-secondary/50 px-2.5 py-1 text-[11px] hover:border-primary/50"
            >
              Run eye-lock check now
            </button>
            <p className="text-[10px] leading-relaxed text-muted-foreground">
              The eye-lock uses the camera to confirm your eyes are present and looking at the
              screen before opening Settings. A local recovery PIN (stored only on this device) is
              the fallback — ANIS never stores camera images or face data.
            </p>
          </section>

          <section className="hud-card flex flex-col gap-2 p-3.5">
            <span className="hud-label">WAKE & WORKFORCE CONTROLS</span>
            <label className="flex items-center justify-between gap-2 rounded-md border border-border/70 bg-secondary/20 px-2.5 py-1.5">
              <span className="text-[11px]">
                Two-clap wake (double-clap toggles voice listening)
              </span>
              <input
                type="checkbox"
                checked={settings.doubleClapWake}
                onChange={(e) =>
                  onChangeSettings({ ...settings, doubleClapWake: e.target.checked })
                }
                className="h-3.5 w-3.5 accent-primary"
              />
            </label>
            <label className="flex items-center justify-between gap-2 rounded-md border border-border/70 bg-secondary/20 px-2.5 py-1.5">
              <span className="text-[11px]">
                Optional modes 10–16 (Agent HQ · Vault · Automation · Travel · Daily Briefing ·
                Study & Life HQ · Toolbox)
              </span>
              <input
                type="checkbox"
                checked={settings.optionalModes}
                onChange={(e) => onChangeSettings({ ...settings, optionalModes: e.target.checked })}
                className="h-3.5 w-3.5 accent-primary"
              />
            </label>
          </section>
        </>
      )}

      {tab === "hud" && (
        <section className="hud-card flex flex-col gap-2 p-3.5">
          <span className="hud-label">HOLOGRAPHIC HUD (ORIGINAL DESIGN)</span>
          <label className="flex items-center justify-between gap-2 rounded-md border border-border/70 bg-secondary/20 px-2.5 py-1.5">
            <span className="text-[11px]">Show holographic side panel</span>
            <input
              type="checkbox"
              checked={settings.holographicHud}
              onChange={(e) => onChangeSettings({ ...settings, holographicHud: e.target.checked })}
              className="h-3.5 w-3.5 accent-primary"
            />
          </label>
          <label className="flex items-center justify-between gap-2 rounded-md border border-border/70 bg-secondary/20 px-2.5 py-1.5 text-[11px]">
            Quality tier (protects chat performance)
            <select
              value={settings.hudQuality}
              onChange={(e) =>
                onChangeSettings({
                  ...settings,
                  hudQuality: e.target.value as AnisSettings["hudQuality"],
                })
              }
              className="rounded bg-black/40 px-2 py-0.5 text-[11px]"
            >
              <option value="low">Low</option>
              <option value="balanced">Balanced</option>
              <option value="high">High</option>
              <option value="cinematic">Cinematic</option>
            </select>
          </label>
          <div className="grid grid-cols-2 gap-2 text-[11px]">
            <label className="flex items-center justify-between gap-2">
              Face color
              <input
                type="color"
                value={settings.hudFaceColor}
                onChange={(e) => onChangeSettings({ ...settings, hudFaceColor: e.target.value })}
                className="h-6 w-10"
              />
            </label>
            <label className="flex items-center justify-between gap-2">
              Eye/waveform color
              <input
                type="color"
                value={settings.hudEyeColor}
                onChange={(e) => onChangeSettings({ ...settings, hudEyeColor: e.target.value })}
                className="h-6 w-10"
              />
            </label>
            <label className="flex items-center justify-between gap-2">
              Glow
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={settings.hudGlow}
                onChange={(e) => onChangeSettings({ ...settings, hudGlow: Number(e.target.value) })}
              />
            </label>
            <label className="flex items-center justify-between gap-2">
              Particle density
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={settings.hudParticleDensity}
                onChange={(e) =>
                  onChangeSettings({ ...settings, hudParticleDensity: Number(e.target.value) })
                }
              />
            </label>
          </div>
          <p className="text-[10px] text-slate-500">
            Panel position/size are adjustable on the HUD itself. Reduced-motion (Appearance tab)
            also calms HUD animation. Settings persist and reload with ANIS.
          </p>
        </section>
      )}

      {tab === "diagnostics" && (
        <section className="hud-card p-3.5">
          <div className="mb-2 flex items-center gap-1.5">
            <Stethoscope className="h-3.5 w-3.5 text-primary" />
            <span className="hud-label">SYSTEM DIAGNOSTICS DOCTOR</span>
          </div>
          <ul className="space-y-1 text-[11px]">
            {diagnostics.map((d) => (
              <li key={d.label} className="flex items-center justify-between gap-2">
                <span className="flex items-center gap-1.5 text-foreground">
                  <ShieldCheck
                    className={`h-3 w-3 ${d.ok ? "text-[var(--hud-online)]" : "text-muted-foreground"}`}
                  />
                  {d.label}
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="font-mono text-[10px] text-muted-foreground">{d.note}</span>
                  {d.label === "Gemini Brain API" && !d.ok && (
                    <button
                      type="button"
                      onClick={() => selectTab("providers")}
                      className="rounded border border-amber-400/40 bg-amber-400/10 px-1.5 py-0.5 text-[9px] font-bold text-amber-300 hover:bg-amber-400/20"
                    >
                      ADD KEY →
                    </button>
                  )}
                </span>
              </li>
            ))}
          </ul>
          <p className="mt-2 text-[10px] text-muted-foreground">
            Add or verify your Gemini key in the <strong>API Keys &amp; Doctor</strong> tab — paste
            it, the doctor calls Google to verify, and a valid key installs server-side
            automatically.
          </p>
        </section>
      )}

      <div className="flex items-center gap-1.5 px-1 text-[10px] text-muted-foreground">
        <Crown className="h-3 w-3 text-amber-300" />
        Owner: {settings.ownerName} — full authority over all agents, modes and settings.
      </div>
    </div>
  );
}
