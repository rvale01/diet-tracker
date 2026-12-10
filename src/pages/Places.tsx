// Places: things to do in London and places to see in the world, with a tick for each one you've done.
// Data: places (list 'london' | 'world'); starter ideas come from src/lib/places.ts on first load.
import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { Confetti } from '../components/Confetti';
import { LondonArt, WorldArt } from '../components/PlacesArt';
import { Sheet } from '../components/ui';
import { todayKey, uid } from '../lib/dates';
import { categoriesOf, categoryOf, mapsUrl, REGIONS, safeLink, type PlaceList } from '../lib/places';
import { useStore } from '../lib/store';
import type { Place } from '../lib/types';

type Show = 'all' | 'todo' | 'done';
const TAB_KEY = 'pd.placesTab';
const savedTab = (): PlaceList => { try { return localStorage.getItem(TAB_KEY) === 'world' ? 'world' : 'london'; } catch { return 'london'; } };
const byPlace = (a: Place, b: Place) => Number(!!a.done) - Number(!!b.done) || Number(!!b.fav) - Number(!!a.fav) || b.createdAt - a.createdAt;

export default function PlacesPage() {
  const { data, put } = useStore();
  const [tab, setTab] = useState<PlaceList>(savedTab);
  const [cat, setCat] = useState('all');
  const [show, setShow] = useState<Show>('all');
  const [editing, setEditing] = useState<Place | 'new' | null>(null);
  const [pick, setPick] = useState<Place | null>(null);
  const [flash, setFlash] = useState<string | null>(null);
  const [fx, setFx] = useState<{ id: number; text: string } | null>(null);

  const chooseTab = (t: PlaceList) => { setTab(t); setCat('all'); try { localStorage.setItem(TAB_KEY, t); } catch { /* private browsing */ } };
  useEffect(() => { if (!fx) return; const x = setTimeout(() => setFx(null), 1800); return () => clearTimeout(x); }, [fx]);
  useEffect(() => { if (!flash) return; const x = setTimeout(() => setFlash(null), 2600); return () => clearTimeout(x); }, [flash]);

  const all = useMemo(() => Object.values(data.places).filter((p) => p.list === tab), [data.places, tab]);
  const cats = categoriesOf(tab);
  const shown = all.filter((p) => (cat === 'all' || p.category === cat) && (show === 'all' || (show === 'done' ? !!p.done : !p.done)));
  const done = all.filter((p) => p.done);
  const countries = new Set(done.map((p) => p.flag).filter(Boolean)).size;
  const pct = all.length ? Math.round((100 * done.length) / all.length) : 0;

  const groups: { title: string; items: Place[] }[] = tab === 'world'
    ? [...REGIONS, 'Elsewhere'].map((r) => ({ title: r, items: shown.filter((p) => (REGIONS.includes(p.region ?? '') ? p.region : 'Elsewhere') === r).sort(byPlace) }))
    : cat !== 'all'
      ? [{ title: '', items: shown.slice().sort(byPlace) }]
      : [...cats.map((c) => ({ title: `${c.emoji} ${c.label}`, items: shown.filter((p) => p.category === c.id).sort(byPlace) })),
        { title: '📍 Other', items: shown.filter((p) => !cats.some((c) => c.id === p.category)).sort(byPlace) }];

  const toggleDone = (p: Place) => {
    const now = !p.done;
    put('places', p.id, { ...p, done: now, doneAt: now ? todayKey() : null });
    if (now) setFx({ id: Date.now(), text: tab === 'world' ? `${p.flag ?? '🌍'} Been there!` : 'Done it! ✓' });
  };
  const surprise = () => {
    const pool = all.filter((p) => !p.done && (cat === 'all' || p.category === cat));
    if (!pool.length) return;
    let next = pool[Math.floor(Math.random() * pool.length)];
    if (pool.length > 1 && next.id === pick?.id) next = pool[(pool.indexOf(next) + 1) % pool.length];
    setPick(next);
  };
  const goTo = (p: Place) => {
    setPick(null); setShow('all'); setCat('all'); setFlash(p.id);
    setTimeout(() => document.getElementById(`place-${p.id}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 80);
  };

  return (
    <div className="pl">
      <div className="pl-tabs" role="tablist" aria-label="Places">
        <button role="tab" aria-selected={tab === 'london'} className={tab === 'london' ? 'on' : ''} onClick={() => chooseTab('london')}>🇬🇧 London</button>
        <button role="tab" aria-selected={tab === 'world'} className={tab === 'world' ? 'on' : ''} onClick={() => chooseTab('world')}>🌍 The world</button>
      </div>

      <section className={`pl-hero pl-hero-${tab}`}>
        {tab === 'london' ? <LondonArt /> : <WorldArt />}
        <div className="pl-hero-in">
          <h1>{tab === 'london' ? 'London' : 'The world'}</h1>
          <p>{tab === 'london' ? 'Things to do, see and eat in your own city.' : 'Places to see, one trip at a time.'}</p>
          <div className="pl-progress">
            <div className="between small"><b>{done.length} of {all.length} {tab === 'london' ? 'done' : 'visited'}</b><span>{tab === 'world' && countries ? `${countries} countr${countries === 1 ? 'y' : 'ies'}` : `${pct}%`}</span></div>
            <div className="bar-outer"><div className="bar-inner" style={{ width: `${pct}%` }} /></div>
          </div>
          <div className="row pl-hero-btns">
            <button className="btn primary" onClick={surprise} disabled={!all.some((p) => !p.done)}>🎲 Surprise me</button>
            <button className="btn" onClick={() => setEditing('new')}>＋ Add</button>
          </div>
        </div>
      </section>

      <div className="pl-filters">
        <div className="pl-chips" role="group" aria-label="Category">
          <button className={cat === 'all' ? 'on' : ''} onClick={() => setCat('all')}>All <span>{all.length}</span></button>
          {cats.map((c) => {
            const n = all.filter((p) => p.category === c.id).length;
            return n ? <button key={c.id} className={cat === c.id ? 'on' : ''} onClick={() => setCat(c.id)}>{c.emoji} {c.label} <span>{n}</span></button> : null;
          })}
        </div>
        <div className="pl-seg" role="group" aria-label="Show">
          {(['all', 'todo', 'done'] as Show[]).map((s) => (
            <button key={s} className={show === s ? 'on' : ''} onClick={() => setShow(s)}>{s === 'all' ? 'All' : s === 'todo' ? 'To do' : tab === 'london' ? 'Done' : 'Been'}</button>
          ))}
        </div>
      </div>

      {all.length === 0 && <div className="card empty">Nothing here yet. Tap ＋ Add, or ask Claude for ideas.</div>}
      {all.length > 0 && shown.length === 0 && <div className="card empty">{show === 'done' ? 'Nothing ticked off here yet. Soon!' : 'All done here. Time to add more.'}</div>}

      {groups.filter((g) => g.items.length).map((g) => (
        <section key={g.title || 'all'} className="pl-group">
          {g.title && <h2>{g.title} <span className="muted small">{g.items.filter((p) => p.done).length}/{g.items.length}</span></h2>}
          <div className="pl-grid">
            {g.items.map((p) => (
              <PlaceCard key={p.id} p={p} flash={flash === p.id} onDone={() => toggleDone(p)} onFav={() => put('places', p.id, { ...p, fav: !p.fav })} onEdit={() => setEditing(p)} />
            ))}
          </div>
        </section>
      ))}

      {pick && (
        <Sheet title="Your next adventure" onClose={() => setPick(null)}>
          <div className="pl-pick">
            <div className="pl-pick-emoji">{pick.flag ?? categoryOf(pick.list, pick.category).emoji}</div>
            <div className="pl-pick-title">{pick.title}</div>
            {pick.where && <div className="muted">📍 {pick.where}</div>}
            {pick.note && <p>{pick.note}</p>}
          </div>
          <div className="row pl-pick-btns">
            <button className="btn primary grow" onClick={() => goTo(pick)}>Let's do it</button>
            <button className="btn" onClick={surprise}>🎲 Another</button>
            <a className="btn" href={mapsUrl(pick)} target="_blank" rel="noreferrer">Map</a>
          </div>
        </Sheet>
      )}
      {editing && <PlaceForm list={tab} place={editing === 'new' ? null : editing} onClose={() => setEditing(null)} />}
      {fx && <Confetti key={fx.id} text={fx.text} />}
    </div>
  );
}

function PlaceCard({ p, flash, onDone, onFav, onEdit }: { p: Place; flash: boolean; onDone: () => void; onFav: () => void; onEdit: () => void }) {
  const c = categoryOf(p.list, p.category);
  return (
    <article id={`place-${p.id}`} className={`pl-card pl-cat-${p.category} ${p.done ? 'done' : ''} ${flash ? 'flash' : ''}`}>
      <div className="pl-card-top">
        <span className="pl-tag">{p.list === 'world' && p.flag ? `${p.flag} ` : ''}{c.emoji} {c.label}</span>
        <button className={`pl-star ${p.fav ? 'on' : ''}`} onClick={onFav} aria-pressed={!!p.fav} aria-label={p.fav ? 'Unstar' : 'Star'}>★</button>
      </div>
      <h3>{p.title}</h3>
      {p.where && <div className="pl-where">📍 {p.where}</div>}
      {p.note && <p className="pl-note">{p.note}</p>}
      <div className="pl-actions">
        <button className={`pl-done ${p.done ? 'on' : ''}`} onClick={onDone} aria-pressed={!!p.done}>
          {p.done ? (p.list === 'world' ? '✓ Been there' : '✓ Done') : p.list === 'world' ? 'Been there?' : 'Done it?'}
        </button>
        {safeLink(p.link) && <a className="pl-link" href={safeLink(p.link)!} target="_blank" rel="noreferrer">Link ↗</a>}
        <a className="pl-link" href={mapsUrl(p)} target="_blank" rel="noreferrer">Map ↗</a>
        <button className="pl-link" onClick={onEdit}>Edit</button>
      </div>
    </article>
  );
}

function PlaceForm({ list, place, onClose }: { list: PlaceList; place: Place | null; onClose: () => void }) {
  const { put } = useStore();
  const cats = categoriesOf(list);
  const [title, setTitle] = useState(place?.title ?? '');
  const [category, setCategory] = useState(place?.category ?? cats[0].id);
  const [where, setWhere] = useState(place?.where ?? '');
  const [region, setRegion] = useState(place?.region ?? REGIONS[0]);
  const [flag, setFlag] = useState(place?.flag ?? '');
  const [note, setNote] = useState(place?.note ?? '');
  const [link, setLink] = useState(place?.link ?? '');
  const save = (e: FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    const id = place?.id ?? uid();
    const next: Place = {
      ...(place ?? { id, list, createdAt: Date.now() }), id, list: place?.list ?? list, title: title.trim(), category,
      where: where.trim() || undefined, note: note.trim() || undefined, link: safeLink(link) ?? undefined,
      ...(list === 'world' ? { region, flag: flag.trim() || undefined } : {}),
    };
    put('places', id, next);
    onClose();
  };
  return (
    <Sheet title={place ? 'Edit place' : list === 'london' ? 'Add something to do' : 'Add a place to see'} onClose={onClose}>
      <form className="stack" onSubmit={save}>
        <div className="field"><label htmlFor="pl-title">{list === 'london' ? 'What' : 'Place'}</label><input id="pl-title" autoFocus={!place} maxLength={120} value={title} onChange={(e) => setTitle(e.target.value)} placeholder={list === 'london' ? 'Brunch at…' : 'Kyoto'} /></div>
        <div className="form-grid">
          <div className="field"><label htmlFor="pl-cat">Type</label>
            <select id="pl-cat" value={category} onChange={(e) => setCategory(e.target.value)}>{cats.map((c) => <option key={c.id} value={c.id}>{c.emoji} {c.label}</option>)}</select></div>
          <div className="field"><label htmlFor="pl-where">{list === 'london' ? 'Area' : 'Country'}</label><input id="pl-where" maxLength={80} value={where} onChange={(e) => setWhere(e.target.value)} placeholder={list === 'london' ? 'Soho' : 'Japan'} /></div>
        </div>
        {list === 'world' && (
          <div className="form-grid">
            <div className="field"><label htmlFor="pl-region">Region</label>
              <select id="pl-region" value={region} onChange={(e) => setRegion(e.target.value)}>{REGIONS.map((r) => <option key={r}>{r}</option>)}</select></div>
            <div className="field"><label htmlFor="pl-flag">Flag (emoji)</label><input id="pl-flag" maxLength={8} value={flag} onChange={(e) => setFlag(e.target.value)} placeholder="🇯🇵" /></div>
          </div>
        )}
        <div className="field"><label htmlFor="pl-note">Note</label><textarea id="pl-note" rows={2} maxLength={300} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Why, when, who with…" /></div>
        <div className="field"><label htmlFor="pl-link">Link</label><input id="pl-link" type="url" inputMode="url" maxLength={500} value={link} onChange={(e) => setLink(e.target.value)} placeholder="https://…" /></div>
        <button className="btn primary" disabled={!title.trim() || (!!link.trim() && !safeLink(link))}>{place ? 'Save' : 'Add'}</button>
        {place && <button type="button" className="btn danger" onClick={() => { put('places', place.id, null); onClose(); }}>Delete</button>}
      </form>
    </Sheet>
  );
}
