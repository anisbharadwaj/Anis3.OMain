// ANIS 3.0 — PC Management Center (web side).
// Read-only diagnostics map to local-bridge read-only actions; every state
// change is a proposed plan step requiring individual owner approval.

export interface DiagnosticFinding {
  id: string;
  severity: "info" | "low" | "medium" | "high" | "critical";
  area: string;
  observation: string;
  likelyCause: string;
  proposedFix: string | null;
  fixCommand: string | null;
  reversible: boolean;
  requiresApproval: boolean;
}

export interface RepairStep {
  index: number;
  description: string;
  command: string | null;
  requiresApproval: boolean;
  verification: string;
  rollback: string | null;
  state: "PENDING" | "AWAITING_APPROVAL" | "APPROVED" | "EXECUTED" | "FAILED" | "SKIPPED";
}

export interface RepairPlan {
  id: string;
  createdAt: number;
  findings: DiagnosticFinding[];
  steps: RepairStep[];
}

/** Windows Settings pages ANIS can open directly (read/navigation only). */
export const SETTINGS_PAGES: { key: string; label: string; uri: string; note: string }[] = [
  {
    key: "display",
    label: "Display",
    uri: "ms-settings:display",
    note: "Resolution, scaling, night light",
  },
  { key: "sound", label: "Sound", uri: "ms-settings:sound", note: "Output/input devices, volume" },
  { key: "bluetooth", label: "Bluetooth", uri: "ms-settings:bluetooth", note: "Paired devices" },
  { key: "wifi", label: "Wi-Fi", uri: "ms-settings:network-wifi", note: "Networks and properties" },
  {
    key: "network",
    label: "Network status",
    uri: "ms-settings:network-status",
    note: "Connectivity overview",
  },
  {
    key: "notifications",
    label: "Notifications",
    uri: "ms-settings:notifications",
    note: "Per-app notification control",
  },
  {
    key: "apps",
    label: "Installed apps",
    uri: "ms-settings:appsfeatures",
    note: "Inventory, modify, uninstall",
  },
  {
    key: "privacy",
    label: "Privacy & security",
    uri: "ms-settings:privacy",
    note: "Permission overview",
  },
  {
    key: "camera",
    label: "Camera permissions",
    uri: "ms-settings:privacy-webcam",
    note: "Which apps may use the camera",
  },
  {
    key: "microphone",
    label: "Microphone permissions",
    uri: "ms-settings:privacy-microphone",
    note: "Which apps may use the mic",
  },
  { key: "accounts", label: "Accounts", uri: "ms-settings:accounts", note: "Sign-in options" },
  {
    key: "update",
    label: "Windows Update",
    uri: "ms-settings:windowsupdate",
    note: "Updates and history",
  },
  {
    key: "accessibility",
    label: "Accessibility",
    uri: "ms-settings:easeofaccess",
    note: "Vision, hearing, interaction",
  },
  {
    key: "personalization",
    label: "Personalization",
    uri: "ms-settings:personalization",
    note: "Background, themes",
  },
  {
    key: "storage",
    label: "Storage",
    uri: "ms-settings:storagesense",
    note: "Disk usage breakdown",
  },
  {
    key: "power",
    label: "Power & battery",
    uri: "ms-settings:powersleep",
    note: "Power plans, battery usage",
  },
  {
    key: "devices",
    label: "Devices",
    uri: "ms-settings:bluetooth-and-devices",
    note: "Connected peripherals",
  },
];

export function settingsUri(key: string): string | null {
  return SETTINGS_PAGES.find((p) => p.key === key)?.uri ?? null;
}

/**
 * Turn raw read-only diagnostics into findings. Deterministic rules only —
 * no invented observations: every finding must cite the diagnostic that
 * produced it.
 */
export function diagnose(diagnostics: {
  diskFreeGb?: number;
  diskTotalGb?: number;
  internet?: boolean;
  uptimeHours?: number;
  pendingRebootHours?: number;
  startupAppCount?: number;
}): DiagnosticFinding[] {
  const findings: DiagnosticFinding[] = [];
  if (typeof diagnostics.diskFreeGb === "number" && typeof diagnostics.diskTotalGb === "number") {
    const pct = (diagnostics.diskFreeGb / Math.max(diagnostics.diskTotalGb, 1)) * 100;
    if (pct < 10) {
      findings.push({
        id: "disk-critical",
        severity: "critical",
        area: "Storage",
        observation: `Only ${diagnostics.diskFreeGb.toFixed(1)} GB free of ${diagnostics.diskTotalGb.toFixed(1)} GB (${pct.toFixed(1)}%).`,
        likelyCause: "Accumulated files, updates, or caches consuming the system drive.",
        proposedFix:
          "Open Storage settings and review what is using space. ANIS proposes; you delete.",
        fixCommand: "start ms-settings:storagesense",
        reversible: true,
        requiresApproval: true,
      });
    } else if (pct < 20) {
      findings.push({
        id: "disk-low",
        severity: "medium",
        area: "Storage",
        observation: `Free space is ${pct.toFixed(1)}% — below the comfortable 20% threshold.`,
        likelyCause: "Normal accumulation; Windows updates need headroom.",
        proposedFix: "Review large files in Storage settings.",
        fixCommand: "start ms-settings:storagesense",
        reversible: true,
        requiresApproval: true,
      });
    }
  }
  if (diagnostics.internet === false) {
    findings.push({
      id: "net-down",
      severity: "high",
      area: "Network",
      observation: "Connectivity test to 1.1.1.1:443 failed.",
      likelyCause: "Adapter down, Wi-Fi disconnected, or DNS failure.",
      proposedFix: "Open Network status to inspect the adapter state.",
      fixCommand: "start ms-settings:network-status",
      reversible: true,
      requiresApproval: true,
    });
  }
  if (typeof diagnostics.uptimeHours === "number" && diagnostics.uptimeHours > 336) {
    findings.push({
      id: "uptime-long",
      severity: "low",
      area: "System",
      observation: `Uptime is ${Math.round(diagnostics.uptimeHours)} hours (over two weeks).`,
      likelyCause: "Long uptime can mask pending updates and memory fragmentation.",
      proposedFix: "Plan a restart at a convenient time.",
      fixCommand: null,
      reversible: true,
      requiresApproval: true,
    });
  }
  if (diagnostics.internet === true && findings.length === 0) {
    findings.push({
      id: "all-clear",
      severity: "info",
      area: "System",
      observation: "Read-only checks found no issues.",
      likelyCause: "—",
      proposedFix: null,
      fixCommand: null,
      reversible: true,
      requiresApproval: false,
    });
  }
  return findings;
}

export function buildRepairPlan(findings: DiagnosticFinding[]): RepairPlan {
  const steps: RepairStep[] = findings
    .filter((f) => f.proposedFix && f.fixCommand)
    .map((f, i) => ({
      index: i + 1,
      description: f.proposedFix as string,
      command: f.fixCommand,
      requiresApproval: true,
      verification:
        "Re-run the read-only diagnostic for this area and confirm the observation cleared.",
      rollback: f.reversible
        ? "Settings pages opened are non-destructive; close them to undo."
        : null,
      state: "PENDING",
    }));
  return { id: `repair-${Date.now()}`, createdAt: Date.now(), findings, steps };
}

export function approveStep(plan: RepairPlan, index: number): void {
  const step = plan.steps.find((s) => s.index === index);
  if (!step) throw new Error("STEP_NOT_FOUND");
  if (step.state !== "PENDING" && step.state !== "AWAITING_APPROVAL")
    throw new Error("STEP_NOT_PENDING");
  step.state = "APPROVED";
}

export function completeStep(plan: RepairPlan, index: number, ok: boolean): void {
  const step = plan.steps.find((s) => s.index === index);
  if (!step) throw new Error("STEP_NOT_FOUND");
  if (step.state !== "APPROVED") throw new Error("STEP_NOT_APPROVED");
  step.state = ok ? "EXECUTED" : "FAILED";
}

export interface AppInventoryEntry {
  name: string;
  version: string | null;
  path: string | null;
  installed: boolean;
}

export function summarizeInventory(entries: AppInventoryEntry[]): {
  total: number;
  withVersion: number;
  missingPath: number;
} {
  return {
    total: entries.length,
    withVersion: entries.filter((e) => e.version).length,
    missingPath: entries.filter((e) => !e.path).length,
  };
}
