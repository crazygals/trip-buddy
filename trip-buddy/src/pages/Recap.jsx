import { useMemo } from 'react';
import { ExternalLink, Share2 } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useTripCtx } from '../hooks/useTripCtx';
import { useTripTable } from '../hooks/useTripTable';
import { useToast } from '../components/Toast';
import { EXPENSE_CATEGORIES } from '../lib/constants';
import { daysBetween, fmtDate, money } from '../lib/format';
import { Avatar, Button, Card, Empty, PageHeader, cx } from '../components/ui';

function Stat({ label, value, sub, className }) {
  return (
    <Card className={cx('p-5', className)}>
      <p className="text-xs font-bold uppercase tracking-wider text-ink/45">{label}</p>
      <p className="mt-1 font-display text-2xl font-extrabold leading-tight md:text-3xl">{value}</p>
      {sub && <p className="mt-0.5 text-sm font-semibold text-ink/55">{sub}</p>}
    </Card>
  );
}

export default function Recap() {
  const { trip, tripId, members } = useTripCtx();
  const toast = useToast();
  const { rows: expenses } = useTripTable('expenses', tripId);
  const { rows: items } = useTripTable('itinerary_items', tripId);
  const { rows: packing } = useTripTable('packing_items', tripId);
  const { rows: polls } = useTripTable('polls', tripId);
  const { rows: docs } = useTripTable('trip_documents', tripId);
  const cur = trip.base_currency;

  const s = useMemo(() => {
    const real = expenses.filter((e) => e.category !== 'settlement');
    const total = real.reduce((a, e) => a + Number(e.amount_base), 0);
    const byCat = Object.entries(EXPENSE_CATEGORIES)
      .map(([k, c]) => ({ k, ...c, total: real.filter((e) => e.category === k).reduce((a, e) => a + Number(e.amount_base), 0) }))
      .filter((c) => c.total > 0).sort((a, b) => b.total - a.total);
    const byDay = {};
    real.forEach((e) => { byDay[e.expense_date] = (byDay[e.expense_date] || 0) + Number(e.amount_base); });
    const busiest = Object.entries(byDay).sort((a, b) => b[1] - a[1])[0];
    const biggest = [...real].sort((a, b) => b.amount_base - a.amount_base)[0];
    const payers = members.map((m) => ({ m, paid: real.filter((e) => e.paid_by === m.id).reduce((a, e) => a + Number(e.amount_base), 0) }))
      .sort((a, b) => b.paid - a.paid);
    const nights = trip.start_date && trip.end_date ? daysBetween(trip.start_date, trip.end_date).length : null;
    const packedPct = packing.length ? Math.round((packing.filter((p) => p.is_packed).length / packing.length) * 100) : null;
    return { real, total, byCat, busiest, biggest, payers, nights, packedPct };
  }, [expenses, members, packing, trip]);


  const perPerson = members.length ? s.total / members.length : 0;
  const top = s.byCat[0];

  async function share() {
    const text = [
      `${trip.cover_emoji} ${trip.name} — trip recap`,
      s.nights ? `🗓️ ${s.nights} days${trip.destination ? ` in ${trip.destination}` : ''}` : null,
      `💰 ${money(s.total, cur)} total · ${money(perPerson, cur)} each`,
      top ? `${top.emoji} Most spent on ${top.label} (${money(top.total, cur)})` : null,
      s.biggest ? `🧾 Biggest splurge: ${s.biggest.description} (${money(s.biggest.amount_base, cur)})` : null,
      `📍 ${items.length} stops · 👯 ${members.length} friends`,
      trip.photo_album_url ? `📸 Photos: ${trip.photo_album_url}` : null,
    ].filter(Boolean).join('\n');
    if (navigator.share) {
      try { await navigator.share({ title: `${trip.name} recap`, text }); } catch { /* cancelled */ }
    } else {
      await navigator.clipboard.writeText(text);
      toast('Recap copied, paste it in the group chat!');
    }
  }

  return (
    <div>
      <PageHeader title="Trip recap" emoji="🎞️" subtitle={trip.start_date ? `${fmtDate(trip.start_date)} – ${fmtDate(trip.end_date || trip.start_date)}` : undefined}
        right={<Button variant="coral" size="sm" onClick={share}><Share2 className="size-4" /> Share</Button>} />

      {s.real.length === 0 && items.length === 0 ? (
        <Empty emoji="🎞️" title="Nothing to recap yet" text="Your recap builds itself as you log expenses and plan stops." />
      ) : (
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4 md:gap-4">
          <Card className="relative col-span-2 overflow-hidden bg-gradient-to-br from-lavender via-rose to-peach p-6">
            <div className="pointer-events-none absolute -bottom-4 -right-2 text-8xl">{trip.cover_emoji}</div>
            <p className="font-hand text-2xl">what a trip!</p>
            <p className="font-display text-3xl font-extrabold leading-tight">{trip.name}</p>
            <p className="mt-2 text-sm font-semibold text-ink/70">
              {s.nights ? `${s.nights} days · ` : ''}{members.length} friends · {items.length} stops{polls.length ? ` · ${polls.length} polls` : ''}
            </p>
          </Card>
          <Stat label="Total spent" value={money(s.total, cur)} sub={`${money(perPerson, cur)} per person`} className="bg-butter/60" />
          <Stat label="Top category" value={top ? `${top.emoji} ${top.label}` : '—'} sub={top ? money(top.total, cur) : null} className="bg-mint/50" />
          <Stat label="Biggest splurge" value={s.biggest ? money(s.biggest.amount_base, cur) : '—'} sub={s.biggest?.description} />
          <Stat label="Spendiest day" value={s.busiest ? fmtDate(s.busiest[0], { weekday: 'short', day: 'numeric', month: 'short' }) : '—'} sub={s.busiest ? money(s.busiest[1], cur) : null} />
          <Stat label="Packing" value={s.packedPct != null ? `${s.packedPct}%` : '—'} sub="of items packed" className="bg-sky/50" />
          <Stat label="Documents" value={`${docs.length}`} sub="saved in the vault" className="bg-rose/40" />

          {trip.photo_album_url ? (
            <a href={trip.photo_album_url} target="_blank" rel="noreferrer" className="col-span-2 md:col-span-4">
              <Card lift className="flex items-center gap-4 bg-gradient-to-r from-sky/70 to-lavender/70 p-5">
                <span className="grid size-14 shrink-0 -rotate-3 place-items-center rounded-2xl bg-white text-3xl shadow-soft">📸</span>
                <div className="min-w-0 flex-1">
                  <p className="font-display text-lg font-bold">See the photos</p>
                  <p className="text-xs font-semibold text-ink/60">Open the trip's Google Photos album</p>
                </div>
                <ExternalLink className="size-5 shrink-0" />
              </Card>
            </a>
          ) : (
            <Card className="col-span-2 flex flex-wrap items-center gap-3 bg-butter/50 p-4 md:col-span-4">
              <span className="text-2xl">📸</span>
              <p className="min-w-0 flex-1 text-sm">Add your Google Photos album link to show the trip photos here.</p>
              <Link to="../settings" relative="path" className="rounded-full bg-ink px-4 py-2 text-sm font-bold text-white active:scale-95">Add album link</Link>
            </Card>
          )}

          {s.byCat.length > 0 && (
            <Card className="col-span-2 p-5">
              <p className="mb-3 font-display text-lg font-bold">Where the money went</p>
              <div className="space-y-2">
                {s.byCat.map((c) => (
                  <div key={c.k} className="flex items-center gap-2 text-sm">
                    <span className="w-28 shrink-0 font-semibold">{c.emoji} {c.label}</span>
                    <div className="h-3 flex-1 overflow-hidden rounded-full bg-ink/[0.07]">
                      <div className="h-full rounded-full" style={{ width: `${(c.total / s.total) * 100}%`, background: c.bar }} />
                    </div>
                    <span className="w-24 shrink-0 text-right font-bold">{money(c.total, cur)}</span>
                  </div>
                ))}
              </div>
            </Card>
          )}

          <Card className="col-span-2 p-5">
            <p className="mb-3 font-display text-lg font-bold">Who paid the most 💳</p>
            <div className="space-y-2">
              {s.payers.map(({ m, paid }, i) => (
                <div key={m.id} className="flex items-center gap-2">
                  <span className="w-5 text-center font-bold text-ink/40">{i + 1}</span>
                  <Avatar member={m} size="sm" />
                  <span className="flex-1 font-semibold">{m.display_name}{i === 0 && paid > 0 && ' 👑'}</span>
                  <span className="font-bold">{money(paid, cur)}</span>
                </div>
              ))}
            </div>
          </Card>

        </div>
      )}
    </div>
  );
}
