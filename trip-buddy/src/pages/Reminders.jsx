import { useEffect, useState } from 'react';
import { Mail, Pencil, Plus, Trash2, Users, X } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../hooks/useAuth';
import { useTripCtx } from '../hooks/useTripCtx';
import { useTripTable } from '../hooks/useTripTable';
import { useToast } from '../components/Toast';
import { REMINDER_TEMPLATES } from '../lib/constants';
import { fmtDateTime } from '../lib/format';
import { Button, Card, Empty, Fab, Field, Input, PageHeader, Sheet, Sticker, Textarea, cx } from '../components/ui';

const STATUS = {
  pending: { label: '⏳ Scheduled', bg: 'bg-butter' },
  sending: { label: '📤 Sending', bg: 'bg-sky' },
  sent: { label: '✅ Sent', bg: 'bg-mint' },
  failed: { label: '⚠️ Failed', bg: 'bg-rose' },
};

// datetime-local wants "YYYY-MM-DDTHH:mm" in local time
const toLocalInput = (d) => {
  const x = new Date(d);
  x.setMinutes(x.getMinutes() - x.getTimezoneOffset());
  return x.toISOString().slice(0, 16);
};

function ReminderForm({ reminder, crewEmails, onDone }) {
  const { tripId } = useTripCtx();
  const { user } = useAuth();
  const toast = useToast();
  const [title, setTitle] = useState(reminder?.title || '');
  const [message, setMessage] = useState(reminder?.message || '');
  const [when, setWhen] = useState(reminder ? toLocalInput(reminder.remind_at) : toLocalInput(Date.now() + 86400000));
  const [recipients, setRecipients] = useState(reminder?.recipients || [user.email]);
  const [draft, setDraft] = useState('');
  const [busy, setBusy] = useState(false);

  function addEmail(raw = draft) {
    const emails = raw.split(/[\s,;]+/).map((e) => e.trim().toLowerCase()).filter((e) => /^\S+@\S+\.\S+$/.test(e));
    if (emails.length) setRecipients((r) => [...new Set([...r, ...emails])]);
    setDraft('');
  }

  async function submit(e) {
    e.preventDefault();
    const list = draft ? [...new Set([...recipients, ...draft.split(/[\s,;]+/).filter(Boolean)])] : recipients;
    if (!list.length) return toast('Add at least one email', 'error');
    const at = new Date(when);
    if (at < new Date()) return toast('Pick a time in the future', 'error');
    setBusy(true);
    const row = {
      title: title.trim(), message: message.trim() || null, remind_at: at.toISOString(),
      recipients: list, status: 'pending', attempts: 0, last_error: null,
    };
    const { error } = reminder
      ? await supabase.from('reminders').update(row).eq('id', reminder.id)
      : await supabase.from('reminders').insert({ ...row, trip_id: tripId });
    setBusy(false);
    if (error) return toast(error.message, 'error');
    toast('Reminder scheduled ⏰');
    onDone();
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      {!reminder && (
        <div className="flex flex-wrap gap-1.5">
          {REMINDER_TEMPLATES.map((t) => (
            <button type="button" key={t} onClick={() => setTitle(t)} className="rounded-full bg-cream px-3 py-1 text-xs font-semibold transition hover:bg-butter active:scale-95">{t}</button>
          ))}
        </div>
      )}
      <Field label="Remind about"><Input required value={title} onChange={(e) => setTitle(e.target.value)} placeholder="✈️ Flight check-in opens" /></Field>
      <Field label="Message (optional)"><Textarea rows={2} value={message} onChange={(e) => setMessage(e.target.value)} placeholder="AirAsia AK880 — check in on the app, 48h before" /></Field>
      <Field label="Send at" hint="Your local time. Emails go out within a few minutes of this.">
        <Input type="datetime-local" required value={when} onChange={(e) => setWhen(e.target.value)} />
      </Field>
      <div>
        <div className="mb-1.5 flex items-center justify-between">
          <span className="text-sm font-semibold text-ink/70">Send to</span>
          {crewEmails.length > 0 && (
            <button type="button" onClick={() => setRecipients((r) => [...new Set([...r, ...crewEmails])])}
              className="flex items-center gap-1 text-xs font-bold text-coral"><Users className="size-3.5" /> Whole crew</button>
          )}
        </div>
        <div className="flex flex-wrap gap-1.5 rounded-2xl border border-ink/10 bg-cream/60 p-2">
          {recipients.map((r) => (
            <span key={r} className="flex items-center gap-1 rounded-full bg-white py-1 pl-3 pr-1 text-xs font-semibold shadow-soft">
              {r}
              <button type="button" onClick={() => setRecipients((x) => x.filter((y) => y !== r))} className="rounded-full p-0.5 hover:bg-cream" aria-label={`Remove ${r}`}>
                <X className="size-3" />
              </button>
            </span>
          ))}
          <input
            value={draft} onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => { if (['Enter', ',', ' '].includes(e.key)) { e.preventDefault(); addEmail(); } }}
            onBlur={() => addEmail()}
            placeholder="add email…" className="min-w-[8rem] flex-1 bg-transparent px-2 text-sm outline-none"
          />
        </div>
      </div>
      <Button type="submit" variant="coral" size="lg" className="w-full justify-center" loading={busy}>{reminder ? 'Save reminder' : 'Schedule reminder'}</Button>
    </form>
  );
}

export default function Reminders() {
  const { tripId, members, trip } = useTripCtx();
  const toast = useToast();
  const [scheduling, setScheduling] = useState(false);

  async function scheduleCountdown() {
    if (!trip.start_date) return toast('Set trip dates in Settings first', 'error');
    if (!crewEmails.length) return toast('No crew emails found', 'error');
    const plan = [[7, '🗓️ One week to go!'], [3, '🎒 3 days to go: time to pack!'], [1, '✈️ Tomorrow! Final checks']];
    const rows = plan.map(([d, title]) => {
      const at = new Date(`${trip.start_date}T09:00:00`);
      at.setDate(at.getDate() - d);
      return { trip_id: tripId, title: `${title} · ${trip.name}`, message: `${trip.name}${trip.destination ? ` to ${trip.destination}` : ''} starts in ${d} day${d > 1 ? 's' : ''}. Check the packing list and the plan in Trip Buddy!`, remind_at: at.toISOString(), recipients: crewEmails };
    }).filter((r) => new Date(r.remind_at) > new Date());
    if (!rows.length) return toast('The trip is too close for countdown emails', 'error');
    setScheduling(true);
    const { error } = await supabase.from('reminders').insert(rows);
    setScheduling(false);
    toast(error ? error.message : `${rows.length} countdown email${rows.length > 1 ? 's' : ''} scheduled 🎉`, error ? 'error' : 'ok');
  }
  const { rows: reminders } = useTripTable('reminders', tripId, { order: 'remind_at' });
  const [sheet, setSheet] = useState(null);
  const [crewEmails, setCrewEmails] = useState([]);

  useEffect(() => {
    const ids = members.filter((m) => m.user_id).map((m) => m.user_id);
    const invited = members.filter((m) => !m.user_id && m.invited_email).map((m) => m.invited_email);
    if (!ids.length) return setCrewEmails(invited);
    supabase.from('profiles').select('email').in('id', ids).then(({ data }) => {
      setCrewEmails([...new Set([...(data || []).map((p) => p.email).filter(Boolean), ...invited])]);
    });
  }, [members]);

  const upcoming = reminders.filter((r) => r.status !== 'sent');
  const done = reminders.filter((r) => r.status === 'sent').reverse();

  const Row = ({ r }) => (
    <Card lift className={cx('flex items-start gap-3 p-4', r.status === 'sent' && 'opacity-70')}>
      <div className="grid size-12 shrink-0 -rotate-3 place-items-center rounded-2xl bg-peach"><Mail className="size-5" /></div>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <p className="font-display text-lg font-bold leading-tight">{r.title}</p>
          <Sticker label={STATUS[r.status].label} bg={STATUS[r.status].bg} />
        </div>
        <p className="text-sm font-semibold text-ink/55">{fmtDateTime(r.remind_at)}</p>
        {r.message && <p className="mt-1 text-sm text-ink/70">{r.message}</p>}
        <p className="mt-1 truncate text-xs text-ink/45">→ {r.recipients.join(', ')}</p>
        {r.status === 'failed' && r.last_error && <p className="mt-1 text-xs text-red-500">{r.last_error}</p>}
      </div>
      <div className="flex flex-col gap-1">
        {r.status !== 'sent' && (
          <button onClick={() => setSheet(r)} className="rounded-full p-2 hover:bg-cream" aria-label="Edit"><Pencil className="size-4" /></button>
        )}
        <button onClick={() => window.confirm('Delete reminder?') && supabase.from('reminders').delete().eq('id', r.id).then()}
          className="rounded-full p-2 text-ink/40 hover:bg-red-50 hover:text-red-500" aria-label="Delete"><Trash2 className="size-4" /></button>
      </div>
    </Card>
  );

  return (
    <div>
      <PageHeader title="Reminders" emoji="⏰" subtitle="Scheduled emails so nobody forgets the passport." />
      {trip.start_date && !reminders.some((r) => r.title.includes('One week to go') || r.title.includes('3 days to go')) && (
        <Card className="mb-4 flex flex-wrap items-center gap-3 bg-gradient-to-r from-butter/70 to-peach/70 p-4">
          <span className="text-3xl">🎉</span>
          <div className="min-w-0 flex-1">
            <p className="font-bold">Countdown emails for the crew</p>
            <p className="text-xs text-ink/60">7, 3 and 1 day before the trip, sent at 9am to everyone.</p>
          </div>
          <Button size="sm" loading={scheduling} onClick={scheduleCountdown}>Schedule</Button>
        </Card>
      )}
      <div className="space-y-3">{upcoming.map((r) => <Row key={r.id} r={r} />)}</div>
      {upcoming.length === 0 && <Empty emoji="🔔" title="No reminders yet" text="Try “Flight check-in” 48 hours before take-off." />}
      {done.length > 0 && (
        <>
          <p className="mb-2 mt-8 px-1 font-hand text-2xl text-ink/55">Already sent</p>
          <div className="space-y-3">{done.map((r) => <Row key={r.id} r={r} />)}</div>
        </>
      )}
      <Fab onClick={() => setSheet('new')} label="Add reminder"><Plus className="size-5" /> Reminder</Fab>
      <Sheet open={!!sheet} onClose={() => setSheet(null)} title={sheet === 'new' ? 'New reminder ⏰' : 'Edit reminder'}>
        {sheet && <ReminderForm key={sheet === 'new' ? 'new' : sheet.id} reminder={sheet === 'new' ? null : sheet} crewEmails={crewEmails} onDone={() => setSheet(null)} />}
      </Sheet>
    </div>
  );
}
