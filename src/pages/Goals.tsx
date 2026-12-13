// 2027: goals by area, weekly habits, a win log and karate belts for XP. Data: goalAreas, goals, wins, habitDays.
// Finishing a goal adds an automatic win ("auto-<id>"); the Claude connector does the same (server/connector.ts).
import { useEffect, useMemo, useRef, useState, type CSSProperties, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { Confetti } from '../components/Confetti';
import { AreaArt, BeltKnot, HeroArt } from '../components/GoalArt';
import { Sheet } from '../components/ui';
import { fmtDay, keyOf, todayKey, uid } from '../lib/dates';
import {
  areasOf, autoWin, autoWinId, beltOf, BELTS, byOrder, countText, cur, fmtNum, inSeason, isDone, mondayOf, progressOf,
  SEASON, shiftKey, streakOf, weekCount, weekKeys, withLive, XP, xpOf, type AreaDef,
} from '../lib/goals';
import { fmtMoney, isMoneyUnit } from '../lib/loans';
import { useStore } from '../lib/store';
import type { Goal, GoalKind, Win } from '../lib/types';

type Fx = { id: number; text: string };
type Toast = { id: number; text: string; action?: { label: string; run: () => void } };
const DOW = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];
const short = (k: string) => fmtDay(k, { day: 'numeric', month: 'short' });

export default function GoalsPage() {
  const { data, put, putMany, settings } = useStore();
  const t = todayKey();
  const areas = useMemo(() => areasOf(data.goalAreas), [data.goalAreas]);
  const weights = useMemo(() => Object.values(data.weights), [data.weights]);
  const goals = useMemo(() => Object.values(data.goals).map((g) => withLive(g, weights, data.loans)).sort(byOrder(areas)), [data.goals, weights, data.loans, areas]);
  const wins = useMemo(() => Object.values(data.wins), [data.wins]);
  const habits = goals.filter((g) => g.kind === 'habit');
  const xp = xpOf(goals, wins, data.habitDays);
  const level = beltOf(xp);

  const [fx, setFx] = useState<Fx | null>(null);
  const [toast, setToast] = useState<Toast | null>(null);
  const [logOpen, setLogOpen] = useState(false);
  const [editing, setEditing] = useState<AreaDef | null>(null);
  const [beltUp, setBeltUp] = useState<(typeof BELTS)[number] | null>(null);
  const [week, setWeek] = useState(() => mondayOf(t));

  const celebrate = (text: string) => setFx({ id: Date.now(), text });
  const say = (text: string, action?: Toast['action']) => setToast({ id: Date.now(), text, action });
  useEffect(() => { if (!toast) return; const x = setTimeout(() => setToast(null), toast.action ? 6000 : 3500); return () => clearTimeout(x); }, [toast]);
  useEffect(() => { if (!fx) return; const x = setTimeout(() => setFx(null), 1800); return () => clearTimeout(x); }, [fx]);

  // A new belt gets its own moment (not on first load).
  const prevBelt = useRef(level.index);
  useEffect(() => { if (level.index > prevBelt.current) setBeltUp(level.belt); prevBelt.current = level.index; }, [level.index, level.belt]);

  // A weight or loan goal can be finished by a weigh-in on the Health page or a new balance on the Money page: give it its win here.
  useEffect(() => {
    for (const g of goals) if (g.source && isDone(g) && !data.goals[g.id]?.doneAt) {
      putMany([{ col: 'goals', id: g.id, value: { ...data.goals[g.id], doneAt: t } }, { col: 'wins', id: autoWinId(g.id), value: autoWin(g, t, Date.now()) }]);
      celebrate(`${g.title}: done! +${XP.goal + XP.win} XP`);
    }
  }, [goals]); // eslint-disable-line react-hooks/exhaustive-deps

  const addWin = (text: string, area: string | null, date = t) => {
    const id = uid();
    put('wins', id, { id, text, date, area, createdAt: Date.now() });
    celebrate(`Win logged! +${XP.win} XP`);
  };

  const finish = (g: Goal, next: Goal, was: boolean) => {
    const now = isDone(next);
    if (now !== was) next.doneAt = now ? t : null;
    putMany([
      { col: 'goals', id: g.id, value: next },
      ...(now !== was ? [{ col: 'wins' as const, id: autoWinId(g.id), value: now ? autoWin(next, t, Date.now()) : null }] : []),
    ]);
    if (now && !was) celebrate(`Goal complete! +${XP.goal + XP.win} XP`);
    return now;
  };
  const toggle = (g: Goal) => finish(g, { ...data.goals[g.id], done: !g.done }, !!g.done);
  const step = (g: Goal, dir: 1 | -1) => {
    const s = g.step ?? 1, start = g.start ?? 0;
    let v = Math.round((cur(g) + dir * s) * 10) / 10;
    if (!g.lower && v < start) v = start;
    if (g.lower && v > start) v = start;
    const was = isDone(g), now = finish(g, { ...data.goals[g.id], current: v }, was);
    const shown = isMoneyUnit(g.unit) ? fmtMoney(v, g.unit, true) : `${fmtNum(v)}${g.unit ? ` ${g.unit}` : ''}`;
    if (!now && (g.lower ? dir < 0 : dir > 0)) say(`Nice: ${shown}!`, { label: 'Log as a win', run: () => addWin(`${g.title}: ${shown}`, g.area) });
  };
  const tickHabit = (g: Goal, day: string) => {
    const ids = data.habitDays[day]?.ids ?? [];
    const on = ids.includes(g.id), next = on ? ids.filter((x) => x !== g.id) : [...ids, g.id];
    put('habitDays', day, next.length ? { date: day, ids: next } : null);
    if (on) return;
    const n = weekCount({ ...data.habitDays, [day]: { date: day, ids: next } }, g.id, mondayOf(day));
    if (n === (g.target ?? 7)) celebrate(`${g.title}: done for the week!`);
    else if (day === t && habits.every((h) => h.id === g.id || ids.includes(h.id))) celebrate('Every habit ticked today!');
  };
  const removeWin = (w: Win) => {
    put('wins', w.id, null);
    say('Win removed', { label: 'Undo', run: () => put('wins', w.id, w) });
  };

  const counted = goals.filter((g) => g.kind === 'tick' || g.kind === 'count');
  const thisWeek = mondayOf(t);
  const weekNeed = habits.reduce((a, h) => a + (h.target ?? 7), 0);
  const weekGot = habits.reduce((a, h) => a + Math.min(h.target ?? 7, weekCount(data.habitDays, h.id, thisWeek)), 0);
  const seasonWins = wins.filter((w) => inSeason(w.date));
  const daysToGo = Math.ceil((new Date(SEASON, 0, 1).getTime() - Date.now()) / 864e5);

  return (
    <div className="y27">
      <div className="y27-top">
        <section className="y27-hero">
          <HeroArt />
          <div className="y27-hero-text">
            <span className="y27-season">{daysToGo > 0 ? `Pre-season · ${daysToGo} day${daysToGo > 1 ? 's' : ''} to go` : `Season ${SEASON}`}</span>
            <h1 className="y27-year">2027</h1>
            <p>{settings.name ? `${settings.name}'s year` : 'Your year'} of strong, brave and small daily wins.</p>
            <button className="btn primary y27-log" onClick={() => setLogOpen(true)}>＋ Log a win</button>
          </div>
        </section>
        <div className="y27-belt" style={{ '--belt': level.belt.color } as CSSProperties}>
          <BeltKnot color={level.belt.color} size={78} />
          <div className="grow">
            <div className="y27-belt-name">{level.belt.name} belt</div>
            <div className="small muted">{xp} XP{level.next ? ` · ${level.toNext} to ${level.next.name}` : ' · top of the dojo'}</div>
            <div className="bar-outer y27-xpbar"><div className="bar-inner" style={{ width: `${Math.round(level.pct * 100)}%` }} /></div>
          </div>
        </div>
      </div>

      <div className="y27-stats">
        <Stat n={`${counted.filter(isDone).length}/${counted.length}`} label="goals done" />
        <Stat n={String(seasonWins.length)} label="wins this season" />
        <Stat n={`${streakOf(data.habitDays, wins, t)}`} label="day streak 🔥" />
        <Stat n={weekNeed ? `${Math.round((100 * weekGot) / weekNeed)}%` : '–'} label="habits this week" />
      </div>

      <div className="y27-two">
        <section className="card y27-habits">
          <div className="between y27-head">
            <h2>{week === thisWeek ? 'This week' : `Week of ${short(week)}`}</h2>
            <div className="row">
              <button className="icon-btn" onClick={() => setWeek(shiftKey(week, -7))} aria-label="Previous week">‹</button>
              {week !== thisWeek && <button className="btn small" onClick={() => setWeek(thisWeek)}>Today</button>}
              <button className="icon-btn" onClick={() => setWeek(shiftKey(week, 7))} disabled={week >= thisWeek} aria-label="Next week">›</button>
            </div>
          </div>
          {habits.length === 0 && <div className="empty">No weekly habits yet. Add one from an area below.</div>}
          {habits.length > 0 && (
            <div className="y27-hgrid">
              <div className="y27-hrow y27-hdays" aria-hidden="true">
                <span />{weekKeys(week).map((k, i) => <span key={k} className={k === t ? 'on' : ''}>{DOW[i]}<b>{Number(k.slice(8))}</b></span>)}
              </div>
              {habits.map((h) => {
                const n = weekCount(data.habitDays, h.id, week), target = h.target ?? 7;
                return (
                  <div className="y27-hrow" key={h.id}>
                    <div className="y27-hname"><span>{h.title}</span><small className={n >= target ? 'met' : ''}>{n >= target ? 'Done for the week ✓' : `${n} of ${target}`}</small></div>
                    {weekKeys(week).map((k) => {
                      const on = !!data.habitDays[k]?.ids?.includes(h.id);
                      return <button key={k} className={`y27-day ${on ? 'on' : ''} ${k === t ? 'today' : ''}`} disabled={k > t} onClick={() => tickHabit(h, k)} aria-pressed={on} aria-label={`${h.title}, ${fmtDay(k)}`} />;
                    })}
                  </div>
                );
              })}
            </div>
          )}
        </section>
        <YearDots habitDays={data.habitDays} wins={wins} today={t} />
      </div>

      <div className="y27-section-head">
        <h2>Your realms</h2>
        <span className="muted small">Tap to tick, + and − to count</span>
      </div>
      <div className="y27-realms">
        {areas.map((a) => {
          const list = goals.filter((g) => g.area === a.id);
          const ps = list.map(progressOf).filter((p): p is number => p !== null);
          const pct = ps.length ? Math.round((100 * ps.reduce((x, y) => x + y, 0)) / ps.length) : 0;
          return (
            <article className={`y27-realm realm-${a.art}`} key={a.id}>
              <div className="y27-art"><AreaArt art={a.art} /><span className="y27-ring" style={{ '--p': pct } as CSSProperties}><b>{pct}%</b></span></div>
              <div className="y27-realm-body">
                <div className="between"><h3>{a.emoji} {a.name}</h3><button className="link small" onClick={() => setEditing(a)}>Edit</button></div>
                {a.quote && <p className="y27-quote">“{a.quote}”</p>}
                <div className="list">
                  {list.length === 0 && <div className="empty">No goals here yet.</div>}
                  {list.map((g) => <GoalRow key={g.id} g={g} week={weekCount(data.habitDays, g.id, thisWeek)} onToggle={() => toggle(g)} onStep={(d) => step(g, d)} />)}
                </div>
              </div>
            </article>
          );
        })}
      </div>

      <Trophies wins={wins} areas={areas} onRemove={removeWin} onLog={() => setLogOpen(true)} />

      {logOpen && <LogWin areas={areas} onClose={() => setLogOpen(false)} onSave={(text, area, date) => { addWin(text, area, date); setLogOpen(false); }} />}
      {editing && <EditArea area={editing} goals={Object.values(data.goals).filter((g) => g.area === editing.id).sort(byOrder(areas))} onClose={() => setEditing(null)} />}
      {beltUp && (
        <Sheet title="New belt!" onClose={() => setBeltUp(null)}>
          <div className="y27-beltup" style={{ '--belt': beltUp.color } as CSSProperties}>
            <BeltKnot color={beltUp.color} size={160} />
            <div className="y27-beltup-name">{beltUp.name} belt</div>
            <p className="muted">Every tick, every win, every rep got you here. Osu!</p>
          </div>
          <button className="btn primary" onClick={() => setBeltUp(null)}>Keep going</button>
        </Sheet>
      )}
      {fx && <Confetti key={fx.id} text={fx.text} />}
      {toast && (
        <div className="y27-toast" key={toast.id} role="status">
          <span>{toast.text}</span>
          {toast.action && <button onClick={() => { toast.action!.run(); setToast(null); }}>{toast.action.label}</button>}
        </div>
      )}
    </div>
  );
}

const Stat = ({ n, label }: { n: string; label: string }) => <div className="y27-stat"><b className="num">{n}</b><span>{label}</span></div>;

function GoalRow({ g, week, onToggle, onStep }: { g: Goal; week: number; onToggle: () => void; onStep: (d: 1 | -1) => void }) {
  if (g.kind === 'tick') {
    return (
      <button className={`list-row y27-goal ${g.done ? 'done' : ''}`} onClick={onToggle} aria-pressed={!!g.done}>
        <span className={`check ${g.done ? 'on' : ''}`} /><span className={`grow ${g.done ? 'done-text' : ''}`}>{g.title}</span>
      </button>
    );
  }
  if (g.kind === 'count') {
    const p = progressOf(g) ?? 0, done = isDone(g);
    return (
      <div className={`list-row y27-goal y27-count ${done ? 'done' : ''}`}>
        <div className="grow">
          <div className={done ? 'done-text' : ''}>{g.title}</div>
          <div className="bar-outer"><div className="bar-inner" style={{ width: `${Math.round(p * 100)}%` }} /></div>
        </div>
        {g.source === 'weight'
          ? <span className="y27-val num" title="From your weigh-ins on the Health page">{countText(g)}</span>
          : g.source === 'loan'
          ? <Link className="y27-val num y27-linked" to="/money#loans" title="Follows the loan's balance on the Money page">{countText(g)} ↗</Link>
          : (
            <div className="y27-step">
              <button onClick={() => onStep(-1)} aria-label={`${g.title}: less`}>−</button>
              <span className="y27-val num">{countText(g)}</span>
              <button onClick={() => onStep(1)} aria-label={`${g.title}: more`}>+</button>
            </div>
          )}
      </div>
    );
  }
  if (g.kind === 'habit') {
    const target = g.target ?? 7;
    return <div className="list-row y27-goal"><span className="y27-hdot">↻</span><span className="grow">{g.title}</span><span className={`chip ${week >= target ? 'green' : ''}`}>{week}/{target} this week</span></div>;
  }
  return <div className="list-row y27-goal y27-rule"><span className="y27-hdot">📌</span><span className="grow">{g.title}</span></div>;
}

function YearDots({ habitDays, wins, today }: { habitDays: Record<string, { date: string; ids: string[] }>; wins: Win[]; today: string }) {
  const counts = useMemo(() => {
    const m: Record<string, number> = {};
    for (const d of Object.values(habitDays)) m[d.date] = (m[d.date] ?? 0) + (d.ids?.length ?? 0);
    for (const w of wins) if (w.date) m[w.date] = (m[w.date] ?? 0) + 2;
    return m;
  }, [habitDays, wins]);
  const lit = Object.keys(counts).filter((k) => k.startsWith(`${SEASON}-`) && counts[k] > 0).length;
  return (
    <section className="card y27-yearcard">
      <div className="between y27-head"><h2>2027, one dot a day</h2><span className="chip">{lit} lit</span></div>
      <div className="y27-months">
        {Array.from({ length: 12 }, (_, m) => {
          const first = new Date(SEASON, m, 1), days = new Date(SEASON, m + 1, 0).getDate(), lead = (first.getDay() + 6) % 7;
          return (
            <div className="y27-month" key={m}>
              <div className="y27-mname">{first.toLocaleDateString('en-GB', { month: 'short' })}</div>
              <div className="y27-mdots">
                {Array.from({ length: lead }, (_, i) => <i key={`b${i}`} className="blank" />)}
                {Array.from({ length: days }, (_, i) => {
                  const k = keyOf(new Date(SEASON, m, i + 1)), v = counts[k] ?? 0;
                  return <i key={k} className={`l${v === 0 ? 0 : v < 3 ? 1 : v < 6 ? 2 : 3} ${k === today ? 'today' : ''}`} title={`${fmtDay(k)}${v ? '' : ': nothing yet'}`} />;
                })}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}

function Trophies({ wins, areas, onRemove, onLog }: { wins: Win[]; areas: AreaDef[]; onRemove: (w: Win) => void; onLog: () => void }) {
  const emoji = (id?: string | null) => areas.find((a) => a.id === id)?.emoji ?? '⭐';
  const recent = wins.filter((w) => inSeason(w.date)).sort((a, b) => (b.date ?? '').localeCompare(a.date ?? '') || b.createdAt - a.createdAt);
  const past = wins.filter((w) => !inSeason(w.date)).sort((a, b) => (a.year ?? 0) - (b.year ?? 0) || b.createdAt - a.createdAt);
  return (
    <>
      <div className="y27-section-head">
        <h2>Wins wall</h2>
        <button className="btn small" onClick={onLog}>＋ Log a win</button>
      </div>
      {recent.length === 0
        ? <div className="card empty">Your first win of the season goes here. A rep, a page, a glass of water: it all counts.</div>
        : <div className="y27-wins">{recent.map((w, i) => <WinCard key={w.id} w={w} i={i} emoji={emoji(w.area)} label={short(w.date!)} onRemove={() => onRemove(w)} />)}</div>}
      {past.length > 0 && (
        <>
          <div className="y27-section-head"><h2>2026 trophies</h2><span className="chip">{past.length}</span></div>
          <div className="y27-wins y27-trophies">{past.map((w, i) => <WinCard key={w.id} w={w} i={i} emoji={emoji(w.area)} label={w.date ? short(w.date) : String(w.year ?? '')} onRemove={() => onRemove(w)} trophy />)}</div>
        </>
      )}
    </>
  );
}

function WinCard({ w, i, emoji, label, onRemove, trophy }: { w: Win; i: number; emoji: string; label: string; onRemove: () => void; trophy?: boolean }) {
  return (
    <div className={`y27-win ${trophy ? 'gold' : ''}`} style={{ '--r': `${((i * 37) % 5) - 2}deg` } as CSSProperties}>
      <div className="y27-win-top"><span className="y27-win-ico">{trophy ? '🏆' : emoji}</span><span className="faint tiny">{label}</span></div>
      <div className="y27-win-text">{w.text}</div>
      <button className="y27-win-x" onClick={onRemove} aria-label="Remove this win">✕</button>
    </div>
  );
}

export function LogWin({ areas, onClose, onSave }: { areas: AreaDef[]; onClose: () => void; onSave: (text: string, area: string | null, date: string) => void }) {
  const [text, setText] = useState('');
  const [area, setArea] = useState('');
  const [date, setDate] = useState(todayKey());
  const submit = (e: FormEvent) => { e.preventDefault(); if (text.trim()) onSave(text.trim(), area || null, date); };
  return (
    <Sheet title="Log a win" onClose={onClose}>
      <form className="stack" onSubmit={submit}>
        <div className="field"><label htmlFor="win-text">What went well?</label><input id="win-text" autoFocus maxLength={200} value={text} onChange={(e) => setText(e.target.value)} placeholder="Held a 30-second dead hang" /></div>
        <div className="form-grid">
          <div className="field"><label htmlFor="win-area">Area</label>
            <select id="win-area" value={area} onChange={(e) => setArea(e.target.value)}><option value="">General</option>{areas.map((a) => <option key={a.id} value={a.id}>{a.emoji} {a.name}</option>)}</select></div>
          <div className="field"><label htmlFor="win-date">Day</label><input id="win-date" type="date" value={date} max={todayKey()} onChange={(e) => setDate(e.target.value)} /></div>
        </div>
        <button className="btn primary" disabled={!text.trim()}>Log it 🎉</button>
      </form>
    </Sheet>
  );
}

function EditArea({ area, goals, onClose }: { area: AreaDef; goals: Goal[]; onClose: () => void }) {
  const { data, put, putMany } = useStore();
  /** Moves a goal one place up or down, renumbering the area so the order is always 1, 2, 3… */
  const move = (i: number, dir: -1 | 1) => {
    const j = i + dir;
    if (j < 0 || j >= goals.length) return;
    const next = goals.slice();
    [next[i], next[j]] = [next[j], next[i]];
    putMany(next.map((g, k) => ({ col: 'goals' as const, id: g.id, value: { ...g, order: k + 1 } })).filter((w, k) => goals[k].id !== w.id || goals[k].order !== k + 1));
  };
  const [quote, setQuote] = useState(area.quote ?? '');
  const [title, setTitle] = useState('');
  const [kind, setKind] = useState<GoalKind>('tick');
  const [target, setTarget] = useState('');
  const [unit, setUnit] = useState('');
  const saveQuote = () => { if (quote !== (area.quote ?? '')) put('goalAreas', area.id, { ...data.goalAreas[area.id], quote: quote.trim() }); };
  const add = (e: FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    const n = parseFloat(target.replace(',', '.'));
    const id = uid(), order = Math.max(0, ...goals.map((g) => g.order)) + 1;
    const g: Goal = { id, area: area.id, title: title.trim(), kind, order, createdAt: Date.now() };
    if (kind === 'tick') g.done = false;
    if (kind === 'count') Object.assign(g, { start: 0, current: 0, target: n > 0 ? n : 1, step: 1, unit: unit.trim() || undefined });
    if (kind === 'habit') g.target = n > 0 ? Math.min(7, Math.round(n)) : 7;
    put('goals', id, g);
    setTitle(''); setTarget(''); setUnit('');
  };
  return (
    <Sheet title={`${area.emoji} ${area.name}`} onClose={onClose}>
      <div className="field"><label htmlFor="area-quote">Motto</label><input id="area-quote" value={quote} maxLength={160} onChange={(e) => setQuote(e.target.value)} onBlur={saveQuote} placeholder="A line that gets you going" /></div>
      <div className="list">
        {goals.map((g, i) => (
          <div className="list-row" key={g.id}>
            <span className="y27-move">
              <button className="icon-btn" onClick={() => move(i, -1)} disabled={i === 0} aria-label={`Move ${g.title} up`}>↑</button>
              <button className="icon-btn" onClick={() => move(i, 1)} disabled={i === goals.length - 1} aria-label={`Move ${g.title} down`}>↓</button>
            </span>
            <input defaultValue={g.title} maxLength={140} aria-label="Goal" onBlur={(e) => { const v = e.target.value.trim(); if (v && v !== g.title) put('goals', g.id, { ...g, title: v }); }} />
            <span className="chip">{g.kind === 'tick' ? 'once' : g.kind === 'count' ? `to ${fmtNum(Number(g.target))}` : g.kind === 'habit' ? `${g.target}×/wk` : 'rule'}</span>
            <button className="icon-btn" onClick={() => put('goals', g.id, null)} aria-label={`Delete ${g.title}`}>✕</button>
          </div>
        ))}
      </div>
      <form className="stack" onSubmit={add}>
        <div className="field"><label htmlFor="new-goal">New goal</label><input id="new-goal" value={title} maxLength={140} onChange={(e) => setTitle(e.target.value)} placeholder="Something you want this year" /></div>
        <div className="form-grid">
          <div className="field"><label htmlFor="new-kind">Type</label>
            <select id="new-kind" value={kind} onChange={(e) => setKind(e.target.value as GoalKind)}>
              <option value="tick">Tick off once</option><option value="count">Count up to a number</option><option value="habit">Weekly habit</option><option value="rule">Rule to live by</option>
            </select></div>
          {(kind === 'count' || kind === 'habit') && (
            <div className="field"><label htmlFor="new-target">{kind === 'habit' ? 'Days a week' : 'Target'}</label><input id="new-target" inputMode="decimal" value={target} onChange={(e) => setTarget(e.target.value)} placeholder={kind === 'habit' ? '4' : '20'} /></div>
          )}
        </div>
        {kind === 'count' && <div className="field"><label htmlFor="new-unit">Unit</label><input id="new-unit" value={unit} maxLength={20} onChange={(e) => setUnit(e.target.value)} placeholder="books" /></div>}
        <button className="btn primary" disabled={!title.trim()}>Add goal</button>
      </form>
    </Sheet>
  );
}
