import { beforeAll, describe, expect, it } from 'vitest';
import { POST } from '../api/mcp';
import { connectorKey } from '../server/auth';
import { localDateKey } from '../server/homehub';
import { readCollection, version } from '../server/store';

// Runs against the in-memory store and the local "dev" password.
let key = '';
beforeAll(async () => { key = (await connectorKey())!; });

let n = 0;
async function rpc(method: string, params?: unknown, path = `/api/mcp/${key}`) {
  const res = await POST(new Request(`http://localhost${path}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', accept: 'application/json, text/event-stream' },
    body: JSON.stringify({ jsonrpc: '2.0', id: ++n, method, params }),
  }));
  return { status: res.status, body: res.status === 200 ? await res.json() : null };
}
const call = async (name: string, args: Record<string, unknown>) => (await rpc('tools/call', { name, arguments: args })).body.result;

describe('Claude connector', () => {
  it('rejects a wrong key', async () => {
    expect((await rpc('tools/list', undefined, '/api/mcp/nope')).status).toBe(401);
    expect((await rpc('tools/list', undefined, '/api/mcp')).status).toBe(401);
  });

  it('accepts the key as a path, a query or a bearer token', async () => {
    expect((await rpc('ping', undefined, `/api/mcp?key=${key}`)).status).toBe(200);
    const res = await POST(new Request('http://localhost/api/mcp', {
      method: 'POST', headers: { authorization: `Bearer ${key}` }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'ping' }),
    }));
    expect(res.status).toBe(200);
  });

  it('initializes and answers notifications with 202', async () => {
    const { body } = await rpc('initialize', { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'test', version: '1' } });
    expect(body.result.protocolVersion).toBe('2025-06-18');
    expect(body.result.capabilities.tools).toBeDefined();
    const res = await POST(new Request(`http://localhost/api/mcp/${key}`, {
      method: 'POST', body: JSON.stringify({ jsonrpc: '2.0', method: 'notifications/initialized' }),
    }));
    expect(res.status).toBe(202);
  });

  it('lists the tools with the spending categories and to-do tags', async () => {
    const tools = (await rpc('tools/list')).body.result.tools;
    const byName = (n: string) => tools.find((t: { name: string }) => t.name === n);
    expect(tools.map((t: { name: string }) => t.name)).toEqual(['add_todo', 'list_todos', 'complete_todo', 'update_todo', 'add_expense', 'log_weight', 'list_goals', 'log_win', 'update_goal', 'reorder_goals', 'tick_habit', 'add_goal', 'import_goals', 'list_places', 'add_place', 'add_places', 'update_place']);
    expect(byName('add_expense').inputSchema.properties.category.enum).toContain('🛒 Groceries');
    expect(byName('add_todo').inputSchema.properties.tag.enum).toEqual(['💼 Work', '🙋 Personal', '🏠 Home']);
  });

  it('adds, lists and ticks off a to-do', async () => {
    const before = await version();
    const added = await call('add_todo', { text: 'Kookash → Match2Pay', due: 'today' });
    expect(added.isError).toBeUndefined();
    expect(await version()).toBe(before + 1); // the app notices on its next check

    const todos = Object.values(await readCollection<any>('todos'));
    const todo = todos.find((t) => t.text === 'Kookash → Match2Pay');
    expect(todo).toMatchObject({ done: false, due: localDateKey(new Date()) });

    const list = (await call('list_todos', {})).content[0].text;
    expect(list).toContain('Kookash → Match2Pay · due today');
    expect(list).toContain(`id ${todo.id}`);

    expect((await call('complete_todo', { id: todo.id })).content[0].text).toContain('Ticked off');
    expect((await readCollection<any>('todos'))[todo.id].done).toBe(true);
    expect((await call('complete_todo', { id: 'missing' })).isError).toBe(true);
  });

  it('tags to-dos, groups them into projects and edits them', async () => {
    const added = (await call('add_todo', { text: 'Match2Pay callbacks', tag: 'work', project: 'Kookash' })).content[0].text;
    expect(added).toContain('💼 Work › Kookash');
    const id = added.match(/id (\w+)/)![1];
    // An existing project is reused with its own spelling.
    expect((await call('add_todo', { text: 'KYC test', tag: 'Work', project: 'kookash' })).content[0].text).toContain('› Kookash');
    expect((await call('add_todo', { text: 'x', tag: 'Gardening' })).isError).toBe(true);

    const work = (await call('list_todos', { tag: 'work', project: 'Kookash' })).content[0].text;
    expect(work).toContain('Projects in use: Kookash');
    expect(work).toContain('Match2Pay callbacks · 💼 Work › Kookash');
    expect(work).toContain('KYC test');

    const updated = (await call('update_todo', { id, text: 'Match2Pay: all callbacks', tag: 'personal', project: '' })).content[0].text;
    expect(updated).toContain('Match2Pay: all callbacks');
    expect((await readCollection<any>('todos'))[id]).toMatchObject({ text: 'Match2Pay: all callbacks', tag: '🙋 Personal', project: null });
    expect((await call('update_todo', { id, tag: '' })).content[0].text).toContain('no tag or project');
    expect((await call('update_todo', { id: 'missing', text: 'x' })).isError).toBe(true);
  });

  it('rejects bad dates', async () => {
    expect((await call('add_todo', { text: 'x', due: '2026-02-30' })).isError).toBe(true);
    expect((await call('add_todo', { text: 'x', due: 'next week' })).isError).toBe(true);
  });

  it('logs spending into the closest category', async () => {
    const text = (await call('add_expense', { amount: 12.5, category: 'eating out', note: 'Lunch' })).content[0].text;
    expect(text).toContain('£12.50 under 🍽️ Eating out');
    const fallback = (await call('add_expense', { amount: '3,20', category: 'Pets' })).content[0].text;
    expect(fallback).toContain('📦 Other');
    expect((await call('add_expense', { amount: -1 })).isError).toBe(true);
  });

  it('logs a weigh-in for today', async () => {
    await call('log_weight', { kg: 64.24 });
    expect((await readCollection<any>('weights'))[localDateKey(new Date())]).toEqual({ date: localDateKey(new Date()), kg: 64.2 });
    expect((await call('log_weight', { kg: 64, date: 'tomorrow' })).isError).toBe(true);
  });

  it('sets up 2027 goals in bulk, ticks them and logs wins', async () => {
    const imported = (await call('import_goals', {
      areas: [{ area: 'physical', quote: 'Strong' }],
      goals: [
        { area: 'Physical', title: 'Splits' },
        { area: 'physical', title: 'Pull-ups', kind: 'count', target: 5, unit: 'pull-ups' },
        { area: 'physical', title: 'Under 60kg', kind: 'count', start: 65, target: 60, unit: 'kg', source: 'weight' },
        { area: 'mental', title: 'Read daily', kind: 'habit', target: 7 },
      ],
      wins: [{ text: 'Went back to karate', area: 'physical', year: 2026 }],
    })).content[0].text;
    expect(imported).toContain('Imported 4 goals, 1 win and 1 motto');
    expect((await call('import_goals', { goals: [{ area: 'physical', title: 'splits' }] })).content[0].text).toContain('already there');
    expect((await call('import_goals', { goals: [{ area: 'nowhere', title: 'x' }] })).isError).toBe(true);

    const goals = Object.values(await readCollection<any>('goals'));
    const id = (title: string) => goals.find((g) => g.title === title)!.id;
    expect(goals.find((g) => g.title === 'Under 60kg')).toMatchObject({ lower: true, current: 65, source: 'weight' });

    const done = (await call('update_goal', { id: id('Splits'), done: true })).content[0].text;
    expect(done).toContain('Goal complete');
    expect((await readCollection<any>('wins'))[`auto-${id('Splits')}`]).toMatchObject({ text: 'Done: Splits', area: 'physical' });
    await call('update_goal', { id: id('Splits'), done: false });
    expect((await readCollection<any>('wins'))[`auto-${id('Splits')}`]).toBeUndefined();

    expect((await call('update_goal', { id: id('Pull-ups'), add: 1 })).content[0].text).toContain('1 / 5 pull-ups');
    expect((await call('update_goal', { id: id('Pull-ups'), done: true })).isError).toBe(true);
    expect((await call('update_goal', { id: id('Under 60kg'), value: 59 })).isError).toBe(true);

    expect((await call('tick_habit', { id: id('Read daily') })).content[0].text).toContain('1/7 days that week');
    expect((await readCollection<any>('habitDays'))[localDateKey(new Date())].ids).toContain(id('Read daily'));
    expect((await call('tick_habit', { id: id('Pull-ups') })).isError).toBe(true);

    expect((await call('log_win', { text: 'First 5k steps', area: 'fitness' })).isError).toBe(true);
    expect((await call('log_win', { text: 'Held a 30s dead hang', area: 'physical' })).content[0].text).toContain('+10 XP');

    const list = (await call('list_goals', { wins: 'all' })).content[0].text;
    expect(list).toContain('🥋 Physical ("Strong")');
    expect(list).toContain('Under 60kg: 64.2 → 60 kg (follows the weigh-ins)'); // the weigh-in logged above
    expect(list).toContain('Habit: Read daily, 1/7 days this week');
    expect(list).toContain('Went back to karate');
    expect(list).toContain('Held a 30s dead hang');
  });

  it('adds, lists and ticks off places', async () => {
    expect((await call('add_place', { list: 'london', title: 'Sky Garden at sunset', category: 'outdoors', where: 'City' })).content[0].text).toContain('Added "Sky Garden at sunset"');
    expect((await call('add_place', { list: 'world', title: 'Kyoto', category: 'culture', where: 'Japan', region: 'Asia', flag: '🇯🇵' })).content[0].text).toContain('the world list');
    expect((await call('add_place', { list: 'world', title: 'Nowhere', category: 'culture', region: 'Mars' })).isError).toBe(true);
    expect((await call('add_place', { list: 'london', title: 'X', category: 'beach' })).isError).toBe(true);
    const places = Object.values(await readCollection<any>('places'));
    const sky = places.find((p) => p.title === 'Sky Garden at sunset')!;
    expect((await call('update_place', { id: sky.id, done: true, fav: true })).content[0].text).toContain('done ✓');
    const list = (await call('list_places', {})).content[0].text;
    expect(list).toContain('London (1/1 done):');
    expect(list).toContain('- [x] ★ Sky Garden at sunset, City (Outdoors)');
    expect(list).toContain('🇯🇵 Kyoto, Japan (Culture & music)');
    expect((await call('list_places', { list: 'world', show: 'done' })).content[0].text).toContain('(none)');
  });

  it('adds places from a screenshot in one go, with links and done ones', async () => {
    const out = (await call('add_places', { places: [
      { list: 'london', title: 'Bao Soho', category: 'food', where: 'Soho', link: 'https://baolondon.com' },
      { list: 'world', title: 'Malta', category: 'city', where: 'Malta', region: 'Europe', flag: '🇲🇹', done: true },
      { list: 'london', title: 'sky garden at sunset', category: 'outdoors' },
    ] })).content[0].text;
    expect(out).toContain('Added 2: Bao Soho (London); Malta (world, done).');
    expect(out).toContain('Already there: sky garden at sunset.');
    expect((await call('add_place', { list: 'london', title: 'X', category: 'food', link: 'javascript:alert(1)' })).isError).toBe(true);
    const list = (await call('list_places', { list: 'london' })).content[0].text;
    expect(list).toContain('Bao Soho, Soho (Food) <https://baolondon.com>');
    expect((await call('list_places', { list: 'world', show: 'done' })).content[0].text).toContain('[x] 🇲🇹 Malta');
  });

  it('reorders the goals of an area', async () => {
    await call('import_goals', { goals: [{ area: 'career', title: 'A' }, { area: 'career', title: 'B' }, { area: 'career', title: 'C' }] });
    const goals = Object.values(await readCollection<any>('goals')).filter((g) => g.area === 'career');
    const id = (t: string) => goals.find((g) => g.title === t)!.id;
    const out = (await call('reorder_goals', { area: 'Career', ids: [id('C'), id('A')] })).content[0].text;
    expect(out).toContain('1. C\n2. A\n3. B');
    const after = await readCollection<any>('goals');
    expect([after[id('C')].order, after[id('A')].order, after[id('B')].order]).toEqual([1, 2, 3]);
    expect((await call('reorder_goals', { area: 'career', ids: ['nope'] })).isError).toBe(true);
    expect((await call('update_goal', { id: id('B'), order: 0.5 })).content[0].text).toContain('Updated "B"');
  });
});
