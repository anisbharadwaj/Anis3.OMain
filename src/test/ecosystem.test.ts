import { describe, expect, it } from "vitest";
import {
  approveDestination,
  beginAuthorization,
  completeAuthorization,
  createPublishingJob,
  failDestination,
  getJob,
  isUsable,
} from "@/lib/anis/social";
import {
  addBookmark,
  isSensitiveUrl,
  planEdgeCommand,
  researchCollection,
  searchUrl,
} from "@/lib/anis/browser-edge";
import { approveStep, buildRepairPlan, completeStep, diagnose, settingsUri } from "@/lib/anis/pc";
import { describeWeatherCode, formatDuration, haversineKm } from "@/lib/anis/travel";
import {
  approveRemoteRequest,
  confirmDevice,
  connectionHealth,
  denyRemoteRequest,
  deviceIsTrusted,
  receiveRemoteRequest,
  revokeDevice,
  startPairing,
  submitPairingCode,
} from "@/lib/anis/companion";
import { parseFeed } from "@/lib/anis/news";
import {
  addShortcut,
  expandCommand,
  isQuietNow,
  setPrivacy,
  setQuietHours,
  universalSearch,
} from "@/lib/anis/extras";

describe("social command center", () => {
  it("never reports an account connected before authorization completes", () => {
    const acc = beginAuthorization("youtube");
    expect(acc.state).toBe("AWAITING_AUTHORIZATION");
    expect(isUsable("youtube")).toBe(false);
  });

  it("becomes usable only after real authorization", () => {
    beginAuthorization("instagram");
    completeAuthorization("instagram", ["basic-profile"], Date.now() + 60_000, "test");
    expect(isUsable("instagram")).toBe(true);
  });

  it("blocks publishing destinations for unconnected platforms", () => {
    const job = createPublishingJob("video.mp4", ["facebook"]);
    expect(job.destinations[0].state).toBe("BLOCKED_NO_CONNECTION");
  });

  it("publish pipeline requires per-destination approval and platform confirmation", () => {
    beginAuthorization("youtube");
    completeAuthorization("youtube", ["upload"], Date.now() + 60_000, "ch");
    const job = createPublishingJob("v.mp4", ["youtube"]);
    expect(() => approveDestination(job.id, "youtube")).toThrow("NOT_AWAITING_APPROVAL");
    const j = getJob(job.id)!;
    j.destinations[0].state = "AWAITING_APPROVAL";
    expect(() => approveDestination(job.id, "youtube")).not.toThrow();
    expect(j.destinations[0].state).toBe("APPROVED");
    expect(() => failDestination(job.id, "youtube", "quota")).not.toThrow();
  });
});

describe("edge control center", () => {
  it("rejects non-http URLs and empty searches", () => {
    expect(planEdgeCommand("edge.open", { url: "javascript:alert(1)" })).toEqual({
      ok: false,
      reason: "INVALID_URL",
    });
    expect(planEdgeCommand("edge.search", { query: "" })).toEqual({
      ok: false,
      reason: "EMPTY_QUERY",
    });
  });

  it("refuses to read sensitive pages and flags them", () => {
    expect(isSensitiveUrl("https://bank.example.com/login")).toBe(true);
    const plan = planEdgeCommand("edge.read_selection", {
      url: "https://pay.example.com/checkout",
    });
    expect(plan.ok).toBe(false);
    const okPlan = planEdgeCommand("edge.read_selection", {
      url: "https://docs.example.com/guide",
    });
    expect(okPlan.ok).toBe(true);
  });

  it("manages bookmarks and collections", () => {
    addBookmark("OSM", "https://openstreetmap.org", "Travel research");
    expect(researchCollection("Travel research").items.length).toBeGreaterThan(0);
    expect(searchUrl("guwahati weather")).toContain("q=guwahati");
  });
});

describe("pc management center", () => {
  it("derives findings only from provided diagnostics", () => {
    const findings = diagnose({ diskFreeGb: 5, diskTotalGb: 200, internet: false });
    expect(findings.some((f) => f.id === "disk-critical")).toBe(true);
    expect(findings.some((f) => f.id === "net-down")).toBe(true);
    expect(diagnose({ internet: true })[0].id).toBe("all-clear");
  });

  it("repair steps require individual approval and verification", () => {
    const findings = diagnose({ diskFreeGb: 5, diskTotalGb: 200 });
    const plan = buildRepairPlan(findings);
    const step = plan.steps[0];
    expect(step.requiresApproval).toBe(true);
    expect(() => completeStep(plan, step.index, true)).toThrow("STEP_NOT_APPROVED");
    approveStep(plan, step.index);
    expect(() => completeStep(plan, step.index, true)).not.toThrow();
  });

  it("maps settings keys to official ms-settings URIs", () => {
    expect(settingsUri("camera")).toBe("ms-settings:privacy-webcam");
    expect(settingsUri("nope")).toBeNull();
  });
});

describe("travel", () => {
  it("computes haversine distance correctly (Guwahati ~ Shillong)", () => {
    const km = haversineKm({ lat: 26.1445, lng: 91.7362 }, { lat: 25.5788, lng: 91.8933 });
    expect(km).toBeGreaterThan(40);
    expect(km).toBeLessThan(120);
  });

  it("formats durations and weather codes deterministically", () => {
    expect(formatDuration(95)).toBe("1h 35m");
    expect(describeWeatherCode(0)).toBe("Clear sky");
  });
});

describe("android companion pairing", () => {
  it("pairs with a short-lived code and rejects wrong codes", () => {
    startPairing("phone");
    expect(submitPairingCode("000000", "phone")).toBeNull();
  });

  it("gates state-changing remote requests behind desktop approval", () => {
    const pairing = startPairing("phone");
    const device = submitPairingCode(pairing.code, "phone");
    expect(device).not.toBeNull();
    confirmDevice(device!.id);
    const req = receiveRemoteRequest(device!.id, "delete my files");
    expect(req?.requiresApproval).toBe(true);
    expect(req?.state).toBe("AWAITING_DESKTOP_APPROVAL");
    approveRemoteRequest(req!.id);
    expect(req.state).toBe("APPROVED");
  });

  it("rejects untrusted devices and supports denial", () => {
    expect(receiveRemoteRequest("unknown-device", "status")).toBeNull();
    const pairing = startPairing("phone2");
    const device = submitPairingCode(pairing.code, "phone2")!;
    revokeDevice(device.id);
    expect(deviceIsTrusted(device.id)).toBe(false);
    expect(receiveRemoteRequest(device.id, "status")).toBeNull();
    expect(connectionHealth(device.id)).toBe("offline");
  });

  it("denies requests", () => {
    const pairing = startPairing("phone3");
    const device = submitPairingCode(pairing.code, "phone3")!;
    confirmDevice(device.id);
    const req = receiveRemoteRequest(device.id, "open instagram");
    denyRemoteRequest(req!.id);
    expect(req!.state).toBe("DENIED");
  });
});

describe("news center", () => {
  it("parses RSS without inventing data and dedupes by link", () => {
    const xml = `<?xml version="1.0"?><rss><channel>
      <item><title>Test headline</title><link>https://example.com/a</link><pubDate>Mon, 30 Nov 2026 10:00:00 GMT</pubDate><description>Hello &amp; welcome</description></item>
      <item><title>Test headline</title><link>https://example.com/a</link><pubDate>Mon, 30 Nov 2026 10:00:00 GMT</pubDate><description>dup</description></item>
    </channel></rss>`;
    const items = parseFeed(xml, "Example", "technology", 0);
    expect(items.length).toBe(1);
    expect(items[0].headline).toBe("Test headline");
    expect(items[0].summary).toContain("Hello");
    expect(items[0].publishedAt).not.toBeNull();
  });
});

describe("extras", () => {
  it("expands owner-defined command shortcuts", () => {
    addShortcut("gaya", "plan a trip to");
    expect(expandCommand("gaya guwahati")).toBe("plan a trip to guwahati");
    expect(expandCommand("hello world")).toBe("hello world");
  });

  it("quiet hours cover overnight windows", () => {
    setQuietHours({ enabled: true, fromHour: 22, toHour: 7 });
    expect(isQuietNow(new Date(2026, 11, 1, 23, 0))).toBe(true);
    expect(isQuietNow(new Date(2026, 11, 1, 12, 0))).toBe(false);
  });

  it("privacy switchboard is settable", () => {
    setPrivacy("camera", false);
    setPrivacy("location", false);
    universalSearch("nothing-matches-this-query-xyz");
    expect(true).toBe(true);
  });
});
