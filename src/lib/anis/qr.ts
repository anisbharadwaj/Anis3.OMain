// ANIS 3.0 — Offline QR encoding for phone pairing.
// Wraps qrcode-generator (MIT, Kazuhiko Arase) — fully local, no network.
// The payload is the LAN companion URL plus the single-use pairing code;
// it never contains a password or reusable key.

import qrcode from "qrcode-generator";

export interface QrMatrix {
  size: number;
  dark: (row: number, col: number) => boolean;
}

export function pairingPayload(desktopOrigin: string, pairingCode: string): string {
  const origin = desktopOrigin.replace(/\/+$/, "");
  return `${origin}/companion?code=${encodeURIComponent(pairingCode)}`;
}

/** Builds the QR matrix at the smallest auto-selected QR version. */
export function makeQrMatrix(
  text: string,
  errorCorrectionLevel: "L" | "M" | "Q" | "H" = "M",
): QrMatrix {
  if (!text) throw new Error("QR_PAYLOAD_EMPTY");
  const qr = qrcode(0, errorCorrectionLevel);
  qr.addData(text);
  qr.make();
  const size = qr.getModuleCount();
  return { size, dark: (row, col) => qr.isDark(row, col) };
}

/** Draws the matrix onto a 2D canvas with a quiet zone. Returns the module count. */
export function drawQrToCanvas(
  canvas: HTMLCanvasElement,
  matrix: QrMatrix,
  px: number,
  quietModules = 4,
): number {
  const modules = matrix.size + quietModules * 2;
  const scale = Math.max(1, Math.floor(px / modules));
  const side = scale * modules;
  canvas.width = side;
  canvas.height = side;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("CANVAS_2D_UNAVAILABLE");
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, side, side);
  ctx.fillStyle = "#0b1020";
  for (let r = 0; r < matrix.size; r++) {
    for (let c = 0; c < matrix.size; c++) {
      if (matrix.dark(r, c)) {
        ctx.fillRect((c + quietModules) * scale, (r + quietModules) * scale, scale, scale);
      }
    }
  }
  return modules;
}

// ---------------------------------------------------------------------------
// LAN address resolution — the QR must NOT contain "localhost": on the phone
// that address means the phone itself. The phone needs the PC's LAN IPv4.
// ---------------------------------------------------------------------------

export const PRIVATE_IPV4_RE =
  /^(?:10\.(?:\d{1,3}\.){2}\d{1,3}|192\.168\.\d{1,3}\.\d{1,3}|172\.(?:1[6-9]|2\d|3[01])\.\d{1,3}\.\d{1,3})$/;

/**
 * Picks the first private LAN IPv4 from raw ICE candidate strings.
 * mDNS-obfuscated candidates ("...xxxx.local") contain no IPv4 and are
 * skipped automatically.
 */
export function extractPrivateIpv4(candidates: string[]): string | null {
  for (const raw of candidates) {
    const m = raw.match(/(\d{1,3}(?:\.\d{1,3}){3})/);
    const ip = m?.[1];
    if (ip && PRIVATE_IPV4_RE.test(ip)) return ip;
  }
  return null;
}

/**
 * Best-effort LAN IP auto-detection via a WebRTC ICE probe. Browsers may
 * return mDNS names instead of real IPs (Chrome/Edge over http), in which
 * case this resolves to null and the UI falls back to manual IP entry.
 */
export async function detectLanIpv4(timeoutMs = 2500): Promise<string | null> {
  if (typeof RTCPeerConnection === "undefined") return null;
  const ips = new Set<string>();
  let pc: RTCPeerConnection | null = null;
  try {
    pc = new RTCPeerConnection({ iceServers: [] });
    pc.createDataChannel("anis-lan-probe");
  } catch {
    return null;
  }
  const conn = pc;
  return new Promise<string | null>((resolve) => {
    let settled = false;
    const finish = (value: string | null) => {
      if (settled) return;
      settled = true;
      try {
        conn.close();
      } catch {
        /* already closed */
      }
      resolve(value);
    };
    const timer = setTimeout(() => finish(extractPrivateIpv4([...ips])), timeoutMs);
    conn.onicecandidate = (e) => {
      if (!e.candidate) {
        clearTimeout(timer);
        finish(extractPrivateIpv4([...ips]));
        return;
      }
      ips.add(e.candidate.candidate);
    };
    conn
      .createOffer()
      .then((offer) => conn.setLocalDescription(offer))
      .catch(() => {
        clearTimeout(timer);
        finish(extractPrivateIpv4([...ips]));
      });
  });
}

/** Builds the phone-reachable origin for a given LAN IP and server port. */
export function lanOrigin(ip: string, port: string): string {
  const clean = ip.trim();
  const p = port.trim() || "80";
  return `http://${clean}:${p}`;
}
