// Wardrobe photos: shrunk on the phone before saving, and fetched only by the Wardrobe page (kept in memory after that).
import { useEffect, useState } from 'react';
import { api } from './api';
import type { Garment } from './types';

const cache = new Map<string, string>(); // "id:photoAt" -> data URL
const keyFor = (g: Garment) => `${g.id}:${g.photoAt}`;
const LIMIT = 45_000; // the server takes 50,000 characters per item

/** A small JPEG of the picture, as a data URL. */
export async function shrink(file: File): Promise<string> {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((ok, no) => {
      const i = new Image();
      i.onload = () => ok(i); i.onerror = () => no(new Error('That picture could not be opened.')); i.src = url;
    });
    for (const [side, q] of [[480, 0.75], [400, 0.65], [320, 0.6], [240, 0.5]]) {
      const k = Math.min(1, side / Math.max(img.width, img.height));
      const c = document.createElement('canvas');
      c.width = Math.max(1, Math.round(img.width * k)); c.height = Math.max(1, Math.round(img.height * k));
      const ctx = c.getContext('2d')!;
      ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, c.width, c.height);
      ctx.drawImage(img, 0, 0, c.width, c.height);
      const out = c.toDataURL('image/jpeg', q);
      if (out.length <= LIMIT) return out;
    }
    throw new Error('That picture is too detailed. Try a plainer one.');
  } finally { URL.revokeObjectURL(url); }
}

export async function savePhoto(id: string, photoAt: number, photo: string | null) {
  await api('/api/data', { body: { op: 'write', writes: [{ col: 'garmentPhotos', id, value: photo }] } });
  if (photo) cache.set(`${id}:${photoAt}`, photo);
}

/** Many photos at once, a few per request. */
export async function savePhotos(list: { id: string; photoAt: number; photo: string }[]) {
  for (let i = 0; i < list.length; i += 10) {
    const part = list.slice(i, i + 10);
    await api('/api/data', { body: { op: 'write', writes: part.map((p) => ({ col: 'garmentPhotos', id: p.id, value: p.photo })) } });
    part.forEach((p) => cache.set(`${p.id}:${p.photoAt}`, p.photo));
  }
}

/** The photos of these items, as they arrive: a function from item to data URL (or undefined). */
export function usePhotos(garments: Garment[]) {
  const [, redraw] = useState(0);
  const wanted = garments.filter((g) => g.photoAt && !cache.has(keyFor(g)));
  const key = wanted.map(keyFor).join(',');
  useEffect(() => {
    if (!key) return;
    let alive = true;
    (async () => {
      for (let i = 0; i < wanted.length && alive; i += 40) {
        const part = wanted.slice(i, i + 40);
        try {
          const { photos } = await api<{ photos: Record<string, string> }>('/api/data', { body: { op: 'photos', ids: part.map((g) => g.id) } });
          part.forEach((g) => { if (photos[g.id]) cache.set(keyFor(g), photos[g.id]); });
          if (alive) redraw((n) => n + 1);
        } catch { return; } // the coloured tile stays; the next visit tries again
      }
    })();
    return () => { alive = false; };
  }, [key]); // eslint-disable-line react-hooks/exhaustive-deps
  return (g: Garment) => (g.photoAt ? cache.get(keyFor(g)) : undefined);
}
