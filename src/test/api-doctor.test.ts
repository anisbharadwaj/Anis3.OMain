import { describe, expect, it } from "vitest";

import { PROVIDER_CATALOG, catalogEntry, checkKeyFormat, runDoctor } from "@/lib/anis/api-doctor";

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

describe("API Doctor pipeline", () => {
  const probe =
    (httpStatus: number, providerMessage = "ok") =>
    async () => ({ httpStatus, providerMessage });

  it("passes format check first and reports INVALID_KEY without a real call", async () => {
    const probeFn = vi.fn(probe(200));
    const outcome = await runDoctor("openrouter", "definitely-wrong", probeFn);
    expect(outcome.status).toBe("INVALID_KEY");
    expect(probeFn).not.toHaveBeenCalled();
  });

  it("maps 200 to AUTHENTICATION_VERIFIED", async () => {
    const outcome = await runDoctor(
      "gemini",
      "AIzaSyD-1234567890abcdefghijklmnopqrstuv",
      probe(200),
    );
    expect(outcome.status).toBe("AUTHENTICATION_VERIFIED");
    expect(outcome.checkedAt).toBeTruthy();
  });

  it("maps 401 to INVALID_KEY and 403 permission to PERMISSION_DENIED", async () => {
    expect(
      (
        await runDoctor(
          "gemini",
          "AIzaSyD-1234567890abcdefghijklmnopqrstuv",
          probe(401, "API key not valid"),
        )
      ).status,
    ).toBe("INVALID_KEY");
    expect(
      (
        await runDoctor(
          "gemini",
          "AIzaSyD-1234567890abcdefghijklmnopqrstuv",
          probe(403, "permission denied for this model"),
        )
      ).status,
    ).toBe("PERMISSION_DENIED");
  });

  it("distinguishes rate limiting from quota exhaustion on 429", async () => {
    expect(
      (await runDoctor("groq", "gsk_" + "a".repeat(30), probe(429, "rate limit exceeded"))).status,
    ).toBe("RATE_LIMITED");
    expect(
      (await runDoctor("groq", "gsk_" + "a".repeat(30), probe(429, "quota exhausted"))).status,
    ).toBe("QUOTA_EXHAUSTED");
  });

  it("maps 402 to BILLING_REQUIRED and 5xx to PROVIDER_UNAVAILABLE", async () => {
    expect((await runDoctor("cohere", "c" + "o".repeat(30), probe(402))).status).toBe(
      "BILLING_REQUIRED",
    );
    expect((await runDoctor("cohere", "c" + "o".repeat(30), probe(503, "overloaded"))).status).toBe(
      "PROVIDER_UNAVAILABLE",
    );
  });

  it("reports PROVIDER_UNAVAILABLE on network errors instead of pretending success", async () => {
    const outcome = await runDoctor(
      "gemini",
      "AIzaSyD-1234567890abcdefghijklmnopqrstuv",
      async () => {
        throw new Error("getaddrinfo ENOTFOUND");
      },
    );
    expect(outcome.status).toBe("PROVIDER_UNAVAILABLE");
    expect(outcome.message).toContain("ENOTFOUND");
  });

  it("documents every provider with official links and honest availability notes", () => {
    for (const p of PROVIDER_CATALOG) {
      expect(p.officialKeyUrl.startsWith("http") || p.officialKeyUrl === "").toBe(true);
      expect(p.availabilityNote.length).toBeGreaterThan(20);
    }
  });
});
