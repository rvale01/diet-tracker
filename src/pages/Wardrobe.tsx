// Wardrobe: three outfits for today's weather, and every item with its wears. Data: garments (photos apart, see src/lib/photos.ts).
// /wardrobe?item=<id> opens one item: the link to write on an NFC tag.
import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Confetti } from '../components/Confetti';
import { Sheet } from '../components/ui';
import { DEFAULT_LOCATION } from '../components/Weather';
import { todayKey, uid } from '../lib/dates';
import { savePhoto, savePhotos, shrink, usePhotos } from '../lib/photos';
import { useStore } from '../lib/store';
import type { Garment, GarmentKind, Occasion } from '../lib/types';
import { COLOURS, daysSince, hexOf, kindOf, KINDS, OCCASIONS, outfitsFor, parseImport, WARMTH, WEAR_MORE_TARGET, wearsInMonth, withWear, type Mode, type Outfit } from '../lib/wardrobe';
import { describe, useWeather } from '../lib/weather';

type PhotoOf = (g: Garment) => string | undefined;
type Show = 'all' | 'more' | 'forgotten' | 'wash';
const MODES: Record<Mode, { title: string; sub: string }> = {
  safe: { title: 'Safe', sub: 'You know this works' },
  fresh: { title: 'Fresh', sub: 'Something you wear less' },
  wild: { title: 'Wildcard', sub: 'A new combination' },
};
const lastText = (g: Garment, day: string) => {
  const d = daysSince(g, day);
  return d === null ? 'Not worn yet' : d <= 0 ? 'Worn today' : d === 1 ? 'Worn yesterday' : `${d} days ago`;
};
const forgotten = (g: Garment, day: string) => { const d = daysSince(g, day); return d === null || d >= 30; };

export default function WardrobePage() {
  const { data, settings, put, putMany } = useStore();
  const [params, setParams] = useSearchParams();
  const [occasion, setOccasion] = useState<Occasion>('casual');
  const [seed, setSeed] = useState(0);
  const [kind, setKind] = useState<'all' | GarmentKind>('all');
  const [show, setShow] = useState<Show>('all');
  const [editing, setEditing] = useState<Garment | 'new' | null>(null);
  const [fx, setFx] = useState<number | null>(null);
  const [importing, setImporting] = useState<string | null>(null);
  const day = todayKey();
  const { weather } = useWeather(settings.weather ?? DEFAULT_LOCATION);
  const temp = weather ? Math.round(weather.daily[0].max) : 14;
  const rain = weather?.daily[0].rain ?? 0;

  const all = useMemo(() => Object.values(data.garments).sort((a, b) => Number(!!b.fav) - Number(!!a.fav) || b.createdAt - a.createdAt), [data.garments]);
  const photo = usePhotos(all);
  // Chosen as if nothing had been worn yet today, so tapping "Wear this" doesn't reshuffle the ideas.
  const outfits = useMemo(() => outfitsFor(all.map((g) => withWear(g, day, false)), { day, occasion, temp, rain, seed })
    .map((o) => ({ ...o, items: o.items.map((g) => data.garments[g.id] ?? g) })), [all, data.garments, day, occasion, temp, rain, seed]);
  const wornToday = all.filter((g) => g.wears.includes(day));
  const open = params.get('item') ? data.garments[params.get('item')!] : undefined;
  const openItem = (g: Garment | null) => setParams(g ? { item: g.id } : {}, { replace: true });
  useEffect(() => { if (!fx) return; const x = setTimeout(() => setFx(null), 1800); return () => clearTimeout(x); }, [fx]);

  const wear = (items: Garment[], on = true) => {
    putMany(items.map((g) => ({ col: 'garments' as const, id: g.id, value: withWear(g, day, on) })));
    if (on) setFx(Date.now());
  };
  /** Adds a file's items. One with a name already here only gets the photo: if it has none, or if the file says to replace them. */
  const importFile = async (file?: File) => {
    if (!file) return;
    setImporting('Importing…');
    try {
      const at = Date.now();
      const writes: { col: 'garments'; id: string; value: Garment }[] = [];
      const photos: { id: string; photoAt: number; photo: string }[] = [];
      const byName = new Map(all.map((g) => [g.name.trim().toLowerCase(), g]));
      let added = 0, pictures = 0;
      const { items, replacePhotos } = parseImport(await readText(file));
      items.forEach(({ garment, photo: p }, i) => {
        const key = garment.name.toLowerCase(), old = byName.get(key);
        if (old && (!p || (old.photoAt && !replacePhotos))) return;
        const g: Garment = { ...(old ?? { ...garment, id: `${uid()}${i}`, wears: [], createdAt: at - i }), ...(p ? { photoAt: at } : {}) };
        byName.set(key, g);
        writes.push({ col: 'garments', id: g.id, value: g });
        if (p) photos.push({ id: g.id, photoAt: at, photo: p });
        if (old) pictures++; else added++;
      });
      await savePhotos(photos);
      putMany(writes);
      setImporting(writes.length ? `${[added && `Added ${added} item${added === 1 ? '' : 's'}`, pictures && `Updated ${pictures} photo${pictures === 1 ? '' : 's'}`].filter(Boolean).join('. ')} ✓` : 'Everything in that file was already here.');
    } catch (e) { setImporting(e instanceof Error ? `⚠️ ${e.message}` : '⚠️ That file could not be imported.'); }
  };
  const shown = all.filter((g) => (kind === 'all' || g.kind === kind)
    && (show === 'all' || (show === 'more' ? !!g.wearMore : show === 'wash' ? !!g.wash : forgotten(g, day))));

  return (
    <div className="pl wd">
      <div className="wd-head">
        <div><h1>Wardrobe</h1><p className="muted">{weather ? `${describe(weather.daily[0].code).icon} Up to ${temp}° today, ${rain}% chance of rain` : 'Checking the weather…'}</p></div>
        <div className="wd-btns">
          <label className="btn wd-import">Import<input type="file" accept=".json,application/json" disabled={importing === 'Importing…'} onChange={(e) => { importFile(e.target.files?.[0]); e.target.value = ''; }} /></label>
          <button className="btn primary" onClick={() => setEditing('new')}>＋ Add</button>
        </div>
      </div>
      {importing && <div className="wd-worn" role="status">{importing}</div>}

      {all.length === 0 ? (
        <div className="card wd-empty">
          <div className="wd-empty-ico">👗</div>
          <h2>Start with 20 things you wear a lot</h2>
          <p className="muted">Send Claude photos of your clothes and it will list them here, or tap ＋ Add. With a top, a bottom and shoes, outfit ideas start.</p>
        </div>
      ) : (
        <>
          <section className="wd-today">
            <div className="between wrap">
              <h2>What to wear today</h2>
              <button className="btn small" onClick={() => setSeed(seed + 1)} disabled={!outfits.length}>🎲 Other ideas</button>
            </div>
            <div className="pl-chips" role="group" aria-label="Occasion">
              {OCCASIONS.map((o) => <button key={o.id} className={occasion === o.id ? 'on' : ''} aria-pressed={occasion === o.id} onClick={() => setOccasion(o.id)}>{o.emoji} {o.label}</button>)}
            </div>
            {wornToday.length > 0 && <div className="wd-worn">✓ Wearing today: {wornToday.map((g) => g.name).join(', ')}</div>}
            {outfits.length ? (
              <div className="wd-outfits">{outfits.map((o) => <OutfitCard key={o.mode} o={o} photo={photo} worn={o.items.every((g) => g.wears.includes(day))} onWear={(on) => wear(o.items, on)} onOpen={openItem} />)}</div>
            ) : <div className="card empty">Not enough clean clothes for this yet. It needs a dress, or a top and a bottom, marked for this occasion.</div>}
          </section>

          <section className="stack">
            <h2>Everything <span className="muted small">{all.length}</span></h2>
            <div className="pl-filters">
              <div className="pl-chips" role="group" aria-label="Type">
                <button className={kind === 'all' ? 'on' : ''} onClick={() => setKind('all')}>All</button>
                {KINDS.map((k) => { const n = all.filter((g) => g.kind === k.id).length; return n ? <button key={k.id} className={kind === k.id ? 'on' : ''} onClick={() => setKind(k.id)}>{k.emoji} {k.label} <span>{n}</span></button> : null; })}
              </div>
              <div className="pl-seg" role="group" aria-label="Show">
                {([['all', 'All'], ['more', 'Wear more'], ['forgotten', 'Forgotten'], ['wash', 'Wash']] as [Show, string][]).map(([id, t]) => <button key={id} className={show === id ? 'on' : ''} onClick={() => setShow(id)}>{t}</button>)}
              </div>
            </div>
            {shown.length === 0 && <div className="card empty">{show === 'wash' ? 'Nothing in the wash.' : show === 'more' ? 'Open an item and tap "Wear more" to see it here.' : 'Nothing here.'}</div>}
            <div className="wd-grid">
              {shown.map((g) => (
                <button key={g.id} className={`wd-item ${g.wash ? 'wash' : ''}`} onClick={() => openItem(g)}>
                  <Picture g={g} src={photo(g)} />
                  <span className="wd-name">{g.fav ? '★ ' : ''}{g.name}</span>
                  <span className="tiny muted">{g.wash ? '🧺 In the wash' : lastText(g, day)}</span>
                  {g.wearMore && <span className="wd-more">Wear more {Math.min(wearsInMonth(g, day), WEAR_MORE_TARGET)}/{WEAR_MORE_TARGET}</span>}
                </button>
              ))}
            </div>
          </section>
        </>
      )}

      {open && !editing && (
        <Sheet title={open.name} onClose={() => openItem(null)}>
          <div className="stack">
            <div className="wd-open"><Picture g={open} src={photo(open)} /></div>
            <div className="wd-stats">
              <div><b>{open.wears.length}</b><span>wears</span></div>
              <div><b>{wearsInMonth(open, day)}</b><span>this month</span></div>
              <div><b>{daysSince(open, day) ?? '–'}</b><span>days since</span></div>
            </div>
            <div className="muted small">{kindOf(open.kind).label} · {open.colour} · {WARMTH[open.warmth]} · {open.occasions.map((o) => OCCASIONS.find((x) => x.id === o)?.label).join(', ')}{open.note ? ` · ${open.note}` : ''}</div>
            <button className="btn primary" onClick={() => wear([open], !open.wears.includes(day))}>{open.wears.includes(day) ? '✓ Worn today (undo)' : 'Wearing it today'}</button>
            <div className="wd-toggles">
              <button className={`btn ${open.wearMore ? 'on' : ''}`} aria-pressed={!!open.wearMore} onClick={() => put('garments', open.id, { ...open, wearMore: !open.wearMore })}>🎯 Wear more</button>
              <button className={`btn ${open.wash ? 'on' : ''}`} aria-pressed={!!open.wash} onClick={() => put('garments', open.id, { ...open, wash: !open.wash })}>🧺 In the wash</button>
              <button className={`btn ${open.fav ? 'on' : ''}`} aria-pressed={!!open.fav} onClick={() => put('garments', open.id, { ...open, fav: !open.fav })}>★ Favourite</button>
              <button className="btn" onClick={() => setEditing(open)}>Edit or add photo</button>
            </div>
            <div className="field"><label htmlFor="wd-nfc">Link for an NFC tag</label><input id="wd-nfc" readOnly value={`${location.origin}/wardrobe?item=${open.id}`} onFocus={(e) => e.target.select()} /></div>
          </div>
        </Sheet>
      )}
      {editing && <GarmentForm garment={editing === 'new' ? null : editing} current={editing === 'new' ? undefined : photo(editing)} onClose={() => setEditing(null)} onDeleted={() => { setEditing(null); openItem(null); }} />}
      {fx && <Confetti key={fx} text="Looking good ✓" />}
    </div>
  );
}

const readText = (file: File) => new Promise<string>((ok, no) => {
  const r = new FileReader();
  r.onload = () => ok(String(r.result)); r.onerror = () => no(new Error('That file could not be read.')); r.readAsText(file);
});

function Picture({ g, src }: { g: Garment; src?: string }) {
  return <span className="wd-pic" style={{ backgroundColor: src ? '#fff' : hexOf(g.colour) }}>{src ? <img src={src} alt="" loading="lazy" /> : <span className="wd-ico">{kindOf(g.kind).emoji}</span>}</span>;
}

function OutfitCard({ o, photo, worn, onWear, onOpen }: { o: Outfit; photo: PhotoOf; worn: boolean; onWear: (on: boolean) => void; onOpen: (g: Garment) => void }) {
  return (
    <article className="card wd-outfit">
      <div><h3>{MODES[o.mode].title}</h3><div className="muted small">{MODES[o.mode].sub}</div></div>
      <div className="wd-pieces">
        {o.items.map((g) => <button key={g.id} onClick={() => onOpen(g)}><Picture g={g} src={photo(g)} /><span>{g.name}</span></button>)}
      </div>
      <button className={`btn ${worn ? '' : 'primary'}`} onClick={() => onWear(!worn)}>{worn ? '✓ Wearing it (undo)' : 'Wear this'}</button>
    </article>
  );
}

function GarmentForm({ garment, current, onClose, onDeleted }: { garment: Garment | null; current?: string; onClose: () => void; onDeleted: () => void }) {
  const { data, put, putMany } = useStore();
  const [name, setName] = useState(garment?.name ?? '');
  const [kind, setKind] = useState<GarmentKind>(garment?.kind ?? 'top');
  const [colour, setColour] = useState(garment?.colour ?? 'black');
  const [warmth, setWarmth] = useState<1 | 2 | 3>(garment?.warmth ?? 2);
  const [occasions, setOccasions] = useState<Occasion[]>(garment?.occasions ?? ['casual']);
  const [note, setNote] = useState(garment?.note ?? '');
  const [picture, setPicture] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const choose = async (file?: File) => {
    if (!file) return;
    setError(null);
    try { setPicture(await shrink(file)); } catch (e) { setError(e instanceof Error ? e.message : 'That picture could not be used.'); }
  };
  const save = async (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !occasions.length || busy) return;
    const id = garment?.id ?? uid();
    let photoAt = garment?.photoAt;
    setBusy(true);
    try {
      if (picture) { photoAt = Date.now(); await savePhoto(id, photoAt, picture); }
      const base = data.garments[id] ?? { id, wears: [], createdAt: Date.now() };
      put('garments', id, { ...base, name: name.trim(), kind, colour, warmth, occasions, note: note.trim() || undefined, photoAt });
      onClose();
    } catch (err) { setError(err instanceof Error ? err.message : 'Could not save the photo.'); setBusy(false); }
  };
  const remove = () => {
    if (!garment || !confirm(`Delete "${garment.name}" and its wear history?`)) return;
    putMany([{ col: 'garments', id: garment.id, value: null }]);
    savePhoto(garment.id, 0, null).catch(() => { /* an orphan photo is harmless */ });
    onDeleted();
  };
  const preview = picture ?? current;
  return (
    <Sheet title={garment ? 'Edit item' : 'Add an item'} onClose={onClose}>
      <form className="stack" onSubmit={save}>
        <label className="wd-upload">
          {preview ? <img src={preview} alt="The item" /> : <span className="wd-ico">📷</span>}
          <span>{preview ? 'Change photo' : 'Add a photo'}</span>
          <input type="file" accept="image/*" onChange={(e) => choose(e.target.files?.[0])} />
        </label>
        <div className="field"><label htmlFor="wd-name">Name</label><input id="wd-name" maxLength={80} value={name} onChange={(e) => setName(e.target.value)} placeholder="Black wool blazer" /></div>
        <div className="form-grid">
          <div className="field"><label htmlFor="wd-kind">Type</label><select id="wd-kind" value={kind} onChange={(e) => setKind(e.target.value as GarmentKind)}>{KINDS.map((k) => <option key={k.id} value={k.id}>{k.emoji} {k.label}</option>)}</select></div>
          <div className="field"><label htmlFor="wd-warm">Warmth</label><select id="wd-warm" value={warmth} onChange={(e) => setWarmth(Number(e.target.value) as 1 | 2 | 3)}>{[1, 2, 3].map((w) => <option key={w} value={w}>{WARMTH[w]}</option>)}</select></div>
        </div>
        <div className="field"><label>Colour: {colour}</label>
          <div className="wd-colours">{COLOURS.map((c) => <button type="button" key={c.id} className={colour === c.id ? 'on' : ''} style={{ background: c.id === 'multi' ? 'linear-gradient(135deg,#f472b6,#facc15,#2dd4bf)' : c.hex }} aria-label={c.id} aria-pressed={colour === c.id} onClick={() => setColour(c.id)} />)}</div></div>
        <div className="field"><label>Good for</label>
          <div className="pl-chips wd-occ">{OCCASIONS.map((o) => { const on = occasions.includes(o.id); return <button type="button" key={o.id} className={on ? 'on' : ''} aria-pressed={on} onClick={() => setOccasions(on ? occasions.filter((x) => x !== o.id) : [...occasions, o.id])}>{o.emoji} {o.label}</button>; })}</div></div>
        <div className="field"><label htmlFor="wd-note">Note</label><input id="wd-note" maxLength={300} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Fabric, brand, fit…" /></div>
        {error && <div className="error-banner">{error}</div>}
        <button className="btn primary" disabled={!name.trim() || !occasions.length || busy}>{busy ? 'Saving…' : garment ? 'Save' : 'Add'}</button>
        {garment && <button type="button" className="btn danger" onClick={remove}>Delete</button>}
      </form>
    </Sheet>
  );
}
