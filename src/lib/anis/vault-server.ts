// ANIS 3.0 — Server-side key vault over the Supabase `server_secrets` table.
// Runs ONLY inside trusted server routes (service-role key from process.env).
// The browser reaches it through the same-origin /api/vault route and can
// never read key values — only whether a provider is configured.
//
// Store rules:
//   1. A key is stored ONLY after the provider itself accepted it in a real
//      validation call (the same probes the API Doctor uses).
//   2. Key values never appear in responses, logs, or errors.

import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { PROVIDER_PROBES } from "@/lib/anis/api-doctor";

export const VAULT_KEY_PROVIDERS = ["gemini", "openrouter", "groq", "mistral"] as const;

export type VaultKeyProvider = (typeof VAULT_KEY_PROVIDERS)[number];

export function isVaultKeyProvider(p: string): p is VaultKeyProvider {
  return (VAULT_KEY_PROVIDERS as readonly string[]).includes(p);
}

const KEY_NAMES: Record<VaultKeyProvider, string> = {
  gemini: "gemini_api_key",
  openrouter: "openrouter_api_key",
  groq: "groq_api_key",
  mistral: "mistral_api_key",
};

let cachedAdmin: SupabaseClient | null | undefined;

function admin(): SupabaseClient | null {
  if (cachedAdmin !== undefined) return cachedAdmin;
  const url =
    process.env["SUPABASE_URL"] ??
    process.env["VITE_SUPABASE_URL"] ??
    (import.meta.env["VITE_SUPABASE_URL"] as string | undefined) ??
    "";
  const key =
    process.env["SUPABASE_SERVICE_ROLE_KEY"] ?? process.env["SUPABASE_SERVICE_KEY"] ?? "";
  cachedAdmin =
    url && key && !url.includes("placeholder") && !key.includes("placeholder")
      ? createClient(url, key, { auth: { persistSession: false } })
      : null;
  return cachedAdmin;
}

export function vaultConfigured(): boolean {
  return admin() !== null;
}

export async function getVaultKey(p: VaultKeyProvider): Promise<string | null> {
  const a = admin();
  if (!a) return null;
  const { data, error } = await a
    .from("server_secrets")
    .select("value")
    .eq("name", KEY_NAMES[p])
    .maybeSingle();
  if (error || !data) return null;
  const value = typeof (data as { value?: unknown }).value === "string"
    ? ((data as { value: string }).value).trim()
    : "";
  return value || null;
}

/**
 * Pure decision used by setVaultKey: a key may be stored only when the
 * provider's own validation call succeeded (2xx) and, for providers whose
 * probe lists models, at least one model came back.
 */
export function storeableKeyResult(
  provider: VaultKeyProvider,
  httpStatus: number,
  modelCount: number,
): boolean {
  if (httpStatus < 200 || httpStatus >= 300) return false;
  return provider !== "gemini" || modelCount > 0;
}

export interface VaultSetResult {
  ok: boolean;
  error?: string;
  models?: string[];
}

export async function setVaultKey(p: VaultKeyProvider, rawKey: string): Promise<VaultSetResult> {
  const a = admin();
  if (!a)
    return {
      ok: false,
      error: "The server vault is not configured in this environment (missing service credentials).",
    };
  const probe = PROVIDER_PROBES[p];
  if (!probe) return { ok: false, error: "Unknown provider." };

  const key = rawKey.trim();
  let httpStatus = 0;
  let models: string[] = [];
  try {
    const res = await fetch(probe.url, {
      headers: probe.headers(key),
      signal: AbortSignal.timeout(15_000),
    });
    httpStatus = res.status;
    if (res.ok) {
      const data = (await res.json().catch(() => ({}))) as unknown;
      models = probe.parseModels(data);
    }
  } catch {
    return { ok: false, error: "Could not reach the provider to verify the key. Nothing stored." };
  }
  if (!storeableKeyResult(p, httpStatus, models.length)) {
    return {
      ok: false,
      error: `The provider did not accept this key (HTTP ${httpStatus}). Nothing was stored.`,
    };
  }

  const { error: dbError } = await a.from("server_secrets").upsert({
    name: KEY_NAMES[p],
    value: key,
    updated_at: new Date().toISOString(),
  });
  if (dbError)
    return { ok: false, error: `Verified, but the vault refused to store it: ${dbError.message}` };
  return { ok: true, models };
}

export async function removeVaultKey(p: VaultKeyProvider): Promise<{ ok: boolean; error?: string }> {
  const a = admin();
  if (!a)
    return { ok: false, error: "The server vault is not configured in this environment." };
  const { error } = await a.from("server_secrets").delete().eq("name", KEY_NAMES[p]);
  if (error) return { ok: false, error: error.message };
  modelCache.clear();
  return { ok: true };
}

export interface VaultProviderStatus {
  provider: VaultKeyProvider;
  configured: boolean;
  models: string[];
}

// Model listing costs a real API call — cache briefly, like the doctor does.
const modelCache = new Map<string, { at: number; models: string[] }>();
const MODEL_CACHE_MS = 60_000;

export async function vaultStatus(): Promise<{
  configured: boolean;
  providers: VaultProviderStatus[];
}> {
  const a = admin();
  if (!a) {
    return {
      configured: false,
      providers: VAULT_KEY_PROVIDERS.map((p) => ({ provider: p, configured: false, models: [] })),
    };
  }
  const { data, error } = await a.from("server_secrets").select("name, value");
  if (error) {
    return {
      configured: false,
      providers: VAULT_KEY_PROVIDERS.map((p) => ({ provider: p, configured: false, models: [] })),
    };
  }
  const rows = (data ?? []) as Array<{ name?: string }>;
  const names = new Set(rows.map((r) => r.name ?? ""));

  const providers: VaultProviderStatus[] = [];
  for (const p of VAULT_KEY_PROVIDERS) {
    const configured = names.has(KEY_NAMES[p]);
    let models: string[] = [];
    if (configured && p === "gemini") {
      const cached = modelCache.get(p);
      if (cached && Date.now() - cached.at < MODEL_CACHE_MS) {
        models = cached.models;
      } else {
        const key = await getVaultKey(p);
        if (key) {
          const probe = PROVIDER_PROBES[p];
          try {
            const res = await fetch(probe.url, {
              headers: probe.headers(key),
              signal: AbortSignal.timeout(10_000),
            });
            if (res.ok) {
              const data = (await res.json().catch(() => ({}))) as unknown;
              models = probe.parseModels(data);
              modelCache.set(p, { at: Date.now(), models });
            }
          } catch {
            models = [];
          }
        }
      }
    }
    providers.push({ provider: p, configured, models });
  }
  return {
    configured: providers.some((p) => p.configured),
    providers,
  };
}
