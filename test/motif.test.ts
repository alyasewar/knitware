import assert from 'node:assert/strict';
import { test } from 'node:test';
import { cell, fromRows, make } from '../src/cloth/chart.ts';
import { DESIGNS } from '../src/cloth/designs.ts';
import { GENERATORS, generate } from '../src/cloth/generators.ts';
import { hang, yarnOf } from '../src/cloth/loops.ts';
import { radiusOf } from '../src/cloth/yarn.ts';
import { flatten, paint, restore } from '../src/motif.ts';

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
