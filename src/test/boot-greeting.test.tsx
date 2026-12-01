import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";

import { AppErrorBoundary } from "@/components/anis/AppErrorBoundary";
import { ANIS_APP_VERSION, buildGreetingMessage, type ChatMessage } from "@/lib/anis-store";

function Bomb(): React.ReactNode {
  throw new Error("TEST_EXPLOSION");
}

describe("time-of-day greeting", () => {
  it("greets by time of day and addresses the owner", () => {
    const morning = new Date("2026-06-01T08:00:00");
    const afternoon = new Date("2026-06-01T14:00:00");
    const evening = new Date("2026-06-01T19:00:00");
    expect(buildGreetingMessage(morning).content).toMatch(/^Good morning, Anis sir\./);
    expect(buildGreetingMessage(afternoon).content).toMatch(/^Good afternoon, Anis sir\./);
    expect(buildGreetingMessage(evening).content).toMatch(/^Good evening, Anis sir\./);
  });

  it("keeps the stable greeting id so history replacement works", () => {
    const msg: ChatMessage = buildGreetingMessage(new Date("2026-06-01T08:00:00"));
    expect(msg.id).toBe("anis-greeting");
    expect(msg.role).toBe("assistant");
  });

  it("exposes a visible app version for stale-cache diagnosis", () => {
    expect(ANIS_APP_VERSION).toMatch(/^\d+\.\d+\.\d+$/);
  });
});

describe("AppErrorBoundary", () => {
  it("shows the recovery screen instead of a blank page when a child crashes", () => {
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    render(
      <AppErrorBoundary>
        <Bomb />
      </AppErrorBoundary>,
    );
    expect(screen.getByText(/ANIS hit a problem and stopped safely/)).toBeTruthy();
    expect(screen.getByText(/Clear cache & reload/)).toBeTruthy();
    expect(screen.getByText(/TEST_EXPLOSION/)).toBeTruthy();
    spy.mockRestore();
  });

  it("renders children normally when nothing crashes", () => {
    render(
      <AppErrorBoundary>
        <div>all-good</div>
      </AppErrorBoundary>,
    );
    expect(screen.getByText("all-good")).toBeTruthy();
  });
});
