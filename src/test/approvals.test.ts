import { describe, expect, it } from "vitest";

import {
  APPROVAL_TTL_MS,
  canonicalParams,
  checkApproval,
  consumeApproval,
  describeApproval,
  issueApproval,
  listApprovals,
  type ApprovalRecord,
} from "@/lib/anis/approvals";

function request(overrides: Partial<Parameters<typeof issueApproval>[0]> = {}) {
  return {
    owner: "owner",
    deviceId: "local-desktop",
    taskId: "task_1",
    action: "file.delete",
    params: { path: "C:/Users/me/doc.pdf" },
    summary: "Delete doc.pdf",
    target: "C:/Users/me/doc.pdf",
    risks: ["The file is removed from its folder."],
    dataLeavesDevice: false,
    expectedResult: "The file is gone.",
    irreversible: true,
    ...overrides,
  };
}

describe("server-issued approvals", () => {
  it("binds an approval to the exact action and parameters", () => {
    const record = issueApproval(request(), 1000);
    const ok = checkApproval(
      record,
      {
        action: "file.delete",
        params: { path: "C:/Users/me/doc.pdf" },
        deviceId: "local-desktop",
        taskId: "task_1",
      },
      1001,
    );
    expect(ok.ok).toBe(true);
  });

  it("rejects a client-supplied approval of a different action", () => {
    const record = issueApproval(request(), 1000);
    const check = checkApproval(
      record,
      {
        action: "power.shutdown",
        params: { path: "C:/Users/me/doc.pdf" },
        deviceId: "local-desktop",
        taskId: "task_1",
      },
      1001,
    );
    expect(check).toEqual({ ok: false, reason: "APPROVAL_ACTION_MISMATCH" });
  });

  it("rejects altered parameters", () => {
    const record = issueApproval(request(), 1000);
    const check = checkApproval(
      record,
      {
        action: "file.delete",
        params: { path: "C:/Users/me/OTHER.pdf" },
        deviceId: "local-desktop",
        taskId: "task_1",
      },
      1001,
    );
    expect(check).toEqual({ ok: false, reason: "APPROVAL_PARAMS_MISMATCH" });
  });

  it("rejects a different device and a different task", () => {
    const record = issueApproval(request(), 1000);
    expect(
      checkApproval(record, {
        action: "file.delete",
        params: { path: "C:/Users/me/doc.pdf" },
        deviceId: "other-phone",
        taskId: "task_1",
      }, 1001),
    ).toEqual({ ok: false, reason: "APPROVAL_DEVICE_MISMATCH" });
    expect(
      checkApproval(record, {
        action: "file.delete",
        params: { path: "C:/Users/me/doc.pdf" },
        deviceId: "local-desktop",
        taskId: "task_9",
      }, 1001),
    ).toEqual({ ok: false, reason: "APPROVAL_TASK_MISMATCH" });
  });

  it("expires after the TTL", () => {
    const record = issueApproval(request(), 1000);
    const check = checkApproval(
      record,
      {
        action: "file.delete",
        params: { path: "C:/Users/me/doc.pdf" },
        deviceId: "local-desktop",
        taskId: "task_1",
      },
      1000 + APPROVAL_TTL_MS + 1,
    );
    expect(check).toEqual({ ok: false, reason: "APPROVAL_EXPIRED" });
  });

  it("consumes atomically — a replay always fails", () => {
    const store = new Map<string, ApprovalRecord>();
    const record = issueApproval(request(), 1000);
    store.set(record.id, record);
    const expected = {
      action: "file.delete",
      params: { path: "C:/Users/me/doc.pdf" },
      deviceId: "local-desktop",
      taskId: "task_1",
    };
    expect(consumeApproval(store, record.id, expected, 1001).ok).toBe(true);
    expect(consumeApproval(store, record.id, expected, 1002)).toEqual({
      ok: false,
      reason: "APPROVAL_ALREADY_CONSUMED",
    });
  });

  it("fails closed when no approval exists at all", () => {
    const store = new Map<string, ApprovalRecord>();
    expect(
      consumeApproval(store, "apr_missing", {
        action: "file.delete",
        params: {},
        deviceId: "local-desktop",
        taskId: null,
      }),
    ).toEqual({ ok: false, reason: "APPROVAL_NOT_FOUND" });
  });

  it("canonicalises parameters independently of key order", () => {
    expect(canonicalParams({ b: 1, a: 2 })).toBe(canonicalParams({ a: 2, b: 1 }));
    expect(canonicalParams({ a: { z: 1, y: 2 } })).toBe('{"a":{"y":2,"z":1}}');
  });

  it("describes what the owner is approving", () => {
    const record = issueApproval(request(), 1000);
    const described = describeApproval(record);
    expect(described.headline).toBe("Delete doc.pdf");
    expect(described.detailLines.join(" ")).toContain("file.delete");
    expect(described.warning).toMatch(/cannot be undone/);
  });

  it("lists approvals newest first", () => {
    const store = new Map<string, ApprovalRecord>();
    const a = issueApproval(request({ action: "a" }), 1000);
    const b = issueApproval(request({ action: "b" }), 2000);
    store.set(a.id, a);
    store.set(b.id, b);
    expect(listApprovals(store)[0]?.id).toBe(b.id);
  });
});
