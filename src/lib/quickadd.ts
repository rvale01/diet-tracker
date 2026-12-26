// Quick add for the Planner: write it the way you'd say it, and it becomes a plan.
//   "dentist tue 4pm" · "gym every mon wed 7am" · "Mum's birthday 28 dec" · "Lisbon trip 3-10 may"
//   "send the invoice tomorrow" · "FDE Q1 from 1 jan to 31 mar" · "launch the app deadline 15 jun"
// English words only; anything it can't place becomes a task for the day you're looking at.
import { plusDays, weekdayOf } from './plans.js';
import type { Plan, PlanKind } from './types.js';

const DAYS: Record<string, number> = {
  mon: 0, monday: 0, tue: 1, tues: 1, tuesday: 1, wed: 2, weds: 2, wednesday: 2, thu: 3, thur: 3, thurs: 3, thursday: 3,
  fri: 4, friday: 4, sat: 5, saturday: 5, sun: 6, sunday: 6,
};
const MONTHS: Record<string, number> = {
  jan: 1, january: 1, feb: 2, february: 2, mar: 3, march: 3, apr: 4, april: 4, may: 5, jun: 6, june: 6, jul: 7, july: 7,
  aug: 8, august: 8, sep: 9, sept: 9, september: 9, oct: 10, october: 10, nov: 11, november: 11, dec: 12, december: 12,
};
const DAY_RE = Object.keys(DAYS).sort((a, b) => b.length - a.length).join('|');
const MON_RE = Object.keys(MONTHS).sort((a, b) => b.length - a.length).join('|');

// Words in a plan -> its tag. First match wins.
const TAG_WORDS: [RegExp, string][] = [
  [/\b(gym|yoga|pilates|run|running|karate|muay thai|boxing|swim|walk|hike|training|workout|physio exercises|stretch)/i, 'Movement'],
  [/\b(dentist|doctor|gp|physio|skincare|massage|facial|nails|hair|haircut|therapy|spa|morning pages|meditat)/i, 'Self-care'],
  [/\b(mum|mom|dad|call|lunch with|dinner with|drinks|party|birthday|wedding|date|catch up|friends?)\b/i, 'People'],
  [/\b(laundry|clean|plants|landlord|rent|bills?|groceries|shopping|tidy|reset|repair|boiler|gas|electric)/i, 'Home'],
  [/\b(meeting|invoice|client|standup|review|interview|deploy|release|work)\b/i, 'Work'],
  [/\b(study|course|fde|read|book|lesson|class|learn|exam|python|mock)\b/i, 'Learning'],
  [/\b(film|movie|cinema|concert|opera|theatre|theater|museum|gallery|game|trip|holiday|festival|fun)\b/i, 'Fun'],
  [/\b(tax|passport|visa|insurance|bank|form|renew|admin|appointment)\b/i, 'Admin'],
];
export const guessTag = (text: string) => TAG_WORDS.find(([re]) => re.test(text))?.[1];

const pad = (n: number) => String(n).padStart(2, '0');

/** The next date on or after `from` that falls on a weekday (0 = Monday). */
const nextWeekday = (from: string, wd: number) => plusDays(from, (wd - weekdayOf(from) + 7) % 7);

/** A day and month -> a date on or after today (this year, or next year if it has passed). */
function dayMonth(d: number, m: number, today: string, year?: number): string | null {
  if (m < 1 || m > 12 || d < 1 || d > 31) return null;
  let y = year ?? Number(today.slice(0, 4));
  let k = `${y}-${pad(m)}-${pad(d)}`;
  if (!year && k < today) { y += 1; k = `${y}-${pad(m)}-${pad(d)}`; }
  return k;
}

/** "4pm", "4:30 pm", "16:00", "at 9", "7am" -> "16:00". */
function timeOf(h: string, min: string | undefined, ampm: string | undefined): string | null {
  let hh = Number(h);
  const mm = min ? Number(min) : 0;
  if (ampm) { if (hh < 1 || hh > 12) return null; hh = (hh % 12) + (ampm.toLowerCase() === 'pm' ? 12 : 0); }
  if (hh > 23 || mm > 59) return null;
  return `${pad(hh)}:${pad(mm)}`;
}

export type Draft = Pick<Plan, 'title' | 'kind' | 'date'> & Partial<Pick<Plan, 'end' | 'time' | 'repeat' | 'weekdays' | 'tag'>>;

/**
 * Turns "gym every mon 7am" into a plan draft. `today` is the real date; `base` is the day the plan lands on when
 * the text names none (the day being looked at). Returns null when nothing is left for a title.
 */
export function parseQuick(input: string, today: string, base = today): Draft | null {
  let s = ` ${input.replace(/\s+/g, ' ').trim()} `;
  const take = (re: RegExp) => { const m = s.match(re); if (m) s = s.replace(m[0], ' '); return m; };
  const out: Partial<Draft> = {};

  // Time: "at 4pm", "4:30pm", "16:00", "7am", "at 9".
  const t = take(/\s(?:at\s)?(\d{1,2})(?::|\.)(\d{2})\s?(am|pm)?(?=\s)/i) ?? take(/\s(?:at\s)?(\d{1,2})\s?(am|pm)(?=\s)/i);
  if (t) {
    const [h, min, ap] = t.length === 4 ? [t[1], t[2], t[3]] : [t[1], undefined, t[2]];
    const tm = timeOf(h, min, ap);
    if (tm) out.time = tm;
  } else {
    const at = take(/\sat\s(\d{1,2})(?=\s)/i);
    if (at) out.time = timeOf(at[1], undefined, Number(at[1]) < 8 ? 'pm' : undefined) ?? undefined;
  }

  // Repeats: "every mon wed and fri", "every day", "every weekday", "weekends", "every year".
  const ev = take(new RegExp(`\\s(?:every|each)\\s((?:(?:${DAY_RE}|day|weekday|weekend)s?(?:,?\\s?(?:and|&)?\\s?)?)+)(?=\\s)`, 'i'));
  if (ev) {
    const words = ev[1].toLowerCase().split(/[\s,&]+/).filter((w) => w && w !== 'and').map((w) => w.replace(/s$/, ''));
    const set = new Set<number>();
    for (const w of words) {
      if (w === 'day') [0, 1, 2, 3, 4, 5, 6].forEach((d) => set.add(d));
      else if (w === 'weekday') [0, 1, 2, 3, 4].forEach((d) => set.add(d));
      else if (w === 'weekend') [5, 6].forEach((d) => set.add(d));
      else if (DAYS[w] !== undefined || DAYS[w + 's'] !== undefined) set.add(DAYS[w] ?? DAYS[w + 's']);
    }
    if (set.size) { out.repeat = 'weekly'; out.weekdays = [...set].sort(); }
  } else if (take(/\s(?:every|each)\syear(?=\s)/i) || take(/\syearly(?=\s)/i)) out.repeat = 'yearly';

  // Ranges: "3-10 may", "3 may - 10 jun", "from 1 jan to 31 mar", "1/1 to 31/3".
  const mon = `(${MON_RE})`;
  let r = take(new RegExp(`\\s(?:from\\s)?(\\d{1,2})\\s?(?:-|–|to|until)\\s?(\\d{1,2})\\s${mon}(?:\\s(\\d{4}))?(?=\\s)`, 'i'));
  if (r) {
    const m = MONTHS[r[3].toLowerCase()], y = r[4] ? Number(r[4]) : undefined;
    const a = dayMonth(Number(r[1]), m, today, y), b = a ? dayMonth(Number(r[2]), m, a, Number(a.slice(0, 4))) : null;
    if (a && b) { out.date = a; out.end = b; }
  } else if ((r = take(new RegExp(`\\s(?:from\\s)?(\\d{1,2})\\s${mon}\\s?(?:-|–|to|until)\\s?(\\d{1,2})\\s${mon}(?:\\s(\\d{4}))?(?=\\s)`, 'i')))) {
    const y = r[5] ? Number(r[5]) : undefined;
    const a = dayMonth(Number(r[1]), MONTHS[r[2].toLowerCase()], today, y);
    let b = a ? dayMonth(Number(r[3]), MONTHS[r[4].toLowerCase()], a, Number(a.slice(0, 4))) : null;
    if (a && b && b < a) b = dayMonth(Number(r[3]), MONTHS[r[4].toLowerCase()], a, Number(a.slice(0, 4)) + 1);
    if (a && b) { out.date = a; out.end = b; }
  }

  // One date: "28 dec", "dec 28", "28/12", "today", "tomorrow", "tue", "next tue".
  if (!out.date) {
    let m = take(new RegExp(`\\s(?:on\\s)?(\\d{1,2})(?:st|nd|rd|th)?\\s${mon}(?:\\s(\\d{4}))?(?=\\s)`, 'i'));
    if (m) out.date = dayMonth(Number(m[1]), MONTHS[m[2].toLowerCase()], today, m[3] ? Number(m[3]) : undefined) ?? undefined;
    else if ((m = take(new RegExp(`\\s(?:on\\s)?${mon}\\s(\\d{1,2})(?:st|nd|rd|th)?(?:\\s(\\d{4}))?(?=\\s)`, 'i')))) {
      out.date = dayMonth(Number(m[2]), MONTHS[m[1].toLowerCase()], today, m[3] ? Number(m[3]) : undefined) ?? undefined;
    } else if ((m = take(/\s(?:on\s)?(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?(?=\s)/))) {
      const y = m[3] ? Number(m[3].length === 2 ? `20${m[3]}` : m[3]) : undefined;
      out.date = dayMonth(Number(m[1]), Number(m[2]), today, y) ?? undefined;
    } else if (take(/\stoday(?=\s)/i)) out.date = today;
    else if (take(/\stomorrow(?=\s)/i)) out.date = plusDays(today, 1);
    else if (out.repeat !== 'weekly' && (m = take(new RegExp(`\\s(?:on\\s)?(next\\s)?(${DAY_RE})(?=\\s)`, 'i')))) {
      // A weekday: in the week being looked at (base), or the next one after today if base is today.
      const wd = DAYS[m[2].toLowerCase()];
      const from = base > today ? plusDays(base, -weekdayOf(base)) : today;
      out.date = nextWeekday(m[1] ? plusDays(from, 7) : from, wd);
      if (out.date < today) out.date = nextWeekday(today, wd);
    }
  }

  // A weekly plan starts on its first weekday from base (or today).
  if (out.repeat === 'weekly' && !out.date) {
    const from = base > today ? base : today;
    const first = Math.min(...out.weekdays!.map((wd) => daysToNext(from, wd)));
    out.date = plusDays(from, first);
  }

  // What kind of plan it is.
  let kind: PlanKind = out.time ? 'event' : 'task';
  if (/\bbirthday\b|\bbday\b/i.test(s)) { kind = 'birthday'; if (!out.repeat) out.repeat = 'yearly'; }
  else if (out.end && /\b(trip|holiday|vacation|travel|flight|weekend away)\b/i.test(s)) kind = 'trip';
  else if (out.end) kind = /\b(event|festival|conference|course)\b/i.test(s) ? 'event' : 'project';
  else if (/\b(deadline|launch|milestone|due|exam)\b/i.test(s)) { kind = 'milestone'; s = s.replace(/\s(?:deadline|milestone)(?=\s)/i, ' '); }

  const title = s.replace(/\s(?:on|at|from|every)\s*$/i, ' ').replace(/\s+/g, ' ').trim().replace(/^[,.-]\s*|\s*[,.-]$/g, '');
  if (!title) return null;
  return {
    title: title[0].toUpperCase() + title.slice(1),
    kind, date: out.date ?? base,
    ...(out.end ? { end: out.end } : {}), ...(out.time ? { time: out.time } : {}),
    ...(out.repeat ? { repeat: out.repeat } : {}), ...(out.weekdays ? { weekdays: out.weekdays } : {}),
    ...(guessTag(input) ? { tag: guessTag(input) } : {}),
  };
}

const daysToNext = (from: string, wd: number) => (wd - weekdayOf(from) + 7) % 7;
