// Diagnostic render test: mounts the Settings panel and verifies that the
// "API Keys & Doctor" tab actually renders the key-add UI.

import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { SettingsSecurityPanel } from "@/components/anis/SettingsSecurityPanel";
import { DEFAULT_SETTINGS } from "@/lib/anis-store";

describe("settings API keys tab renders", () => {
  const base = {
    settings: DEFAULT_SETTINGS,
    approvals: [],
    onChangeSettings: () => {},
    onResolveApproval: () => {},
    onCreateDryRunApproval: () => {},
    onOpenEyeLockSetup: () => {},
  } as unknown as Parameters<typeof SettingsSecurityPanel>[0];

  it("shows the key input and activate button on the providers tab", async () => {
    render(<SettingsSecurityPanel {...base} />);
    fireEvent.click(screen.getByRole("button", { name: "API Keys & Doctor" }));
    await waitFor(() => {
      expect(screen.getByPlaceholderText("Paste a new Gemini key…")).toBeTruthy();
    });
    expect(screen.getByRole("button", { name: /ADD & ACTIVATE KEY/i })).toBeTruthy();
    expect(screen.getByText(/OLLAMA — LOCAL MODELS/i)).toBeTruthy();
  });

  it("auto-opens the key screen when Gemini is not verified (no click needed)", async () => {
    render(<SettingsSecurityPanel {...base} />);
    await waitFor(
      () => {
        expect(screen.getByPlaceholderText("Paste a new Gemini key…")).toBeTruthy();
      },
      { timeout: 3000 },
    );
    expect(screen.getByRole("button", { name: /ADD & ACTIVATE KEY/i })).toBeTruthy();
    expect(screen.getByRole("button", { name: /GEMINI IS NOT ACTIVE/i })).toBeTruthy();
  });

  it("shows the self-check card on load", () => {
    render(<SettingsSecurityPanel {...base} />);
    expect(screen.queryByText(/SELF-CHECK — RUNNING VERSION/i)).toBeTruthy();
  });
});
