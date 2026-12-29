/** Everything you can take away from the app, each shown before it is saved. */
import { cell, chartRows, colourName, longestStrand } from './cloth/chart.ts';
import type { Chart, Hex } from './cloth/model.ts';
import { flatten } from './motif.ts';

export type What = 'fabric' | 'chart' | 'words' | 'file';
const count = (c: Chart, i: number): number => c.cells.reduce((n, v) => n + (v === i ? 1 : 0), 0);
/** Every yarn with its own name, a letter for black and white printing, and how many stitches it takes. */
export function yarnList(c: Chart): { mark: string; name: string; hex: Hex; stitches: number }[] {
  const names = c.palette.map(colourName);
  return c.palette.map((hex, i) => ({ mark: i ? String.fromCharCode(64 + i) : '', name: names.filter((n) => n === names[i]).length > 1 ? `${names[i]} (${i + 1})` : names[i] ?? '', hex, stitches: count(c, i) }));
}
const cm = (n: number, per10: number): string => (Math.round((n / per10) * 100) / 10).toString();
/** The whole pattern as plain text. */
export function written(c: Chart, name: string, round: boolean): string {
  const rows = chartRows({ ...c, round }, 1), strand = longestStrand(c), way = round ? 'Work in the round. Knit every round.' : 'Work flat. Odd rows are the front, knitted. Even rows are the back, purled.';
  return [name, '', `${c.w} stitches wide, ${c.h} ${round ? 'rounds' : 'rows'} high. About ${cm(c.w, 22)} by ${cm(c.h, 28)} cm at 22 stitches and 28 rows to 10 cm.`, '', 'Yarns', ...yarnList(c).map((y) => `  ${y.name}  ${y.hex}  ${y.stitches} stitches`), '',
    way, 'k is knit, p is purl. "k3 navy" means knit 3 stitches in navy.', ...(strand.stitches > 5 ? [`The longest loose strand is ${strand.stitches} stitches, in row ${strand.row}. Catch strands longer than 5 at the back.`] : []), '',
    `Cast on ${c.w} stitches.`, ...rows.map((r, i) => `${round ? 'Round' : 'Row'} ${i + 1}: ${r.text}`), 'Cast off.', ''].join('\n');
}
/** The chart as you would find it in a pattern book: numbered, with a thicker line every ten, and a list of yarns. */
export function chartPicture(c: Chart, name: string, round: boolean, marks: boolean): HTMLCanvasElement {
  const sw = Math.max(16, Math.min(40, Math.floor(1800 / c.w))), sh = Math.round(sw * 0.786), side = sw * 2.2 + 20, list = yarnList(c), f = Math.max(22, Math.round(sw * 0.72)), top = f * 3.4, W = Math.max(c.w * sw + side * 2, 900), left = Math.round((W - c.w * sw) / 2), H = Math.round(top + c.h * sh + f * 3.2 + list.length * f * 2.1 + f);
  const el = document.createElement('canvas'); el.width = W; el.height = H; const x = el.getContext('2d'); if (!x) return el;
  const font = (n: number, bold = false): void => { x.font = `${bold ? 700 : 500} ${n}px Gabarito, system-ui, sans-serif`; }, bottom = top + c.h * sh, dark = (h: Hex): boolean => [1, 3, 5].reduce((s, k, i) => s + Number.parseInt(h.slice(k, k + 2), 16) * ([0.299, 0.587, 0.114][i] ?? 0), 0) < 128;
  x.fillStyle = '#fff'; x.fillRect(0, 0, W, H); x.fillStyle = '#1d1a1c'; x.textBaseline = 'middle'; font(f * 1.5, true); x.fillText(name, left, top * 0.45);
  x.textAlign = 'center';
  for (let r = 0; r < c.h; r++) for (let i = 0; i < c.w; i++) { const v = cell(c, i, r), h = c.palette[v] ?? '#888888', X = left + i * sw, Y = bottom - (r + 1) * sh; x.fillStyle = h; x.fillRect(X, Y, sw, sh); if (marks && v) { x.fillStyle = dark(h) ? '#fff' : '#000'; font(sh * 0.72); x.fillText(list[v]?.mark ?? '', X + sw / 2, Y + sh / 2 + 1); } }
  // Lines are counted from the first stitch, bottom right, as a chart is read. A pale line under a dark one shows on every yarn.
  for (const heavy of [false, true]) {
    const each = (n: number): boolean => (n % 10 === 0) === heavy; x.beginPath();
    for (let i = 0; i <= c.w; i++) if (each(i) || (heavy && i === c.w)) { const X = left + (c.w - i) * sw; x.moveTo(X, top); x.lineTo(X, bottom); }
    for (let r = 0; r <= c.h; r++) if (each(r) || (heavy && r === c.h)) { x.moveTo(left, bottom - r * sh); x.lineTo(left + c.w * sw, bottom - r * sh); }
    if (heavy) { x.strokeStyle = 'rgb(255 255 255/.75)'; x.lineWidth = 5; x.stroke(); } x.strokeStyle = heavy ? '#1d1a1c' : 'rgb(110 105 108/.6)'; x.lineWidth = heavy ? 2.2 : 1; x.stroke();
  }
  x.fillStyle = '#1d1a1c'; font(Math.min(f * 0.8, sh * 0.95)); for (let r = 0; r < c.h; r++) { const right = round || r % 2 === 0; x.textAlign = right ? 'left' : 'right'; x.fillText(String(r + 1), right ? left + c.w * sw + 10 : left - 10, bottom - (r + 0.5) * sh); }
  x.textAlign = 'center'; font(f * 0.8); for (let i = 1; i <= c.w; i++) if (i === 1 || i % 10 === 0) x.fillText(String(i), left + (c.w - i + 0.5) * sw, bottom + f);
  x.textAlign = 'left'; list.forEach((y, i) => { const Y = bottom + f * 3.2 + i * f * 2.1; x.fillStyle = y.hex; x.fillRect(left, Y - f * 0.7, f * 2, f * 1.4); x.strokeStyle = '#1d1a1c'; x.lineWidth = 1.5; x.strokeRect(left, Y - f * 0.7, f * 2, f * 1.4); if (marks && i) { x.fillStyle = dark(y.hex) ? '#fff' : '#000'; font(f); x.textAlign = 'center'; x.fillText(y.mark, left + f, Y + 1); x.textAlign = 'left'; } x.fillStyle = '#1d1a1c'; font(f); x.fillText(`${y.name[0]?.toUpperCase() ?? ''}${y.name.slice(1)}, ${y.stitches} stitches`, left + f * 2.8, Y + 1); });
  return el;
}

const $ = <T extends HTMLElement>(id: string): T => { const e = document.getElementById(id); if (!e) throw new Error(`No #${id}`); return e as T; };
const FILES: Record<What, [end: string, type: string]> = { fabric: ['fabric.png', 'image/png'], chart: ['chart.png', 'image/png'], words: ['pattern.txt', 'text/plain'], file: ['motif.json', 'application/json'] };
const NOTES: Record<What, string> = { fabric: 'A picture of the knitted fabric.', chart: 'Each square is one stitch. Read it from the bottom right.', words: 'Every row in words, with the yarns and the size.', file: 'Not a picture. Press Open to go on drawing.' };
export interface Source { chart: () => Chart; name: () => string; named: (n: string) => void; ground: () => string; /** The fabric as it lies on screen, drawn so many pixels at its longest. */ fabric: (most: number, flat: boolean) => HTMLCanvasElement | null }

export function savePanel(from: Source): void {
  const panel = $<HTMLDialogElement>('saving'), view = $('preview'), name = $<HTMLInputElement>('name'); let what: What = 'fabric', ground: 'colour' | 'white' | 'none' = 'colour', big = false, flat = false, round = false, marks = false;
  const title = (): string => name.value.trim() || 'My motif', file = (): string => `${title().toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '') || 'motif'}-${FILES[what][0]}`;
  function fabric(most: number): HTMLCanvasElement | null { const c = from.fabric(most, flat); if (!c || ground === 'none') return c; const x = c.getContext('2d'); if (x) { x.globalCompositeOperation = 'destination-over'; x.fillStyle = ground === 'white' ? '#ffffff' : from.ground(); x.fillRect(0, 0, c.width, c.height); x.globalCompositeOperation = 'source-over'; } return c; }
  const picture = (preview: boolean): HTMLCanvasElement | null => (what === 'fabric' ? fabric(preview ? 1100 : big ? 3200 : 1600) : chartPicture(from.chart(), title(), round, marks));
  const text = (): string => (what === 'words' ? written(from.chart(), title(), round) : flatten(from.chart(), title()));
  function show(): void {
    for (const b of $('whats').querySelectorAll('button')) b.setAttribute('aria-pressed', String(b.dataset['v'] === what));
    for (const e of panel.querySelectorAll<HTMLElement>('[data-for]')) e.hidden = !(e.dataset['for'] ?? '').split(' ').includes(what);
    for (const [id, v] of [['ground', ground], ['lying', flat ? 'flat' : 'held'], ['size', big ? 'big' : 'normal'], ['way', round ? 'round' : 'flat']] as const) for (const b of $(id).querySelectorAll('button')) b.setAttribute('aria-pressed', String(b.dataset['v'] === v));
    let made: HTMLElement | null = null;
    if (what === 'words') { made = document.createElement('pre'); made.tabIndex = 0; made.textContent = text(); } else if (what === 'file') { made = from.chart().w ? chartPicture(from.chart(), title(), false, false) : null; } else made = picture(true);
    view.style.background = what === 'fabric' && ground !== 'none' ? (ground === 'white' ? '#fff' : from.ground()) : ''; view.classList.toggle('clear', what === 'fabric' && ground === 'none'); view.replaceChildren(...(made ? [made] : []));
    const { w, h } = from.chart(), k = Math.min(1, 1 / shape(w, h)), edge = big ? 3200 : 1600, size = what === 'fabric' ? `, ${Math.round(edge * Math.min(1, shape(w, h)))} × ${Math.round(edge * k)} pixels` : '';
    $('note').textContent = NOTES[what]; $('named').textContent = file() + size; $('save-it').textContent = { fabric: 'Save picture', chart: 'Save chart', words: 'Save pattern', file: 'Save file' }[what]; $('copy').textContent = 'Copy';
  }
  const blob = async (): Promise<Blob | null> => (what === 'fabric' || what === 'chart' ? new Promise((done) => { const c = picture(false); if (c) c.toBlob(done); else done(null); }) : new Blob([text()], { type: FILES[what][1] }));
  $('save').onclick = () => { name.value = from.name(); panel.showModal(); show(); };
  for (const b of $('whats').querySelectorAll('button')) b.onclick = () => { what = b.dataset['v'] as What; show(); };
  for (const b of $('ground').querySelectorAll('button')) b.onclick = () => { ground = b.dataset['v'] as typeof ground; show(); };
  for (const b of $('lying').querySelectorAll('button')) b.onclick = () => { flat = b.dataset['v'] === 'flat'; show(); };
  for (const b of $('size').querySelectorAll('button')) b.onclick = () => { big = b.dataset['v'] === 'big'; show(); };
  for (const b of $('way').querySelectorAll('button')) b.onclick = () => { round = b.dataset['v'] === 'round'; show(); };
  $<HTMLInputElement>('marks').onchange = (e) => { marks = (e.target as HTMLInputElement).checked; show(); };
  name.oninput = () => { from.named(name.value.trim()); if (what === 'fabric') $('named').textContent = $('named').textContent?.replace(/^[^,]*/, file()) ?? ''; else show(); };
  $('save-it').onclick = async () => { const b = await blob(); if (!b) return; const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = file(); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); $('save-it').textContent = 'Saved'; setTimeout(() => { if (panel.open) show(); }, 1800); };
  $('copy').onclick = async () => { try { await (what === 'words' ? navigator.clipboard.writeText(text()) : navigator.clipboard.write([new ClipboardItem({ 'image/png': blob().then((b) => b ?? new Blob()) })])); $('copy').textContent = 'Copied'; } catch { $('copy').textContent = 'Could not copy'; } };
  // Chart and words together, on paper or as a PDF.
  $('print').onclick = async () => { const sheet = $('sheet'), img = new Image(), pre = document.createElement('pre'); img.alt = ''; img.src = chartPicture(from.chart(), title(), round, marks).toDataURL(); pre.textContent = written(from.chart(), title(), round); sheet.replaceChildren(img, pre); await img.decode().catch(() => undefined); print(); };
  $('close').onclick = () => panel.close(); panel.onclose = () => { view.replaceChildren(); $('sheet').replaceChildren(); }; panel.onclick = (e) => { if (e.target === panel) panel.close(); };
}
/** How wide a picture of the fabric is for its height. */
export const shape = (w: number, h: number): number => Math.min(1.8, Math.max(0.6, w / (h * 0.78)));
