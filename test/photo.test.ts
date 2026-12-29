import assert from 'node:assert/strict';
import { test } from 'node:test';
import { rgb } from '../src/cloth/chart.ts';
import { DESIGNS } from '../src/cloth/designs.ts';
import { fromRows, make } from '../src/cloth/chart.ts';
import type { Chart } from '../src/cloth/model.ts';
import { lab, type Lab } from '../src/colour.ts';
import { harmony, melts, shapeOf } from '../src/harmony.ts';
import { choose, PALETTES } from '../src/palette.ts';
import type { Corners, Pixels } from '../src/photo.ts';
import { tileOf, type Knitted } from '../src/knitted.ts';
import { reader } from '../src/reader.ts';
import { COLOURS, COMBINATIONS } from '../src/wada.ts';

const all = (p: Pixels): Corners => [{ x: 0, y: 0 }, { x: p.w, y: 0 }, { x: p.w, y: p.h }, { x: 0, y: p.h }];
function draw(w: number, h: number, at: (x: number, y: number) => readonly number[]): Pixels { const data = new Uint8ClampedArray(w * h * 4); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) data.set([...at(x, y), 255], (y * w + x) * 4); return { w, h, data }; }
/** A plain drawing of knitting: two slanted legs for every stitch, dark between them, and one side of the photo in shadow. */
function knitted(c: Chart, across: number, up: number, sw: number, sh: number): Pixels {
  return draw(across * sw, up * sh, (x, y) => {
    const u = (x % sw) / sw, leg = Math.abs(u - 0.5) * 2, row = Math.floor(y / sh + 0.55 * leg - 0.3), v = y / sh + 0.55 * leg - 0.3 - row, i = Math.floor(x / sw), cell = c.cells[(c.h - 1 - (((row % c.h) + c.h) % c.h)) * c.w + (i % c.w)] ?? 0;
    const round = Math.sin(Math.PI * Math.min(1, Math.max(0, v))) ** 0.5 * Math.sin(Math.PI * ((u * 2) % 1)) ** 0.5; return rgb(c.palette[cell] ?? '#000000').map((q) => q * (0.55 + 0.45 * round) * (1 - (0.35 * x) / (across * sw)));
  });
}
const cross = make(8, 10, ['#e8dcc0', '#a03828'], (x, y) => (x === 4 && y > 1 && y < 8) || (y === 5 && x > 1 && x < 7) ? 1 : 0);
/** The same stitches, wherever the repeat starts and whichever yarn is called first. */
function same(a: Chart, b: Chart): number { let best = 0; for (let dy = 0; dy < b.h; dy++) for (let dx = 0; dx < b.w; dx++) { let n = 0; for (let y = 0; y < a.h; y++) for (let x = 0; x < a.w; x++) if (a.cells[y * a.w + x] === b.cells[((y + dy) % b.h) * b.w + ((x + dx) % b.w)]) n++; best = Math.max(best, n / a.cells.length); } return best; }

test('knitting is read stitch by stitch, down to one exact repeat, in uneven light', () => {
  const p = knitted(cross, 34, 36, 12, 9), a = reader(p)({ corners: all(p) });
  assert.equal(a.kind, 'knitted'); assert.equal(a.repeat, true); assert.deepEqual([a.chart.w, a.chart.h, a.yarns], [8, 10, 2]); assert.ok(same(a.chart, cross) > 0.98, `${same(a.chart, cross)}`);
});
test('a drawn chart with crosses gives its squares', () => {
  const S = 20, p = draw(24 * S + 1, 20 * S + 1, (x, y) => { const u = x % S, v = y % S; if (!u || !v) return [60, 60, 60]; const on = cross.cells[(cross.h - 1 - (Math.floor(y / S) % cross.h)) * cross.w + (Math.floor(x / S) % cross.w)]; return on && (Math.abs(u - v) < 2 || Math.abs(u + v - S) < 2) && u > 4 && u < 16 ? [20, 20, 20] : [252, 252, 250]; }), a = reader(p)({ corners: all(p) });
  assert.equal(a.kind, 'chart'); assert.deepEqual([a.across, a.up, a.yarns], [24, 20, 2]); assert.equal(same(a.chart, cross), 1);
});
test('any other picture keeps its shapes and its number of colours', () => {
  const p = draw(300, 300, (x, y) => (Math.hypot(x - 150, y - 150) < 90 ? [200, 40, 50] : [240, 235, 220])), a = reader(p)({ corners: all(p) }); assert.equal(a.kind, 'picture'); assert.equal(a.yarns, 2);
  const inside = a.chart.cells.filter((v) => v === 1).length / a.chart.cells.length; assert.ok(Math.abs(inside - (Math.PI * 90 ** 2) / 300 ** 2) < 0.03);
  const b = reader(p)({ corners: all(p), across: 20 }); assert.equal(b.chart.w, 20);
});
test('palettes suit the motif: clear, whole, and no two alike beside each other', () => {
  assert.equal(COMBINATIONS.length, 348); assert.equal(COLOURS.length, 159); assert.ok(COMBINATIONS.every((c) => c.length >= 2 && c.length <= 4 && c.every((n) => COLOURS[n])));
  const seen = (h: string): Lab => { const [r = 0, g = 0, b = 0] = rgb(h); return lab(r, g, b); };
  for (const p of PALETTES) assert.ok(p.colours.length > 1 && p.colours.every((h) => /^#[0-9a-f]{6}$/.test(h)), `${p.number}`);
  for (const d of DESIGNS) {
    const c = fromRows(d.rows.split(' '), d.palette), shape = shapeOf(c), l = choose(c, 'Best'); assert.ok(l.length > 20, `${d.name} ${l.length}`); assert.equal(new Set(l.map((q) => q.palette.number)).size, l.length); assert.ok(l.every((q) => q.colours.length === c.palette.length));
    // Palettes in which yarns melt together never come before clear ones.
    const bad = l.map((q) => melts(q.colours.map(seen), shape)); assert.ok(!bad[0], d.name); assert.equal(bad.indexOf(true) < 0 ? bad.length : bad.indexOf(true), bad.filter((v) => !v).length, d.name);
    for (const q of choose(c, 'Best', 1)) assert.equal(q.colours[1], c.palette[1]);
  }
});
test('harmony is the published model', () => {
  const white: Lab = [100, 0, 0], black: Lab = [0, 0, 0];
  // By hand from the paper's equations, for two greys: only the lightness and the constant part of each term are left.
  const hue0 = (0.5 + 0.5 * Math.tanh(-2)), grey = (L: number): number => hue0 * (-0.08 - 0.14 * Math.sin((50 * Math.PI) / 180) - 0.07 + ((0.22 * L - 12.8) / 10) * Math.exp(9 - Math.exp(9)));
  assert.ok(Math.abs(harmony(white, black) - (0.04 + 0.53 * Math.tanh(0.8) + 0.28 + 0.54 * Math.tanh(-0.98) + 0.14 + 0.15 * Math.tanh(18) + grey(100) + grey(0))) < 1e-9);
  assert.equal(harmony([60, 40, 10], [30, -5, 20]), harmony([30, -5, 20], [60, 40, 10]));
});

test('one motif on its own is not taken for a repeat, and a real repeat still is', () => {
  const read = (c: Chart, across = c.w, up = c.h): Knitted => { const tones = c.palette.map(rgb), at = Array.from({ length: across * up }, (_, i) => tones[c.cells[(Math.floor(i / across) % c.h) * c.w + ((i % across) % c.w)] ?? 0] ?? [0, 0, 0]) as [number, number, number][]; return { w: across, h: up, sure: 1, rgb: at, cells: at.map((v) => lab(...v)) }; };
  for (const name of ['Rabbit', 'Ghost', 'Hornet', 'Eye', 'Moth', 'Ghaf tree']) { const d = DESIGNS.find((q) => q.name === name); assert.ok(d); const c = fromRows(d.rows.split(' '), d.palette); assert.equal(tileOf(read(c)), null, name); const t = tileOf(read(c, c.w * 2, c.h * 2)); assert.deepEqual([t?.w, t?.h], [c.w, c.h], name); }
});
