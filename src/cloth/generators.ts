import type { Chart, Hex } from './model.ts';
import { make, wrap } from './chart.ts';

/** Same seed, same pattern. */
export function dice(seed: number): () => number {
  let s = seed | 0;
  return () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
type Maker = (r: () => number, w: number, h: number, colours: number) => (x: number, y: number) => number | boolean;
const TURN = Math.PI * 2, HOUND = ['11110000', '11110000', '11110000', '11110000', '11110001', '11110010', '01111100', '00111000'];
const HEART = ['.....#.....', '....###....', '...#####...', '..#######..', '.#########.', '###########', '###########', '.###...###.'];
const round = (x: number, y: number, w: number, h: number): [distance: number, angle: number] => { const X = ((x + 0.5) / w - 0.5) * 2.3, Y = ((y + 0.5) / h - 0.5) * 2.3 * Math.max(1, (h / w) * 0.75); return [Math.hypot(X, Y), Math.atan2(Y, X)]; };
/** A little square that mirrors in eight directions, like a paper snowflake. */
const folded = (n: number, r: () => number): ((a: number, b: number) => boolean) => { const g = Array.from({ length: n * n }, () => r() < 0.5); return (a, b) => g[Math.max(a, b) * n + Math.min(a, b)] ?? false; };

const MAKERS: Record<string, Maker> = {
  Flora: (r, w, h, k) => { const p = 4 + Math.floor(r() * 5), t = r() * TURN, d = 0.16 + r() * 0.16; return (x, y) => { const [q, a] = round(x, y, w, h); if (q < 0.12) return k > 2 ? 2 : 0; return q < 0.67 + d * Math.cos(p * a + t) && q > 0.19; }; },
  Star: (r, w, h) => { const p = 1 + Math.floor(r() * 3), e = 3 + r() * 6; return (x, y) => { const [q, a] = round(x, y, w, h); return q < 0.28 + 0.7 * Math.abs(Math.cos(p * 2 * a)) ** e; }; },
  Snowflake: (r, w) => { const n = Math.ceil(w / 2), g = folded(n, r); return (x, y) => { const a = Math.floor(Math.abs(x + 0.5 - w / 2)), b = Math.floor(Math.abs(wrap(y, w) + 0.5 - w / 2)); return a + b < n * 1.35 && (g(a, b) || (a === b && a < n - 2)); }; },
  Nordic: (_, w) => (x, y) => { const X = Math.abs(x + 0.5 - w / 2), Y = Math.abs(wrap(y, w) + 0.5 - w / 2), a = Math.max(X, Y), b = Math.min(X, Y), R = w / 2 - 2; if (a > R + 0.4) return (x + y) % 2; return a < R && ((a + b < R * 1.18 && Math.abs(a - 2 * b) > 0.9 && b + 0.5 < a * 0.92) || a < 1.6); },
  Tiles: (r, w) => { const s = [6, 8, 12].filter((q) => w % q === 0)[Math.floor(r() * 3)] ?? 6, n = s / 2, A = folded(n, r), B = folded(n, r); return (x, y) => ((Math.floor(x / s) + Math.floor(y / s)) % 2 ? A : B)(Math.floor(Math.abs((x % s) + 0.5 - n)), Math.floor(Math.abs((y % s) + 0.5 - n))); },
  Waves: (r, w, h) => { const a = 1 + Math.floor(r() * 3), b = 1 + Math.floor(r() * 2), c = 1.1 + r() * 2.2; return (x, y) => Math.sin((TURN * a * x) / w + Math.sin((TURN * b * y) / h) * c) > 0.1; },
  Zigzag: (r, _, __, k) => { const w = [6, 8, 12][Math.floor(r() * 3)] ?? 8, t = 2 + Math.floor(r() * 3); return (x, y) => Math.floor((y + Math.abs((x % w) - w / 2)) / t) % k; },
  Argyle: (r, W) => { const w = W / (r() > 0.5 ? 1 : 2), h = Math.round((w * 4) / 3); return (x, y) => Math.abs((x % w) + 0.5 - w / 2) / w + Math.abs((y % h) + 0.5 - h / 2) / h < 0.46; },
  Checks: (r) => { const s = [2, 3, 4, 6][Math.floor(r() * 4)] ?? 3, t = Math.max(2, Math.round((s * 4) / 3)); return (x, y) => (Math.floor(x / s) + Math.floor(y / t)) % 2; },
  Shemagh: () => (x, y) => { const a = wrap(x, 12), b = wrap(y, 12), knot = (cx: number, cy: number): boolean => { const u = wrap(a - cx + 6, 12) - 6, v = wrap(b - cy + 6, 12) - 6; return (Math.abs(u) < 3 && Math.abs(v) < 2) || (Math.abs(u) < 2 && Math.abs(v) < 3); }; return (a - b) % 12 === 0 || (a + b) % 12 === 0 || knot(0, 0) || knot(6, 6); },
  Houndstooth: () => (x, y) => HOUND[7 - (y % 8)]?.[x % 8] === '1',
  Hearts: (_, __, ___, k) => (x, y) => { const row = Math.floor(y / 11); return HEART[y % 11]?.[wrap(x + (row % 2) * 6, 12)] === '#' ? (row % 2 && k > 2 ? 2 : 1) : 0; },
  Leopard: (r, w, h, k) => {
    const near = (a: number, b: number, size: number): number => wrap(a - b + size / 2, size) - size / 2, spots: { x: number; y: number; turn: number; size: number }[] = [];
    for (let t = 0; t < 900 && spots.length < (w * h) / 34; t++) { const s = { x: r() * w, y: r() * h, turn: r() * TURN, size: 1.7 + r() * 0.8 }; if (spots.every((q) => Math.hypot(near(s.x, q.x, w), near(s.y, q.y, h)) > 5)) spots.push(s); }
    return (x, y) => { for (const s of spots) { const dx = near(x, s.x, w), dy = near(y, s.y, h) * 0.8, d = Math.hypot(dx, dy); if (d < s.size - 0.6) return k > 2 ? 2 : 0; if (d < s.size + 0.7) return wrap(Math.atan2(dy, dx) - s.turn, TURN) > 0.9; } return 0; };
  },
};
export const GENERATORS = Object.keys(MAKERS);
export function generate(name: string, seed: number, w: number, h: number, palette: Hex[]): Chart {
  const at = MAKERS[name]?.(dice(seed), w, h, palette.length);
  return make(w, h, palette, (x, y) => Number(at?.(x, y) ?? 0) % Math.max(2, palette.length));
}
