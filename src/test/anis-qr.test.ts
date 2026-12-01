// Tests for the offline QR pairing encoder.

import { makeQrMatrix, pairingPayload } from "@/lib/anis/qr";

describe("qr pairing", () => {
  it("builds a companion URL with the single-use code", () => {
    expect(pairingPayload("http://192.168.1.5:8080/", "123456")).toBe(
      "http://192.168.1.5:8080/companion?code=123456",
    );
  });

  it("encodes the payload into a valid matrix with finder patterns", () => {
    const m = makeQrMatrix(pairingPayload("http://192.168.1.5:8080", "123456"));
    expect(m.size).toBeGreaterThanOrEqual(21);
    expect(m.size % 4).toBe(1); // QR module counts are 21 + 4k
    // The three finder-pattern corners must be dark.
    expect(m.dark(0, 0)).toBe(true);
    expect(m.dark(6, 0)).toBe(true);
    expect(m.dark(0, 6)).toBe(true);
    expect(m.dark(0, m.size - 1)).toBe(true);
    expect(m.dark(6, m.size - 1)).toBe(true);
    expect(m.dark(m.size - 1, 0)).toBe(true);
  });

  it("is deterministic and rejects empty payloads", () => {
    const a = makeQrMatrix("anis-test-payload");
    const b = makeQrMatrix("anis-test-payload");
    expect(a.size).toBe(b.size);
    let equal = true;
    for (let r = 0; r < a.size && equal; r++) {
      for (let c = 0; c < a.size; c++) {
        if (a.dark(r, c) !== b.dark(r, c)) {
          equal = false;
          break;
        }
      }
    }
    expect(equal).toBe(true);
    expect(() => makeQrMatrix("")).toThrow("QR_PAYLOAD_EMPTY");
  });
});
