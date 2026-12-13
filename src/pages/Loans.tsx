// The Money page's Loans tab: each loan's balance on its way down to zero, the goal it is tied to (2027 page),
// and what paying a bit extra each month would do. Data: loans; a goal with source 'loan' follows its balance.
// Claude can log a new balance from a screenshot of the lender's page (update_loan in server/connector.ts).
import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Confetti } from '../components/Confetti';
import { LoanArt } from '../components/LoanArt';
import { Sheet } from '../components/ui';
import { todayKey, uid } from '../lib/dates';
import { autoWin, autoWinId, isDone, SEASON, SEASON_END, withLive } from '../lib/goals';
import {
  CURRENCIES, dayLabel, downSinceFirst, extraNeeded, fmtMoney, goalOf, LOAN_EMOJIS, loanOrder, monthLabel, outlook, paidShare,
  withBalance, withoutBalance,
} from '../lib/loans';
import { useStore } from '../lib/store';
import type { Goal, Loan } from '../lib/types';

const EXTRAS = [0, 50, 100, 250, 500];
const parse = (s: string) => { const n = parseFloat(s.replace(/[£€$,\s]/g, '')); return Number.isFinite(n) ? Math.round(n * 100) / 100 : null; };
const opt = (s: string) => (s.trim() ? parse(s) ?? undefined : undefined);

export function LoansTab() {
  const { data, putMany } = useStore();
  const loans = useMemo(() => Object.values(data.loans).sort(loanOrder), [data.loans]);
  const goals = useMemo(() => Object.values(data.goals).map((g) => withLive(g, [], data.loans)), [data.goals, data.loans]);
  const [editing, setEditing] = useState<Loan | 'new' | null>(null);
  const [updating, setUpdating] = useState<Loan | null>(null);
  const [fx, setFx] = useState<{ id: number; text: string } | null>(null);
  useEffect(() => { if (!fx) return; const x = setTimeout(() => setFx(null), 1900); return () => clearTimeout(x); }, [fx]);

  // Totals per currency, and when the last one is paid off at the usual payments.
  const owed = CURRENCIES.map((c) => ({ c, n: loans.filter((l) => l.currency === c).reduce((s, l) => s + l.balance, 0) })).filter((x) => x.n > 0);
  const down = CURRENCIES.map((c) => ({ c, n: loans.filter((l) => l.currency === c).reduce((s, l) => s + Math.max(0, downSinceFirst(l)), 0) })).filter((x) => x.n > 0);
  const frees = loans.filter((l) => l.balance > 0).map((l) => outlook(l).freeDate);
  const lastFree = frees.length && frees.every(Boolean) ? (frees as string[]).sort()[frees.length - 1] : null;

  /** Saves a new balance; ticks the goal (and adds its win) if that gets it there. */
  const saveBalance = (l: Loan, balance: number, date: string, nextDate?: string | null) => {
    const prev = l.balance;
    let next = withBalance(l, balance, date);
    if (nextDate !== undefined) next = { ...next, nextDate };
    const writes: Parameters<typeof putMany>[0] = [{ col: 'loans', id: l.id, value: next }];
    const goal = goalOf(l, Object.values(data.goals));
    let finished = false;
    if (goal) {
      const live = withLive(goal, [], { ...data.loans, [l.id]: next });
      const now = isDone(live), was = !!goal.doneAt;
      if (now !== was) {
        const t = todayKey();
        writes.push({ col: 'goals', id: goal.id, value: { ...goal, doneAt: now ? t : null } });
        writes.push({ col: 'wins', id: autoWinId(goal.id), value: now ? autoWin(live, t, Date.now()) : null });
        finished = now;
      }
    }
    putMany(writes);
    const fell = prev - next.balance;
    if (finished) setFx({ id: Date.now(), text: `${goal!.title}: done! 🎉` });
    else if (next.balance <= 0) setFx({ id: Date.now(), text: `${l.name}: paid off! 🎉` });
    else if (fell > 0 && date >= l.asOf) setFx({ id: Date.now(), text: `▼ ${fmtMoney(fell, l.currency, true)} down!` });
  };

  return (
    <>
      <section className="ln-hero">
        <LoanArt loans={loans.filter((l) => l.balance > 0)} />
        <div className="ln-hero-in">
          <span className="ln-kicker">The way down</span>
          <div className="ln-owed num">{owed.length ? owed.map((o) => fmtMoney(o.n, o.c, true)).join(' + ') : 'Debt-free'}</div>
          <p>{owed.length ? `left to pay${loans.length > 1 ? ` on ${loans.filter((l) => l.balance > 0).length} loans` : ''}` : loans.length ? 'Every loan here is paid off. 🎉' : 'Add a loan to watch it shrink.'}</p>
          <div className="ln-hero-stats">
            {lastFree && <div><b>{monthLabel(lastFree)}</b><span>debt-free, at the usual payments</span></div>}
            {down.length > 0 && <div><b className="num">{down.map((o) => fmtMoney(o.n, o.c, true)).join(' + ')}</b><span>paid down since you started logging</span></div>}
          </div>
        </div>
      </section>

      {loans.map((l) => (
        <LoanCard key={l.id} l={l} goal={goals.find((g) => g.source === 'loan' && g.loan === l.id) ?? null}
          onUpdate={() => setUpdating(l)} onEdit={() => setEditing(l)} />
      ))}
      {!loans.length && <div className="card empty">No loans yet. Add one, or send Claude a screenshot of the lender’s page.</div>}
      <div className="ln-foot">
        <button className="btn" onClick={() => setEditing('new')}>＋ Add a loan</button>
        <p className="tiny faint">Send Claude a screenshot of a loan’s page and it logs the new balance here. Dates and payoff months are estimates.</p>
      </div>

      {updating && <BalanceSheet l={data.loans[updating.id] ?? updating} onClose={() => setUpdating(null)}
        onSave={(b, d, n) => { saveBalance(data.loans[updating.id] ?? updating, b, d, n); setUpdating(null); }} />}
      {editing && <LoanEditor loan={editing === 'new' ? null : data.loans[editing.id] ?? editing} goals={Object.values(data.goals)} onClose={() => setEditing(null)} />}
      {fx && <Confetti key={fx.id} text={fx.text} />}
    </>
  );
}

function LoanCard({ l, goal, onUpdate, onEdit }: { l: Loan; goal: Goal | null; onUpdate: () => void; onEdit: () => void }) {
  const [extra, setExtra] = useState(0);
  const m = (n: number, whole = false) => fmtMoney(n, l.currency, whole);
  const target = goal?.target;
  const base = outlook(l, 0, target), what = outlook(l, extra, target);
  const share = paidShare(l), down = downSinceFirst(l);
  const paidOff = l.balance <= 0;
  return (
    <article className={`ln-card ${paidOff ? 'done' : ''}`}>
      <header className="ln-top">
        <span className="ln-emoji" aria-hidden="true">{l.emoji}</span>
        <div className="grow" style={{ minWidth: 0 }}>
          <h3>{l.name}</h3>
          <div className="small muted">{[l.note, `as of ${dayLabel(l.asOf)}`].filter(Boolean).join(' · ')}</div>
        </div>
        {l.rate !== undefined && <span className="chip" title="Interest rate, a year">{l.rate}%</span>}
      </header>

      <div className="ln-balance num">{paidOff ? 'Paid off 🎉' : m(l.balance)}</div>
      {down > 0 && <div className="ln-down">▼ {m(down, true)} since {dayLabel(l.history[0].date)}</div>}
      {share !== null && (
        <div className="ln-paid">
          <div className="between small"><span>Paid off <b>{Math.round(share * 100)}%</b> of {m(l.original!, true)}</span><span className="muted">{m(l.original! - l.balance, true)} repaid</span></div>
          <div className="bar-outer"><div className="bar-inner" style={{ width: `${share * 100}%` }} /></div>
        </div>
      )}

      {goal && target !== undefined && <GoalStrip l={l} goal={goal} target={target} base={base.goalDate} />}

      {l.year && (
        <div className="ln-year">
          <div className="ln-label">{l.year.label} so far</div>
          <div className="ln-year-grid">
            {(l.year.regular || l.year.extra) ? (
              <div><b className="num">{m((l.year.regular ?? 0) + (l.year.extra ?? 0), true)}</b>
                <span>repaid{l.year.regular && l.year.extra ? ` (${m(l.year.regular, true)} regular + ${m(l.year.extra, true)} extra)` : ''}</span></div>
            ) : null}
            {l.year.interest ? <div><b className="num ln-int">+{m(l.year.interest, true)}</b><span>interest added</span></div> : null}
            {(l.year.regular || l.year.extra) && l.year.interest !== undefined ? (
              <div><b className="num ln-net">▼ {m((l.year.regular ?? 0) + (l.year.extra ?? 0) - (l.year.interest ?? 0), true)}</b><span>down, after interest</span></div>
            ) : null}
          </div>
        </div>
      )}

      {!paidOff && (l.monthly ? (
        <div className="ln-out">
          <div className="ln-out-rows">
            <div><span>Paid off</span><b>{what.freeDate ? monthLabel(what.freeDate) : 'not at this rate'}</b></div>
            {target !== undefined && l.balance > target && <div><span>Below {m(target, true)}</span><b>{what.goalDate ? monthLabel(what.goalDate) : '–'}</b></div>}
          </div>
          <div className="ln-extra" role="group" aria-label="Pay extra each month">
            <span>Extra a month</span>
            {EXTRAS.map((x) => <button key={x} className={extra === x ? 'on' : ''} onClick={() => setExtra(x)}>{x ? `+${m(x, true)}` : 'None'}</button>)}
          </div>
          {extra > 0 && base.freeMonths !== null && what.freeMonths !== null && (
            <div className="ln-save">
              {base.freeMonths - what.freeMonths > 0 ? `${base.freeMonths - what.freeMonths} months sooner` : 'About the same time'}
              {base.interest - what.interest >= 1 ? ` · about ${m(base.interest - what.interest, true)} less interest` : ''}
            </div>
          )}
          <div className="tiny faint">At {m(l.monthly)} a month{l.rate !== undefined ? ` and ${l.rate}% interest` : ''}, if nothing changes.</div>
        </div>
      ) : <p className="small muted">Add the usual monthly payment (Edit) to see when it’s paid off.</p>)}

      {l.history.length >= 2 && <Spark l={l} />}

      <div className="ln-actions">
        <button className="btn small primary" onClick={onUpdate}>New balance</button>
        <button className="btn small" onClick={onEdit}>Edit</button>
        <div className="grow" />
        {l.nextDate && l.monthly && !paidOff ? <span className="small muted">Next {m(l.monthly)} · {dayLabel(l.nextDate)}</span> : null}
      </div>
    </article>
  );
}

function GoalStrip({ l, goal, target, base }: { l: Loan; goal: Goal; target: number; base: string | null }) {
  const m = (n: number) => fmtMoney(n, l.currency, true);
  const done = l.balance <= target;
  const start = Number(goal.start ?? l.balance);
  const p = done ? 1 : start > target ? Math.max(0, Math.min(1, (start - l.balance) / (start - target))) : 0;
  const need = done || !l.monthly ? null : extraNeeded(l, target, SEASON_END);
  const pace = done ? 'Done! 🎉'
    : !l.monthly ? null
    : need === 0 ? `On track for ${SEASON} at the usual payments ✓${base ? ` (${monthLabel(base)})` : ''}`
    : need !== null ? `About ${m(need)} extra a month gets you there by Dec ${SEASON}${base ? `; at the usual payments, ${monthLabel(base)}` : ''}.`
    : null;
  return (
    <Link to="/2027" className={`ln-goal ${done ? 'done' : ''}`}>
      <div className="between"><b>🎯 {goal.title}</b><span className="small nowrap">{done ? '✓' : `${m(l.balance - target)} to go`}</span></div>
      <div className="bar-outer"><div className="bar-inner" style={{ width: `${p * 100}%` }} /></div>
      {pace && <div className="small">{pace}</div>}
    </Link>
  );
}

/** The balance over time, as a small line. */
function Spark({ l }: { l: Loan }) {
  const pts = l.history, W = 300, H = 46;
  const t0 = Date.parse(pts[0].date), t1 = Date.parse(pts[pts.length - 1].date) || t0 + 1;
  const hi = Math.max(...pts.map((p) => p.balance)), lo = Math.min(...pts.map((p) => p.balance));
  const xy = pts.map((p) => [((Date.parse(p.date) - t0) / Math.max(1, t1 - t0)) * (W - 8) + 4, hi === lo ? H / 2 : 6 + ((hi - p.balance) / (hi - lo)) * (H - 12)]);
  const line = xy.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' ');
  return (
    <svg className="ln-spark" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" role="img" aria-label={`Balance from ${fmtMoney(pts[0].balance, l.currency, true)} to ${fmtMoney(l.balance, l.currency, true)}`}>
      <polygon points={`4,${H} ${line} ${W - 4},${H}`} fill="url(#ln-spark-fill)" />
      <defs><linearGradient id="ln-spark-fill" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#2dd4bf" stopOpacity=".35" /><stop offset="1" stopColor="#2dd4bf" stopOpacity="0" /></linearGradient></defs>
      <polyline points={line} fill="none" stroke="#2dd4bf" strokeWidth="2" vectorEffect="non-scaling-stroke" strokeLinejoin="round" />
    </svg>
  );
}

function BalanceSheet({ l, onClose, onSave }: { l: Loan; onClose: () => void; onSave: (balance: number, date: string, next?: string | null) => void }) {
  const { put } = useStore();
  const [balance, setBalance] = useState('');
  const [date, setDate] = useState(todayKey());
  const [next, setNext] = useState(l.nextDate ?? '');
  const b = parse(balance);
  return (
    <Sheet title={`${l.emoji} New balance`} onClose={onClose}>
      <p className="small muted">{l.name}: {fmtMoney(l.balance, l.currency)} on {dayLabel(l.asOf)}.</p>
      <div className="form-grid">
        <div className="field"><label htmlFor="ln-b">Balance ({l.currency})</label><input id="ln-b" inputMode="decimal" value={balance} onChange={(e) => setBalance(e.target.value)} placeholder={String(l.balance)} autoFocus /></div>
        <div className="field"><label htmlFor="ln-d">As of</label><input id="ln-d" type="date" value={date} max={todayKey()} onChange={(e) => setDate(e.target.value)} /></div>
        <div className="field"><label htmlFor="ln-n">Next payment</label><input id="ln-n" type="date" value={next} onChange={(e) => setNext(e.target.value)} /></div>
      </div>
      <div className="row"><div className="grow" /><button className="btn" onClick={onClose}>Cancel</button>
        <button className="btn primary" disabled={b === null || b < 0 || !date} onClick={() => onSave(b!, date, next || null)}>Save</button></div>
      {l.history.length > 0 && (
        <>
          <div className="ln-label" style={{ marginTop: '0.4rem' }}>History</div>
          <div className="list">
            {[...l.history].reverse().map((p) => (
              <div className="list-row" key={p.date}>
                <span className="grow small">{dayLabel(p.date)}</span><b className="num">{fmtMoney(p.balance, l.currency)}</b>
                {l.history.length > 1 && <button className="icon-btn" aria-label={`Remove the balance from ${dayLabel(p.date)}`} onClick={() => put('loans', l.id, withoutBalance(l, p.date))}>✕</button>}
              </div>
            ))}
          </div>
        </>
      )}
    </Sheet>
  );
}

function LoanEditor({ loan, goals, onClose }: { loan: Loan | null; goals: Goal[]; onClose: () => void }) {
  const { putMany } = useStore();
  const [emoji, setEmoji] = useState(loan?.emoji ?? '🏦');
  const [name, setName] = useState(loan?.name ?? '');
  const [currency, setCurrency] = useState(loan?.currency ?? '£');
  const [balance, setBalance] = useState(loan ? String(loan.balance) : '');
  const [asOf, setAsOf] = useState(loan?.asOf ?? todayKey());
  const [rate, setRate] = useState(loan?.rate !== undefined ? String(loan.rate) : '');
  const [monthly, setMonthly] = useState(loan?.monthly !== undefined ? String(loan.monthly) : '');
  const [nextDate, setNextDate] = useState(loan?.nextDate ?? '');
  const [original, setOriginal] = useState(loan?.original !== undefined ? String(loan.original) : '');
  const [note, setNote] = useState(loan?.note ?? '');
  const linked = loan ? goals.find((g) => g.source === 'loan' && g.loan === loan.id) : undefined;
  const [goalId, setGoalId] = useState(linked?.id ?? '');
  // Goals that can follow a balance: counts going down, not tied to a weigh-in or another loan.
  const choices = goals.filter((g) => g.kind === 'count' && (g.lower || Number(g.target) < Number(g.start ?? 0)) && g.source !== 'weight' && (g.source !== 'loan' || g.loan === loan?.id));
  const b = parse(balance);

  const save = () => {
    const id = loan?.id ?? uid();
    const base: Loan = loan ?? { id, name: '', emoji, currency, balance: b!, asOf, history: [{ date: asOf, balance: b! }], order: Date.now() % 1e6, createdAt: Date.now() };
    const next: Loan = {
      ...(loan ? (b !== null && (b !== loan.balance || asOf !== loan.asOf) ? withBalance(loan, b, asOf) : loan) : base),
      name: name.trim(), emoji, currency, rate: opt(rate), monthly: opt(monthly), original: opt(original), nextDate: nextDate || null, note: note.trim() || undefined,
    };
    const writes: Parameters<typeof putMany>[0] = [{ col: 'loans', id, value: next }];
    if (linked && linked.id !== goalId) writes.push({ col: 'goals', id: linked.id, value: { ...linked, source: undefined, loan: undefined, current: next.balance } });
    const g = goals.find((x) => x.id === goalId);
    if (g && g.id !== linked?.id) writes.push({ col: 'goals', id: g.id, value: { ...g, source: 'loan', loan: id, lower: true } });
    putMany(writes);
    onClose();
  };
  const remove = () => {
    if (!loan || !confirm(`Delete ${loan.name} and its history?`)) return;
    putMany([{ col: 'loans', id: loan.id, value: null }, ...(linked ? [{ col: 'goals' as const, id: linked.id, value: { ...linked, source: undefined, loan: undefined, current: loan.balance } }] : [])]);
    onClose();
  };

  return (
    <Sheet title={loan ? `Edit ${loan.name}` : 'New loan'} onClose={onClose}>
      <div className="icon-pick">{LOAN_EMOJIS.map((i) => <button key={i} className={emoji === i ? 'on' : ''} onClick={() => setEmoji(i)}>{i}</button>)}</div>
      <div className="field"><label htmlFor="le-name">Name</label><input id="le-name" value={name} maxLength={60} onChange={(e) => setName(e.target.value)} placeholder="e.g. Student loan, Car loan" autoFocus={!loan} /></div>
      <div className="form-grid">
        <div className="field"><label htmlFor="le-bal">Balance</label><input id="le-bal" inputMode="decimal" value={balance} onChange={(e) => setBalance(e.target.value)} /></div>
        <div className="field"><label htmlFor="le-cur">Currency</label><select id="le-cur" value={currency} onChange={(e) => setCurrency(e.target.value)}>{CURRENCIES.map((c) => <option key={c}>{c}</option>)}</select></div>
        <div className="field"><label htmlFor="le-asof">Balance as of</label><input id="le-asof" type="date" value={asOf} max={todayKey()} onChange={(e) => setAsOf(e.target.value)} /></div>
        <div className="field"><label htmlFor="le-rate">Interest (% a year)</label><input id="le-rate" inputMode="decimal" value={rate} onChange={(e) => setRate(e.target.value)} placeholder="e.g. 4.1" /></div>
        <div className="field"><label htmlFor="le-mon">Usual monthly payment</label><input id="le-mon" inputMode="decimal" value={monthly} onChange={(e) => setMonthly(e.target.value)} /></div>
        <div className="field"><label htmlFor="le-next">Next payment</label><input id="le-next" type="date" value={nextDate} onChange={(e) => setNextDate(e.target.value)} /></div>
        <div className="field"><label htmlFor="le-orig">Amount borrowed</label><input id="le-orig" inputMode="decimal" value={original} onChange={(e) => setOriginal(e.target.value)} placeholder="If you know it" /></div>
        <div className="field"><label htmlFor="le-note">Note</label><input id="le-note" value={note} maxLength={60} onChange={(e) => setNote(e.target.value)} placeholder="e.g. the plan or lender" /></div>
      </div>
      <div className="field"><label htmlFor="le-goal">2027 goal that follows it</label>
        <select id="le-goal" value={goalId} onChange={(e) => setGoalId(e.target.value)}>
          <option value="">None</option>
          {choices.map((g) => <option key={g.id} value={g.id}>{g.title}</option>)}
        </select>
      </div>
      <div className="row">
        {loan && <button className="btn danger" onClick={remove}>Delete</button>}
        <div className="grow" />
        <button className="btn" onClick={onClose}>Cancel</button>
        <button className="btn primary" disabled={!name.trim() || b === null || b < 0} onClick={save}>Save</button>
      </div>
    </Sheet>
  );
}
