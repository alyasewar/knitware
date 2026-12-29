import { crop, flood, make, mirror, shift } from './cloth/chart.ts';
import type { Chart } from './cloth/model.ts';

export type Spot = readonly [x: number, y: number];
export type Tool = 'brush' | 'fill' | 'line' | 'box' | 'erase' | 'pick' | 'move';
export interface Pen { colour: number; /** Draws the reflection too. */ both: boolean; /** Stitches wide. */ thick: number }
export const LEAST = 4, MOST = 96;

/** Paints every stitch on the line between two squares, and its reflection when `both` is on. Never changes the chart it is given. */
export function paint(c: Chart, [ax, ay]: Spot, [bx, by]: Spot, colour: number, both: boolean, thick = 1): Chart {
  const cells = [...c.cells], n = Math.max(Math.abs(bx - ax), Math.abs(by - ay), 1), back = (thick - 1) >> 1, put = (x: number, y: number): void => { if (x >= 0 && y >= 0 && x < c.w && y < c.h) cells[y * c.w + x] = colour; };
  for (let i = 0; i <= n; i++) { const x = Math.round(ax + ((bx - ax) * i) / n) - back, y = Math.round(ay + ((by - ay) * i) / n) - back; for (let a = 0; a < thick; a++) for (let b = 0; b < thick; b++) { put(x + a, y + b); if (both) put(c.w - 1 - x - a, y + b); } }
  return { ...c, cells };
}
/** What a tool makes of the motif when it is dragged from one square to another. */
export function use(tool: Tool, c: Chart, a: Spot, b: Spot, { colour, both, thick }: Pen): Chart {
  if (tool === 'fill') { if (b[0] < 0 || b[1] < 0 || b[0] >= c.w || b[1] >= c.h) return c; const once = flood(c, b[0], b[1], colour); return both ? flood(once, c.w - 1 - b[0], b[1], colour) : once; }
  if (tool === 'move') return shift(c, b[0] - a[0], b[1] - a[1]);
  if (tool === 'box') return ([[a, [b[0], a[1]]], [[b[0], a[1]], b], [b, [a[0], b[1]]], [[a[0], b[1]], a]] as [Spot, Spot][]).reduce((q, [p, r]) => paint(q, p, r, colour, both, thick), c);
  return tool === 'pick' ? c : paint(c, a, b, tool === 'erase' ? 0 : colour, both, thick);
}
const within = (n: number): number => Math.min(MOST, Math.max(LEAST, n));
/** Another size, with the motif kept in the middle. */
export function resized(c: Chart, w: number, h: number): Chart {
  const W = within(w), H = within(h), x = Math.floor((W - c.w) / 2), y = Math.floor((H - c.h) / 2);
  return { ...make(W, H, c.palette, (a, b) => (a >= x && b >= y && a < x + c.w && b < y + c.h ? c.cells[(b - y) * c.w + a - x] ?? 0 : 0)) };
}
export const flipped = mirror;
export const upended = (c: Chart): Chart => make(c.w, c.h, c.palette, (x, y) => c.cells[(c.h - 1 - y) * c.w + x] ?? 0);
export const turned = (c: Chart): Chart => make(c.h, c.w, c.palette, (x, y) => c.cells[x * c.w + (c.w - 1 - y)] ?? 0);
/** Cuts off the empty stitches around the motif, leaving one on every side. */
export function trimmed(c: Chart): Chart {
  const xs: number[] = [], ys: number[] = []; c.cells.forEach((v, i) => { if (v) { xs.push(i % c.w); ys.push(Math.floor(i / c.w)); } }); if (!xs.length) return c;
  const l = Math.min(...xs), r = Math.max(...xs), b = Math.min(...ys), t = Math.max(...ys);
  return resized(crop(c, l, b, r - l + 1, t - b + 1), r - l + 3, t - b + 3);
}

export const flatten = (c: Chart, name?: string): string => JSON.stringify({ ...(name ? { name } : {}), w: c.w, h: c.h, palette: c.palette, cells: c.cells });
/** What was saved last time, or null when it is missing or broken. */
export function restore(text: string | null): Chart | null {
  if (!text) return null;
  try {
    const { w, h, palette, cells } = JSON.parse(text) as Partial<Chart>;
    const size = (n: unknown): n is number => Number.isInteger(n) && (n as number) > 0 && (n as number) <= 200;
    if (!size(w) || !size(h) || !Array.isArray(palette) || palette.length < 2 || palette.length > 8 || !palette.every((p) => /^#[0-9a-f]{6}$/i.test(p))) return null;
    if (!Array.isArray(cells) || cells.length !== w * h || !cells.every((v) => Number.isInteger(v) && v >= 0 && v < palette.length)) return null;
    return { w, h, palette, cells };
  } catch { return null; }
}
