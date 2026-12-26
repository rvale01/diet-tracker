// /plan: the Planner. Week view (/plan): seven days of plans, a quick-add box that reads "dentist tue 4pm", cards to
// tick, tap or drag to another day, with your calendar, bills and reminders alongside. Year view (/plan/year): all of
// 2027 on one screen, with the year's one goal, weekly goal work and every plan. Plans: src/lib/plans.ts.
import { useEffect, useMemo, useRef, useState, type DragEvent, type FormEvent } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Sheet } from '../components/ui';
import { YearArt } from '../components/YearArt';
import { useAgenda } from '../lib/agenda';
import { addDays, daysInMonth, fmtDay, todayKey, uid } from '../lib/dates';
import { countText, isDone, progressOf, SEASON, withLive } from '../lib/goals';
import { fmtMoney, isMoneyUnit } from '../lib/loans';
import {
  KINDS, kindOf, mondayOf, movedTo, occurrences, planDays, repeatText, TAGS, tagColor, WEEKDAYS, weekdayOf, weeklyCount, withDone,
  type Occurrence,
} from '../lib/plans';
import { parseQuick, type Draft } from '../lib/quickadd';
import { useStore } from '../lib/store';
import type { Goal, Plan, PlanKind } from '../lib/types';

const YEAR = SEASON;
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const short = (k: string) => fmtDay(k, { day: 'numeric', month: 'short' });

type Toast = { id: number; text: string; undo?: () => void };

export default function PlannerPage() {
  const year = useLocation().pathname.startsWith('/plan/year');
  const [toast, setToast] = useState<Toast | null>(null);
  useEffect(() => { if (!toast) return; const x = setTimeout(() => setToast(null), 5000); return () => clearTimeout(x); }, [toast]);
  const say = (text: string, undo?: () => void) => setToast({ id: Date.now(), text, undo });
  return (
    <div className="pn">
      {year && <div className="pn-switch" role="tablist" aria-label="Planner view">
        <Link role="tab" aria-selected={!year} className={!year ? 'on' : ''} to="/plan">Week</Link>
        <Link role="tab" aria-selected={year} className={year ? 'on' : ''} to="/plan/year">Year</Link>
      </div>}
      {year ? <YearView say={say} /> : <WeekView say={say} />}
      {toast && (
        <div className="pn-toast" role="status" key={toast.id}>
          <span>{toast.text}</span>
          {toast.undo && <button onClick={() => { toast.undo!(); setToast(null); }}>Undo</button>}
        </div>
      )}
    </div>
  );
}

/** Saves plans, and says what happened with an Undo. */
function usePlans(say: (text: string, undo?: () => void) => void) {
  const { data, put } = useStore();
  const plans = useMemo(() => Object.values(data.plans), [data.plans]);
  const add = (d: Draft) => {
    const p: Plan = { ...d, id: uid(), createdAt: Date.now() };
    put('plans', p.id, p);
    say(`${p.title}: ${whenText(p)}`, () => put('plans', p.id, null));
  };
  const save = (p: Plan, before?: Plan) => { put('plans', p.id, p); if (before) say(`${p.title}: ${whenText(p)}`, () => put('plans', p.id, before)); };
  const remove = (p: Plan) => { put('plans', p.id, null); say(`Deleted ${p.title}`, () => put('plans', p.id, p)); };
  const tick = (o: Occurrence) => put('plans', o.plan.id, withDone(o.plan, o.date, !o.done));
  return { plans, add, save, remove, tick };
}

/** "Thu 7 Jan at 07:00", "every Mon, Wed at 07:00", "3 May – 10 May". */
function whenText(p: Plan): string {
  const time = p.time ? ` at ${p.time}` : '';
  if (p.repeat) return `${repeatText(p).toLowerCase()}${p.repeat === 'yearly' ? ` on ${short(p.date)}` : ''}${time}`;
  if (p.end && p.end > p.date) return `${short(p.date)} – ${short(p.end)}`;
  return `${fmtDay(p.date)}${time}`;
}

function QuickAdd({ base, onAdd, autoFocus }: { base: string; onAdd: (d: Draft) => void; autoFocus?: boolean }) {
  const [text, setText] = useState('');
  const [err, setErr] = useState('');
  const submit = (e: FormEvent) => {
    e.preventDefault();
    const d = parseQuick(text, todayKey(), base);
    if (!d) { setErr('Write what it is, e.g. “dentist tue 4pm”.'); return; }
    onAdd(d);
    setText(''); setErr('');
  };
  return (
    <form className="pn-quick" onSubmit={submit}>
      <div className="row">
        <input value={text} onChange={(e) => { setText(e.target.value); setErr(''); }} placeholder="dentist tue 4pm" aria-label="Add a plan" autoFocus={autoFocus} />
        <button className="btn primary" disabled={!text.trim()}>Add</button>
      </div>
      <p className="tiny faint">{err || <>Write it the way you’d say it: “gym every mon 7am”, “Mum’s birthday 28 dec”, “Lisbon trip 3-10 may”. Tap a card to edit, drag it to another day.</>}</p>
    </form>
  );
}

// ─────────────────────────────── Week ───────────────────────────────

/** A strip across the week: a trip, a project or a calendar event over several days. */
interface Strip { key: string; title: string; color: string; a: number; b: number; plan?: Plan; lane?: number }

/** The week's palettes: the swatch colour, and its name for the class on the sheet. */
const PALETTES = [
  { id: 'sage', label: 'Sage', swatch: '#7fa58a' },
  { id: 'sand', label: 'Sand', swatch: '#c98a5e' },
  { id: 'sky', label: 'Sky', swatch: '#6f97c4' },
  { id: 'ink', label: 'Dark', swatch: '#1c2638' },
] as const;

function WeekView({ say }: { say: (t: string, undo?: () => void) => void }) {
  const t = todayKey();
  const { data: stored, put } = useStore();
  const palette = PALETTES.find((x) => x.id === stored.meta.planner?.palette)?.id ?? 'sage';
  const [start, setStart] = useState(() => mondayOf(t));
  const days = Array.from({ length: 7 }, (_, i) => addDays(start, i));
  const end = days[6];
  const { plans, add, save, remove, tick } = usePlans(say);
  const { items } = useAgenda(start, end);
  const occ = useMemo(() => planDays(plans, start, end), [plans, start, end]);
  const [editing, setEditing] = useState<{ plan: Plan | null; date: string } | null>(null);
  const [over, setOver] = useState<string | null>(null);
  const base = t >= start && t <= end ? t : start;
  // On a phone the days stack: bring today into view when the week opens.
  useEffect(() => {
    if (innerWidth >= 980 || start !== mondayOf(t)) return;
    const x = setTimeout(() => document.getElementById('pw-today')?.scrollIntoView({ block: 'center', behavior: 'smooth' }), 300);
    return () => clearTimeout(x);
  }, [start, t]);

  // Things over several days become one strip each, above the days, instead of a card on every day.
  const strips = useMemo(() => {
    const out = new Map<string, Strip>();
    const col = (d: string) => days.indexOf(d);
    for (const o of occ) if (o.span) {
      const s0 = out.get(o.plan.id), i = col(o.date);
      if (s0) s0.b = Math.max(s0.b, i); else out.set(o.plan.id, { key: o.plan.id, title: `${kindOf(o.plan.kind).icon} ${o.plan.title}`, color: tagColor(o.plan.tag, o.plan.kind), a: i, b: i, plan: o.plan });
    }
    for (const it of items) if (it.kind !== 'plan' && it.span) {
      const id = it.key.split('|')[0], s0 = out.get(id), i = col(it.day);
      if (s0) s0.b = Math.max(s0.b, i); else out.set(id, { key: id, title: it.title, color: it.color, a: i, b: i });
    }
    const lanes: number[] = [];
    return [...out.values()].sort((x, y) => x.a - y.a || y.b - y.a - (x.b - x.a)).map((st) => {
      let l = lanes.findIndex((e) => e < st.a); if (l < 0) { l = lanes.length; lanes.push(-1); } lanes[l] = st.b; return { ...st, lane: l };
    });
  }, [occ, items, start]);

  const drop = (e: DragEvent, day: string) => {
    e.preventDefault(); setOver(null);
    const p = plans.find((x) => x.id === e.dataTransfer.getData('text/plain'));
    if (!p || p.repeat || p.date === day) return;
    save(movedTo(p, day), p);
  };
  const thisWeek = start === mondayOf(t);

  return (
    <div className={`pw ${palette}`}>
      <header className="pw-head">
        <div>
          <h1>Your <em>week</em></h1>
          <div className="pw-sub">{fmtDay(start, { day: 'numeric', month: 'short' })} to {fmtDay(end, { day: 'numeric', month: 'short' })}</div>
        </div>
        <div className="pw-nav">
          <button onClick={() => setStart(addDays(start, -7))} aria-label="Previous week">‹</button>
          <button className={thisWeek ? 'on' : ''} onClick={() => setStart(mondayOf(t))}>Now</button>
          <button onClick={() => setStart(addDays(start, 7))} aria-label="Next week">›</button>
          <Link to="/plan/year" className="pw-pill">Year view</Link>
          <span className="pw-swatches" role="group" aria-label="Colour">
            {PALETTES.map((x) => <button key={x.id} className={palette === x.id ? 'on' : ''} style={{ background: x.swatch }} title={x.label}
              aria-label={`${x.label} colours`} aria-pressed={palette === x.id} onClick={() => put('meta', 'planner', { palette: x.id })} />)}
          </span>
        </div>
      </header>

      <section className="pw-quick"><QuickAdd base={base} onAdd={add} /></section>

      {strips.length > 0 && (
        <div className="pw-strips" style={{ gridTemplateRows: `repeat(${Math.max(...strips.map((x) => x.lane!)) + 1}, auto)` }}>
          {strips.map((st) => {
            const inner = <><i style={{ background: st.color }} /><span className="pw-strip-t">{st.title}</span><span className="pw-range">{st.a === st.b ? WEEKDAYS[st.a] : `${WEEKDAYS[st.a]} – ${WEEKDAYS[st.b]}`}</span></>;
            const style = { gridColumn: `${st.a + 1} / ${st.b + 2}`, gridRow: st.lane! + 1, ['--c' as string]: st.color };
            return st.plan
              ? <button key={st.key} className="pw-strip" style={style} onClick={() => setEditing({ plan: st.plan!, date: st.plan!.date })}>{inner}</button>
              : <div key={st.key} className="pw-strip" style={style} title="From your calendar">{inner}</div>;
          })}
        </div>
      )}

      <div className="pw-days">
        {days.map((d) => {
          const mine = occ.filter((o) => o.date === d && !o.span).sort((x, y) => (x.plan.time ?? '99').localeCompare(y.plan.time ?? '99'));
          const others = items.filter((it) => it.day === d && it.kind !== 'plan' && !it.span);
          const empty = !mine.length && !others.length;
          return (
            <section key={d} id={d === t ? 'pw-today' : undefined}
              className={`pw-day ${d === t ? 'today' : ''} ${d < t ? 'past' : ''} ${over === d ? 'over' : ''} ${empty ? 'empty' : ''}`}
              onDragOver={(e) => { e.preventDefault(); setOver(d); }} onDragLeave={() => setOver((o) => (o === d ? null : o))} onDrop={(e) => drop(e, d)}>
              <div className="pw-day-head"><span>{WEEKDAYS[weekdayOf(d)]}</span><b>{Number(d.slice(8))}</b></div>
              <div className="pw-items">
                {mine.map((o) => <WeekItem key={`${o.plan.id}|${o.date}`} o={o} onTick={() => tick(o)} onOpen={() => setEditing({ plan: o.plan, date: o.date })} />)}
                {others.map((it) => (
                  <div key={it.key} className="pw-item other" title={it.kind === 'event' ? 'From your calendar' : it.kind === 'reminder' ? 'From Reminders' : 'A bill'}>
                    <span className="pw-when"><i style={{ background: it.color }} />{it.time ?? (it.kind === 'reminder' ? 'Reminder' : it.kind === 'event' ? 'All day' : 'Bill')}</span>
                    <span className="pw-what">{it.title}</span>
                  </div>
                ))}
              </div>
              <button className="pw-add" onClick={() => setEditing({ plan: null, date: d })} aria-label={`Add a plan on ${fmtDay(d)}`}>+ add</button>
            </section>
          );
        })}
      </div>
      {editing && <PlanSheet plan={editing.plan} date={editing.date} onClose={() => setEditing(null)}
        onSave={(p, before) => { before ? save(p, before) : add(p); setEditing(null); }} onDelete={(p) => { remove(p); setEditing(null); }} />}
    </div>
  );
}

/** A plan in the week: time and tag, then what it is. Tap to edit, the dot to tick, drag to move. */
function WeekItem({ o, onTick, onOpen }: { o: Occurrence; onTick: () => void; onOpen: () => void }) {
  const p = o.plan, c = tagColor(p.tag, p.kind);
  return (
    <div className={`pw-item ${o.done ? 'done' : ''}`} draggable={!p.repeat}
      onDragStart={(e) => { e.dataTransfer.setData('text/plain', p.id); e.dataTransfer.effectAllowed = 'move'; }}>
      <button className="pw-dot" onClick={onTick} aria-pressed={o.done} aria-label={`${o.done ? 'Untick' : 'Tick'} ${p.title}`} style={{ ['--c' as string]: c }}>{o.done ? '✓' : ''}</button>
      <button className="pw-body" onClick={onOpen}>
        <span className="pw-when">{[p.time, p.tag].filter(Boolean).join(', ') || kindOf(p.kind).label}{p.repeat ? ' ↻' : ''}</span>
        <span className="pw-what">{p.kind === 'milestone' || p.kind === 'birthday' ? `${kindOf(p.kind).icon} ` : ''}{p.title}</span>
      </button>
    </div>
  );
}

/** A plan card for the Year view's day sheet. */
function PlanCard({ o, onTick, onOpen }: { o: Occurrence; onTick: () => void; onOpen: () => void }) {
  const p = o.plan, c = tagColor(p.tag, p.kind);
  return (
    <div className={`pn-card ${o.done ? 'done' : ''}`} style={{ borderLeftColor: c }}>
      <button className="pn-tick" onClick={onTick} aria-pressed={o.done} aria-label={`${o.done ? 'Untick' : 'Tick'} ${p.title}`} style={{ borderColor: c, background: o.done ? c : undefined }}>{o.done ? '✓' : ''}</button>
      <button className="pn-card-body" onClick={onOpen}>
        <span className="pn-meta">{[p.time, p.tag].filter(Boolean).join(' · ')}{p.repeat ? ' ↻' : ''}{o.span ? ` · day ${o.span.n}/${o.span.of}` : ''}</span>
        <span className="pn-title">{p.kind !== 'task' && p.kind !== 'event' ? `${kindOf(p.kind).icon} ` : ''}{p.title}</span>
      </button>
    </div>
  );
}

// ─────────────────────────────── Year ───────────────────────────────

type Filter = 'all' | 'goal' | PlanKind;

function YearView({ say }: { say: (t: string, undo?: () => void) => void }) {
  const { data, put } = useStore();
  const t = todayKey();
  const { plans, add, save, remove, tick } = usePlans(say);
  const goals = useMemo(() => Object.values(data.goals).map((g) => withLive(g, Object.values(data.weights), data.loans)), [data.goals, data.weights, data.loans]);
  const headline = goals.find((g) => g.id === data.meta.yearGoal?.id) ?? null;
  const [filter, setFilter] = useState<Filter>('all');
  const [view, setView] = useState<'timeline' | 'grid'>(() => { try { return (localStorage.getItem('pd.yearView') as 'grid') || (innerWidth < 700 ? 'grid' : 'timeline'); } catch { return 'timeline'; } });
  useEffect(() => { try { localStorage.setItem('pd.yearView', view); } catch { /* private mode */ } }, [view]);
  const [day, setDay] = useState<string | null>(null);
  const [editing, setEditing] = useState<{ plan: Plan | null; date: string; weekly?: boolean } | null>(null);

  const from = `${YEAR}-01-01`, to = `${YEAR}-12-31`;
  const all = useMemo(() => planDays(plans, from, to), [plans, from, to]);
  const shown = all.filter((o) => filter === 'all' || (filter === 'goal' ? !!o.plan.goal : o.plan.kind === filter));
  const goalDays = new Set(all.filter((o) => o.plan.goal).map((o) => o.date));
  const weekly = plans.filter((p) => p.repeat === 'weekly');
  const oneOff = plans.filter((p) => !p.repeat && (p.end ?? p.date) >= from && p.date <= to).length;

  // Where the year is: days to go before it starts, then day n of 365.
  const toGo = Math.round((Date.parse(from) - Date.parse(t)) / 86_400_000);
  const dayN = Math.round((Date.parse(t) - Date.parse(from)) / 86_400_000) + 1;
  const share = toGo > 0 ? -1 : Math.min(1, dayN / 365);

  return (
    <>
      <section className="yr-hero">
        <YearArt share={share} />
        <div className="yr-hero-in">
          <span className="yr-kicker">One year, one plan</span>
          <div className="yr-big"><b>{YEAR}</b><span>{toGo > 0 ? <><em>T−{toGo}</em> {toGo === 1 ? 'day' : 'days'} to go</> : dayN <= 365 ? <><em>Day {dayN}</em> of 365</> : 'Done'}</span></div>
          <blockquote className="yr-quote">“Whatever you choose, you will regret it.”<cite>Kierkegaard</cite></blockquote>
          <HeadlineGoal goals={goals} goal={headline} onPick={(id) => put('meta', 'yearGoal', { id })} />
        </div>
      </section>

      <section className="card yr-all">
        <div className="between yr-all-head">
          <div>
            <h2>All 365 days</h2>
            <div className="small muted">{oneOff} plan{oneOff === 1 ? '' : 's'} on the calendar{goalDays.size ? ` and ${goalDays.size} days set aside for goals` : ''}.</div>
          </div>
          <div className="pn-seg" role="group" aria-label="Year layout">
            <button className={view === 'timeline' ? 'on' : ''} onClick={() => setView('timeline')}>Timeline</button>
            <button className={view === 'grid' ? 'on' : ''} onClick={() => setView('grid')}>Grid</button>
          </div>
        </div>
        <div className="chip-row yr-filters">
          {(['all', 'goal', ...KINDS.map((k) => k.id)] as Filter[]).map((f) => (
            <button key={f} className={`chip ${filter === f ? 'on' : ''}`} onClick={() => setFilter(f)}>
              {f === 'all' ? 'All' : f === 'goal' ? '▲ Goal work' : `${kindOf(f as PlanKind).icon} ${kindOf(f as PlanKind).label}`}
            </button>
          ))}
        </div>
        <div className="yr-weekly">
          <span className="yr-label">Every week</span>
          {weekly.map((p) => {
            const c = weeklyCount(p, YEAR);
            return <button key={p.id} className="yr-wk" style={{ borderColor: tagColor(p.tag, p.kind) }} onClick={() => setEditing({ plan: p, date: p.date })}>
              {p.goal ? '▲ ' : ''}<b>{repeatText(p).replace('Every ', 'Every ')}</b> {p.title} <span className="num">{c.done}/{c.of}</span>
            </button>;
          })}
          <button className="yr-wk add" onClick={() => setEditing({ plan: null, date: t > from ? t : from, weekly: true })}>＋ Weekly</button>
        </div>
        {view === 'timeline'
          ? <Timeline occ={shown} goalDays={goalDays} today={t} headline={headline} onDay={setDay} onPlan={(p) => setEditing({ plan: p, date: p.date })} />
          : <Grid occ={shown} goalDays={goalDays} today={t} onDay={setDay} />}
        {!plans.length && (
          <div className="yr-empty">
            <p className="small muted">Nothing planned yet. Add trips, birthdays, deadlines and the weekly things that move your goals.</p>
            <button className="btn small" onClick={() => {
              const q: [string, string, string][] = [['01-01', '03-31', 'Q1'], ['04-01', '06-30', 'Q2'], ['07-01', '09-30', 'Q3'], ['10-01', '12-31', 'Q4']];
              const fde = goals.filter((g) => /\bFDE\b/i.test(g.title));
              q.forEach(([a, b, n], i) => setTimeout(() => add({ title: `FDE ${n}`, kind: 'project', date: `${YEAR}-${a}`, end: `${YEAR}-${b}`, tag: 'Learning', goal: fde.find((g) => g.title.includes(n))?.id ?? null } as Draft), i * 30));
            }}>＋ Add the FDE path’s four quarters</button>
          </div>
        )}
      </section>

      {day && (
        <Sheet title={fmtDay(day, { weekday: 'long', day: 'numeric', month: 'long' })} onClose={() => setDay(null)}>
          <DayList occ={all.filter((o) => o.date === day)} onTick={tick} onOpen={(p) => { setDay(null); setEditing({ plan: p, date: day }); }} />
          <QuickAdd base={day} onAdd={(d) => add(d)} autoFocus />
        </Sheet>
      )}
      {editing && <PlanSheet plan={editing.plan} date={editing.date} weekly={editing.weekly} onClose={() => setEditing(null)}
        onSave={(p, before) => { before ? save(p, before) : add(p); setEditing(null); }} onDelete={(p) => { remove(p); setEditing(null); }} />}
    </>
  );
}

function HeadlineGoal({ goals, goal, onPick }: { goals: Goal[]; goal: Goal | null; onPick: (id: string | null) => void }) {
  const choices = goals.filter((g) => g.kind !== 'rule');
  const p = goal ? progressOf(goal) ?? (isDone(goal) ? 1 : 0) : 0;
  return (
    <div className="yr-goal">
      <label className="yr-label" htmlFor="yr-goal">The one goal for the year</label>
      <select id="yr-goal" value={goal?.id ?? ''} onChange={(e) => onPick(e.target.value || null)}>
        <option value="">Choose one…</option>
        {choices.map((g) => <option key={g.id} value={g.id}>{g.title}</option>)}
      </select>
      {goal && (
        <>
          <div className="yr-goal-line"><b>▲ {goal.title}</b><span className="small muted">{goal.kind === 'count' ? countText(goal) : isDone(goal) ? 'Done ✓' : 'Not yet'}</span></div>
          <div className="yr-ticks"><div className="bar-outer"><div className="bar-inner" style={{ width: `${p * 100}%` }} /></div>{Array.from({ length: 11 }, (_, i) => <i key={i} style={{ left: `${((i + 1) / 12) * 100}%` }} />)}</div>
        </>
      )}
    </div>
  );
}

/** Where a count goal should be at the end of a month, going in a straight line from start to target over the year. */
function checkpoint(g: Goal | null, m: number): string | null {
  if (!g || g.kind !== 'count' || g.target === undefined) return null;
  const start = Number(g.start ?? 0), target = Number(g.target), v = start + ((target - start) * (m + 1)) / 12;
  const unit = g.unit ?? '';
  if (isMoneyUnit(unit)) return fmtMoney(Math.round(v), unit, true).replace(/,(\d{3})$/, 'k').replace(/(\d+)k$/, (_, a) => `${a}k`);
  const r = Math.abs(target - start) >= 50 ? Math.round(v) : Math.round(v * 10) / 10;
  return `${r}${unit && unit.length <= 3 ? unit : ''}`;
}

function Timeline({ occ, goalDays, today, headline, onDay, onPlan }: {
  occ: Occurrence[]; goalDays: Set<string>; today: string; headline: Goal | null; onDay: (d: string) => void; onPlan: (p: Plan) => void;
}) {
  const scroller = useRef<HTMLDivElement>(null);
  // On a phone, start scrolled to today's column.
  useEffect(() => {
    const el = scroller.current;
    if (!el || el.scrollWidth <= el.clientWidth || !today.startsWith(String(YEAR))) return;
    el.scrollLeft = Math.max(0, ((Number(today.slice(8)) - 4) / 31) * (el.scrollWidth - 120));
  }, [today]);
  return (
    <div className="yr-scroll" ref={scroller}>
      <div className="yr-tl">
        {MONTHS.map((name, m) => {
          const y = YEAR, mm = String(m + 1).padStart(2, '0'), n = daysInMonth(y, m + 1);
          const first = `${y}-${mm}-01`, last = `${y}-${mm}-${String(n).padStart(2, '0')}`;
          const inMonth = occ.filter((o) => o.date >= first && o.date <= last);
          // Bars: plans over several days, one per plan, clipped to the month; stacked in lanes so none overlap.
          const bars = [...new Map(inMonth.filter((o) => o.span).map((o) => [o.plan.id, o.plan])).values()]
            .map((p) => ({ p, a: Math.max(1, p.date >= first ? Number(p.date.slice(8)) : 1), b: Math.min(n, p.end! <= last ? Number(p.end!.slice(8)) : n) }))
            .sort((x, z) => x.a - z.a);
          const lanes: number[] = [];
          const placed = bars.map((bar) => { let l = lanes.findIndex((end) => end < bar.a); if (l < 0) { l = lanes.length; lanes.push(0); } lanes[l] = bar.b; return { ...bar, lane: l }; });
          const goalCount = [...goalDays].filter((d) => d >= first && d <= last).length;
          const cp = checkpoint(headline, m);
          return (
            <div key={m} className="yr-month" style={{ gridTemplateRows: `auto${lanes.length ? ` repeat(${lanes.length}, 22px)` : ''}` }}>
              <div className="yr-mname" style={{ gridRow: `1 / span ${1 + lanes.length}` }}><b>{name}</b>{goalCount ? <span>▲ {goalCount}</span> : null}</div>
              {Array.from({ length: 31 }, (_, i) => {
                const d = i + 1;
                if (d > n) return <div key={d} className="yr-cell none" style={{ gridColumn: d + 1 }} />;
                const k = `${y}-${mm}-${String(d).padStart(2, '0')}`, wd = weekdayOf(k);
                const single = inMonth.filter((o) => o.date === k && !o.span && o.plan.repeat !== 'weekly');
                return (
                  <button key={d} className={`yr-cell ${wd > 4 ? 'wkend' : ''} ${k === today ? 'today' : ''} ${k < today ? 'past' : ''}`} style={{ gridColumn: d + 1 }}
                    onClick={() => onDay(k)} aria-label={`${fmtDay(k)}${single.length ? `, ${single.length} plan${single.length === 1 ? '' : 's'}` : ''}`}>
                    <span className="yr-n">{d}{goalDays.has(k) ? <i className="yr-tri">▲</i> : null}</span>
                    <span className="yr-dots">{single.slice(0, 3).map((o) => (o.plan.kind === 'milestone' || o.plan.kind === 'birthday'
                      ? <span key={o.plan.id} className="yr-ico">{kindOf(o.plan.kind).icon}</span>
                      : <i key={o.plan.id} style={{ background: tagColor(o.plan.tag, o.plan.kind), opacity: o.done ? 0.4 : 1 }} />))}</span>
                  </button>
                );
              })}
              <div className="yr-end" style={{ gridRow: `1 / span ${1 + lanes.length}` }}>{cp && <span title={`Where ${headline!.title} should be by the end of ${name}`}>{cp}</span>}</div>
              {placed.map(({ p, a, b, lane }) => (
                <button key={p.id} className="yr-bar" style={{ gridColumn: `${a + 1} / ${b + 2}`, gridRow: lane + 2, background: tagColor(p.tag, p.kind) }} onClick={() => onPlan(p)}>
                  {kindOf(p.kind).icon} {p.title}{p.goal ? ' ▲' : ''}
                </button>
              ))}
            </div>
          );
        })}
      </div>
    </div>
  );
}

function Grid({ occ, goalDays, today, onDay }: { occ: Occurrence[]; goalDays: Set<string>; today: string; onDay: (d: string) => void }) {
  const byDate = useMemo(() => { const m = new Map<string, Occurrence[]>(); for (const o of occ) m.set(o.date, [...(m.get(o.date) ?? []), o]); return m; }, [occ]);
  return (
    <div className="yr-grid">
      {MONTHS.map((name, m) => {
        const mm = String(m + 1).padStart(2, '0'), n = daysInMonth(YEAR, m + 1), lead = weekdayOf(`${YEAR}-${mm}-01`);
        return (
          <div key={m} className="yr-mini">
            <b>{name}</b>
            <div className="yr-mini-grid">
              {WEEKDAYS.map((w) => <span key={w} className="yr-wd">{w[0]}</span>)}
              {Array.from({ length: lead }, (_, i) => <span key={`x${i}`} />)}
              {Array.from({ length: n }, (_, i) => {
                const k = `${YEAR}-${mm}-${String(i + 1).padStart(2, '0')}`, list = byDate.get(k) ?? [];
                // Trips tint the day, longer projects underline it, one-day plans get a dot. Weekly ones live in the row above.
                const trip = list.find((o) => o.span && o.plan.kind === 'trip');
                const long = list.find((o) => o.span && o.plan.kind !== 'trip');
                const dots = list.filter((o) => !o.span && o.plan.repeat !== 'weekly').slice(0, 3);
                return (
                  <button key={k} className={`yr-md ${k === today ? 'today' : ''} ${k < today ? 'past' : ''}`} onClick={() => onDay(k)}
                    style={{ ...(trip ? { background: `${tagColor(trip.plan.tag, 'trip')}40` } : {}), ...(long ? { boxShadow: `inset 0 -2px 0 ${tagColor(long.plan.tag, long.plan.kind)}` } : {}) }}
                    aria-label={`${fmtDay(k)}${list.length ? `, ${list.length} plan${list.length === 1 ? '' : 's'}` : ''}`}>
                    {i + 1}{goalDays.has(k) && <i className="yr-tri">▲</i>}
                    {dots.length > 0 && <span className="yr-md-dots">{dots.map((o) => <i key={o.plan.id} style={{ background: tagColor(o.plan.tag, o.plan.kind) }} />)}</span>}
                  </button>
                );
              })}
            </div>
          </div>
        );
      })}
    </div>
  );
}

function DayList({ occ, onTick, onOpen }: { occ: Occurrence[]; onTick: (o: Occurrence) => void; onOpen: (p: Plan) => void }) {
  if (!occ.length) return <div className="empty">Nothing planned. Add something below.</div>;
  return <div className="pn-daylist">{occ.map((o) => <PlanCard key={o.plan.id} o={o} onTick={() => onTick(o)} onOpen={() => onOpen(o.plan)} />)}</div>;
}

// ─────────────────────────────── Edit ───────────────────────────────

function PlanSheet({ plan, date, weekly, onClose, onSave, onDelete }: {
  plan: Plan | null; date: string; weekly?: boolean; onClose: () => void; onSave: (p: Plan, before?: Plan) => void; onDelete: (p: Plan) => void;
}) {
  const { data } = useStore();
  const goals = Object.values(data.goals).filter((g) => g.kind !== 'rule');
  const [p, setP] = useState<Plan>(() => plan ?? {
    id: uid(), title: '', kind: weekly ? 'event' : 'task', date, createdAt: Date.now(),
    ...(weekly ? { repeat: 'weekly' as const, weekdays: [weekdayOf(date)] } : {}),
  });
  const set = (x: Partial<Plan>) => setP((o) => ({ ...o, ...x }));
  const toggleDay = (d: number) => { const s = new Set(p.weekdays ?? [weekdayOf(p.date)]); s.has(d) ? s.delete(d) : s.add(d); set({ weekdays: [...s].sort() }); };
  const valid = p.title.trim() && p.date && (!p.end || p.end >= p.date) && (p.repeat !== 'weekly' || (p.weekdays ?? []).length);
  const doneHere = plan ? occurrences(plan, date, date)[0]?.done : false;
  return (
    <Sheet title={plan ? 'Edit plan' : weekly ? 'New weekly plan' : 'New plan'} onClose={onClose}>
      <div className="field"><label htmlFor="pl-title">What</label><input id="pl-title" value={p.title} maxLength={80} onChange={(e) => set({ title: e.target.value })} autoFocus={!plan} placeholder="e.g. Yoga, Lisbon trip, Mum’s birthday" /></div>
      <div className="chip-row">{KINDS.map((k) => <button key={k.id} className={`chip ${p.kind === k.id ? 'on' : ''}`} onClick={() => set({ kind: k.id, ...(k.id === 'birthday' && !p.repeat ? { repeat: 'yearly' as const } : {}) })}>{k.icon} {k.label}</button>)}</div>
      <div className="form-grid">
        <div className="field"><label htmlFor="pl-date">{p.repeat === 'weekly' ? 'Starts' : 'Date'}</label><input id="pl-date" type="date" value={p.date} onChange={(e) => set({ date: e.target.value })} /></div>
        {p.repeat === 'weekly'
          ? <div className="field"><label htmlFor="pl-until">Until (optional)</label><input id="pl-until" type="date" value={p.until ?? ''} min={p.date} onChange={(e) => set({ until: e.target.value || null })} /></div>
          : !p.repeat && <div className="field"><label htmlFor="pl-end">Ends (for several days)</label><input id="pl-end" type="date" value={p.end ?? ''} min={p.date} onChange={(e) => set({ end: e.target.value || null })} /></div>}
        <div className="field"><label htmlFor="pl-time">Time</label><input id="pl-time" type="time" value={p.time ?? ''} onChange={(e) => set({ time: e.target.value || null })} /></div>
        <div className="field"><label htmlFor="pl-repeat">Repeats</label>
          <select id="pl-repeat" value={p.repeat ?? ''} onChange={(e) => set({ repeat: (e.target.value || null) as Plan['repeat'], ...(e.target.value === 'weekly' && !p.weekdays?.length ? { weekdays: [weekdayOf(p.date)] } : {}), ...(e.target.value ? { end: null } : {}) })}>
            <option value="">No</option><option value="weekly">Every week</option><option value="yearly">Every year</option>
          </select>
        </div>
      </div>
      {p.repeat === 'weekly' && <div className="chip-row" role="group" aria-label="Days of the week">{WEEKDAYS.map((w, i) => <button key={w} className={`chip ${(p.weekdays ?? []).includes(i) ? 'on' : ''}`} onClick={() => toggleDay(i)}>{w}</button>)}</div>}
      <div className="chip-row" role="group" aria-label="Tag">
        {TAGS.map((tg) => <button key={tg.id} className={`chip ${p.tag === tg.id ? 'on' : ''}`} style={p.tag === tg.id ? { background: tg.color, borderColor: tg.color, color: '#0b1120' } : { borderColor: `${tg.color}88` }} onClick={() => set({ tag: p.tag === tg.id ? undefined : tg.id })}>{tg.id}</button>)}
      </div>
      <div className="field"><label htmlFor="pl-goal">Work towards a 2027 goal</label>
        <select id="pl-goal" value={p.goal ?? ''} onChange={(e) => set({ goal: e.target.value || null })}>
          <option value="">None</option>
          {goals.map((g) => <option key={g.id} value={g.id}>{g.title}</option>)}
        </select>
      </div>
      <div className="field"><label htmlFor="pl-note">Note</label><input id="pl-note" value={p.note ?? ''} maxLength={200} onChange={(e) => set({ note: e.target.value || undefined })} /></div>
      {plan && <label className="row small check-line"><input type="checkbox" checked={!!doneHere} onChange={(e) => setP(withDone(p, date, e.target.checked))} />Done{plan.repeat ? ` on ${fmtDay(date)}` : ''}</label>}
      <div className="row">
        {plan && <button className="btn danger" onClick={() => onDelete(plan)}>Delete</button>}
        <div className="grow" />
        <button className="btn" onClick={onClose}>Cancel</button>
        <button className="btn primary" disabled={!valid} onClick={() => onSave({ ...p, title: p.title.trim() }, plan ?? undefined)}>Save</button>
      </div>
    </Sheet>
  );
}
