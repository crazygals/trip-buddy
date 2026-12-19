import { useEffect, useState } from 'react';
import { Camera, RefreshCw, Trash2, X } from 'lucide-react';
import { removeTripFile, uploadTripFile, openTripFile } from '../lib/storage';
import { FilePick, PrivateImage } from './Files';
import { supabase } from '../lib/supabase';
import { useTripCtx } from '../hooks/useTripCtx';
import { useToast } from './Toast';
import { CURRENCIES, EXPENSE_CATEGORIES } from '../lib/constants';
import { equalShares } from '../lib/settle';
import { rateToBase } from '../lib/currency';
import { money, round2, todayISO } from '../lib/format';
import { Avatar, Button, Field, Input, Segmented, Select, Textarea, cx } from './ui';

export default function ExpenseForm({ expense, expenseSplits = [], onDone }) {
  const { trip, members, me } = useTripCtx();
  const toast = useToast();
  const base = trip.base_currency;
  const editing = Boolean(expense);

  const [amount, setAmount] = useState(expense ? String(expense.amount) : '');
  const [currency, setCurrency] = useState(expense?.currency || base);
  const [fxRate, setFxRate] = useState(expense ? String(expense.fx_rate) : '1');
  const [fxLoading, setFxLoading] = useState(false);
  const [description, setDescription] = useState(expense?.description || '');
  const [category, setCategory] = useState(expense?.category || 'food');
  const [date, setDate] = useState(expense?.expense_date || todayISO());
  const [paidBy, setPaidBy] = useState(expense?.paid_by || me?.id || members[0]?.id);
  const [splitType, setSplitType] = useState(expense?.split_type || 'equal');
  const [selected, setSelected] = useState(
    () => new Set(expense && expense.split_type === 'equal' ? expenseSplits.map((s) => s.member_id) : members.map((m) => m.id)),
  );
  const [custom, setCustom] = useState(() =>
    Object.fromEntries(expense?.split_type === 'custom' ? expenseSplits.map((s) => [s.member_id, String(s.share_amount)]) : []),
  );
  const [notes, setNotes] = useState(expense?.notes || '');
  const [receipt, setReceipt] = useState(expense?.receipt_path || null);
  const [uploading, setUploading] = useState(false);

  async function pickReceipt(file) {
    setUploading(true);
    try {
      const path = await uploadTripFile(trip.id, 'receipts', file, 8);
      if (receipt && receipt !== expense?.receipt_path) removeTripFile(receipt);
      setReceipt(path);
    } catch (err) {
      toast(err.message, 'error');
    }
    setUploading(false);
  }
  const [busy, setBusy] = useState(false);

  async function fetchRate(cur = currency) {
    if (cur === base) return setFxRate('1');
    setFxLoading(true);
    try {
      const r = await rateToBase(cur, base);
      if (r) setFxRate(String(Number(r.toPrecision(6))));
      else toast(`No live rate for ${cur} — type it in`, 'error');
    } catch {
      toast('Could not fetch rate — type it in', 'error');
    }
    setFxLoading(false);
  }

  useEffect(() => {
    if (!editing || currency !== expense.currency) fetchRate(currency);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currency]);

  const amt = round2(amount);
  const customSum = round2(Object.values(custom).reduce((s, v) => s + (Number(v) || 0), 0));
  const remaining = round2(amt - customSum);
  const equalEach = selected.size ? amt / selected.size : 0;

  function toggle(id) {
    setSelected((s) => {
      const n = new Set(s);
      n.has(id) ? n.delete(id) : n.add(id);
      return n;
    });
  }

  async function submit(e) {
    e.preventDefault();
    if (!(amt > 0)) return toast('Enter an amount', 'error');
    let splits = [];
    if (splitType === 'equal') {
      if (!selected.size) return toast('Pick who is splitting', 'error');
      splits = equalShares(amt, members.filter((m) => selected.has(m.id)).map((m) => m.id));
    } else if (splitType === 'custom') {
      if (Math.abs(remaining) > 0.01) return toast(`Shares are off by ${money(remaining, currency)}`, 'error');
      splits = Object.entries(custom).filter(([, v]) => Number(v) > 0).map(([id, v]) => ({ member_id: id, share_amount: round2(v) }));
    }
    setBusy(true);
    const { data: savedId, error } = await supabase.rpc('save_expense', {
      p_expense: {
        id: expense?.id ?? null,
        trip_id: trip.id,
        description: description.trim() || EXPENSE_CATEGORIES[category]?.label,
        amount: amt,
        currency,
        fx_rate: Number(fxRate) || 1,
        category,
        expense_date: date,
        paid_by: paidBy,
        split_type: splitType,
        notes: notes.trim() || null,
      },
      p_splits: splits,
    });
    if (!error && receipt !== (expense?.receipt_path ?? null)) {
      await supabase.from('expenses').update({ receipt_path: receipt }).eq('id', savedId);
      if (expense?.receipt_path) removeTripFile(expense.receipt_path);
    }
    setBusy(false);
    if (error) return toast(error.message, 'error');
    toast(editing ? 'Expense updated' : 'Expense added');
    onDone();
  }

  async function remove() {
    if (!window.confirm('Delete this expense?')) return;
    const { error } = await supabase.from('expenses').delete().eq('id', expense.id);
    if (error) return toast(error.message, 'error');
    if (expense.receipt_path) removeTripFile(expense.receipt_path);
    toast('Expense deleted');
    onDone();
  }

  return (
    <form onSubmit={submit} className="space-y-5">
      {/* Amount */}
      <div className="flex items-stretch gap-2 rounded-3xl bg-cream p-2">
        <Select value={currency} onChange={(e) => setCurrency(e.target.value)} className="h-16 w-28 rounded-2xl border-0 bg-white font-bold">
          {[...new Set([base, ...CURRENCIES])].map((c) => <option key={c}>{c}</option>)}
        </Select>
        <input
          autoFocus={!editing} required inputMode="decimal" value={amount}
          onChange={(e) => setAmount(e.target.value.replace(/[^0-9.]/g, ''))}
          placeholder="0.00"
          className="h-16 min-w-0 flex-1 bg-transparent px-2 text-right font-display text-4xl font-extrabold outline-none placeholder:text-ink/20"
        />
      </div>
      {currency !== base && (
        <div className="-mt-2 flex items-center gap-2 rounded-2xl bg-sky/40 px-3 py-2 text-sm">
          <span className="font-semibold">1 {currency} =</span>
          <input value={fxRate} onChange={(e) => setFxRate(e.target.value.replace(/[^0-9.]/g, ''))} inputMode="decimal"
            className="w-24 rounded-xl bg-white px-2 py-1 font-semibold outline-none" />
          <span className="font-semibold">{base}</span>
          <button type="button" onClick={() => fetchRate()} className="ml-auto rounded-full p-1.5 hover:bg-white/70" aria-label="Refresh rate">
            <RefreshCw className={cx('size-4', fxLoading && 'animate-spin')} />
          </button>
          {amt > 0 && <span className="font-bold">≈ {money(amt * (Number(fxRate) || 0), base)}</span>}
        </div>
      )}

      <Field label="What for?">
        <Input value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Boat noodles at Victory Monument" />
      </Field>

      <div>
        <span className="mb-1.5 block text-sm font-semibold text-ink/70">Category</span>
        <div className="grid grid-cols-3 gap-2">
          {Object.entries(EXPENSE_CATEGORIES).map(([k, c]) => (
            <button
              type="button" key={k} onClick={() => setCategory(k)}
              className={cx('flex flex-col items-center gap-0.5 rounded-2xl border-2 py-2.5 text-xs font-bold transition active:scale-95',
                category === k ? `${c.bg} border-ink` : 'border-transparent bg-cream hover:bg-white')}
            >
              <span className={cx('text-2xl transition', category === k && 'scale-110 -rotate-6')}>{c.emoji}</span>{c.label}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <Field label="Date"><Input type="date" value={date} onChange={(e) => setDate(e.target.value)} /></Field>
        <Field label="Who paid?">
          <Select value={paidBy} onChange={(e) => setPaidBy(e.target.value)}>
            {members.map((m) => <option key={m.id} value={m.id}>{m.avatar_emoji} {m.display_name}</option>)}
          </Select>
        </Field>
      </div>

      <div>
        <span className="mb-1.5 block text-sm font-semibold text-ink/70">Split</span>
        <Segmented
          className="w-full" value={splitType} onChange={setSplitType}
          options={[{ value: 'personal', label: '🙋 Personal' }, { value: 'equal', label: '⚖️ Equally' }, { value: 'custom', label: '✏️ Custom' }]}
        />
        {splitType === 'personal' && <p className="mt-2 text-sm text-ink/55">Only for the payer — no one owes anything.</p>}

        {splitType === 'equal' && (
          <div className="mt-3 flex flex-wrap gap-2">
            {members.map((m) => (
              <button type="button" key={m.id} onClick={() => toggle(m.id)}
                className={cx('flex items-center gap-1.5 rounded-full border-2 py-1 pl-1 pr-3 text-sm font-semibold transition active:scale-95',
                  selected.has(m.id) ? 'border-ink bg-white' : 'border-transparent bg-cream opacity-50')}>
                <Avatar member={m} size="sm" /> {m.display_name}
              </button>
            ))}
            {selected.size > 0 && amt > 0 && (
              <p className="w-full text-sm font-semibold text-ink/60">{money(equalEach, currency)} each</p>
            )}
          </div>
        )}

        {splitType === 'custom' && (
          <div className="mt-3 space-y-2">
            {members.map((m) => (
              <div key={m.id} className="flex items-center gap-2">
                <Avatar member={m} size="sm" />
                <span className="flex-1 truncate text-sm font-semibold">{m.display_name}</span>
                <Input
                  inputMode="decimal" placeholder="0.00" className="h-10 w-28 text-right"
                  value={custom[m.id] ?? ''} onChange={(e) => setCustom((c) => ({ ...c, [m.id]: e.target.value.replace(/[^0-9.]/g, '') }))}
                />
              </div>
            ))}
            <p className={cx('text-right text-sm font-bold', Math.abs(remaining) < 0.01 ? 'text-emerald-600' : 'text-coral')}>
              {Math.abs(remaining) < 0.01 ? 'Adds up ✅' : `${money(remaining, currency)} left to assign`}
            </p>
          </div>
        )}
      </div>

      <div>
        <span className="mb-1.5 block text-sm font-semibold text-ink/70">Receipt</span>
        {receipt ? (
          <div className="relative inline-block">
            <PrivateImage path={receipt} alt="Receipt" onClick={() => openTripFile(receipt)}
              className="h-28 w-28 cursor-zoom-in rounded-2xl border border-ink/10 object-cover" />
            <button type="button" onClick={() => setReceipt(null)} aria-label="Remove receipt"
              className="absolute -right-2 -top-2 grid size-7 place-items-center rounded-full bg-ink text-white shadow-soft">
              <X className="size-3.5" />
            </button>
          </div>
        ) : (
          <FilePick onFile={pickReceipt} disabled={uploading}
            className="flex h-20 w-full items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-ink/15 bg-cream/60 text-sm font-semibold text-ink/60 transition hover:border-coral hover:text-coral active:scale-[0.98]">
            <Camera className="size-5" /> {uploading ? 'Uploading…' : 'Snap or attach receipt'}
          </FilePick>
        )}
      </div>

      <Field label="Notes"><Textarea value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Optional" rows={2} /></Field>

      <div className="flex gap-2">
        {editing && <Button type="button" variant="danger" size="icon" onClick={remove} aria-label="Delete"><Trash2 className="size-4" /></Button>}
        <Button type="submit" variant="coral" size="lg" className="flex-1 justify-center" loading={busy}>
          {editing ? 'Save changes' : 'Add expense'}
        </Button>
      </div>
    </form>
  );
}
