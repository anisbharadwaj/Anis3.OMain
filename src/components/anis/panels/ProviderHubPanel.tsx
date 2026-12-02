// ANIS 3.0 — Provider Hub: API Manager + API Doctor UI.
// Every keyed provider is verified with a REAL call through the same-origin
// /api/doctor route (server-side probes from api-doctor.ts). A provider shows
// ONLINE only after the provider itself accepted the key; Ollama shows ONLINE
// only when its local server actually answers. Keys are never stored client-side.
// The owner token lives in sessionStorage only for the current tab session.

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
  catalogEntry,
  DOCTOR_STATUS_HELP,
  PROVIDER_CATALOG,
  type DoctorStatus,
} from "@/lib/anis/api-doctor";
import {
  doctorIsOnline,
  loadDoctorRecords,
  saveDoctorRecord,
  type DoctorRecord,
} from "@/lib/anis/doctor-store";

interface OllamaStatus {
  reachable: boolean;
  baseUrl?: string;
  models?: Array<{ name?: string; size?: number }>;
  error?: string;
}

interface LocalKeyStatus {
  providers: Array<{ provider: string; configured: boolean }>;
}

const LOCAL_FILE_PROVIDERS = ["gemini", "openrouter", "groq", "mistral"] as const;

interface GeminiStatus {
  configured: boolean;
  models: string[];
}

const OWNER_TOKEN_KEY = "anis3_owner_token_session";
const KEYED_PROVIDERS = PROVIDER_CATALOG.filter((p) => p.requiresKey);
const SERVER_HELD_PROVIDERS = new Set(["gemini", "openrouter", "groq", "mistral"]);

export function ProviderHubPanel() {
  const [ollama, setOllama] = useState<OllamaStatus | null>(null);
  const [gemini, setGemini] = useState<GeminiStatus | null>(null);
  const [busy, setBusy] = useState<string>("");
  const [message, setMessage] = useState<string>("");
  const [geminiKey, setGeminiKey] = useState("");
  const [ownerToken, setOwnerToken] = useState("");
  const [newKeyProvider, setNewKeyProvider] = useState<string>("");
  const [newKeyValue, setNewKeyValue] = useState("");
  const [records, setRecords] = useState<Record<string, DoctorRecord>>({});
  const [localKeys, setLocalKeys] = useState<Record<string, boolean>>({});
  const [localKeyInputs, setLocalKeyInputs] = useState<Record<string, string>>({});
  const [localKeyMessage, setLocalKeyMessage] = useState<string>("");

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
      const { SUPABASE_CONFIGURED } = await import("@/lib/supabase");
      if (!SUPABASE_CONFIGURED) {
        setGemini({ configured: false, models: [] });
        return;
      }
      const { brain } = await import("@/lib/supabase");
      const s = await brain.status();
      setGemini(s);
    } catch {
      setGemini({ configured: false, models: [] });
    } finally {
      setBusy("");
    }
  }, []);

  const probeLocalKeys = useCallback(async () => {
    try {
      const res = await fetch("/api/keys");
      if (!res.ok) return;
      const data = (await res.json()) as LocalKeyStatus;
      setLocalKeys(Object.fromEntries(data.providers.map((p) => [p.provider, p.configured])));
    } catch {
      // local key file only exists on the owner's PC — ignore elsewhere
    }
  }, []);

  const saveLocalKey = async (provider: string) => {
    const key = (localKeyInputs[provider] ?? "").trim();
    setLocalKeyMessage("");
    if (!key) {
      setLocalKeyMessage("Paste a key first.");
      return;
    }
    try {
      const res = await fetch("/api/keys", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ op: "save", provider, key }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        error?: string;
        providers?: Array<{ provider: string; configured: boolean }>;
      };
      if (!res.ok || data.error) {
        setLocalKeyMessage(data.error ?? `Save failed (HTTP ${res.status}).`);
        return;
      }
      setLocalKeys(
        Object.fromEntries((data.providers ?? []).map((p) => [p.provider, p.configured])),
      );
      setLocalKeyInputs((r) => ({ ...r, [provider]: "" }));
      setLocalKeyMessage(
        `${provider}: key saved to the local key file (config/api_keys.json). Chat uses it immediately — no owner token, no cloud.`,
      );
    } catch (e) {
      setLocalKeyMessage(e instanceof Error ? e.message : "Save failed.");
    }
  };

  const removeLocalKey = async (provider: string) => {
    setLocalKeyMessage("");
    try {
      const res = await fetch("/api/keys", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ op: "remove", provider }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok || data.error) {
        setLocalKeyMessage(data.error ?? `Remove failed (HTTP ${res.status}).`);
        return;
      }
      setLocalKeys((r) => ({ ...r, [provider]: false }));
      setLocalKeyMessage(`${provider}: key removed from the local key file.`);
    } catch (e) {
      setLocalKeyMessage(e instanceof Error ? e.message : "Remove failed.");
    }
  };

  useEffect(() => {
    void probeOllama();
    void probeGemini();
    void probeLocalKeys();
    setRecords(loadDoctorRecords());
    setOwnerToken(window.sessionStorage.getItem(OWNER_TOKEN_KEY) ?? "");
  }, [probeGemini, probeLocalKeys, probeOllama]);

  const verifyProviderKey = async (providerId: string) => {
    const entry = catalogEntry(providerId);
    const isGemini = providerId === "gemini";
    const key = (isGemini ? geminiKey : newKeyValue).trim();
    setMessage("");
    if (!entry) return;

    if (!key) {
      setMessage(
        `Paste your ${entry.label} key first. Create it yourself at the provider's official key page — ANIS never generates keys.`,
      );
      return;
    }

    // Step 1 — local format check (never proof of validity, never logged).
    const fmt = checkKeyFormat(providerId, key);
    if (!fmt.ok) {
      setRecords((r) => ({
        ...r,
        [providerId]: {
          providerId,
          status: "INVALID_KEY",
          models: [],
          checkedAt: new Date().toISOString(),
          message: fmt.reason ?? "Format check failed.",
        },
      }));
      setMessage("Nothing was verified — fix the key and try again.");
      return;
    }

    setBusy(`verify:${providerId}`);
    try {
      // Step 2 — real validation call from the trusted server.
      const res = await fetch("/api/doctor", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ providerId, key }),
      });
      const data = (await res.json()) as {
        status: DoctorStatus;
        message: string;
        models?: string[];
      };
      const rec: DoctorRecord = {
        providerId,
        status: data.status,
        models: data.models ?? [],
        checkedAt: new Date().toISOString(),
        message: data.message,
      };
      setRecords((r) => ({ ...r, [providerId]: rec }));
      saveDoctorRecord(rec);

      if (doctorIsOnline(rec.status)) setMessage(`${entry.label}: doctor verified — ONLINE.`);

      // Verified keys for vault-capable providers are installed server-side so
      // chat can actually use them — not just Gemini.
      if (SERVER_HELD_PROVIDERS.has(providerId) && doctorIsOnline(rec.status)) {
        const { brain, SUPABASE_CONFIGURED } = await import("@/lib/supabase");
        if (!SUPABASE_CONFIGURED) {
          setMessage(
            "Key verified with the provider, but the cloud vault is not configured in this environment, so it cannot be installed for chat yet.",
          );
          return;
        }
        if (!ownerToken.trim()) {
          setMessage(
            `${entry.label} key verified, but NOT installed: the owner-token box is empty. Paste the exact ANIS_OWNER_TOKEN secret value into the owner-token box (Gemini card), then add the key again.`,
          );
          return;
        }
        try {
          const s = await brain.setKey(key, ownerToken, providerId);
          if (!s.ok) {
            setMessage(
              `${entry.label} key verified but NOT installed — the vault refused: ${s.error ?? "unknown error"}. If it mentions owner authorization, the owner token does not match the ANIS_OWNER_TOKEN secret.`,
            );
            return;
          }
          setMessage(
            `${entry.label} key verified AND installed server-side. Chat will now use ${entry.label} when it is next in the priority chain.`,
          );
          if (isGemini) {
            setGeminiKey("");
            await probeGemini();
          } else {
            setNewKeyValue("");
            setNewKeyProvider("");
          }
        } catch (e) {
          setMessage(
            `${entry.label} install failed: ${e instanceof Error ? e.message : "vault unreachable"}. Check the owner token and your connection, then retry.`,
          );
        }
      } else if (SERVER_HELD_PROVIDERS.has(providerId)) {
        setMessage("Nothing was stored — the doctor rejected the key.");
      } else if (doctorIsOnline(rec.status)) {
        setMessage(
          `${entry.label}: doctor verified — ONLINE. This provider is verify-only for now; its key is not wired into the chat router yet.`,
        );
        setNewKeyValue("");
        setNewKeyProvider("");
      }
    } catch (e) {
      setMessage(e instanceof Error ? e.message : "Verification request failed.");
    } finally {
      setBusy("");
    }
  };

  const removeKey = async () => {
    setBusy("remove");
    try {
      const { brain, SUPABASE_CONFIGURED } = await import("@/lib/supabase");
      if (SUPABASE_CONFIGURED) {
        await brain.removeKey(ownerToken || undefined);
        setMessage("Key removed from the server.");
      } else {
        setMessage("Cloud vault not configured — nothing to remove.");
      }
      setDoctorRecordCleared("gemini");
      await probeGemini();
    } catch (e) {
      setMessage(e instanceof Error ? e.message : "Remove failed.");
    } finally {
      setBusy("");
    }
  };

  const setDoctorRecordCleared = (providerId: string) => {
    setRecords((r) => {
      const next = { ...r };
      delete next[providerId];
      return next;
    });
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

  const renderBadge = (providerId: string) => {
    const rec = records[providerId];
    if (!rec)
      return (
        <span className="ml-auto inline-flex items-center gap-1 rounded-full border border-border px-2 py-0.5 font-mono text-[9px] text-muted-foreground">
          NOT TESTED
        </span>
      );
    const online = doctorIsOnline(rec.status);
    return (
      <span
        className={`ml-auto inline-flex items-center gap-1 rounded-full border px-2 py-0.5 font-mono text-[9px] ${
          online
            ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-300"
            : "border-rose-500/40 bg-rose-500/10 text-rose-300"
        }`}
      >
        {online ? <CheckCircle2 className="h-3 w-3" /> : <XCircle className="h-3 w-3" />}
        {online ? "ONLINE" : "OFFLINE"} · {rec.status}
      </span>
    );
  };

  const renderDoctorDetail = (providerId: string) => {
    const rec = records[providerId];
    if (!rec) return null;
    const when = new Date(rec.checkedAt).toLocaleString();
    return (
      <div className="mt-2 rounded-lg border border-border/60 bg-secondary/20 p-2.5">
        <div className="font-mono text-[11px] font-bold text-foreground">
          API DOCTOR: {rec.status}
        </div>
        <div className="mt-0.5 text-[11px] text-muted-foreground">
          {rec.message || DOCTOR_STATUS_HELP[rec.status]}
        </div>
        {rec.models.length > 0 && (
          <div className="mt-1 font-mono text-[10px] text-cyan-300">
            {rec.models.length} models accessible — e.g. {rec.models.slice(0, 4).join(", ")}
            {rec.models.length > 4 ? ", …" : ""}
          </div>
        )}
        <div className="mt-0.5 font-mono text-[9px] text-muted-foreground">Checked {when}</div>
      </div>
    );
  };

  return (
    <div className="flex flex-col gap-3">
      {/* Local key file — Mark-LVII-style paste-and-go, no owner token needed */}
      <div className="hud-card border border-cyan-500/30 p-4">
        <div className="mb-2 flex items-center gap-2">
          <KeyRound className="h-4 w-4 text-cyan-300" />
          <span className="hud-label">QUICK KEYS — LOCAL FILE (NO OWNER TOKEN NEEDED)</span>
        </div>
        <p className="mb-3 text-[11px] text-muted-foreground">
          Paste a key here and ANIS stores it in <code>config/api_keys.json</code> on this PC
          (gitignored, never uploaded). Chat uses it immediately. For extra safety you can instead
          use the per-provider cards below, which install keys into the encrypted cloud vault with
          your owner token.
        </p>
        <div className="flex flex-col gap-2">
          {LOCAL_FILE_PROVIDERS.map((p) => (
            <div key={p} className="flex flex-wrap items-center gap-2">
              <span className="w-20 font-mono text-[11px] font-semibold text-foreground">{p}</span>
              {localKeys[p] ? (
                <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/40 bg-emerald-500/10 px-2 py-0.5 font-mono text-[9px] text-emerald-300">
                  <CheckCircle2 className="h-3 w-3" /> SAVED
                </span>
              ) : null}
              <input
                type="password"
                value={localKeyInputs[p] ?? ""}
                onChange={(e) => setLocalKeyInputs((r) => ({ ...r, [p]: e.target.value }))}
                placeholder={`Paste ${p} key…`}
                className="min-w-40 flex-1 rounded border border-border bg-background px-2 py-1.5 text-xs text-foreground outline-none focus:ring-2 focus:ring-primary"
              />
              <button
                type="button"
                disabled={busy !== ""}
                onClick={() => void saveLocalKey(p)}
                className="rounded border border-cyan-500/40 bg-cyan-500/10 px-2.5 py-1.5 font-mono text-[10px] text-cyan-300 transition-colors hover:bg-cyan-500/20 disabled:opacity-40"
              >
                SAVE
              </button>
              {localKeys[p] ? (
                <button
                  type="button"
                  disabled={busy !== ""}
                  onClick={() => void removeLocalKey(p)}
                  className="rounded border border-rose-500/40 px-2 py-1.5 font-mono text-[10px] text-rose-300 transition-colors hover:bg-rose-500/10 disabled:opacity-40"
                >
                  <Trash2 className="h-3 w-3" />
                </button>
              ) : null}
            </div>
          ))}
        </div>
        {localKeyMessage && <p className="mt-2 text-[11px] text-cyan-200">{localKeyMessage}</p>}
      </div>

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
              ONLINE — server responding at {ollama.baseUrl} — {ollama.models?.length ?? 0} model(s)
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

      {/* Gemini — owner key, server-held after verification */}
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
        <div className="mb-2 flex items-center gap-2">
          {gemini?.configured ? (
            <p className="flex items-center gap-1.5 text-xs text-emerald-300">
              <ShieldCheck className="h-3.5 w-3.5" /> Key verified — {gemini.models.length} models
              available. ANIS is using Gemini.
            </p>
          ) : (
            <p className="flex items-center gap-1.5 text-xs text-slate-400">
              <XCircle className="h-3.5 w-3.5" /> No working key stored on the server.
            </p>
          )}
          {renderBadge("gemini")}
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
        <div className="flex flex-wrap gap-2">
          <input
            type="password"
            value={geminiKey}
            onChange={(e) => setGeminiKey(e.target.value)}
            placeholder="Paste a new Gemini key…"
            className="min-w-48 flex-1 rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground outline-none focus:ring-2 focus:ring-primary"
          />
          <button
            type="button"
            onClick={() => void verifyProviderKey("gemini")}
            disabled={busy !== ""}
            className="rounded-lg border border-cyan-500/40 bg-cyan-500/10 px-3 py-2 font-mono text-[11px] text-cyan-300 transition-colors hover:bg-cyan-500/20 disabled:opacity-40"
          >
            {busy === "verify:gemini"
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
        {renderDoctorDetail("gemini")}
        <div className="mt-2">
          <label
            className="block font-mono text-[10px] text-muted-foreground"
            htmlFor="anis-owner-token"
          >
            Owner token (required by the server to install ANY key for chat — Gemini, OpenRouter,
            Groq, Mistral; kept in this tab session only)
          </label>
          {!ownerToken.trim() && (
            <p className="mt-1 rounded border border-amber-500/40 bg-amber-500/10 px-2 py-1 font-mono text-[10px] text-amber-300">
              ⚠ OWNER TOKEN IS EMPTY — the server will refuse to store any key until you paste the
              exact ANIS_OWNER_TOKEN secret value here.
            </p>
          )}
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
        {message && <p className="mt-2 text-[11px] text-muted-foreground">{message}</p>}
      </div>

      {/* All other keyed providers — real doctor verification */}
      <div className="hud-card p-4">
        <span className="hud-label">OTHER PROVIDERS — VERIFY YOUR KEYS (API DOCTOR)</span>
        <p className="mb-3 mt-1 text-[11px] text-muted-foreground">
          Each provider is verified with a real validation call from the trusted server. A provider
          shows ONLINE only when the provider itself accepts the key. OpenRouter, Groq and Mistral
          keys are ALSO installed into the server vault (owner token required) and enabled in chat
          automatically. Free tiers change — ANIS shows PRICE NOT VERIFIED when current pricing
          cannot be confirmed.
        </p>
        <div className="flex flex-col gap-2">
          {KEYED_PROVIDERS.filter((p) => p.id !== "gemini").map((p) => (
            <div key={p.id} className="rounded-lg border border-border/60 bg-secondary/20 p-3">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-mono text-[11px] font-semibold text-foreground">
                  {p.label}
                </span>
                <a
                  href={p.officialKeyUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-0.5 text-[10px] text-cyan-300 hover:text-cyan-200"
                >
                  Get key at official page <ExternalLink className="h-2.5 w-2.5" />
                </a>
                {renderBadge(p.id)}
              </div>
              <p className="mt-1 text-[10px] text-muted-foreground">{p.availabilityNote}</p>
              <p className="mt-0.5 font-mono text-[9px] text-amber-300/80">
                PRICE STATUS: {p.priceClassification}
              </p>
              <div className="mt-2 flex flex-wrap gap-2">
                <input
                  type="password"
                  value={newKeyProvider === p.id ? newKeyValue : ""}
                  onChange={(e) => {
                    setNewKeyProvider(p.id);
                    setNewKeyValue(e.target.value);
                  }}
                  onFocus={() => setNewKeyProvider(p.id)}
                  placeholder={`Paste your ${p.label} key…`}
                  className="min-w-40 flex-1 rounded border border-border bg-background px-2 py-1.5 text-xs text-foreground outline-none focus:ring-2 focus:ring-primary"
                />
                <button
                  type="button"
                  disabled={busy !== ""}
                  onClick={() => void verifyProviderKey(p.id)}
                  className="rounded border border-cyan-500/40 bg-cyan-500/10 px-2.5 py-1.5 font-mono text-[10px] text-cyan-300 transition-colors hover:bg-cyan-500/20 disabled:opacity-40"
                >
                  {busy === `verify:${p.id}` ? "VERIFYING…" : "VERIFY KEY"}
                </button>
              </div>
              {renderDoctorDetail(p.id)}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
