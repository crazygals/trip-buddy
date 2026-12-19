import { useState } from 'react';
import { CURRENCIES, TRIP_EMOJIS } from '../lib/constants';
import { Button, Field, Input, Select, cx } from './ui';

/** Shared by "Create trip" and Settings. */
export default function TripForm({ initial = {}, onSubmit, submitLabel = 'Save', busy }) {
  const [f, setF] = useState({
    name: initial.name || '',
    destination: initial.destination || '',
    cover_emoji: initial.cover_emoji || '✈️',
    start_date: initial.start_date || '',
    end_date: initial.end_date || '',
    base_currency: initial.base_currency || 'MYR',
    photo_album_url: initial.photo_album_url || '',
    drive_folder_url: initial.drive_folder_url || '',
  });
  const set = (k) => (e) => setF((p) => ({ ...p, [k]: e.target.value }));

  function submit(e) {
    e.preventDefault();
    onSubmit({
      ...f,
      name: f.name.trim(),
      destination: f.destination.trim() || null,
      start_date: f.start_date || null,
      end_date: f.end_date || null,
      photo_album_url: f.photo_album_url.trim() || null,
      drive_folder_url: f.drive_folder_url.trim() || null,
    });
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <div>
        <span className="mb-1.5 block text-sm font-semibold text-ink/70">Vibe</span>
        <div className="flex flex-wrap gap-2">
          {TRIP_EMOJIS.map((em) => (
            <button
              type="button" key={em} onClick={() => setF((p) => ({ ...p, cover_emoji: em }))}
              className={cx('grid size-11 place-items-center rounded-2xl text-xl transition active:scale-90',
                f.cover_emoji === em ? 'scale-110 bg-butter ring-2 ring-ink' : 'bg-cream hover:bg-peach')}
            >
              {em}
            </button>
          ))}
        </div>
      </div>
      <Field label="Trip name"><Input required value={f.name} onChange={set('name')} placeholder="Bangkok Makan Trip 2027" /></Field>
      <Field label="Destination"><Input value={f.destination} onChange={set('destination')} placeholder="Bangkok, Thailand" /></Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Start"><Input type="date" value={f.start_date} onChange={set('start_date')} /></Field>
        <Field label="End"><Input type="date" min={f.start_date || undefined} value={f.end_date} onChange={set('end_date')} /></Field>
      </div>
      <Field label="Settle-up currency" hint="Everyone's balances are worked out in this currency.">
        <Select value={f.base_currency} onChange={set('base_currency')}>
          {CURRENCIES.map((c) => <option key={c}>{c}</option>)}
        </Select>
      </Field>
      <Field label="Google Photos shared album link" hint="Optional — Google Photos → Share → Create link.">
        <Input type="url" value={f.photo_album_url} onChange={set('photo_album_url')} placeholder="https://photos.app.goo.gl/..." />
      </Field>
      <Field label="Google Drive folder for documents" hint="Optional — in Google Drive: create a folder → Share → set to “Anyone with the link” → Copy link.">
        <Input type="url" value={f.drive_folder_url} onChange={set('drive_folder_url')} placeholder="https://drive.google.com/drive/folders/..." />
      </Field>
      <Button type="submit" variant="coral" size="lg" className="w-full justify-center" loading={busy}>{submitLabel}</Button>
    </form>
  );
}
