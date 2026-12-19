import { useState } from 'react';
import { ExternalLink, FileText, Link2, Plus, Trash2, Upload } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useTripCtx } from '../hooks/useTripCtx';
import { useTripTable } from '../hooks/useTripTable';
import { useToast } from '../components/Toast';
import { isImage, openTripFile, removeTripFile, uploadTripFile } from '../lib/storage';
import { fmtDate } from '../lib/format';
import { FilePick, PrivateImage } from '../components/Files';
import { Button, Card, Chip, Empty, Fab, Field, Input, PageHeader, Segmented, Sheet, Sticker, cx } from '../components/ui';

export const DOC_CATS = {
  flight: { label: 'Flights', emoji: '✈️', bg: 'bg-sky' },
  stay: { label: 'Stay', emoji: '🏨', bg: 'bg-lavender' },
  ticket: { label: 'Tickets', emoji: '🎟️', bg: 'bg-mint' },
  insurance: { label: 'Insurance', emoji: '🛡️', bg: 'bg-butter' },
  id: { label: 'IDs & visas', emoji: '🪪', bg: 'bg-peach' },
  other: { label: 'Other', emoji: '📎', bg: 'bg-rose' },
};

function AddDoc({ onDone }) {
  const { tripId, me } = useTripCtx();
  const toast = useToast();
  const [mode, setMode] = useState('file');
  const [name, setName] = useState('');
  const [category, setCategory] = useState('flight');
  const [url, setUrl] = useState('');
  const [file, setFile] = useState(null);
  const [busy, setBusy] = useState(false);

  async function save(e) {
    e.preventDefault();
    setBusy(true);
    try {
      let file_path = null;
      if (mode === 'file') {
        if (!file) throw new Error('Choose a file first');
        file_path = await uploadTripFile(tripId, 'docs', file, 10);
      }
      const { error } = await supabase.from('trip_documents').insert({
        trip_id: tripId, category, uploaded_by: me?.id,
        name: name.trim() || file?.name || 'Document',
        file_path, url: mode === 'link' ? url.trim() : null, size_bytes: file?.size ?? null,
      });
      if (error) throw error;
      toast('Saved to the vault 🔐');
      onDone();
    } catch (err) {
      toast(err.message, 'error');
    }
    setBusy(false);
  }

  return (
    <form onSubmit={save} className="space-y-4">
      <Segmented className="w-full" value={mode} onChange={setMode}
        options={[{ value: 'file', label: '📄 Upload file' }, { value: 'link', label: '🔗 Link' }]} />
      <div className="grid grid-cols-3 gap-2">
        {Object.entries(DOC_CATS).map(([k, c]) => (
          <button type="button" key={k} onClick={() => setCategory(k)}
            className={cx('flex flex-col items-center rounded-2xl border-2 py-2 text-xs font-bold transition active:scale-95',
              category === k ? `${c.bg} border-ink` : 'border-transparent bg-cream')}>
            <span className="text-xl">{c.emoji}</span>{c.label}
          </button>
        ))}
      </div>
      {mode === 'file' ? (
        <FilePick accept="application/pdf,image/*" onFile={(f) => { setFile(f); if (!name) setName(f.name.replace(/\.[^.]+$/, '')); }}
          className="flex w-full items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-ink/15 bg-cream/60 py-6 text-sm font-semibold text-ink/60 active:scale-[0.98]">
          <Upload className="size-5" /> {file ? file.name : 'Choose PDF or photo (max 10 MB)'}
        </FilePick>
      ) : (
        <Field label="Link"><Input required type="url" value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://drive.google.com/…" /></Field>
      )}
      <Field label="Name"><Input value={name} onChange={(e) => setName(e.target.value)} placeholder="AirAsia AK880 e-ticket" /></Field>
      <Button type="submit" variant="coral" size="lg" className="w-full justify-center" loading={busy}>Save</Button>
    </form>
  );
}

export default function Documents() {
  const { tripId, members } = useTripCtx();
  const { rows: docs } = useTripTable('trip_documents', tripId, { order: 'created_at', ascending: false });
  const [filter, setFilter] = useState('all');
  const [adding, setAdding] = useState(false);
  const shown = docs.filter((d) => filter === 'all' || d.category === filter);

  async function remove(d) {
    if (!window.confirm(`Delete “${d.name}”?`)) return;
    await supabase.from('trip_documents').delete().eq('id', d.id);
    if (d.file_path) removeTripFile(d.file_path);
  }

  return (
    <div>
      <PageHeader title="Documents" emoji="🔐" subtitle="Tickets, bookings and insurance in one place, private to your trip." />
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
              <button onClick={() => (d.file_path ? openTripFile(d.file_path) : window.open(d.url, '_blank', 'noopener'))}
                className="flex min-w-0 flex-1 items-center gap-3 text-left">
                {d.file_path && isImage(d.file_path)
                  ? <PrivateImage path={d.file_path} className="size-14 shrink-0 rounded-2xl object-cover" />
                  : <span className={cx('grid size-14 shrink-0 -rotate-3 place-items-center rounded-2xl text-2xl', c.bg)}>{d.url ? <Link2 className="size-6" /> : c.emoji}</span>}
                <div className="min-w-0">
                  <p className="truncate font-bold">{d.name}</p>
                  <p className="truncate text-xs font-semibold text-ink/50">{by?.avatar_emoji} {by?.display_name} · {fmtDate(d.created_at.slice(0, 10))}</p>
                  <Sticker label={c.label} bg={c.bg} tilt={false} className="mt-1" />
                </div>
              </button>
              <div className="flex flex-col gap-1">
                {d.url ? <ExternalLink className="size-4 text-ink/30" /> : <FileText className="size-4 text-ink/30" />}
                <button onClick={() => remove(d)} className="rounded-full p-1 text-ink/30 hover:bg-red-50 hover:text-red-500" aria-label="Delete"><Trash2 className="size-4" /></button>
              </div>
            </Card>
          );
        })}
      </div>
      {shown.length === 0 && <Empty emoji="🗂️" title="Vault is empty" text="Upload e-tickets, hotel bookings and insurance so everyone can find them at the airport." />}
      <Fab onClick={() => setAdding(true)} label="Add document"><Plus className="size-5" /> Document</Fab>
      <Sheet open={adding} onClose={() => setAdding(false)} title="Add to vault 🔐">
        {adding && <AddDoc onDone={() => setAdding(false)} />}
      </Sheet>
    </div>
  );
}
