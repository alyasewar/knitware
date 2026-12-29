/** Reads a chart somebody already drew: filled squares, crosses, rings, or the dots of a punch card. */
import { groups, howMany, lab, nearest, type Lab } from './colour.ts';
import type { Flat } from './knitted.ts';
import type { Pixels } from './photo.ts';

const N = 7;
/** One look at a square: its colour, and where the ink is. */
interface Look { colour: Lab; rgb: [number, number, number]; ink: Float32Array }
function looks(p: Pixels, g: Squares): Look[] {
  const get = (x: number, y: number, c: number): number => p.data[(Math.min(p.h - 1, Math.max(0, Math.round(y))) * p.w + Math.min(p.w - 1, Math.max(0, Math.round(x)))) * 4 + c] ?? 0;
  return Array.from({ length: g.across * g.up }, (_, n) => {
    const X = n % g.across, Y = Math.floor(n / g.across), my = ((g.y(Y, 0.5) + g.y(Y + 1, 0.5)) / 2) / p.h, mx = ((g.x(X, 0.5) + g.x(X + 1, 0.5)) / 2) / p.w, x0 = g.x(X, my), x1 = g.x(X + 1, my), y0 = g.y(Y, mx), y1 = g.y(Y + 1, mx);
    const dots = Array.from({ length: N * N }, (_, m) => { const u = 0.16 + (0.68 * ((m % N) + 0.5)) / N, v = 0.16 + (0.68 * (Math.floor(m / N) + 0.5)) / N; return [0, 1, 2].map((c) => get(x0 + (x1 - x0) * u, y0 + (y1 - y0) * v, c)) as [number, number, number]; });
    const rgb = [0, 1, 2].map((c) => dots.map((d) => d[c] ?? 0).sort((q, r) => q - r)[Math.floor(N * N * 0.6)] ?? 0) as [number, number, number], light = Math.max(40, (rgb[0] + rgb[1] + rgb[2]) / 3), raw = dots.map((d) => Math.max(0, 1 - (d[0] + d[1] + d[2]) / 3 / light));
    // A mark is never drawn exactly in the middle, so the ink is spread a little.
    const ink = Float32Array.from(raw, (_, m) => { let s = 0, k = 0; for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const x = (m % N) + i, y = Math.floor(m / N) + j; if (x >= 0 && y >= 0 && x < N && y < N) { s += raw[y * N + x] ?? 0; k++; } } return s / k; });
    return { colour: lab(...rgb), rgb, ink };
  });
}
/** How different two marks are, from 0 to about 1, wherever in their square they were drawn. */
function apart(a: Float32Array, b: Float32Array): number {
  let least = Infinity; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
    let d = 0, all = 0; for (let y = Math.max(0, -dy); y < Math.min(N, N - dy); y++) for (let x = Math.max(0, -dx); x < Math.min(N, N - dx); x++) { const p = a[y * N + x] ?? 0, q = b[(y + dy) * N + x + dx] ?? 0; d += (p - q) ** 2; all += p * p + q * q; }
    least = Math.min(least, d / (all + 0.5));
  }
  return least;
}
/** Marks that look alike belong together: blank, cross, ring. */
function marks(l: Look[]): number[] {
  let kinds: { ink: Float32Array; n: number }[] = [];
  const mix = (a: { ink: Float32Array; n: number }, b: { ink: Float32Array; n: number }): { ink: Float32Array; n: number } => ({ ink: a.ink.map((v, i) => (v * a.n + (b.ink[i] ?? 0) * b.n) / (a.n + b.n)), n: a.n + b.n });
  for (const v of l) { let b = -1, d = 0.16; kinds.forEach((k, i) => { const e = apart(k.ink, v.ink); if (e < d) { d = e; b = i; } }); const k = kinds[b]; if (k) kinds[b] = mix(k, { ink: v.ink, n: 1 }); else kinds.push({ ink: v.ink, n: 1 }); }
  const few = Math.max(1, l.length * 0.01); kinds = kinds.filter((k) => k.n > few).sort((a, b) => b.n - a.n);
  for (let i = 0; i < kinds.length; i++) for (let j = kinds.length - 1; j > i; j--) { const a = kinds[i], b = kinds[j]; if (a && b && apart(a.ink, b.ink) < 0.1) { kinds[i] = mix(a, b); kinds.splice(j, 1); } }
  kinds.splice(5); return l.map((v) => kinds.reduce((b, k, i) => (apart(k.ink, v.ink) < apart(kinds[b]?.ink ?? k.ink, v.ink) ? i : b), 0));
}
/** The yarns for a chart that only has black marks. */
const YARNS: [number, number, number][] = [[239, 231, 211], [43, 58, 85], [178, 58, 46], [214, 158, 60], [94, 122, 92]];
export function readDrawn(p: Pixels, g: Squares, colours = 0): Flat {
  const { across, up } = g, l = looks(p, g);
  if (g.dots || g.ruled < 0.7) { const dark = l.map((v): Lab => [(100 * v.ink.reduce((s, q) => s + q, 0)) / v.ink.length - v.colour[0], 0, 0]), { middles: m } = groups(dark, 2), hole = (m[0]?.[0] ?? 0) > (m[1]?.[0] ?? 0) ? 0 : 1; return { w: across, h: up, cells: dark.map((v) => (nearest(v, m) === hole ? 1 : 0)), palette: YARNS.slice(0, 2) }; }
  const cells = l.map((v) => v.colour), n = colours || howMany(cells, across), { middles } = groups(cells, n), own = cells.map((c) => nearest(c, middles)), used = [...new Set(own)].map((i) => middles[i]).filter((c) => c !== undefined);
  // Colour means coloured squares. Grey and black only means marks on paper.
  const inked = used.some((c) => Math.hypot(c[1] - (used[0]?.[1] ?? 0), c[2] - (used[0]?.[2] ?? 0)) > 14), signs = marks(l);
  if (!inked) return { w: across, h: up, cells: signs, palette: YARNS.slice(0, Math.max(2, ...signs.map((v) => v + 1))) };
  // In a coloured chart a mark on an uncoloured square is one more yarn.
  const paper = own.reduce((b, o) => ((middles[o]?.[0] ?? 0) > (middles[b]?.[0] ?? 0) ? o : b), 0), blank = signs.filter((_, i) => own[i] === paper).sort((a, b) => a - b), plain = blank.length ? blank.reduce((b, v) => (blank.filter((q) => q === v).length > blank.filter((q) => q === b).length ? v : b), blank[0] ?? 0) : 0;
  const palette = middles.map((_, i) => { const m = l.filter((_, j) => own[j] === i); return [0, 1, 2].map((c) => m.map((v) => v.rgb[c] ?? 0).sort((q, r) => q - r)[m.length >> 1] ?? 0) as [number, number, number]; }), extra = new Map<number, number>();
  for (const k of new Set(blank)) if (!colours && k !== plain && blank.filter((v) => v === k).length > l.length * 0.015) { extra.set(k, palette.length); palette.push(YARNS[extra.size] ?? [90, 90, 90]); }
  return { w: across, h: up, palette, cells: own.map((o, i) => (o === paper ? extra.get(signs[i] ?? 0) ?? o : o)) };
}

/** `x(3, 0.5)` is where the line left of the fourth square is, half way down the picture. */
export interface Squares { /** How much of the lines is really there, from 0 to 1. */ ruled: number; /** A punch card: dots, and no lines. */ dots: boolean; across: number; up: number; x: (n: number, down: number) => number; y: (n: number, along: number) => number; /** How regular the lines are: above 0.3 it is surely a chart. */ sure: number }
const BANDS = 5;
interface Side { count: number; at: (n: number, along: number) => number; sure: number; size: number; dotted: boolean; ruled: number }
/** How big the squares are along one side, and where every line runs. A scanned page is never quite straight, so lines are followed in a few bands. */
function side(p: Pixels, wide: boolean, given = 0, most = Infinity): Side {
  const size = wide ? p.w : p.h, other = wide ? p.h : p.w, light = (i: number, j: number): number => { const k = (wide ? j * p.w + i : i * p.w + j) * 4; return ((p.data[k] ?? 0) + (p.data[k + 1] ?? 0) + (p.data[k + 2] ?? 0)) / 3; }, near = Math.max(4, Math.round(size / 30));
  // Only what is fine counts: big dark shapes say nothing about the squares.
  const fine = (from: number, to: number): Float64Array => { const d = new Float64Array(size), sum = new Float64Array(size + 1); for (let i = 0; i < size; i++) { for (let j = from; j < to; j++) d[i] = (d[i] ?? 0) - light(i, j) / (to - from); sum[i + 1] = (sum[i] ?? 0) + (d[i] ?? 0); } return d.map((v, i) => { const a = Math.max(0, i - near), b = Math.min(size, i + near + 1); return v - ((sum[b] ?? 0) - (sum[a] ?? 0)) / (b - a); }); };
  const e = fine(0, other), power = e.reduce((s, v) => s + v * v, 0) / size || 1, between = (v: Float64Array, x: number): number => { const a = Math.floor(x); return a < 0 || a >= size - 1 ? 0 : (v[a] ?? 0) * (1 - x + a) + (v[a + 1] ?? 0) * (x - a); };
  const like = (lag: number): number => { let s = 0, n = 0; for (let i = 0; i + lag < size - 1; i++) { s += (e[i] ?? 0) * between(e, i + lag); n++; } return n ? s / n / power : 0; };
  const lags = Array.from({ length: Math.max(1, Math.floor((Math.min(most, size / 3) - 4) * 10)) }, (_, i) => { const lag = 4 + i / 10, n = Math.min(6, Math.floor((size * 0.7) / lag)); let s = 0; for (let k = 1; k <= n; k++) s += like(lag * k) - like(lag * (k - 0.5)); return { lag, s: s / n / 2 }; }), top = Math.max(...lags.map((l) => l.s));
  // Two or five squares together repeat just as well, so the smallest good size wins.
  const first = lags.findIndex((l) => l.s > top * 0.88), start = lags.slice(first, first + Math.max(4, Math.round((lags[first]?.lag ?? 4) * 2))).reduce((a, b) => (b.s > a.s ? b : a), lags[first] ?? { lag: 10, s: 0 }); let lag = given ? size / given : start.lag;
  if (!given) for (let n = 2; n * lag < size * 0.85; n++) { let best = { v: -9, l: lag * n }; for (let l = n * lag - 1.4; l <= n * lag + 1.4; l += 0.2) { const v = like(l); if (v > best.v) best = { v, l }; } if (best.v < 0.1) break; lag = best.l / n; }
  let from = { s: -Infinity, o: 0 }; for (let o = 0; o < lag; o += 0.25) { let s = 0, n = 0; for (let x = o; x < size - 1; x += lag) { s += between(e, x); n++; } if (s / n > from.s) from = { s: s / n, o }; }
  // A line is dark all along; the dots of a punch card are not, and there the dark places are the middles.
  let full = 0, seen = 0; for (let x = from.o; x < size - 1; x += lag) { const i = Math.round(x), l = Array.from({ length: Math.min(300, other) }, (_, j) => { const J = Math.floor((j * other) / Math.min(300, other)); return Math.min(light(Math.max(0, i - 1), J), light(i, J), light(Math.min(size - 1, i + 1), J)); }), half = Math.round(x + lag / 2), m = Array.from({ length: l.length }, (_, j) => light(Math.min(size - 1, half), Math.floor((j * other) / l.length))).sort((a, b) => a - b), paper = m[Math.floor(m.length * 0.7)] ?? 255; full += l.filter((v) => v < paper * 0.9).length; seen += l.length; }
  const dotted = full / Math.max(1, seen) < 0.7, o = (dotted ? from.o + lag / 2 : from.o) % lag, before = Math.max(0, o / lag > 0.8 ? 1 : 0), count = given || Math.max(2, Math.min(200, Math.floor((size - o) / lag + 0.2) + before)), begin = o - before * lag;
  const bands = Array.from({ length: BANDS }, (_, b) => {
    const v = fine(Math.floor((b * other) / BANDS), Math.floor(((b + 1) * other) / BANDS)), lines: number[] = []; let slip = 0;
    for (let n = 0; n <= count; n++) { const x = begin + n * lag + slip; let best = { v: -Infinity, d: 0 }; for (let d = -0.2; d <= 0.2; d += 0.05) { const s = between(v, x + d * lag + (dotted ? lag / 2 : 0)) - Math.abs(d) * 4; if (s > best.v) best = { v: s, d }; } slip += best.d * lag * 0.35; lines.push(begin + n * lag + slip); }
    return lines;
  });
  return { count, size: lag, dotted, ruled: full / Math.max(1, seen), sure: start.s, at: (n, along) => { const t = Math.min(BANDS - 1.001, Math.max(0, along * BANDS - 0.5)), b = Math.floor(t); return (bands[b]?.[n] ?? 0) * (1 - t + b) + (bands[b + 1]?.[n] ?? 0) * (t - b); } };
}
/** Finds the squares of a chart, or follows the lines when you already say how many there are. */
export function findSquares(p: Pixels, across = 0, up = 0): Squares { let a = side(p, true, across), b = side(p, false, up);
  // Squares are about as wide as they are tall. If not, one side took several for one.
  if (!across && a.size > b.size * 1.9) a = side(p, true, 0, b.size * 1.7); if (!up && b.size > a.size * 1.9) b = side(p, false, 0, a.size * 1.7);
  return { ruled: Math.min(a.ruled, b.ruled), dots: a.dotted && b.dotted, across: a.count, up: b.count, x: a.at, y: b.at, sure: Math.min(a.sure, b.sure) }; }
/** Whether this is a drawn chart at all. Lines ruled all the way across give it away, or else flat paper; cloth has neither. A punch card has no lines, but its dots are far blacker than any yarn. */
export function isChart(p: Pixels, s: Squares): boolean {
  if (s.sure < 0.2 || s.across < 7 || s.up < 7) return false;
  const steps: number[] = [], v = (i: number): number => p.data[i * 4 + 1] ?? 0; for (let y = 1; y < p.h - 1; y += 2) for (let x = 1; x < p.w - 1; x += 2) { const k = y * p.w + x; steps.push(Math.abs(v(k + 1) - v(k - 1)) + Math.abs(v(k + p.w) - v(k - p.w))); } steps.sort((a, b) => a - b);
  const at = (q: number): number => steps[Math.floor(steps.length * q)] ?? 0; return (s.ruled > 0.93 && (at(0.25) < 14 || at(0.25) < at(0.9) * 0.1)) || (s.ruled > 0.78 && at(0.25) < 12 && at(0.5) < at(0.9) * 0.35) || (s.sure > 0.3 && at(0.9) > 180);
}
