import { useEffect, useMemo, useState } from 'react';
import { Share2 } from 'lucide-react';
import { supabase } from '../lib/supabase';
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
  const { rows: mood } = useTripTable('mood_board_items', tripId);
  const { rows: polls } = useTripTable('polls', tripId);
  const [photos, setPhotos] = useState([]);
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

  useEffect(() => {
    const paths = mood.filter((m) => m.kind === 'image' && m.image_path).slice(0, 6).map((m) => m.image_path);
    if (!paths.length) return;
    supabase.storage.from('mood-board').createSignedUrls(paths, 3600).then(({ data }) => setPhotos((data || []).map((d) => d.signedUrl).filter(Boolean)));
  }, [mood]);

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
          <Stat label="Mood board" value={`${mood.length} pins`} sub="ideas collected" className="bg-rose/40" />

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

          {photos.length > 0 && (
            <Card className="col-span-2 p-3 md:col-span-4">
              <div className="grid grid-cols-3 gap-2 md:grid-cols-6">
                {photos.map((u, i) => <img key={u} src={u} alt="" className={cx('aspect-square w-full rounded-2xl object-cover', i % 2 ? 'rotate-1' : '-rotate-1')} />)}
              </div>
            </Card>
          )}
        </div>
      )}
    </div>
  );
}
