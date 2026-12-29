import type { Chart, Hex, Row } from './model.ts';
import { CABLES, mirrored, moved, signAt, STITCHES, stitchesIn, TAIL } from './signs.ts';

export const blank = (w: number, h: number, palette: Hex[]): Chart => ({ w, h, palette, cells: new Array<number>(w * h).fill(0) });
export const wrap = (n: number, size: number): number => ((n % size) + size) % size;
export const cell = (c: Chart, x: number, y: number): number => c.cells[wrap(y, c.h) * c.w + wrap(x, c.w)] ?? 0;
export const make = (w: number, h: number, palette: Hex[], at: (x: number, y: number) => number): Chart =>
  ({ w, h, palette, cells: Array.from({ length: w * h }, (_, i) => at(i % w, Math.floor(i / w))) });

/** Drawn from the top, as you would type it. A dot is colour 0. */
export const fromRows = (rows: string[], palette: Hex[]): Chart =>
  make(rows[0]?.length ?? 0, rows.length, palette, (x, y) => Number(rows[rows.length - 1 - y]?.[x]?.replace('.', '0') ?? 0));

/** What a chart keeps when its squares change: its swatch, and whether it is knitted round. */
const kept = ({ gauge, yarn, round, wool, craft, tile }: Chart): Partial<Chart> => ({ ...(gauge ? { gauge } : {}), ...(yarn ? { yarn } : {}), ...(round ? { round } : {}), ...(wool ? { wool } : {}), ...(craft ? { craft } : {}), ...(tile ? { tile } : {}) });
const remake = (c: Chart, w: number, h: number, from: (x: number, y: number) => [number, number] | null): Chart => moved(c, { ...make(w, h, c.palette, (x, y) => { const f = from(x, y); return f ? cell(c, ...f) : 0; }), ...kept(c) }, from);
export const resize = (c: Chart, w: number, h: number): Chart => remake(c, w, h, (x, y) => (x < c.w && y < c.h ? [x, y] : null));
/** Puts in one empty row or stitch, or takes one out, `at` counted from the bottom or the left. */
export function splice(c: Chart, what: 'row' | 'stitch', at: number, by: 1 | -1): Chart {
  const old = (n: number): number | null => (n < at ? n : by < 0 ? n + 1 : n === at ? null : n - 1), row = what === 'row';
  return remake(c, c.w + (row ? 0 : by), c.h + (row ? by : 0), (x, y) => { const n = old(row ? y : x); return n === null ? null : row ? [x, n] : [n, y]; });
}
/** Takes a colour away. Its stitches get the colour nearest to it. */
export function dropColour(c: Chart, i: number): Chart {
  const mine = c.palette[i], left = c.palette.filter((_, j) => j !== i); if (mine === undefined || !left.length) return c;
  const to = left.reduce((b, h, j) => (apart(rgb(mine), rgb(h)) < apart(rgb(mine), rgb(left[b] ?? h)) ? j : b), 0); return { ...c, palette: left, cells: c.cells.map((v) => (v === i ? to : v > i ? v - 1 : v)) };
}
export const shift = (c: Chart, dx: number, dy: number): Chart => remake(c, c.w, c.h, (x, y) => [x - dx, y - dy]);
export const crop = (c: Chart, x: number, y: number, w: number, h: number): Chart => remake(c, w, h, (a, b) => [x + a, y + b]);
/** The chart laid out as often as it repeats in the preview, but never so big that a phone gives up. */
export function tiled(c: Chart): Chart { const [a, b] = c.tile ?? [1, 1], most = (n: number, size: number): number => Math.max(1, Math.min(n, Math.floor(160 / size))), x = most(a, c.w), y = most(b, c.h); return x * y === 1 ? c : crop(c, 0, 0, c.w * x, c.h * y); }
export const mirror = (c: Chart): Chart => mirrored(c, { ...make(c.w, c.h, c.palette, (x, y) => cell(c, c.w - 1 - x, y)), ...kept(c) });
/** Puts a copied piece down with its bottom left square at x, y. What falls off the edge is lost. */
export function stamp(c: Chart, piece: Chart, x: number, y: number): Chart {
  const cells = [...c.cells], signs = Array.from(c.signs ?? '.'.repeat(cells.length));
  for (let b = 0; b < piece.h; b++) for (let a = 0; a < piece.w; a++) if (x + a >= 0 && x + a < c.w && y + b >= 0 && y + b < c.h) { const i = (y + b) * c.w + x + a; cells[i] = Math.min(c.palette.length - 1, cell(piece, a, b)); signs[i] = signAt(piece, a, b); }
  const next = { ...c, cells, signs: signs.join('') }; return moved(next, next, (a, b) => [a, b]);
}

export function flood(c: Chart, x: number, y: number, to: number): Chart {
  const from = cell(c, x, y), cells = [...c.cells], todo: [number, number][] = [[x, y]];
  if (from === to) return c;
  for (let p = todo.pop(); p; p = todo.pop()) {
    const [a, b] = p;
    if (a < 0 || b < 0 || a >= c.w || b >= c.h || cells[b * c.w + a] !== from) continue;
    cells[b * c.w + a] = to;
    todo.push([a + 1, b], [a - 1, b], [a, b + 1], [a, b - 1]);
  }
  return { ...c, cells };
}

/** The longest strand carried loose behind the work. Long ones catch on fingers. */
export function longestStrand(c: Chart): { stitches: number; row: number } {
  let worst = { stitches: 0, row: 0 };
  for (let y = 0; y < c.h; y++) {
    const row = c.cells.slice(y * c.w, (y + 1) * c.w), colours = new Set(row);
    if (colours.size < 2) continue;
    for (const k of colours) {
      let run = 0;
      for (const v of [...row, ...row]) { run = v === k ? 0 : run + 1; if (run > worst.stitches) worst = { stitches: run, row: y + 1 }; }
    }
  }
  return worst;
}

const NAMES: [string, number, number, number][] = [
  ['white', 250, 250, 248], ['cream', 240, 230, 208], ['sand', 208, 184, 150], ['brown', 110, 72, 46], ['black', 28, 26, 28], ['grey', 140, 140, 142],
  ['red', 190, 30, 45], ['burgundy', 100, 20, 38], ['pink', 236, 160, 180], ['mauve', 180, 122, 145], ['orange', 236, 110, 50], ['yellow', 240, 196, 60],
  ['green', 70, 130, 80], ['dark green', 45, 80, 50], ['sage', 160, 180, 150], ['teal', 40, 130, 130], ['blue', 45, 100, 185], ['navy', 28, 42, 90], ['sky', 160, 200, 235], ['purple', 120, 85, 165],
];
export const rgb = (h: Hex): [number, number, number] => [1, 3, 5].map((i) => Number.parseInt(h.slice(i, i + 2), 16)) as [number, number, number];
export const hex = (c: readonly number[]): Hex => '#' + c.map((v) => Math.round(Math.min(255, Math.max(0, v))).toString(16).padStart(2, '0')).join('');
const apart = (a: readonly number[], b: readonly number[]): number => a.reduce((s, v, i) => s + ([2, 4, 3][i] ?? 1) * (v - (b[i] ?? 0)) ** 2, 0);
export function colourName(h: Hex): string {
  const c = rgb(h);
  return NAMES.reduce((best, n) => (apart(c, n.slice(1) as number[]) < apart(c, best.slice(1) as number[]) ? n : best))[0];
}

/** "k1 mauve, k1 green, k1 mauve, k1 green…" is easier to follow as a repeat. */
function shorten(l: string[]): string {
  for (let n = 1; n <= 6; n++) {
    let times = 1; while (l.slice(times * n, (times + 1) * n).join() === l.slice(0, n).join()) times++;
    if (times > 2 && n > 1) { const rest = l.slice(times * n); return `${times} times: ${l.slice(0, n).join(', ')}${rest.length ? `. Then ${rest.join(', ')}` : ''}`; }
  }
  return l.join(', ');
}
/** Colour names, numbered when two of them would sound the same. */
function labels(c: Chart): (i: number) => string { const names = c.palette.map(colourName); return (i) => (names.indexOf(names[i] ?? '') === names.lastIndexOf(names[i] ?? '') ? names[i] ?? '' : `${names[i] ?? ''} (${i + 1})`); }
const opOf = (s: string, front: boolean): string => CABLES[s]?.text ?? STITCHES[s]?.[front ? 'front' : 'back'] ?? 'k';
/** One row in words, read the way the needles go. */
export function inWords(c: Chart, y: number, front: boolean, label = labels(c)): string {
  const runs: { op: string; colour: number; n: number }[] = [], coloured = new Set(c.cells.slice((y % c.h) * c.w, ((y % c.h) + 1) * c.w)).size > 1;
  for (let k = 0; k < c.w; k++) {
    const x = front ? c.w - 1 - k : k, s = signAt(c, x, y); if (s === TAIL || s === 'x') continue;
    const colour = cell(c, x, y), op = opOf(s, front), last = runs.at(-1);
    if (last?.op === op && last.colour === colour) last.n++; else runs.push({ op, colour, n: 1 });
  }
  const only = runs.length === 1 ? runs[0] : undefined, first = runs[0]?.colour ?? 0;
  if (only && /^[kp]$/.test(only.op)) return `${only.op === 'k' ? 'Knit' : 'Purl'} every stitch${c.palette.length > 1 ? ` in ${label(only.colour)}` : ''}.`;
  const times = (op: string, n: number): string => (/^[kp]$/.test(op) ? `${op}${n}` : n > 1 ? `${op} ${n} times` : op), said = runs.map((r) => times(r.op, r.n) + (coloured ? ` ${label(r.colour)}` : ''));
  return `${!coloured && c.palette.length > 1 ? `In ${label(first)}: ` : ''}${shorten(said)}.`;
}
export function chartRows(c: Chart, repeat: number): Row[] {
  const label = labels(c);
  return Array.from({ length: c.h * repeat }, (_, i) => ({ section: repeat > 1 ? `Repeat ${Math.floor(i / c.h) + 1}` : 'Chart', stitches: stitchesIn(c, i % c.h).leaves, text: inWords(c, i, c.round === true || i % 2 === 0, label) }));
}
