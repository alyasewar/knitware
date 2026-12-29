/**
 * A piece of knitting as soft cloth: a net of knots that keep their distance (position based dynamics, Müller et al. 2007).
 * It moves as if through honey, so folds come and go slowly, and wool remembers its shape. One unit is the width of one stitch.
 */
type Spot = readonly [x: number, y: number, z: number];
export interface Drape {
  /** Across and up; first where every knot is, then which way the cloth faces there, four numbers each. */
  nx: number; ny: number; data: Float32Array;
  /** Takes hold near a point, moves what is held by so much, lets go. */
  grab: (at: Spot) => void; pull: (by: Spot) => void; drop: () => void;
  /** A soft push, as if a finger goes past under it. */
  poke: (at: Spot, much: number) => void;
  /** One sixtieth of a second. Says how fast the fastest knot still moves. */
  step: () => number;
}
const MOST = 1500, ROUNDS = 10;
const of = (l: ArrayLike<number>, i: number): number => l[i] ?? 0;
export function drape([left, bottom, right, top]: readonly [number, number, number, number], folded = 0): Drape {
  const wide = right - left, high = top - bottom, gap = Math.max(Math.min(wide, high) / 26, Math.sqrt((wide * high) / MOST)), nx = Math.max(3, Math.round(wide / gap) + 1), ny = Math.max(3, Math.round(high / gap) + 1), n = nx * ny, dx = wide / (nx - 1), dy = high / (ny - 1), small = Math.min(wide, high), limit = Math.min(14, small * 0.4);
  const home = new Float32Array(n * 3), at = new Float32Array(n * 3), was = new Float32Array(n * 3), data = new Float32Array(n * 8), held = new Float32Array(n), goal = new Float32Array(n * 3); let holding = false, thick = folded ? 0.22 : 0.85;
  // It never lies quite flat: two long soft waves, so that a pull knows which way to fold.
  for (let i = 0; i < n; i++) {
    const u = (i % nx) / (nx - 1), v = Math.floor(i / nx) / (ny - 1), wave = Math.sin(u * 5.2 + v * 3.4) * 0.6 + Math.sin(v * 6.1 - u * 3.3 + 1) * 0.4; home.set([left + u * wide, bottom + v * high, wave * small * 0.065], i * 3);
    // It arrives a little crumpled and spreads out by itself.
    const crease = Math.sin(u * 11 + v * 6) + Math.sin(v * 13 - u * 5 + 2); at.set([left + wide * (0.5 + (u - 0.5) * (1 - 0.26 * folded)) + folded * crease * small * 0.02, bottom + high * (0.5 + (v - 0.5) * (1 - 0.3 * folded)), of(home, i * 3 + 2) + folded * crease * small * 0.075], i * 3);
  }
  was.set(at);
  const ties: [a: number, b: number, rest: number, hold: number][] = [], tie = (x: number, y: number, a: number, b: number, hold: number): void => { const X = x + a, Y = y + b; if (X >= 0 && X < nx && Y < ny) ties.push([y * nx + x, Y * nx + X, Math.hypot(a * dx, b * dy), hold]); };
  // Neighbours hold tight, slanting ones give way like knitting does, and every second one keeps the folds round.
  for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++) { tie(x, y, 1, 0, 0.8); tie(x, y, 0, 1, 0.8); tie(x, y, 1, 1, 0.22); tie(x, y, -1, 1, 0.22); tie(x, y, 2, 0, 0.12); tie(x, y, 0, 2, 0.12); }
  const face = (): void => {
    for (let i = 0; i < n; i++) {
      const x = i % nx, y = Math.floor(i / nx), a = (x < nx - 1 ? i + 1 : i) * 3, b = (x ? i - 1 : i) * 3, c = (y < ny - 1 ? i + nx : i) * 3, d = (y ? i - nx : i) * 3, ax = of(at, a) - of(at, b), ay = of(at, a + 1) - of(at, b + 1), az = of(at, a + 2) - of(at, b + 2), bx = of(at, c) - of(at, d), by = of(at, c + 1) - of(at, d + 1), bz = of(at, c + 2) - of(at, d + 2);
      const X = ay * bz - az * by, Y = az * bx - ax * bz, Z = ax * by - ay * bx, l = Math.hypot(X, Y, Z) || 1; data.set([of(at, i * 3), of(at, i * 3 + 1), of(at, i * 3 + 2), 0], i * 4); data.set([X / l, Y / l, Z / l, 0], (n + i) * 4);
    }
  };
  face();
  const follow = (): void => { for (let i = 0; i < n * 3; i++) { const h = of(held, Math.floor(i / 3)); if (h > 0.02) at[i] = of(at, i) + (of(goal, i) - of(at, i)) * h * 0.55; } };
  return {
    nx, ny, data,
    grab: ([x, y, z]) => { const reach = small * 0.17; holding = true; goal.set(at); for (let i = 0; i < n; i++) held[i] = Math.exp(-((Math.hypot(of(at, i * 3) - x, of(at, i * 3 + 1) - y, of(at, i * 3 + 2) - z) / reach) ** 2)); },
    pull: (by) => { for (let i = 0; i < n * 3; i++) goal[i] = of(goal, i) + (by[i % 3] ?? 0) * (of(held, Math.floor(i / 3)) > 0.02 ? 1 : 0); },
    drop: () => { holding = false; held.fill(0); },
    poke: ([x, y], much) => { const reach = small * 0.13; for (let i = 0; i < n; i++) was[i * 3 + 2] = of(was, i * 3 + 2) - much * Math.exp(-((Math.hypot(of(at, i * 3) - x, of(at, i * 3 + 1) - y) / reach) ** 2)); },
    step: () => {
      let fast = 0; const back = holding ? 0.0015 : 0.012;
      for (let i = 0; i < n * 3; i++) { const p = of(at, i), v = (p - of(was, i)) * 0.9; was[i] = p; at[i] = p + v + (of(home, i) - p) * back; }
      for (let k = 0; k < ROUNDS; k++) {
        // Back and forth, so the net does not lean to one side.
        for (let j = 0; j < ties.length; j++) {
          const t = ties[k % 2 ? ties.length - 1 - j : j]; if (!t) continue; const a = t[0] * 3, b = t[1] * 3, x = of(at, b) - of(at, a), y = of(at, b + 1) - of(at, a + 1), z = of(at, b + 2) - of(at, a + 2), l = Math.hypot(x, y, z) || 1, f = ((l - t[2]) / l) * t[3] * 0.5;
          at[a] = of(at, a) + x * f; at[a + 1] = of(at, a + 1) + y * f; at[a + 2] = of(at, a + 2) + z * f; at[b] = of(at, b) - x * f; at[b + 1] = of(at, b + 1) - y * f; at[b + 2] = of(at, b + 2) - z * f;
        }
        if (holding) follow();
      }
      // The honey: it follows the finger well, and spreads out slowly once let go.
      thick += ((holding ? 0.85 : 0.22) - thick) * 0.2; for (let i = 0; i < n * 3; i++) at[i] = of(was, i) + (of(at, i) - of(was, i)) * thick;
      for (let i = 0; i < n; i++) { const q = i * 3 + 2, z = of(at, q); if (Math.abs(z) > limit * 0.6) at[q] = Math.sign(z) * limit * (0.6 + 0.4 * Math.tanh((Math.abs(z) / limit - 0.6) / 0.4)); fast = Math.max(fast, Math.abs(of(at, q) - of(was, q)), Math.abs(of(at, q - 1) - of(was, q - 1)), Math.abs(of(at, q - 2) - of(was, q - 2))); }
      face(); return fast;
    },
  };
}
