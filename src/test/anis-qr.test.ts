// Tests for the offline QR pairing encoder.

import { extractPrivateIpv4, lanOrigin, makeQrMatrix, pairingPayload } from "@/lib/anis/qr";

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

describe("LAN address resolution", () => {
  it("extracts a private IPv4 from ICE candidate strings", () => {
    expect(
      extractPrivateIpv4([
        "candidate:842163049 1 udp 1677729535 192.168.1.42 52345 typ srflx",
        "candidate:1 1 udp 2122260223 10.0.0.7 45123 typ host",
      ]),
    ).toBe("192.168.1.42");
    expect(extractPrivateIpv4(["candidate:1 1 udp 2122260223 172.16.9.200 45123 typ host"])).toBe(
      "172.16.9.200",
    );
    expect(extractPrivateIpv4(["candidate:1 1 udp 2122260223 172.31.255.1 45123 typ host"])).toBe(
      "172.31.255.1",
    );
  });

  it("skips mDNS-obfuscated candidates and public IPs", () => {
    expect(
      extractPrivateIpv4([
        "candidate:1 1 udp 2122260223 a1b2c3d4-e5f6.local 45123 typ host",
        "candidate:2 1 udp 1677729535 8.8.8.8 52345 typ srflx",
      ]),
    ).toBeNull();
    expect(
      extractPrivateIpv4(["candidate:1 1 udp 2122260223 203.0.113.9 45123 typ host"]),
    ).toBeNull();
    expect(extractPrivateIpv4([])).toBeNull();
  });

  it("builds a phone-reachable LAN origin", () => {
    expect(lanOrigin("192.168.1.5", "8080")).toBe("http://192.168.1.5:8080");
    expect(lanOrigin(" 10.0.0.7 ", "")).toBe("http://10.0.0.7:80");
  });
});
