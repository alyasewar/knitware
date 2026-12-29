/**
 * A chart as real loops of yarn. Every stitch hangs from the ones under it, and its neighbours decide how wide and tall it settles:
 * the idea of stitch meshes (Yuksel et al. 2012) with rest sizes that depend on the four neighbours (Hwang et al. 2025). One unit is the width of one plain stitch.
 */
import type { Chart } from './model.ts';
import { CABLES, facesOf, leftOf, NONE, PLAIN, STITCHES, TAIL, type Cable } from './signs.ts';

/** `q` is the column of the stitch it goes through, `layer` is 1 when that one lies in front and -1 when it lies behind. */
interface Parent { q: number; layer: number }
export interface Cloth {
  w: number; h: number; rise: number; loose: boolean; signs: string; faces: Int8Array;
  /** Middle of every stitch: across, up, towards you. */
  at: Float32Array;
  /** Where each stitch ends up in the row above: column, layer and face. */
  up: ({ c: number; layer: number; face: number } | null)[]; parents: Parent[][];
  /** Two stitches, the distance they like, how much they insist, and how far across and up the pattern the second one repeats. */
  ties: { a: number; b: number; rest: number; hold: number; dx: number; dy: number }[];
}
const mod = (n: number, m: number): number => ((n % m) + m) % m;

/** Which stitches of the row below each stitch of this row is worked through. */
export function parentsOf(row: string, below: string): Parent[][] {
  const left = Array.from(below).flatMap((s, i) => ((STITCHES[s]?.leaves ?? 1) ? [i] : [])), uses = Array.from(row).map((s) => STITCHES[s]?.uses ?? 1), even = uses.reduce((a, b) => a + b, 0) === left.length;
  let taken = 0, cable: { from: number; c: Cable } | null = null;
  return Array.from(row).map((s, x) => {
    const n = uses[x] ?? 1, start = taken; taken += n; if (!n) return [];
    const from = (k: number): number => (even ? left[k] ?? x : Math.min(row.length - 1, Math.max(0, x + k - start - (n === 3 ? 1 : 0)))), c = CABLES[s];
    if (c) cable = { from: x, c }; else if (s !== TAIL) cable = null;
    if (cable) { const { over, under, right } = cable.c, late = x - cable.from >= leftOf(cable.c); return [{ q: from(start + (late ? -leftOf(cable.c) : over + under - leftOf(cable.c))), layer: late === right ? 1 : -1 }]; }
    const front = '/qr'.includes(s) ? 0 : s === 'l' ? 2 : 1; return Array.from({ length: n }, (_, k) => ({ q: from(start + k), layer: n === 1 ? 0 : k === front ? 1 : -1 }));
  });
}
/** Knitted through the back loop. */
export const TWISTED = 't';
/**
 * How wide and how tall a stitch settles, next to a plain one, by how many of its neighbours beside it and above and below it face the other way.
 * Measured on real knitted squares by Hwang et al. (SIGGRAPH Asia 2025, supplement, table 2): ribs pull in, garter is short, seed stitch is broad.
 */
const WIDE = [[1, 1.069, 1.097], [0.651, 1.131, 1.163], [0.739, 1.083, 1.299]] as const, TALL = [[1, 0.646, 0.703], [1.122, 0.926, 0.815], [1.229, 1.213, 0.966]] as const, HOLE = 1.9;
/** How far the two halves of a small cable reach over each other, in the row of the crossing and the ones after it. The rows before mirror it. */
const REACH = [0.46, 0.27, 0.1];
/** Wide cables lean for about as many rows as a half is wide, like a real rope: the strands swing over and swing back. */
const reachOf = (n: number, big: boolean): number[] => (big ? Array.from({ length: Math.ceil(n) + 1 }, (_, d) => 0.5 * (1 - soft(0, n + 1, d + 0.3))) : REACH);
/** Where a cable crosses, one half lies on top of the other, so both move to the middle, and a purl ground beside them is pulled along. */
function slide({ w, h, loose, signs, faces, at }: Pick<Cloth, 'w' | 'h' | 'loose' | 'signs' | 'faces' | 'at'>): void {
  const move = (X: number, Y: number, dx: number, dz: number): void => { const k = (mod(Y, h) * w + mod(X, w)) * 3; at[k] = (at[k] ?? 0) + dx; at[k + 2] = (at[k + 2] ?? 0) + dz; };
  const ends = (X: number, y: number): boolean => (loose && (X < 0 || X >= w)) || (faces[y * w + mod(X, w)] ?? 1) < 0;
  const purl = (X: number, Y: number): boolean => !(loose && (X < 0 || X >= w)) && ends(X, mod(Y, h));
  Array.from(signs).forEach((s, i) => {
    const c = CABLES[s], x = i % w, y = Math.floor(i / w); if (!c) return; const all = c.over + c.under, n = all / 2, big = n > 1 && !c.purl, reach = reachOf(n, big);
    // Between two cables there is nothing to give way, so there the outside stays where it is.
    const outer = big ? [ends(x - 1, y), ends(x + all, y)].map((free) => (free ? -0.5 * n : 0)) : [0.28, 0.28];
    const row = (Y: number, after: boolean, much: number): void => {
      const leans = c.right === after, left = leans ? c.under : c.over;
      for (let j = 0; j < all; j++) {
        const right = j >= left, inner = right ? (all - 1 - j) / Math.max(1, all - left - 1) : j / Math.max(1, left - 1), front = right === leans;
        move(x + j, Y, (right ? 1 : -1) * ((outer[right ? 1 : 0] ?? 0) * (1 - inner) - n * inner * (front || big ? 1 : 0.6)) * much, (front ? 0.5 : -0.35) * (big ? 1.5 : 1) * much);
      }
      if (big) for (const side of [-1, 1]) for (let e = 1; e < 4; e++) { const X = side < 0 ? x - e : x + all - 1 + e; if (!purl(X, Y)) break; move(X, Y, side * (outer[side < 0 ? 0 : 1] ?? 0) * much * 0.62 ** e, 0); }
    };
    reach.forEach((much, d) => { if (!loose || y + d < h) row(y + d, true, much); if (!loose || y - 1 - d >= 0) row(y - 1 - d, false, much); });
  });
}
const riseOf = (c: Chart): number => (c.gauge ? c.gauge[0] / c.gauge[1] : 0.732);
type Size = (x: number, y: number) => number;
function spread({ w, h, rise, loose, faces, at }: Pick<Cloth, 'w' | 'h' | 'rise' | 'loose' | 'faces' | 'at'>, wide: Size, tall: Size): void {
  const f = (x: number, y: number): number => faces[mod(y, h) * w + mod(x, w)] ?? 1;
  // Every row starts near its own natural width, so the pull only has to travel a short way.
  let high = 0;
  for (let y = 0; y < h; y++) {
    if (y && loose) high += Array.from({ length: w }, (_, x) => tall(x, y)).reduce((a, b) => a + b, 0) / w; else high = y * rise;
    const near = [-3, -2, -1, 0, 1, 2, 3].filter((d) => y + d >= 0 && y + d < h), size = (x: number): number => near.reduce((s, d) => s + wide(x, y + d), 0) / near.length, whole = Array.from({ length: w - 1 }, (_, x) => size(x)).reduce((a, b) => a + b, 0); let x0 = loose ? (w - 1) / 2 - whole / 2 : 0;
    for (let x = 0; x < w; x++) { const me = f(x, y), beside = (f(x - 1, y) + f(x + 1, y)) / 2, over = (f(x, y - 1) + f(x, y + 1)) / 2; at.set([loose ? x0 : x, high, 0.13 * (me - beside) - 0.1 * (me - over)], (y * w + x) * 3); x0 += size(x); }
  }
}
export function hang(c: Chart, loose: boolean): Cloth {
  const { w, h } = c, signs = c.signs ?? PLAIN.repeat(w * h), rise = riseOf(c), row = (y: number): string => signs.slice(mod(y, h) * w, (mod(y, h) + 1) * w), sign = (x: number, y: number): string => signs[mod(y, h) * w + mod(x, w)] ?? PLAIN;
  const faces = facesOf(signs), face = (x: number, y: number): number => faces[mod(y, h) * w + mod(x, w)] ?? 1, parents: Parent[][] = [], up: Cloth['up'] = new Array<null>(w * h).fill(null), ties: Cloth['ties'] = [], at = new Float32Array(w * h * 3);
  // A yarn over leaves a hole on the side its decrease pulls away from.
  const gapes = (x: number, y: number): boolean => (sign(x, y + 1) === 'o' && '\\^l'.includes(sign(x - 1, y + 1))) || (sign(x + 1, y + 1) === 'o' && '/^qr'.includes(sign(x + 2, y + 1)));
  const inside = (x: number, y: number): boolean => !loose || (x >= 0 && x < w && y < h);
  // At a loose edge there is no neighbour, so the stitch goes on as it is.
  const turned = (x: number, y: number, dx: number, dy: number): number => (inside(x + dx, y + dy) && face(x + dx, y + dy) !== face(x, y) ? 1 : 0), settled = (table: typeof WIDE | typeof TALL, x: number, y: number): number => table[turned(x, y, 1, 0) + turned(x, y, -1, 0)]?.[turned(x, y, 0, 1) + turned(x, y, 0, -1)] ?? 1;
  const sizes = Array.from({ length: w * h }, (_, i) => [settled(WIDE, i % w, Math.floor(i / w)), settled(TALL, i % w, Math.floor(i / w))] as const), size = (x: number, y: number, k: 0 | 1): number => sizes[mod(y, h) * w + mod(x, w)]?.[k] ?? 1;
  const wide = (x: number, y: number): number => (gapes(x, y) ? HOLE : sign(x, y) === 'o' || sign(x + 1, y) === 'o' ? 1.2 : (size(x, y, 0) + size(x + 1, y, 0)) / 2), tall = (x: number, y: number): number => ((size(x, y, 1) + size(x, y - 1, 1)) / 2) * rise;
  for (let y = 0; y < h; y++) {
    const list = loose && y === 0 ? Array.from({ length: w }, () => []) : parentsOf(row(y), row(y - 1)), rowWide = Array.from({ length: w }, (_, x) => wide(x, y)), fill = loose ? 1 : w / rowWide.reduce((a, b) => a + b, 0);
    list.forEach((p, x) => {
      const me = y * w + x; parents[me] = p;
      for (const { q, layer } of p) { const under = mod(y - 1, h) * w + q; up[under] = { c: x, layer, face: face(x, y) }; if (p.length === 1 && layer) continue; ties.push({ a: under, b: me, rest: Math.hypot((x - q) * 0.62, tall(x, y)), hold: 0.5, dx: 0, dy: y ? 0 : 1 }); }
      if (sign(x, y) !== NONE && sign(x + 1, y) !== NONE && (!loose || x < w - 1)) ties.push({ a: me, b: y * w + mod(x + 1, w), rest: (rowWide[x] ?? 1) * fill, hold: 0.5, dx: x === w - 1 ? 1 : 0, dy: 0 });
      // Slanting ties keep a square a square, but only just: knitting gives way easily.
      if (inside(0, y + 1)) for (const s of [1, -1]) if (inside(x + s, y)) ties.push({ a: me, b: mod(y + 1, h) * w + mod(x + s, w), rest: Math.hypot(rowWide[x] ?? 1, tall(x, y + 1)), hold: 0.09, dx: x + s < 0 ? -1 : x + s >= w ? 1 : 0, dy: y === h - 1 ? 1 : 0 });
    });
  }
  spread({ w, h, rise, loose, faces, at }, wide, tall);
  const cloth: Cloth = { w, h, rise, loose, signs, faces, at, up, parents, ties }; if (c.signs) { relax(cloth, 60); slide(cloth); } return cloth;
}
/** Lets every tie pull a little, again and again, until the cloth lies still. `held` stitches do not move by themselves. */
export function relax(c: Cloth, rounds: number, held?: (i: number) => boolean): void {
  const { at, w, h, rise } = c;
  for (let n = 0; n < rounds; n++) for (const t of c.ties) {
    const a = t.a * 3, b = t.b * 3, x = (at[b] ?? 0) + t.dx * w - (at[a] ?? 0), y = (at[b + 1] ?? 0) + t.dy * h * rise - (at[a + 1] ?? 0), l = Math.hypot(x, y) || 1, k = ((l - t.rest) / l) * t.hold * 0.5, ha = held?.(t.a) ? 0 : 1, hb = held?.(t.b) ? 0 : 1;
    at[a] = (at[a] ?? 0) + x * k * ha; at[a + 1] = (at[a + 1] ?? 0) + y * k * ha; at[b] = (at[b] ?? 0) - x * k * hb; at[b + 1] = (at[b + 1] ?? 0) - y * k * hb;
  }
}

/** Points along one loop. Small pictures take every second or fourth. */
export const STEPS = 44;
/** `points` holds across, up, towards you and how far along the yarn. Each loop is where it starts, its square on the chart, how many loops of yarn came before it, and whether the yarn begins (1) or ends (2) there or is part of an edge (4). */
export interface Strands { steps: number; points: Float32Array; loops: { start: number; cell: number; along: number; ends: number }[]; box: [left: number, bottom: number, right: number, top: number] }
/** How long the yarn in one stitch is. */
const AROUND = 3;
export interface Area { left: number; bottom: number; across: number; up: number }
const soft = (a: number, b: number, x: number): number => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); }, odd = (n: number): number => { const s = Math.sin(n * 91.345) * 47453.5453; return s - Math.floor(s) - 0.5; };
/** Half of the shape a knit stitch rests in: across, up, towards you. Found by tools/yarn/rest.mjs, which lets yarn swell and push itself apart. The other half is its mirror. */
const REST = [[-0.5, -0.57, -0.229], [-0.418, -0.57, -0.222], [-0.343, -0.568, -0.212], [-0.278, -0.565, -0.193], [-0.222, -0.555, -0.166], [-0.172, -0.53, -0.115], [-0.135, -0.465, -0.035], [-0.125, -0.378, 0.056], [-0.138, -0.283, 0.143], [-0.166, -0.19, 0.205], [-0.205, -0.098, 0.228], [-0.25, 0, 0.232], [-0.295, 0.098, 0.228], [-0.334, 0.19, 0.205], [-0.362, 0.283, 0.143], [-0.375, 0.378, 0.056], [-0.365, 0.465, -0.035], [-0.328, 0.53, -0.115], [-0.278, 0.555, -0.166], [-0.222, 0.565, -0.193], [-0.157, 0.568, -0.212], [-0.082, 0.57, -0.222], [0, 0.57, -0.229]] as const;
const SHAPE = Array.from({ length: STEPS + 1 }, (_, i) => { const k = Math.min(i, STEPS - i), [x, y, z] = REST[k] ?? REST[0]; return { i, dx: i > k ? -x : x, dy: y / 0.57, dz: z / 0.23, w: (1 + y / 0.57) / 2, near: k / STEPS }; });
/** A strand that crosses in a cable moves with the two stitches it joins, not with the ones it passes. */
interface Crossing { from: number; to: number; row: number; w: number }
type Put = (i: number, x: number, y: number, z: number, along: number, crossing?: Crossing | null) => void;
/** How far the cloth has moved from a plain grid, anywhere between its stitches. */
function shiftOf({ w, h, at, rise, loose }: Cloth): (x: number, y: number, n: 0 | 1 | 2) => number {
  const get = (x: number, y: number, n: number): number => { const X = loose ? Math.min(w - 1, Math.max(0, x)) : mod(x, w), Y = loose ? Math.min(h - 1, Math.max(0, y)) : mod(y, h); return (at[(Y * w + X) * 3 + n] ?? 0) - (n === 0 ? X : n === 1 ? Y * rise : 0); };
  return (x, y, n) => { const X = Math.floor(x), Y = Math.floor(y), u = x - X, v = y - Y; return (get(X, Y, n) * (1 - u) + get(X + 1, Y, n) * u) * (1 - v) + (get(X, Y + 1, n) * (1 - u) + get(X + 1, Y + 1, n) * u) * v; };
}
/** Where every point of one loop goes. `me` makes it a little different from the others. */
function bend(c: Cloth, cell: number, y: number, r: number, me: number): (p: (typeof SHAPE)[number]) => [dx: number, dy: number, z: number, own: number] {
  const mine = c.faces[cell] ?? 1, next = c.up[cell], yours = next?.face ?? mine, own = c.parents[cell] ?? [], under = own.length === 1 ? own[0]?.layer ?? 0 : 0, over = next?.layer ?? 0, open = own.length === 0 && y > 0, tall = c.rise / 2 + 0.235;
  const lean = next ? next.c - (cell % c.w) : 0, swing = Math.abs(lean) > c.w / 2 ? lean - Math.sign(lean) * c.w : lean, a = odd(me + 1) * 0.1, b = odd(me + 2) * 0.13, d = odd(me + 3) * 0.05, slant = odd(me + 4) * 0.075, plump = 1 + odd(me + 5) * 0.12;
  const crossed = c.signs[cell] === TWISTED;
  return (p) => {
    // Knitted through the back, a stitch makes half a turn just above its foot.
    const turn = crossed ? Math.PI * soft(-0.95, 0.1, p.dy) : 0, upper = soft(0.35, 0.65, p.w), bell = p.w * (1 - p.w) * 4, front = over * soft(0.45, 0.8, p.w) + under * soft(0.03, 0.13, p.near) * (1 - soft(0.35, 0.6, p.w));
    const own = p.dx * Math.cos(turn) * (1 + (plump - 1) * bell) + a * bell + slant * p.dy * bell;
    return [own + swing * p.w * 0.85, (open && p.dy < 0 ? p.dy * 0.25 : p.dy) * tall * (1 + b) + d * bell, r * (p.dz * (mine * (1 - upper) + yours * upper) + 1.25 * front) + p.dx * Math.sin(turn) * 0.8, own];
  };
}
/** Cast on and cast off: two strands wound round each other along the bottom and the top. */
function edges({ w, h, rise, signs }: Cloth, r: number, steps: number, from: number, put: Put): Strands['loops'] {
  const out: Strands['loops'] = [], tall = rise / 2 + 0.235, perRow = w * steps + 1;
  for (let e = 0; e < 4; e++) {
    const top = e > 1, start = (from + e) * perRow, y = top ? (h - 1) * rise + tall - r * 0.6 : -tall + r * 0.6;
    for (let i = 0; i < perRow; i++) { const v = i / steps, k = v * 2 * Math.PI + (e % 2) * Math.PI; put((start + i) * 4, v - 0.5, y + Math.sin(k) * r * 0.62, r * 0.6 + Math.cos(k) * r * 0.75, v * 1.4 + e * 9); }
    for (let a = 0; a < w; a++) { const cell = (top ? h - 1 : 0) * w + a; if (signs[cell] !== NONE) out.push({ start: start + a * steps, cell, along: cell, ends: (a ? 4 : 5) + (a === w - 1 ? 2 : 0) }); }
  }
  return out;
}
/** The yarn itself, `r` thick from its middle to its skin. Without an area it is the whole piece, with an edge below and above. */
export function yarnOf(c: Cloth, r: number, area?: Area, every: 1 | 2 | 4 = 1): Strands {
  const steps = STEPS / every, shape = SHAPE.filter((p) => p.i % every === 0), { w, h, rise } = c, A = area ?? { left: 0, bottom: 0, across: w, up: h }, perRow = A.across * steps + 1, points = new Float32Array((A.up + (area ? 0 : 4)) * perRow * 4), loops: Strands['loops'] = [], box: Strands['box'] = [1e9, 1e9, -1e9, -1e9], shift = shiftOf(c);
  const put: Put = (i, x, y, z, along, q) => {
    const v = y / rise, by = (n: 0 | 1 | 2): number => (q ? shift(q.from, q.row, n) * (1 - q.w) + shift(q.to, q.row + 1, n) * q.w : shift(x, v, n)), X = x + by(0), Y = y + by(1); points[i] = X; points[i + 1] = Y; points[i + 2] = z + by(2); points[i + 3] = along;
    box[0] = Math.min(box[0], X); box[1] = Math.min(box[1], Y); box[2] = Math.max(box[2], X); box[3] = Math.max(box[3], Y);
  };
  // No two stitches are quite the same, but a small pattern has to meet itself again after a while.
  const again = (n: number): number => Math.ceil(16 / n) * n, manyW = again(w), manyH = again(h);
  for (let b = 0; b < A.up; b++) {
    const y = b + A.bottom, line = mod(y, manyH), begin = odd(line + 7) * 90;
    for (let a = 0; a < A.across; a++) {
      const x = a + A.left, cell = mod(y, h) * w + mod(x, w), start = b * perRow + a * steps, me = line * manyW + mod(x, manyW), last = a === A.across - 1, at = bend(c, cell, y, r, me);
      if (c.signs[cell] !== NONE) loops.push({ start, cell, along: me, ends: (a ? 0 : 1) + (last ? 2 : 0) });
      const next = c.up[cell], crossing = next?.layer && c.parents[mod(y + 1, h) * w + next.c]?.length === 1 ? next.c - mod(x, w) : null;
      for (const p of shape) {
        if (p.i === STEPS && !last) continue; const [dx, dy, z, own] = at(p);
        put((start + p.i / every) * 4, x + dx, y * rise + dy, z, begin + (a + p.i / STEPS) * AROUND, crossing === null ? null : { from: x + own, to: x + crossing + own, row: y, w: p.w });
      }
    }
  }
  if (!area) loops.push(...edges(c, r, steps, A.up, put));
  return { steps, points, loops, box };
}
