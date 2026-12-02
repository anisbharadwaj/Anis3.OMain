import { describe, expect, it, vi } from "vitest";

import {
  BrainProxyAdapter,
  isModelLoadFailure,
  OllamaResilientAdapter,
  normalizeError,
} from "@/lib/anis/providers";

function fetchMock(handler: (url: string, init?: RequestInit) => Response | Promise<Response>) {
  return vi.fn(handler) as unknown as typeof fetch;
}

describe("isModelLoadFailure", () => {
  it("recognizes out-of-memory / model-load crashes as retryable load failures", () => {
    const oom = normalizeError(
      500,
      '{"error":"llama-server process has terminated: exit status 1: failed to allocate CPU_REPACK buffer of size 1765048320"}',
    );
    expect(isModelLoadFailure(oom)).toBe(true);
    expect(isModelLoadFailure(normalizeError(500, "error loading model: unable to allocate"))).toBe(
      true,
    );
    expect(isModelLoadFailure(normalizeError(401, "invalid key"))).toBe(false);
    expect(isModelLoadFailure(new Error("plain error without kind"))).toBe(false);
    expect(isModelLoadFailure(null)).toBe(false);
  });
});

describe("OllamaResilientAdapter", () => {
  it("falls back to a smaller installed model when the requested model cannot load", async () => {
    let chatCalls = 0;
    const adapter = new OllamaResilientAdapter(
      "http://127.0.0.1:11434",
      fetchMock((url, init) => {
        if (url.includes("/api/tags")) {
          return new Response(
            JSON.stringify({
              models: [{ name: "qwen2.5:7b" }, { name: "qwen3:4b" }, { name: "llama3.2:3b" }],
            }),
            { status: 200 },
          );
        }
        chatCalls += 1;
        const body = JSON.parse(String(init?.body ?? "{}")) as { model?: string };
        return body.model === "qwen2.5:7b"
          ? new Response(
              JSON.stringify({ error: "failed to allocate buffer, error loading model" }),
              { status: 500 },
            )
          : new Response(
              JSON.stringify({ message: { content: "small model reply" }, eval_count: 3 }),
              { status: 200 },
            );
      }),
    );
    const result = await adapter.chat({
      model: "qwen2.5:7b",
      messages: [{ role: "user", content: "hi" }],
    });
    expect(result.model).toBe("llama3.2:3b");
    expect(result.text).toBe("small model reply");
    expect(chatCalls).toBe(2);
  });

  it("gives up honestly when every installed model fails to load", async () => {
    const adapter = new OllamaResilientAdapter(
      "http://127.0.0.1:11434",
      fetchMock((url) => {
        if (url.includes("/api/tags")) {
          return new Response(JSON.stringify({ models: [{ name: "qwen2.5:7b" }] }), {
            status: 200,
          });
        }
        return new Response(JSON.stringify({ error: "failed to allocate buffer" }), {
          status: 500,
        });
      }),
    );
    await expect(
      adapter.chat({ model: "qwen2.5:7b", messages: [{ role: "user", content: "hi" }] }),
    ).rejects.toThrow(/allocate/);
  });

  it("does not fall back for non-load errors like invalid requests", async () => {
    let chatCalls = 0;
    const adapter = new OllamaResilientAdapter(
      "http://127.0.0.1:11434",
      fetchMock((url) => {
        if (url.includes("/api/tags")) return new Response("{}", { status: 200 });
        chatCalls += 1;
        return new Response(JSON.stringify({ error: "model not found" }), { status: 404 });
      }),
    );
    await expect(
      adapter.chat({ model: "nope:1b", messages: [{ role: "user", content: "hi" }] }),
    ).rejects.toThrow();
    expect(chatCalls).toBe(1);
  });
});

describe("BrainProxyAdapter", () => {
  it("is REACHABLE only when the vault reports the provider configured", async () => {
    const online = new BrainProxyAdapter("openrouter", "OpenRouter", async (body) => {
      expect(body).toMatchObject({ op: "status", provider: "openrouter" });
      return { ok: true, configured: true, models: ["a", "b"] };
    });
    const offline = new BrainProxyAdapter("openrouter", "OpenRouter", async () => ({
      ok: true,
      configured: false,
    }));
    expect(await online.healthCheck()).toBe("REACHABLE");
    expect(await offline.healthCheck()).toBe("NOT_CONFIGURED");
  });

  it("reports UNREACHABLE when the vault cannot be contacted", async () => {
    const adapter = new BrainProxyAdapter("groq", "Groq", async () => {
      throw new Error("network down");
    });
    expect(await adapter.healthCheck()).toBe("UNREACHABLE");
  });

  it("chats through the proxy op and never sees a raw key", async () => {
    const adapter = new BrainProxyAdapter("groq", "Groq", async (body) => {
      expect(body).toMatchObject({
        op: "proxy",
        provider: "groq",
        model: "llama-3.1-8b-instant",
        system: "sys",
      });
      return { ok: true, text: "vault reply" };
    });
    const result = await adapter.chat({
      model: "llama-3.1-8b-instant",
      system: "sys",
      messages: [{ role: "user", content: "hi" }],
    });
    expect(result.provider).toBe("groq");
    expect(result.text).toBe("vault reply");
  });

  it("throws a normalized error when the vault proxy fails", async () => {
    const adapter = new BrainProxyAdapter("mistral", "Mistral", async () => ({
      ok: false,
      error: "PROVIDER NOT CONFIGURED",
      status: 400,
    }));
    await expect(
      adapter.chat({ model: "m", messages: [{ role: "user", content: "hi" }] }),
    ).rejects.toMatchObject({ kind: "UNKNOWN" });
  });
});
