import { Fragment, type CSSProperties } from 'react';
import { fmtDay, parseKey, relDay, todayKey } from '../lib/dates';
import type { AgendaItem } from '../lib/agenda';

/** '#60a5fa' -> 'rgba(96,165,250,a)'. rgba, not 8-digit hex, so the old kitchen-frame browsers show it too. */
function tint(hex: string, a: number) {
  let h = hex.replace('#', '');
  if (h.length === 3) h = h.split('').map((c) => c + c).join('');
  const n = parseInt(h.slice(0, 6), 16);
  if (h.length < 6 || isNaN(n)) return `rgba(255,255,255,${a / 3})`;
  return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${a})`;
}

/** One event or bill. All-day items are a tinted strip; timed ones lead with the time. */
export function EventRow({ it }: { it: AgendaItem }) {
  const allDay = it.time === null;
  const style: CSSProperties = { borderLeftColor: it.color };
  if (allDay) style.background = tint(it.color, 0.14);
  const tag = it.span ? `Day ${it.span.n}/${it.span.of}` : it.tag ?? (it.kind !== 'event' ? 'Due' : null);
  return (
    <div className={`ev ${allDay ? 'allday' : ''}`} style={style}
      title={it.span ? `${it.title}: ${fmtDay(it.span.first)} – ${fmtDay(it.span.last)}` : undefined}>
      {!allDay && <div className="time">{it.time}</div>}
      <div className="body">
        <div className="title">{it.title}</div>
        {it.location && <div className="loc ellipsis">📍 {it.location}</div>}
      </div>
      {tag && <span className="tag">{tag}</span>}
    </div>
  );
}

/**
 * Events grouped by day, each day with a date badge on the left.
 * With a single day the badge is left out: the card around it already names the day.
 */
export default function Agenda({ days, byDay, emptyText = 'Nothing planned', showEmptyDays = true }: {
  days: string[]; byDay: Map<string, AgendaItem[]>; emptyText?: string; showEmptyDays?: boolean;
}) {
  const visible = showEmptyDays ? days : days.filter((d) => byDay.get(d)?.length);
  if (!visible.length) return <div className="empty">{emptyText}</div>;

  if (days.length === 1) {
    const items = byDay.get(days[0]) ?? [];
    if (!items.length) return <div className="empty">{emptyText}</div>;
    return <div className="agenda-events">{items.map((it) => <EventRow key={it.key} it={it} />)}</div>;
  }

  const t = todayKey();
  return (
    <div className="agenda">
      {visible.map((d, i) => {
        const date = parseKey(d);
        const items = byDay.get(d) ?? [];
        const newMonth = i > 0 && d.slice(0, 7) !== visible[i - 1].slice(0, 7);
        return (
          <Fragment key={d}>
            {newMonth && <div className="agenda-month">{date.toLocaleDateString('en-GB', { month: 'long', year: 'numeric' })}</div>}
            <div className={`agenda-day ${d === t ? 'today' : ''}`}>
              <div className="day-badge" title={relDay(d)}>
                <span className="wd">{d === t ? 'Today' : date.toLocaleDateString('en-GB', { weekday: 'short' })}</span>
                <span className="dn">{date.getDate()}</span>
              </div>
              <div className="agenda-events">
                {items.length ? items.map((it) => <EventRow key={it.key} it={it} />) : <div className="empty">{emptyText}</div>}
              </div>
            </div>
          </Fragment>
        );
      })}
    </div>
  );
}
