import { useMemo, useState } from 'react';
import { Lock, Plus, Trash2, Unlock, X } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../hooks/useAuth';
import { useTripCtx } from '../hooks/useTripCtx';
import { useTripTable } from '../hooks/useTripTable';
import { useToast } from '../components/Toast';
import { Avatar, Button, Card, Empty, Fab, Field, Input, PageHeader, Segmented, Sheet, Sticker, cx } from '../components/ui';

function NewPoll({ onDone }) {
  const { tripId } = useTripCtx();
  const toast = useToast();
  const [question, setQuestion] = useState('');
  const [options, setOptions] = useState(['', '']);
  const [multi, setMulti] = useState(false);
  const [busy, setBusy] = useState(false);

  async function create(e) {
    e.preventDefault();
    const opts = options.map((o) => o.trim()).filter(Boolean);
    if (opts.length < 2) return toast('Add at least 2 options', 'error');
    setBusy(true);
    const { data: poll, error } = await supabase.from('polls').insert({ trip_id: tripId, question: question.trim(), multi }).select().single();
    if (!error) {
      const { error: e2 } = await supabase.from('poll_options').insert(opts.map((label, i) => ({ poll_id: poll.id, trip_id: tripId, label, position: i })));
      if (e2) toast(e2.message, 'error');
    } else toast(error.message, 'error');
    setBusy(false);
    if (!error) onDone();
  }

  return (
    <form onSubmit={create} className="space-y-4">
      <Field label="Question"><Input required autoFocus value={question} onChange={(e) => setQuestion(e.target.value)} placeholder="Dinner tonight?" /></Field>
      <div className="space-y-2">
        <span className="block text-sm font-semibold text-ink/70">Options</span>
        {options.map((o, i) => (
          <div key={i} className="flex gap-2">
            <Input value={o} onChange={(e) => setOptions((x) => x.map((v, j) => (j === i ? e.target.value : v)))} placeholder={`Option ${i + 1}`} />
            {options.length > 2 && (
              <Button type="button" variant="ghost" size="icon" onClick={() => setOptions((x) => x.filter((_, j) => j !== i))} aria-label="Remove option"><X className="size-4" /></Button>
            )}
          </div>
        ))}
        <Button type="button" variant="ghost" size="sm" onClick={() => setOptions((x) => [...x, ''])}><Plus className="size-4" /> Add option</Button>
      </div>
      <Segmented className="w-full" value={multi ? 'multi' : 'single'} onChange={(v) => setMulti(v === 'multi')}
        options={[{ value: 'single', label: '☝️ Pick one' }, { value: 'multi', label: '🙌 Pick many' }]} />
      <Button type="submit" variant="coral" size="lg" className="w-full justify-center" loading={busy}>Start poll 🗳️</Button>
    </form>
  );
}

function PollCard({ poll, options, votes, members, me, isCreator }) {
  const toast = useToast();
  const [adding, setAdding] = useState('');
  const total = new Set(votes.map((v) => v.member_id)).size;
  const maxVotes = Math.max(0, ...options.map((o) => votes.filter((v) => v.option_id === o.id).length));

  async function vote(opt) {
    if (poll.closed || !me) return;
    const mine = votes.find((v) => v.option_id === opt.id && v.member_id === me.id);
    if (mine) {
      await supabase.from('poll_votes').delete().eq('option_id', opt.id).eq('member_id', me.id);
      return;
    }
    if (!poll.multi) await supabase.from('poll_votes').delete().eq('poll_id', poll.id).eq('member_id', me.id);
    const { error } = await supabase.from('poll_votes').insert({ poll_id: poll.id, option_id: opt.id, member_id: me.id, trip_id: poll.trip_id });
    if (error) toast(error.message, 'error');
  }

  async function addOption(e) {
    e.preventDefault();
    if (!adding.trim()) return;
    await supabase.from('poll_options').insert({ poll_id: poll.id, trip_id: poll.trip_id, label: adding.trim(), position: options.length });
    setAdding('');
  }

  return (
    <Card className={cx('p-5', poll.closed && 'opacity-80')}>
      <div className="mb-3 flex items-start justify-between gap-2">
        <div>
          <p className="font-display text-xl font-bold leading-tight">{poll.question}</p>
          <div className="mt-1 flex flex-wrap gap-1.5">
            <Sticker label={poll.multi ? 'Pick many' : 'Pick one'} bg="bg-lavender" tilt={false} />
            {poll.closed && <Sticker label="🔒 Closed" bg="bg-ink/10" tilt={false} />}
            <Sticker label={`${total} voted`} bg="bg-butter" tilt={false} />
          </div>
        </div>
        {isCreator && (
          <div className="flex gap-1">
            <Button variant="ghost" size="iconSm" aria-label={poll.closed ? 'Reopen poll' : 'Close poll'}
              onClick={() => supabase.from('polls').update({ closed: !poll.closed }).eq('id', poll.id).then()}>
              {poll.closed ? <Unlock className="size-4" /> : <Lock className="size-4" />}
            </Button>
            <Button variant="ghost" size="iconSm" aria-label="Delete poll"
              onClick={() => window.confirm('Delete this poll?') && supabase.from('polls').delete().eq('id', poll.id).then()}>
              <Trash2 className="size-4" />
            </Button>
          </div>
        )}
      </div>

      <div className="space-y-2">
        {options.map((o) => {
          const vs = votes.filter((v) => v.option_id === o.id);
          const pct = total ? (vs.length / total) * 100 : 0;
          const mine = vs.some((v) => v.member_id === me?.id);
          const leader = poll.closed && vs.length > 0 && vs.length === maxVotes;
          return (
            <button key={o.id} onClick={() => vote(o)} disabled={poll.closed}
              className={cx('relative w-full overflow-hidden rounded-2xl border-2 p-3 text-left transition active:scale-[0.98]',
                mine ? 'border-ink' : 'border-ink/10 hover:border-ink/30')}>
              <div className={cx('absolute inset-y-0 left-0 transition-all duration-500', mine ? 'bg-coral/25' : 'bg-ink/[0.06]')} style={{ width: `${pct}%` }} />
              <div className="relative flex items-center gap-2">
                <span className="flex-1 font-semibold">{leader && '🏆 '}{o.label}</span>
                <div className="flex -space-x-1.5">
                  {vs.slice(0, 5).map((v) => <Avatar key={v.member_id} member={members.find((m) => m.id === v.member_id)} size="xs" />)}
                </div>
                <span className="w-10 text-right text-sm font-bold">{Math.round(pct)}%</span>
              </div>
            </button>
          );
        })}
      </div>
      {!poll.closed && (
        <form onSubmit={addOption} className="mt-3 flex gap-2">
          <Input value={adding} onChange={(e) => setAdding(e.target.value)} placeholder="Add another option…" className="h-10" />
          <Button type="submit" variant="ghost" size="sm" className="h-10">Add</Button>
        </form>
      )}
    </Card>
  );
}

export default function Polls() {
  const { tripId, members, me } = useTripCtx();
  const { user } = useAuth();
  const { rows: polls } = useTripTable('polls', tripId, { order: 'created_at', ascending: false });
  const { rows: options } = useTripTable('poll_options', tripId, { order: 'position' });
  const { rows: votes } = useTripTable('poll_votes', tripId);
  const [creating, setCreating] = useState(false);

  const sorted = useMemo(() => [...polls].sort((a, b) => Number(a.closed) - Number(b.closed)), [polls]);

  return (
    <div className="mx-auto max-w-2xl">
      <PageHeader title="Polls" emoji="🗳️" subtitle="Settle it democratically: tap to vote, results update live." />
      <div className="space-y-4">
        {sorted.map((p) => (
          <PollCard key={p.id} poll={p} members={members} me={me} isCreator={p.created_by === user.id}
            options={options.filter((o) => o.poll_id === p.id)} votes={votes.filter((v) => v.poll_id === p.id)} />
        ))}
      </div>
      {polls.length === 0 && <Empty emoji="🗳️" title="No polls yet" text="“Jay Fai or Thipsamai tonight?” Start one and let the crew vote." />}
      <Fab onClick={() => setCreating(true)} label="New poll"><Plus className="size-5" /> Poll</Fab>
      <Sheet open={creating} onClose={() => setCreating(false)} title="New poll 🗳️">
        {creating && <NewPoll onDone={() => setCreating(false)} />}
      </Sheet>
    </div>
  );
}
