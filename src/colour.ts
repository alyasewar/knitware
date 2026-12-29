/** Colour as the eye measures it (CIE Lab), and groups of alike colours. */
export type Lab = readonly [light: number, a: number, b: number];
const line = Float64Array.from({ length: 256 }, (_, i) => { const c = i / 255; return c > 0.04045 ? ((c + 0.055) / 1.055) ** 2.4 : c / 12.92; });
const root = (v: number): number => (v > 0.008856 ? Math.cbrt(v) : 7.787 * v + 16 / 116), byte = (v: number): number => Math.min(255, Math.max(0, Math.round(v)));
export function lab(r: number, g: number, b: number): Lab {
  const R = line[byte(r)] ?? 0, G = line[byte(g)] ?? 0, B = line[byte(b)] ?? 0, x = root((0.4124 * R + 0.3576 * G + 0.1805 * B) / 0.9505), y = root(0.2126 * R + 0.7152 * G + 0.0722 * B), z = root((0.0193 * R + 0.1192 * G + 0.9505 * B) / 1.089);
  return [116 * y - 16, 500 * (x - y), 200 * (y - z)];
}
/** Squared distance. Light and shadow move lightness far more than hue, so lightness counts a little less. */
export const gap = (p: Lab, q: Lab): number => ((p[0] - q[0]) * 0.8) ** 2 + (p[1] - q[1]) ** 2 + (p[2] - q[2]) ** 2;
export const nearest = (v: Lab, to: readonly Lab[]): number => { let best = 0, d = Infinity; to.forEach((c, i) => { const e = gap(v, c); if (e < d) { d = e; best = i; } }); return best; };
const mean = (l: readonly Lab[]): Lab => { let a = 0, b = 0, c = 0; for (const v of l) { a += v[0]; b += v[1]; c += v[2]; } return [a / l.length, b / l.length, c / l.length]; };

/** k groups, started far apart so a rare colour gets its own. `spread` is how far the average member is from its middle. */
export function groups(all: readonly Lab[], k: number): { middles: Lab[]; spread: number } {
  const some = all.filter((_, i) => i % Math.max(1, Math.floor(all.length / 3000)) === 0), far = (from: Lab[]): Lab => { const d = some.map((v) => ({ v, d: Math.min(...from.map((c) => gap(v, c))) })).sort((p, q) => q.d - p.d); return d[Math.floor(d.length * 0.015)]?.v ?? [50, 0, 0]; };
  let middles = [far([mean(some)])]; while (middles.length < k) middles.push(far(middles));
  for (let t = 0; t < 16; t++) { const own = some.map((v) => nearest(v, middles)); middles = middles.map((c, i) => { const l = some.filter((_, j) => own[j] === i); return l.length ? mean(l) : c; }); }
  return { middles, spread: some.reduce((s, v) => s + gap(v, middles[nearest(v, middles)] ?? v), 0) / some.length };
}
/** How far c is from the straight line between p and q, when it lies somewhere in the middle of it. */
function between(c: Lab, p: Lab, q: Lab): number { const d = gap(p, q) || 1, t = (0.64 * (c[0] - p[0]) * (q[0] - p[0]) + (c[1] - p[1]) * (q[1] - p[1]) + (c[2] - p[2]) * (q[2] - p[2])) / d; return t < 0.15 || t > 0.85 ? Infinity : gap(c, [p[0] + t * (q[0] - p[0]), p[1] + t * (q[1] - p[1]), p[2] + t * (q[2] - p[2])]); }
/**
 * How many yarns there are, in rows of `w` stitches. One more counts when it is clearly another colour. Where two yarns meet, a photo shows a mix of both:
 * such a colour lies between two others and its stitches are never side by side, so it is no yarn.
 */
export function howMany(all: readonly Lab[], w: number, most = 6): number {
  for (let n = 3; n <= most; n++) {
    const m = groups(all, n).middles, own = all.map((v) => nearest(v, m));
    const real = m.every((c, i) => {
      if (m.some((q, j) => j !== i && gap(c, q) < 92)) return false; let count = 0, same = 0, sides = 0;
      own.forEach((o, k) => { if (o !== i) return; count++; for (const [q, ok] of [[k + 1, k % w < w - 1], [k + w, true], [k - 1, k % w > 0], [k - w, true]] as const) if (ok && own[q] !== undefined) { sides++; if (own[q] === i) same++; } });
      if (count < all.length * 0.012) return false; const mix = Math.min(Infinity, ...m.flatMap((p, a) => m.slice(a + 1).map((q, b) => (a === i || a + 1 + b === i ? Infinity : between(c, p, q))))), together = same / Math.max(1, sides);
      return mix > 50 || together > 0.5 || (mix > 24 && together > 0.2);
    });
    if (!real) return n - 1;
  }
  return most;
}
