import { Suspense, lazy, useEffect, useMemo, useState } from 'react';
import { ArrowDown, ArrowUp, Clock, List, Map as MapIcon, Navigation, Pencil, Plus, Trash2 } from 'lucide-react';
import { forecastFor } from '../lib/weather';
import { locate, sleep } from '../lib/geo';
import { supabase } from '../lib/supabase';
import { useTripCtx } from '../hooks/useTripCtx';
import { useTripTable } from '../hooks/useTripTable';
import { useToast } from '../components/Toast';
import { ACTIVITY_EMOJIS } from '../lib/constants';
import { daysBetween, fmtDate, fmtTime, mapsLink, todayISO, wazeLink } from '../lib/format';
import { Button, Card, Empty, Fab, Field, Input, PageHeader, Segmented, Sheet, Textarea, cx } from '../components/ui';

const TripMap = lazy(() => import('../components/TripMap'));

function ActivityForm({ item, day, nextPos, onDone }) {
  const { tripId, trip } = useTripCtx();
  const toast = useToast();
  const [f, setF] = useState({
    title: item?.title || '', emoji: item?.emoji || '📍', day_date: item?.day_date || day,
    start_time: item?.start_time?.slice(0, 5) || '', end_time: item?.end_time?.slice(0, 5) || '',
    location: item?.location || '', maps_url: item?.maps_url || '', notes: item?.notes || '',
  });
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setF((p) => ({ ...p, [k]: e.target.value }));

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    const row = {
      ...f, title: f.title.trim(),
      start_time: f.start_time || null, end_time: f.end_time || null,
      location: f.location.trim() || null, maps_url: f.maps_url.trim() || null, notes: f.notes.trim() || null,
    };
    const placeChanged = !item || item.location !== row.location || item.maps_url !== row.maps_url || item.lat == null;
    if (placeChanged && (row.location || row.maps_url)) {
      const c = await locate(row, trip.destination);
      row.lat = c?.lat ?? null;
      row.lng = c?.lng ?? null;
    } else if (!row.location && !row.maps_url) {
      row.lat = null;
      row.lng = null;
    }
    const q = item
      ? supabase.from('itinerary_items').update(row).eq('id', item.id)
      : supabase.from('itinerary_items').insert({ ...row, trip_id: tripId, position: nextPos });
    const { error } = await q;
    setBusy(false);
    if (error) return toast(error.message, 'error');
    onDone();
  }

  async function remove() {
    if (!window.confirm('Remove this activity?')) return;
    await supabase.from('itinerary_items').delete().eq('id', item.id);
    onDone();
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <div className="no-scrollbar -mx-1 flex gap-1.5 overflow-x-auto px-1">
        {ACTIVITY_EMOJIS.map((em) => (
          <button type="button" key={em} onClick={() => setF((p) => ({ ...p, emoji: em }))}
            className={cx('grid size-11 shrink-0 place-items-center rounded-2xl text-xl transition active:scale-90',
              f.emoji === em ? 'bg-sky ring-2 ring-ink' : 'bg-cream')}>{em}</button>
        ))}
      </div>
      <Field label="What's the plan?"><Input required value={f.title} onChange={set('title')} placeholder="Chatuchak Weekend Market" /></Field>
      <div className="grid grid-cols-3 gap-2">
        <Field label="Day"><Input type="date" required value={f.day_date} onChange={set('day_date')} /></Field>
        <Field label="From"><Input type="time" value={f.start_time} onChange={set('start_time')} /></Field>
        <Field label="To"><Input type="time" value={f.end_time} onChange={set('end_time')} /></Field>
      </div>
      <Field label="Place name" hint="Use the exact name you'd search in Google Maps / Waze — we'll build the links.">
        <Input value={f.location} onChange={set('location')} placeholder="Chatuchak Weekend Market, Bangkok" />
      </Field>
      <Field label="Google Maps link (optional)"><Input type="url" value={f.maps_url} onChange={set('maps_url')} placeholder="https://maps.app.goo.gl/..." /></Field>
      <Field label="Notes"><Textarea value={f.notes} onChange={set('notes')} placeholder="Bring cash, go early to beat the heat" rows={2} /></Field>
      <div className="flex gap-2">
        {item && <Button type="button" variant="danger" size="icon" onClick={remove} aria-label="Delete"><Trash2 className="size-4" /></Button>}
        <Button type="submit" variant="coral" size="lg" className="flex-1 justify-center" loading={busy}>{item ? 'Save' : 'Add to plan'}</Button>
      </div>
    </form>
  );
}

export default function Itinerary() {
  const { trip, tripId } = useTripCtx();
  const { rows: items, setRows } = useTripTable('itinerary_items', tripId, { order: 'position' });
  const [sheet, setSheet] = useState(null);

  const days = useMemo(() => {
    const fromTrip = daysBetween(trip.start_date, trip.end_date || trip.start_date);
    const extra = items.map((i) => i.day_date).filter((d) => !fromTrip.includes(d));
    const all = [...new Set([...fromTrip, ...extra])].sort();
    return all.length ? all : [todayISO()];
  }, [trip.start_date, trip.end_date, items]);

  const [day, setDay] = useState(null);
  useEffect(() => {
    if (!day || !days.includes(day)) setDay(days.includes(todayISO()) ? todayISO() : days[0]);
  }, [days, day]);

  const list = items.filter((i) => i.day_date === day).sort((a, b) => a.position - b.position);
  const [view, setView] = useState('list');
  const [weather, setWeather] = useState({});
  const [locating, setLocating] = useState(false);

  useEffect(() => {
    forecastFor(trip.destination, days[0], days[days.length - 1]).then(setWeather).catch(() => {});
  }, [trip.destination, days]);

  const missing = list.filter((i) => (i.location || i.maps_url) && i.lat == null);
  async function locateMissing() {
    setLocating(true);
    for (const it of missing) {
      const c = await locate(it, trip.destination);
      if (c) await supabase.from('itinerary_items').update({ lat: c.lat, lng: c.lng }).eq('id', it.id);
      await sleep(1100); // be kind to the free map search (1 request / second)
    }
    setLocating(false);
  }

  async function persistOrder(ordered) {
    const changed = ordered.map((it, idx) => ({ ...it, position: idx })).filter((it, idx) => ordered[idx].position !== idx);
    setRows((rows) => rows.map((r) => changed.find((c) => c.id === r.id) || r)); // optimistic
    await Promise.all(changed.map((c) => supabase.from('itinerary_items').update({ position: c.position }).eq('id', c.id)));
  }

  function move(idx, dir) {
    const to = idx + dir;
    if (to < 0 || to >= list.length) return;
    const next = [...list];
    [next[idx], next[to]] = [next[to], next[idx]];
    persistOrder(next);
  }

  function sortByTime() {
    persistOrder([...list].sort((a, b) => (a.start_time || '99').localeCompare(b.start_time || '99')));
  }

  const dayNum = (d) => days.indexOf(d) + 1;

  return (
    <div>
      <PageHeader
        title="The plan" emoji="🗓️"
        subtitle={trip.start_date ? 'Tap a day, add stops, nudge them around.' : 'Tip: set trip dates in Settings to get day tabs.'}
        right={list.length > 1 && <Button variant="white" size="sm" onClick={sortByTime}><Clock className="size-4" /> Sort by time</Button>}
      />

      <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 pb-2">
        {days.map((d) => (
          <button key={d} onClick={() => setDay(d)}
            className={cx('flex shrink-0 flex-col items-center rounded-3xl border px-4 py-2.5 transition active:scale-95',
              d === day ? '-rotate-2 border-ink bg-ink text-white shadow-lift' : 'border-ink/10 bg-white hover:-translate-y-0.5')}>
            <span className="text-[11px] font-bold uppercase tracking-wider opacity-60">Day {dayNum(d)}</span>
            <span className="font-display text-lg font-extrabold leading-tight">{fmtDate(d, { day: 'numeric' })}</span>
            <span className="text-xs font-semibold opacity-70">{fmtDate(d, { weekday: 'short', month: 'short' })}</span>
            {weather[d] && <span className="mt-0.5 text-xs font-bold" title={weather[d].label}>{weather[d].emoji} {weather[d].max}°</span>}
          </button>
        ))}
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
        {weather[day] ? (
          <div className="flex items-center gap-2 rounded-full bg-sky/50 px-3 py-1.5 text-sm font-semibold">
            <span className="text-lg">{weather[day].emoji}</span> {weather[day].label} · {weather[day].min}–{weather[day].max}°C
            {weather[day].rain != null && <span className="text-ink/60">· 💧 {weather[day].rain}%</span>}
          </div>
        ) : <span className="text-xs text-ink/40">{trip.destination ? 'Forecast appears ~2 weeks before each day' : 'Add a destination in Settings for weather'}</span>}
        <Segmented value={view} onChange={setView}
          options={[{ value: 'list', label: <span className="flex items-center gap-1"><List className="size-4" /> List</span> }, { value: 'map', label: <span className="flex items-center gap-1"><MapIcon className="size-4" /> Map</span> }]} />
      </div>

      {view === 'map' && (
        <div className="mt-4">
          <Suspense fallback={<div className="h-[55vh] animate-pulse rounded-3xl bg-white/60" />}>
            <TripMap items={list} onSelect={setSheet} />
          </Suspense>
          {missing.length > 0 && (
            <div className="mt-3 flex items-center justify-between gap-2 rounded-2xl bg-butter/50 p-3 text-sm">
              <span>{missing.length} stop{missing.length > 1 ? 's' : ''} not on the map yet.</span>
              <Button size="sm" variant="white" loading={locating} onClick={locateMissing}>Find on map</Button>
            </div>
          )}
          {list.length === 0 && <Empty emoji="🗺️" title="Nothing to map" text="Add a stop with a place name for this day." />}
        </div>
      )}

      <div className={cx('relative mt-5', view === 'map' && 'hidden')}>
        {list.length > 0 && <div className="absolute bottom-4 left-[1.6rem] top-4 border-l-2 border-dashed border-ink/15" />}
        <div className="space-y-3">
          {list.map((it, idx) => (
            <div key={it.id} className="relative flex gap-3">
              <div className="z-10 grid size-[3.25rem] shrink-0 -rotate-3 place-items-center rounded-2xl border-2 border-white bg-sky text-2xl shadow-soft">{it.emoji || '📍'}</div>
              <Card lift className="min-w-0 flex-1 p-4">
                <div className="flex items-start gap-2">
                  <div className="min-w-0 flex-1">
                    {(it.start_time || it.end_time) && (
                      <span className="mb-1 inline-block rounded-full bg-butter px-2 py-0.5 text-xs font-bold">
                        {fmtTime(it.start_time)}{it.end_time && ` – ${fmtTime(it.end_time)}`}
                      </span>
                    )}
                    <p className="font-display text-lg font-bold leading-snug">{it.title}</p>
                    {it.location && <p className="truncate text-sm text-ink/55">{it.location}</p>}
                  </div>
                  <div className="flex shrink-0 flex-col gap-1">
                    <button onClick={() => move(idx, -1)} disabled={idx === 0} className="rounded-full p-1.5 hover:bg-cream disabled:opacity-20" aria-label="Move up"><ArrowUp className="size-4" /></button>
                    <button onClick={() => move(idx, 1)} disabled={idx === list.length - 1} className="rounded-full p-1.5 hover:bg-cream disabled:opacity-20" aria-label="Move down"><ArrowDown className="size-4" /></button>
                  </div>
                </div>
                {it.notes && <p className="mt-2 whitespace-pre-line rounded-2xl bg-cream px-3 py-2 font-hand text-xl leading-tight text-ink/75">{it.notes}</p>}
                <div className="mt-3 flex flex-wrap gap-2">
                  {(it.location || it.maps_url) && (
                    <a href={it.maps_url || mapsLink(it.location)} target="_blank" rel="noreferrer"
                      className="inline-flex items-center gap-1 rounded-full bg-ink px-3 py-1.5 text-xs font-bold text-white transition active:scale-95">
                      🗺️ Google Maps
                    </a>
                  )}
                  {it.location && (
                    <a href={wazeLink(it.location)} target="_blank" rel="noreferrer"
                      className="inline-flex items-center gap-1 rounded-full bg-sky px-3 py-1.5 text-xs font-bold transition active:scale-95">
                      <Navigation className="size-3" /> Waze
                    </a>
                  )}
                  <button onClick={() => setSheet(it)} className="ml-auto inline-flex items-center gap-1 rounded-full bg-cream px-3 py-1.5 text-xs font-bold transition active:scale-95">
                    <Pencil className="size-3" /> Edit
                  </button>
                </div>
              </Card>
            </div>
          ))}
        </div>
        {list.length === 0 && <Empty emoji="🗺️" title="Free day?" text="Add a stop — food, sights, or a well-deserved nap." />}
      </div>

      <Fab onClick={() => setSheet('new')} label="Add activity"><Plus className="size-5" /> Activity</Fab>
      <Sheet open={!!sheet} onClose={() => setSheet(null)} title={sheet === 'new' ? `Add to Day ${dayNum(day)} ✨` : 'Edit activity'}>
        {sheet && (
          <ActivityForm
            key={sheet === 'new' ? 'new' : sheet.id}
            item={sheet === 'new' ? null : sheet}
            day={day}
            nextPos={list.length ? Math.max(...list.map((i) => i.position)) + 1 : 0}
            onDone={() => setSheet(null)}
          />
        )}
      </Sheet>
    </div>
  );
}
