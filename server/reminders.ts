// Open reminders from the iPhone (api/reminders.ts). iCloud keeps Reminders out of CalDAV, so the phone sends them:
// a Shortcuts automation finds the open reminders and posts them, one per line ("Title || Due date || List"), or as
// JSON { reminders: [{ title, due, list, notes?, flagged? }] }. Each sync replaces the whole set.
import type { Reminder } from '../src/lib/types.js';
import { localDateKey, localTime } from './homehub.js';
import { readCollection, replaceMany, write } from './store.js';

const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
const pad = (n: number) => String(n).padStart(2, '0');

/** A due date as Shortcuts may write it -> UK date and time (time null for a date alone or midnight). */
export function parseDue(raw: unknown): { due: string | null; time: string | null } {
  const s = typeof raw === 'string' ? raw.trim() : '';
  if (!s) return { due: null, time: null };
  // ISO 8601: 2026-12-14, 2026-12-14T09:00:00Z, 2026-12-14T09:00:00+00:00
  let m = s.match(/^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2})(?::\d{2}(?:\.\d+)?)?(Z|[+-]\d{2}:?\d{2})?)?$/);
  if (m) {
    if (!m[4]) return { due: `${m[1]}-${m[2]}-${m[3]}`, time: null };
    const d = m[6] ? new Date(s.replace(' ', 'T')) : null;
    const due = d ? localDateKey(d) : `${m[1]}-${m[2]}-${m[3]}`;
    const time = d ? localTime(d) : `${m[4]}:${m[5]}`;
    return { due, time: time === '00:00' ? null : time };
  }
  // 14 Dec 2026 at 09:00 · 14 December 2026, 09:00 · 14/12/2026 09:00
  m = s.match(/^(\d{1,2})[ /.-]([A-Za-z]{3,}|\d{1,2})[ /.-](\d{4})(?:[, ]+(?:at\s+)?(\d{1,2})[:.](\d{2})\s*(am|pm)?)?$/i);
  if (m) {
    const month = /\d/.test(m[2]) ? Number(m[2]) : MONTHS.indexOf(m[2].slice(0, 3).toLowerCase()) + 1;
    if (month < 1 || month > 12) return { due: null, time: null };
    let h = m[4] ? Number(m[4]) : null;
    if (h !== null && m[6]) h = (h % 12) + (m[6].toLowerCase() === 'pm' ? 12 : 0);
    const time = h === null ? null : `${pad(h)}:${m[5]}`;
    return { due: `${m[3]}-${pad(month)}-${pad(Number(m[1]))}`, time: time === '00:00' ? null : time };
  }
  return { due: null, time: null };
}

/** A short stable id for a reminder, so an unchanged one keeps its id between syncs. */
function idOf(r: { title: string; list: string; due: string | null; time: string | null }, seen: Set<string>): string {
  let h = 0x811c9dc5;
  for (const c of `${r.list}\u0000${r.title}\u0000${r.due ?? ''}\u0000${r.time ?? ''}`) h = Math.imul(h ^ c.charCodeAt(0), 0x01000193) >>> 0;
  let id = `r${h.toString(36)}`;
  for (let i = 2; seen.has(id); i++) id = `r${h.toString(36)}-${i}`;
  seen.add(id);
  return id;
}

const clean = (v: unknown, max: number) => (typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, max) : '');

export interface SyncBody { text?: unknown; reminders?: unknown }

/** Turns what the shortcut sent into reminders; null if it sent neither `text` nor `reminders`. */
export function readReminders(body: SyncBody): Reminder[] | null {
  const rows: { title: unknown; due: unknown; list: unknown; notes?: unknown; flagged?: unknown }[] = [];
  if (Array.isArray(body.reminders)) {
    for (const r of body.reminders) if (r && typeof r === 'object') rows.push(r as any);
  } else if (typeof body.text === 'string') {
    for (const line of body.text.split(/\r?\n/)) {
      if (!line.trim()) continue;
      const [title, due, list] = line.split(/\s*\|\|\s*|\t/);
      rows.push({ title, due, list });
    }
  } else return null;
  const seen = new Set<string>();
  const out: Reminder[] = [];
  for (const r of rows.slice(0, 500)) {
    const title = clean(r.title, 200);
    if (!title) continue;
    const list = clean(r.list, 60) || 'Reminders';
    const { due, time } = parseDue(typeof r.due === 'string' ? r.due : '');
    const rem: Reminder = { id: '', title, list, due, time };
    const notes = clean(r.notes, 300);
    if (notes) rem.notes = notes;
    if (r.flagged === true || r.flagged === 'true' || r.flagged === 'Yes') rem.flagged = true;
    rem.id = idOf(rem, seen);
    out.push(rem);
  }
  return out;
}

/** Replaces the stored reminders with these. */
export async function syncReminders(list: Reminder[], now = Date.now()): Promise<string> {
  const before = await readCollection<Reminder>('reminders');
  const keep = new Set(list.map((r) => r.id));
  // Only what changed: most syncs move one or two reminders.
  const set = Object.fromEntries(list.filter((r) => JSON.stringify(before[r.id]) !== JSON.stringify(r)).map((r) => [r.id, r]));
  const gone = Object.keys(before).filter((id) => !keep.has(id));
  if (Object.keys(set).length || gone.length) await replaceMany('reminders', set, gone);
  await write([{ col: 'meta', id: 'reminders', value: { at: now, count: list.length } }]);
  const t = localDateKey(new Date(now));
  const dated = list.filter((r) => r.due).length, overdue = list.filter((r) => r.due && r.due < t).length, today = list.filter((r) => r.due === t).length;
  return `Synced ${list.length} reminder${list.length === 1 ? '' : 's'}${list.length ? `: ${today} today${overdue ? `, ${overdue} overdue` : ''}, ${list.length - dated} with no date` : ''}.`;
}
