import { describe, expect, it } from "vitest";

import { ANIS_SKILLS, SKILL_COUNT, getSkill, skillsByGroup } from "@/lib/anis/skills";

describe("ANIS skill registry (160 skills)", () => {
  it("registers exactly 160 skills with unique ids 1..160", () => {
    expect(SKILL_COUNT).toBe(160);
    expect(ANIS_SKILLS).toHaveLength(160);
    expect(new Set(ANIS_SKILLS.map((s) => s.id)).size).toBe(160);
    expect(ANIS_SKILLS.map((s) => s.id)).toEqual(Array.from({ length: 160 }, (_, i) => i + 1));
    expect(new Set(ANIS_SKILLS.map((s) => s.name)).size).toBe(160);
  });

  it("gives every skill a complete manifest", () => {
    for (const s of ANIS_SKILLS) {
      expect(s.name.length).toBeGreaterThan(2);
      expect(s.description.length).toBeGreaterThan(10);
      expect(s.input_schema).toMatch(/^\{.*\}$|^stream/);
      expect(s.output_schema.length).toBeGreaterThan(0);
      expect(["OBSERVE", "ASSIST", "EXECUTE"]).toContain(s.required_permissions);
      expect(["none", "local-llm", "cloud-llm", "bridge", "any-llm"]).toContain(
        s.provider_requirements,
      );
      expect(["offline", "online", "either"]).toContain(s.offline_or_online);
      expect(["low", "medium", "high"]).toContain(s.risk_level);
      expect(s.test_cases.length).toBeGreaterThan(10);
      expect(s.version).toMatch(/^\d+\.\d+\.\d+$/);
      expect(typeof s.owner_enabled).toBe("boolean");
      expect(s.timeout).toBeGreaterThan(0);
    }
  });

  it("keeps high-risk skills (EXECUTE) on the longest timeouts", () => {
    for (const s of ANIS_SKILLS) {
      if (s.risk_level === "high") expect(s.timeout).toBe(300_000);
    }
  });

  it("groups skills 10-by-10 and supports lookup", () => {
    const groups = skillsByGroup();
    const keys = Object.keys(groups);
    expect(keys).toHaveLength(16);
    for (const key of keys) expect(groups[key]).toHaveLength(10);
    expect(getSkill(1)?.name).toBe("Task Decomposer");
    expect(getSkill(160)?.name).toBe("Release Readiness Gate");
    expect(getSkill(0)).toBeUndefined();
  });
});
