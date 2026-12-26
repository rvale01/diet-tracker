import { beforeAll, describe, expect, it } from 'vitest';
import { callTool } from '../server/connector';
import { readAll, readCollection, readSome, write } from '../server/store';
import type { Garment } from '../src/lib/types';
import { daysSince, harmony, outfitsFor, parseImport, withWear, type Day } from '../src/lib/wardrobe';

const g = (id: string, kind: Garment['kind'], more: Partial<Garment> = {}): Garment =>
  ({ id, name: id, kind, colour: 'black', occasions: ['casual'], warmth: 2, wears: [], createdAt: 0, ...more });
const cold: Day = { day: '2026-12-26', occasion: 'casual', temp: 7, rain: 20 };
const closet = [
  g('t1', 'top'), g('t2', 'top', { colour: 'red' }), g('t3', 'top', { colour: 'white' }),
  g('b1', 'bottom'), g('b2', 'bottom', { colour: 'green' }), g('l1', 'layer'), g('c1', 'coat', { warmth: 3 }), g('s1', 'shoes'),
];

describe('outfits', () => {
  it('needs a top and a bottom, or a dress', () => {
    expect(outfitsFor([g('t', 'top')], cold)).toEqual([]);
    expect(outfitsFor([g('d', 'dress')], cold)[0].items.map((x) => x.id)).toEqual(['d']);
  });
  it('dresses for the weather', () => {
    for (const o of outfitsFor(closet, cold)) expect(o.items.map((x) => x.kind)).toEqual(['top', 'bottom', 'layer', 'coat', 'shoes']);
    for (const o of outfitsFor(closet, { ...cold, temp: 26 })) expect(o.items.map((x) => x.kind)).toEqual(['top', 'bottom', 'shoes']);
  });
  it('leaves out the wash and the wrong occasion', () => {
    const list = closet.map((x) => (x.id === 't1' ? { ...x, wash: true } : x));
    expect(outfitsFor(list, cold).some((o) => o.items.some((x) => x.id === 't1'))).toBe(false);
    expect(outfitsFor(list, { ...cold, occasion: 'work' })).toEqual([]);
  });
  it('builds the fresh one around what to wear more, until its target', () => {
    const list = closet.map((x) => (x.id === 't3' ? { ...x, wearMore: true } : x));
    for (let seed = 0; seed < 10; seed++) expect(outfitsFor(list, { ...cold, seed }).find((o) => o.mode === 'fresh')!.items.some((x) => x.id === 't3')).toBe(true);
  });
  it('gives the same outfits all day, and counts one wear a day', () => {
    expect(outfitsFor(closet, cold)).toEqual(outfitsFor(closet, cold));
    const worn = withWear(withWear(g('x', 'top'), '2026-12-20'), '2026-12-20');
    expect(worn.wears).toEqual(['2026-12-20']);
    expect(daysSince(worn, '2026-12-26')).toBe(6);
    expect(harmony([closet[1], closet[4]])).toBeLessThan(0);
  });
});

describe('wardrobe tools', () => {
  let id = '';
  const blazer = { name: 'Black blazer', kind: 'layer', colour: 'black', occasions: ['work', 'smart'], warmth: 2 };
  beforeAll(async () => { await callTool('add_garments', { garments: [blazer] }); id = Object.keys(await readCollection('garments'))[0]; });
  it('adds once, updates and logs wears', async () => {
    expect(await callTool('add_garments', { garments: [{ ...blazer, name: 'black blazer' }] })).toContain('Already there');
    await callTool('update_garment', { id, wear_more: true });
    await callTool('log_wear', { ids: [id] });
    await callTool('log_wear', { ids: [id] });
    const saved = (await readCollection<Garment>('garments'))[id];
    expect(saved).toMatchObject({ name: 'Black blazer', wearMore: true });
    expect(saved.wears).toHaveLength(1);
    expect(await callTool('list_garments', {})).toContain('worn 1×, last today');
    await callTool('log_wear', { ids: [id], worn: false });
    expect((await readCollection<Garment>('garments'))[id].wears).toEqual([]);
  });
  it('rejects bad input', async () => {
    await expect(callTool('add_garments', { garments: [{ ...blazer, name: 'X', colour: 'mauve' }] })).rejects.toThrow('colour');
    await expect(callTool('log_wear', { ids: ['nope'] })).rejects.toThrow('nope');
  });
  it('saves a photo, and only a JPEG', async () => {
    await callTool('set_garment_photo', { id, content: 'data:image/jpeg;base64,AAAA' });
    expect((await readCollection<Garment>('garments'))[id].photoAt).toBeGreaterThan(0);
    await expect(callTool('set_garment_photo', { id, content: 'data:image/svg+xml;base64,AAAA' })).rejects.toThrow('JPEG');
  });
  it('reads an import file, and refuses a broken one', () => {
    const ok = { ...blazer, photo: 'data:image/jpeg;base64,AAAA' };
    expect(parseImport(JSON.stringify({ wardrobe: [ok] })).items[0]).toMatchObject({ garment: { name: 'Black blazer', warmth: 2 }, photo: ok.photo });
    expect(() => parseImport('hello')).toThrow('not a wardrobe file');
    expect(() => parseImport(JSON.stringify({ wardrobe: [{ ...ok, kind: 'hat' }] }))).toThrow('incomplete');
    expect(() => parseImport(JSON.stringify({ wardrobe: [{ ...ok, photo: 'https://x' }] }))).toThrow('photo');
  });
  it('keeps photos out of the regular load', async () => {
    await write([{ col: 'garmentPhotos', id, value: 'data:image/jpeg;base64,AA' }]);
    expect((await readAll()).data.garmentPhotos).toBeUndefined();
    expect(await readSome('garmentPhotos', [id, 'none'])).toEqual({ [id]: 'data:image/jpeg;base64,AA' });
  });
});
