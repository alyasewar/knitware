export type Bit = 0 | 1;
export type Repeat = 'repeat' | 'mirror' | 'stagger';
export type Preset = 'Flora' | 'Superstar' | 'Tidal' | 'Checkmate';
export interface Project { version: 1; name: string; cols: 24; rows: number; cells: Bit[]; colors: [string, string]; repeat: Repeat }
export const mod = (n: number, d: number) => ((n % d) + d) % d;
export function presetCells(name: Preset, rows = 24): Bit[] {
  return Array.from({ length: 24 * rows }, (_, i) => {
    const x = (i % 24 - 11.5) / 10, y = (Math.floor(i / 24) / rows * 24 - 11.5) / 10;
    const r = Math.hypot(x, y), a = Math.atan2(y, x);
    if (name === 'Flora') return +(r < 0.67 + 0.25 * Math.cos(6 * a) && r > 0.19) as Bit;
    if (name === 'Superstar') return +(r < 0.28 + 0.70 * Math.pow(Math.abs(Math.cos(2 * a)), 7)) as Bit;
    if (name === 'Tidal') return +(Math.sin(x * 5 + Math.sin(y * 4) * 1.8) > 0.1) as Bit;
    return +((Math.floor((x + 1.2) * 4) + Math.floor((y + 1.2) * 4)) % 2 === 0) as Bit;
  });
}
export const createProject = (): Project => ({ version: 1, name: 'Flora study', cols: 24, rows: 24, cells: presetCells('Flora'), colors: ['#263DE8', '#E5F36A'], repeat: 'stagger' });
export function sample(p: Project, x: number, y: number): Bit {
  const tileY = Math.floor(y / p.rows);
  let sx = x, sy = mod(y, p.rows);
  if (p.repeat === 'stagger' && mod(tileY, 2)) sx -= 12;
  if (p.repeat === 'mirror') { if (mod(Math.floor(x / 24), 2)) sx = 23 - mod(x, 24); if (mod(tileY, 2)) sy = p.rows - 1 - sy; }
  return p.cells[sy * 24 + mod(sx, 24)];
}
export function transform(p: Project, action: 'invert' | 'flipX' | 'flipY' | 'left' | 'right' | 'up' | 'down' | 'clear'): Project {
  const cells = p.cells.map((v, i): Bit => {
    const x = i % 24, y = Math.floor(i / 24);
    if (action === 'invert') return v ? 0 : 1;
    if (action === 'clear') return 0;
    const sx = action === 'flipX' ? 23 - x : mod(x + (action === 'left' ? 1 : action === 'right' ? -1 : 0), 24);
    const sy = action === 'flipY' ? p.rows - 1 - y : mod(y + (action === 'up' ? 1 : action === 'down' ? -1 : 0), p.rows);
    return p.cells[sy * 24 + sx];
  });
  return { ...p, cells };
}
export function resize(p: Project, rows: number): Project {
  if (!Number.isInteger(rows) || rows < 12 || rows > 96) throw new Error('Choose 12–96 rows.');
  return { ...p, rows, cells: Array.from({ length: rows * 24 }, (_, i) => p.cells[i] ?? 0) };
}
export function paint(p: Project, x: number, y: number, bit: Bit, horizontal: boolean, vertical: boolean): Project {
  const cells = [...p.cells];
  for (const px of horizontal ? [x, 23 - x] : [x]) for (const py of vertical ? [y, p.rows - 1 - y] : [y]) if (px >= 0 && px < 24 && py >= 0 && py < p.rows) cells[py * 24 + px] = bit;
  return { ...p, cells };
}
export function validateProject(raw: unknown): Project {
  const p = raw as Project;
  if (!p || p.version !== 1 || p.cols !== 24 || !Number.isInteger(p.rows) || p.rows < 12 || p.rows > 96 || !Array.isArray(p.cells) || p.cells.length !== 24 * p.rows || p.cells.some(b => b !== 0 && b !== 1) || !Array.isArray(p.colors) || p.colors.length !== 2 || p.colors.some(c => typeof c !== 'string' || !/^#[0-9a-f]{6}$/i.test(c)) || !['repeat', 'mirror', 'stagger'].includes(p.repeat) || typeof p.name !== 'string' || p.name.length > 80) throw new Error('This is not a valid Knitware project.');
  return { version: 1, name: p.name, cols: 24, rows: p.rows, cells: [...p.cells], colors: [...p.colors], repeat: p.repeat };
}
export function thresholdPixels(data: Uint8ClampedArray, threshold: number, inverted: boolean): Bit[] {
  const bits: Bit[] = [];
  for (let i = 0; i < data.length; i += 4) { const a = data[i + 3] / 255; const luminance = (data[i] * .2126 + data[i+1] * .7152 + data[i+2] * .0722) * a + 255 * (1-a); bits.push((+(luminance < threshold) ^ +inverted) as Bit); }
  return bits;
}
export interface History { past: Project[]; present: Project; future: Project[] }
export const commitHistory = (h: History, next: Project): History => ({ past: [...h.past, h.present].slice(-60), present: next, future: [] });
export const undoHistory = (h: History): History => h.past.length ? ({ past: h.past.slice(0, -1), present: h.past.at(-1)!, future: [h.present, ...h.future] }) : h;
export const redoHistory = (h: History): History => h.future.length ? ({ past: [...h.past, h.present], present: h.future[0], future: h.future.slice(1) }) : h;
export function chartSVG(p: Project, cycles = 2) {
  const rows = p.rows * cycles, width = 326, height = rows * 11 + 76;
  let content = `<rect width="${width}" height="${height}" fill="#e9e7da"/><text x="31" y="19" font-size="10" font-family="monospace">KNITWARE / 24 STITCH DESIGN CHART</text>`;
  for(let x=0;x<24;x++) content += `<text x="${36+x*11}" y="36" font-family="monospace" font-size="6" text-anchor="middle">${x+1}</text>`;
  for(let y=0;y<rows;y++) { content += `<text x="17" y="${49+y*11}" font-family="monospace" font-size="7" text-anchor="middle">${y+1}</text>`;
    for(let x=0;x<24;x++) content += `<circle cx="${36+x*11}" cy="${46+y*11}" r="${sample(p,x,y) ? 3.4 : 1.2}" fill="${sample(p,x,y) ? '#242627' : '#c4c5bb'}"/>`;
    content += `<circle cx="312" cy="${46+y*11}" r="3" fill="#999b91"/>`;
  }
  content += `<text x="20" y="${height-13}" font-family="monospace" font-size="8">Design chart · not calibrated for a machine</text>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">${content}</svg>`;
}
