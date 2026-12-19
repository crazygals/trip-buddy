import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { LogOut, Plus, Ticket } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../hooks/useAuth';
import { useToast } from '../components/Toast';
import { fmtDate, tripStatus } from '../lib/format';
import { PASTELS } from '../lib/constants';
import TripForm from '../components/TripForm';
import { AvatarStack, Button, Card, Empty, Input, Sheet, Sticker, cx } from '../components/ui';

export default function TripsPage() {
  const { user, profile, signOut } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const [trips, setTrips] = useState(null);
  const [creating, setCreating] = useState(false);
  const [joining, setJoining] = useState(false);
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    supabase
      .from('trips')
      .select('*, trip_members(id, display_name, avatar_emoji)')
      .order('start_date', { ascending: false, nullsFirst: true })
      .then(({ data, error }) => {
        if (error) toast(error.message, 'error');
        setTrips(data ?? []);
      });
  }, [toast]);

  async function createTrip(values) {
    setBusy(true);
    const { data, error } = await supabase.from('trips').insert({ ...values, created_by: user.id }).select().single();
    setBusy(false);
    if (error) return toast(error.message, 'error');
    navigate(`/trip/${data.id}`);
  }

  async function join(e) {
    e.preventDefault();
    setBusy(true);
    const { data, error } = await supabase.rpc('join_trip_by_code', { p_code: code });
    setBusy(false);
    if (error) return toast(error.message, 'error');
    navigate(`/trip/${data}`);
  }

  const name = profile?.display_name || user?.email?.split('@')[0];

  return (
    <div className="mx-auto max-w-5xl px-4 pb-16 pt-[max(1.5rem,env(safe-area-inset-top))]">
      <div className="mb-8 flex items-center justify-between">
        <div className="flex items-center gap-2 font-display text-lg font-extrabold">
          <span className="grid size-9 -rotate-6 place-items-center rounded-xl bg-coral text-lg">🧳</span> Trip Buddy
        </div>
        <Button variant="ghost" size="sm" onClick={signOut}><LogOut className="size-4" /> Sign out</Button>
      </div>

      <h1 className="font-display text-4xl font-extrabold tracking-tight md:text-5xl">
        Hi {name} <span className="inline-block animate-float">👋</span>
      </h1>
      <p className="mt-1 font-hand text-2xl text-ink/60">where are we going next?</p>

      <div className="mt-6 flex flex-wrap gap-3">
        <Button variant="coral" onClick={() => setCreating(true)}><Plus className="size-4" /> New trip</Button>
        <Button variant="white" onClick={() => setJoining(true)}><Ticket className="size-4" /> Join with code</Button>
      </div>

      <div className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {trips === null && [0, 1, 2].map((i) => <div key={i} className="h-44 animate-pulse rounded-3xl bg-white/60" />)}
        {trips?.map((t, i) => {
          const st = tripStatus(t);
          return (
            <Link key={t.id} to={`/trip/${t.id}`}>
              <Card lift className={cx('relative h-full overflow-hidden p-5', i === 0 && 'sm:col-span-2 lg:col-span-1')}>
                <div className={cx('absolute -right-6 -top-6 size-28 rounded-full opacity-70', PASTELS[i % PASTELS.length])} />
                <div className="relative">
                  <div className="mb-3 text-4xl">{t.cover_emoji}</div>
                  <h2 className="font-display text-xl font-bold leading-tight">{t.name}</h2>
                  <p className="text-sm text-ink/55">
                    {t.destination || 'Somewhere fun'}
                    {t.start_date && ` · ${fmtDate(t.start_date)}${t.end_date ? ` – ${fmtDate(t.end_date)}` : ''}`}
                  </p>
                  <div className="mt-4 flex items-center justify-between">
                    <AvatarStack members={t.trip_members} />
                    <Sticker label={st.label} bg={st.tone} />
                  </div>
                </div>
              </Card>
            </Link>
          );
        })}
      </div>
      {trips?.length === 0 && (
        <Empty emoji="🗺️" title="No trips yet" text="Start one and invite your friends, or join theirs with a code." />
      )}

      <Sheet open={creating} onClose={() => setCreating(false)} title="New trip ✨">
        <TripForm onSubmit={createTrip} submitLabel="Create trip 🎉" busy={busy} />
      </Sheet>

      <Sheet open={joining} onClose={() => setJoining(false)} title="Join a trip 🎟️">
        <form onSubmit={join} className="space-y-4">
          <p className="text-sm text-ink/60">Ask a friend for their 6-character trip code.</p>
          <Input
            required autoFocus value={code} maxLength={6}
            onChange={(e) => setCode(e.target.value.toUpperCase())}
            placeholder="ABC123"
            className="h-16 text-center font-display text-3xl font-bold tracking-[0.4em]"
          />
          <Button type="submit" variant="coral" size="lg" className="w-full justify-center" loading={busy}>Join trip</Button>
        </form>
      </Sheet>
    </div>
  );
}
