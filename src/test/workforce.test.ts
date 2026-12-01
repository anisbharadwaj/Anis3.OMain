import { describe, expect, it } from "vitest";

import {
  ALL_WORKERS,
  DEPARTMENT_LEADERS,
  LEGACY_ALIASES,
  getWorker,
  migrationReport,
  resolveLegacy,
  resolveLegacyWorkers,
  workersOf,
} from "@/lib/anis/workforce";

describe("ANIS hierarchical workforce registry", () => {
  it("registers exactly 10 department leaders", () => {
    expect(DEPARTMENT_LEADERS).toHaveLength(10);
    expect(new Set(DEPARTMENT_LEADERS.map((l) => l.id)).size).toBe(10);
  });

  it("registers exactly 100 specialist workers, ten beneath every leader", () => {
    expect(ALL_WORKERS).toHaveLength(100);
    for (const leader of DEPARTMENT_LEADERS) {
      expect(workersOf(leader.id)).toHaveLength(10);
      expect(leader.workers.every((w) => w.leaderId === leader.id)).toBe(true);
    }
    // Slots 1..10 per department, ids w001..w100 unique.
    for (const leader of DEPARTMENT_LEADERS) {
      expect(leader.workers.map((w) => w.slot)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
    }
    expect(new Set(ALL_WORKERS.map((w) => w.id)).size).toBe(100);
    expect(new Set(ALL_WORKERS.map((w) => w.name)).size).toBe(100);
  });

  it("gives every worker a responsibility, tools and sane limits", () => {
    for (const w of ALL_WORKERS) {
      expect(w.responsibility.length).toBeGreaterThan(10);
      expect(w.tools.length).toBeGreaterThan(0);
      expect(w.timeoutMs).toBeGreaterThan(0);
      expect(w.maxRetries).toBeGreaterThanOrEqual(0);
      expect(["OBSERVE", "ASSIST", "EXECUTE"]).toContain(w.tier);
    }
  });

  it("preserves all 30 legacy agent ids with valid destinations", () => {
    const legacyIds = [
      "orchestrator",
      "web-research",
      "lecture-pdf",
      "whiteboard-tutor",
      "camera-vision",
      "app-automation",
      "notification-hub",
      "comms-assistant",
      "system-settings",
      "self-code-dev",
      "memory-watchdog",
      "browser-reader",
      "gis-geo",
      "math-science",
      "file-workspace",
      "scheduler",
      "video-producer",
      "music-composer",
      "data-analyst",
      "qa-security",
      "RepositoryInspector",
      "ArchitectureInspector",
      "UIResponsiveInspector",
      "ProviderAPIInspector",
      "SecurityPrivacyInspector",
      "DatabaseMemoryInspector",
      "OllamaRuntimeInspector",
      "WindowsBridgeInspector",
      "TestRegressionInspector",
      "ReleaseBuilder",
    ];
    expect(LEGACY_ALIASES).toHaveLength(30);
    for (const id of legacyIds) {
      const alias = resolveLegacy(id);
      expect(alias, `missing alias for ${id}`).toBeDefined();
    }
  });

  it("resolves legacy names too and points them at real workers/leader departments", () => {
    expect(resolveLegacy("WebResearch")?.destination).toEqual({ kind: "worker", workerId: "w021" });
    const composite = resolveLegacyWorkers("VideoProducer");
    expect(composite.map((w) => w.id)).toEqual(["w052", "w053", "w060"]);
    expect(resolveLegacy("orchestrator")?.destination).toEqual({ kind: "executive" });
    for (const alias of LEGACY_ALIASES) {
      if (alias.destination.kind === "worker") {
        expect(getWorker(alias.destination.workerId)).toBeDefined();
      }
      if (alias.destination.kind === "composite") {
        for (const wid of alias.destination.workerIds) expect(getWorker(wid)).toBeDefined();
      }
      if (alias.leaderId) {
        expect(DEPARTMENT_LEADERS.some((l) => l.id === alias.leaderId)).toBe(true);
      }
    }
  });

  it("produces a complete migration report old → canonical → leader", () => {
    const report = migrationReport();
    expect(report).toHaveLength(30);
    for (const row of report) {
      expect(row.canonical.length).toBeGreaterThan(0);
      for (const cid of row.canonical) {
        expect(cid === "anis-executive" || getWorker(cid) !== undefined).toBe(true);
      }
    }
  });
});
