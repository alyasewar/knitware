/** A chart as one piece of soft knitting: take hold of it, crumple it, turn it over. */
import type { Chart, Hex } from './model.ts';
import { drape } from './drape.ts';
import { hang, yarnOf, type Strands } from './loops.ts';
import { spin } from './thread.ts';
import { radiusOf, spunOf } from './yarn.ts';

const detail = (stitch: number): 1 | 2 | 4 => (stitch < 14 ? 4 : stitch < 34 ? 2 : 1);
/** One piece of the chart with its own edges: soft cloth you can take hold of, crumple and turn over. Places are in canvas pixels. */
export interface Piece { draw: (target: HTMLCanvasElement, quick: boolean) => void; /** Says no when there is no cloth there. */ grab: (x: number, y: number) => boolean; pull: (x: number, y: number) => void; drop: () => void; poke: (x: number, y: number, much: number) => void; turn: (x: number, y: number) => void; /** One frame further. Says whether it still moves. */ step: () => boolean }
export function piece(chart: Chart, arrives = false): Piece {
  const cloth = hang(chart, true), radius = radiusOf(chart), spun = spunOf(chart), strands = new Map<number, Strands>(), whole = yarnOf(cloth, radius, undefined, 4), span = whole.box, [L, B, R, T] = span, net = drape(span, arrives ? 1 : 0), W = R - L, H = T - B, small = Math.min(W, H), middle = [(L + R) / 2, (B + T) / 2, 0] as const, colours = (i: number): Hex => chart.palette[chart.cells[i] ?? 0] ?? '#808080';
  strands.set(4, whole); let w = 1, h = 1, stitch = 1, turn = 0, tilt = 0, last: readonly [number, number] = [0, 0], m: number[] = [];
  const face = (): void => { const s = Math.sin(turn), c = Math.cos(turn), a = Math.sin(tilt), b = Math.cos(tilt); m = [c, -s * a, s * b, 0, b, a, -s, -c * a, c * b]; }, seen = (k: number, [x, y, z]: readonly [number, number, number]): number => (m[k] ?? 0) * (x - middle[0]) + (m[k + 3] ?? 0) * (y - middle[1]) + (m[k + 6] ?? 0) * z; face();
  const under = (px: number, py: number): readonly [number, number, number] | null => {
    const x = (px - w / 2) / stitch, y = (h / 2 - py) / stitch, near = Math.max(W / net.nx, H / net.ny) * 1.3; let best: readonly [number, number, number] | null = null, front = -1e9;
    for (let i = 0; i < net.nx * net.ny; i++) { const p = [net.data[i * 4] ?? 0, net.data[i * 4 + 1] ?? 0, net.data[i * 4 + 2] ?? 0] as const, z = seen(2, p); if (Math.hypot(seen(0, p) - x, seen(1, p) - y) < near && z > front) { front = z; best = p; } } return best;
  };
  /** From the screen into the cloth, which may be turned. */
  const into = (x: number, y: number, z: number): [number, number, number] => [0, 1, 2].map((k) => (m[k * 3] ?? 0) * x + (m[k * 3 + 1] ?? 0) * y + (m[k * 3 + 2] ?? 0) * z) as [number, number, number];
  return {
    draw: (target, quick) => {
      ({ width: w, height: h } = target); stitch = Math.min((w * 0.86) / (W + spun.fuzz), (h * 0.84) / (H + spun.fuzz)); const every = detail(stitch), yarn = strands.get(every) ?? yarnOf(cloth, radius, undefined, every); strands.set(every, yarn);
      const deep = Math.min(14, small * 0.4) + (Math.abs(Math.sin(turn)) * W + Math.abs(Math.sin(tilt)) * H) / 2, at = (k: number): number => (m[k] ?? 0) * middle[0] + (m[k + 3] ?? 0) * middle[1];
      spin(target, { strands: yarn, colours, radius, spun, left: at(0) - w / stitch / 2, bottom: at(1) - h / stitch / 2, stitch, w, h, back: null, quick, net: { ...net, span }, shape: { turn: m, lift: deep + 1 - at(2), deep: deep * 2 + 2 } });
    },
    // It is lifted a little, so the cloth round it falls into folds.
    grab: (x, y) => { const p = under(x, y); if (!p) return false; last = [x, y]; net.grab(p); net.pull(into(0, 0, small * 0.13)); return true; },
    pull: (x, y) => { const dx = (x - last[0]) / stitch, dy = (last[1] - y) / stitch; last = [x, y]; net.pull(into(dx, dy, Math.hypot(dx, dy) * 0.12)); },
    drop: () => net.drop(), poke: (x, y, much) => { const p = under(x, y); if (p) net.poke(p, (much * small) / 100); }, turn: (x, y) => { turn -= x; tilt = Math.min(1.2, Math.max(-1.2, tilt + y)); face(); }, step: () => net.step() > small * 0.00012,
  };
}
