import { useMemo, useState } from 'react';
import { Check, Plus, Trash2 } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useTripCtx } from '../hooks/useTripCtx';
import { useTripTable } from '../hooks/useTripTable';
import { useToast } from '../components/Toast';
import { PACKING_CATEGORIES, PACKING_SUGGESTIONS } from '../lib/constants';
import { Avatar, Button, Card, Chip, Empty, Fab, Field, Input, PageHeader, Progress, Segmented, Sheet, Sticker, cx } from '../components/ui';

function vibe(pct) {
  if (pct === 100) return 'Ready to fly! ✈️';
  if (pct >= 70) return 'Almost there 🧳';
  if (pct >= 40) return 'Halfway packed 💪';
  if (pct > 0) return 'Good start 🌱';
  return "Let's get packing! 🎒";
}

function AddItem({ defaultShared, onDone }) {
  const { tripId, me } = useTripCtx();
  const toast = useToast();
  const [name, setName] = useState('');
  const [category, setCategory] = useState('clothes');
  const [qty, setQty] = useState(1);
  const [shared, setShared] = useState(defaultShared);
  const [busy, setBusy] = useState(false);

  async function add(e) {
    e?.preventDefault();
    if (!name.trim()) return;
    setBusy(true);
    const { error } = await supabase.from('packing_items').insert({
      trip_id: tripId, name: name.trim(), category, quantity: qty, is_shared: shared,
      owner_member_id: shared ? null : me?.id,
    });
    setBusy(false);
    if (error) return toast(error.message, 'error');
    toast(`Added ${name.trim()}`);
    setName('');
    setQty(1);
    if (onDone) onDone();
  }

  return (
    <form onSubmit={add} className="space-y-4">
      <Segmented className="w-full" value={shared ? 'shared' : 'mine'} onChange={(v) => setShared(v === 'shared')}
        options={[{ value: 'mine', label: '🙋 My item' }, { value: 'shared', label: '👯 Group item' }]} />
      <div className="grid grid-cols-5 gap-1.5">
        {Object.entries(PACKING_CATEGORIES).map(([k, c]) => (
          <button type="button" key={k} onClick={() => setCategory(k)}
            className={cx('flex flex-col items-center rounded-2xl border-2 py-2 text-[11px] font-bold transition active:scale-95',
              category === k ? `${c.bg} border-ink` : 'border-transparent bg-cream')}>
            <span className="text-xl">{c.emoji}</span>{c.label}
          </button>
        ))}
      </div>
      <div className="flex gap-2">
        <Field label="Item" className="flex-1"><Input autoFocus required value={name} onChange={(e) => setName(e.target.value)} placeholder="Power bank" /></Field>
        <Field label="Qty" className="w-20"><Input type="number" min={1} value={qty} onChange={(e) => setQty(Math.max(1, Number(e.target.value)))} /></Field>
      </div>
      <div className="flex flex-wrap gap-1.5">
        {PACKING_SUGGESTIONS[category].map((s) => (
          <button type="button" key={s} onClick={() => setName(s)} className="rounded-full bg-cream px-3 py-1 text-xs font-semibold transition hover:bg-butter active:scale-95">+ {s}</button>
        ))}
      </div>
      <Button type="submit" variant="coral" size="lg" className="w-full justify-center" loading={busy}>Add item</Button>
    </form>
  );
}

function ItemRow({ item, members, me, onToggle, onClaim, onDelete }) {
  const c = PACKING_CATEGORIES[item.category];
  const claimer = members.find((m) => m.id === item.claimed_by);
  return (
    <div className={cx('group flex items-center gap-3 rounded-2xl p-2 transition', item.is_packed ? 'bg-mint/25' : 'hover:bg-cream')}>
      <button onClick={onToggle} aria-label="Toggle packed"
        className={cx('grid size-8 shrink-0 place-items-center rounded-xl border-2 transition active:scale-75',
          item.is_packed ? 'rotate-6 border-emerald-500 bg-emerald-500 text-white' : 'border-ink/20 bg-white')}>
        {item.is_packed && <Check className="size-5" strokeWidth={3} />}
      </button>
      <span className={cx('min-w-0 flex-1 truncate font-semibold', item.is_packed && 'text-ink/40 line-through')}>
        {item.name}{item.quantity > 1 && <span className="ml-1 text-ink/40">×{item.quantity}</span>}
      </span>
      <Sticker emoji={c.emoji} bg={c.bg} className="hidden sm:inline-flex" />
      {item.is_shared && (
        claimer ? (
          <button onClick={onClaim} title={claimer.id === me?.id ? 'Unclaim' : `${claimer.display_name} is bringing it`}
            className="flex items-center gap-1 rounded-full bg-lavender/60 py-0.5 pl-0.5 pr-2 text-xs font-bold">
            <Avatar member={claimer} size="xs" /> {claimer.id === me?.id ? 'You' : claimer.display_name}
          </button>
        ) : (
          <button onClick={onClaim} className="rounded-full border border-dashed border-ink/30 px-2.5 py-1 text-xs font-bold text-ink/60 transition hover:bg-butter active:scale-95">
            I'll bring it
          </button>
        )
      )}
      <button onClick={onDelete} className="rounded-full p-1.5 text-ink/30 transition hover:bg-red-50 hover:text-red-500 md:opacity-0 md:group-hover:opacity-100" aria-label="Delete">
        <Trash2 className="size-4" />
      </button>
    </div>
  );
}

export default function Packing() {
  const { tripId, members, me } = useTripCtx();
  const { rows: items, setRows } = useTripTable('packing_items', tripId);
  const [view, setView] = useState('mine');
  const [who, setWho] = useState('all');
  const [adding, setAdding] = useState(false);

  const visible = useMemo(() => {
    if (view === 'shared') return items.filter((i) => i.is_shared);
    if (view === 'mine') return items.filter((i) => !i.is_shared && i.owner_member_id === me?.id);
    return items.filter((i) => !i.is_shared && (who === 'all' || i.owner_member_id === who));
  }, [items, view, who, me]);

  const pct = visible.length ? Math.round((visible.filter((i) => i.is_packed).length / visible.length) * 100) : 0;

  function patch(id, change) {
    setRows((rows) => rows.map((r) => (r.id === id ? { ...r, ...change } : r)));
    supabase.from('packing_items').update(change).eq('id', id).then();
  }
  function remove(id) {
    setRows((rows) => rows.filter((r) => r.id !== id));
    supabase.from('packing_items').delete().eq('id', id).then();
  }

  const groups = Object.entries(PACKING_CATEGORIES)
    .map(([k, c]) => ({ k, ...c, list: visible.filter((i) => i.category === k) }))
    .filter((g) => g.list.length);

  return (
    <div>
      <PageHeader title="Packing" emoji="🎒" subtitle="Everyone can see every list — no more three hair dryers." />

      <Card className="mb-4 overflow-hidden bg-gradient-to-br from-mint/70 to-sky/60 p-5">
        <div className="flex items-end justify-between">
          <div>
            <p className="font-display text-2xl font-extrabold">{vibe(pct)}</p>
            <p className="text-sm font-semibold text-ink/60">{visible.filter((i) => i.is_packed).length} of {visible.length} packed</p>
          </div>
          <p className="font-display text-4xl font-extrabold">{pct}%</p>
        </div>
        <div className="relative mt-4">
          <Progress value={pct} className="h-4 bg-white/60" color="bg-emerald-500" />
          <span className="absolute -top-2 text-2xl transition-all duration-700" style={{ left: `calc(${pct}% - 14px)` }}>🧳</span>
        </div>
      </Card>

      <Segmented className="w-full sm:w-auto" value={view} onChange={setView}
        options={[{ value: 'mine', label: '🙋 Mine' }, { value: 'shared', label: '👯 Group' }, { value: 'everyone', label: '👀 Everyone' }]} />

      {view === 'everyone' && (
        <div className="no-scrollbar -mx-4 mt-3 flex gap-2 overflow-x-auto px-4">
          <Chip active={who === 'all'} onClick={() => setWho('all')}>All</Chip>
          {members.map((m) => (
            <Chip key={m.id} active={who === m.id} onClick={() => setWho(m.id)}>{m.avatar_emoji} {m.display_name}</Chip>
          ))}
        </div>
      )}

      <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2">
        {groups.map((g) => (
          <Card key={g.k} className="p-4">
            <div className="mb-2 flex items-center justify-between">
              <Sticker emoji={g.emoji} label={g.label} bg={g.bg} size="md" />
              <span className="text-xs font-bold text-ink/40">{g.list.filter((i) => i.is_packed).length}/{g.list.length}</span>
            </div>
            <div className="space-y-0.5">
              {g.list.map((it) => (
                <div key={it.id}>
                  {view === 'everyone' && who === 'all' && (
                    <span className="ml-12 text-[11px] font-bold text-ink/40">
                      {members.find((m) => m.id === it.owner_member_id)?.display_name}
                    </span>
                  )}
                  <ItemRow
                    item={it} members={members} me={me}
                    onToggle={() => patch(it.id, { is_packed: !it.is_packed })}
                    onClaim={() => patch(it.id, { claimed_by: it.claimed_by === me?.id ? null : it.claimed_by ? it.claimed_by : me?.id })}
                    onDelete={() => remove(it.id)}
                  />
                </div>
              ))}
            </div>
          </Card>
        ))}
      </div>
      {groups.length === 0 && (
        <Empty emoji="🧦" title="Nothing here yet"
          text={view === 'shared' ? 'Add group stuff like a power bank or first aid kit, then claim who brings it.' : 'Add your own items — tap a suggestion to go faster.'} />
      )}

      <Fab onClick={() => setAdding(true)} label="Add item"><Plus className="size-5" /> Item</Fab>
      <Sheet open={adding} onClose={() => setAdding(false)} title="Add to the bag 🧳">
        {adding && <AddItem defaultShared={view === 'shared'} />}
      </Sheet>
    </div>
  );
}
