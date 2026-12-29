/** Draw a motif on the left, or take it from a photo, and hold it as knitted fabric on the right. That is the whole app. */
import { cell, dropColour, fromRows, make, tiled } from './cloth/chart.ts';
import { DESIGNS } from './cloth/designs.ts';
import { GENERATORS, generate } from './cloth/generators.ts';
import type { Chart } from './cloth/model.ts';
import { piece, type Piece } from './cloth/piece.ts';
import { withYarn } from './cloth/yarn.ts';
import { flatten, paint, restore } from './motif.ts';
import { choose, TYPES, ways, type Dressed, type Type } from './palette.ts';
import { openPhoto } from './trace.ts';

const $ = <T extends HTMLElement>(id: string): T => { const e = document.getElementById(id); if (!e) throw new Error(`No #${id}`); return e as T; };
const grid = $<HTMLCanvasElement>('grid'), cloth = $<HTMLCanvasElement>('cloth'), calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const STORE = 'knitware-motif';
const first = (): Chart => { const d = DESIGNS.find((q) => q.name === 'Moth') ?? DESIGNS[0]; return d ? fromRows(d.rows.split(' '), d.palette) : make(28, 28, ['#efe7d3', '#2b3a55'], () => 0); };
const saved = (): string | null => { try { return localStorage.getItem(STORE); } catch { return null; } };

let chart: Chart = restore(saved()) ?? first(), colour = 1, both = false, repeat = false, fuzz = 0.35;
let undo: Chart[] = [], cursor: [number, number] | null = null, /** What a photo gives, before she keeps it. */ shown: Chart | null = null;

// ---- the motif
/** Stitches are a little wider than they are tall, as they are in the cloth. */
const FLAT = 0.78;
function drawFlat(c: HTMLCanvasElement, of: Chart, lines: boolean): void {
  const x = c.getContext('2d'); if (!x) return;
  const sw = c.width / of.w, sh = c.height / of.h; x.clearRect(0, 0, c.width, c.height);
  for (let r = 0; r < of.h; r++) for (let i = 0; i < of.w; i++) { x.fillStyle = of.palette[cell(of, i, r)] ?? '#888'; x.fillRect(Math.floor(i * sw), Math.floor(c.height - (r + 1) * sh), Math.ceil(sw), Math.ceil(sh)); }
  if (!lines) return;
  // A faint V in every square, so the drawing already reads as stitches.
  x.lineCap = 'round'; x.lineWidth = Math.max(1, sw * 0.07);
  for (const [tone, dy] of [['rgb(0 0 0 / .2)', 0.05], ['rgb(255 255 255 / .22)', -0.03]] as const) { x.strokeStyle = tone; x.beginPath(); for (let r = 0; r < of.h; r++) for (let i = 0; i < of.w; i++) { const X = i * sw, Y = c.height - (r + 1) * sh + dy * sh; x.moveTo(X + sw * 0.16, Y + sh * 0.2); x.lineTo(X + sw * 0.5, Y + sh * 0.84); x.lineTo(X + sw * 0.84, Y + sh * 0.2); } x.stroke(); }
  if (cursor && document.activeElement === grid) { x.strokeStyle = '#fff'; x.lineWidth = 4; x.strokeRect(cursor[0] * sw, c.height - (cursor[1] + 1) * sh, sw, sh); x.strokeStyle = '#000'; x.lineWidth = 2; x.strokeRect(cursor[0] * sw, c.height - (cursor[1] + 1) * sh, sw, sh); }
}
function fitGrid(): void {
  const box = $('motif').getBoundingClientRect(), ratio = chart.w / (chart.h * FLAT), w = Math.min(box.width, box.height * ratio), d = Math.min(2, devicePixelRatio);
  grid.style.width = `${w}px`; grid.style.height = `${w / ratio}px`; grid.width = Math.round(w * d); grid.height = Math.round((w / ratio) * d); drawFlat(grid, chart, true);
}

// ---- the fabric
let made: Piece | null = null, frame = 0, owed = 0, then = 0, waiting = 0, sharp = 2, slow = 0, held: { x: number; y: number; turns: boolean } | null = null;
const wake = (): void => { frame ||= requestAnimationFrame(tick); };
function fitCloth(): void { cloth.width = Math.round(cloth.clientWidth * sharp); cloth.height = Math.round(cloth.clientHeight * sharp); wake(); }
/** Sixty steps a second on every screen, slow or fast. */
function tick(): void {
  frame = 0; if (!made || !cloth.width) return;
  const now = performance.now(), took = then ? now - then : 1000 / 60; owed = Math.min(2, owed + took * 0.06); const steps = Math.round(owed); owed -= steps; then = now;
  if (!steps) { wake(); return; }
  let more = held !== null; for (let i = 0; i < steps; i++) more = made.step() || held !== null;
  made.draw(cloth, more);
  if (!more) { then = owed = 0; return; }
  slow = took > 45 ? slow + 1 : Math.max(0, slow - 1); if (slow > 12 && sharp > 1) { sharp = 1; slow = 0; fitCloth(); }
  wake();
}
const asKnitted = (): Chart => { const c = withYarn(shown ?? chart, { fuzz }); return repeat ? tiled({ ...c, tile: [2, 2] }) : c; };
function knit(wait = 120): void { clearTimeout(waiting); waiting = window.setTimeout(() => { const start = !made && !calm; made = piece(asKnitted(), start); held = null; then = 0; wake(); }, wait); }
const spot = (e: PointerEvent): [number, number] => { const b = cloth.getBoundingClientRect(), d = cloth.width / b.width; return [(e.clientX - b.left) * d, (e.clientY - b.top) * d]; };
cloth.onpointerdown = (e) => { if (!made) return; cloth.setPointerCapture(e.pointerId); held = { x: e.clientX, y: e.clientY, turns: !made.grab(...spot(e)) }; wake(); };
cloth.onpointermove = (e) => {
  if (!made) return;
  if (!held) { if (e.pointerType === 'mouse' && !calm) { made.poke(...spot(e), Math.min(1, Math.hypot(e.movementX, e.movementY) / 30)); wake(); } return; }
  if (held.turns) made.turn((e.clientX - held.x) / 130, (e.clientY - held.y) / 220); else made.pull(...spot(e));
  held = { ...held, x: e.clientX, y: e.clientY };
};
cloth.onpointerup = cloth.onpointercancel = () => { held = null; made?.drop(); wake(); };
cloth.onkeydown = (e) => { const by = ({ ArrowLeft: [-0.25, 0], ArrowRight: [0.25, 0], ArrowUp: [0, -0.15], ArrowDown: [0, 0.15] } as Record<string, [number, number]>)[e.key]; if (by && made) { e.preventDefault(); made.turn(...by); wake(); } };

// ---- changing it
function keep(next: Chart, old = chart): void { undo = [...undo.slice(-79), old]; chart = next; show(); }
function show(): void {
  if (colour >= chart.palette.length) colour = 1;
  document.body.style.setProperty('--yarn', chart.palette[1] ?? chart.palette[0] ?? '#888888');
  fitGrid(); yarns(); if (side === 'colours') swatches(); $<HTMLButtonElement>('undo').disabled = undo.length === 0; knit();
  try { localStorage.setItem(STORE, flatten(chart)); } catch { /* private window */ }
}
let stroke: { from: Chart; last: [number, number] } | null = null;
const at = (e: PointerEvent): [number, number] => { const b = grid.getBoundingClientRect(); return [Math.floor(((e.clientX - b.left) / b.width) * chart.w), chart.h - 1 - Math.floor(((e.clientY - b.top) / b.height) * chart.h)]; };
grid.onpointerdown = (e) => { grid.setPointerCapture(e.pointerId); cursor = null; const p = at(e); stroke = { from: chart, last: p }; chart = paint(chart, p, p, colour, both); drawFlat(grid, chart, true); knit(); };
grid.onpointermove = (e) => { if (!stroke) return; const p = at(e); chart = paint(chart, stroke.last, p, colour, both); stroke.last = p; drawFlat(grid, chart, true); knit(); };
grid.onpointerup = grid.onpointercancel = () => { if (!stroke) return; const { from } = stroke; stroke = null; keep(chart, from); };
grid.onkeydown = (e) => {
  const by = ({ ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] } as Record<string, [number, number]>)[e.key]; cursor ??= [0, chart.h - 1];
  if (by) { e.preventDefault(); cursor = [Math.min(chart.w - 1, Math.max(0, cursor[0] + by[0])), Math.min(chart.h - 1, Math.max(0, cursor[1] + by[1]))]; drawFlat(grid, chart, true); }
  else if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); keep(paint(chart, cursor, cursor, colour, both)); }
};
grid.onfocus = grid.onblur = () => drawFlat(grid, chart, true);

function yarns(): void {
  $('yarns').replaceChildren(...chart.palette.map((h, i) => {
    const l = document.createElement('label'), pick = document.createElement('input'), b = document.createElement('button');
    b.type = 'button'; b.style.background = h; b.setAttribute('aria-pressed', String(i === colour)); b.setAttribute('aria-label', `Draw with yarn ${i + 1}`); b.onclick = () => { colour = i; yarns(); if (side === 'colours') swatches(); };
    pick.type = 'color'; pick.value = h; pick.id = `yarn${i}`; pick.setAttribute('aria-label', `Change yarn ${i + 1}`);
    const old = chart; pick.oninput = () => { chart = { ...chart, palette: chart.palette.map((q, k) => (k === i ? pick.value : q)) }; b.style.background = pick.value; drawFlat(grid, chart, true); knit(); }; pick.onchange = () => keep(chart, old);
    l.append(b, pick); return l;
  }), ...(chart.palette.length < 4 ? [plus()] : []), ...(chart.palette.length > 2 ? [minus()] : []));
}
function plus(): HTMLButtonElement { const b = document.createElement('button'); b.type = 'button'; b.className = 'text'; b.textContent = 'Add yarn'; b.onclick = () => { colour = chart.palette.length; keep({ ...chart, palette: [...chart.palette, '#d9503f'] }); }; return b; }
function minus(): HTMLButtonElement { const b = document.createElement('button'); b.type = 'button'; b.className = 'text'; b.textContent = 'Remove yarn'; b.onclick = () => { const i = colour; colour = 1; keep(dropColour(chart, i)); }; return b; }

const thumb = (name: string, c: Chart, go: () => void): HTMLButtonElement => { const b = document.createElement('button'), pic = document.createElement('canvas'); b.type = 'button'; pic.width = c.w * 4; pic.height = Math.round(c.h * 4 * FLAT); drawFlat(pic, c, false); b.append(pic, name); b.onclick = go; return b; };
let seed = 7, sheet = 0;
const PAGE = 7, more = (next: () => void): HTMLButtonElement => { const b = document.createElement('button'); b.type = 'button'; b.className = 'more'; b.textContent = 'More'; b.onclick = () => { const box = b.parentElement; next(); box?.querySelector<HTMLElement>('.more')?.focus(); }; return b; };
const MOTIFS: (() => HTMLButtonElement)[] = [
  ...DESIGNS.map((d) => () => { const c = fromRows(d.rows.split(' '), d.palette); return thumb(d.name, c, () => keep(c)); }),
  ...GENERATORS.map((g) => () => thumb(g, generate(g, 7, 24, 24, ['#efe7d3', '#2b3a55']), () => { seed++; keep(generate(g, seed, 24, 24, chart.palette)); }))];
function motifs(): void { sheet %= Math.ceil(MOTIFS.length / PAGE); $('motifs').replaceChildren(...MOTIFS.slice(sheet * PAGE, (sheet + 1) * PAGE).map((m) => m()), more(() => { sheet++; motifs(); })); }
motifs();

// ---- colours that go together: a handful at a time, the best for this motif first
let side: 'motifs' | 'colours' = 'motifs', type: Type | 'mine' = 'Best', turn = 0, page = 0, worn: number | null = null, bare: Chart | null = null, /** What the list was made for. */ madeFor = '', list: Dressed[] = [];
/** Walking through the palettes always starts from the motif as it was, so nothing gets lost on the way. */
const plain = (): Chart => (worn !== null && bare?.cells === chart.cells && bare.palette.length === chart.palette.length ? bare : chart), held1 = (): number | null => (type === 'mine' ? colour : null);
function wear(d: Dressed): void {
  const from = plain(), number = d.palette.number; turn = worn === number ? turn + 1 : 0; const all = ways(from, d.palette, held1()), next = turn ? all[turn % Math.min(4, all.length)] : d; bare = from; worn = number; if (next) keep({ ...from, palette: next.colours });
}
function swatches(): void {
  const from = plain(), key = [type, held1(), from.palette, from.cells.join('')].join();
  if (key !== madeFor) { madeFor = key; page = 0; list = choose(from, type === 'mine' ? 'Best' : type, held1()); }
  const pages = Math.max(1, Math.ceil(list.length / PAGE)); page %= pages;
  $('types').replaceChildren(...([...TYPES, 'mine'] as const).map((t) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = t === 'mine' ? 'With this yarn' : t; if (t === 'mine') { const dot = document.createElement('i'); dot.style.background = from.palette[colour] ?? '#888'; b.append(dot); } b.setAttribute('aria-pressed', String(t === type)); b.onclick = () => { type = t; swatches(); }; return b; }));
  $('palettes').replaceChildren(...list.slice(page * PAGE, (page + 1) * PAGE).map((d) => { const { number, names } = d.palette, on = number === worn, b = thumb(`No. ${number}`, { ...from, palette: on ? chart.palette : d.colours }, () => wear(d)); b.title = `${names.join(', ')}. Click again to swap the yarns.`; b.setAttribute('aria-label', `Palette ${number}: ${names.join(', ')}`); b.setAttribute('aria-pressed', String(on)); return b; }), ...(pages > 1 ? [more(() => { page++; swatches(); })] : []));
  if (!list.length) $('palettes').textContent = 'Nothing in the book goes with this yarn. Pick another yarn above.';
}
for (const t of ['motifs', 'colours'] as const) $(`tab-${t}`).onclick = () => { side = t; document.body.dataset['side'] = t; for (const o of ['motifs', 'colours']) $(`tab-${o}`).setAttribute('aria-pressed', String(o === t)); if (t === 'colours') swatches(); };

// ---- from a photo
openPhoto({
  show: (c, repeats) => { shown = c; if (repeats !== repeat) { repeat = repeats; $<HTMLInputElement>('repeat').checked = repeats; } document.body.style.setProperty('--yarn', c.palette[1] ?? '#888888'); knit(0); },
  done: (c) => { shown = null; worn = null; if (c) keep(c); else show(); },
});
$('undo').onclick = () => { const last = undo.pop(); if (last) { chart = last; show(); } };
$('clear').onclick = () => keep({ ...chart, cells: chart.cells.map(() => 0) });
$<HTMLInputElement>('mirror').onchange = (e) => { both = (e.target as HTMLInputElement).checked; };
$<HTMLInputElement>('repeat').onchange = (e) => { repeat = (e.target as HTMLInputElement).checked; knit(0); };
$<HTMLInputElement>('fuzz').oninput = (e) => { fuzz = Number((e.target as HTMLInputElement).value); knit(90); };
$('save').onclick = () => { if (!made) return; made.draw(cloth, false); cloth.toBlob((b) => { if (!b) return; const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = 'knitted.png'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); }); };
addEventListener('keydown', (e) => { if ((e.metaKey || e.ctrlKey) && e.key === 'z') { e.preventDefault(); $('undo').click(); } });
new ResizeObserver(fitGrid).observe($('motif')); new ResizeObserver(fitCloth).observe(cloth);
show();
