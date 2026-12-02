import { describe, expect, it } from "vitest";
import { brainEndpointConfig } from "../lib/anis/providers";

describe("brainEndpointConfig", () => {
  it("derives the gemini-brain function URL and Supabase auth headers from public config", () => {
    const brain = brainEndpointConfig({
      supabaseUrl: "https://pbnckbreqmifkwnkciwl.supabase.co",
      supabaseAnonKey: "anon-key-123",
    });
    expect(brain.url).toBe("https://pbnckbreqmifkwnkciwl.supabase.co/functions/v1/gemini-brain");
    expect(brain.headers["Authorization"]).toBe("Bearer anon-key-123");
    expect(brain.headers["apikey"]).toBe("anon-key-123");
    expect(brain.headers["Content-Type"]).toBe("application/json");
  });

  it("prefers an explicit env-provided brain URL over the derived one", () => {
    const brain = brainEndpointConfig({
      envBrainUrl: "https://custom.example.com/brain",
      supabaseUrl: "https://pbnckbreqmifkwnkciwl.supabase.co",
      supabaseAnonKey: "anon-key-123",
    });
    expect(brain.url).toBe("https://custom.example.com/brain");
    expect(brain.headers["Authorization"]).toBe("Bearer anon-key-123");
  });

  it("returns a null URL and no auth headers without a usable Supabase URL", () => {
    const brain = brainEndpointConfig({
      supabaseUrl: null,
      supabaseAnonKey: "anon-key-123",
    });
    expect(brain.url).toBeNull();
    expect(brain.headers["Authorization"]).toBeUndefined();
    expect(brain.headers["apikey"]).toBeUndefined();
  });

  it("never sends placeholder values as real config", () => {
    const brain = brainEndpointConfig({
      supabaseUrl: "https://placeholder.supabase.co",
      supabaseAnonKey: "placeholder-anon-key",
    });
    expect(brain.url).toBeNull();
    expect(brain.headers["Authorization"]).toBeUndefined();
  });

  it("trims trailing slashes from the Supabase URL before appending the function path", () => {
    const brain = brainEndpointConfig({
      supabaseUrl: "https://pbnckbreqmifkwnkciwl.supabase.co///",
      supabaseAnonKey: "anon-key-123",
    });
    expect(brain.url).toBe("https://pbnckbreqmifkwnkciwl.supabase.co/functions/v1/gemini-brain");
  });
});
