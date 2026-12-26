import { useEffect } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import Layout from './components/Layout';
import { starterBills } from './lib/bills';
import { PLACES_VERSION, starterPlaces } from './lib/places';
import type { Place } from './lib/types';
import { legacyWrites, markMigrated } from './lib/migrate';
import { useStore } from './lib/store';
import BoardPage from './pages/Board';
import CalendarPage from './pages/Calendar';
import GoalsPage from './pages/Goals';
import PlacesPage from './pages/Places';
import WardrobePage from './pages/Wardrobe';
import FdePage from './pages/Fde';
import PlannerPage from './pages/Planner';
import HealthPage, { HealthArchivePage } from './pages/Health';
import LoginPage from './pages/Login';
import MoneyPage from './pages/Money';
import SettingsPage from './pages/Settings';
import TodayPage from './pages/Today';
import TodosPage from './pages/Todos';

/** A place with the same title is already on that list (e.g. added by hand or by Claude). */
const titleTaken = (places: Record<string, Place>, p: Place) =>
  Object.values(places).some((x) => x.list === p.list && x.title.trim().toLowerCase() === p.title.trim().toLowerCase());

export default function App() {
  const { status, data, putMany, error, retry, signOut } = useStore();

  useEffect(() => {
    if (status !== 'ready') return;
    const writes: Parameters<typeof putMany>[0] = legacyWrites(data);
    // Add your usual bills once (London, Bristol, credit cards). Deleting one later won't bring it back.
    if (!data.meta.billsSeeded) {
      for (const b of starterBills()) if (!data.bills[b.id]) writes.push({ col: 'bills', id: b.id, value: b });
      writes.push({ col: 'meta', id: 'billsSeeded', value: { at: Date.now() } });
    }
    // Ideas for London and the world, added once per version. Deleting one later won't bring it back.
    const placesV = data.meta.placesSeeded ? data.meta.placesSeeded.v ?? 1 : 0;
    if (placesV < PLACES_VERSION) {
      for (const p of starterPlaces(placesV)) if (!data.places[p.id] && !titleTaken(data.places, p)) writes.push({ col: 'places', id: p.id, value: p });
      writes.push({ col: 'meta', id: 'placesSeeded', value: { at: Date.now(), v: PLACES_VERSION } });
    }
    if (writes.length) putMany(writes);
    markMigrated();
  }, [status]); // eslint-disable-line react-hooks/exhaustive-deps

  if (status === 'signed-out') return <LoginPage />;
  if (status === 'loading') {
    return (
      <div className="login">
        {error ? (
          <div className="card">
            <div style={{ fontSize: '2rem' }}>⚠️</div>
            <div className="bold">Couldn't load your dashboard</div>
            <div className="error-banner">{error}</div>
            <button className="btn primary" onClick={retry}>Try again</button>
            <button className="btn" onClick={signOut}>Sign out</button>
          </div>
        ) : <div className="muted">Loading…</div>}
      </div>
    );
  }
  return (
    <Routes>
      <Route path="/board" element={<BoardPage />} />
      <Route element={<Layout />}>
        <Route index element={<TodayPage />} />
        <Route path="/2027" element={<GoalsPage />} />
        <Route path="/places" element={<PlacesPage />} />
        <Route path="/wardrobe" element={<WardrobePage />} />
        <Route path="/fde" element={<FdePage />} />
        <Route path="/plan" element={<PlannerPage />} />
        <Route path="/plan/year" element={<PlannerPage />} />
        <Route path="/money" element={<MoneyPage />} />
        <Route path="/calendar" element={<CalendarPage />} />
        <Route path="/health" element={<HealthPage />} />
        <Route path="/health/:id" element={<HealthArchivePage />} />
        <Route path="/todos" element={<TodosPage />} />
        <Route path="/settings" element={<SettingsPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  );
}
