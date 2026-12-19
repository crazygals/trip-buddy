import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight, BellRing, Copy, Images, MapPin, Share2 } from 'lucide-react';
import { useTripCtx } from '../hooks/useTripCtx';
import { useTripTable } from '../hooks/useTripTable';
import { useToast } from '../components/Toast';
import { computeBalances } from '../lib/settle';
import { EXPENSE_CATEGORIES } from '../lib/constants';
import { fmtDate, fmtDateTime, fmtTime, mapsLink, money, todayISO, tripStatus } from '../lib/format';
import { Avatar, Card, Ring, Sticker, cx } from '../components/ui';

function useCountdown(startDate) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 30000);
    return () => clearInterval(t);
  }, []);
  if (!startDate) return null;
  const ms = new Date(`${startDate}T00:00:00`).getTime() - now;
  if (ms <= 0) return null;
  return { d: Math.floor(ms / 86400000), h: Math.floor((ms % 86400000) / 3600000), m: Math.floor((ms % 3600000) / 60000) };
}

function Tile({ to, href, className, children }) {
  const inner = <Card lift className={cx('relative h-full overflow-hidden p-5', className)}>{children}</Card>;
  if (href) return <a href={href} target="_blank" rel="noreferrer" className="contents">{inner}</a>;
  if (to) return <Link to={to} className="contents">{inner}</Link>;
  return inner;
}
const Label = ({ children }) => <p className="text-xs font-bold uppercase tracking-wider text-ink/45">{children}</p>;

export default function Home() {
  const { trip, tripId, members, me } = useTripCtx();
  const toast = useToast();
  const { rows: expenses } = useTripTable('expenses', tripId);
  const { rows: splits } = useTripTable('expense_splits', tripId, { order: 'expense_id' });
  const { rows: items } = useTripTable('itinerary_items', tripId, { order: 'position' });
  const { rows: packing } = useTripTable('packing_items', tripId);
  const { rows: reminders } = useTripTable('reminders', tripId, { order: 'remind_at' });

  const cur = trip.base_currency;
  const status = tripStatus(trip);
  const countdown = useCountdown(trip.start_date);
  const ended = trip.end_date && trip.end_date < todayISO();
  const real = expenses.filter((e) => e.category !== 'settlement');
  const spent = real.reduce((s, e) => s + Number(e.amount_base), 0);
  const myBal = useMemo(
    () => computeBalances(members, expenses, splits).find((b) => b.id === me?.id),
    [members, expenses, splits, me],
  );
  const byCat = Object.keys(EXPENSE_CATEGORIES).map((k) => ({
    k, total: real.filter((e) => e.category === k).reduce((s, e) => s + Number(e.amount_base), 0),
  })).filter((c) => c.total > 0);

  const packedPct = packing.length ? Math.round((packing.filter((p) => p.is_packed).length / packing.length) * 100) : 0;

  const next = useMemo(() => {
    const today = todayISO();
    const now = new Date().toTimeString().slice(0, 5);
    return [...items]
      .filter((i) => i.day_date > today || (i.day_date === today && (!i.start_time || i.start_time.slice(0, 5) >= now)))
      .sort((a, b) => a.day_date.localeCompare(b.day_date) || a.position - b.position)[0];
  }, [items]);

  const nextReminder = reminders.find((r) => r.status === 'pending' && new Date(r.remind_at) > new Date());
  const joinLink = `${window.location.origin}${window.location.pathname}#/join/${trip.join_code}`;

  async function share() {
    const text = `Join "${trip.name}" on Trip Buddy ✈️ — code ${trip.join_code}`;
    if (navigator.share) {
      try { await navigator.share({ title: trip.name, text, url: joinLink }); } catch { /* cancelled */ }
    } else {
      await navigator.clipboard.writeText(`${text}\n${joinLink}`);
      toast('Invite link copied!');
    }
  }

  return (
    <div className="grid auto-rows-[minmax(132px,auto)] grid-cols-2 gap-3 md:grid-cols-4 md:gap-4">
      {/* Hero */}
      <Card className="relative col-span-2 row-span-2 overflow-hidden bg-gradient-to-br from-coral via-[#ff9a7f] to-peach p-6 text-white md:p-7">
        <div className="pointer-events-none absolute -bottom-6 -right-4 text-[9rem] leading-none opacity-90 md:text-[11rem]">{trip.cover_emoji}</div>
        <div className="relative flex h-full flex-col">
          {countdown ? (
            <div className="flex gap-2 self-start">
              {[['d', 'days'], ['h', 'hrs'], ['m', 'min']].map(([k, l]) => (
                <div key={k} className="min-w-[3.5rem] -rotate-2 rounded-2xl bg-white/90 px-2 py-1.5 text-center text-ink shadow-soft odd:rotate-2">
                  <p className="font-display text-2xl font-extrabold leading-none">{countdown[k]}</p>
                  <p className="text-[10px] font-bold uppercase tracking-wider text-ink/50">{l}</p>
                </div>
              ))}
            </div>
          ) : (
            <Sticker label={status.label} bg={status.tone} size="md" className="self-start text-ink" />
          )}
          <h1 className="mt-auto max-w-[80%] font-display text-4xl font-extrabold leading-[1.05] tracking-tight md:text-5xl">{trip.name}</h1>
          <p className="mt-2 flex items-center gap-1.5 text-sm font-semibold text-white/90">
            <MapPin className="size-4" /> {trip.destination || 'Destination TBD'}
          </p>
          {trip.start_date && (
            <p className="font-hand text-2xl text-white/95">
              {fmtDate(trip.start_date, { day: 'numeric', month: 'short', year: 'numeric' })}
              {trip.end_date && ` → ${fmtDate(trip.end_date, { day: 'numeric', month: 'short' })}`}
            </p>
          )}
        </div>
      </Card>

      {/* Spent */}
      <Tile to="money" className="bg-butter/60">
        <Label>Group spent</Label>
        <p className="mt-2 font-display text-2xl font-extrabold md:text-3xl">{money(spent, cur)}</p>
        {byCat.length > 0 && (
          <div className="mt-3 flex h-2.5 overflow-hidden rounded-full">
            {byCat.map((c) => (
              <div key={c.k} style={{ width: `${(c.total / spent) * 100}%`, background: EXPENSE_CATEGORIES[c.k].bar }} />
            ))}
          </div>
        )}
      </Tile>

      {/* Packing */}
      <Tile to="pack" className="flex items-center gap-3">
        <Ring value={packedPct} color="#6fd9ad"><span className="font-display text-lg font-extrabold">{packedPct}%</span></Ring>
        <div>
          <Label>Packed</Label>
          <p className="mt-1 text-sm font-semibold">{packing.filter((p) => p.is_packed).length}/{packing.length} items</p>
        </div>
      </Tile>

      {/* My balance */}
      <Tile to="money" className={cx(myBal?.net < -0.009 ? 'bg-rose/50' : 'bg-mint/50')}>
        <Label>Your balance</Label>
        {!myBal || Math.abs(myBal.net) < 0.01 ? (
          <p className="mt-2 font-display text-xl font-extrabold">All square 🤝</p>
        ) : (
          <>
            <p className="mt-2 font-display text-2xl font-extrabold">{money(Math.abs(myBal.net), cur)}</p>
            <p className="text-sm font-semibold text-ink/60">{myBal.net > 0 ? 'friends owe you 🤑' : 'you owe 🙈'}</p>
          </>
        )}
      </Tile>

      {/* Invite */}
      <Card className="relative overflow-hidden bg-lavender/60 p-5">
        <Label>Trip code</Label>
        <p className="mt-1 font-display text-3xl font-extrabold tracking-[0.18em]">{trip.join_code}</p>
        <div className="mt-2 flex gap-2">
          <button
            onClick={async () => { await navigator.clipboard.writeText(trip.join_code); toast('Code copied!'); }}
            className="grid size-9 place-items-center rounded-full bg-white/80 transition active:scale-90" aria-label="Copy code"
          ><Copy className="size-4" /></button>
          <button onClick={share} className="grid size-9 place-items-center rounded-full bg-ink text-white transition active:scale-90" aria-label="Share invite">
            <Share2 className="size-4" />
          </button>
        </div>
      </Card>

      {/* Next up */}
      <Card className="relative col-span-2 p-5">
        <div className="flex items-center justify-between">
          <Label>Next up</Label>
          <Link to="plan" className="flex items-center gap-0.5 text-xs font-bold text-ink/50 hover:text-ink">Full plan <ArrowUpRight className="size-3.5" /></Link>
        </div>
        {next ? (
          <div className="mt-3 flex items-center gap-4">
            <div className="grid size-14 shrink-0 -rotate-3 place-items-center rounded-2xl bg-sky text-3xl">{next.emoji || '📍'}</div>
            <div className="min-w-0 flex-1">
              <p className="truncate font-display text-xl font-bold">{next.title}</p>
              <p className="truncate text-sm text-ink/55">
                {fmtDate(next.day_date, { weekday: 'short', day: 'numeric', month: 'short' })}
                {next.start_time && ` · ${fmtTime(next.start_time)}`}
                {next.location && ` · ${next.location}`}
              </p>
            </div>
            {(next.location || next.maps_url) && (
              <a href={next.maps_url || mapsLink(next.location)} target="_blank" rel="noreferrer"
                className="shrink-0 rounded-full bg-ink px-3 py-1.5 text-xs font-bold text-white transition active:scale-95">Map ↗</a>
            )}
          </div>
        ) : (
          <p className="mt-3 text-sm text-ink/55">Nothing planned yet — <Link to="plan" className="font-bold text-coral">add your first stop</Link> 🗺️</p>
        )}
      </Card>

      {/* Photo dump */}
      <Tile href={trip.photo_album_url || undefined} to={trip.photo_album_url ? undefined : 'settings'} className="bg-sky/60">
        <Images className="size-7" />
        <p className="mt-3 font-display text-lg font-bold leading-tight">Photo dump</p>
        <p className="text-xs font-semibold text-ink/55">{trip.photo_album_url ? 'Open Google Photos ↗' : 'Add album link'}</p>
      </Tile>

      {/* Reminder */}
      <Tile to="reminders" className="bg-peach/60">
        <BellRing className="size-7" />
        <p className="mt-3 line-clamp-2 font-display text-lg font-bold leading-tight">{nextReminder ? nextReminder.title : 'Reminders'}</p>
        <p className="text-xs font-semibold text-ink/55">{nextReminder ? fmtDateTime(nextReminder.remind_at) : 'Set an email nudge'}</p>
      </Tile>

      {/* Quick links */}
      <Tile to="polls" className="bg-lavender/50">
        <span className="text-3xl">🗳️</span>
        <p className="mt-3 font-display text-lg font-bold leading-tight">Polls</p>
        <p className="text-xs font-semibold text-ink/55">Vote on plans</p>
      </Tile>
      <Tile to="docs" className="bg-mint/40">
        <span className="text-3xl">🔐</span>
        <p className="mt-3 font-display text-lg font-bold leading-tight">Documents</p>
        <p className="text-xs font-semibold text-ink/55">Tickets & bookings</p>
      </Tile>
      <Tile to="recap" className={cx('col-span-2', ended ? 'bg-gradient-to-br from-lavender to-rose' : 'bg-white')}>
        <div className="flex items-center gap-4">
          <span className="text-4xl">🎞️</span>
          <div>
            <p className="font-display text-lg font-bold leading-tight">{ended ? 'Your trip recap is ready!' : 'Trip recap'}</p>
            <p className="text-xs font-semibold text-ink/55">{ended ? 'See the stats and share them with the crew' : 'Builds itself as you go'}</p>
          </div>
        </div>
      </Tile>

      {/* Crew */}
      <Tile to="settings" className="col-span-2 md:col-span-4">
        <Label>The crew · {members.length}</Label>
        <div className="mt-3 flex flex-wrap gap-2">
          {members.map((m) => (
            <span key={m.id} className="flex items-center gap-1.5 rounded-full bg-cream py-1 pl-1 pr-3 text-sm font-semibold">
              <Avatar member={m} size="sm" /> {m.display_name}{m.id === me?.id && ' (you)'}
              {!m.user_id && <span className="text-xs text-ink/40">{m.invited_email ? '· invited' : '· guest'}</span>}
            </span>
          ))}
        </div>
      </Tile>
    </div>
  );
}
