import { mkdtempSync, readFileSync, writeFileSync, existsSync, readdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { afterEach, beforeEach, describe, expect, it } from "vitest";

import {
  getKeyFrom,
  keyFileStatus,
  loadKeyFile,
  removeKey,
  saveKey,
  setKeyFilePath,
} from "@/lib/anis/keyfile";

let dir: string;

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), "anis-keys-"));
  setKeyFilePath(join(dir, "api_keys.json"));
});

afterEach(() => {
  setKeyFilePath(null);
});

describe("local key file (Mark-LVII-style config)", () => {
  it("saves a key atomically and reads it back without exposing values in status", async () => {
    await saveKey("gemini", "  test-gemini-key-1234567890  ");
    expect(getKeyFrom("gemini")).toBe("test-gemini-key-1234567890");
    const status = keyFileStatus().find((s) => s.provider === "gemini");
    expect(status?.configured).toBe(true);
    expect(JSON.stringify(status)).not.toContain("test-gemini-key");
    expect(existsSync(join(dir, "api_keys.json.tmp"))).toBe(false);
  });

  it("preserves other providers' keys when saving one key", async () => {
    await saveKey("gemini", "gemini-key-1234567890abcdef");
    await saveKey("groq", "gsk_groqkey1234567890abcd");
    const data = JSON.parse(readFileSync(join(dir, "api_keys.json"), "utf-8"));
    expect(data.gemini_api_key).toBe("gemini-key-1234567890abcdef");
    expect(data.groq_api_key).toBe("gsk_groqkey1234567890abcd");
  });

  it("removes a key while keeping the rest", async () => {
    await saveKey("openrouter", "sk-or-openrouterkey12345678");
    await saveKey("mistral", "mistral-key-1234567890");
    await removeKey("openrouter");
    expect(getKeyFrom("openrouter")).toBeNull();
    expect(getKeyFrom("mistral")).toBe("mistral-key-1234567890");
  });

  it("quarantines an unparsable file as .broken-<time> instead of destroying it", async () => {
    const file = join(dir, "api_keys.json");
    writeFileSync(file, '{"gemini_api_key": "truncated', "utf-8");
    await saveKey("gemini", "fresh-key-1234567890");
    expect(getKeyFrom("gemini")).toBe("fresh-key-1234567890");
    const broken = readdirSync(dir).filter((f) => f.startsWith("api_keys.json.broken-"));
    expect(broken).toHaveLength(1);
    expect(readFileSync(join(dir, broken[0]!), "utf-8")).toContain("truncated");
  });

  it("ignores non-string values and returns an empty object without a file", () => {
    writeFileSync(join(dir, "api_keys.json"), '{"gemini_api_key": 42, "x": "y"}', "utf-8");
    expect(loadKeyFile()).toEqual({ x: "y" });
    setKeyFilePath(join(dir, "missing.json"));
    expect(loadKeyFile()).toEqual({});
    expect(keyFileStatus().every((s) => !s.configured)).toBe(true);
  });

  it("rejects unknown providers and empty keys", async () => {
    await expect(saveKey("cohere" as never, "some-key-1234567890")).rejects.toThrow(
      /Unknown provider/,
    );
    await expect(saveKey("gemini", "   ")).rejects.toThrow(/empty/);
  });
});
