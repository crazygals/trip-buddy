import { useState } from 'react';
import { ExternalLink, FolderOpen, Plus, Trash2 } from 'lucide-react';
import { Link } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import { useTripCtx } from '../hooks/useTripCtx';
import { useTripTable } from '../hooks/useTripTable';
import { useToast } from '../components/Toast';
import { openTripFile, removeTripFile } from '../lib/storage';
import { fmtDate } from '../lib/format';
import { Button, Card, Chip, Empty, Fab, Field, Input, PageHeader, Sheet, Sticker, cx } from '../components/ui';

// Documents live in Google Drive — the app only keeps links, so it uses no Supabase storage.
export const DOC_CATS = {
  flight: { label: 'Flights', emoji: '✈️', bg: 'bg-sky' },
  stay: { label: 'Stay', emoji: '🏨', bg: 'bg-lavender' },
  ticket: { label: 'Tickets', emoji: '🎟️', bg: 'bg-mint' },
  insurance: { label: 'Insurance', emoji: '🛡️', bg: 'bg-butter' },
  id: { label: 'IDs & visas', emoji: '🪪', bg: 'bg-peach' },
  other: { label: 'Other', emoji: '📎', bg: 'bg-rose' },
};

const isDrive = (url = '') => /(drive|docs)\.google\.com/.test(url);
const driveKind = (url = '') => {
  if (/folders\//.test(url)) return '📁 Drive folder';
  if (/document\//.test(url)) return '📄 Google Doc';
  if (/spreadsheets\//.test(url)) return '📊 Google Sheet';
  if (/presentation\//.test(url)) return '📽️ Google Slides';
  return isDrive(url) ? '📎 Drive file' : '🔗 Link';
};

function AddDoc({ onDone }) {
  const { tripId, me } = useTripCtx();
  const toast = useToast();
  const [name, setName] = useState('');
  const [category, setCategory] = useState('flight');
  const [url, setUrl] = useState('');
  const [busy, setBusy] = useState(false);

  async function save(e) {
    e.preventDefault();
    setBusy(true);
    const { error } = await supabase.from('trip_documents').insert({
      trip_id: tripId, category, uploaded_by: me?.id, name: name.trim() || 'Document', url: url.trim(),
    });
    setBusy(false);
    if (error) return toast(error.message, 'error');
    toast('Added 📎');
    onDone();
  }

  return (
    <form onSubmit={save} className="space-y-4">
      <div className="rounded-2xl bg-sky/40 p-3 text-sm">
        <b>How:</b> upload the file to Google Drive, then tap <b>⋮ → Share → Copy link</b> and paste it here.
        Set access to <b>“Anyone with the link”</b> so friends can open it.
      </div>
      <div className="grid grid-cols-3 gap-2">
        {Object.entries(DOC_CATS).map(([k, c]) => (
          <button type="button" key={k} onClick={() => setCategory(k)}
            className={cx('flex flex-col items-center rounded-2xl border-2 py-2 text-xs font-bold transition active:scale-95',
              category === k ? `${c.bg} border-ink` : 'border-transparent bg-cream')}>
            <span className="text-xl">{c.emoji}</span>{c.label}
          </button>
        ))}
      </div>
      <Field label="Google Drive link"><Input required type="url" value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://drive.google.com/file/d/..." /></Field>
      <Field label="Name"><Input required value={name} onChange={(e) => setName(e.target.value)} placeholder="AirAsia AK880 e-ticket" /></Field>
      <Button type="submit" variant="coral" size="lg" className="w-full justify-center" loading={busy}>Add document</Button>
    </form>
  );
}

export default function Documents() {
  const { trip, tripId, members } = useTripCtx();
  const { rows: docs } = useTripTable('trip_documents', tripId, { order: 'created_at', ascending: false });
  const [filter, setFilter] = useState('all');
  const [adding, setAdding] = useState(false);
  const shown = docs.filter((d) => filter === 'all' || d.category === filter);

  async function remove(d) {
    if (!window.confirm(`Remove “${d.name}” from the list? (The file stays in Google Drive.)`)) return;
    await supabase.from('trip_documents').delete().eq('id', d.id);
    if (d.file_path) removeTripFile(d.file_path); // old uploads from before the Drive switch
  }

  return (
    <div>
      <PageHeader title="Documents" emoji="📁" subtitle="Tickets, bookings and insurance, stored in Google Drive." />

      {trip.drive_folder_url ? (
        <a href={trip.drive_folder_url} target="_blank" rel="noreferrer">
          <Card lift className="mb-4 flex items-center gap-4 bg-gradient-to-r from-sky/70 to-mint/60 p-5">
            <span className="grid size-14 shrink-0 -rotate-3 place-items-center rounded-2xl bg-white text-3xl shadow-soft">📁</span>
            <div className="min-w-0 flex-1">
              <p className="font-display text-lg font-bold">Open the trip’s Google Drive folder</p>
              <p className="text-xs font-semibold text-ink/60">Upload files there, then add the important ones below</p>
            </div>
            <ExternalLink className="size-5 shrink-0" />
          </Card>
        </a>
      ) : (
        <Card className="mb-4 flex flex-wrap items-center gap-3 bg-butter/50 p-4">
          <FolderOpen className="size-6" />
          <p className="min-w-0 flex-1 text-sm">Add a shared Google Drive folder so everyone knows where to put trip files.</p>
          <Link to="../settings" relative="path"><Button size="sm">Add folder link</Button></Link>
        </Card>
      )}

      <div className="no-scrollbar -mx-4 mb-4 flex gap-2 overflow-x-auto px-4">
        <Chip active={filter === 'all'} onClick={() => setFilter('all')}>All</Chip>
        {Object.entries(DOC_CATS).map(([k, c]) => <Chip key={k} active={filter === k} onClick={() => setFilter(k)}>{c.emoji} {c.label}</Chip>)}
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {shown.map((d) => {
          const c = DOC_CATS[d.category] || DOC_CATS.other;
          const by = members.find((m) => m.id === d.uploaded_by);
          return (
            <Card key={d.id} lift className="flex items-center gap-3 p-3">
              <button onClick={() => (d.url ? window.open(d.url, '_blank', 'noopener') : openTripFile(d.file_path))}
                className="flex min-w-0 flex-1 items-center gap-3 text-left">
                <span className={cx('grid size-14 shrink-0 -rotate-3 place-items-center rounded-2xl text-2xl', c.bg)}>{c.emoji}</span>
                <div className="min-w-0">
                  <p className="truncate font-bold">{d.name}</p>
                  <p className="truncate text-xs font-semibold text-ink/50">{by?.avatar_emoji} {by?.display_name} · {fmtDate(d.created_at.slice(0, 10))}</p>
                  <Sticker label={d.url ? driveKind(d.url) : '📄 File'} bg="bg-white" tilt={false} className="mt-1" />
                </div>
              </button>
              <div className="flex flex-col items-center gap-1">
                <ExternalLink className="size-4 text-ink/30" />
                <button onClick={() => remove(d)} className="rounded-full p-1 text-ink/30 hover:bg-red-50 hover:text-red-500" aria-label="Remove"><Trash2 className="size-4" /></button>
              </div>
            </Card>
          );
        })}
      </div>
      {shown.length === 0 && <Empty emoji="🗂️" title="No documents yet" text="Paste Google Drive links to e-tickets, hotel bookings and insurance so everyone can find them at the airport." />}
      <Fab onClick={() => setAdding(true)} label="Add document"><Plus className="size-5" /> Document</Fab>
      <Sheet open={adding} onClose={() => setAdding(false)} title="Add a document 📎">
        {adding && <AddDoc onDone={() => setAdding(false)} />}
      </Sheet>
    </div>
  );
}
