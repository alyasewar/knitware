/** Stitch types on a chart. A chart keeps one letter per square, in the same order as its colours; “.” is a plain knit. */
import type { Chart } from './model.ts';

interface Stitch {
  name: string;
  /** What to do on the front, and the same stitch seen from the back. */
  front: string; back: string;
  /** Stitches it takes off the left needle, and leaves on the right one. */
  uses: number; leaves: number;
  /** The drawing on squared paper, in a 10 × 10 square. */
  path: string;
}
const one = (name: string, front: string, back: string, uses: number, leaves: number, path: string): Stitch => ({ name, front, back, uses, leaves, path });
export const PLAIN = '.', TAIL = '>', NONE = 'x';
export const STITCHES: Record<string, Stitch> = {
  '.': one('Knit', 'k', 'p', 1, 1, ''), p: one('Purl', 'p', 'k', 1, 1, 'M2.6 5H7.4'), o: one('Yarn over', 'yo', 'yo', 0, 1, 'M7.4 5A2.4 2.4 0 1 1 2.6 5 2.4 2.4 0 1 1 7.4 5'),
  '/': one('2 together, leans right', 'k2tog', 'p2tog', 2, 1, 'M2.5 8 7.5 2'), '\\': one('2 together, leans left', 'ssk', 'ssp', 2, 1, 'M2.5 2 7.5 8'), q: one('Purl 2 together', 'p2tog', 'k2tog', 2, 1, 'M2.5 8 7.5 2M1.8 3H4.6'),
  '^': one('3 together, stands straight', 'cdd', 'cddp', 3, 1, 'M2 8 5 2.5 8 8M5 2.5V8'), r: one('3 together, leans right', 'k3tog', 'p3tog', 3, 1, 'M2 8 7.6 2M5.4 8 6.2 3.5'), l: one('3 together, leans left', 'sssk', 'sssp', 3, 1, 'M8 8 2.4 2M4.6 8 3.8 3.5'),
  t: one('Knit through the back', 'ktbl', 'ptbl', 1, 1, 'M3 8 7 3.5Q7 2 5 2T3 3.5L7 8'), '+': one('Make 1', 'm1', 'm1p', 0, 1, 'M5 2V8M2 5H8'), m: one('Make 1, leans left', 'm1l', 'm1p', 0, 1, 'M4 2V8H8'), n: one('Make 1, leans right', 'm1r', 'm1p', 0, 1, 'M6 2V8H2'), x: one('No stitch', '', '', 0, 0, ''),
};
/** A cable is one letter for its left square, then tails. “Right” leans right: its back needle waits behind. */
export interface Cable { name: string; /** Stitches that lie in front, and behind. */ over: number; under: number; right: boolean; /** The ones behind are purled, so the front ones travel over a purl ground. */ purl: boolean; text: string }
const pair = (over: number, under: number, purl: boolean, r: string, l: string): [string, Cable][] => {
  const n = over + under, name = purl ? `${over} over ${under} purl` : `Cable ${n}`, it = { over, under, purl }; return [[r, { ...it, name: `${name}, leans right`, right: true, text: `${purl ? 't' : 'c'}${n}b` }], [l, { ...it, name: `${name}, leans left`, right: false, text: `${purl ? 't' : 'c'}${n}f` }]];
};
export const CABLES: Partial<Record<string, Cable>> = Object.fromEntries([...pair(1, 1, false, 'a', 'b'), ...pair(2, 2, false, 'c', 'd'), ...pair(3, 3, false, 'e', 'f'), ...pair(4, 4, false, 'G', 'H'), ...pair(5, 5, false, 'I', 'J'), ...pair(6, 6, false, 'K', 'L'), ...pair(1, 1, true, 'A', 'B'), ...pair(2, 1, true, 'C', 'D'), ...pair(2, 2, true, 'E', 'F')]);
/** In a row, how many squares of a cable lie left of its crossing. */
export const leftOf = (c: Cable): number => (c.right ? c.under : c.over);
export const signName = (s: string): string => CABLES[s]?.name ?? STITCHES[s]?.name ?? 'Knit';
export const wide = (s: string): number => { const c = CABLES[s]; return c ? c.over + c.under : 1; };
/** Which way every stitch faces, seen from the front: 1 for a knit, -1 for a purl. */
export function facesOf(signs: string): Int8Array {
  const out = Int8Array.from(signs, (s) => (s === 'p' || s === 'q' ? -1 : 1));
  Array.from(signs).forEach((s, i) => { const c = CABLES[s]; if (c?.purl) out.fill(-1, c.right ? i : i + c.over, c.right ? i + c.under : i + c.over + c.under); }); return out;
}

const plain = (c: Chart): string => PLAIN.repeat(c.w * c.h), pack = (c: Chart, signs: string): Chart => { const { signs: _, ...rest } = c; return /[^.]/.test(signs) ? { ...rest, signs } : rest; };
export const signAt = (c: Chart, x: number, y: number): string => c.signs?.[(((y % c.h) + c.h) % c.h) * c.w + (((x % c.w) + c.w) % c.w)] ?? PLAIN;
/** A cable that lost part of itself becomes plain knitting. */
export function tidy(signs: string, w: number): string {
  let out = '';
  for (let i = 0; i < signs.length; ) {
    const s = signs[i] ?? PLAIN, n = wide(s), whole = n === 1 || ((i % w) + n <= w && signs.slice(i + 1, i + n) === TAIL.repeat(n - 1));
    out += s === TAIL || !whole ? PLAIN : signs.slice(i, i + n); i += whole ? n : 1;
  }
  return out;
}
/** Every tool that moves squares moves the stitch types with them. `from` says which old square lands here. */
export function moved(old: Chart, next: Chart, from: (x: number, y: number) => [number, number] | null): Chart {
  if (!old.signs) return next;
  let s = ''; for (let y = 0; y < next.h; y++) for (let x = 0; x < next.w; x++) { const f = from(x, y); s += f ? signAt(old, ...f) : PLAIN; }
  return pack(next, tidy(s, next.w));
}
const FLIP: Record<string, string> = { '/': '\\', '\\': '/', r: 'l', l: 'r', m: 'n', n: 'm', ...Object.fromEntries(['ab', 'cd', 'ef', 'GH', 'IJ', 'KL', 'AB', 'CD', 'EF'].flatMap(([r = '', l = '']) => [[r, l], [l, r]])) };
/** Seen in a mirror a right cable leans left, and its letter moves to the other end. */
export function mirrored(old: Chart, next: Chart): Chart {
  if (!old.signs) return next;
  let out = '';
  for (let y = 0; y < old.h; y++) { const row = Array.from(old.signs.slice(y * old.w, (y + 1) * old.w)).reverse(); for (let x = 0; x < row.length; x++) { const n = wide(row[x] ?? PLAIN); if (n > 1) { row[x - n + 1] = row[x] ?? PLAIN; row[x] = TAIL; } } out += row.map((s) => FLIP[s] ?? s).join(''); }
  return pack(next, tidy(out, old.w));
}
/** Puts one stitch type down. Whatever cable was in the way goes. */
export function setSign(c: Chart, x: number, y: number, s: string): Chart {
  const n = wide(s), signs = Array.from(c.signs ?? plain(c)), at = Math.min(x, c.w - n), row = y * c.w; if (at < 0) return c;
  for (let i = 0; i < n; i++) signs[row + at + i] = i ? TAIL : s;
  return pack(c, tidy(signs.join(''), c.w));
}
export const stitchesIn = (c: Chart, y: number): { uses: number; leaves: number } => Array.from({ length: c.w }, (_, x) => signAt(c, x, y)).reduce((a, s) => { const t = STITCHES[s]; return { uses: a.uses + (t?.uses ?? 1), leaves: a.leaves + (t?.leaves ?? 1) }; }, { uses: 0, leaves: 0 });
/** The first row that cannot be knitted, because it needs more or fewer stitches than the row under it left. */
export function wontKnit(c: Chart): string | null {
  if (!c.signs) return null;
  for (let y = 1; y < c.h; y++) {
    const have = stitchesIn(c, y - 1).leaves, need = stitchesIn(c, y).uses, d = Math.abs(need - have), st = `${d} stitch${d === 1 ? '' : 'es'}`;
    if (need > have) return `Row ${y + 1} needs ${st} more than row ${y} leaves. Add a yarn over, or take out a decrease.`;
    if (need < have) return `Row ${y + 1} leaves ${st} unused. Add a decrease, or take out a yarn over.`;
  }
  return null;
}
