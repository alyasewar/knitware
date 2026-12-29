/** From a photo to a motif. It looks at the photo itself to tell what it is: real knitting, a drawn chart, or any other picture. */
import { groups, howMany, lab, nearest } from './colour.ts';
import { hex, make } from './cloth/chart.ts';
import type { Chart } from './cloth/model.ts';
import { findSquares, isChart, readDrawn, type Squares } from './drawn.ts';
import { flatOf, gaugeOf, readStitches, tileOf, type Flat, type Gauge, type Knitted, type Tile } from './knitted.ts';
import { straighten, type Corners, type Pixels } from './photo.ts';

export type Kind = 'knitted' | 'chart' | 'picture';
/** What she chose. Nothing chosen means: as the photo suggests. */
export interface Ask { corners: Corners; kind?: Kind | undefined; across?: number | undefined; up?: number | undefined; yarns?: number | undefined; repeat?: boolean | undefined; /** 0 is only big shapes, 1 every thin line. */ detail?: number | undefined }
export interface Answer { chart: Chart; kind: Kind; across: number; up: number; yarns: number; /** There is something that repeats, and whether the chart is just that. */ repeats: boolean; repeat: boolean }
export const MOST = 96;
const bound = (n: number, most: number): number => Math.max(2, Math.min(most, Math.round(n)));

/** The middle of something bigger than a motif may be. */
function trim(f: Flat): Flat { const w = Math.min(MOST, f.w), h = Math.min(MOST, f.h), x0 = (f.w - w) >> 1, y0 = (f.h - h) >> 1; return w === f.w && h === f.h ? f : { ...f, w, h, cells: Array.from({ length: w * h }, (_, i) => f.cells[(y0 + Math.floor(i / w)) * f.w + x0 + (i % w)] ?? 0) }; }
/** A repeat may start anywhere. It starts where the least is cut in two, so the motif lies whole in the middle. */
function settle(f: Flat): Flat {
  const count = f.palette.map((_, c) => f.cells.filter((v) => v === c).length), ground = count.indexOf(Math.max(...count)), at = (x: number, y: number): number => f.cells[((y + f.h) % f.h) * f.w + ((x + f.w) % f.w)] ?? 0;
  const cut = (n: number, m: number, get: (a: number, b: number) => number): number => { const l = Array.from({ length: n }, (_, a) => { let s = 0; for (let b = 0; b < m; b++) s += (get(a, b) !== ground ? 1 : 0) + (get(a - 1, b) !== ground ? 1 : 0); return s; }), least = Math.min(...l), good = l.map((v) => v === least); let best = 0, run = -1; good.forEach((g, a) => { if (!g) return; let k = 0; while (k < n && good[(a + k) % n]) k++; if (k > run) { run = k; best = (a + (k >> 1)) % n; } }); return best; };
  const x0 = cut(f.w, f.h, at), y0 = cut(f.h, f.w, (y, x) => at(x, y)); return { ...f, cells: f.cells.map((_, i) => at((i % f.w) + x0, Math.floor(i / f.w) + y0)) };
}
/** The yarn there is most of comes first: that is the ground. */
function chartOf(f: Flat): Chart {
  const count = f.palette.map((_, c) => f.cells.filter((v) => v === c).length), order = f.palette.map((_, i) => i).filter((i) => (count[i] ?? 0) > 0).sort((a, b) => (count[b] ?? 0) - (count[a] ?? 0)), palette = order.map((i) => hex(f.palette[i] ?? [0, 0, 0])); if (palette.length < 2) palette.push('#2b3a55');
  return make(f.w, f.h, palette, (x, y) => order.indexOf(f.cells[(f.h - 1 - y) * f.w + x] ?? 0));
}

/** Any picture: every stitch takes the colour most of it has. A mean would invent pinks between red and white. */
function readPicture(p: Pixels, across: number, up: number, yarns: number, detail: number): Flat {
  const n = p.w * p.h, L = Array.from({ length: n }, (_, i) => lab(p.data[i * 4] ?? 0, p.data[i * 4 + 1] ?? 0, p.data[i * 4 + 2] ?? 0)), small = 40, tall = Math.max(4, Math.round((small * p.h) / p.w)), few = Array.from({ length: small * tall }, (_, i) => L[Math.floor(((Math.floor(i / small) + 0.5) / tall) * p.h) * p.w + Math.floor((((i % small) + 0.5) / small) * p.w)] ?? [50, 0, 0] as const);
  const k = yarns || Math.min(4, howMany(few, small)), { middles } = groups(L, k), own = L.map((c) => nearest(c, middles)), size = middles.map((_, c) => own.filter((o) => o === c).length), most = Math.max(...size), votes = new Float32Array(across * up * k);
  // Thin lines are rare colours. The more detail, the more a rare colour counts.
  const push = size.map((s) => (s === most ? 1 : 1 + Math.max(0, detail - 0.35) * 3)); own.forEach((c, i) => { const j = (Math.floor((Math.floor(i / p.w) * up) / p.h) * across + Math.floor(((i % p.w) * across) / p.w)) * k + c; votes[j] = (votes[j] ?? 0) + (push[c] ?? 1); });
  let cells = Array.from({ length: across * up }, (_, i) => { let b = 0; for (let c = 1; c < k; c++) if ((votes[i * k + c] ?? 0) > (votes[i * k + b] ?? 0)) b = c; return b; });
  // Less detail: a stitch alone among another colour joins it.
  for (let t = 0; t < Math.round((0.6 - detail) * 7); t++) { const from = cells; cells = from.map((mine, i) => { const near = new Array<number>(k).fill(0); for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) { const x = Math.min(across - 1, Math.max(0, (i % across) + a)), y = Math.min(up - 1, Math.max(0, Math.floor(i / across) + b)), c = from[y * across + x] ?? 0; near[c] = (near[c] ?? 0) + 1; } const top = near.indexOf(Math.max(...near)); return (near[top] ?? 0) >= 5 ? top : mine; }); }
  const palette = middles.map((_, c) => { const l = own.flatMap((o, i) => (o === c && i % 3 === 0 ? [i] : [])); return [0, 1, 2].map((q) => { const s = l.map((i) => p.data[i * 4 + q] ?? 0).sort((a, b) => a - b); return s[s.length >> 1] ?? 128; }) as [number, number, number]; });
  return { w: across, h: up, cells, palette };
}

/** Keeps what it already worked out, so turning a knob is quick and only moving the frame is slow. */
export function reader(photo: Pixels): (ask: Ask) => Answer {
  let key = '', big: Pixels = photo, gauge: Gauge | null = null, squares: Squares | null = null, knit: { key: string; k: Knitted; tile: Tile | null } | null = null, small: Pixels | null = null;
  return (ask) => {
    const now = JSON.stringify(ask.corners); if (now !== key) { key = now; const [a, b, c, d] = ask.corners, size = Math.max(Math.hypot(a.x - b.x, a.y - b.y), Math.hypot(d.x - c.x, d.y - c.y), Math.hypot(a.x - d.x, a.y - d.y), Math.hypot(b.x - c.x, b.y - c.y)); big = straighten(photo, ask.corners, Math.max(60, Math.min(1000, Math.round(size)))); gauge = squares = knit = small = null; }
    squares ??= findSquares(big); const drawn = !ask.kind && isChart(big, squares); if (!drawn && ask.kind !== 'chart' && ask.kind !== 'picture') gauge ??= gaugeOf(big);
    const kind: Kind = ask.kind ?? (drawn ? 'chart' : (gauge?.sure ?? 0) > 0.2 ? 'knitted' : 'picture');
    if (kind === 'chart') {
      const s = (ask.across && ask.across !== squares.across) || (ask.up && ask.up !== squares.up) ? findSquares(big, ask.across, ask.up) : squares, f = readDrawn(big, s, ask.yarns), chart = chartOf(trim(f)); return { chart, kind, across: s.across, up: s.up, yarns: chart.palette.length, repeats: false, repeat: false };
    }
    if (kind === 'knitted') {
      const g = gauge ?? gaugeOf(big), wide = Math.hypot(...g.across), k = ask.across ? big.w / ask.across / wide : 1, used: Gauge = { ...g, across: [g.across[0] * k, g.across[1] * k], down: [g.down[0] * k, g.down[1] * k] }, id = `${ask.across ?? 0}`; if (knit?.key !== id) { const read = readStitches(big, used); knit = { key: id, k: read, tile: tileOf(read) }; }
      const { k: read, tile } = knit, repeats = tile !== null && (tile.w < read.w || tile.h < read.h), repeat = repeats && (ask.repeat ?? true), f = flatOf(read, ask.yarns ?? 0, repeat ? tile : null), chart = chartOf(repeat ? settle(f) : trim(f)); return { chart, kind, across: read.w, up: read.h, yarns: chart.palette.length, repeats, repeat };
    }
    small ??= straighten(big, [{ x: 0, y: 0 }, { x: big.w, y: 0 }, { x: big.w, y: big.h }, { x: 0, y: big.h }], Math.min(420, Math.max(big.w, big.h)));
    // A stitch is wider than it is tall, so there are more rows than the shape of the picture suggests.
    const RISE = 0.78, natural = Math.min(40, MOST * RISE * (big.w / big.h)), across = bound(ask.across ?? natural, MOST), up = bound((across * big.h) / big.w / RISE, MOST), chart = chartOf(readPicture(small, across, up, ask.yarns ?? 0, ask.detail ?? 0.5)); return { chart, kind, across, up, yarns: chart.palette.length, repeats: false, repeat: false };
  };
}
