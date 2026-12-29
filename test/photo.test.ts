import assert from 'node:assert/strict';
import { test } from 'node:test';
import { rgb } from '../src/cloth/chart.ts';
import { DESIGNS } from '../src/cloth/designs.ts';
import { fromRows, make } from '../src/cloth/chart.ts';
import type { Chart } from '../src/cloth/model.ts';
import { lab } from '../src/colour.ts';
import { choose, dress, PALETTES } from '../src/palette.ts';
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
test('the palettes are whole, and a dressed motif keeps light yarn light', () => {
  assert.equal(COMBINATIONS.length, 348); assert.equal(COLOURS.length, 159); assert.ok(COMBINATIONS.every((c) => c.length >= 2 && c.length <= 4 && c.every((n) => COLOURS[n])));
  const light = (h: string): number => { const [r = 0, g = 0, b = 0] = rgb(h); return lab(r, g, b)[0]; }; for (const n of [2, 3, 4]) assert.ok(choose(n, 'All').length > 60);
  for (const p of PALETTES.filter((q) => q.colours.length === 2)) { const [a = '', b = ''] = dress(cross, p.colours).palette; assert.ok(light(a) >= light(b), `${p.number}`); }
  const d = DESIGNS[0]; assert.ok(d); const c = fromRows(d.rows.split(' '), d.palette), kept = dress(c, ['#112233', '#eeeeee', '#cc4422'], 0, 1); assert.equal(kept.palette[1], c.palette[1]); assert.equal(kept.palette.length, c.palette.length);
});

test('one motif on its own is not taken for a repeat, and a real repeat still is', () => {
  const read = (c: Chart, across = c.w, up = c.h): Knitted => { const tones = c.palette.map(rgb), at = Array.from({ length: across * up }, (_, i) => tones[c.cells[(Math.floor(i / across) % c.h) * c.w + ((i % across) % c.w)] ?? 0] ?? [0, 0, 0]) as [number, number, number][]; return { w: across, h: up, sure: 1, rgb: at, cells: at.map((v) => lab(...v)) }; };
  for (const name of ['Rabbit', 'Ghost', 'Hornet', 'Eye', 'Moth', 'Ghaf tree']) { const d = DESIGNS.find((q) => q.name === name); assert.ok(d); const c = fromRows(d.rows.split(' '), d.palette); assert.equal(tileOf(read(c)), null, name); const t = tileOf(read(c, c.w * 2, c.h * 2)); assert.deepEqual([t?.w, t?.h], [c.w, c.h], name); }
});
