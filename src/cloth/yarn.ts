/** What yarn and needles do to the cloth. Gauge ranges are the Craft Yarn Council's, taken in the middle; how a loop grows with the needle is from Yarnworks (github.com/zygoloid/yarnworks, Apache 2.0). */
import type { Chart, Gauge, Spun } from './model.ts';

export const WEIGHTS = [
  { name: 'Lace', stitches: 34, rows: 46, needle: 2.25 }, { name: 'Fingering', stitches: 28, rows: 38, needle: 3 }, { name: 'Sport', stitches: 24, rows: 33, needle: 3.5 }, { name: 'DK', stitches: 22, rows: 30, needle: 4 },
  { name: 'Aran', stitches: 18, rows: 25, needle: 5 }, { name: 'Bulky', stitches: 14, rows: 19, needle: 6.5 }, { name: 'Super bulky', stitches: 9, rows: 12, needle: 10 }, { name: 'Jumbo', stitches: 6, rows: 8, needle: 15 },
] as const;
export const NEEDLES = [2, 2.25, 2.5, 2.75, 3, 3.25, 3.5, 3.75, 4, 4.5, 5, 5.5, 6, 6.5, 7, 8, 9, 10, 12, 15, 20, 25] as const;
type Weight = (typeof WEIGHTS)[number];
const weightOf = (s: Spun): Weight => WEIGHTS[s.weight] ?? WEIGHTS[3];
/** In millimetres. At its usual gauge a yarn fills a bit under half the width of a stitch. */
export const thick = (s: Spun): number => 42 / weightOf(s).stitches;
/** Only part of a stitch goes round the needle, so a stitch grows half as fast as the needle does. */
export function gaugeOf(s: Spun): Gauge {
  const w = weightOf(s), grow = 1 + 0.5 * ((s.needle + thick(s)) / (w.needle + thick(s)) - 1);
  return [Math.max(4, Math.round(w.stitches / grow)), Math.max(5, Math.round(w.rows / grow))];
}
const FUZZ = 0.2;
/** The yarn of a chart. When none is chosen, it is the yarn that usually gives that gauge. */
export function spunOf(c: Chart): Spun & { fuzz: number } {
  const fuzz = c.yarn?.fuzz ?? (c.wool ? 0.85 : FUZZ); if (c.yarn) return { ...c.yarn, fuzz };
  const st = c.gauge?.[0] ?? 20, weight = WEIGHTS.reduce((best, w, i) => (Math.abs(w.stitches - st) < Math.abs((WEIGHTS[best]?.stitches ?? 0) - st) ? i : best), 0);
  return { plies: 3, weight, needle: (WEIGHTS[weight] ?? WEIGHTS[3]).needle, fuzz };
}
/** How much of each stitch the yarn fills, from the gauge: that is what decides whether you see through it. */
const fills = (c: Chart): number => (thick(spunOf(c)) * (c.gauge ?? gaugeOf(spunOf(c)))[0]) / 100;
/** From the middle of the yarn to its skin, in stitches. Fluffy yarn is thin inside its cloud. */
export const radiusOf = (c: Chart): number => Math.min(0.29, Math.max(0.12, 0.56 * (c.yarn ? fills(c) : 0.42))) * (1 - 0.3 * spunOf(c).fuzz ** 2);
export const DYED: Record<NonNullable<Spun['dyed']>, string> = { heather: 'Heather', marl: 'Marl', tweed: 'Tweed', fading: 'Fading', metallic: 'Metallic' };
export type Cover = 'open' | 'normal' | 'tight';
export function coverOf(c: Chart): Cover { const f = c.yarn ? fills(c) : 0.42; return f < 0.385 ? 'open' : f > 0.455 ? 'tight' : 'normal'; }
export const COVER_WORDS: Record<Cover, string> = { open: 'Loose, and you see through it.', normal: 'Just right for this yarn.', tight: 'Tight and stiff.' };
export function withYarn({ wool, ...c }: Chart, change: Partial<Spun>): Chart {
  const yarn = { ...spunOf(wool ? { ...c, wool } : c), ...change }; return { ...c, yarn, ...(change.weight === undefined && change.needle === undefined && c.gauge ? {} : { gauge: gaugeOf(yarn) }) };
}

const NEEDLES_ = NEEDLES as readonly number[], closest = (n: number): number => NEEDLES_.reduce((b, v) => (Math.abs(v - n) < Math.abs(b - n) ? v : b), 4);
/** The needles that usually give this swatch. */
export const usualNeedle = (stitches: number): number => closest(WEIGHTS.reduce<Weight>((b, w) => (Math.abs(w.stitches - stitches) < Math.abs(b.stitches - stitches) ? w : b), WEIGHTS[3]).needle);
/** What to change when the swatch is not the one on the ball: thinner needles make smaller stitches. */
export function needleAdvice(wool: number, needle: number, stitches: number): string {
  const w = WEIGHTS[wool] ?? WEIGHTS[3], off = stitches - w.stitches; if (Math.abs(off) < 1) return `That is what ${w.name} should give.`;
  // About one size for every stitch and a half. A new swatch settles it.
  const at = NEEDLES_.indexOf(closest(needle)) + Math.sign(off) * Math.ceil(Math.abs(off) / 1.5), to = NEEDLES_[Math.min(NEEDLES_.length - 1, Math.max(0, at))] ?? needle;
  return `The ball says ${w.stitches} stitches. You have ${off > 0 ? 'more' : 'fewer'}, so your stitches are ${off > 0 ? 'small' : 'big'}. Try ${to} mm needles and swatch again.`;
}
export const FIBRES = ['Wool', 'Merino', 'Lambswool', 'Alpaca', 'Mohair', 'Cashmere', 'Angora', 'Yak', 'Silk', 'Cotton', 'Linen', 'Bamboo', 'Viscose', 'Acrylic', 'Polyester', 'Nylon'] as const;
export interface Part { share: number; name: string }
/** "80% wool, 20% nylon" as parts, and back again. */
export const fibreParts = (s: string): Part[] => s.split(/[,;+/]/).flatMap((t) => { const m = /^\s*(?:(\d+)\s*%?)?\s*(.*?)\s*$/.exec(t), name = m?.[2] ?? ''; return name || m?.[1] ? [{ share: Number(m?.[1] ?? 100), name }] : []; });
export const fibreWords = (l: Part[]): string => l.map((p) => `${p.share}% ${p.name.toLowerCase()}`).join(', ');
