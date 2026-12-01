import { describe, expect, it, vi } from "vitest";

import {
  LovableGatewayAdapter,
  OllamaAdapter,
  OpenAICompatibleAdapter,
  ProviderRouter,
  normalizeError,
  type ChatOptions,
  type ProviderAdapter,
} from "@/lib/anis/providers";

function fetchMock(handler: (url: string, init?: RequestInit) => Response | Promise<Response>) {
  return vi.fn(handler) as unknown as typeof fetch;
}

describe("provider error normalization", () => {
  it("maps provider statuses to honest doctor states", () => {
    expect(normalizeError(401, "bad key").kind).toBe("INVALID_KEY");
    expect(normalizeError(403, "permission denied").kind).toBe("PERMISSION_DENIED");
    expect(normalizeError(402, "payment required").kind).toBe("BILLING_REQUIRED");
    expect(normalizeError(404, "no such model").kind).toBe("MODEL_NOT_FOUND");
    expect(normalizeError(429, "quota exceeded for this key").kind).toBe("QUOTA_EXHAUSTED");
    expect(normalizeError(429, "too many requests").kind).toBe("RATE_LIMITED");
    expect(normalizeError(503, "overloaded").kind).toBe("PROVIDER_UNAVAILABLE");
    expect(normalizeError(429, "quota exceeded").retryable).toBe(false);
    expect(normalizeError(503, "overloaded").retryable).toBe(true);
  });
});

describe("OllamaAdapter", () => {
  it("reports health from a real /api/tags probe", async () => {
    const ok = new OllamaAdapter(
      "http://127.0.0.1:11434",
      fetchMock(() => new Response("{}", { status: 200 })),
    );
    const down = new OllamaAdapter(
      "http://127.0.0.1:11434",
      fetchMock(() => {
        throw new TypeError("connection refused");
      }),
    );
    expect(await ok.healthCheck()).toBe("REACHABLE");
    expect(await down.healthCheck()).toBe("UNREACHABLE");
  });

  it("lists installed models from /api/tags", async () => {
    const adapter = new OllamaAdapter(
      "http://127.0.0.1:11434",
      fetchMock(
        () =>
          new Response(
            JSON.stringify({
              models: [
                { name: "qwen3:4b", size: 2497293931 },
                { name: "llama3.2:3b" },
                { name: "qwen2.5:7b" },
              ],
            }),
            { status: 200 },
          ),
      ),
    );
    expect(await adapter.listModels()).toEqual(["qwen3:4b", "llama3.2:3b", "qwen2.5:7b"]);
  });

  it("chats non-streaming and returns token counts", async () => {
    const adapter = new OllamaAdapter(
      "http://127.0.0.1:11434",
      fetchMock((url) => {
        expect(url).toContain("/api/chat");
        return new Response(
          JSON.stringify({
            message: { content: "Hello from qwen3:4b" },
            prompt_eval_count: 12,
            eval_count: 5,
          }),
          { status: 200 },
        );
      }),
    );
    const result = await adapter.chat({
      model: "qwen3:4b",
      messages: [{ role: "user", content: "hi" }],
      system: "You are ANIS.",
    });
    expect(result.text).toBe("Hello from qwen3:4b");
    expect(result.provider).toBe("ollama");
    expect(result.inputTokens).toBe(12);
    expect(result.outputTokens).toBe(5);
  });

  it("maps Ollama model-not-found to a normalized error", async () => {
    const adapter = new OllamaAdapter(
      "http://127.0.0.1:11434",
      fetchMock(() => new Response("model not found", { status: 404 })),
    );
    await expect(
      adapter.chat({ model: "missing:model", messages: [{ role: "user", content: "hi" }] }),
    ).rejects.toMatchObject({
      kind: "MODEL_NOT_FOUND",
    });
  });
});

describe("OpenAI-compatible adapters", () => {
  it("refuses to run without a key (health NOT_CONFIGURED, chat throws)", async () => {
    const adapter = new OpenAICompatibleAdapter(
      "openrouter",
      "OpenRouter",
      "https://openrouter.ai/api/v1",
      () => null,
    );
    expect(await adapter.healthCheck()).toBe("NOT_CONFIGURED");
    expect(await adapter.listModels()).toEqual([]);
    await expect(adapter.chat({ model: "m", messages: [] })).rejects.toBeDefined();
  });

  it("sends the key as a bearer token and parses the model list", async () => {
    const seen: Record<string, string> = {};
    const adapter = new OpenAICompatibleAdapter(
      "openrouter",
      "OpenRouter",
      "https://openrouter.ai/api/v1",
      () => "sk-or-test",
      fetchMock((url, init) => {
        seen[url] = (init?.headers as Record<string, string>).Authorization ?? "";
        return new Response(
          JSON.stringify({ data: [{ id: "free/model-a" }, { id: "free/model-b" }] }),
          { status: 200 },
        );
      }),
    );
    expect(await adapter.healthCheck()).toBe("REACHABLE");
    expect(await adapter.listModels()).toEqual(["free/model-a", "free/model-b"]);
    expect(Object.values(seen).every((h) => h === "Bearer sk-or-test")).toBe(true);
  });
});

describe("LovableGatewayAdapter", () => {
  it("stays available as a clearly labelled optional fallback", async () => {
    const adapter = new LovableGatewayAdapter(async function* (input) {
      expect(input.model).toBe("google/gemini-3.8-flash");
      yield { choices: [{ delta: { content: "fallback " } }] };
      yield { choices: [{ delta: { content: "reply" } }] };
    });
    expect(adapter.label).toContain("optional");
    const res = await adapter.chat({
      model: "google/gemini-3.8-flash",
      messages: [{ role: "user", content: "hi" }],
    } as ChatOptions);
    expect(res.text).toBe("fallback reply");
  });
});

describe("ProviderRouter", () => {
  function fakeAdapter(id: ProviderAdapter["id"], health: string, text = "ok"): ProviderAdapter {
    return {
      id,
      label: id,
      requiresKey: false,
      healthCheck: vi.fn(async () => health as never),
      listModels: vi.fn(async () => ["model-a"]),
      chat: vi.fn(async () => ({
        text,
        provider: id,
        model: "model-a",
        inputTokens: 1,
        outputTokens: 2,
        latencyMs: 3,
      })),
    };
  }

  it("prefers healthy Ollama and announces which provider actually answered", async () => {
    const ollama = fakeAdapter("ollama", "REACHABLE", "local answer");
    const gemini = fakeAdapter("gemini", "REACHABLE", "cloud answer");
    const router = new ProviderRouter([ollama, gemini], {
      priority: ["ollama", "gemini", "lovable-gateway"],
      localModel: "qwen3:4b",
      enabledProviders: ["ollama", "gemini", "lovable-gateway"],
    });
    const result = await router.chat({ messages: [{ role: "user", content: "hi" }] });
    expect(result.provider).toBe("ollama");
    expect(result.text).toBe("local answer");
    expect(result.fellBack).toBe(false);
    expect(ollama.chat).toHaveBeenCalled();
    expect(gemini.chat).not.toHaveBeenCalled();
  });

  it("falls back in priority order when the first provider is down", async () => {
    const ollama = fakeAdapter("ollama", "UNREACHABLE");
    const gemini = fakeAdapter("gemini", "REACHABLE", "cloud answer");
    const router = new ProviderRouter([ollama, gemini], {
      priority: ["ollama", "gemini"],
      localModel: "qwen3:4b",
      enabledProviders: ["ollama", "gemini"],
    });
    const result = await router.chat({ messages: [{ role: "user", content: "hi" }] });
    expect(result.provider).toBe("gemini");
    expect(result.text).toBe("cloud answer");
    expect(result.fellBack).toBe(true);
    expect(result.attempts[0]).toMatchObject({ provider: "ollama", status: "skipped" });
  });

  it("never silently falls back when every provider fails", async () => {
    const router = new ProviderRouter(
      [fakeAdapter("ollama", "UNREACHABLE"), fakeAdapter("gemini", "NOT_CONFIGURED")],
      {
        priority: ["ollama", "gemini"],
        localModel: "qwen3:4b",
        enabledProviders: ["ollama", "gemini"],
      },
    );
    await expect(router.chat({ messages: [{ role: "user", content: "hi" }] })).rejects.toThrow(
      /All providers failed/,
    );
  });

  it("respects disabled providers (e.g. paid fallback locked out)", async () => {
    const gemini = fakeAdapter("gemini", "REACHABLE");
    const router = new ProviderRouter([gemini], {
      priority: ["ollama", "gemini"],
      localModel: "qwen3:4b",
      enabledProviders: ["ollama"],
    });
    await expect(router.chat({ messages: [{ role: "user", content: "hi" }] })).rejects.toThrow(
      /All providers failed/,
    );
    expect(gemini.chat).not.toHaveBeenCalled();
  });
});
