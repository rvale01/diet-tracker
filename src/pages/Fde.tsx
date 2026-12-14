// /fde: the FDE (forward deployed engineer) path, one stage a quarter of 2027 (content in src/lib/fde.ts).
// Ticks live in the `learn` collection. Finishing a stage ticks the 2027 goal that names it and adds its win.
import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Confetti } from '../components/Confetti';
import { FdeArt } from '../components/FdeArt';
import { todayKey } from '../lib/dates';
import { ALL_STEPS, goalForStage, STAGES, stageDone, stageNow, type Stage } from '../lib/fde';
import { autoWin, autoWinId } from '../lib/goals';
import { useStore } from '../lib/store';
import type { LearnStep } from '../lib/types';

export default function FdePage() {
  const { data, putMany } = useStore();
  const learn = data.learn;
  const t = todayKey();
  const now = stageNow(t);
  const goals = useMemo(() => Object.values(data.goals), [data.goals]);
  const [open, setOpen] = useState<number[]>(() => [now]);
  const [fx, setFx] = useState<{ id: number; text: string } | null>(null);
  useEffect(() => { if (!fx) return; const x = setTimeout(() => setFx(null), 1900); return () => clearTimeout(x); }, [fx]);

  const done = ALL_STEPS.filter((s) => learn[s.id]?.done).length;
  const progress = STAGES.map((s) => stageDone(s, learn) / s.steps.length);
  // Next up: the first step not done, from the current stage on (or any earlier one left behind).
  const next = ALL_STEPS.find((s) => s.stage >= now && !learn[s.id]?.done) ?? ALL_STEPS.find((s) => !learn[s.id]?.done) ?? null;

  const toggle = (id: string) => {
    const step = ALL_STEPS.find((s) => s.id === id)!;
    const was = !!learn[id]?.done;
    const writes: Parameters<typeof putMany>[0] = [{ col: 'learn', id, value: was ? null : { done: true, doneAt: t } }];
    const stage = STAGES[step.stage - 1];
    const left = stage.steps.filter((s) => s.id !== id && !learn[s.id]?.done).length;
    if (!was && left === 0) {
      // The stage is done: tick its goal on the 2027 page, with its win.
      const g = goalForStage(stage.n, goals);
      if (g && !g.done && g.kind === 'tick') {
        const ticked = { ...g, done: true, doneAt: t };
        writes.push({ col: 'goals', id: g.id, value: ticked }, { col: 'wins', id: autoWinId(g.id), value: autoWin(ticked, t, Date.now()) });
      }
      setFx({ id: Date.now(), text: `Q${stage.n} done! ${stage.emoji}` });
      if (stage.n < 4) setOpen((o) => [...new Set([...o, stage.n + 1])]);
    } else if (!was) setFx({ id: Date.now(), text: `✓ ${step.title}` });
    putMany(writes);
  };

  return (
    <div className="fd">
      <section className="fd-hero">
        <FdeArt progress={progress} now={now} />
        <div className="fd-hero-in">
          <span className="fd-kicker">FDE path · {t < '2027-01-01' ? 'starts January' : '2027'}</span>
          <h1>From front-end to forward deployed</h1>
          <p>Four stages, one a quarter, each ending in something you can show.</p>
          <div className="fd-stats">
            <div><b className="num">{done}/{ALL_STEPS.length}</b><span>steps done</span></div>
            <div><b>Q{now}</b><span>{STAGES[now - 1].title.toLowerCase()}</span></div>
          </div>
          {next && (
            <div className="fd-next">
              <span className="fd-label">Next up</span>
              <b>{next.title}</b>
              <button className="btn small primary" onClick={() => toggle(next.id)}>Done ✓</button>
            </div>
          )}
          {!next && <div className="fd-next"><b>Every step is done. Go get that role. 🚀</b></div>}
        </div>
      </section>

      {STAGES.map((s) => (
        <StageCard key={s.n} s={s} now={now} open={open.includes(s.n)} onOpen={() => setOpen((o) => (o.includes(s.n) ? o.filter((x) => x !== s.n) : [...o, s.n]))}
          learn={learn} goal={goalForStage(s.n, goals)} onToggle={toggle} />
      ))}
      <p className="tiny faint" style={{ textAlign: 'center' }}>Finishing a stage ticks its goal on the <Link to="/2027">2027 page</Link>. You can also tell Claude “I finished the FastAPI step”.</p>
      {fx && <Confetti key={fx.id} text={fx.text} />}
    </div>
  );
}

function StageCard({ s, now, open, onOpen, learn, goal, onToggle }: {
  s: Stage; now: number; open: boolean; onOpen: () => void; learn: Record<string, LearnStep>;
  goal: ReturnType<typeof goalForStage>; onToggle: (id: string) => void;
}) {
  const n = stageDone(s, learn), total = s.steps.length, complete = n === total;
  return (
    <article className={`fd-stage ${complete ? 'done' : ''} ${s.n === now ? 'now' : ''}`}>
      <button className="fd-stage-top" onClick={onOpen} aria-expanded={open}>
        <span className="fd-emoji" aria-hidden="true">{s.emoji}</span>
        <div className="grow" style={{ minWidth: 0 }}>
          <div className="fd-q">Q{s.n} · {s.months}{s.n === now && !complete ? <span className="fd-badge">now</span> : null}{complete ? <span className="fd-badge gold">done</span> : null}</div>
          <h2>{s.title}</h2>
          <div className="bar-outer"><div className="bar-inner" style={{ width: `${(n / total) * 100}%` }} /></div>
        </div>
        <span className="fd-count num">{n}/{total}</span>
        <span className={`fd-chev ${open ? 'open' : ''}`} aria-hidden="true">›</span>
      </button>
      {open && (
        <div className="fd-body">
          <p className="fd-outcome"><span>🎁</span> {s.outcome}</p>
          <ul className="fd-steps">
            {s.steps.map((step) => {
              const on = !!learn[step.id]?.done;
              return (
                <li key={step.id} className={on ? 'on' : ''}>
                  <button className="fd-check" onClick={() => onToggle(step.id)} aria-pressed={on} aria-label={`${on ? 'Untick' : 'Tick'} ${step.title}`}>{on ? '✓' : ''}</button>
                  <div className="grow">
                    <div className="fd-step-title">{step.title}</div>
                    <div className="small muted">{step.detail}</div>
                  </div>
                  {step.link && <a className="fd-link" href={step.link} target="_blank" rel="noreferrer" aria-label={`Open a guide for ${step.title}`}>↗</a>}
                </li>
              );
            })}
          </ul>
          {goal && <div className="tiny faint">Goal: <Link to="/2027">{goal.title}</Link>{goal.done ? ' ✓' : ''}</div>}
        </div>
      )}
    </article>
  );
}
