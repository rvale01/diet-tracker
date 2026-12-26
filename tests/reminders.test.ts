import { beforeAll, describe, expect, it } from 'vitest';
import { POST } from '../api/reminders';
import { connectorKey, walletKey } from '../server/auth';
import { addDaysKey, localDateKey } from '../server/homehub';
import { parseDue, readReminders } from '../server/reminders';
import { readCollection } from '../server/store';

// Runs against the in-memory store and the local "dev" password. Reminder titles here are made up.
let key = '';
beforeAll(async () => { key = (await walletKey())!; });

const post = async (body: string, path = `/api/reminders/${key}`) => {
  const res = await POST(new Request(`http://localhost${path}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body }));
  return { status: res.status, text: await res.text() };
};

describe('Reminders from the iPhone', () => {
  it('needs the phone key, not the connector one', async () => {
    expect((await post('{"text":""}', '/api/reminders/nope')).status).toBe(401);
    expect((await post('{"text":""}', `/api/reminders/${await connectorKey()}`)).status).toBe(401);
  });

  it('reads due dates the ways Shortcuts writes them, in UK time', () => {
    expect(parseDue('2026-12-14')).toEqual({ due: '2026-12-14', time: null });
    expect(parseDue('2026-12-14T09:30:00Z')).toEqual({ due: '2026-12-14', time: '09:30' });
    expect(parseDue('2027-06-14T09:30:00Z')).toEqual({ due: '2027-06-14', time: '10:30' }); // summer time
    expect(parseDue('2026-12-14T00:00:00+00:00')).toEqual({ due: '2026-12-14', time: null });
    expect(parseDue('14 Dec 2026 at 18:45')).toEqual({ due: '2026-12-14', time: '18:45' });
    expect(parseDue('14/12/2026, 7:05 pm')).toEqual({ due: '2026-12-14', time: '19:05' });
    expect(parseDue('')).toEqual({ due: null, time: null });
  });

  it('reads one reminder per line, and keeps ids between syncs', () => {
    const a = readReminders({ text: 'Water the plants || 2026-12-14T09:30:00Z || Home\nBuy stamps ||  || Errands\n\n' })!;
    expect(a.map((r) => [r.title, r.due, r.time, r.list])).toEqual([['Water the plants', '2026-12-14', '09:30', 'Home'], ['Buy stamps', null, null, 'Errands']]);
    const b = readReminders({ text: 'Buy stamps ||  || Errands' })!;
    expect(b[0].id).toBe(a[1].id);
    expect(readReminders({})).toBeNull();
    expect(readReminders({ reminders: [{ title: 'Call the vet', due: '2026-12-15', list: 'Pets', flagged: true }] })![0]).toMatchObject({ title: 'Call the vet', flagged: true });
  });

  it('replaces the stored reminders on each sync', async () => {
    const t = localDateKey(new Date()), y = addDaysKey(t, -2);
    const first = await post(JSON.stringify({ text: `Water the plants || ${t} || Home\nPay the window cleaner || ${y} || Home\nBuy stamps ||  || Errands` }));
    expect(first.text).toBe('Synced 3 reminders: 1 today, 1 overdue, 1 with no date.');
    expect(Object.keys(await readCollection('reminders'))).toHaveLength(3);
    // One done in Reminders: the next sync drops it.
    expect((await post(JSON.stringify({ text: `Water the plants || ${t} || Home\nBuy stamps ||  || Errands` }))).text).toBe('Synced 2 reminders: 1 today, 1 with no date.');
    const left = Object.values(await readCollection<any>('reminders')).map((r) => r.title).sort();
    expect(left).toEqual(['Buy stamps', 'Water the plants']);
    expect((await readCollection<any>('meta')).reminders.count).toBe(2);
    expect((await post(JSON.stringify({ text: '' }))).text).toBe('Synced 0 reminders.');
    expect(Object.keys(await readCollection('reminders'))).toHaveLength(0);
    expect((await post('{"nothing":1}')).status).toBe(400);
  });
});
