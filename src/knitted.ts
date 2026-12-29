/**
 * Reads real knitting from a photo, stitch by stitch. Every knit stitch is a V: its left leg leans one way and its right leg the other.
 * That texture repeats at exactly the size of a stitch, whatever the colours do, so it says where every stitch is. Then each stitch is read on its own.
 */
import { gap, groups, howMany, lab, nearest, type Lab } from './colour.ts';
import { straighten, type Pixels } from './photo.ts';

const all = (w: number, h: number) => [{ x: 0, y: 0 }, { x: w, y: 0 }, { x: w, y: h }, { x: 0, y: h }] as const;
const resize = (p: Pixels, k: number): Pixels => (k === 1 ? p : straighten(p, all(p.w, p.h), Math.round(Math.max(p.w, p.h) * k)));

/** Two pictures of the texture: light against dark, and which way the yarn leans, from -1 to 1. */
interface Weave { w: number; h: number; tone: Float32Array; lean: Float32Array }
function blur(v: Float32Array, w: number, h: number, r: number): Float32Array {
  const S = new Float64Array((w + 1) * (h + 1)); for (let y = 0; y < h; y++) for (let x = 0, a = 0; x < w; x++) { a += v[y * w + x] ?? 0; S[(y + 1) * (w + 1) + x + 1] = (S[y * (w + 1) + x + 1] ?? 0) + a; }
  return v.map((_, i) => { const x = i % w, y = (i - x) / w, x0 = Math.max(0, x - r), x1 = Math.min(w, x + r + 1), y0 = Math.max(0, y - r), y1 = Math.min(h, y + r + 1); return ((S[y1 * (w + 1) + x1] ?? 0) - (S[y0 * (w + 1) + x1] ?? 0) - (S[y1 * (w + 1) + x0] ?? 0) + (S[y0 * (w + 1) + x0] ?? 0)) / ((x1 - x0) * (y1 - y0)); });
}
function weave(p: Pixels): Weave {
  const { w, h, data } = p, g = new Float32Array(w * h).map((_, i) => 0.3 * (data[i * 4] ?? 0) + 0.59 * (data[i * 4 + 1] ?? 0) + 0.11 * (data[i * 4 + 2] ?? 0)), m = blur(g, w, h, 3), s = blur(g.map((v) => v * v), w, h, 3);
  const tone = g.map((v, i) => (v - (m[i] ?? 0)) / Math.sqrt(Math.max(0, (s[i] ?? 0) - (m[i] ?? 0) ** 2) + 30)), at = (x: number, y: number): number => tone[Math.min(h - 1, Math.max(0, y)) * w + Math.min(w - 1, Math.max(0, x))] ?? 0, both = new Float32Array(w * h), much = new Float32Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const a = at(x + 1, y) - at(x - 1, y), b = at(x, y + 1) - at(x, y - 1); both[y * w + x] = 2 * a * b; much[y * w + x] = a * a + b * b; }
  const B = blur(both, w, h, 1), M = blur(much, w, h, 2); return { w, h, tone, lean: B.map((v, i) => v / ((M[i] ?? 0) + 0.15)) };
}
/** The fast Fourier transform, in place, of `count` lines of `n` numbers: `step` from one number to the next, `line` from one line to the next. */
function fourier(re: Float64Array, im: Float64Array, n: number, step: number, count: number, line: number): void {
  const cos = Float64Array.from({ length: n / 2 }, (_, i) => Math.cos((2 * Math.PI * i) / n)), sin = Float64Array.from({ length: n / 2 }, (_, i) => -Math.sin((2 * Math.PI * i) / n));
  for (let c = 0; c < count; c++) {
    const o = c * line;
    for (let i = 1, j = 0; i < n; i++) { let bit = n >> 1; for (; j & bit; bit >>= 1) j ^= bit; j ^= bit; if (i < j) { const a = o + i * step, b = o + j * step, r = re[a] as number, m = im[a] as number; re[a] = re[b] as number; im[a] = im[b] as number; re[b] = r; im[b] = m; } }
    for (let size = 2; size <= n; size *= 2) for (let at = 0, half = size / 2, skip = n / size; at < n; at += size) for (let k = 0; k < half; k++) {
      const a = o + (at + k) * step, b = a + half * step, x = cos[k * skip] as number, y = sin[k * skip] as number, r = (re[b] as number) * x - (im[b] as number) * y, m = (re[b] as number) * y + (im[b] as number) * x;
      re[b] = (re[a] as number) - r; im[b] = (im[a] as number) - m; re[a] = (re[a] as number) + r; im[a] = (im[a] as number) + m;
    }
  }
}
/** How alike a picture is to itself when moved, for every move up to `far`: all moves at once, by way of its frequencies. */
function moved(v: Float32Array, w: number, h: number, far: number): (x: number, y: number) => number {
  const wide = 2 * far + 1, T = new Float32Array(wide * (far + 1)); let mean = 0; for (const a of v) mean += a / v.length;
  let n = 64; while (n < Math.max(w, h) + far + 1) n *= 2; const re = new Float64Array(n * n), im = new Float64Array(n * n);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) re[y * n + x] = (v[y * w + x] as number) - mean;
  const both = (): void => { fourier(re, im, n, 1, n, n); fourier(re, im, n, n, n, 1); };
  both(); for (let i = 0; i < re.length; i++) { re[i] = (re[i] as number) ** 2 + (im[i] as number) ** 2; im[i] = 0; } both();
  for (let dy = 0; dy <= far; dy++) for (let dx = -far; dx <= far; dx++) { const many = (h - dy) * (w - Math.abs(dx)); T[dy * wide + dx + far] = many > 0 && dy < h ? (re[dy * n + ((dx + n) % n)] as number) / (n * n * many) : 0; }
  const one = T[far] || 1; return (x, y) => { const X = Math.min(2 * far - 0.001, Math.max(0, x + far)), Y = Math.min(far - 0.001, Math.max(0, y)), i = Math.floor(X), j = Math.floor(Y), u = X - i, t = Y - j, k = j * wide + i; return (((T[k] ?? 0) * (1 - u) + (T[k + 1] ?? 0) * u) * (1 - t) + ((T[k + wide] ?? 0) * (1 - u) + (T[k + wide + 1] ?? 0) * u) * t) / one; };
}
type Vec = readonly [x: number, y: number];
export interface Gauge { /** One stitch to the right and one row down, in pixels. */ across: Vec; down: Vec; /** Above 0.2 it is surely knitting. */ sure: number }
const FAR = 36;
/** The middle of the picture is enough to find the size, and much quicker. */
function middle(p: Pixels, most: number): Pixels { const w = Math.min(p.w, most), h = Math.min(p.h, most), x = (p.w - w) >> 1, y = (p.h - h) >> 1; if (w === p.w && h === p.h) return p; const data = new Float32Array(w * h * 4); for (let j = 0; j < h; j++) for (let i = 0; i < w * 4; i++) data[j * w * 4 + i] = p.data[((y + j) * p.w + x) * 4 + i] ?? 0; return { w, h, data }; }
function gaugeAt(p: Pixels): Gauge {
  const { w, h, tone, lean } = weave(middle(p, 218)), T = moved(tone, w, h, FAR), J = moved(lean, w, h, FAR), t = (x: number, y: number): number => (T(x, y) + T(-x, y)) / 2, l = (x: number, y: number): number => (J(x, y) + J(-x, y)) / 2; let best = { s: -9, x: 8, y: 6 };
  // Half a stitch to the side is the other leg, which leans the other way: that is what tells a stitch from half a stitch.
  const score = (x: number, y: number): number => (t(x, 0) + t(0, y) + t(x, y) + t(2 * x, 0) + t(0, 2 * y)) / 5 - (t(x / 2, 0) + t(x / 2, y) + t(0, y / 2) + t(x, y / 2)) / 4 + ((l(x, 0) + l(0, y) + l(x, y)) / 3 - (l(x / 2, 0) + l(x / 2, y) + l(x * 1.5, 0)) / 3) * 0.8;
  for (let x = 4.6; x < 17.5; x += 0.1) for (let r = 0.56; r < 1.12; r += 0.02) { const s = x * r < 3.2 ? -9 : score(x, x * r); if (s > best.s) best = { s, x, y: x * r }; }
  // From one stitch to many: the further the step, the finer the size.
  const both = (x: number, y: number): number => (y < 0 ? T(-x, -y) + J(-x, -y) : T(x, y) + J(x, y)), climb = (from: Vec): Vec => {
    let v = from; for (let n = 1; n < 9; n++) { if (Math.hypot(v[0], v[1]) * n > FAR - 2) break; let top = { s: -9, x: 0, y: 0 }; const reach = n === 1 ? 1.2 : 0.9; for (let a = -reach; a <= reach; a += 0.15) for (let b = -reach; b <= reach; b += 0.15) { const X = v[0] * n + a, Y = v[1] * n + b, s = both(X, Y) - 0.01 * (a * a + b * b); if (s > top.s) top = { s, x: X, y: Y }; } if (top.s < 0.12) break; v = [top.x / n, top.y / n]; }
    return v;
  };
  return { across: climb([best.x, 0]), down: climb([0, best.y]), sure: best.s };
}
/** The stitch size, whether the photo is of three stitches or two hundred. */
export function gaugeOf(p: Pixels): Gauge {
  let best: Gauge | null = null; const size = Math.max(p.w, p.h);
  for (const k of [1, 0.62, 0.4, 0.25, 0.155]) { if (size * k < 90 || (best && best.sure >= 0.5)) break; const g = gaugeAt(resize(p, k)); // A small motif that repeats looks like one big stitch from further away, so the finest answer that is good enough wins.
    if (!best || (best.sure < 0.5 && g.sure > best.sure + 0.25)) best = { across: [g.across[0] / k, g.across[1] / k], down: [g.down[0] / k, g.down[1] / k], sure: g.sure }; }
  return best ?? { across: [8, 0], down: [0, 6], sure: 0 };
}

/** Where every stitch of the photo is. Cloth stretches and leans, so the grid may bend a little: `bend` holds how far, every few stitches. */
export interface Knitted { w: number; h: number; /** The colour of every stitch, from the top left. */ cells: Lab[]; rgb: [number, number, number][]; sure: number }
const BLOCK = 4, U = 12, V = 10;
export function readStitches(photo: Pixels, g: Gauge): Knitted {
  // Around ten pixels for a stitch is plenty.
  const wide = Math.hypot(...g.across), k = Math.min(1, 11 / wide), p = resize(photo, k), a: Vec = [g.across[0] * k, g.across[1] * k], b: Vec = [g.down[0] * k, g.down[1] * k], { tone, lean } = weave(p);
  const w = Math.max(2, Math.floor(p.w / Math.hypot(...a) - 0.15)), h = Math.max(2, Math.floor(p.h / Math.hypot(...b) - 0.15)), look = (v: Float32Array, x: number, y: number): number => v[Math.min(p.h - 1, Math.max(0, Math.round(y))) * p.w + Math.min(p.w - 1, Math.max(0, Math.round(x)))] ?? 0;
  const o: Vec = [(p.w - a[0] * w - b[0] * h) / 2, (p.h - a[1] * w - b[1] * h) / 2], nx = Math.ceil(w / BLOCK) + 1, ny = Math.ceil(h / BLOCK) + 1; let bend = Array.from({ length: nx * ny }, (): Vec => [0, 0]);
  // Millions of dots are looked up, so a place is left in px and py and no pair is made for it.
  let px = 0, py = 0; const sideways = new Float64Array(nx * ny), down = new Float64Array(nx * ny), bent = (): void => bend.forEach((v, n) => { sideways[n] = v[0]; down[n] = v[1]; });
  const at = (i: number, j: number): void => {
    const X = Math.min(nx - 1.001, Math.max(0, i / BLOCK)), Y = Math.min(ny - 1.001, Math.max(0, j / BLOCK)), x = Math.floor(X), y = Math.floor(Y), u = X - x, v = Y - y, n = y * nx + x, p0 = (1 - u) * (1 - v), p1 = u * (1 - v), p2 = (1 - u) * v, p3 = u * v;
    px = o[0] + a[0] * i + b[0] * j + (sideways[n] as number) * p0 + (sideways[n + 1] as number) * p1 + (sideways[n + nx] as number) * p2 + (sideways[n + nx + 1] as number) * p3; py = o[1] + a[1] * i + b[1] * j + (down[n] as number) * p0 + (down[n + 1] as number) * p1 + (down[n + nx] as number) * p2 + (down[n + nx + 1] as number) * p3;
  };
  // Lay all stitches over each other to see what one looks like, then nudge every small patch until it fits that best.
  const order = Array.from({ length: nx * ny }, (_, n) => n).sort((m, n) => Math.hypot((m % nx) - nx / 2, Math.floor(m / nx) - ny / 2) - Math.hypot((n % nx) - nx / 2, Math.floor(n / nx) - ny / 2)), one = (i0: number, i1: number, j0: number, j1: number): { t: Float32Array; l: Float32Array } => {
    const t = new Float32Array(U * V), l = new Float32Array(U * V), n = (i1 - i0) * (j1 - j0); for (let j = j0; j < j1; j++) for (let i = i0; i < i1; i++) for (let m = 0; m < U * V; m++) { at(i + ((m % U) + 0.5) / U, j + (Math.floor(m / U) + 0.5) / V); t[m] = (t[m] ?? 0) + look(tone, px, py) / n; l[m] = (l[m] ?? 0) + look(lean, px, py) / n; } return { t, l };
  };
  const room = BLOCK * BLOCK * U * V, gx = new Float64Array(room), gy = new Float64Array(room), gt = new Float64Array(room), gl = new Float64Array(room);
  for (let round = 0; round < 3; round++) {
    const cx = w >> 1, cy = h >> 1, r = round ? 99 : 4, { t, l } = one(Math.max(0, cx - r), Math.min(w, cx + r), Math.max(0, cy - r), Math.min(h, cy + r)), done = new Set<number>(), next = [...bend];
    for (const n of order) {
      const X = n % nx, Y = Math.floor(n / nx), near = [-1, 0, 1].flatMap((i) => [-1, 0, 1].map((j) => [X + i, Y + j] as const)).filter(([i, j]) => i >= 0 && j >= 0 && i < nx && j < ny && done.has(j * nx + i)).map(([i, j]) => next[j * nx + i] ?? [0, 0]);
      const from: Vec = round === 0 && near.length ? [near.reduce((s, q) => s + q[0], 0) / near.length, near.reduce((s, q) => s + q[1], 0) / near.length] : bend[n] ?? [0, 0]; let top = { s: -1e9, v: from };
      const reach = round === 0 ? 0.3 : 0.18; let dots = 0;
      for (let j = -2; j < 2; j++) for (let i = -2; i < 2; i++) { const I = X * BLOCK + i, J = Y * BLOCK + j; if (I < 0 || J < 0 || I >= w || J >= h) continue; /* Another quarter of the dots in every stitch: together they cover all of it. */ for (let m = (i + 2 + 2 * (j + 2)) % 4; m < U * V; m += 4) { const u = I + ((m % U) + 0.5) / U, v = J + (Math.floor(m / U) + 0.5) / V; gx[dots] = o[0] + a[0] * u + b[0] * v + 0.5; gy[dots] = o[1] + a[1] * u + b[1] * v + 0.5; gt[dots] = t[m] ?? 0; gl[dots++] = (l[m] ?? 0) * 1.5; } }
      const fits = (dx: number, dy: number): number => { let s = 0; for (let m = 0; m < dots; m++) { const x = (gx[m] as number) + dx, y = (gy[m] as number) + dy, i = (y < 0 ? 0 : y >= p.h ? p.h - 1 : y | 0) * p.w + (x < 0 ? 0 : x >= p.w ? p.w - 1 : x | 0); s += (tone[i] as number) * (gt[m] as number) + (lean[i] as number) * (gl[m] as number); } return s; };
      for (let i = -3; i <= 3; i++) for (let j = -3; j <= 3; j++) { const v: Vec = [from[0] + (i / 3) * reach * a[0], from[1] + (j / 3) * reach * b[1]], s = fits(...v) - 0.1 * (i * i + j * j); if (s > top.s) top = { s, v }; }
      next[n] = top.v; done.add(n);
    }
    // A patch may not run away from the ones beside it.
    bend = next.map((v, n) => { const X = n % nx, Y = Math.floor(n / nx); let x = v[0] * 2, y = v[1] * 2, c = 2; for (const [i, j] of [[-1, 0], [1, 0], [0, -1], [0, 1]] as const) if (X + i >= 0 && Y + j >= 0 && X + i < nx && Y + j < ny) { const q = next[(Y + j) * nx + X + i] ?? v; x += q[0]; y += q[1]; c++; } return [x / c, y / c]; }); bent();
  }
  // The left leg leans like \ and the right one like /, so the grid starts where that is most true.
  const { l } = one(0, w, 0, h); let start = 0, most = -1e9; for (let s = 0; s < U; s++) { let v = 0; for (let m = 0; m < U * V; m++) v += (l[m] ?? 0) * (((m % U) - s + U) % U < U / 2 ? -1 : 1); if (v > most) { most = v; start = s; } }
  const dx = start / U > 0.5 ? start / U - 1 : start / U;
  // Where one row ends and the next begins follows the V. The right place is where every stitch is most of one colour.
  const N = 6, M = 6, soft = [0, 1, 2].map((c) => blur(new Float32Array(p.w * p.h).map((_, i) => p.data[i * 4 + c] ?? 0), p.w, p.h, wide * k > 8 ? 1 : 0)), dots = (i: number, j: number, dy: number, slope: number): [number, number, number][] => Array.from({ length: N * M }, (_, m) => { const u = ((m % N) + 0.5) / N, v = (Math.floor(m / N) + 0.5) / M; at(i + u + dx, j + v + dy - slope * Math.abs(u - 0.5) * 2); return soft.map((s) => look(s, px, py)) as [number, number, number]; });
  let place = { s: Infinity, dy: 0, slope: 0.5 }; const step = Math.max(1, Math.floor(Math.sqrt((w * h) / 500)));
  for (const slope of [0.2, 0.45, 0.7, 0.95]) for (let y = 0; y < 8; y++) { const dy = y / 8 - 0.5 + slope / 2; let s = 0; for (let j = 1; j < h - 1; j += step) for (let i = 1; i < w - 1; i += step) { const d = dots(i, j, dy, slope); for (const c of [0, 1, 2]) { let m = 0, q = 0; for (const v of d) { m += v[c] ?? 0; q += (v[c] ?? 0) ** 2; } s += q / d.length - (m / d.length) ** 2; } } if (s < place.s) place = { s, dy, slope }; }
  const cells: Lab[] = [], rgb: [number, number, number][] = [];
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    // The grooves between the yarn are dark whatever the colour, so the darkest third is left out; then the middle of what is left.
    const d = dots(i, j, place.dy, place.slope).sort((q, r) => q[0] + q[1] + q[2] - r[0] - r[1] - r[2]).slice(N * M / 3), mid = [0, 1, 2].map((c) => { const s = d.map((v) => v[c] ?? 0).sort((q, r) => q - r); return ((s[s.length >> 1] ?? 0) + (s[(s.length >> 1) - 1] ?? 0)) / 2; }) as [number, number, number];
    rgb.push(mid); cells.push(lab(...mid));
  }
  return evenLight({ w, h, cells, rgb, sure: g.sure });
}

/**
 * Takes uneven light out: one side of a photo is nearly always darker, and a dark white is not a grey. Two stitches near each other in almost the same colour
 * are the same yarn, so what is left between them is light. A gentle slope through all of those says how the light falls.
 */
export function evenLight(k: Knitted): Knitted {
  const { w, h, rgb, cells } = k, bright = rgb.map((c) => Math.log(Math.max(12, 0.3 * c[0] + 0.59 * c[1] + 0.11 * c[2]))), parts = (i: number): number[] => { const x = ((i % w) + 0.5) / w - 0.5, y = (Math.floor(i / w) + 0.5) / h - 0.5; return [x, y, x * x, x * y, y * y]; }, pairs: { d: number[]; v: number }[] = [];
  for (let i = 0; i < w * h; i++) for (const [dx, dy] of [[1, 0], [0, 1], [3, 0], [0, 3], [2, 2]] as const) {
    if ((i % w) + dx >= w || Math.floor(i / w) + dy >= h) continue; const j = i + dy * w + dx, p = cells[i], q = cells[j]; if (!p || !q || Math.hypot(p[1] - q[1], p[2] - q[2]) > 9) continue; const v = (bright[j] ?? 0) - (bright[i] ?? 0); if (Math.abs(v) > 0.16) continue;
    const a = parts(i), b = parts(j); pairs.push({ d: b.map((n, m) => n - (a[m] ?? 0)), v });
  }
  let slope = [0, 0, 0, 0, 0]; if (pairs.length < 40) return k;
  for (let round = 0; round < 4; round++) {
    const M = Array.from({ length: 5 }, (_, i) => Array.from({ length: 6 }, (_, j): number => (i === j ? 0.02 : 0)));
    for (const { d, v } of pairs) { const off = v - d.reduce((s, n, m) => s + n * (slope[m] ?? 0), 0), much = 1 / (1 + (off / 0.03) ** 2); d.forEach((n, i) => { const row = M[i]; if (!row) return; d.forEach((m, j) => { row[j] = (row[j] ?? 0) + much * n * m; }); row[5] = (row[5] ?? 0) + much * n * v; }); }
    for (let i = 0; i < 5; i++) { const top = M[i] ?? [], one = top[i] || 1; for (let j = 0; j < 6; j++) top[j] = (top[j] ?? 0) / one; M.forEach((row, n) => { if (n === i) return; const f = row[i] ?? 0; for (let j = 0; j < 6; j++) row[j] = (row[j] ?? 0) - f * (top[j] ?? 0); }); }
    slope = M.map((row) => row[5] ?? 0);
  }
  const fall = rgb.map((_, i) => parts(i).reduce((s, n, m) => s + n * (slope[m] ?? 0), 0)), usual = [...fall].sort((a, b) => a - b)[Math.floor(fall.length * 0.75)] ?? 0;
  const lit = rgb.map((c, i) => c.map((v) => Math.min(255, v * Math.exp(usual - (fall[i] ?? 0)))) as [number, number, number]); return { ...k, rgb: lit, cells: lit.map((c) => lab(...c)) };
}

export interface Tile { w: number; h: number; sure: number }
/** The smallest patch that repeats, counted in whole stitches. */
export function tileOf(k: Knitted): Tile | null {
  const { w, h, cells } = k, m = [0, 1, 2].map((c) => cells.reduce((s, v) => s + (v[c as 0] ?? 0), 0) / cells.length), v = cells.map((q) => [((q[0] ?? 0) - (m[0] ?? 0)) * 0.8, q[1] - (m[1] ?? 0), q[2] - (m[2] ?? 0)] as const), power = v.reduce((s, q) => s + q[0] ** 2 + q[1] ** 2 + q[2] ** 2, 0) / v.length || 1;
  const off = (dx: number, dy: number): number => { let s = 0, n = 0; for (let y = 0; y < h - dy; y++) for (let x = 0; x < w - dx; x++) { const p = v[y * w + x], q = v[(y + dy) * w + x + dx]; if (p && q) { s += (p[0] - q[0]) ** 2 + (p[1] - q[1]) ** 2 + (p[2] - q[2]) ** 2; n++; } } return 1 - s / n / (2 * power); };
  const find = (size: number, at: (n: number) => number): { n: number; v: number } | null => { const l = Array.from({ length: size - Math.max(4, Math.ceil(size * 0.15)) - 1 }, (_, i) => ({ n: i + 2, v: at(i + 2) })), top = Math.max(...l.map((q) => q.v)); if (top < 0.5) return null; const one = at(1), good = l.filter((q, i) => q.v > top - 0.06 - 0.3 * (1 - top) && q.v > 0.45 && q.v > (l[i - 1]?.v ?? one) && q.v >= (l[i + 1]?.v ?? -1)); return good[0] ?? null; };
  // A single motif can look like its own neighbour (two wings, two ears), so the copies must also agree stitch by stitch, beyond what chance gives.
  const n = howMany(cells, w), { middles } = groups(cells, n), own = cells.map((c) => nearest(c, middles));
  const agree = (dx: number, dy: number): number => { const share = new Float32Array(n); let same = 0, all = 0; for (let y = 0; y < h - dy; y++) for (let x = 0; x < w - dx; x++) { const p = own[y * w + x] ?? 0, q = own[(y + dy) * w + x + dx] ?? 0; same += p === q ? 1 : 0; all++; share[p] = (share[p] ?? 0) + 0.5; share[q] = (share[q] ?? 0) + 0.5; } const luck = share.reduce((s, v) => s + (v / all) ** 2, 0); return luck > 0.999 ? 0 : (same / all - luck) / (1 - luck); };
  const wide = find(w, (d) => off(d, 0)), tall = find(h, (d) => off(0, d)), x = wide && agree(wide.n, 0) > 0.65 ? wide : null, y = tall && agree(0, tall.n) > 0.65 ? tall : null; if (!x && !y) return null;
  // When it only repeats one way, the other way is all there is.
  return { w: x?.n ?? w, h: y?.n ?? h, sure: Math.min(x?.v ?? 1, y?.v ?? 1) };
}
/** A chart from the top left, still in the order of the photo. */
export interface Flat { w: number; h: number; cells: number[]; palette: [number, number, number][] }
export function flatOf(k: Knitted, colours: number, tile: Tile | null): Flat {
  const n = colours || howMany(k.cells, k.w), { middles } = groups(k.cells, n), own = k.cells.map((c) => nearest(c, middles)), W = tile?.w ?? k.w, H = tile?.h ?? k.h, votes = new Float32Array(W * H * n);
  own.forEach((c, i) => { const j = ((Math.floor(i / k.w) % H) * W + ((i % k.w) % W)) * n + c; votes[j] = (votes[j] ?? 0) + 1; });
  const cells = Array.from({ length: W * H }, (_, i) => { let b = 0; for (let c = 1; c < n; c++) if ((votes[i * n + c] ?? 0) > (votes[i * n + b] ?? 0)) b = c; return b; });
  // Where two yarns meet their colours mix, so a yarn is judged by the stitches that look least like any other yarn.
  const palette = middles.map((_, c) => { const mine = k.cells.flatMap((v, i) => (own[i] === c ? [{ i, far: Math.min(...middles.map((m, o) => (o === c ? Infinity : gap(v, m)))) }] : [])).sort((a, b) => b.far - a.far), l = mine.slice(0, Math.max(3, Math.ceil(mine.length * 0.35))); return [0, 1, 2].map((q) => { const s = l.map(({ i }) => k.rgb[i]?.[q] ?? 0).sort((a, b) => a - b); return s[Math.floor(s.length * 0.55)] ?? 0; }) as [number, number, number]; });
  return { w: W, h: H, cells, palette };
}
