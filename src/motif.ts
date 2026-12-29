import type { Chart } from './cloth/model.ts';

/** Paints every stitch on the line between two squares, and its reflection when `both` is on. Never changes the chart it is given. */
export function paint(c: Chart, [ax, ay]: readonly [number, number], [bx, by]: readonly [number, number], colour: number, both: boolean): Chart {
  const cells = [...c.cells], n = Math.max(Math.abs(bx - ax), Math.abs(by - ay), 1), put = (x: number, y: number): void => { if (x >= 0 && y >= 0 && x < c.w && y < c.h) cells[y * c.w + x] = colour; };
  for (let i = 0; i <= n; i++) { const x = Math.round(ax + ((bx - ax) * i) / n), y = Math.round(ay + ((by - ay) * i) / n); put(x, y); if (both) put(c.w - 1 - x, y); }
  return { ...c, cells };
}
export const flatten = (c: Chart): string => JSON.stringify({ w: c.w, h: c.h, palette: c.palette, cells: c.cells });
/** What was saved last time, or null when it is missing or broken. */
export function restore(text: string | null): Chart | null {
  if (!text) return null;
  try {
    const { w, h, palette, cells } = JSON.parse(text) as Partial<Chart>;
    const size = (n: unknown): n is number => Number.isInteger(n) && (n as number) > 0 && (n as number) <= 96;
    if (!size(w) || !size(h) || !Array.isArray(palette) || palette.length < 2 || palette.length > 8 || !palette.every((p) => /^#[0-9a-f]{6}$/i.test(p))) return null;
    if (!Array.isArray(cells) || cells.length !== w * h || !cells.every((v) => Number.isInteger(v) && v >= 0 && v < palette.length)) return null;
    return { w, h, palette, cells };
  } catch { return null; }
}
