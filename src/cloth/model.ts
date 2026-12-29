export type Hex = string;
export type Gauge = readonly [stitches: number, rows: number];
/** How the yarn is made. */
export interface Spun {
  plies: 1 | 2 | 3 | 4; weight: number; needle: number;
  /** From 0, smooth cotton, to 1, mohair. */
  fuzz?: number;
  dyed?: 'heather' | 'marl' | 'tweed' | 'fading' | 'metallic';
}
/** A colour chart. Row 0 is the bottom row; cells run left to right as you look at the front. */
export interface Chart {
  w: number; h: number; palette: Hex[]; cells: number[];
  signs?: string; gauge?: Gauge; yarn?: Spun; round?: boolean; wool?: 'fluffy'; craft?: 'cross';
  tile?: [across: number, up: number];
}
export interface Row { text: string; repeat?: number; [more: string]: unknown }
