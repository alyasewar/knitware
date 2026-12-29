/** Colours that go together, and how to dress a motif in them. */
import { gap, lab, type Lab } from './colour.ts';
import { rgb } from './cloth/chart.ts';
import type { Chart, Hex } from './cloth/model.ts';
import { COLOURS, COMBINATIONS } from './wada.ts';

export const TYPES = ['All', 'Quiet', 'Pastel', 'Earthy', 'Warm', 'Cool', 'Bright', 'Dark'] as const;
export type Type = (typeof TYPES)[number];
export interface Palette { /** Its number in the book. */ number: number; names: string[]; colours: Hex[]; types: readonly Type[]; /** How clearly a motif shows in it. */ clear: number }
const seen = (h: Hex): Lab => { const [r = 0, g = 0, b = 0] = rgb(h); return lab(r, g, b); }, rich = (c: Lab): number => Math.hypot(c[1], c[2]);
function typesOf(l: Lab[]): Type[] {
  const mean = (f: (c: Lab) => number): number => l.reduce((s, c) => s + f(c), 0) / l.length, light = mean((c) => c[0]), much = mean(rich), hue = (c: Lab): number => (Math.atan2(c[2], c[1]) * 180) / Math.PI, coloured = l.filter((c) => rich(c) > 12), warm = coloured.filter((c) => hue(c) > -35 && hue(c) < 100).length, t: Type[] = ['All'];
  if (much < 26) t.push('Quiet'); if (light > 68 && much < 42) t.push('Pastel'); if (much > 12 && much < 48 && light < 66 && warm >= l.length / 2 && l.every((c) => rich(c) < 66)) t.push('Earthy');
  if (coloured.length && warm === coloured.length) t.push('Warm'); if (coloured.length && warm === 0) t.push('Cool'); if (much > 50) t.push('Bright'); if (light < 42) t.push('Dark'); return t;
}
/** Knitting mixes colours by eye, so two yarns of nearly the same lightness melt into each other. */
const clear = (l: Lab[]): number => { let least = Infinity; l.forEach((a, i) => l.slice(i + 1).forEach((b) => { least = Math.min(least, Math.abs(a[0] - b[0]) + 0.35 * Math.sqrt(gap(a, b))); })); return least; };
export const PALETTES: readonly Palette[] = COMBINATIONS.map((c, i) => { const colours = c.map((n) => COLOURS[n]?.[1] ?? '#888888'), l = colours.map(seen); return { number: i + 1, names: c.map((n) => COLOURS[n]?.[0] ?? ''), colours, types: typesOf(l), clear: clear(l) }; }).filter((p) => p.clear > 14);

/** Palettes with as many colours as the motif has yarns (or four, when it has more). With `beside`, the ones that hold a colour like it come first. */
export function choose(yarns: number, type: Type, beside: Hex | null = null): Palette[] {
  const l = PALETTES.filter((p) => p.colours.length === Math.min(4, Math.max(2, yarns)) && p.types.includes(type)); if (!beside) return l;
  const mine = seen(beside), far = (p: Palette): number => Math.min(...p.colours.map((c) => gap(seen(c), mine))); return l.map((p) => ({ p, d: far(p) })).filter((q) => q.d < 900).sort((a, b) => a.d - b.d).map((q) => q.p);
}
const mix = (a: Hex, b: Hex): Hex => `#${rgb(a).map((v, i) => Math.round((v + (rgb(b)[i] ?? 0)) / 2).toString(16).padStart(2, '0')).join('')}`;
/** Dark yarn stays dark and light yarn stays light, so the motif still reads. `turn` hands the colours round. With `keep`, that yarn takes the colour most like its own. */
export function dress(c: Chart, colours: readonly Hex[], turn = 0, keep: number | null = null): Chart {
  const light = (h: Hex): number => seen(h)[0], n = c.palette.length, all = [...colours].sort((a, b) => light(a) - light(b)); while (all.length < n) { let at = 1, wide = 0; for (let i = 1; i < all.length; i++) { const d = gap(seen(all[i] ?? '#000000'), seen(all[i - 1] ?? '#000000')); if (d > wide) { wide = d; at = i; } } all.splice(at, 0, mix(all[at - 1] ?? '#000000', all[at] ?? '#ffffff')); }
  const order = c.palette.map((h, i) => ({ i, l: light(h) })).sort((a, b) => a.l - b.l), palette = [...c.palette]; order.forEach(({ i }, k) => { palette[i] = all[(k + turn) % n] ?? palette[i] ?? '#888888'; });
  if (keep !== null && c.palette[keep]) { const mine = seen(c.palette[keep]), like = palette.reduce((b, h, i) => (gap(seen(h), mine) < gap(seen(palette[b] ?? h), mine) ? i : b), 0); [palette[keep], palette[like]] = [palette[like] ?? '#888888', palette[keep] ?? '#888888']; palette[keep] = c.palette[keep]; }
  return { ...c, palette };
}
