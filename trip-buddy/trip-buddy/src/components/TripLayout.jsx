import { Link, NavLink, Navigate, Outlet, useLocation, useParams } from 'react-router-dom';
import { Backpack, CalendarDays, ChevronLeft, House, LayoutGrid, Sparkles, Wallet } from 'lucide-react';
import { useAuth } from '../hooks/useAuth';
import { useOffline, useTrip, useTripTable } from '../hooks/useTripTable';
import { TripCtx } from '../hooks/useTripCtx';
import { AvatarStack, FullSpinner, cx } from './ui';

const TABS = [
  { to: '', icon: House, label: 'Home', end: true },
  { to: 'plan', icon: CalendarDays, label: 'Plan' },
  { to: 'money', icon: Wallet, label: 'Money' },
  { to: 'pack', icon: Backpack, label: 'Pack' },
  { to: 'mood', icon: Sparkles, label: 'Mood' },
  { to: 'more', icon: LayoutGrid, label: 'More', also: ['reminders', 'convert', 'settings', 'polls', 'docs', 'recap'] },
];

function Dock({ tripId }) {
  const { pathname } = useLocation();
  const sub = pathname.split('/')[3] || '';
  return (
    <nav className="fixed inset-x-0 bottom-[max(1rem,env(safe-area-inset-bottom))] z-40 flex justify-center px-3">
      <div className="flex items-center gap-1 rounded-full border border-white/70 bg-white/65 p-1.5 shadow-lift backdrop-blur-md">
        {TABS.map(({ to, icon: Icon, label, end, also }) => {
          const active = end ? sub === '' : sub === to || also?.includes(sub);
          return (
            <NavLink
              key={label}
              to={`/trip/${tripId}${to ? `/${to}` : ''}`}
              end={end}
              className={cx(
                'flex h-11 items-center gap-1.5 rounded-full px-3 text-sm font-bold transition-all duration-300 active:scale-90',
                active ? 'bg-ink px-4 text-white shadow-soft' : 'text-ink/55 hover:bg-white hover:text-ink',
              )}
              aria-label={label}
            >
              <Icon className="size-5" strokeWidth={2.2} />
              <span className={cx(active ? 'inline' : 'hidden md:inline')}>{label}</span>
            </NavLink>
          );
        })}
      </div>
    </nav>
  );
}

export default function TripLayout() {
  const { tripId } = useParams();
  const { user } = useAuth();
  const { trip, loading, reload: reloadTrip } = useTrip(tripId);
  const { rows: members, loading: mLoading, reload: reloadMembers } = useTripTable('trip_members', tripId);
  const offline = useOffline();

  if (loading || mLoading) return <FullSpinner />;
  if (!trip) return <Navigate to="/" replace />;
  const me = members.find((m) => m.user_id === user.id);

  return (
    <TripCtx.Provider value={{ trip, tripId, members, me, reloadTrip, reloadMembers }}>
      <div className="min-h-dvh">
        <header className="sticky top-0 z-30 border-b border-ink/[0.05] bg-cream/70 pt-[env(safe-area-inset-top)] backdrop-blur-md">
          <div className="mx-auto flex h-16 max-w-6xl items-center gap-3 px-4">
            <Link to="/" className="grid size-10 place-items-center rounded-full bg-white shadow-soft transition active:scale-90" aria-label="All trips">
              <ChevronLeft className="size-5" />
            </Link>
            <Link to={`/trip/${tripId}`} className="flex min-w-0 flex-1 items-center gap-2">
              <span className="text-2xl">{trip.cover_emoji}</span>
              <span className="truncate font-display text-lg font-extrabold">{trip.name}</span>
            </Link>
            <Link to={`/trip/${tripId}/settings`}><AvatarStack members={members} max={4} /></Link>
          </div>
          {offline && (
            <div className="bg-ink px-4 py-1.5 text-center text-xs font-semibold text-white">
              📴 You're offline: showing the copy saved on this phone. Changes won't save until you're back online.
            </div>
          )}
        </header>
        <main className="mx-auto max-w-6xl px-4 pb-40 pt-5">
          <Outlet />
        </main>
        <Dock tripId={tripId} />
      </div>
    </TripCtx.Provider>
  );
}
