// Today, the home page, in the 2027 page's style: a sky over London that follows the time and the weather,
// four tiles for what matters now, the agenda, 2027 habits to tick for today, to-dos, bills and an idea from Places.
import { useEffect, useMemo, useState, type CSSProperties } from 'react';
import { Link } from 'react-router-dom';
import Agenda from '../components/Agenda';
import BillsDue from '../components/BillsDue';
import { Confetti } from '../components/Confetti';
import { MiniQuests } from '../components/Diet';
import { BeltKnot } from '../components/GoalArt';
import { HomeArt, phaseOf } from '../components/HomeArt';
import TflCard from '../components/Tfl';
import TodoPreview, { QuickAdd } from '../components/Todos';
import WeatherCard, { DEFAULT_LOCATION } from '../components/Weather';
import { Card, More, Sheet } from '../components/ui';
import { useAgenda, type AgendaItem } from '../lib/agenda';
import { monthBills, thisMonth } from '../lib/bills';
import { addDays, greeting, pad, todayKey, uid } from '../lib/dates';
import { CURRENT, dietActive } from '../lib/diet';
import { areasOf, beltOf, byOrder, mondayOf, streakOf, weekCount, withLive, XP, xpOf } from '../lib/goals';
import { categoryOf, mapsUrl, safeLink } from '../lib/places';
import { useStore } from '../lib/store';
import { describe, useWeather } from '../lib/weather';
import { LogWin } from './Goals';

/** Re-renders every minute, so the greeting, the sky and "next up" keep up with the clock. */
function useNow() {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => { const x = setInterval(() => setNow(new Date()), 60_000); return () => clearInterval(x); }, []);
  return now;
}

/** The next timed thing today, or else the first thing tomorrow. */
function nextUp(byDay: Map<string, AgendaItem[]>, t: string, hm: string) {
  const later = (byDay.get(t) ?? []).filter((it) => it.time && it.time >= hm);
  if (later.length) return { it: later[0], when: 'today' as const, more: later.length - 1 };
  const tmrw = byDay.get(addDays(t, 1)) ?? [];
  const first = tmrw.find((it) => it.time) ?? tmrw.find((it) => it.kind === 'event');
  return first ? { it: first, when: 'tomorrow' as const, more: 0 } : null;
}

export default function TodayPage() {
  const { data, settings, put } = useStore();
  const now = useNow();
  const t = todayKey();
  const hm = `${pad(now.getHours())}:${pad(now.getMinutes())}`;
  const phase = phaseOf(now);
  const { byDay, loaded } = useAgenda(t, addDays(t, 1));
  const { weather: w } = useWeather(settings.weather ?? DEFAULT_LOCATION);
  const [sheet, setSheet] = useState<'todo' | 'win' | null>(null);
  const [fx, setFx] = useState<{ id: number; text: string } | null>(null);
  useEffect(() => { if (!fx) return; const x = setTimeout(() => setFx(null), 1800); return () => clearTimeout(x); }, [fx]);
  const celebrate = (text: string) => setFx({ id: Date.now(), text });

  const next = loaded ? nextUp(byDay, t, hm) : null;
  const todos = Object.values(data.todos).filter((x) => !x.done);
  const dueNow = todos.filter((x) => x.due && x.due <= t).length;
  const { y, m } = thisMonth();
  const bills = monthBills(Object.values(data.bills), data.billPayments, y, m);
  const billsLeft = bills.filter((b) => !b.paid).length;
  const wins = useMemo(() => Object.values(data.wins), [data.wins]);
  const streak = streakOf(data.habitDays, wins, t);

  const line = !loaded ? '' : next?.when === 'today'
    ? `Next up: ${next.it.title} at ${next.it.time}${next.more ? `, then ${next.more} more` : ''}.`
    : `Nothing else in the calendar today.${next ? ` Tomorrow starts with ${next.it.title}${next.it.time ? ` at ${next.it.time}` : ''}.` : ''}`;

  return (
    <div className="home">
      <div className="home-top">
        <section className={`home-hero ph-${phase}`}>
          <HomeArt phase={phase} code={w?.current.code} />
          <div className="home-hero-in">
            <span className="y27-season">{now.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })}</span>
            <h1 className="home-hello">{greeting(now)}{settings.name ? <>,<br /><span>{settings.name}</span></> : ''}</h1>
            {line && <p>{line}</p>}
            <div className="row wrap home-btns">
              <button className="btn primary" onClick={() => setSheet('todo')}>＋ To-do</button>
              <button className="btn" onClick={() => setSheet('win')}>🏆 Log a win</button>
              <Link className="btn" to="/board">🖥️ Board</Link>
            </div>
          </div>
        </section>
        {w && (
          <div className="home-wx">
            <span className="home-wx-i">{describe(w.current.code, w.current.isDay).icon}</span>
            <div className="grow">
              <div className="home-wx-t num">{Math.round(w.current.temp)}°</div>
              <div className="small muted">{describe(w.current.code).label} · feels {Math.round(w.current.feels)}°</div>
            </div>
            <div className="small muted home-wx-side">
              <div className="num">↑ {Math.round(w.daily[0].max)}° ↓ {Math.round(w.daily[0].min)}°</div>
              <div className="num">☔ {w.daily[0].rain}%</div>
            </div>
          </div>
        )}
      </div>

      <div className="y27-stats home-stats">
        <Tile to="/calendar" n={next?.it.time ?? (next ? 'All day' : '–')} label={next ? `${next.it.title}${next.when === 'tomorrow' ? ' · tomorrow' : ''}` : loaded ? 'nothing planned' : 'loading…'} />
        <Tile to="/todos" n={String(todos.length)} label={dueNow ? `to-dos · ${dueNow} due` : 'to-dos open'} />
        <Tile to="/money" n={bills.length ? (billsLeft ? String(billsLeft) : '✓') : '–'} label={billsLeft ? 'bills left this month' : 'bills all paid'} />
        <Tile to="/2027" n={String(streak)} label="day streak 🔥" />
      </div>

      {dietActive() && <Card title={`${CURRENT.emoji} ${CURRENT.name}`} action={<More to="/health">Details</More>} className="diet-hero"><MiniQuests /></Card>}

      {/* Two equal columns, lined up with the tiles above (two tiles over each). On the phone the columns
          dissolve into one list, and the h-* classes set the order there: agenda, 2027, to-dos, bills… */}
      <div className="home-grid">
        <div className="home-col">
          <Card className="h-agenda" title="Today & tomorrow" action={<More to="/calendar">Calendar</More>}>
            {loaded ? <Agenda days={[t, addDays(t, 1)]} byDay={byDay} /> : <div className="empty">Loading…</div>}
          </Card>
          <Card className="h-todos" title="To-dos" action={<More to="/todos" />}><TodoPreview /></Card>
          <div className="h-wx"><WeatherCard forecast /></div>
          <div className="h-tfl"><TflCard compact /></div>
        </div>
        <div className="home-col">
          <YearCard today={t} onWin={() => setSheet('win')} celebrate={celebrate} />
          <Card className="h-bills" title="Bills this month" action={<More to="/money">Pay</More>}><BillsDue /></Card>
          <PlaceIdea today={t} />
        </div>
      </div>

      {sheet === 'todo' && <Sheet title="New to-do" onClose={() => setSheet(null)}><QuickAdd full placeholder="What needs doing?" /></Sheet>}
      {sheet === 'win' && (
        <LogWin areas={areasOf(data.goalAreas)} onClose={() => setSheet(null)} onSave={(text, area, date) => {
          const id = uid();
          put('wins', id, { id, text, date, area, createdAt: Date.now() });
          setSheet(null);
          celebrate(`Win logged! +${XP.win} XP`);
        }} />
      )}
      {fx && <Confetti key={fx.id} text={fx.text} />}
    </div>
  );
}

const Tile = ({ to, n, label }: { to: string; n: string; label: string }) => (
  <Link to={to} className="y27-stat"><b className="num">{n}</b><span>{label}</span></Link>
);

/** Belt, XP and today's weekly habits, ticked right here. Same data and XP as the 2027 page. */
function YearCard({ today, onWin, celebrate }: { today: string; onWin: () => void; celebrate: (text: string) => void }) {
  const { data, put } = useStore();
  const areas = useMemo(() => areasOf(data.goalAreas), [data.goalAreas]);
  const weights = useMemo(() => Object.values(data.weights), [data.weights]);
  const goals = useMemo(() => Object.values(data.goals).map((g) => withLive(g, weights, data.loans)).sort(byOrder(areas)), [data.goals, weights, data.loans, areas]);
  const habits = goals.filter((g) => g.kind === 'habit');
  const xp = xpOf(goals, Object.values(data.wins), data.habitDays);
  const level = beltOf(xp);
  const monday = mondayOf(today);
  const ids = data.habitDays[today]?.ids ?? [];

  const tick = (id: string, title: string, target: number) => {
    const on = ids.includes(id), next = on ? ids.filter((x) => x !== id) : [...ids, id];
    put('habitDays', today, next.length ? { date: today, ids: next } : null);
    if (on) return;
    const n = weekCount({ ...data.habitDays, [today]: { date: today, ids: next } }, id, monday);
    if (n === target) celebrate(`${title}: done for the week!`);
    else if (habits.every((h) => next.includes(h.id))) celebrate('Every habit ticked today!');
    else celebrate(`+${XP.tick} XP`);
  };

  return (
    <section className="card home-y27 h-y27" style={{ '--belt': level.belt.color } as CSSProperties}>
      <div className="card-title"><h2>🎯 2027</h2><More to="/2027">Goals</More></div>
      <div className="home-belt">
        <BeltKnot color={level.belt.color} size={58} />
        <div className="grow">
          <div className="home-belt-name">{level.belt.name} belt</div>
          <div className="small muted">{xp} XP{level.next ? ` · ${level.toNext} to ${level.next.name}` : ' · top of the dojo'}</div>
          <div className="bar-outer y27-xpbar"><div className="bar-inner" style={{ width: `${Math.round(level.pct * 100)}%` }} /></div>
        </div>
      </div>
      <div className="home-sub">Today's habits</div>
      {habits.length === 0 && <div className="empty">No weekly habits yet. Add them on the <Link to="/2027">2027 page</Link>.</div>}
      {habits.map((h) => {
        const on = ids.includes(h.id), target = h.target ?? 7, n = weekCount(data.habitDays, h.id, monday);
        return (
          <button key={h.id} className="home-habit" onClick={() => tick(h.id, h.title, target)} aria-pressed={on}>
            <span className={`y27-day today ${on ? 'on' : ''}`} />
            <span className="grow">
              <span className="home-habit-name">{h.title}</span>
              <small className={n >= target ? 'met' : ''}>{n >= target ? 'Done for the week ✓' : `${n} of ${target} this week`}</small>
            </span>
          </button>
        );
      })}
      <button className="btn small home-win" onClick={onWin}>🏆 Log a win</button>
    </section>
  );
}

/** One London place not done yet, a different one each day (starred ones first). "Another" shuffles. */
function PlaceIdea({ today }: { today: string }) {
  const { data } = useStore();
  const [skip, setSkip] = useState(0);
  const pool = useMemo(() => {
    const open = Object.values(data.places).filter((p) => p.list === 'london' && !p.done).sort((a, b) => a.id.localeCompare(b.id));
    const favs = open.filter((p) => p.fav);
    return favs.length >= 3 ? favs : open;
  }, [data.places]);
  if (!pool.length) return <Card className="h-idea" title="Something to try" action={<More to="/places">Places</More>}><div className="empty">Add London places to get an idea here every day.</div></Card>;
  const seed = Number(today.replace(/-/g, '')) % 9973;
  const p = pool[(seed * 31 + skip) % pool.length];
  const cat = categoryOf('london', p.category);
  const link = safeLink(p.link);
  return (
    <section className={`card home-idea h-idea pl-cat-${p.category}`}>
      <div className="card-title"><h2>Something to try</h2><More to="/places">Places</More></div>
      <div className="home-idea-top"><span className="home-idea-emoji">{cat.emoji}</span><span className="pl-tag">{cat.label}{p.where ? ` · ${p.where}` : ''}</span></div>
      <h3>{p.title}</h3>
      {p.note && <p className="home-idea-note">{p.note}</p>}
      <div className="row home-idea-btns">
        <a className="btn small" href={link ?? mapsUrl(p)} target="_blank" rel="noreferrer">{link ? 'Open ↗' : 'Map ↗'}</a>
        {pool.length > 1 && <button className="btn small" onClick={() => setSkip((s) => s + 1)}>↻ Another</button>}
      </div>
    </section>
  );
}
