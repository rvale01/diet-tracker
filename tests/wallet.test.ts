import { beforeAll, describe, expect, it } from 'vitest';
import { POST } from '../api/wallet';
import { walletKey, connectorKey } from '../server/auth';
import { localDateKey } from '../server/homehub';
import { parseAmount, guessCategory } from '../server/wallet';
import { readCollection, write } from '../server/store';
import { isTransfer } from '../src/lib/bills';
import { DEFAULT_CATEGORIES } from '../src/lib/categories';

// Runs against the in-memory store and the local "dev" password. Bill names here are made up.
let key = '';
beforeAll(async () => {
  key = (await walletKey())!;
  const createdAt = new Date(2020, 0, 1).getTime();
  const bill = (id: string, group: string, name: string, order: number, merchants?: string[]) =>
    ({ id, group, name, icon: '⚡', order, amount: null, dueDay: null, frequency: 'monthly', startMonth: 1, method: 'manual', active: true, createdAt, merchants });
  await write([
    { col: 'bills', id: 'home-power', value: bill('home-power', 'Home', 'Electricity', 1, ['Sparky Energy']) },
    { col: 'bills', id: 'cabin-power', value: bill('cabin-power', 'Cabin', 'Electricity', 2, ['Hill Gas & Power']) },
    { col: 'bills', id: 'cabin-gas', value: bill('cabin-gas', 'Cabin', 'Gas', 3, ['Hill Gas & Power']) },
    { col: 'bills', id: 'card-x', value: bill('card-x', 'Credit cards', 'Card X', 4) },
  ]);
});

const post = async (body: unknown, path = `/api/wallet/${key}`) => {
  const res = await POST(new Request(`http://localhost${path}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }));
  return { status: res.status, text: await res.text() };
};
const ym = localDateKey(new Date()).slice(0, 7);

describe('Wallet shortcut', () => {
  it('needs its own key, not the connector one', async () => {
    expect((await post({ merchant: 'Shop', amount: 1 }, '/api/wallet/nope')).status).toBe(401);
    expect((await post({ merchant: 'Shop', amount: 1 }, `/api/wallet/${await connectorKey()}`)).status).toBe(401);
  });

  it('reads amounts the way Shortcuts sends them', () => {
    expect(parseAmount('£1,234.56')).toBe(1234.56);
    expect(parseAmount('1.234,56 €')).toBe(1234.56);
    expect(parseAmount(12.3)).toBe(12.3);
    expect(parseAmount('-£4.20')).toBe(-4.2);
    expect(parseAmount('nothing')).toBeNull();
  });

  it('ticks the bill whose merchant it is, first unpaid one first', async () => {
    expect((await post({ merchant: 'HILL GAS AND POWER LTD', amount: '£80.10', card: 'Card X' })).text).toBe('Cabin · Electricity paid: £80.10 ✓');
    expect((await post({ merchant: 'Hill Gas & Power', amount: 41 })).text).toBe('Cabin · Gas paid: £41.00 ✓');
    const pays = await readCollection<any>('billPayments');
    expect(pays[`cabin-power:${ym}`].amount).toBe(80.1);
    expect(pays[`cabin-gas:${ym}`].amount).toBe(41);
    // The same payment again a moment later is not counted twice; a different one adds to the first bill.
    expect((await post({ merchant: 'Hill Gas & Power', amount: 80.1 })).text).toContain('already has £80.10');
    expect((await post({ merchant: 'Hill Gas & Power', amount: 10 })).text).toBe('Cabin · Electricity: +£10.00 (£90.10 this month).');
  });

  it('logs anything else as spending, in a guessed category, once', async () => {
    expect((await post({ merchant: 'Pret A Manger', amount: '£4.50', card: 'Card X' })).text).toBe('Logged £4.50 at Pret A Manger under 🍽️ Eating out (Card X).');
    expect((await post({ merchant: 'Pret A Manger', amount: '£4.50' })).text).toContain('is logged already');
    const e = Object.values(await readCollection<any>('expenses')).filter((x) => x.source === 'wallet');
    expect(e).toHaveLength(1);
    expect(e[0]).toMatchObject({ amount: 4.5, merchant: 'Pret A Manger', category: '🍽️ Eating out' });
    expect(guessCategory('Some New Place', DEFAULT_CATEGORIES)).toBe('📦 Other');
    expect(guessCategory('TESCO STORES 2041', DEFAULT_CATEGORIES)).toBe('🛒 Groceries');
  });

  it('reads a bank notification, and skips refunds', async () => {
    expect((await post({ text: 'You paid £60.00 to Sparky Energy' })).text).toBe('Home · Electricity paid: £60.00 ✓');
    expect((await post({ merchant: 'Shop', amount: '-£3.00' })).text).toContain('refund');
    expect((await post({ merchant: 'Shop' })).text).toContain('No amount');
  });

  it('leaves card repayments out of the budget', () => {
    expect(isTransfer({ group: 'Credit cards' } as any)).toBe(true);
    expect(isTransfer({ group: 'Credit cards', transfer: false } as any)).toBe(false);
    expect(isTransfer({ group: 'Home' } as any)).toBe(false);
  });
});
