/** The photo, with a frame round the part she wants, and the few things she can change about what it gives. Nothing leaves the device. */
import type { Chart } from './cloth/model.ts';
import type { Corners, Pixels, Point } from './photo.ts';
import { MOST, type Answer, type Ask, type Kind } from './reader.ts';

const $ = <T extends HTMLElement>(id: string): T => { const e = document.getElementById(id); if (!e) throw new Error(`No #${id}`); return e as T; };
const NAMES = ['Top left', 'Top right', 'Bottom right', 'Bottom left'], BIG = 1800;
const MEANS: Record<Kind, string> = { knitted: 'Every knitted V in the photo becomes one stitch.', chart: 'Every square of the chart becomes one stitch.', picture: 'The picture is redrawn in stitches, like a mosaic.' };
export interface Hooks { /** Shown as cloth while she is still choosing. */ show: (c: Chart, repeats: boolean) => void; /** Kept, or nothing when she cancels. */ done: (c: Chart | null) => void }

export function openPhoto({ show, done }: Hooks): void {
  const file = $<HTMLInputElement>('file'), frame = $('frame'), svg = frame.querySelector('svg'), path = frame.querySelector('path'); let worker: Worker | null = null, id = 0, answer: Answer | null = null, ask: Ask | null = null, size = { w: 1, h: 1 }, wait = 0, asked: Kind | null = null, thinking = false, again = false;
  const handles = NAMES.map((name, i) => { const b = document.createElement('button'); b.type = 'button'; b.setAttribute('aria-label', `${name} corner`); frame.append(b); hold(b, (dx, dy, from) => corner(from, i, dx, dy)); return b; });
  // On the part she marked, a drag moves the frame. Anywhere else, or while it is still the whole photo, it draws a new one.
  if (svg) hold(svg, (dx, dy, from, p) => { if (!inside(p, from) || whole(from)) return box(p, { x: p.x + dx, y: p.y + dy }); const x = from.map((p) => p.x), y = from.map((p) => p.y), a = Math.min(size.w - Math.max(...x), Math.max(-Math.min(...x), dx)), b = Math.min(size.h - Math.max(...y), Math.max(-Math.min(...y), dy)); return from.map((p) => ({ x: p.x + a, y: p.y + b })) as unknown as Corners; });
  handles.forEach((b, i) => { b.onkeydown = (e) => { const s = size.w / 80, d = ({ ArrowLeft: [-s, 0], ArrowRight: [s, 0], ArrowUp: [0, -s], ArrowDown: [0, s] } as Record<string, [number, number]>)[e.key]; if (!d || !ask) return; e.preventDefault(); put(corner(ask.corners, i, d[0], d[1])); fresh(); }; });

  /** The frame stays a rectangle, pulled from the opposite corner. Only a photo taken at an angle needs its corners one at a time. */
  function corner(from: Corners, i: number, dx: number, dy: number): Corners { const at = from[i] ?? from[0], to = { x: at.x + dx, y: at.y + dy }; return $<HTMLInputElement>('slant').checked ? from.map((p, j) => (j === i ? to : p)) as unknown as Corners : box(from[(i + 2) % 4] ?? from[2], to); }
  function box(p: Point, q: Point): Corners { const l = Math.min(p.x, q.x), r = Math.max(p.x, q.x), t = Math.min(p.y, q.y), b = Math.max(p.y, q.y); return [{ x: l, y: t }, { x: r, y: t }, { x: r, y: b }, { x: l, y: b }]; }
  function whole(c: Corners): boolean { return c[0].x < 1 && c[0].y < 1 && c[2].x > size.w - 1 && c[2].y > size.h - 1 && c[1].x > size.w - 1 && c[3].y > size.h - 1; }
  function inside(p: Point, c: Corners): boolean { return c.every((a, i) => { const b = c[(i + 1) % 4] ?? a; return (b.x - a.x) * (p.y - a.y) - (b.y - a.y) * (p.x - a.x) > 0; }); }
  function hold(e: HTMLElement | SVGElement, to: (dx: number, dy: number, from: Corners, start: Point) => Corners): void {
    let from: { x: number; y: number; c: Corners; p: Point } | null = null;
    e.addEventListener('pointerdown', (p) => { const v = p as PointerEvent; if (!ask || v.button) return; v.preventDefault(); e.setPointerCapture(v.pointerId); const b = frame.getBoundingClientRect(), k = size.w / b.width; from = { x: v.clientX, y: v.clientY, c: ask.corners, p: { x: (v.clientX - b.left) * k, y: (v.clientY - b.top) * k } }; });
    e.addEventListener('pointermove', (p) => { const v = p as PointerEvent; if (!from) return; if (!v.buttons) { end(); return; } const k = size.w / frame.clientWidth; put(to((v.clientX - from.x) * k, (v.clientY - from.y) * k, from.c, from.p)); });
    // However the drag ends, it ends once: a release outside the window sends no pointerup.
    const end = (): void => { const was = from; from = null; if (was && ask && was.c !== ask.corners) fresh(); };
    for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) e.addEventListener(n, end); addEventListener('blur', end);
  }
  function put(c: Corners): void {
    if (!ask) return; const corners = c.map((p): Point => ({ x: Math.min(size.w, Math.max(0, p.x)), y: Math.min(size.h, Math.max(0, p.y)) })) as unknown as Corners, [a, b, d, e] = corners;
    // A frame turned inside out reads nothing.
    const turn = (p: Point, q: Point, r: Point): number => (q.x - p.x) * (r.y - q.y) - (q.y - p.y) * (r.x - q.x); if ([turn(a, b, d), turn(b, d, e), turn(d, e, a), turn(e, a, b)].some((v) => v < (size.w * size.h) / 1600)) return;
    ask = { ...ask, corners }; $('hint').hidden = !whole(corners); path?.setAttribute('d', `M0 0H${size.w}V${size.h}H0Z M${corners.map((p) => `${p.x} ${p.y}`).join('L')}Z`); handles.forEach((h, i) => { h.style.left = `${((corners[i]?.x ?? 0) / size.w) * 100}%`; h.style.top = `${((corners[i]?.y ?? 0) / size.h) * 100}%`; });
  }
  /** Another part of the photo may be another size, so the numbers start again. What she said it is stays. */
  function fresh(): void { if (ask) { ask = { corners: ask.corners, detail: ask.detail, ...(asked ? { kind: asked } : {}) }; send(0); } }
  function send(after = 120, photo?: Pixels): void {
    clearTimeout(wait); document.body.classList.add('busy'); $<HTMLButtonElement>('use').disabled = true;
    // One question at a time: while it thinks, only the newest one waits.
    wait = window.setTimeout(() => { if (!ask || !worker) return; if (thinking) { again = true; return; } thinking = true; worker.postMessage({ id: ++id, ask, ...(photo ? { photo } : {}) }); }, after);
  }
  function stepper(name: 'across' | 'up' | 'yarns', label: string, least: number, most: number, by = 1): void {
    const box = $(`ask-${name}`), at = answer?.[name] ?? least, button = (text: string, word: string, to: number): HTMLButtonElement => { const b = document.createElement('button'); b.type = 'button'; b.textContent = text; b.setAttribute('aria-label', word); b.disabled = to < least || to > most; b.onclick = () => { if (!ask || !answer) return; ask = { ...ask, kind: answer.kind, [name]: to }; answer = { ...answer, [name]: to }; stepper(name, label, least, most, by); send(260); }; return b; }, n = document.createElement('span');
    n.textContent = String(at); box.replaceChildren(button('\u2212', `Fewer ${label}`, at - by), n, button('+', `More ${label}`, at + by), document.createTextNode(label));
  }
  function knobs(): void {
    const k = answer?.kind ?? 'picture'; for (const b of $('kinds').querySelectorAll('button')) b.setAttribute('aria-pressed', String(b.dataset['kind'] === k));
    $('means').textContent = MEANS[k];
    stepper('across', 'stitches', 2, k === 'picture' ? MOST : 200, k === 'picture' ? 2 : 1); stepper('up', 'rows', 2, 200); stepper('yarns', 'yarns', 2, 6);
    $('ask-up').hidden = k !== 'chart'; $('ask-detail').hidden = k !== 'picture'; $('ask-once').hidden = !answer?.repeats; $<HTMLInputElement>('once').checked = answer?.repeat ?? true;
  }
  function open(on: boolean): void { for (const n of ['trace', 'asks']) $(n).hidden = !on; for (const n of ['motif', 'draws', 'photo', 'open', 'save']) $(n).hidden = on; document.body.classList.toggle('tracing', on); if (!on) document.body.classList.remove('busy'); }
  function fit(): void { const { clientWidth: w, clientHeight: h } = $('trace'), k = Math.min((w - 28) / size.w, (h - 28) / size.h); if (w) { frame.style.width = `${size.w * k}px`; frame.style.height = `${size.h * k}px`; } }
  async function take(from: Blob): Promise<void> {
    const img = await createImageBitmap(from).catch(() => null); if (!img) { alert('That picture could not be opened.'); return; }
    const k = Math.min(1, BIG / Math.max(img.width, img.height)), c = document.createElement('canvas'); c.width = Math.max(8, Math.round(img.width * k)); c.height = Math.max(8, Math.round(img.height * k)); const x = c.getContext('2d', { willReadFrequently: true }); if (!x) return;
    x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(img, 0, 0, c.width, c.height); size = { w: c.width, h: c.height }; frame.querySelector('canvas')?.remove(); frame.prepend(c); svg?.setAttribute('viewBox', `0 0 ${size.w} ${size.h}`);
    $<HTMLInputElement>('slant').checked = false; asked = null; answer = null; ask = { corners: [{ x: 0, y: 0 }, { x: size.w, y: 0 }, { x: size.w, y: size.h }, { x: 0, y: size.h }], detail: 0.5 }; open(true); fit(); put(ask.corners); knobs();
    thinking = again = false; worker?.terminate(); worker = new Worker('photo.worker.js', { type: 'module' }); worker.onmessage = (e: MessageEvent<{ id: number; answer: Answer | null }>) => { if (e.data.id !== id) return; thinking = false; if (again) { again = false; send(0); return; } document.body.classList.remove('busy'); if (!e.data.answer) return; answer = e.data.answer; $<HTMLButtonElement>('use').disabled = false; knobs(); show(answer.chart, answer.repeat); };
    send(0, { w: size.w, h: size.h, data: x.getImageData(0, 0, size.w, size.h).data });
  }
  function close(c: Chart | null): void { worker?.terminate(); worker = null; ask = answer = null; clearTimeout(wait); open(false); done(c); }

  $('photo').onclick = () => file.click(); file.onchange = () => { const f = file.files?.[0]; file.value = ''; if (f) void take(f); };
  const over = (on: boolean): void => { document.body.classList.toggle('over', on); };
  addEventListener('dragover', (e) => { e.preventDefault(); over(true); }); addEventListener('dragleave', (e) => { if (!e.relatedTarget) over(false); }); addEventListener('drop', (e) => { e.preventDefault(); over(false); const f = [...(e.dataTransfer?.files ?? [])].find((q) => q.type.startsWith('image/')); if (f) void take(f); });
  addEventListener('paste', (e) => { const f = [...(e.clipboardData?.files ?? [])].find((q) => q.type.startsWith('image/')); if (f) void take(f); });
  for (const b of $('kinds').querySelectorAll('button')) b.onclick = () => { if (!ask) return; asked = b.dataset['kind'] as Kind; ask = { corners: ask.corners, detail: ask.detail, kind: asked }; for (const o of $('kinds').querySelectorAll('button')) o.setAttribute('aria-pressed', String(o === b)); send(0); };
  $<HTMLInputElement>('detail').oninput = (e) => { if (ask) { ask = { ...ask, detail: Number((e.target as HTMLInputElement).value) }; send(); } };
  $<HTMLInputElement>('once').onchange = (e) => { if (ask) { ask = { ...ask, repeat: (e.target as HTMLInputElement).checked }; send(0); } };
  $<HTMLInputElement>('slant').onchange = (e) => { if (!ask || (e.target as HTMLInputElement).checked) return; const x = ask.corners.map((p) => p.x), y = ask.corners.map((p) => p.y); put(box({ x: Math.min(...x), y: Math.min(...y) }, { x: Math.max(...x), y: Math.max(...y) })); fresh(); };
  $('use').onclick = () => { if (answer) close(answer.chart); }; $('cancel').onclick = () => close(null); addEventListener('keydown', (e) => { if (e.key === 'Escape' && ask) close(null); });
  new ResizeObserver(fit).observe($('trace'));
}
