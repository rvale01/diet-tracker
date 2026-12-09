import { useMemo, useState } from 'react';
import { Link, Navigate, useParams } from 'react-router-dom';
import { fmtDur, Quests, TrainingTimer } from '../components/Diet';
import { Card, PageHead } from '../components/ui';
import WeightChart from '../components/WeightChart';
import { addDays, fmtDay, fmtTime, keyOf, todayKey } from '../lib/dates';
import {
  ACTS, ARCHIVED, bestStreak, clampDay, CURRENT, dateOfDay, dayNumOf, dayNums, endKey, inRound, maxScore, phraseFor, type Round,
  roundById, scoreOf, SLEEP_GOAL, streak, todayNum, trainedInWeek, weekCount, weekOf, weekRange, WEEKLY_TRAINING,
} from '../lib/diet';
import { useStore } from '../lib/store';
import type { Data } from '../lib/types';

function WeightCard() {
  const { data, put } = useStore();
  const [kg, setKg] = useState('');
  const [date, setDate] = useState(todayKey());
  const weights = Object.values(data.weights);
  const sorted = [...weights].sort((a, b) => a.date.localeCompare(b.date));
  const first = sorted[0], last = sorted[sorted.length - 1];
  const diff = first && last && first !== last ? Math.round((last.kg - first.kg) * 10) / 10 : null;
  const add = (e: React.FormEvent) => {
    e.preventDefault();
    const v = parseFloat(kg.replace(',', '.'));
    if (!v || v < 20 || v > 400) return;
    put('weights', date, { date, kg: Math.round(v * 10) / 10 });
    setKg('');
  };
  return (
    <Card title="Weight" action={diff !== null && <span className={`chip ${diff < 0 ? 'green' : diff > 0 ? 'orange' : ''}`}>{diff > 0 ? '+' : ''}{diff} kg since {fmtDay(first.date, { day: 'numeric', month: 'short' })}</span>}>
      <div className="stack">
        <WeightChart weights={weights} />
        <form className="row" onSubmit={add}>
          <input type="number" step="0.1" inputMode="decimal" placeholder="kg" value={kg} onChange={(e) => setKg(e.target.value)} aria-label="Weight in kg" />
          <input type="date" value={date} max={todayKey()} onChange={(e) => setDate(e.target.value)} aria-label="Date" />
          <button className="btn primary" disabled={!kg}>Log</button>
        </form>
        {sorted.length > 0 && (
          <details>
            <summary className="small muted" style={{ cursor: 'pointer' }}>All weigh-ins ({sorted.length})</summary>
            <div className="list">
              {[...sorted].reverse().map((w) => (
                <div className="list-row" key={w.date}>
                  <span className="grow">{fmtDay(w.date)}</span><b className="num">{w.kg} kg</b>
                  <button className="icon-btn" onClick={() => put('weights', w.date, null)} aria-label="Delete weigh-in">✕</button>
                </div>
              ))}
            </div>
          </details>
        )}
      </div>
    </Card>
  );
}

const short = (k: string) => fmtDay(k, { day: 'numeric', month: 'short' });
const rangeText = (r: Round, year = false) => `${short(r.start)} → ${year ? fmtDay(endKey(r), { day: 'numeric', month: 'short', year: 'numeric' }) : short(endKey(r))}`;
const subText = (r: Round, year = false) => [r.label, r.name !== r.label && r.name, rangeText(r, year)].filter(Boolean).join(' · ');

/** Everything a round's pages need, worked out from the shared day data. */
function useRoundStats(r: Round, data: Data) {
  return useMemo(() => {
    const sessions = Object.values(data.sessions).filter((s) => inRound(r, keyOf(new Date(s.start))));
    const days = dayNums(r).map((n) => data.dietDays[dateOfDay(r, n)]).filter(Boolean);
    const avg = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null);
    const water = avg(days.map((d) => d!.water ?? 0).filter((x) => x > 0));
    const sleep = avg(days.map((d) => d!.sleep ?? 0).filter((x) => x > 0));
    const perfect = dayNums(r).filter((n) => scoreOf(r, data.dietDays[dateOfDay(r, n)], n) === maxScore(r, n)).length;
    const ticked = dayNums(r).reduce((x, n) => x + scoreOf(r, data.dietDays[dateOfDay(r, n)], n), 0);
    const possible = dayNums(r).reduce((x, n) => x + maxScore(r, n), 0);
    const totalMs = sessions.reduce((x, s) => x + s.end - s.start, 0);
    return { sessions, water, sleep, perfect, ticked, possible, totalMs };
  }, [r, data.sessions, data.dietDays]);
}

function Journey({ r, t, selected, onSelect }: { r: Round; t: number; selected: number; onSelect: (n: number) => void }) {
  const { data } = useStore();
  return (
    <div className="day-grid">
      {dayNums(r).map((n) => {
        const s = scoreOf(r, data.dietDays[dateOfDay(r, n)], n);
        const cls = n > t ? 'future' : s === maxScore(r, n) ? 'perfect' : s > 0 ? 'partial' : n < t ? 'missed' : 'empty';
        return (
          <button key={n} className={`day-dot ${cls} ${n === t ? 'today' : ''} ${n === selected ? 'selected' : ''}`} disabled={n > t}
            onClick={() => onSelect(n)} title={fmtDay(dateOfDay(r, n))}>{n === r.days ? '🏆' : n}</button>
        );
      })}
    </div>
  );
}

function PastRounds() {
  const { data } = useStore();
  return (
    <Card title="Past rounds">
      <div className="list">
        {ARCHIVED.map((r) => {
          const perfect = dayNums(r).filter((n) => scoreOf(r, data.dietDays[dateOfDay(r, n)], n) === maxScore(r, n)).length;
          return (
            <Link className="list-row" key={r.id} to={`/health/${r.id}`}>
              <span className="ico">{r.emoji}</span>
              <span className="grow"><b>{r.name}</b><div className="small muted">{r.label} · {rangeText(r, true)}</div></span>
              <span className="chip green">⭐ {perfect}/{r.days}</span>
              <span className="muted">›</span>
            </Link>
          );
        })}
        <a className="list-row" href="/spring-2026/">
          <span className="ico">🌸</span>
          <span className="grow"><b>The Diet Chronicles</b><div className="small muted">Spring 2026 · 6 weeks</div></span>
          <span className="muted">›</span>
        </a>
      </div>
    </Card>
  );
}

export default function HealthPage() {
  const r = CURRENT;
  const { data, put } = useStore();
  const t = todayNum(r);
  const [selected, setSelected] = useState(clampDay(r, t));
  const locked = t < 1;
  const done = Math.min(Math.max(t, 0), r.days);
  const phrase = phraseFor(r, t > r.days ? r.days : t);
  const w = weekOf(r, Math.min(Math.max(selected <= t ? selected : t, 1), r.days));
  const [a, b] = weekRange(r, w);
  const finish = a === r.days;
  const tw = trainedInWeek(r, data.dietDays, w);
  const st = useRoundStats(r, data);
  const weekMs = st.sessions.filter((s) => { const n = dayNumOf(r, keyOf(new Date(s.start))); return n >= a && n <= b; }).reduce((x, s) => x + s.end - s.start, 0);
  const daySessions = Object.values(data.sessions).filter((s) => keyOf(new Date(s.start)) === dateOfDay(r, selected)).sort((x, y) => x.start - y.start);

  return (
    <>
      <PageHead title="Health" sub={subText(r)} />
      <Card className="diet-hero">
        <div className="between" style={{ alignItems: 'flex-start' }}>
          <div>
            <div className="diet-day">{t < 1 ? `T−${1 - t}` : t > r.days ? 'DONE' : `DAY ${t}`}</div>
            <div className="muted bold">{t < 1 ? `${1 - t === 1 ? 'day' : 'days'} to go` : `of ${r.days}`}</div>
          </div>
          <div style={{ fontSize: '2rem' }}>{phrase.emoji}</div>
        </div>
        <p className="phrase" style={{ margin: '0.9rem 0' }}>{phrase.text}</p>
        <div className="between small muted" style={{ marginBottom: '0.4rem' }}><span>Progress</span><span>{Math.round((done / r.days) * 100)}%</span></div>
        <div className="bar-outer"><div className="bar-inner" style={{ width: `${(done / r.days) * 100}%` }} /></div>
      </Card>

      <Card title="The journey" action={<span className="tiny faint">{locked ? `Starts ${fmtDay(r.start)}` : 'Tap a day to edit'}</span>}>
        <Journey r={r} t={t} selected={selected} onSelect={setSelected} />
      </Card>

      <Card title={selected === t ? 'Today’s quests' : `Day ${selected} quests`}>
        {locked && <div className="info-banner small" style={{ marginBottom: '0.8rem' }}>🔒 Quests unlock on {fmtDay(r.start, { weekday: 'long', day: 'numeric', month: 'long' })}.</div>}
        <Quests round={r} n={selected} locked={locked} />
      </Card>

      <div className="grid-2">
        <Card title="Training timer"><TrainingTimer />
          {daySessions.length > 0 && (
            <div className="list" style={{ marginTop: '0.8rem' }}>
              {daySessions.map((s) => (
                <div className="list-row" key={s.id}>
                  <span className="grow">{ACTS[s.act] ?? s.act}</span><span className="muted small">{fmtTime(s.start)}</span>
                  <b style={{ color: 'var(--pink)' }}>{fmtDur(s.end - s.start)}</b>
                  <button className="icon-btn" onClick={() => confirm('Delete this session?') && put('sessions', s.id, null)} aria-label="Delete session">✕</button>
                </div>
              ))}
            </div>
          )}
        </Card>
        <Card title={finish ? 'Finish line' : `Week ${w}`} action={<b style={{ color: 'var(--pink)' }}>{fmtDur(weekMs)}</b>}>
          <div className="row"><span className="bold" style={{ width: '4.5rem' }}>🏋️ Gym</span>
            <div className="pips">{Array.from({ length: Math.max(WEEKLY_TRAINING, tw.trained) }, (_, i) => <i key={i} className={`pip ${i < tw.trained ? 'on' : ''} ${i >= WEEKLY_TRAINING ? 'bonus' : ''}`} />)}</div>
            <span className="muted">{tw.trained}/{WEEKLY_TRAINING}</span>
          </div>
          <div className="small muted" style={{ marginTop: '0.5rem' }}>{tw.trained ? `🏋️ ${tw.gym} gym · 🥋 ${tw.karate} karate` : 'Karate counts as a gym session 🥋'}</div>
          <div className="small muted" style={{ marginTop: '0.6rem', fontStyle: 'italic' }}>
            {locked ? `Week 1 starts ${fmtDay(r.start)}. 🗓️` : finish ? 'Last day. Make it count. 🏁' : tw.trained >= 5 ? 'Beast week. Make sure you take a rest day. 🛌' : tw.trained >= WEEKLY_TRAINING ? 'Weekly goal smashed ✅' : `${WEEKLY_TRAINING - tw.trained} session${WEEKLY_TRAINING - tw.trained === 1 ? '' : 's'} left this week.`}
          </div>
        </Card>
      </div>

      <Card>
        <div className="stats">
          <div><div className="stat-num">{streak(r, data.dietDays, 'sugar')}</div><div className="stat-label">🚫🍬 Sugar-free streak</div></div>
          <div><div className="stat-num">{streak(r, data.dietDays, 'gluten')}</div><div className="stat-label">🚫🍞 Gluten-free streak</div></div>
          <div><div className="stat-num">{st.perfect}</div><div className="stat-label">⭐ Perfect days</div></div>
          <div><div className="stat-num">{Math.max(r.days - Math.max(t, 0), 0)}</div><div className="stat-label">⏳ Days to glory</div></div>
          <div><div className="stat-num">{(st.totalMs / 3600000).toFixed(1)}h</div><div className="stat-label">⏱️ Total training</div></div>
          <div><div className="stat-num">{st.water !== null ? (st.water * 0.25).toFixed(1) : '–'}</div><div className="stat-label">💧 Avg water (L)</div></div>
        </div>
      </Card>

      <WeightCard />
      <PastRounds />
    </>
  );
}

/** A finished round, read-only: /health/<round id>. */
export function HealthArchivePage() {
  const { id } = useParams();
  const r = roundById(id);
  const { data } = useStore();
  const [selected, setSelected] = useState(r?.days ?? 1);
  const st = useRoundStats(r ?? CURRENT, data);
  if (!r || r === CURRENT) return <Navigate to="/health" replace />;

  const last = phraseFor(r, r.days);
  const weeks = Array.from({ length: weekCount(r) }, (_, i) => i + 1).filter((w) => weekRange(r, w)[0] !== r.days);
  const weekMs = (w: number) => { const [a, b] = weekRange(r, w); return st.sessions.filter((s) => { const n = dayNumOf(r, keyOf(new Date(s.start))); return n >= a && n <= b; }).reduce((x, s) => x + s.end - s.start, 0); };
  // Weigh-ins from the week before Day 1 to a few days after the last day.
  const weights = Object.values(data.weights).filter((x) => x.date >= addDays(r.start, -7) && x.date <= addDays(endKey(r), 3)).sort((x, y) => x.date.localeCompare(y.date));
  const wFirst = weights[0], wLast = weights[weights.length - 1];
  const wDiff = weights.length > 1 ? Math.round((wLast.kg - wFirst.kg) * 10) / 10 : null;

  return (
    <>
      <PageHead title={r.name} sub={`${r.label} · ${rangeText(r, true)}`} action={<Link to="/health" className="btn small">← Health</Link>} />
      <Card className="diet-hero">
        <div className="between" style={{ alignItems: 'flex-start' }}>
          <div>
            <div className="diet-day">DONE</div>
            <div className="muted bold">{r.days} days · archived</div>
          </div>
          <div style={{ fontSize: '2rem' }}>{last.emoji}</div>
        </div>
        <p className="phrase" style={{ margin: '0.9rem 0' }}>{last.text}</p>
        <div className="between small muted" style={{ marginBottom: '0.4rem' }}><span>Quests ticked</span><span>{st.ticked}/{st.possible}</span></div>
        <div className="bar-outer"><div className="bar-inner" style={{ width: `${(st.ticked / Math.max(st.possible, 1)) * 100}%` }} /></div>
      </Card>

      <Card title="The journey" action={<span className="tiny faint">Tap a day to look back</span>}>
        <Journey r={r} t={r.days + 1} selected={selected} onSelect={setSelected} />
      </Card>

      <Card title={`Day ${selected}`} action={<span className="chip">🔒 Read-only</span>}>
        <Quests round={r} n={selected} readOnly />
      </Card>

      <div className="grid-2">
        <Card title="Training" action={<b style={{ color: 'var(--pink)' }}>{fmtDur(st.totalMs)}</b>}>
          <div className="stack" style={{ gap: '0.5rem' }}>
            {weeks.map((w) => {
              const tw = trainedInWeek(r, data.dietDays, w);
              return (
                <div className="row" key={w}><span className="bold" style={{ width: '4.5rem' }}>Week {w}</span>
                  <div className="pips">{Array.from({ length: Math.max(WEEKLY_TRAINING, tw.trained) }, (_, i) => <i key={i} className={`pip ${i < tw.trained ? 'on' : ''} ${i >= WEEKLY_TRAINING ? 'bonus' : ''}`} />)}</div>
                  <span className="muted small">{tw.trained}/{WEEKLY_TRAINING} · {fmtDur(weekMs(w))}</span>
                </div>
              );
            })}
            <div className="small muted">{st.sessions.length} timed session{st.sessions.length === 1 ? '' : 's'} · karate counts as gym 🥋</div>
          </div>
        </Card>
        <Card title="Weight" action={wDiff !== null && <span className={`chip ${wDiff < 0 ? 'green' : wDiff > 0 ? 'orange' : ''}`}>{wDiff > 0 ? '+' : ''}{wDiff} kg</span>}>
          {weights.length ? (
            <div className="stack">
              <WeightChart weights={weights} />
              {wDiff !== null && <div className="small muted">{wFirst.kg} kg on {short(wFirst.date)} → {wLast.kg} kg on {short(wLast.date)}</div>}
            </div>
          ) : <div className="empty">No weigh-ins during this round.</div>}
        </Card>
      </div>

      <Card>
        <div className="stats">
          <div><div className="stat-num">{st.perfect}</div><div className="stat-label">⭐ Perfect days</div></div>
          <div><div className="stat-num">{bestStreak(r, data.dietDays, 'sugar')}</div><div className="stat-label">🚫🍬 Best sugar-free run</div></div>
          <div><div className="stat-num">{bestStreak(r, data.dietDays, 'gluten')}</div><div className="stat-label">🚫🍞 Best gluten-free run</div></div>
          <div><div className="stat-num">{(st.totalMs / 3600000).toFixed(1)}h</div><div className="stat-label">⏱️ Total training</div></div>
          <div><div className="stat-num">{st.water !== null ? (st.water * 0.25).toFixed(1) : '–'}</div><div className="stat-label">💧 Avg water (L)</div></div>
          <div><div className="stat-num" style={st.sleep !== null && st.sleep >= SLEEP_GOAL ? { color: 'var(--green)' } : undefined}>{st.sleep !== null ? st.sleep.toFixed(1) : '–'}</div><div className="stat-label">😴 Avg sleep (h)</div></div>
        </div>
      </Card>
    </>
  );
}
