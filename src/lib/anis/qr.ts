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
