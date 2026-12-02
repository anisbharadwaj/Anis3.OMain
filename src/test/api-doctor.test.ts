import { describe, expect, it } from "vitest";

import {
  PROVIDER_CATALOG,
  PROVIDER_PROBES,
  catalogEntry,
  checkKeyFormat,
  statusFromProbe,
} from "@/lib/anis/api-doctor";
import { doctorIsOnline, type DoctorRecord } from "@/lib/anis/doctor-store";

describe("API key format checks", () => {
  it("rejects empty and misshaped keys without treating shape as validity", () => {
    expect(checkKeyFormat("gemini", "").ok).toBe(false);
    expect(checkKeyFormat("openrouter", "not-a-real-key").ok).toBe(false);
    expect(checkKeyFormat("groq", "gsk_short").ok).toBe(false);
    expect(checkKeyFormat("gemini", "AIzaSyD-1234567890abcdefghijklmnopqrstuv").ok).toBe(true);
    expect(checkKeyFormat("gemini", "AQ.Ab8RN6ExampleDotted.NewerKeyFormat0987654321").ok).toBe(
      true,
    );
    expect(checkKeyFormat("gemini", "key with spaces").ok).toBe(false);
    expect(checkKeyFormat("openrouter", "sk-or-v1-abcdef0123456789abcdef").ok).toBe(true);
    expect(checkKeyFormat("huggingface", "hf_abcdefghijklmnopqrstuvwxyz").ok).toBe(true);
  });

  it("never accepts Ollama as a keyed provider in the catalog", () => {
    const ollama = catalogEntry("ollama");
    expect(ollama?.requiresKey).toBe(false);
    expect(ollama?.officialKeyUrl).toBe("");
  });
});

describe("per-provider probes", () => {
  it("covers every keyed provider in the catalog except local Ollama", () => {
    for (const p of PROVIDER_CATALOG) {
      if (!p.requiresKey) continue;
      expect(PROVIDER_PROBES[p.id], `missing probe for ${p.id}`).toBeDefined();
      expect(PROVIDER_PROBES[p.id].url.startsWith("https://")).toBe(true);
    }
  });

  it("puts the key in a header, never in the URL", () => {
    for (const [id, probe] of Object.entries(PROVIDER_PROBES)) {
      expect(probe.url.includes("AIza"), id).toBe(false);
      const headers = probe.headers("TEST_KEY_VALUE");
      const serialized = JSON.stringify(headers);
      expect(serialized.includes("TEST_KEY_VALUE"), id).toBe(true);
      expect(probe.url.includes("TEST_KEY_VALUE"), id).toBe(false);
    }
  });

  it("parses model lists from real provider response shapes", () => {
    expect(PROVIDER_PROBES.gemini.parseModels({ models: [{ name: "models/gemini-2.0-flash" }] })).toEqual([
      "gemini-2.0-flash",
    ]);
    expect(PROVIDER_PROBES.groq.parseModels({ data: [{ id: "llama-3.3-70b" }] })).toEqual([
      "llama-3.3-70b",
    ]);
    expect(PROVIDER_PROBES.openrouter.parseModels({})).toEqual([]);
  });
});

describe("status mapping", () => {
  it("maps 200 to verified and failure codes to honest offline states", () => {
    expect(statusFromProbe(200, "").status).toBe("AUTHENTICATION_VERIFIED");
    expect(statusFromProbe(401, "").status).toBe("INVALID_KEY");
    expect(statusFromProbe(403, "permission denied").status).toBe("PERMISSION_DENIED");
    expect(statusFromProbe(402, "").status).toBe("BILLING_REQUIRED");
    expect(statusFromProbe(429, "rate limit exceeded").status).toBe("RATE_LIMITED");
    expect(statusFromProbe(429, "quota exhausted").status).toBe("QUOTA_EXHAUSTED");
    expect(statusFromProbe(503, "overloaded").status).toBe("PROVIDER_UNAVAILABLE");
  });
});

describe("doctor store online gate", () => {
  const rec = (status: DoctorRecord["status"]): DoctorRecord => ({
    providerId: "test",
    status,
    models: [],
    checkedAt: new Date().toISOString(),
    message: "",
  });

  it("treats only real verification outcomes as online", () => {
    expect(doctorIsOnline(rec("AUTHENTICATION_VERIFIED").status)).toBe(true);
    expect(doctorIsOnline(rec("MODEL_ACCESS_VERIFIED").status)).toBe(true);
    expect(doctorIsOnline(rec("TEST_GENERATION_PASSED").status)).toBe(true);
    expect(doctorIsOnline(rec("INVALID_KEY").status)).toBe(false);
    expect(doctorIsOnline(rec("RATE_LIMITED").status)).toBe(false);
    expect(doctorIsOnline(rec("NOT_TESTED").status)).toBe(false);
    expect(doctorIsOnline(rec("FORMAT_CHECK_PASSED").status)).toBe(false);
  });
});
