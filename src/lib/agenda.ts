// One list of "things on a day": calendar events, personal bills, HomeHub family bills and reminders from the iPhone.
import { useMemo } from 'react';
import { dueDate, dueInMonth } from './bills';
import { eventDays, SOURCE_HOMEHUB, useCalendar } from './calendar';
import { addDays, fmtDay, fmtTime, keyOf, parseKey, todayKey } from './dates';
import { kindOf, planDays, tagColor } from './plans';
import { useStore } from './store';
import type { CalEvent } from './types';

export interface AgendaItem {
  key: string; day: string; title: string; time: string | null; sort: string;
  color: string; location: string | null; source: string; kind: 'event' | 'bill' | 'familyBill' | 'reminder' | 'plan';
  /** A short label on the right, e.g. a reminder's list. */
  tag?: string;
  /** Set on events that cover more than one day: this is day n of `of`, from `first` to `last`. */
  span?: { n: number; of: number; first: string; last: string };
}

export const SOURCE_REMINDERS = { id: 'reminders', name: 'Reminders', color: '#c084fc' };

export function useSources() {
  const { settings } = useStore();
  return useMemo(() => {
    const map: Record<string, { name: string; color: string }> = { [SOURCE_HOMEHUB.id]: SOURCE_HOMEHUB, bills: { name: 'My bills', color: '#fb923c' }, reminders: SOURCE_REMINDERS, plans: { name: 'Planner', color: '#f9a8d4' } };
    for (const f of settings.calendars ?? []) map[f.id] = { name: f.name, color: f.color };
    return map;
  }, [settings.calendars]);
}

function eventItems(e: CalEvent, color: string): AgendaItem[] {
  const days = eventDays(e);
  return days.map((day, i) => {
    const time = e.allDay ? null : i === 0 ? fmtTime(e.start) : null;
    return {
      key: `${e.id}|${day}`, day, title: e.title, time, sort: time ?? '00:00',
      color, location: e.location, source: e.source, kind: 'event',
      span: days.length > 1 ? { n: i + 1, of: days.length, first: days[0], last: days[days.length - 1] } : undefined,
    };
  });
}

export function useAgenda(from: string, to: string, refreshMs?: number, bump = 0) {
  const { data: cal, loading } = useCalendar(from, to, refreshMs, bump);
  const { data } = useStore();
  const sources = useSources();
  const items = useMemo(() => {
    const out: AgendaItem[] = [];
    for (const e of cal?.events ?? []) out.push(...eventItems(e, sources[e.source]?.color ?? '#64748b'));
    // Personal bills
    const bills = Object.values(data.bills);
    for (let d = parseKey(from); keyOf(d) <= to; d = new Date(d.getFullYear(), d.getMonth() + 1, 1)) {
      const y = d.getFullYear(), m = d.getMonth() + 1;
      for (const b of bills) {
        if (!dueInMonth(b, y, m) || b.dueDay === null) continue; // "any time this month" bills stay off the calendar
        const day = dueDate(b, y, m);
        if (day < from || day > to) continue;
        const paid = !!data.billPayments[`${b.id}:${day.slice(0, 7)}`];
        out.push({ key: `bill:${b.id}:${day}`, day, title: `${b.icon} ${b.name}${paid ? ' ✓' : ''}`, time: null, sort: '00:01', color: '#fb923c', location: null, source: 'bills', kind: 'bill' });
      }
    }
    // Plans from the Planner.
    for (const o of planDays(Object.values(data.plans), from, to)) {
      const p = o.plan;
      out.push({
        key: `plan:${p.id}:${o.date}`, day: o.date, title: `${p.kind === 'task' || p.kind === 'event' ? '' : `${kindOf(p.kind).icon} `}${p.title}${o.done ? ' ✓' : ''}`,
        time: o.span && o.span.n > 1 ? null : p.time ?? null, sort: p.time ?? '00:04', color: tagColor(p.tag, p.kind), location: null, source: 'plans', kind: 'plan',
        tag: o.span ? `Day ${o.span.n}/${o.span.of}` : p.tag,
      });
    }
    // Reminders with a date; overdue ones also show on today, so they aren't lost in the past.
    const t = todayKey();
    for (const r of Object.values(data.reminders)) {
      if (!r.due) continue;
      const late = r.due < t;
      const day = late && from <= t && t <= to ? t : r.due;
      if (day < from || day > to || (late && day !== t && day !== r.due)) continue;
      out.push({
        key: `rem:${r.id}`, day, title: `${r.flagged ? '🚩' : '🔔'} ${r.title}`, time: late ? null : r.time, sort: r.time ?? '00:03',
        color: late ? '#f87171' : SOURCE_REMINDERS.color, location: null, source: 'reminders', kind: 'reminder',
        tag: late ? `Overdue · ${fmtDay(r.due)}` : r.list,
      });
    }
    for (const b of cal?.familyBills ?? []) {
      out.push({ key: `fbill:${b.id}:${b.date}`, day: b.date, title: `${b.icon} ${b.name} (family)`, time: null, sort: '00:02', color: SOURCE_HOMEHUB.color, location: null, source: 'homehub', kind: 'familyBill' });
    }
    return out.sort((a, b) => a.day.localeCompare(b.day) || (a.time === null ? -1 : 0) - (b.time === null ? -1 : 0) || a.sort.localeCompare(b.sort));
  }, [cal, data.bills, data.billPayments, data.reminders, data.plans, sources, from, to]);

  const byDay = useMemo(() => {
    const m = new Map<string, AgendaItem[]>();
    for (const it of items) { if (!m.has(it.day)) m.set(it.day, []); m.get(it.day)!.push(it); }
    return m;
  }, [items]);

  return { items, byDay, errors: cal?.errors ?? [], loading, loaded: !!cal };
}

export const rangeDays = (from: string, n: number) => Array.from({ length: n }, (_, i) => addDays(from, i));
