/**
 * Which colours suit which yarn. Three things are weighed for the motif at hand:
 *  - harmony of every two yarns that touch, by the model Ou and Luo (2006) fitted to people's judgements of 1431 colour pairs;
 *  - legibility: two yarns that touch need a difference in lightness, or the motif melts;
 *  - calm: strong colours belong in small areas (Moon and Spencer 1944 give the idea, the measure here is a simple one).
 */
import type { Lab } from './colour.ts';
import type { Chart } from './cloth/model.ts';

const rad = Math.PI / 180, { tanh, sin, exp, hypot, abs } = Math;
/** How well a colour sits in a pair on its own account: yellows do when light, and strong reds less so. */
function hue([L, a, b]: Lab): number { const h = (Math.atan2(b, a) / rad + 360) % 360, c = hypot(a, b), t = (90 - h) / 10; return (0.5 + 0.5 * tanh(-2 + 0.5 * c)) * (-0.08 - 0.14 * sin((h + 50) * rad) - 0.07 * sin((2 * h + 90) * rad) + ((0.22 * L - 12.8) / 10) * exp(t - exp(t))); }
/** Ou and Luo's harmony of two colours in CIELAB, from about -1.2 to 1.5. */
export function harmony(p: Lab, q: Lab): number {
  const cp = hypot(p[1], p[2]), cq = hypot(q[1], q[2]), dC = cp - cq, dH2 = Math.max(0, (p[1] - q[1]) ** 2 + (p[2] - q[2]) ** 2 - dC ** 2);
  const chroma = 0.04 + 0.53 * tanh(0.8 - 0.045 * Math.sqrt(dH2 + (dC / 1.46) ** 2)), light = 0.28 + 0.54 * tanh(-3.88 + 0.029 * (p[0] + q[0])) + 0.14 + 0.15 * tanh(-2 + 0.2 * abs(p[0] - q[0]));
  return chroma + light + hue(p) + hue(q);
}

/** How much of the motif each yarn covers, and how much of all its borders lies between every two yarns. Both add up to 1. */
export interface Shape { share: number[]; border: number[][]; }
export function shapeOf(c: Chart): Shape {
  const n = c.palette.length, share = Array<number>(n).fill(0), border = share.map(() => Array<number>(n).fill(0)), at = (i: number): number => c.cells[i] ?? 0; let all = 0;
  for (let i = 0; i < c.cells.length; i++) {
    const p = at(i); share[p] = (share[p] ?? 0) + 1;
    for (const q of [(i + 1) % c.w ? at(i + 1) : p, i + c.w < c.cells.length ? at(i + c.w) : p]) if (q !== p) { const [a, b] = p < q ? [p, q] : [q, p], row = border[a]; if (row) row[b] = (row[b] ?? 0) + 1; all++; }
  }
  return { share: share.map((v) => v / c.cells.length), border: border.map((r) => r.map((v) => v / (all || 1))) };
}

/** Enough difference in lightness for two yarns to stay apart at arm's length, and the most colour a whole piece carries calmly. */
export const APART = 30, CALM = 24;
/** Below this part of APART two yarns that touch melt into one, whatever their hues. */
const MELTS = 0.45;
/** Do two yarns that touch lie too close in lightness? */
export const melts = (l: readonly Lab[], { border }: Shape): boolean => border.some((r, i) => r.some((w, j) => w > 0.04 && abs((l[i]?.[0] ?? 0) - (l[j]?.[0] ?? 0)) < APART * MELTS));
/** Higher is better. `like` is how light each yarn was before: keeping that order keeps a ghost pale and a moth's body dark. */
export function suits(l: readonly Lab[], { share, border }: Shape, like: readonly Lab[]): number {
  let fit = 0, read = 0, least = 1, order = 0, pairs = 0, much = 0;
  l.forEach((p, i) => {
    much += (share[i] ?? 0) * hypot(p[1], p[2]);
    l.forEach((q, j) => {
      if (j <= i) return; const w = border[i]?.[j] ?? 0, clear = Math.min(1, abs(p[0] - q[0]) / APART); fit += w * harmony(p, q); read += w * clear; if (w > 0.04) least = Math.min(least, clear);
      pairs++; order += Math.sign(p[0] - q[0]) * Math.sign((like[i]?.[0] ?? 0) - (like[j]?.[0] ?? 0));
    });
  });
  return fit + read + 0.8 * least - (least < MELTS ? 2 : 0) + 0.35 * (order / (pairs || 1)) - 0.02 * Math.max(0, much - CALM);
}
