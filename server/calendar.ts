// Calendar events between two UK dates, from your own calendar links (Settings) and HomeHub.
// Shared by GET /api/calendar (the app) and the Claude connector's list_events tool.
import { addDaysKey, familyBills, familyEvents, zonedMidnight, type FamilyBill } from './homehub.js';
import { feedEvents, type CalEvent } from './ics.js';
import { settings } from './store.js';

export interface CalendarFeedSetting { id: string; name: string; url: string; enabled?: boolean }

export interface CalendarResult {
  events: CalEvent[];
  familyBills: FamilyBill[] | null;
  errors: { source: string; error: string }[];
  /** Calendar id -> name, for showing where an event comes from. */
  names: Record<string, string>;
  /** How many of your own calendar links are switched on. */
  feeds: number;
}

/** Events overlapping fromKey..toKey (both YYYY-MM-DD, inclusive, Europe/London), sorted by start. */
export async function calendarEvents(fromKey: string, toKey: string): Promise<CalendarResult> {
  const from = zonedMidnight(fromKey);
  const to = zonedMidnight(addDaysKey(toKey, 1));
  const s = await settings().catch(() => ({} as Record<string, any>));
  const feeds: CalendarFeedSetting[] = Array.isArray(s.calendars) ? s.calendars : [];
  const names: Record<string, string> = { homehub: 'Family (HomeHub)' };
  for (const f of feeds) names[f.id] = f.name;

  const errors: CalendarResult['errors'] = [];
  const events: CalEvent[] = [];
  const active = feeds.filter((f) => f.enabled !== false && f.url);
  const jobs = active.map(async (f) => {
    try { events.push(...(await feedEvents(f.url, f.id, from, to))); }
    catch (e) { errors.push({ source: f.id, error: e instanceof Error ? e.message : 'Could not read calendar' }); }
  });
  let bills: FamilyBill[] | null = null;
  jobs.push((async () => {
    try {
      const fam = await familyEvents(from, to);
      if (fam) events.push(...fam);
      bills = await familyBills(fromKey, toKey);
    } catch (e) { errors.push({ source: 'homehub', error: e instanceof Error ? e.message : 'HomeHub unreachable' }); }
  })());
  await Promise.all(jobs);
  events.sort((a, b) => (a.start < b.start ? -1 : a.start > b.start ? 1 : 0));
  return { events, familyBills: bills, errors, names, feeds: active.length };
}
