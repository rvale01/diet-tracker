// The wardrobe: what each item is, how often it is worn, and the three outfits suggested each day.
// Shared with the Claude connector, so no browser-only code here.
import type { Garment, GarmentKind, Occasion } from './types.js';

export const KINDS: { id: GarmentKind; label: string; emoji: string }[] = [
  { id: 'top', label: 'Tops', emoji: '👚' },
  { id: 'bottom', label: 'Bottoms', emoji: '👖' },
  { id: 'dress', label: 'Dresses & jumpsuits', emoji: '👗' },
  { id: 'layer', label: 'Knits & jackets', emoji: '🧶' },
  { id: 'coat', label: 'Coats', emoji: '🧥' },
  { id: 'shoes', label: 'Shoes', emoji: '👟' },
  { id: 'bag', label: 'Bags', emoji: '👜' },
  { id: 'accessory', label: 'Accessories', emoji: '🧢' },
];
export const kindOf = (id: string) => KINDS.find((k) => k.id === id) ?? KINDS[0];

export const OCCASIONS: { id: Occasion; label: string; emoji: string }[] = [
  { id: 'casual', label: 'Casual', emoji: '☕' },
  { id: 'work', label: 'Work', emoji: '💼' },
  { id: 'smart', label: 'Dressed up', emoji: '🎭' },
  { id: 'sport', label: 'Sport', emoji: '🥊' },
];

/** neutral: goes with everything. */
export const COLOURS: { id: string; hex: string; neutral?: boolean }[] = [
  { id: 'black', hex: '#1f2937', neutral: true }, { id: 'white', hex: '#f8fafc', neutral: true },
  { id: 'grey', hex: '#9ca3af', neutral: true }, { id: 'beige', hex: '#e3d0b1', neutral: true },
  { id: 'brown', hex: '#8b5e3c', neutral: true }, { id: 'navy', hex: '#27408b', neutral: true },
  { id: 'denim', hex: '#5b7fa8', neutral: true }, { id: 'blue', hex: '#3b82f6' },
  { id: 'green', hex: '#3f9b5f' }, { id: 'yellow', hex: '#f5c842' }, { id: 'orange', hex: '#f08a3c' },
  { id: 'red', hex: '#d63c3c' }, { id: 'burgundy', hex: '#7f1d3a' }, { id: 'pink', hex: '#f39ac0' },
  { id: 'purple', hex: '#8b5cf6' }, { id: 'gold', hex: '#d4a72c', neutral: true }, { id: 'silver', hex: '#cbd5e1', neutral: true },
  { id: 'multi', hex: '#f472b6' },
];
export const hexOf = (id?: string) => COLOURS.find((c) => c.id === id)?.hex ?? '#64748b';

export const WARMTH = ['', 'Light', 'Medium', 'Warm'];
/** How many wears a month an item marked "wear more" is aiming for. */
export const WEAR_MORE_TARGET = 2;

export const lastWorn = (g: Garment): string | null => (g.wears.length ? g.wears.reduce((a, b) => (a > b ? a : b)) : null);
export const wearsInMonth = (g: Garment, day: string) => g.wears.filter((w) => w.slice(0, 7) === day.slice(0, 7)).length;
const utc = (k: string) => Date.parse(`${k}T00:00:00Z`);
export const daysSince = (g: Garment, day: string): number | null => {
  const l = lastWorn(g);
  return l ? Math.round((utc(day) - utc(l)) / 86_400_000) : null;
};
/** Adds (or removes) one day's wear. One wear a day at most, oldest first. */
export function withWear(g: Garment, day: string, on = true): Garment {
  const rest = g.wears.filter((w) => w !== day);
  return { ...g, wears: (on ? [...rest, day] : rest).sort().slice(-400) };
}

// ── Outfits ──
export type Mode = 'safe' | 'fresh' | 'wild';
export interface Outfit { mode: Mode; items: Garment[] }
export interface Day { day: string; occasion: Occasion; /** °C, the day's high */ temp: number; /** chance, % */ rain: number; /** changes the suggestions */ seed?: number }

/** Always the same number (0 to 1) for the same text, so the day's outfits don't change on every reload. */
function dice(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  h ^= h >>> 13; h = Math.imul(h, 0x5bd1e995); h ^= h >>> 15;
  return (h >>> 0) / 4294967296;
}
const idealWarmth = (t: number) => (t >= 21 ? 1 : t >= 13 ? 2 : 3);

function score(g: Garment, d: Day, mode: Mode): number {
  const since = daysSince(g, d.day);
  let s = -1.6 * Math.abs((g.warmth ?? 2) - idealWarmth(d.temp));
  const clothes = g.kind === 'top' || g.kind === 'dress' || g.kind === 'bottom' || g.kind === 'layer';
  if (clothes && since !== null && since >= 0 && since < (g.kind === 'bottom' || g.kind === 'layer' ? 2 : 5)) s -= 4;
  if (mode === 'safe') s += Math.min(g.wears.length, 10) * 0.3 + (g.fav ? 1 : 0);
  if (mode === 'fresh') {
    if (g.wearMore && wearsInMonth(g, d.day) < WEAR_MORE_TARGET) s += 4;
    s += since === null ? 1.5 : Math.min(Math.max(since, 0), 60) / 30;
  }
  return s + dice(`${d.day}|${d.seed ?? 0}|${mode}|${g.id}`) * (mode === 'wild' ? 5 : 1);
}

/** Below zero when two or more bright colours fight; neutrals go with anything. */
export function harmony(items: Garment[]): number {
  const bright = new Set(items.map((g) => g.colour).filter((c) => !COLOURS.find((x) => x.id === c)?.neutral));
  return bright.size <= 1 ? 0 : -2.5 * (bright.size - 1);
}

/** One outfit: a dress, or a top and bottom, with a layer, coat and shoes when the day calls for them. Null if there isn't enough to choose from. */
export function buildOutfit(all: Garment[], d: Day, mode: Mode, avoid: Set<string> = new Set()): Outfit | null {
  const ranked = (kind: GarmentKind, n: number) => all
    .filter((g) => g.kind === kind && !g.wash && g.occasions.includes(d.occasion))
    .map((g) => ({ g, s: score(g, d, mode) - (avoid.has(g.id) ? 6 : 0) }))
    .sort((a, b) => b.s - a.s).slice(0, n);
  const cores: { items: Garment[]; s: number }[] = ranked('dress', 6).map((x) => ({ items: [x.g], s: x.s }));
  const bottoms = ranked('bottom', 8);
  for (const t of ranked('top', 8)) for (const b of bottoms) cores.push({ items: [t.g, b.g], s: (t.s + b.s) / 2 + harmony([t.g, b.g]) });
  if (!cores.length) return null;
  let items = cores.reduce((a, b) => (b.s > a.s ? b : a)).items;
  const add = (kind: GarmentKind) => {
    const best = ranked(kind, 6).map((x) => ({ g: x.g, s: x.s + harmony([...items, x.g]) })).sort((a, b) => b.s - a.s)[0];
    if (best) items = [...items, best.g];
  };
  if (d.temp < 18) add('layer');
  if (d.temp < 13 || d.rain >= 50) add('coat');
  add('shoes');
  return { mode, items };
}

const sameSet = (a: Outfit, b: Outfit) => a.items.length === b.items.length && a.items.every((g) => b.items.some((x) => x.id === g.id));

/** The day's three: one you know works, one built around something you want to wear more, one new combination. */
export function outfitsFor(all: Garment[], d: Day): Outfit[] {
  const out: Outfit[] = [];
  const used = new Set<string>();
  // "fresh" chooses first so it gets the items to wear more; the page still shows safe first.
  for (const mode of ['fresh', 'safe', 'wild'] as Mode[]) {
    const o = buildOutfit(all, d, mode, used);
    if (!o || out.some((x) => sameSet(x, o))) continue;
    out.push(o);
    o.items.forEach((g) => { if (g.kind === 'top' || g.kind === 'dress' || g.kind === 'bottom') used.add(g.id); });
  }
  const order: Mode[] = ['safe', 'fresh', 'wild'];
  return out.sort((a, b) => order.indexOf(a.mode) - order.indexOf(b.mode));
}

// ── Import ──
/** A small JPEG as a data URL, the only kind of photo that is stored. */
export const isPhoto = (v: unknown): v is string => typeof v === 'string' && v.length <= 49_000 && /^data:image\/jpeg;base64,[A-Za-z0-9+/]+=*$/.test(v);

export interface ImportItem { garment: Omit<Garment, 'id' | 'wears' | 'createdAt'>; photo?: string }
/** Reads a wardrobe file ({ replacePhotos?: true, wardrobe: [{ name, kind, colour, occasions, warmth, note?, photo? }] }). replacePhotos: new photos for items already there. Throws a readable message if it isn't one. */
export function parseImport(text: string): { items: ImportItem[]; replacePhotos: boolean } {
  let raw: any;
  try { raw = JSON.parse(text); } catch { throw new Error('That is not a wardrobe file.'); }
  const list = raw?.wardrobe;
  if (!Array.isArray(list) || !list.length) throw new Error('That is not a wardrobe file.');
  if (list.length > 150) throw new Error('That file has too many items (150 at most).');
  const items = list.map((x: any, i: number) => {
    const name = typeof x?.name === 'string' ? x.name.trim().slice(0, 80) : '';
    const occasions = OCCASIONS.map((o) => o.id).filter((o) => Array.isArray(x?.occasions) && x.occasions.includes(o));
    if (!name || !KINDS.some((k) => k.id === x.kind) || !COLOURS.some((c) => c.id === x.colour) || !occasions.length || ![1, 2, 3].includes(x.warmth)) {
      throw new Error(`Item ${i + 1}${name ? ` ("${name}")` : ''} in that file is incomplete.`);
    }
    if (x.photo !== undefined && !isPhoto(x.photo)) throw new Error(`The photo of "${name}" can't be used.`);
    return { garment: { name, kind: x.kind, colour: x.colour, occasions, warmth: x.warmth, ...(typeof x.note === 'string' && x.note.trim() ? { note: x.note.trim().slice(0, 300) } : {}) }, photo: x.photo };
  });
  return { items, replacePhotos: raw.replacePhotos === true };
}
