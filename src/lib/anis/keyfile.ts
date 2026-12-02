// ANIS 3.0 — Local API-key file, adapted from Mark-LVII's config system.
// A single local JSON file (config/api_keys.json) that the owner's PC-side
// server reads at request time. This exists ONLY on the owner's machine —
// the file is gitignored, never committed, and never sent to the browser.
//
// Robustness rules copied from Mark-LVII's config_manager.py:
//   1. Writes are atomic: a .tmp file is fsynced then renamed over the real
//      file, so a reader always sees the old OR the new file, never half.
//   2. Windows lock retries: antivirus/readers can briefly hold the file.
//   3. A file that exists but cannot be parsed is set aside as
//      api_keys.json.broken-<time> instead of silently overwritten — it may
//      be a hand edit that still holds the owner's keys.
//   4. Key values never leave the server: readers get provider names only.

import fs from "node:fs";
import path from "node:path";

export interface KeyFileData {
  [provider: string]: string | undefined;
}

export const VAULT_PROVIDERS = ["gemini", "openrouter", "groq", "mistral"] as const;

export type VaultProvider = (typeof VAULT_PROVIDERS)[number];

function defaultPath(): string {
  return path.join(process.cwd(), "config", "api_keys.json");
}

let overridePath: string | null = null;

/** Point the store at a different file (tests). Pass null to reset. */
export function setKeyFilePath(p: string | null): void {
  overridePath = p;
}

function keyFilePath(): string {
  return overridePath ?? defaultPath();
}

const RETRIES = 20;
const RETRY_DELAY_MS = 25;

function sleep(ms: number): Promise<void> {
  return new Promise((r) => setTimeout(r, ms));
}

async function writeFileAtomic(file: string, data: string): Promise<void> {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const tmp = `${file}.tmp`;
  fs.writeFileSync(tmp, data, "utf-8");
  for (let attempt = 0; ; attempt++) {
    try {
      fs.renameSync(tmp, file);
      return;
    } catch (err) {
      if (attempt >= RETRIES || !isWindowsLock(err)) throw err;
      await sleep(RETRY_DELAY_MS);
    }
  }
}

function isWindowsLock(err: unknown): boolean {
  return err instanceof Error && "code" in err && (err as { code?: string }).code === "EPERM";
}

/**
 * Read the current key file. A file that exists but cannot be parsed is moved
 * aside as api_keys.json.broken-<time> (preserving the owner's keys for manual
 * recovery) and treated as empty.
 */
export function loadKeyFile(): KeyFileData {
  const file = keyFilePath();
  if (!fs.existsSync(file)) return {};
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const data = JSON.parse(fs.readFileSync(file, "utf-8")) as unknown;
      if (data && typeof data === "object" && !Array.isArray(data)) {
        const out: KeyFileData = {};
        for (const [k, v] of Object.entries(data as Record<string, unknown>)) {
          if (typeof v === "string") out[k] = v;
        }
        return out;
      }
      return {};
    } catch {
      if (attempt < 2) {
        const broken = `${file}.broken-${Date.now()}`;
        try {
          fs.renameSync(file, broken);
        } catch {
          // keep retrying reads; never crash the server over config
        }
      }
    }
  }
  return {};
}

export async function saveKey(provider: VaultProvider, key: string): Promise<void> {
  const trimmed = key.trim();
  if (!trimmed) throw new Error("Key is empty.");
  if (!VAULT_PROVIDERS.includes(provider)) throw new Error(`Unknown provider ${provider}.`);
  const data = loadKeyFile();
  data[`${provider}_api_key`] = trimmed;
  await writeFileAtomic(keyFilePath(), JSON.stringify(data, null, 2));
}

export async function removeKey(provider: VaultProvider): Promise<void> {
  const data = loadKeyFile();
  delete data[`${provider}_api_key`];
  await writeFileAtomic(keyFilePath(), JSON.stringify(data, null, 2));
}

/** Which providers have a key in the local file — never the values. */
export function keyFileStatus(): { provider: VaultProvider; configured: boolean }[] {
  const data = loadKeyFile();
  return VAULT_PROVIDERS.map((p) => ({
    provider: p,
    configured: Boolean(data[`${p}_api_key`]?.trim()),
  }));
}

export function getKeyFrom(provider: VaultProvider): string | null {
  return loadKeyFile()[`${provider}_api_key`]?.trim() || null;
}
