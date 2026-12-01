import { describe, expect, it } from "vitest";

import { TaskLedger } from "@/lib/anis/task-ledger";

function memoryStorage(): Pick<Storage, "getItem" | "setItem" | "removeItem"> {
  const map = new Map<string, string>();
  return {
    getItem: (k) => map.get(k) ?? null,
    setItem: (k, v) => void map.set(k, v),
    removeItem: (k) => void map.delete(k),
  };
}

function newLedger(): TaskLedger {
  return new TaskLedger({ storage: memoryStorage() });
}

describe("durable task ledger", () => {
  it("records a task BEFORE work begins with the exact request text", () => {
    const ledger = newLedger();
    const task = ledger.record({
      originalRequest: "Render my Diwali video with captions",
      title: "Diwali video",
      acceptanceCriteria: ["Playable MP4", "Synced SRT"],
    });
    expect(task.state).toBe("RECEIVED");
    expect(task.originalRequest).toBe("Render my Diwali video with captions");
    expect(task.acceptanceCriteria).toContain("Playable MP4");
  });

  it("walks the required lifecycle and rejects fake transitions", () => {
    const ledger = newLedger();
    const task = ledger.record({ originalRequest: "x", title: "x" });
    ledger.transition(task.id, "PLANNED");
    ledger.transition(task.id, "QUEUED");
    ledger.transition(task.id, "RUNNING");
    // Arbitrary jump from RUNNING to COMPLETED without verification is invalid.
    expect(() => ledger.transition(task.id, "COMPLETED")).toThrow(/Invalid task transition/);
    ledger.transition(task.id, "VERIFYING");
    const done = ledger.transition(task.id, "COMPLETED");
    expect(done.state).toBe("COMPLETED");
  });

  it("writes checkpoints and derives progress from evidence, not percentages", () => {
    const ledger = newLedger();
    const task = ledger.record({ originalRequest: "x", title: "x" });
    ledger.transition(task.id, "PLANNED");
    ledger.transition(task.id, "QUEUED");
    ledger.transition(task.id, "RUNNING");
    ledger.checkpoint(task.id, "script", "script.md written");
    const cp = ledger.checkpoint(task.id, "render", "50% frames");
    expect(cp.step).toBe("render");
    expect(ledger.get(task.id)?.checkpoints).toHaveLength(2);
    expect(ledger.progress(task.id)).toEqual({ total: 0, done: 0, fraction: 0 });
  });

  it("tracks steps with observable evidence only", () => {
    const ledger = newLedger();
    const task = ledger.record({ originalRequest: "x", title: "x" });
    ledger
      .get(task.id)!
      .steps.push(
        { id: "s1", label: "script", done: false },
        { id: "s2", label: "render", done: false },
      );
    ledger.completeStep(task.id, "s1", "script.md");
    expect(ledger.progress(task.id)).toEqual({ total: 2, done: 1, fraction: 0.5 });
    expect(() => ledger.completeStep(task.id, "nope")).toThrow();
  });

  it("makes cancellation sticky: later completions cannot overwrite state", () => {
    const ledger = newLedger();
    const task = ledger.record({ originalRequest: "x", title: "x" });
    ledger.transition(task.id, "PLANNED");
    ledger.transition(task.id, "QUEUED");
    ledger.transition(task.id, "RUNNING");
    ledger.cancel(task.id, "owner stopped it");
    expect(ledger.get(task.id)?.state).toBe("CANCELLED");
    expect(() => ledger.transition(task.id, "RUNNING")).toThrow(/cancelled/);
    expect(() => ledger.transition(task.id, "COMPLETED")).toThrow(
      /Invalid task transition|cancelled/,
    );
  });

  it("detects interrupted tasks after restart and supports resume", () => {
    const ledger = newLedger();
    const a = ledger.record({ originalRequest: "a", title: "a" });
    const b = ledger.record({ originalRequest: "b", title: "b" });
    for (const t of [a, b]) {
      ledger.transition(t.id, "PLANNED");
      ledger.transition(t.id, "QUEUED");
      ledger.transition(t.id, "RUNNING");
    }
    const interrupted = ledger.detectInterrupted();
    expect(interrupted).toHaveLength(2);
    expect(interrupted.every((t) => t.state === "INTERRUPTED")).toBe(true);
    ledger.transition(a.id, "QUEUED");
    expect(ledger.get(a.id)?.state).toBe("QUEUED");
  });

  it("stores completion memory only through the verified path", () => {
    const ledger = newLedger();
    const task = ledger.record({ originalRequest: "make video", title: "video" });
    ledger.transition(task.id, "PLANNED");
    ledger.transition(task.id, "QUEUED");
    ledger.transition(task.id, "RUNNING");
    ledger.transition(task.id, "VERIFYING");
    ledger.complete(task.id, {
      outcomeSummary: "Diwali video rendered",
      artifactPaths: ["/projects/diwali/final.mp4"],
      verificationResults: ["ffprobe: h264/aac 00:00:45"],
    });
    const rec = ledger.get(task.id)!;
    expect(rec.state).toBe("COMPLETED");
    expect(rec.completion?.artifactPaths).toContain("/projects/diwali/final.mp4");
    // A completed task is immutable.
    expect(() => ledger.transition(task.id, "RUNNING")).toThrow();
  });

  it("answers 'what did you finish?' from the searchable ledger", () => {
    const ledger = newLedger();
    const t1 = ledger.record({
      originalRequest: "Diwali video with captions",
      title: "Diwali video",
    });
    ledger.transition(t1.id, "PLANNED");
    ledger.transition(t1.id, "QUEUED");
    ledger.transition(t1.id, "RUNNING");
    ledger.transition(t1.id, "VERIFYING");
    ledger.complete(t1.id, { outcomeSummary: "Rendered 45s MP4 with SRT captions" });
    ledger.record({ originalRequest: "research GIS coordinate systems", title: "GIS research" });
    expect(ledger.search("diwali")).toHaveLength(1);
    expect(ledger.search("rendered 45s mp4")).toHaveLength(1);
    expect(ledger.search("gis")).toHaveLength(1);
    expect(ledger.search("nothing-matches-xyz")).toHaveLength(0);
  });

  it("survives serialization to storage (refresh/restart recovery)", () => {
    const storage = memoryStorage();
    const first = new TaskLedger({ storage });
    const t = first.record({ originalRequest: "persist me", title: "persist" });
    const second = new TaskLedger({ storage });
    expect(second.get(t.id)?.originalRequest).toBe("persist me");
  });
});
