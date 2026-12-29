/** A photo as pixels, and how to pull a slanted part of it straight. */

export interface Pixels { w: number; h: number; data: Uint8ClampedArray | Float32Array }
export interface Point { x: number; y: number }
export type Corners = readonly [Point, Point, Point, Point];

const at = (p: Pixels, i: number): number => p.data[i] ?? 0;
function sample(p: Pixels, x: number, y: number, c: number): number {
  const a = Math.min(p.w - 1.001, Math.max(0, x)), b = Math.min(p.h - 1.001, Math.max(0, y)), i = Math.floor(a), j = Math.floor(b), u = a - i, v = b - j, k = (j * p.w + i) * 4 + c, d = p.w * 4;
  return (at(p, k) * (1 - u) + at(p, k + 4) * u) * (1 - v) + (at(p, k + d) * (1 - u) + at(p, k + d + 4) * u) * v;
}
/** Pulls the four marked corners into a flat rectangle, so cloth photographed at an angle comes out straight. */
export function straighten(p: Pixels, [a, b, c, d]: Corners, size: number): Pixels {
  const far = (m: Point, n: Point): number => Math.hypot(m.x - n.x, m.y - n.y), wide = (far(a, b) + far(d, c)) / 2, tall = (far(a, d) + far(b, c)) / 2, k = size / Math.max(wide, tall), w = Math.max(8, Math.round(wide * k)), h = Math.max(8, Math.round(tall * k)), data = new Float32Array(w * h * 4);
  const dx1 = b.x - c.x, dx2 = d.x - c.x, sx = a.x - b.x + c.x - d.x, dy1 = b.y - c.y, dy2 = d.y - c.y, sy = a.y - b.y + c.y - d.y, det = dx1 * dy2 - dx2 * dy1 || 1, g = (sx * dy2 - dx2 * sy) / det, q = (dx1 * sy - sx * dy1) / det;
  const n = Math.max(1, Math.min(4, Math.round(1 / k)));
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) for (let s = 0; s < n * n; s++) {
    const u = (x + ((s % n) + 0.5) / n) / w, v = (y + (Math.floor(s / n) + 0.5) / n) / h, z = g * u + q * v + 1, X = ((b.x - a.x + g * b.x) * u + (d.x - a.x + q * d.x) * v + a.x) / z - 0.5, Y = ((b.y - a.y + g * b.y) * u + (d.y - a.y + q * d.y) * v + a.y) / z - 0.5;
    for (let m = 0; m < 3; m++) { const i = (y * w + x) * 4 + m; data[i] = (data[i] ?? 0) + sample(p, X, Y, m) / (n * n); }
  }
  return { w, h, data };
}
