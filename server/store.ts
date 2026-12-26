// Every collection is a Redis hash (pd:<collection>) of id -> JSON. Item-level writes, so the
// phone and the kitchen board never overwrite each other's changes.
import { getKv } from './kv.js';

export const COLLECTIONS = ['settings', 'meta', 'dietDays', 'sessions', 'weights', 'bills', 'billPayments', 'todos', 'expenses', 'goalAreas', 'goals', 'wins', 'habitDays', 'places', 'garments', 'garmentPhotos', 'loans', 'learn', 'reminders', 'plans'] as const;
export type Collection = (typeof COLLECTIONS)[number];
/** Too big to send with everything else: the Wardrobe page asks for the photos it needs (op 'photos'). */
const APART: readonly Collection[] = ['garmentPhotos'];
const VERSION = 'pd:version';

export const isCollection = (c: unknown): c is Collection => COLLECTIONS.includes(c as Collection);

export async function version(): Promise<number> {
  return Number((await getKv().get(VERSION)) ?? 0);
}

export async function readAll() {
  const kv = getKv();
  const cols = COLLECTIONS.filter((c) => !APART.includes(c));
  const hashes = await Promise.all(cols.map((c) => kv.hgetall(`pd:${c}`)));
  const data: Record<string, Record<string, unknown>> = {};
  cols.forEach((c, i) => {
    data[c] = {};
    for (const [id, json] of Object.entries(hashes[i])) {
      try { data[c][id] = JSON.parse(json); } catch { /* skip a broken row */ }
    }
  });
  return { version: await version(), data };
}

export async function readCollection<T = any>(col: Collection): Promise<Record<string, T>> {
  const out: Record<string, T> = {};
  for (const [id, json] of Object.entries(await getKv().hgetall(`pd:${col}`))) {
    try { out[id] = JSON.parse(json); } catch { /* skip a broken row */ }
  }
  return out;
}

/** Some items of a collection, by id. */
export async function readSome<T = any>(col: Collection, ids: string[]): Promise<Record<string, T>> {
  const out: Record<string, T> = {};
  if (!ids.length) return out;
  const found = await getKv().hmget(`pd:${col}`, ids);
  ids.forEach((id, i) => { try { if (found[i]) out[id] = JSON.parse(found[i]!); } catch { /* skip a broken row */ } });
  return out;
}

export interface Write { col: Collection; id: string; value?: unknown }

/** Apply writes (value undefined or null = delete). Returns the new version. */
export async function write(writes: Write[]): Promise<number> {
  const kv = getKv();
  for (const w of writes) {
    if (w.value === undefined || w.value === null) await kv.hdel(`pd:${w.col}`, [w.id]);
    else await kv.hset(`pd:${w.col}`, { [w.id]: JSON.stringify(w.value) });
  }
  return kv.incr(VERSION);
}

/** Many items of one collection in two calls (set some, delete others), for bulk syncs. Returns the new version. */
export async function replaceMany(col: Collection, set: Record<string, unknown>, del: string[]): Promise<number> {
  const kv = getKv();
  if (Object.keys(set).length) await kv.hset(`pd:${col}`, Object.fromEntries(Object.entries(set).map(([k, v]) => [k, JSON.stringify(v)])));
  if (del.length) await kv.hdel(`pd:${col}`, del);
  return kv.incr(VERSION);
}

export async function settings(): Promise<Record<string, any>> {
  const raw = await getKv().hgetall('pd:settings');
  try { return raw.main ? JSON.parse(raw.main) : {}; } catch { return {}; }
}

/** Small JSON cache in Redis, used for calendar feeds. */
export async function cached<T>(key: string, maxAgeMs: number, fetcher: () => Promise<T>): Promise<T> {
  const kv = getKv();
  const hit = await kv.get(`pd:cache:${key}`).then((v) => (v ? JSON.parse(v) : null)).catch(() => null);
  if (hit && Date.now() - hit.at < maxAgeMs) return hit.value;
  try {
    const value = await fetcher();
    await kv.set(`pd:cache:${key}`, JSON.stringify({ at: Date.now(), value }));
    return value;
  } catch (e) {
    if (hit) return hit.value;
    throw e;
  }
}
