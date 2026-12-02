import { describe, expect, it } from "vitest";

import { ANIS_APP_VERSION as STORE_VERSION } from "@/lib/anis-store";
import { ANIS_APP_VERSION } from "@/lib/anis/version";

describe("ANIS_APP_VERSION", () => {
  it("keeps the standalone version module and the client store in sync", () => {
    expect(ANIS_APP_VERSION).toBe(STORE_VERSION);
    expect(ANIS_APP_VERSION).toMatch(/^\d+\.\d+\.\d+$/);
    expect(ANIS_APP_VERSION).toBe("3.3.1");
  });
});
