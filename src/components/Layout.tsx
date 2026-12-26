import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import { useStore } from '../lib/store';
import { Sheet } from './ui';

// The desktop sidebar shows everything. On the phone the bottom bar keeps the `main` ones,
// and the rest sit behind More (which takes the name of the page you're on, when it's one of them).
const LINKS = [
  { to: '/', ico: '🏠', label: 'Today', main: true },
  { to: '/2027', ico: '🎯', label: '2027', main: true },
  { to: '/plan', ico: '🗓️', label: 'Planner' },
  { to: '/fde', ico: '🧭', label: 'FDE path' },
  { to: '/places', ico: '🗺️', label: 'Places' },
  { to: '/wardrobe', ico: '👗', label: 'Wardrobe' },
  { to: '/money', ico: '💷', label: 'Money' },
  { to: '/calendar', ico: '📅', label: 'Calendar', main: true },
  { to: '/health', ico: '🥋', label: 'Health' },
  { to: '/todos', ico: '✅', label: 'To-dos', main: true },
  { to: '/settings', ico: '⚙️', label: 'Settings' },
];
const EXTRAS = LINKS.filter((l) => !l.main);

export default function Layout() {
  const { error } = useStore();
  const { pathname } = useLocation();
  const [more, setMore] = useState(false);
  useEffect(() => setMore(false), [pathname]);
  const here = EXTRAS.find((l) => pathname === l.to || pathname.startsWith(l.to + '/'));
  return (
    <div className="app">
      <nav className="nav">
        <div className="brand"><img src="/icon.svg" alt="" width={28} height={28} style={{ borderRadius: 8 }} />Dashboard</div>
        {LINKS.map((l) => (
          <NavLink key={l.to} to={l.to} end={l.to === '/'} className={l.main ? undefined : 'nav-extra'}><span className="ico">{l.ico}</span>{l.label}</NavLink>
        ))}
        <button className={`nav-more ${here ? 'active' : ''}`} onClick={() => setMore(true)} aria-haspopup="dialog" aria-expanded={more}>
          <span className="ico">{here?.ico ?? '☰'}</span>{here?.label ?? 'More'}
        </button>
      </nav>
      <main className="page">
        {error && <div className="error-banner">⚠️ {error}</div>}
        <Outlet />
      </main>
      {more && (
        <Sheet title="More" onClose={() => setMore(false)}>
          <div className="more-grid">
            {EXTRAS.map((l) => <NavLink key={l.to} to={l.to} className="more-tile"><span className="ico">{l.ico}</span>{l.label}</NavLink>)}
            <Link to="/board" className="more-tile"><span className="ico">🖥️</span>Kitchen board</Link>
          </div>
        </Sheet>
      )}
    </div>
  );
}
