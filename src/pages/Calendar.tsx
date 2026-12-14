import { useState } from 'react';
import { Link } from 'react-router-dom';
import Agenda from '../components/Agenda';
import { Card, PageHead } from '../components/ui';
import { rangeDays, useAgenda, useSources } from '../lib/agenda';
import { clearCalendarCache, monthGridStart } from '../lib/calendar';
import { addDays, fmtDay, parseKey, todayKey } from '../lib/dates';
import { useStore } from '../lib/store';
import type { Reminder } from '../lib/types';

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

export default function CalendarPage() {
  const { settings } = useStore();
  const t = todayKey();
  const [ym, setYm] = useState(() => { const d = new Date(); return { y: d.getFullYear(), m: d.getMonth() + 1 }; });
  const [sel, setSel] = useState(t);
  const [bump, setBump] = useState(0);
  const start = monthGridStart(ym.y, ym.m);
  const days = rangeDays(start, 42);
  const { byDay, errors, loading } = useAgenda(start, days[41], 5 * 60_000, bump);
  const sources = useSources();
  const shift = (n: number) => setYm(({ y, m }) => { const d = new Date(y, m - 1 + n, 1); return { y: d.getFullYear(), m: d.getMonth() + 1 }; });
  const feeds = settings.calendars ?? [];
  const upcoming = rangeDays(t, 14);
  const { byDay: upByDay } = useAgenda(t, addDays(t, 13));

  return (
    <>
      <PageHead title="Calendar" sub={loading ? 'Updating…' : undefined}
        action={<button className="btn small" onClick={() => { clearCalendarCache(); setBump((b) => b + 1); }}>↻ Refresh</button>} />
      {!feeds.length && <div className="info-banner">Add your Google and iCloud calendars in <Link to="/settings#calendars">Settings</Link> to see them here.</div>}
      {errors.map((e) => <div key={e.source} className="error-banner">⚠️ {sources[e.source]?.name ?? e.source}: {e.error}</div>)}
      <Card>
        <div className="between" style={{ marginBottom: '0.7rem' }}>
          <button className="icon-btn" onClick={() => shift(-1)} aria-label="Previous month">‹</button>
          <b>{MONTHS[ym.m - 1]} {ym.y}</b>
          <button className="icon-btn" onClick={() => shift(1)} aria-label="Next month">›</button>
        </div>
        <div className="cal-grid">
          {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((d) => <div key={d} className="cal-head">{d}</div>)}
          {days.map((d) => {
            const items = byDay.get(d) ?? [];
            const other = parseKey(d).getMonth() + 1 !== ym.m;
            return (
              <button key={d} className={`cal-cell ${other ? 'other' : ''} ${d === t ? 'today' : ''} ${d === sel ? 'sel' : ''}`} onClick={() => setSel(d)}>
                <span className="n">{parseKey(d).getDate()}</span>
                <span className="cal-dots">{items.slice(0, 6).map((it) => <i key={it.key} className="dot" style={{ background: it.color }} />)}</span>
                {items.slice(0, 3).map((it) => <span key={it.key} className="lbl" title={(it.time ? it.time + ' ' : '') + it.title} style={{ background: it.color + '33', color: 'var(--text)' }}>{it.time ? it.time + ' ' : ''}{it.title}</span>)}
                {items.length > 3 && <span className="lbl faint">+{items.length - 3}</span>}
              </button>
            );
          })}
        </div>
        <div className="legend" style={{ marginTop: '0.8rem' }}>
          {Object.entries(sources).map(([id, s]) => <span key={id}><i className="dot" style={{ background: s.color }} />{s.name}</span>)}
        </div>
      </Card>
      <Card title={fmtDay(sel, { weekday: 'long', day: 'numeric', month: 'long' })}>
        <Agenda days={[sel]} byDay={byDay} />
      </Card>
      <Card title="Next 2 weeks">
        <Agenda days={upcoming} byDay={upByDay} showEmptyDays={false} emptyText="Nothing in the next two weeks" />
      </Card>
      <RemindersCard />
    </>
  );
}

/** Open reminders from the iPhone: the overdue ones and the ones with no date (dated ones are in the calendar above). */
function RemindersCard() {
  const { data } = useStore();
  const t = todayKey();
  const all = Object.values(data.reminders);
  const synced = data.meta.reminders;
  const late = all.filter((r) => r.due && r.due < t).sort((a, b) => a.due!.localeCompare(b.due!));
  const undated = all.filter((r) => !r.due).sort((a, b) => Number(!!b.flagged) - Number(!!a.flagged) || a.list.localeCompare(b.list) || a.title.localeCompare(b.title));
  const ago = synced ? Math.round((Date.now() - synced.at) / 60_000) : null;
  const when = ago === null ? '' : ago < 1 ? 'just now' : ago < 60 ? `${ago} min ago` : ago < 1440 ? `${Math.round(ago / 60)} h ago` : `${Math.round(ago / 1440)} days ago`;
  const row = (r: Reminder) => (
    <div className="list-row" key={r.id}>
      <span className="ico">{r.flagged ? '🚩' : '🔔'}</span>
      <div className="grow" style={{ minWidth: 0 }}>
        <div className="bold ellipsis">{r.title}</div>
        <div className="small muted">{r.list}{r.due ? ` · ${fmtDay(r.due)}` : ''}{r.notes ? ` · ${r.notes}` : ''}</div>
      </div>
    </div>
  );
  return (
    <Card title="Reminders" action={synced ? <span className="small muted">{synced.count} open · synced {when}</span> : undefined}>
      {!synced && <div className="small muted">Your iPhone can send your Reminders here: see <Link to="/settings#shortcuts">Settings → iPhone shortcuts</Link>.</div>}
      {synced && !late.length && !undated.length && <div className="empty">No overdue or undated reminders. Dated ones are in the calendar.</div>}
      {late.length > 0 && <><div className="rem-head">Overdue</div><div className="list">{late.map(row)}</div></>}
      {undated.length > 0 && <><div className="rem-head">No date</div><div className="list">{undated.slice(0, 30).map(row)}</div>{undated.length > 30 && <div className="tiny faint">and {undated.length - 30} more</div>}</>}
      {synced && <p className="tiny faint" style={{ marginTop: '0.6rem' }}>Tick them off in Reminders on your iPhone; they disappear here at the next sync.</p>}
    </Card>
  );
}
