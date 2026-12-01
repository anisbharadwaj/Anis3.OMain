// ANIS 3.0 — Provider Hub: API Manager + API Doctor UI.
// Ollama health comes from a real probe of the local server (via /api/ollama).
// Gemini key verification calls the hardened gemini-brain Edge Function.
// Keys are never stored client-side; the owner token lives in sessionStorage
// only for the current tab session and is never persisted.

import { useCallback, useEffect, useState } from "react";
import {
  CheckCircle2,
  ExternalLink,
  KeyRound,
  Loader2,
  MonitorDown,
  RefreshCw,
  ShieldCheck,
  Trash2,
  XCircle,
} from "lucide-react";
import {
  checkKeyFormat,
  DOCTOR_STATUS_HELP,
  PROVIDER_CATALOG,
  type DoctorStatus,
} from "@/lib/anis/api-doctor";

interface OllamaStatus {
  reachable: boolean;
  baseUrl?: string;
  models?: Array<{ name?: string; size?: number }>;
  error?: string;
}

interface GeminiStatus {
  configured: boolean;
  models: string[];
}

const OWNER_TOKEN_KEY = "anis3_owner_token_session";

export function ProviderHubPanel() {
  const [ollama, setOllama] = useState<OllamaStatus | null>(null);
  const [gemini, setGemini] = useState<GeminiStatus | null>(null);
  const [busy, setBusy] = useState<string>("");
  const [message, setMessage] = useState<string>("");
  const [newKey, setNewKey] = useState("");
  const [ownerToken, setOwnerToken] = useState("");
  const [doctorStatus, setDoctorStatus] = useState<DoctorStatus>("NOT_TESTED");
  const [doctorMsg, setDoctorMsg] = useState("");

  const probeOllama = useCallback(async () => {
    setBusy("ollama");
    try {
      const res = await fetch("/api/ollama");
      const data = (await res.json()) as OllamaStatus;
      setOllama(data);
    } catch {
      setOllama({ reachable: false, error: "Could not reach the ANIS chat server." });
    } finally {
      setBusy("");
    }
  }, []);

  const probeGemini = useCallback(async () => {
    setBusy("gemini");
    try {
      const { brain } = await import("@/lib/supabase");
      const s = await brain.status();
      setGemini(s);
      setDoctorStatus(s.configured ? "AUTHENTICATION_VERIFIED" : "NOT_CONFIGURED");
      setDoctorMsg(
        s.configured
          ? `Key verified server-side. ${s.models.length} models available.`
          : "No Gemini key stored.",
      );
    } catch (e) {
      setGemini({ configured: false, models: [] });
      setDoctorStatus("PROVIDER_UNAVAILABLE");
      setDoctorMsg(e instanceof Error ? e.message : "Gemini brain unreachable.");
    } finally {
      setBusy("");
    }
  }, []);

  useEffect(() => {
    void probeOllama();
    void (async () => {
      const { SUPABASE_CONFIGURED } = await import("@/lib/supabase");
      if (!SUPABASE_CONFIGURED) {
        setGemini({ configured: false, models: [] });
        setDoctorStatus("PROVIDER_UNAVAILABLE");
        setDoctorMsg(
          "CLOUD NOT CONFIGURED — this app was started without a .env. Create .env with VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY, then stop the dev server and run npm run dev again (Vite reads .env only at startup).",
        );
        return;
      }
      void probeGemini();
    })();
    setOwnerToken(window.sessionStorage.getItem(OWNER_TOKEN_KEY) ?? "");
  }, [probeGemini, probeOllama]);

  const addAndActivateKey = async () => {
    const key = newKey.trim();
    if (!key) {
      setMessage("Paste a key first. Create it yourself at aistudio.google.com/api-keys.");
      return;
    }
    setBusy("activate");
    setMessage("");
    try {
      const { brain, SUPABASE_CONFIGURED } = await import("@/lib/supabase");
      if (!SUPABASE_CONFIGURED) {
        setDoctorStatus("PROVIDER_UNAVAILABLE");
        setDoctorMsg(
          "CLOUD NOT CONFIGURED — create .env (VITE_SUPABASE_URL, VITE_SUPABASE_ANON_KEY) and restart the dev server before adding a key.",
        );
        return;
      }
      setDoctorStatus("FORMAT_CHECK_PASSED");
      setDoctorMsg("Step 1/3 — key format looks right. Asking Google to validate it…");
      const fmt = checkKeyFormat("gemini", key);
      if (!fmt.ok) {
        setDoctorStatus("INVALID_KEY");
        setDoctorMsg(fmt.reason ?? "Key format not recognized.");
        setMessage("Nothing was stored — fix the key and try again.");
        return;
      }
      const v = await brain.verify(key, ownerToken || undefined);
      if (!v.ok) {
        setDoctorStatus("INVALID_KEY");
        setDoctorMsg(v.error ?? "Google rejected this key.");
        setMessage("Nothing was stored — the doctor rejected the key.");
        return;
      }
      setDoctorStatus("AUTHENTICATION_VERIFIED");
      setDoctorMsg(
        `Step 2/3 — Google accepted the key (${v.models?.length ?? 0} models accessible). Installing it server-side…`,
      );
      const s = await brain.setKey(key, ownerToken || undefined);
      if (!s.ok) {
        setMessage(s.error ?? "Key verified but the server refused to store it.");
        return;
      }
      setDoctorStatus("AUTHENTICATION_VERIFIED");
      setDoctorMsg(`Key verified and installed. ${s.models?.length ?? 0} models available.`);
      setMessage("Key verified by Google and stored server-side. ANIS will now use Gemini.");
      setNewKey("");
      await probeGemini();
    } catch (e) {
      const m = e instanceof Error ? e.message : "Activation failed.";
      setDoctorStatus("PROVIDER_UNAVAILABLE");
      setDoctorMsg(m);
      setMessage(
        m.includes("Failed to fetch")
          ? "Gemini Brain unreachable — check VITE_SUPABASE_URL in .env, that the Supabase project is ACTIVE, and that your origin (both localhost:8080 and 127.0.0.1:8080) is in ANIS_ALLOWED_ORIGINS, then restart the dev server."
          : "",
      );
    } finally {
      setBusy("");
    }
  };

  const removeKey = async () => {
    setBusy("remove");
    try {
      const { brain } = await import("@/lib/supabase");
      await brain.removeKey(ownerToken || undefined);
      setMessage("Key removed from the server.");
      setDoctorStatus("NOT_CONFIGURED");
      setDoctorMsg("");
      await probeGemini();
    } catch (e) {
      setMessage(e instanceof Error ? e.message : "Remove failed.");
    } finally {
      setBusy("");
    }
  };

  const testOllamaModel = async (model: string) => {
    setBusy(`test:${model}`);
    setMessage("");
    try {
      const res = await fetch("/api/ollama", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          op: "chat",
          model,
          messages: [{ role: "user", content: "Reply with exactly: ANIS ONLINE" }],
        }),
      });
      const data = (await res.json()) as { text?: string; error?: string; output_tokens?: number };
      if (!res.ok || data.error) throw new Error(data.error ?? `HTTP ${res.status}`);
      setMessage(
        `Test generation with ${model} succeeded (${data.output_tokens ?? "?"} tokens): “${(data.text ?? "").slice(0, 60)}”`,
      );
    } catch (e) {
      setMessage(e instanceof Error ? e.message : "Test generation failed.");
    } finally {
      setBusy("");
    }
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto">
      {/* Ollama — local, no key */}
      <div className="hud-card p-4">
        <div className="mb-2 flex items-center gap-2">
          <MonitorDown className="h-4 w-4 text-primary" />
          <span className="hud-label">OLLAMA — LOCAL MODELS (NO API KEY)</span>
          <button
            type="button"
            onClick={() => void probeOllama()}
            className="ml-auto rounded p-1 text-muted-foreground transition-colors hover:text-foreground"
            aria-label="Re-probe Ollama"
          >
            {busy === "ollama" ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <RefreshCw className="h-4 w-4" />
            )}
          </button>
        </div>
        {ollama === null ? (
          <p className="text-xs text-muted-foreground">Probing http://127.0.0.1:11434 …</p>
        ) : ollama.reachable ? (
          <>
            <p className="mb-2 flex items-center gap-1.5 text-xs text-emerald-300">
              <CheckCircle2 className="h-3.5 w-3.5" />
              Server responding at {ollama.baseUrl} — {ollama.models?.length ?? 0} model(s)
              installed.
            </p>
            <div className="grid gap-1.5 sm:grid-cols-3">
              {(ollama.models ?? []).map((m) => (
                <div
                  key={m.name}
                  className="rounded-lg border border-border/60 bg-secondary/20 p-2"
                >
                  <div className="font-mono text-[11px] font-semibold text-foreground">
                    {m.name}
                  </div>
                  <div className="font-mono text-[9px] text-muted-foreground">
                    {m.size ? `${(m.size / 1024 ** 3).toFixed(1)} GB` : "size unknown"}
                  </div>
                  <button
                    type="button"
                    disabled={busy !== ""}
                    onClick={() => void testOllamaModel(m.name ?? "")}
                    className="mt-1 w-full rounded border border-border px-1.5 py-0.5 font-mono text-[9px] text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground disabled:opacity-40"
                  >
                    {busy === `test:${m.name}` ? "TESTING…" : "TEST MODEL (real generation)"}
                  </button>
                </div>
              ))}
            </div>
          </>
        ) : (
          <p className="text-xs text-amber-300">
            {ollama.error ?? "Ollama server not reachable."} Open the Ollama Windows app (or run{" "}
            <code>ollama serve</code>) and re-probe. ANIS never starts a second Ollama server.
          </p>
        )}
      </div>

      {/* Gemini — owner key */}
      <div className="hud-card p-4">
        <div className="mb-2 flex items-center gap-2">
          <KeyRound className="h-4 w-4 text-primary" />
          <span className="hud-label">GOOGLE GEMINI — OWNER KEY (SERVER-HELD)</span>
          <button
            type="button"
            onClick={() => void probeGemini()}
            className="ml-auto rounded p-1 text-muted-foreground transition-colors hover:text-foreground"
            aria-label="Re-probe Gemini"
          >
            {busy === "gemini" ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <RefreshCw className="h-4 w-4" />
            )}
          </button>
        </div>
        <p className="mb-2 text-xs text-muted-foreground">
          Create the key yourself in your own Google account at{" "}
          <a
            href="https://aistudio.google.com/api-keys"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-0.5 text-cyan-300 hover:text-cyan-200"
          >
            aistudio.google.com/api-keys <ExternalLink className="h-3 w-3" />
          </a>
          . ANIS never generates or guesses credentials. Free-tier terms may permit Google to use
          submitted content — do not assume unlimited usage.
        </p>
        {gemini?.configured ? (
          <p className="mb-2 flex items-center gap-1.5 text-xs text-emerald-300">
            <ShieldCheck className="h-3.5 w-3.5" /> Key verified — {gemini.models.length} models
            available.
          </p>
        ) : (
          <p className="mb-2 flex items-center gap-1.5 text-xs text-slate-400">
            <XCircle className="h-3.5 w-3.5" /> No working key stored on the server.
          </p>
        )}
        <div className="flex flex-wrap gap-2">
          <input
            type="password"
            value={newKey}
            onChange={(e) => setNewKey(e.target.value)}
            placeholder="Paste a new Gemini key…"
            className="min-w-48 flex-1 rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground outline-none focus:ring-2 focus:ring-primary"
          />
          <button
            type="button"
            onClick={() => void addAndActivateKey()}
            disabled={busy !== ""}
            className="rounded-lg border border-cyan-500/40 bg-cyan-500/10 px-3 py-2 font-mono text-[11px] text-cyan-300 transition-colors hover:bg-cyan-500/20 disabled:opacity-40"
          >
            {busy === "activate"
              ? "ACTIVATING…"
              : "ADD & ACTIVATE KEY (doctor verifies + installs)"}
          </button>
          <button
            type="button"
            onClick={() => void removeKey()}
            disabled={busy !== ""}
            className="rounded-lg border border-rose-500/40 px-3 py-2 font-mono text-[11px] text-rose-300 transition-colors hover:bg-rose-500/10 disabled:opacity-40"
          >
            {busy === "remove" ? "REMOVING…" : <Trash2 className="h-3.5 w-3.5" />}
          </button>
        </div>
        <div className="mt-2">
          <label
            className="block font-mono text-[10px] text-muted-foreground"
            htmlFor="anis-owner-token"
          >
            Owner token (required by the server for key management; kept in this tab session only)
          </label>
          <input
            id="anis-owner-token"
            type="password"
            value={ownerToken}
            onChange={(e) => {
              setOwnerToken(e.target.value);
              window.sessionStorage.setItem(OWNER_TOKEN_KEY, e.target.value);
            }}
            placeholder="ANIS_OWNER_TOKEN configured as a gemini-brain secret"
            className="mt-1 w-full rounded-lg border border-border bg-background px-3 py-1.5 text-xs text-foreground outline-none focus:ring-2 focus:ring-primary"
          />
        </div>
        {doctorStatus !== "NOT_TESTED" && (
          <div className="mt-2 rounded-lg border border-border/60 bg-secondary/20 p-2.5">
            <div className="font-mono text-[11px] font-bold text-foreground">
              API DOCTOR: {doctorStatus}
            </div>
            <div className="mt-0.5 text-[11px] text-muted-foreground">
              {doctorMsg || DOCTOR_STATUS_HELP[doctorStatus]}
            </div>
          </div>
        )}
        {message && <p className="mt-2 text-[11px] text-muted-foreground">{message}</p>}
      </div>

      {/* Other providers — catalog with honest availability notes */}
      <div className="hud-card p-4">
        <span className="hud-label">OTHER PROVIDERS — OFFICIAL KEY PAGES</span>
        <p className="mb-2 mt-1 text-[11px] text-muted-foreground">
          Keys for these providers are created in your own accounts. The API Doctor runs a real
          validation call and reports quota/billing/permission states honestly. Free tiers change —
          ANIS shows PRICE NOT VERIFIED when current pricing cannot be confirmed.
        </p>
        <div className="grid gap-1.5 sm:grid-cols-2">
          {PROVIDER_CATALOG.filter((p) => p.id !== "ollama" && p.id !== "gemini").map((p) => (
            <div key={p.id} className="rounded-lg border border-border/60 bg-secondary/20 p-2.5">
              <div className="flex items-center gap-1.5">
                <span className="font-mono text-[11px] font-semibold text-foreground">
                  {p.label}
                </span>
                <a
                  href={p.officialKeyUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="ml-auto inline-flex items-center gap-0.5 text-[10px] text-cyan-300 hover:text-cyan-200"
                >
                  Get key <ExternalLink className="h-2.5 w-2.5" />
                </a>
              </div>
              <p className="mt-1 text-[10px] text-muted-foreground">{p.availabilityNote}</p>
              <p className="mt-0.5 font-mono text-[9px] text-amber-300/80">
                PRICE STATUS: {p.priceClassification}
              </p>
            </div>
          ))}
        </div>
        <div className="mt-2 rounded-lg border border-border/60 bg-secondary/20 p-2.5 text-[10px] text-muted-foreground">
          The doctor pipeline for these providers is implemented in{" "}
          <code>src/lib/anis/api-doctor.ts</code> and runs against a trusted backend once their key
          routes are deployed to the gemini-brain function family. Status vocabulary: NOT CONFIGURED
          → FORMAT CHECK PASSED → AUTHENTICATION VERIFIED → MODEL ACCESS VERIFIED → TEST GENERATION
          PASSED.
        </div>
      </div>
    </div>
  );
}
