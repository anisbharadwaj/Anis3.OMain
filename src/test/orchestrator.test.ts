import { describe, expect, it, vi } from "vitest";

import {
  Orchestrator,
  buildContract,
  loadAllowsWork,
  matchWorkers,
  DEFAULT_RESOURCE_POLICY,
} from "@/lib/anis/orchestrator";

const flush = () => new Promise((r) => setTimeout(r, 0));

describe("delegation contracts", () => {
  it("builds a valid contract inside one department and rejects cross-department misuse", () => {
    const contract = buildContract({
      taskId: "t1",
      leaderId: "EngineeringDirector",
      workerId: "w013",
      objective: "Implement approved button",
      outputContract: "component + test",
    });
    expect(contract.workerId).toBe("w013");
    expect(contract.leaderId).toBe("EngineeringDirector");
    expect(contract.timeoutMs).toBeGreaterThan(0);
    expect(contract.constraints).toContain("No permission self-grants");

    expect(() =>
      buildContract({
        taskId: "t2",
        leaderId: "EngineeringDirector",
        workerId: "w071",
        objective: "wrong department",
        outputContract: "x",
      }),
    ).toThrow(/does not report to leader/);
    expect(() =>
      buildContract({
        taskId: "t3",
        leaderId: "NotALeader",
        workerId: "w001",
        objective: "x",
        outputContract: "x",
      }),
    ).toThrow(/Unknown leader/);
  });

  it("matches workers by capability/tool, not by name", () => {
    expect(matchWorkers("PCSystemsOperationsDirector", "camera-enum").map((w) => w.id)).toEqual([
      "w046",
    ]);
    expect(matchWorkers("QualityReleaseDirector", "ollama-probe").map((w) => w.id)).toEqual([
      "w095",
    ]);
  });
});

describe("resource-aware orchestrator", () => {
  it("never runs more jobs than the configured concurrency limit", async () => {
    const orch = new Orchestrator();
    orch.setLimits({ maxConcurrentJobs: 2 });
    let peak = 0;
    let active = 0;
    const executor = async () => {
      active += 1;
      peak = Math.max(peak, active);
      await new Promise((r) => setTimeout(r, 20));
      active -= 1;
      return "evidence";
    };
    const leader = "EngineeringDirector";
    const jobs = Array.from({ length: 6 }, (_, i) =>
      orch.delegate(
        buildContract({
          taskId: `t${i}`,
          leaderId: leader,
          workerId: "w020",
          objective: "x",
          outputContract: "y",
        }),
        executor,
      ),
    );
    const results = await Promise.all(jobs);
    expect(peak).toBe(2);
    expect(results.every((r) => r.status === "COMPLETED" && r.evidence === "evidence")).toBe(true);
  });

  it("pausing a department blocks its new work without touching others", async () => {
    const orch = new Orchestrator();
    orch.pauseDepartment("EngineeringDirector");
    const blocked = await orch.delegate(
      buildContract({
        taskId: "t1",
        leaderId: "EngineeringDirector",
        workerId: "w020",
        objective: "x",
        outputContract: "y",
      }),
      async () => "never",
    );
    expect(blocked.status).toBe("CANCELLED");
    expect(blocked.error).toContain("paused");
    orch.resumeDepartment("EngineeringDirector");
    const ok = await orch.delegate(
      buildContract({
        taskId: "t2",
        leaderId: "EngineeringDirector",
        workerId: "w020",
        objective: "x",
        outputContract: "y",
      }),
      async () => "done",
    );
    expect(ok.status).toBe("COMPLETED");
  });

  it("times out runaway workers and marks them CANCELLED, not COMPLETED", async () => {
    const orch = new Orchestrator();
    const contract = buildContract({
      taskId: "t1",
      leaderId: "EngineeringDirector",
      workerId: "w011",
      objective: "hang forever",
      outputContract: "x",
    });
    contract.timeoutMs = 50;
    const result = await orch.delegate(
      contract,
      (_c, signal) =>
        new Promise((_resolve, reject) => {
          signal.addEventListener("abort", () => reject(new Error("aborted")));
        }),
    );
    expect(result.status).toBe("CANCELLED");
  });

  it("supports emergency stop for queued jobs", async () => {
    const orch = new Orchestrator();
    orch.setLimits({ maxConcurrentJobs: 1 });
    const release: Array<() => void> = [];
    const slow = () => new Promise<string>((resolve) => release.push(() => resolve("late")));
    const first = orch.delegate(
      buildContract({
        taskId: "t1",
        leaderId: "EngineeringDirector",
        workerId: "w011",
        objective: "x",
        outputContract: "y",
      }),
      slow,
    );
    const second = orch.delegate(
      buildContract({
        taskId: "t2",
        leaderId: "EngineeringDirector",
        workerId: "w012",
        objective: "x",
        outputContract: "y",
      }),
      async () => "quick",
    );
    await flush();
    expect(orch.cancelAll()).toBe(1);
    const secondResult = await second;
    expect(secondResult.status).toBe("CANCELLED");
    release[0]();
    expect((await first).status).toBe("COMPLETED");
  });

  it("respects the system-load guard before launching work", () => {
    expect(
      loadAllowsWork(
        { cpuPercent: 50, ramPercent: 60, batteryPercent: 80 },
        DEFAULT_RESOURCE_POLICY,
      ).allowed,
    ).toBe(true);
    expect(
      loadAllowsWork(
        { cpuPercent: 97, ramPercent: 60, batteryPercent: 80 },
        DEFAULT_RESOURCE_POLICY,
      ).allowed,
    ).toBe(false);
    expect(
      loadAllowsWork(
        { cpuPercent: 50, ramPercent: 95, batteryPercent: 80 },
        DEFAULT_RESOURCE_POLICY,
      ).allowed,
    ).toBe(false);
    expect(
      loadAllowsWork(
        { cpuPercent: 50, ramPercent: 60, batteryPercent: 10 },
        DEFAULT_RESOURCE_POLICY,
      ).allowed,
    ).toBe(false);
    expect(
      loadAllowsWork(
        { cpuPercent: null, ramPercent: null, batteryPercent: null },
        DEFAULT_RESOURCE_POLICY,
      ).allowed,
    ).toBe(true);
  });
});

describe("executor evidence contract", () => {
  it("workers must return evidence strings, never silent claims", async () => {
    const orch = new Orchestrator();
    const spy = vi.fn(async () => "artifact: report.md");
    const result = await orch.delegate(
      buildContract({
        taskId: "t1",
        leaderId: "ResearchIntelligenceDirector",
        workerId: "w029",
        objective: "report",
        outputContract: "report file",
      }),
      spy,
    );
    expect(spy).toHaveBeenCalledWith(
      expect.objectContaining({ workerId: "w029" }),
      expect.any(AbortSignal),
    );
    expect(result.evidence).toBe("artifact: report.md");
  });
});
