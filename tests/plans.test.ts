import { describe, expect, it } from 'vitest';
import { movedTo, occurrences, repeatText, weeklyCount, withDone } from '../src/lib/plans';
import { parseQuick } from '../src/lib/quickadd';
import type { Plan } from '../src/lib/types';

const T = '2027-01-04'; // a Monday

describe('quick add', () => {
  it('reads days, times, repeats and ranges', () => {
    expect(parseQuick('dentist tue 4pm', T)).toEqual({ title: 'Dentist', kind: 'event', date: '2027-01-05', time: '16:00', tag: 'Self-care' });
    expect(parseQuick('gym every mon wed 7am', T)).toMatchObject({ title: 'Gym', repeat: 'weekly', weekdays: [0, 2], time: '07:00', date: '2027-01-04', tag: 'Movement' });
    expect(parseQuick("Mum's birthday 28 dec", T)).toMatchObject({ title: "Mum's birthday", kind: 'birthday', repeat: 'yearly', date: '2027-12-28' });
    expect(parseQuick('Lisbon trip 3-10 may', T)).toMatchObject({ kind: 'trip', date: '2027-05-03', end: '2027-05-10' });
    expect(parseQuick('FDE Q1 from 4 jan to 31 mar', T)).toMatchObject({ kind: 'project', date: '2027-01-04', end: '2027-03-31', tag: 'Learning' });
    expect(parseQuick('send the invoice tomorrow', T)).toMatchObject({ title: 'Send the invoice', kind: 'task', date: '2027-01-05' });
    expect(parseQuick('launch the app deadline 15 jun', T)).toMatchObject({ title: 'Launch the app', kind: 'milestone', date: '2027-06-15' });
    expect(parseQuick('Sunday reset every sunday 17:00', T)).toMatchObject({ title: 'Sunday reset', repeat: 'weekly', weekdays: [6], date: '2027-01-10' });
    expect(parseQuick('karate every weekday 19:00', T)).toMatchObject({ weekdays: [0, 1, 2, 3, 4] });
    expect(parseQuick('Call mum 10:30', T, '2027-01-07')).toMatchObject({ date: '2027-01-07', time: '10:30' });
    expect(parseQuick('New year party 31/12', T)).toMatchObject({ date: '2027-12-31' });
    expect(parseQuick('at', T)).toBeNull();
  });
  it('lands a weekday in the week being looked at', () => {
    expect(parseQuick('yoga thu 7am', T, '2027-01-18')).toMatchObject({ date: '2027-01-21' });
  });
});

describe('plans', () => {
  const p = (x: Partial<Plan>): Plan => ({ id: 'p', title: 'X', kind: 'task', date: '2027-01-04', createdAt: 0, ...x });
  it('repeats weekly, yearly and spans days', () => {
    const gym = p({ repeat: 'weekly', weekdays: [0, 2] });
    expect(occurrences(gym, '2027-01-01', '2027-01-14').map((o) => o.date)).toEqual(['2027-01-04', '2027-01-06', '2027-01-11', '2027-01-13']);
    expect(repeatText(gym)).toBe('Every Mon, Wed');
    expect(weeklyCount(gym, 2027).of).toBe(104);
    const bday = p({ kind: 'birthday', repeat: 'yearly', date: '2026-12-28' });
    expect(occurrences(bday, '2027-01-01', '2028-12-31').map((o) => o.date)).toEqual(['2027-12-28', '2028-12-28']);
    const trip = p({ kind: 'trip', date: '2027-05-03', end: '2027-05-05' });
    expect(occurrences(trip, '2027-05-01', '2027-05-31').map((o) => o.span)).toEqual([{ n: 1, of: 3 }, { n: 2, of: 3 }, { n: 3, of: 3 }]);
    expect(movedTo(trip, '2027-06-01')).toMatchObject({ date: '2027-06-01', end: '2027-06-03' });
  });
  it('ticks one day of a weekly plan', () => {
    const gym = withDone(p({ repeat: 'weekly', weekdays: [0] }), '2027-01-11', true);
    expect(occurrences(gym, '2027-01-04', '2027-01-11').map((o) => o.done)).toEqual([false, true]);
  });
});
