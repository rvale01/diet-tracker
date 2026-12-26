// Loans on the Money page: balances over time, and how long they take to pay down. Shared with the Claude connector
// (server/connector.ts), so this is plain arithmetic on numbers and YYYY-MM-DD keys (no time zones).
import type { Goal, Loan } from './types.js';

export const CURRENCIES = ['£', '€', '$'] as const;
export const LOAN_EMOJIS = ['🎓', '🏦', '🌍', '🏠', '🚗', '💳', '📱', '🧾'];
export const isMoneyUnit = (u?: string) => !!u && (CURRENCIES as readonly string[]).includes(u);

/** £1,234.50, or £1,235 with whole. */
export function fmtMoney(n: number, cur = '£', whole = false): string {
  const v = Math.abs(n), cents = !whole && Math.round(v * 100) % 100 !== 0;
  return `${n < 0 ? '−' : ''}${cur}${v.toLocaleString('en-GB', { minimumFractionDigits: cents ? 2 : 0, maximumFractionDigits: cents ? 2 : 0 })}`;
}
/** £24.3k: for tight spaces. */
export function fmtShort(n: number, cur = '£'): string {
  return n >= 10_000 ? `${cur}${(n / 1000).toFixed(1).replace(/\.0$/, '')}k` : fmtMoney(n, cur, true);
}

// ── Months (YYYY-MM-DD) ──
const parts = (k: string) => k.split('-').map(Number);
const pad = (n: number) => String(n).padStart(2, '0');
/** The same day n months later, kept inside the month (31 Jan + 1 = 28 Feb). */
export function addMonths(k: string, n: number): string {
  const [y, m, d] = parts(k);
  const t = y * 12 + (m - 1) + n, ny = Math.floor(t / 12), nm = (t % 12) + 1;
  const last = new Date(Date.UTC(ny, nm, 0)).getUTCDate();
  return `${ny}-${pad(nm)}-${pad(Math.min(d, last))}`;
}
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export const monthLabel = (k: string) => { const [y, m] = parts(k); return `${MONTHS[m - 1]} ${y}`; };
export const dayLabel = (k: string) => { const [y, m, d] = parts(k); return `${d} ${MONTHS[m - 1]} ${y}`; };

// ── Paying it down ──
export interface Run { months: number | null; interest: number }
/** Month by month: interest on, payment off, until the balance is at or below `until`. months is null if it never gets there in 50 years. */
export function simulate(balance: number, ratePct: number, monthly: number, until = 0): Run {
  const r = Math.max(0, ratePct) / 100 / 12;
  let b = balance, interest = 0;
  if (b <= until) return { months: 0, interest: 0 };
  if (monthly <= 0) return { months: null, interest: 0 };
  for (let n = 1; n <= 600; n++) {
    const i = b * r;
    interest += i;
    b = b + i - monthly;
    if (b <= until + 1e-9) return { months: n, interest };
  }
  return { months: null, interest };
}

/** The first payment's date: the next one if known, else a month after the balance's date. */
export function firstPayment(l: Loan): string {
  return l.nextDate && l.nextDate > l.asOf ? l.nextDate : addMonths(l.asOf, 1);
}
/** The date of the n-th payment from now (1 = the next). */
export const paymentDate = (l: Loan, n: number) => addMonths(firstPayment(l), Math.max(0, n - 1));
/** How many payments fall on or before a date. */
export function paymentsUntil(l: Loan, end: string): number {
  let n = 0;
  while (n < 600 && paymentDate(l, n + 1) <= end) n++;
  return n;
}

export interface Outlook {
  /** When the balance gets to the target (or to zero), at the usual payment plus extra. Null: never, or no monthly payment known. */
  goalDate: string | null; freeDate: string | null;
  /** Payments left to zero (null: never). */
  freeMonths: number | null;
  /** Interest still to pay, to zero. */
  interest: number;
}
export function outlook(l: Loan, extra = 0, target?: number): Outlook {
  const pay = (l.monthly ?? 0) + extra, rate = l.rate ?? 0;
  const free = simulate(l.balance, rate, pay, 0);
  const goal = target !== undefined ? simulate(l.balance, rate, pay, target) : null;
  const at = (run: Run | null) => (run && run.months !== null ? (run.months === 0 ? l.asOf : paymentDate(l, run.months)) : null);
  return { goalDate: at(goal), freeDate: at(free), freeMonths: free.months, interest: free.interest };
}

/** The extra a month (rounded up to 5) that gets the balance to the target by the end date; 0 if the usual payment already does. Null if it can't. */
export function extraNeeded(l: Loan, target: number, end: string): number | null {
  const n = paymentsUntil(l, end), rate = l.rate ?? 0, base = l.monthly ?? 0;
  if (l.balance <= target) return 0;
  if (n <= 0) return null;
  const by = (extra: number) => { const r = simulate(l.balance, rate, base + extra, target); return r.months !== null && r.months <= n; };
  if (by(0)) return 0;
  let lo = 0, hi = l.balance;
  if (!by(hi)) return null;
  for (let i = 0; i < 40; i++) { const mid = (lo + hi) / 2; if (by(mid)) hi = mid; else lo = mid; }
  return Math.ceil(hi / 5) * 5;
}

/** Paid off so far, 0..1, if what was borrowed is known. */
export const paidShare = (l: Loan) => (l.original && l.original > 0 ? Math.max(0, Math.min(1, 1 - l.balance / l.original)) : null);
/** The highest balance logged (or borrowed): where the "way down" starts. */
export const peakOf = (l: Loan) => Math.max(l.original ?? 0, l.balance, ...l.history.map((p) => p.balance));
/** How much lower the balance is than the first one logged. */
export const downSinceFirst = (l: Loan) => (l.history.length ? l.history[0].balance - l.balance : 0);

/** The goal that follows this loan, if any. */
export const goalOf = (l: Loan, goals: Goal[]) => goals.find((g) => g.source === 'loan' && g.loan === l.id) ?? null;

/** Adds a balance to a loan's history (one per date: a second one that day replaces the first) and makes the latest one current. */
export function withBalance(l: Loan, balance: number, date: string): Loan {
  const history = [...l.history.filter((p) => p.date !== date), { date, balance }].sort((a, b) => a.date.localeCompare(b.date));
  const latest = history[history.length - 1];
  return { ...l, history, balance: latest.balance, asOf: latest.date };
}
/** Takes one balance out of the history; the latest one left becomes current. */
export function withoutBalance(l: Loan, date: string): Loan {
  const history = l.history.filter((p) => p.date !== date);
  if (!history.length) return l;
  const latest = history[history.length - 1];
  return { ...l, history, balance: latest.balance, asOf: latest.date };
}

export const loanOrder = (a: Loan, b: Loan) => a.order - b.order || a.createdAt - b.createdAt;
