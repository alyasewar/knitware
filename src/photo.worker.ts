/** Reads the photo beside the page, so nothing freezes while it thinks. */
import type { Pixels } from './photo.ts';
import { reader, type Ask } from './reader.ts';

let read: ReturnType<typeof reader> | null = null;
addEventListener('message', (e: MessageEvent<{ photo?: Pixels; ask: Ask; id: number }>) => {
  if (e.data.photo) read = reader(e.data.photo);
  try { postMessage({ id: e.data.id, answer: read?.(e.data.ask) ?? null }); } catch (error) { console.error(error); postMessage({ id: e.data.id, answer: null }); }
});
