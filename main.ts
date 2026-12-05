// Draw the Cutest Puppy — a program that draws ONE cute puppy image with
// code (shapes, pixels, procedural drawing) to /output/entry.png.
// No photo, no copied artwork, no network: every pixel comes from the
// primitives below (rotated ellipses, polygons, thick strokes) plus a
// small hand-written PNG encoder (zlib + CRC32, no dependencies).
// Design: a golden puppy face front-on — big floppy ears, oversized eyes
// with double highlights, a tan patch over one eye, pink tongue out,
// blush cheeks, red collar with a gold tag, two front paws and a little
// red ball. Warm cream backdrop so the pup pops at first glance.
import * as fs from "node:fs";
import * as zlib from "node:zlib";

const W = 1024;
const H = 1024;

type RGBA = [number, number, number, number];

const buf = new Uint8ClampedArray(W * H * 4);

function blend(x: number, y: number, c: RGBA): void {
  if (x < 0 || y < 0 || x >= W || y >= H) return;
  const i = (y * W + x) * 4;
  const a = c[3] / 255;
  buf[i] = Math.round(c[0] * a + buf[i] * (1 - a));
  buf[i + 1] = Math.round(c[1] * a + buf[i + 1] * (1 - a));
  buf[i + 2] = Math.round(c[2] * a + buf[i + 2] * (1 - a));
  buf[i + 3] = 255;
}

function fillRect(x0: number, y0: number, x1: number, y1: number, c: RGBA): void {
  for (let y = Math.max(0, Math.floor(y0)); y < Math.min(H, Math.ceil(y1)); y++) {
    for (let x = Math.max(0, Math.floor(x0)); x < Math.min(W, Math.ceil(x1)); x++) {
      blend(x, y, c);
    }
  }
}

function fillEllipse(cx: number, cy: number, rx: number, ry: number, rot: number, c: RGBA): void {
  const cos = Math.cos(rot);
  const sin = Math.sin(rot);
  const r = Math.max(rx, ry);
  for (let y = Math.floor(cy - r); y <= Math.ceil(cy + r); y++) {
    for (let x = Math.floor(cx - r); x <= Math.ceil(cx + r); x++) {
      const dx = x - cx;
      const dy = y - cy;
      const u = dx * cos + dy * sin;
      const v = -dx * sin + dy * cos;
      if ((u * u) / (rx * rx) + (v * v) / (ry * ry) <= 1) blend(x, y, c);
    }
  }
}

function fillCircle(cx: number, cy: number, r: number, c: RGBA): void {
  fillEllipse(cx, cy, r, r, 0, c);
}

function fillPolygon(pts: Array<[number, number]>, c: RGBA): void {
  let minY = H;
  let maxY = 0;
  for (const p of pts) {
    minY = Math.min(minY, p[1]);
    maxY = Math.max(maxY, p[1]);
  }
  for (let y = Math.floor(minY); y <= Math.ceil(maxY); y++) {
    const xs: Array<number> = [];
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i];
      const b = pts[(i + 1) % pts.length];
      if ((a[1] <= y && b[1] > y) || (b[1] <= y && a[1] > y)) {
        xs.push(a[0] + ((y - a[1]) / (b[1] - a[1])) * (b[0] - a[0]));
      }
    }
    xs.sort((p, q) => p - q);
    for (let k = 0; k + 1 < xs.length; k += 2) {
      for (let x = Math.ceil(xs[k]); x <= Math.floor(xs[k + 1]); x++) blend(x, y, c);
    }
  }
}

function dot(cx: number, cy: number, r: number, c: RGBA): void {
  fillCircle(cx, cy, r, c);
}

function thickLine(x0: number, y0: number, x1: number, y1: number, w: number, c: RGBA): void {
  const steps = Math.ceil(Math.hypot(x1 - x0, y1 - y0));
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    fillCircle(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t, w / 2, c);
  }
}

// Quadratic bezier stroke, stamped with circles.
function curve(x0: number, y0: number, cx: number, cy: number, x1: number, y1: number, w: number, c: RGBA): void {
  for (let i = 0; i <= 60; i++) {
    const t = i / 60;
    const mt = 1 - t;
    const x = mt * mt * x0 + 2 * mt * t * cx + t * t * x1;
    const y = mt * mt * y0 + 2 * mt * t * cy + t * t * y1;
    fillCircle(x, y, w / 2, c);
  }
}

const CREAM: RGBA = [255, 246, 232, 255];
const PEACH: RGBA = [255, 233, 210, 255];
const GLOW: RGBA = [255, 214, 170, 255];
const FUR: RGBA = [247, 217, 168, 255];
const FUR_DARK: RGBA = [232, 185, 111, 255];
const EAR: RGBA = [146, 96, 52, 255];
const EAR_INNER: RGBA = [122, 76, 40, 255];
const MUZZLE: RGBA = [255, 240, 214, 255];
const DARK: RGBA = [58, 38, 26, 255];
const NOSE: RGBA = [74, 44, 34, 255];
const PINK: RGBA = [244, 143, 160, 255];
const TONGUE: RGBA = [240, 120, 140, 255];
const BLUSH: RGBA = [244, 150, 150, 90];
const RED: RGBA = [214, 69, 65, 255];
const GOLD: RGBA = [232, 184, 74, 255];
const WHITE: RGBA = [255, 255, 255, 255];

// ---- backdrop: vertical cream gradient + warm glow + confetti dots ----
for (let y = 0; y < H; y++) {
  const t = y / H;
  const r = Math.round(CREAM[0] * (1 - t) + PEACH[0] * t);
  const g = Math.round(CREAM[1] * (1 - t) + PEACH[1] * t);
  const b = Math.round(CREAM[2] * (1 - t) + PEACH[2] * t);
  fillRect(0, y, W, y + 1, [r, g, b, 255]);
}
fillEllipse(512, 540, 430, 420, 0, [255, 222, 182, 120]);
fillEllipse(512, 540, 340, 330, 0, [255, 228, 196, 110]);
// confetti dots, deterministic pseudo-random
let seed = 7;
function rnd(): number {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
}
const DOT_COLORS: Array<RGBA> = [
  [244, 180, 180, 160],
  [180, 205, 244, 160],
  [180, 232, 190, 160],
  [244, 214, 150, 160],
];
for (let i = 0; i < 26; i++) {
  const x = 40 + rnd() * 944;
  const y = 40 + rnd() * 944;
  const r = 5 + rnd() * 9;
  // keep dots out of the face area
  if (Math.hypot(x - 512, y - 520) < 330) continue;
  fillCircle(x, y, r, DOT_COLORS[i % DOT_COLORS.length]);
}

// ---- floor shadow ----
fillEllipse(512, 950, 330, 46, 0, [120, 80, 50, 60]);

// ---- body + paws (behind head) ----
fillEllipse(512, 995, 320, 170, 0, FUR);
// darker outline ring so each paw reads as a paw, not body
for (const px of [400, 624]) {
  fillEllipse(px, 928, 88, 56, 0, FUR_DARK);
}
fillEllipse(400, 928, 82, 50, 0, FUR);
fillEllipse(624, 928, 82, 50, 0, FUR);
// toe lines
for (const px of [400, 624]) {
  for (const dx of [-26, 0, 26]) {
    thickLine(px + dx, 912, px + dx, 936, 5, FUR_DARK);
  }
}

// ---- collar + tag (tucked under the chin, meeting the body) ----
fillEllipse(512, 772, 195, 42, 0, RED);
fillCircle(512, 812, 24, GOLD);
fillCircle(512, 812, 8, [255, 246, 220, 255]);

// ---- ears (behind head) ----
fillEllipse(268, 470, 96, 190, 0.5, EAR);
fillEllipse(268, 500, 58, 130, 0.5, EAR_INNER);
fillEllipse(756, 460, 96, 185, -0.45, EAR);
fillEllipse(756, 490, 58, 126, -0.45, EAR_INNER);

// ---- head ----
fillEllipse(512, 520, 262, 232, 0, FUR);
// forehead patch over the left eye
fillEllipse(430, 420, 120, 92, -0.25, FUR_DARK);

// ---- muzzle ----
fillEllipse(512, 648, 152, 96, 0, MUZZLE);

// ---- eyes: oversized, double highlights ----
for (const ex of [420, 604]) {
  fillCircle(ex, 482, 44, DARK);
  fillCircle(ex - 15, 466, 15, WHITE);
  fillCircle(ex + 13, 496, 7, WHITE);
}
// brow tufts
fillEllipse(420, 420, 34, 12, -0.15, FUR_DARK);
fillEllipse(604, 420, 34, 12, 0.15, FUR_DARK);

// ---- blush ----
fillEllipse(356, 586, 42, 24, 0, BLUSH);
fillEllipse(668, 586, 42, 24, 0, BLUSH);

// ---- nose + mouth + tongue ----
fillPolygon(
  [
    [478, 606],
    [546, 606],
    [530, 634],
    [512, 642],
    [494, 634],
  ],
  NOSE,
);
fillCircle(500, 612, 6, [255, 255, 255, 200]);
curve(512, 642, 492, 668, 470, 660, 7, DARK);
curve(512, 642, 532, 668, 554, 660, 7, DARK);
// tongue, sticking out to the pup's left
fillEllipse(540, 700, 36, 46, 0.12, TONGUE);
thickLine(540, 668, 540, 730, 5, [214, 96, 118, 255]);

// ---- little red ball, bottom right ----
fillCircle(852, 902, 48, RED);
fillEllipse(852, 902, 48, 48, 0, [255, 255, 255, 40]);
fillCircle(836, 886, 12, WHITE);
thickLine(808, 902, 896, 902, 10, WHITE);

// ---- PNG encode (8-bit RGB, filter 0) ----
const crcTable: Array<number> = [];
for (let n = 0; n < 256; n++) {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  crcTable[n] = c >>> 0;
}
function crc32(data: Buffer): number {
  let c = 0xffffffff;
  for (let i = 0; i < data.length; i++) c = crcTable[(c ^ data[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function chunk(type: string, data: Buffer): Buffer {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const td = Buffer.concat([Buffer.from(type, "ascii"), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(td), 0);
  return Buffer.concat([len, td, crc]);
}

const raw = Buffer.alloc(H * (1 + W * 3));
for (let y = 0; y < H; y++) {
  raw[y * (1 + W * 3)] = 0;
  for (let x = 0; x < W; x++) {
    const si = (y * W + x) * 4;
    const di = y * (1 + W * 3) + 1 + x * 3;
    raw[di] = buf[si];
    raw[di + 1] = buf[si + 1];
    raw[di + 2] = buf[si + 2];
  }
}
const ihdr = Buffer.alloc(13);
ihdr.writeUInt32BE(W, 0);
ihdr.writeUInt32BE(H, 4);
ihdr[8] = 8; // bit depth
ihdr[9] = 2; // color type RGB
ihdr[10] = 0;
ihdr[11] = 0;
ihdr[12] = 0;
const png = Buffer.concat([
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
  chunk("IHDR", ihdr),
  chunk("IDAT", zlib.deflateSync(raw, { level: 9 })),
  chunk("IEND", Buffer.alloc(0)),
]);

fs.mkdirSync("/output", { recursive: true });
fs.writeFileSync("/output/entry.png", png);
console.log(`wrote /output/entry.png (${png.length} bytes, ${W}x${H})`);
if (png.length > 1_048_576) throw new Error("entry.png over the 1 MiB gate");
