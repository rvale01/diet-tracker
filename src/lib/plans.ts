// The Planner (/plan): one list of plans shown as a week (Week view), the whole of 2027 (Year view), and on the
// Calendar and Today. A plan happens once (maybe over several days), every week on some weekdays, or every year.
// Shared with the Claude connector, so it is plain date arithmetic on YYYY-MM-DD keys.
import type { Plan, PlanKind } from './types.js';

export const KINDS: { id: PlanKind; label: string; icon: string }[] = [
  { id: 'task', label: 'Task', icon: '☑️' },
  { id: 'event', label: 'Event', icon: '📅' },
  { id: 'project', label: 'Project', icon: '🧱' },
  { id: 'milestone', label: 'Milestone', icon: '🚩' },
  { id: 'trip', label: 'Trip', icon: '✈️' },
  { id: 'birthday', label: 'Birthday', icon: '🎂' },
];
export const kindOf = (k: PlanKind) => KINDS.find((x) => x.id === k) ?? KINDS[0];

/** Tags colour the cards. Guessed from the words when a plan is added (see quickadd.ts), editable after. */
export const TAGS: { id: string; color: string }[] = [
  { id: 'Movement', color: '#34d399' },
  { id: 'Self-care', color: '#f9a8d4' },
  { id: 'People', color: '#fbbf24' },
  { id: 'Home', color: '#60a5fa' },
  { id: 'Work', color: '#a78bfa' },
  { id: 'Learning', color: '#2dd4bf' },
  { id: 'Fun', color: '#fb923c' },
  { id: 'Admin', color: '#94a3b8' },
];
const KIND_COLORS: Partial<Record<PlanKind, string>> = { trip: '#fb923c', project: '#a5b4fc', birthday: '#fbbf24', milestone: '#f87171' };
/** A plan's colour: its tag's, or one for its kind when it has no tag. */
export const tagColor = (tag?: string, kind?: PlanKind) => TAGS.find((t) => t.id === tag)?.color ?? (kind && KIND_COLORS[kind]) ?? '#cbd5e1';

export const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

// ── Dates (no time zones: keys are local dates) ──
const parse = (k: string) => { const [y, m, d] = k.split('-').map(Number); return new Date(Date.UTC(y, m - 1, d)); };
const key = (d: Date) => d.toISOString().slice(0, 10);
export const plusDays = (k: string, n: number) => { const d = parse(k); d.setUTCDate(d.getUTCDate() + n); return key(d); };
/** 0 = Monday … 6 = Sunday. */
export const weekdayOf = (k: string) => (parse(k).getUTCDay() + 6) % 7;
export const mondayOf = (k: string) => plusDays(k, -weekdayOf(k));
export const daysBetween = (a: string, b: string) => Math.round((parse(b).getTime() - parse(a).getTime()) / 86_400_000);

/** One day a plan happens on. For a plan over several days, every day of it, with its place in the run. */
export interface Occurrence { plan: Plan; date: string; done: boolean; span?: { n: number; of: number } }

/** The days a plan happens on between from and to (inclusive). */
export function occurrences(p: Plan, from: string, to: string): Occurrence[] {
  const out: Occurrence[] = [];
  const done = (d: string) => (p.done ?? []).includes(d);
  if (p.repeat === 'weekly') {
    const days = p.weekdays?.length ? p.weekdays : [weekdayOf(p.date)];
    const last = p.until && p.until < to ? p.until : to;
    for (let d = p.date > from ? p.date : from, i = 0; d <= last && i < 800; d = plusDays(d, 1), i++) {
      if (days.includes(weekdayOf(d))) out.push({ plan: p, date: d, done: done(d) });
    }
    return out;
  }
  if (p.repeat === 'yearly') {
    const md = p.date.slice(5);
    for (let y = Number(from.slice(0, 4)); y <= Number(to.slice(0, 4)); y++) {
      const d = md === '02-29' && !(y % 4 === 0 && (y % 100 !== 0 || y % 400 === 0)) ? `${y}-02-28` : `${y}-${md}`;
      if (d >= from && d <= to && d >= p.date.slice(0, 4) + '-01-01') out.push({ plan: p, date: d, done: done(d) });
    }
    return out;
  }
  const end = p.end && p.end > p.date ? p.end : p.date;
  const of = daysBetween(p.date, end) + 1;
  for (let d = p.date > from ? p.date : from; d <= end && d <= to; d = plusDays(d, 1)) {
    out.push({ plan: p, date: d, done: done(p.date), span: of > 1 ? { n: daysBetween(p.date, d) + 1, of } : undefined });
  }
  return out;
}

/** Every occurrence of every plan in the range, by date then time. */
export function planDays(plans: Plan[], from: string, to: string): Occurrence[] {
  return plans.flatMap((p) => occurrences(p, from, to)).sort((a, b) =>
    a.date.localeCompare(b.date) || (a.plan.time ?? '').localeCompare(b.plan.time ?? '') || a.plan.createdAt - b.plan.createdAt);
}

/** Marks one occurrence done or not (for one-off plans, the plan itself). */
export function withDone(p: Plan, date: string, on: boolean): Plan {
  const d = p.repeat ? date : p.date;
  const set = new Set(p.done ?? []);
  if (on) set.add(d); else set.delete(d);
  return { ...p, done: [...set].sort() };
}

/** Moves a one-off plan to another first day, keeping its length. */
export function movedTo(p: Plan, date: string): Plan {
  if (p.repeat) return p;
  const len = p.end ? daysBetween(p.date, p.end) : 0;
  return { ...p, date, end: len ? plusDays(date, len) : p.end ?? null, done: (p.done ?? []).length ? [date] : [] };
}

/** For a weekly plan: how many of its days in the year are done, out of how many. */
export function weeklyCount(p: Plan, year: number) {
  const all = occurrences(p, `${year}-01-01`, `${year}-12-31`);
  return { done: all.filter((o) => o.done).length, of: all.length };
}

/** "Every Mon, Wed" / "Every day" / "Every weekday". */
export function repeatText(p: Plan): string {
  if (p.repeat === 'yearly') return 'Every year';
  if (p.repeat !== 'weekly') return '';
  const d = [...(p.weekdays ?? [weekdayOf(p.date)])].sort();
  if (d.length === 7) return 'Every day';
  if (d.join() === '0,1,2,3,4') return 'Every weekday';
  if (d.join() === '5,6') return 'Every weekend';
  return `Every ${d.map((i) => WEEKDAYS[i]).join(', ')}`;
}

export const planOrder = (a: Plan, b: Plan) => a.date.localeCompare(b.date) || (a.time ?? '').localeCompare(b.time ?? '');
