/** Measures the colour picker. Run with `node tools/colours.ts`. The numbers are quoted in docs/methods.md. */
import { fromRows } from '../src/cloth/chart.ts';
import { rgb } from '../src/cloth/chart.ts';
import { DESIGNS } from '../src/cloth/designs.ts';
import { dice } from '../src/cloth/generators.ts';
import { lab, type Lab } from '../src/colour.ts';
import { harmony, shapeOf } from '../src/harmony.ts';
import { choose, PALETTES } from '../src/palette.ts';
import { COLOURS, COMBINATIONS } from '../src/wada.ts';

const seen = (h: string): Lab => { const [r = 0, g = 0, b = 0] = rgb(h); return lab(r, g, b); }, all = COLOURS.map((c) => seen(c[1])), mean = (l: number[]): number => l.reduce((s, v) => s + v, 0) / l.length;
const pairs = (c: readonly number[]): [number, number][] => c.flatMap((a, i) => c.slice(i + 1).map((b): [number, number] => [a, b])), score = ([a, b]: [number, number]): number => harmony(all[a] ?? [0, 0, 0], all[b] ?? [0, 0, 0]);
/** Chance that a pair of Wada's scores above a pair he did not use; 0.5 is a coin. */
function auc(yes: number[], no: number[]): number { const s = [...no].sort((a, b) => a - b), below = (v: number): number => { let l = 0, h = s.length; while (l < h) { const m = (l + h) >> 1; if ((s[m] ?? 0) < v) l = m + 1; else h = m; } return l; }; return mean(yes.map(below)) / s.length; }
/** The colours of every pair are drawn again from the colours he used, as often as he used them, so only the pairing is tested. */
function test(name: string, l: [number, number][]): void {
  const yes = l.map(score), pool = l.flat(), r = dice(1), again = (): [number, number] => { let a = 0, b = 0; while (a === b) { a = pool[Math.floor(r() * pool.length)] ?? 0; b = pool[Math.floor(r() * pool.length)] ?? 0; } return [a, b]; }, no = Array.from({ length: 40000 }, () => score(again())), a = auc(yes, no);
  const boot = Array.from({ length: 1000 }, () => auc(yes.map(() => yes[Math.floor(r() * yes.length)] ?? 0), no)).sort((p, q) => p - q);
  console.log(`${name}: ${l.length} pairs, harmony ${mean(yes).toFixed(3)} against ${mean(no).toFixed(3)} for re-drawn pairs, AUC ${a.toFixed(3)} (95% ${boot[25]?.toFixed(3)}-${boot[974]?.toFixed(3)})`);
}
test('two colours', COMBINATIONS.filter((c) => c.length === 2).flatMap(pairs)); test('all sizes', COMBINATIONS.flatMap(pairs));

/** Smallest difference in lightness between yarns that touch along more than 4% of the borders. */
const least = (l: Lab[], border: number[][]): number => Math.min(...border.flatMap((r, i) => r.flatMap((w, j) => (w > 0.04 ? [Math.abs((l[i]?.[0] ?? 0) - (l[j]?.[0] ?? 0))] : []))));
const old: number[] = [], now: number[] = [], rich = (c: Lab): number => Math.hypot(c[1], c[2]), muchOld: number[] = [], muchNow: number[] = [];
for (const d of DESIGNS) {
  const c = fromRows(d.rows.split(' '), d.palette), { border, share } = shapeOf(c), much = (l: Lab[]): number => l.reduce((s, q, i) => s + (share[i] ?? 0) * rich(q), 0), order = c.palette.map((h, i) => ({ i, l: seen(h)[0] })).sort((a, b) => a.l - b.l);
  for (const p of PALETTES.filter((q) => q.colours.length === c.palette.length).slice(0, 7)) { const s = p.colours.map(seen).sort((a, b) => a[0] - b[0]), l: Lab[] = []; order.forEach(({ i }, k) => { l[i] = s[k] ?? [0, 0, 0]; }); old.push(least(l, border)); muchOld.push(much(l)); }
  for (const q of choose(c, 'Best').slice(0, 7)) { const l = q.colours.map(seen); now.push(least(l, border)); muchNow.push(much(l)); }
}
const melt = (l: number[]): string => `${l.filter((v) => v < 12).length} of ${l.length}`;
console.log(`first seven palettes on the eight motifs. Yarns that melt together: by the book's order ${melt(old)}, chosen ${melt(now)}. Mean least gap in lightness ${mean(old).toFixed(1)} and ${mean(now).toFixed(1)}. Mean chroma of the piece ${mean(muchOld).toFixed(1)} and ${mean(muchNow).toFixed(1)}.`);
