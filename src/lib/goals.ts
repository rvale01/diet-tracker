// The 2027 goals page: areas, goal progress, XP and karate belts. Shared with the Claude connector (server/connector.ts),
// so everything here is plain calendar arithmetic on YYYY-MM-DD keys (no time zones).
import { fmtMoney, isMoneyUnit } from './loans.js';
import type { Goal, GoalArea, HabitDay, Loan, Weight, Win } from './types.js';

export const SEASON = 2027;
/** Everything logged from here on counts towards the season (December is pre-season). */
export const SEASON_START = '2026-12-01';
export const SEASON_END = '2027-12-31';
export const inSeason = (k: string | null | undefined) => !!k && k >= SEASON_START && k <= SEASON_END;

export interface AreaDef { id: string; name: string; emoji: string; art: string; order: number; quote?: string }

/** The built-in areas, each with its own illustration (src/components/GoalArt.tsx). Mottos live in the data. */
export const AREAS: AreaDef[] = [
  { id: 'physical', name: 'Physical', emoji: '🥋', art: 'physical', order: 1 },
  { id: 'mental', name: 'Mental', emoji: '📚', art: 'mental', order: 2 },
  { id: 'personal', name: 'Personal', emoji: '🌱', art: 'personal', order: 3 },
  { id: 'recreation', name: 'Recreation', emoji: '🎭', art: 'recreation', order: 4 },
  { id: 'relationships', name: 'Relationships', emoji: '☕', art: 'relationships', order: 5 },
  { id: 'finances', name: 'Finances', emoji: '🪙', art: 'finances', order: 6 },
  { id: 'career', name: 'Career', emoji: '🚀', art: 'career', order: 7 },
];

/** Built-in areas with their saved mottos, plus any custom ones (which need a name). */
export function areasOf(stored: Record<string, GoalArea>): AreaDef[] {
  const out = AREAS.map((a) => ({ ...a, ...pick(stored[a.id]) }));
  for (const [id, s] of Object.entries(stored)) {
    if (!AREAS.some((a) => a.id === id) && s?.name) out.push({ id, name: s.name, emoji: s.emoji || '✨', art: 'spark', order: s.order ?? 50, quote: s.quote });
  }
  return out.sort((a, b) => a.order - b.order);
}
const pick = (s?: GoalArea) => (s ? { ...(s.quote !== undefined && { quote: s.quote }), ...(s.order !== undefined && { order: s.order }), ...(s.emoji && { emoji: s.emoji }), ...(s.name && { name: s.name }) } : {});

/** "fitness", "Physical" or "🥋 physical" -> the area's id, or null. */
export function matchArea(given: string, areas: AreaDef[]): string | null {
  const plain = (s: string) => s.replace(/[^\p{L}\p{N} ]/gu, '').trim().toLowerCase();
  const g = plain(given);
  if (!g) return null;
  return (areas.find((a) => a.id === g || plain(a.name) === g) ?? areas.find((a) => plain(a.name).startsWith(g) || g.startsWith(plain(a.name))))?.id ?? null;
}

// ── Progress ──
/** A weight goal follows the latest weigh-in; a loan goal follows the loan's balance. */
export function withLive(g: Goal, weights: Weight[], loans: Record<string, Loan> = {}): Goal {
  if (g.source === 'loan') { const l = g.loan ? loans[g.loan] : undefined; return l ? { ...g, current: l.balance } : g; }
  if (g.source !== 'weight' || !weights.length) return g;
  const latest = weights.reduce((a, b) => (b.date > a.date ? b : a));
  return { ...g, current: latest.kg };
}
export const cur = (g: Goal) => Number(g.current ?? g.start ?? 0);
export function isDone(g: Goal): boolean {
  if (g.kind === 'tick') return !!g.done;
  if (g.kind !== 'count' || g.target === undefined) return false;
  return g.lower ? cur(g) <= g.target : cur(g) >= g.target;
}
/** 0..1 for ticks and counts; null for habits and rules. */
export function progressOf(g: Goal): number | null {
  if (g.kind === 'tick') return g.done ? 1 : 0;
  if (g.kind !== 'count') return null;
  const s = Number(g.start ?? 0), t = Number(g.target ?? 1), c = cur(g);
  const p = g.lower ? (s - c) / (s - t) : (c - s) / (t - s);
  return Number.isFinite(p) ? Math.max(0, Math.min(1, p)) : 0;
}
export const fmtNum = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(1));
export function countText(g: Goal) {
  if (isMoneyUnit(g.unit)) {
    const m = (n: number) => fmtMoney(n, g.unit, true);
    return g.lower ? `${m(cur(g))} → ${m(Number(g.target))}` : `${m(cur(g))} / ${m(Number(g.target))}`;
  }
  const u = g.unit ? ` ${g.unit}` : '';
  return g.lower ? `${fmtNum(cur(g))} → ${fmtNum(Number(g.target))}${u}` : `${fmtNum(cur(g))} / ${fmtNum(Number(g.target))}${u}`;
}
export const byOrder = (areas: AreaDef[]) => (a: Goal, b: Goal) => {
  const ai = areas.findIndex((x) => x.id === a.area), bi = areas.findIndex((x) => x.id === b.area);
  return (ai < 0 ? 99 : ai) - (bi < 0 ? 99 : bi) || a.order - b.order || a.createdAt - b.createdAt;
};
/** Finishing a goal adds this win; un-finishing removes it. */
export const autoWinId = (goalId: string) => `auto-${goalId}`;
export const autoWin = (g: Goal, date: string, now: number): Win =>
  ({ id: autoWinId(g.id), text: `Done: ${g.title}`, date, area: g.area, goal: g.id, createdAt: now });

// ── Dates (YYYY-MM-DD, calendar arithmetic only) ──
const toUtc = (k: string) => { const [y, m, d] = k.split('-').map(Number); return new Date(Date.UTC(y, m - 1, d)); };
const fromUtc = (d: Date) => d.toISOString().slice(0, 10);
export const shiftKey = (k: string, days: number) => { const d = toUtc(k); d.setUTCDate(d.getUTCDate() + days); return fromUtc(d); };
export const mondayOf = (k: string) => shiftKey(k, -((toUtc(k).getUTCDay() + 6) % 7));
export const weekKeys = (monday: string) => Array.from({ length: 7 }, (_, i) => shiftKey(monday, i));

/** Days ticked this week for a habit. */
export const weekCount = (habitDays: Record<string, HabitDay>, goalId: string, monday: string) =>
  weekKeys(monday).filter((k) => habitDays[k]?.ids?.includes(goalId)).length;

/** Days in a row, up to today (or yesterday, if today is still empty), with at least one tick or win. */
export function streakOf(habitDays: Record<string, HabitDay>, wins: Win[], today: string): number {
  const active = new Set<string>();
  for (const d of Object.values(habitDays)) if (d.ids?.length) active.add(d.date);
  for (const w of wins) if (w.date) active.add(w.date);
  let k = active.has(today) ? today : shiftKey(today, -1), n = 0;
  while (active.has(k)) { n++; k = shiftKey(k, -1); }
  return n;
}

// ── XP and belts ──
export const XP = { win: 10, tick: 2, goal: 50 };
export const BELTS = [
  { name: 'White', xp: 0, color: '#f1f5f9' },
  { name: 'Yellow', xp: 150, color: '#facc15' },
  { name: 'Orange', xp: 400, color: '#fb923c' },
  { name: 'Green', xp: 800, color: '#4ade80' },
  { name: 'Blue', xp: 1300, color: '#60a5fa' },
  { name: 'Purple', xp: 1900, color: '#a78bfa' },
  { name: 'Brown', xp: 2700, color: '#a16207' },
  { name: 'Black', xp: 3600, color: '#0a0a0a' },
];

/** Season XP: every win, every habit tick and every finished goal since SEASON_START. */
export function xpOf(goals: Goal[], wins: Win[], habitDays: Record<string, HabitDay>): number {
  let xp = 0;
  for (const w of wins) if (inSeason(w.date)) xp += XP.win;
  for (const d of Object.values(habitDays)) if (inSeason(d.date)) xp += XP.tick * (d.ids?.length ?? 0);
  for (const g of goals) if ((g.kind === 'tick' || g.kind === 'count') && isDone(g) && (!g.doneAt || inSeason(g.doneAt))) xp += XP.goal;
  return xp;
}

export function beltOf(xp: number) {
  let i = 0;
  while (i + 1 < BELTS.length && xp >= BELTS[i + 1].xp) i++;
  const belt = BELTS[i], next = BELTS[i + 1] ?? null;
  const pct = next ? (xp - belt.xp) / (next.xp - belt.xp) : 1;
  return { index: i, belt, next, pct, toNext: next ? next.xp - xp : 0 };
}
