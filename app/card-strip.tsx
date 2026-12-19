'use client';

import { useEffect, useRef } from 'react';
import { type Project, sample } from '@/lib/knitware/pattern';

// 5 × 7 letters, one string per row.
const LETTERS: Record<string, string[]> = {
  K: ['1...1', '1..1.', '1.1..', '11...', '1.1..', '1..1.', '1...1'],
  N: ['1...1', '11..1', '1.1.1', '1..11', '1...1', '1...1', '1...1'],
  I: ['111', '.1.', '.1.', '.1.', '.1.', '.1.', '111'],
  T: ['11111', '..1..', '..1..', '..1..', '..1..', '..1..', '..1..'],
  W: ['1...1', '1...1', '1...1', '1.1.1', '1.1.1', '11.11', '1...1'],
  A: ['.111.', '1...1', '1...1', '11111', '1...1', '1...1', '1...1'],
  R: ['1111.', '1...1', '1...1', '1111.', '1.1..', '1..1.', '1...1'],
  E: ['11111', '1....', '1....', '1111.', '1....', '1....', '11111'],
};

const PAPER = '#e3e7d8';
const HOLE = '#141617';
const STITCHES = 24;

/**
 * The page header: one long punch card. The name is punched into the left end
 * and the current pattern fills the rest, turned on its side the way a card
 * feeds through the carriage: 24 holes tall, as wide as the window.
 */
export function CardStrip({ project, progress }: { project: Project; progress: number }) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const draw = () => {
      const w = canvas.clientWidth, h = canvas.clientHeight;
      if (!w || !h) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = w * dpr;
      canvas.height = h * dpr;
      const c = canvas.getContext('2d');
      if (!c) return;
      c.scale(dpr, dpr);
      c.fillStyle = PAPER;
      c.fillRect(0, 0, w, h);

      const pitch = h / (STITCHES + 6);
      const top = pitch * 3.5;
      const dot = (x: number, y: number, r: number) => { c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill(); };

      // Feed holes along both edges.
      c.fillStyle = HOLE;
      for (let x = pitch * 2; x < w; x += pitch * 4) { dot(x, pitch * 1.3, pitch * 0.62); dot(x, h - pitch * 1.3, pitch * 0.62); }

      // The name, each letter dot drawn as 2 × 2 holes.
      const small = w < 620;
      const k = small ? 1 : 2;
      const left = Math.round((small ? 18 : 38) / pitch);
      const rowTop = Math.round((STITCHES - 7 * k) / 2);
      let col = left;
      for (const letter of 'KNITWARE') {
        const glyph = LETTERS[letter];
        glyph.forEach((row, y) => [...row].forEach((on, x) => {
          if (on !== '1') return;
          for (let a = 0; a < k; a++) for (let b = 0; b < k; b++) dot((col + x * k + a + 0.5) * pitch, top + (rowTop + y * k + b) * pitch, pitch * 0.4);
        }));
        col += (glyph[0].length + 1) * k;
      }

      // The pattern. While the loom runs, only the rows already knitted are punched dark.
      const start = col + 3 * k;
      const end = Math.ceil(w / pitch);
      const knitted = start + (end - start) * progress;
      for (let x = start; x < end; x++) for (let y = 0; y < STITCHES; y++) {
        const on = sample(project, y, x - start);
        c.fillStyle = on && x <= knitted ? HOLE : '#c3c8b6';
        dot((x + 0.5) * pitch, top + y * pitch, on ? pitch * 0.4 : pitch * 0.13);
      }
    };
    draw();
    const obs = new ResizeObserver(draw);
    obs.observe(canvas);
    return () => obs.disconnect();
  }, [project, progress]);

  return <canvas ref={ref} className="card-strip" aria-hidden="true" />;
}
