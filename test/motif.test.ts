import assert from 'node:assert/strict';
import { test } from 'node:test';
import { cell, fromRows, make } from '../src/cloth/chart.ts';
import { DESIGNS } from '../src/cloth/designs.ts';
import { GENERATORS, generate } from '../src/cloth/generators.ts';
import { hang, yarnOf } from '../src/cloth/loops.ts';
import { radiusOf } from '../src/cloth/yarn.ts';
import { flatten, paint, resized, restore, trimmed, turned, upended, use } from '../src/motif.ts';
import { written, yarnList } from '../src/save.ts';

const blank = make(10, 8, ['#ffffff', '#000000'], () => 0);
test('a fast stroke leaves no gaps, and mirrors', () => {
  const c = paint(blank, [0, 0], [4, 7], 1, true);
  for (let y = 0; y < 8; y++) { const row = Array.from({ length: 10 }, (_, x) => cell(c, x, y)); assert.equal(row.filter(Boolean).length, 2); assert.deepEqual(row, [...row].reverse()); }
  assert.ok(blank.cells.every((v) => v === 0));
});
test('painting outside the motif does nothing', () => assert.deepEqual(paint(blank, [-3, -3], [-1, 20], 1, false).cells, blank.cells));
test('a saved motif comes back, and broken ones are refused', () => {
  const c = paint(blank, [1, 1], [3, 3], 1, false); assert.deepEqual(restore(flatten(c)), c);
  for (const bad of [null, '', '{', '{}', '{"w":2,"h":2,"palette":["#fff","#000"],"cells":[0,0,0,0]}', '{"w":2,"h":2,"palette":["#ffffff","#000000"],"cells":[0,0,0,9]}']) assert.equal(restore(bad), null);
});
test('every built-in motif becomes finite yarn', () => {
  const all = [...DESIGNS.map((d) => fromRows(d.rows.split(' '), d.palette)), ...GENERATORS.map((g) => generate(g, 7, 24, 24, ['#ffffff', '#000000']))];
  for (const c of all) assert.ok(yarnOf(hang(c, true), radiusOf(c), undefined, 4).box.every(Number.isFinite));
});
const pen = { colour: 1, both: false, thick: 1 }, total = (c: { cells: number[] }): number => c.cells.filter(Boolean).length;
test('fill stays inside a box, and mirrors', () => {
  const box = use('box', blank, [1, 1], [4, 5], pen); assert.equal(total(box), 14); assert.equal(total(use('fill', box, [2, 2], [2, 2], pen)), 20);
  assert.equal(total(use('fill', use('box', blank, [0, 0], [3, 3], { ...pen, both: true }), [1, 1], [1, 1], { ...pen, both: true })), 32); assert.deepEqual(use('fill', blank, [0, 0], [99, 2], pen), blank);
});
test('a thick line covers its width, and erasing undoes it', () => { const c = use('line', blank, [1, 1], [5, 1], { ...pen, thick: 3 }); assert.equal(total(c), 21); assert.equal(total(use('erase', c, [1, 1], [5, 1], { ...pen, thick: 3 })), 0); });
test('moving wraps round, and turning four times changes nothing', () => {
  const c = paint(blank, [0, 0], [3, 6], 1, false); assert.deepEqual(use('move', use('move', c, [0, 0], [7, 5], pen), [0, 0], [3, 3], pen).cells, c.cells);
  assert.deepEqual(turned(turned(turned(turned(c)))).cells, c.cells); assert.deepEqual([turned(c).w, turned(c).h], [8, 10]); assert.deepEqual(upended(upended(c)).cells, c.cells);
});
test('a bigger size keeps the motif, and trimming leaves one stitch around it', () => { const c = use('box', blank, [2, 2], [5, 5], pen), big = resized(c, 20, 21); assert.equal(total(big), total(c)); assert.deepEqual([trimmed(big).w, trimmed(big).h, total(trimmed(big))], [6, 6, total(c)]); assert.equal(resized(c, 1, 500).h, 96); });
test('the written pattern counts every stitch in every row', () => {
  for (const d of DESIGNS) { const c = fromRows(d.rows.split(' '), d.palette);
    for (const round of [true, false]) { const lines = written(c, d.name, round).split('\n').filter((l) => /^(Row|Round) \d/.test(l)); assert.equal(lines.length, c.h);
      for (const l of lines) { if (l.includes('every stitch')) continue; const [, times, group, rest] = /(\d+) times: (.*?)(?:\. Then (.*))?\.$/.exec(l) ?? [], sum = (s = ''): number => [...s.matchAll(/\b[kp](\d+)/g)].reduce((n, m) => n + Number(m[1]), 0); assert.equal(times ? Number(times) * sum(group) + sum(rest) : sum(l), c.w, l); } } }
  assert.equal(yarnList(blank)[0]?.stitches, 80);
});
