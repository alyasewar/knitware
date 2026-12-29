/** Colours that go together, and how to dress a motif in them. */
import { gap, lab, nearest, type Lab } from './colour.ts';
import { rgb } from './cloth/chart.ts';
import type { Chart, Hex } from './cloth/model.ts';
import { melts, shapeOf, suits } from './harmony.ts';
import { COLOURS, COMBINATIONS } from './wada.ts';

export const TYPES = ['Best', 'Soft', 'Earthy', 'Bright', 'Dark'] as const;
export type Type = (typeof TYPES)[number];
export interface Palette { /** Its number in the book. */ number: number; names: string[]; colours: Hex[]; types: readonly Type[] }
const seen = (h: Hex): Lab => { const [r = 0, g = 0, b = 0] = rgb(h); return lab(r, g, b); }, rich = (c: Lab): number => Math.hypot(c[1], c[2]);
function typesOf(l: Lab[]): Type[] {
  const mean = (f: (c: Lab) => number): number => l.reduce((s, c) => s + f(c), 0) / l.length, light = mean((c) => c[0]), much = mean(rich), hue = (c: Lab): number => (Math.atan2(c[2], c[1]) * 180) / Math.PI, warm = l.filter((c) => rich(c) > 12 && hue(c) > -10 && hue(c) < 110).length, t: Type[] = ['Best'];
  if (much < 34 && light > 58) t.push('Soft'); if (much > 12 && much < 48 && light < 68 && warm >= l.length / 2 && l.every((c) => rich(c) < 66)) t.push('Earthy'); if (much > 46) t.push('Bright'); if (light < 48) t.push('Dark'); return t;
}
export const PALETTES: readonly Palette[] = COMBINATIONS.map((c, i) => { const colours = c.map((n) => COLOURS[n]?.[1] ?? '#888888'); return { number: i + 1, names: c.map((n) => COLOURS[n]?.[0] ?? ''), colours, types: typesOf(colours.map(seen)) }; });

const mix = (a: Hex, b: Hex): Hex => `#${rgb(a).map((v, i) => Math.round((v + (rgb(b)[i] ?? 0)) / 2).toString(16).padStart(2, '0')).join('')}`;
/** As many colours as there are yarns: a palette that is short gets a colour halfway its widest gap. */
function enough(colours: readonly Hex[], n: number): Hex[] {
  const all = [...colours].sort((a, b) => seen(a)[0] - seen(b)[0]); while (all.length < n) { let at = 1, wide = 0; for (let i = 1; i < all.length; i++) { const d = gap(seen(all[i] ?? '#000000'), seen(all[i - 1] ?? '#000000')); if (d > wide) { wide = d; at = i; } } all.splice(at, 0, mix(all[at - 1] ?? '#000000', all[at] ?? '#ffffff')); } return all;
}
const ORDERS = new Map<number, number[][]>();
function orders(n: number): number[][] { let o = ORDERS.get(n); if (!o) { o = n < 2 ? [[0]] : orders(n - 1).flatMap((p) => Array.from({ length: n }, (_, i) => [...p.slice(0, i), n - 1, ...p.slice(i)])); ORDERS.set(n, o); } return o; }
export interface Dressed { palette: Palette; /** One for every yarn. */ colours: Hex[]; score: number }
/** Every way to hand a palette to the yarns, best first. With `keep`, that yarn keeps its own colour and the palette's nearest one steps aside. */
export function ways(c: Chart, p: Palette, keep: number | null = null, shape = shapeOf(c)): Dressed[] {
  const n = c.palette.length, all = enough(p.colours, n), like = c.palette.map(seen), own = keep === null ? null : c.palette[keep]; let held = -1;
  if (own) { held = nearest(seen(own), all.map(seen)); all[held] = own; }
  const l = all.map(seen);
  return orders(n).filter((o) => keep === null || o[keep] === held).map((o) => ({ palette: p, colours: o.map((k) => all[k] ?? '#888888'), score: suits(o.map((k) => l[k] ?? [50, 0, 0]), shape, like) })).sort((a, b) => b.score - a.score);
}
/** How different the same motif looks in two sets of colours, 0 to 1. */
const unlike = (a: readonly Lab[], b: readonly Lab[], share: readonly number[]): number => Math.min(1, a.reduce((s, c, i) => s + Math.sqrt(share[i] ?? 0) * Math.sqrt(gap(c, b[i] ?? c)), 0) / a.reduce((s, _, i) => s + Math.sqrt(share[i] ?? 0), 0) / 60);
/**
 * The palettes that suit a motif, best first, but no two alike beside each other: each next one is good and unlike the ones before it
 * (maximal marginal relevance, Carbonell and Goldstein 1998). With `keep`, only palettes that go with that yarn.
 */
export function choose(c: Chart, type: Type, keep: number | null = null, most = 48): Dressed[] {
  const shape = shapeOf(c), n = Math.min(4, Math.max(2, c.palette.length)), own = keep === null ? null : c.palette[keep], mine = own ? seen(own) : null;
  const left = PALETTES.filter((p) => p.colours.length === n && p.types.includes(type) && (!mine || p.colours.some((h) => gap(seen(h), mine) < 500))).map((p) => ways(c, p, keep, shape)[0]).filter((d) => d !== undefined).map((d) => ({ d, l: d.colours.map(seen), far: 1 })).sort((a, b) => b.d.score - a.d.score);
  // First the palettes in which no two yarns melt together, then the best of the others. The weakest third never shows, however different it is.
  const good = left.slice(0, Math.max(14, Math.ceil(left.length * 0.67))), out: Dressed[] = [];
  for (const pool of [good.filter((q) => !melts(q.l, shape)), good.filter((q) => melts(q.l, shape))]) while (pool.length && out.length < most) {
    let at = 0, best = -Infinity; pool.forEach((q, i) => { const v = q.d.score + 0.9 * q.far; if (v > best) { best = v; at = i; } });
    const [took] = pool.splice(at, 1); if (!took) break; out.push(took.d); for (const q of good) q.far = Math.min(q.far, unlike(q.l, took.l, shape.share));
  }
  return out;
}
