// Card payments from the iPhone Wallet shortcut (api/wallet.ts). No Claude in between, so no message limits.
// A payment to a bill's merchant ticks that bill for the month; anything else is logged as spending, in a category
// guessed from the merchant's name. Bills and categories are the user's own (Money page), nothing is hard-coded here.
import { billMatches, dueInMonth, isTransfer, payKey } from '../src/lib/bills.js';
import { DEFAULT_CATEGORIES } from '../src/lib/categories.js';
import { uid } from '../src/lib/dates.js';
import type { Bill, BillPayment, Expense } from '../src/lib/types.js';
import { localDateKey } from './homehub.js';
import { readCollection, settings, write } from './store.js';

export interface Payment {
  merchant?: unknown; amount?: unknown; card?: unknown; name?: unknown;
  /** A bank or card app's notification, instead of merchant and amount. */
  text?: unknown;
  date?: unknown;
}
export interface Logged { kind: 'bill' | 'expense' | 'skipped'; message: string }

const str = (v: unknown, max = 120) => (typeof v === 'string' || typeof v === 'number' ? String(v).trim().slice(0, max) : '');

/** "£1,234.56", "1.234,56 €", "-12.30", 12.3 -> a number (negative for refunds); null if there is none. */
export function parseAmount(v: unknown): number | null {
  if (typeof v === 'number') return Number.isFinite(v) ? Math.round(v * 100) / 100 : null;
  const s = str(v, 60);
  const m = s.match(/-?\s*[£€$]?\s*-?\d[\d.,\s]*/);
  if (!m) return null;
  const neg = /-/.test(m[0]) || /refund/i.test(s);
  let n = m[0].replace(/[^\d.,]/g, '');
  const lastDot = n.lastIndexOf('.'), lastComma = n.lastIndexOf(',');
  if (lastComma > lastDot && n.length - lastComma - 1 === 2) n = n.replace(/\./g, '').replace(',', '.'); // 1.234,56
  else n = n.replace(/,/g, '');
  const x = parseFloat(n);
  return Number.isFinite(x) ? Math.round((neg ? -x : x) * 100) / 100 : null;
}

/** The first money amount in a notification, e.g. "You paid £84.20 to Acme Energy". */
const amountIn = (text: string) => { const m = text.match(/[£€$]\s?\d[\d,]*(?:\.\d{1,2})?|\d[\d,]*\.\d{2}/); return m ? parseAmount(m[0]) : null; };

// Words in a merchant's name -> a word in a spending category's name. Only for guessing; the user can move it.
const GUESSES: [RegExp, string][] = [
  [/tesco|sainsbury|waitrose|lidl|aldi|asda|morrisons|co-?op|m&s food|marks|ocado|whole foods|iceland|budgens|spar|supermarket|grocer/i, 'groceries'],
  [/pret|starbucks|costa|nero|gail|cafe|café|coffee|restaurant|deliveroo|uber ?eats|just ?eat|nando|wagamama|pizza|burger|kitchen|bakery|pub\b|bar\b|mcdonald|kfc|itsu|leon|wasabi|dishoom|sushi|ramen/i, 'eating out'],
  [/tfl|transport for london|uber|bolt|trainline|rail|gwr|lner|avanti|thameslink|southern|lime|parking|petrol|shell|\bbp\b|esso|taxi|heathrow express|national express|megabus/i, 'transport'],
  [/boots|superdrug|pharmacy|chemist|dentist|physio|clinic|optician|specsavers/i, 'health'],
  [/cinema|odeon|vue|everyman|theatre|opera|ticket|museum|gallery|concert|bowling/i, 'fun'],
  [/amazon|zara|h&m|uniqlo|john lewis|argos|ikea|apple|selfridges|primark|asos|cos\b|arket|sephora|liberty|harrods/i, 'shopping'],
];
const plain = (s: string) => s.replace(/[^\p{L}\p{N} ]/gu, '').trim().toLowerCase();
export function guessCategory(merchant: string, list: string[]): string {
  for (const [re, word] of GUESSES) if (re.test(merchant)) { const hit = list.find((c) => plain(c).includes(word)); if (hit) return hit; }
  return list.find((c) => plain(c).includes('other')) ?? list[list.length - 1] ?? DEFAULT_CATEGORIES[DEFAULT_CATEGORIES.length - 1];
}

const money = (n: number) => `£${n.toFixed(2)}`;

export async function logPayment(p: Payment, now = new Date()): Promise<Logged> {
  const text = str(p.text, 500);
  const date = /^\d{4}-\d{2}-\d{2}$/.test(str(p.date)) ? str(p.date) : localDateKey(now);
  const [y, m] = date.split('-').map(Number);
  const bills = Object.values(await readCollection<Bill>('bills')).filter((b) => b.active).sort((a, b) => (a.order ?? 99) - (b.order ?? 99));
  let merchant = str(p.merchant) || str(p.name);
  const amount = parseAmount(p.amount) ?? (text ? amountIn(text) : null);
  // From a notification: the bill whose merchant it names, else its first line.
  const named = text ? bills.find((b) => billMatches(b, text)) : undefined;
  if (!merchant && text) merchant = named?.merchants?.find((x) => billMatches({ ...named, merchants: [x] }, text)) ?? text.split('\n')[0].slice(0, 60);
  if (amount === null) return { kind: 'skipped', message: 'No amount in that payment, so nothing was logged.' };
  if (amount <= 0) return { kind: 'skipped', message: `A refund or zero amount (${money(Math.abs(amount))}): not logged.` };
  if (amount > 100_000) return { kind: 'skipped', message: 'That amount looks wrong, so nothing was logged.' };
  if (!merchant) return { kind: 'skipped', message: 'No merchant in that payment, so nothing was logged.' };

  // A bill's merchant: tick the first of its bills not paid this month (one supplier for electricity and gas -> electricity first, then gas).
  const matched = bills.filter((b) => dueInMonth(b, y, m) && (billMatches(b, merchant) || (text && billMatches(b, text))));
  if (matched.length) {
    const payments = await readCollection<BillPayment>('billPayments');
    const open = matched.find((b) => !payments[payKey(b, y, m)]);
    const bill = open ?? matched[0];
    const id = payKey(bill, y, m), before = payments[id];
    // Already ticked: a second payment the same month adds to it, unless it is the very same one again.
    if (before && Math.abs(before.amount - amount) < 0.005 && now.getTime() - before.paidAt < 10 * 60_000) {
      return { kind: 'skipped', message: `${bill.group ? `${bill.group} · ` : ''}${bill.name} already has ${money(amount)} from a moment ago.` };
    }
    const total = Math.round(((before?.amount ?? 0) + amount) * 100) / 100;
    await write([{ col: 'billPayments', id, value: { paidAt: now.getTime(), amount: total } satisfies BillPayment }]);
    const name = `${bill.group ? `${bill.group} · ` : ''}${bill.name}`;
    return { kind: 'bill', message: before ? `${name}: +${money(amount)} (${money(total)} this month).` : `${name} paid: ${money(amount)} ✓${isTransfer(bill) ? ' (a card repayment, left out of the budget)' : ''}` };
  }

  // Anything else is spending. The same payment twice within two minutes (a retried shortcut) is logged once.
  const expenses = Object.values(await readCollection<Expense>('expenses'));
  const again = expenses.find((e) => e.source === 'wallet' && e.date === date && e.amount === amount && e.merchant === merchant && now.getTime() - (e.createdAt ?? 0) < 120_000);
  if (again) return { kind: 'skipped', message: `${money(amount)} at ${merchant} is logged already.` };
  const list = (await settings()).budget?.categories;
  const category = guessCategory(merchant, Array.isArray(list) && list.length ? list : DEFAULT_CATEGORIES);
  const id = uid();
  const card = str(p.card, 40);
  await write([{ col: 'expenses', id, value: { id, date, amount, category, note: merchant, merchant, source: 'wallet', createdAt: now.getTime() } satisfies Expense }]);
  return { kind: 'expense', message: `Logged ${money(amount)} at ${merchant} under ${category}${card ? ` (${card})` : ''}.` };
}
