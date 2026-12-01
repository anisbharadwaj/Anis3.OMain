// Generates the PWA install icons (192/512) so the browser install prompt
// works directly from the Install button.
import { deflateSync } from "node:zlib";
import { writeFileSync } from "node:fs";

const CRC_TABLE = (() => {
  const t = new Int32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c;
  }
  return t;
})();

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const out = Buffer.alloc(8 + data.length + 4);
  out.writeUInt32BE(data.length, 0);
  out.write(type, 4, "ascii");
  data.copy(out, 8);
  out.writeUInt32BE(crc32(out.subarray(4, 8 + data.length)), 8 + data.length);
  return out;
}

function png(size, pixels) {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  const raw = Buffer.alloc((size * 4 + 1) * size);
  for (let y = 0; y < size; y++) {
    raw[y * (size * 4 + 1)] = 0;
    pixels.copy(raw, y * (size * 4 + 1) + 1, y * size * 4, (y + 1) * size * 4);
  }
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk("IHDR", ihdr),
    chunk("IDAT", deflateSync(raw, { level: 9 })),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

function drawIcon(size) {
  const px = Buffer.alloc(size * size * 4);
  const c = size / 2;
  const r = size / 2;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const dx = (x - c) / r;
      const dy = (y - c) / r;
      const d = Math.hypot(dx, dy);
      let cr = 3, cg = 8, cb = 18, a = 255;
      // violet -> cyan orb gradient
      if (d < 0.72) {
        const t = Math.min(1, d / 0.72);
        cr = Math.round(124 + (34 - 124) * t);
        cg = Math.round(58 + 216 * t);
        cb = Math.round(246 + 245 * t * 0.0);
        cb = Math.round(246 - (246 - 245) * t * 0.2);
        // simple mix: inner violet (124,58,246) -> outer cyan (34,216,245)
        cr = Math.round(124 + (34 - 124) * t);
        cg = Math.round(58 + (216 - 58) * t);
        cb = Math.round(246 + (245 - 246) * t);
        const edge = Math.max(0, 1 - Math.abs(d - 0.7) * 14);
        cr = Math.min(255, cr + edge * 160);
        cg = Math.min(255, cg + edge * 200);
        cb = Math.min(255, cb + edge * 220);
        if (d > 0.7) a = Math.round(255 * Math.max(0, 1 - (d - 0.7) * 20));
      }
      // cyan outer ring
      const ring = Math.abs(d - 0.8);
      if (ring < 0.035) {
        cr = 103; cg = 232; cb = 249; a = 255;
      } else if (d > 0.72 && ring < 0.12) {
        a = Math.round(255 * Math.max(0, 1 - ring / 0.12) * 0.5);
        cr = 34; cg = 211; cb = 238;
      }
      const i = (y * size + x) * 4;
      px[i] = cr; px[i + 1] = cg; px[i + 2] = cb; px[i + 3] = a;
    }
  }
  return png(size, px);
}

writeFileSync("public/icon-192.png", drawIcon(192));
writeFileSync("public/icon-512.png", drawIcon(512));
console.log("icons written");
