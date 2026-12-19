import { useState } from 'react';
import { Pencil } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useTripCtx } from '../hooks/useTripCtx';
import { useToast } from './Toast';
import { EXPENSE_CATEGORIES } from '../lib/constants';
import { money } from '../lib/format';
import { Button, Card, Field, Input, Progress, Sheet, cx } from './ui';

const tone = (pct) => (pct > 100 ? 'bg-red-500' : pct >= 80 ? 'bg-amber-400' : 'bg-emerald-500');

function BudgetForm({ onDone }) {
  const { trip, tripId, members, reloadTrip } = useTripCtx();
  const toast = useToast();
  const b = trip.budget || {};
  const [vals, setVals] = useState(() => Object.fromEntries(['total', ...Object.keys(EXPENSE_CATEGORIES)].map((k) => [k, b[k] ? String(b[k]) : ''])));
  const [busy, setBusy] = useState(false);

  async function save(e) {
    e.preventDefault();
    const budget = Object.fromEntries(Object.entries(vals).filter(([, v]) => Number(v) > 0).map(([k, v]) => [k, Number(v)]));
    setBusy(true);
    const { error } = await supabase.from('trips').update({ budget }).eq('id', tripId);
    setBusy(false);
    if (error) return toast(error.message, 'error');
    reloadTrip();
    toast('Budget saved');
    onDone();
  }

  const set = (k) => (e) => setVals((v) => ({ ...v, [k]: e.target.value.replace(/[^0-9.]/g, '') }));
  return (
    <form onSubmit={save} className="space-y-4">
      <p className="text-sm text-ink/60">Group budget in {trip.base_currency}. Leave a box empty to skip it.</p>
      <Field label="💰 Whole trip" hint={Number(vals.total) > 0 ? `≈ ${money(Number(vals.total) / Math.max(1, members.length), trip.base_currency)} per person` : undefined}>
        <Input inputMode="decimal" value={vals.total} onChange={set('total')} placeholder="e.g. 4000" />
      </Field>
      <div className="grid grid-cols-2 gap-3">
        {Object.entries(EXPENSE_CATEGORIES).map(([k, c]) => (
          <Field key={k} label={`${c.emoji} ${c.label}`}>
            <Input inputMode="decimal" value={vals[k]} onChange={set(k)} placeholder="—" />
          </Field>
        ))}
      </div>
      <Button type="submit" variant="coral" size="lg" className="w-full justify-center" loading={busy}>Save budget</Button>
    </form>
  );
}

export default function BudgetCard({ expenses }) {
  const { trip, members } = useTripCtx();
  const [editing, setEditing] = useState(false);
  const cur = trip.base_currency;
  const b = trip.budget || {};
  const real = expenses.filter((e) => e.category !== 'settlement');
  const spent = real.reduce((s, e) => s + Number(e.amount_base), 0);
  const catSpent = (k) => real.filter((e) => e.category === k).reduce((s, e) => s + Number(e.amount_base), 0);
  const rows = Object.entries(EXPENSE_CATEGORIES).filter(([k]) => b[k] > 0);
  const hasAny = b.total > 0 || rows.length > 0;
  const totalPct = b.total ? (spent / b.total) * 100 : 0;

  return (
    <Card className="p-5">
      <div className="mb-3 flex items-center justify-between">
        <p className="font-display text-lg font-bold">Budget 🎯</p>
        <Button variant="ghost" size="sm" onClick={() => setEditing(true)}><Pencil className="size-3.5" /> {hasAny ? 'Edit' : 'Set budget'}</Button>
      </div>
      {!hasAny && <p className="text-sm text-ink/55">Set a budget for the trip or per category, and get a warning before you overspend.</p>}
      {b.total > 0 && (
        <div className="mb-4">
          <div className="mb-1 flex items-end justify-between text-sm">
            <span className="font-semibold">Whole trip</span>
            <span className={cx('font-bold', totalPct > 100 && 'text-red-500')}>{money(spent, cur)} / {money(b.total, cur)}</span>
          </div>
          <Progress value={totalPct} color={tone(totalPct)} />
          <p className="mt-1 text-xs font-semibold text-ink/50">
            {totalPct > 100 ? `Over by ${money(spent - b.total, cur)} 😬` : `${money(b.total - spent, cur)} left · ${money((b.total - spent) / Math.max(1, members.length), cur)} per person`}
          </p>
        </div>
      )}
      <div className="space-y-2.5">
        {rows.map(([k, c]) => {
          const s = catSpent(k);
          const pct = (s / b[k]) * 100;
          return (
            <div key={k}>
              <div className="mb-1 flex justify-between text-xs font-semibold">
                <span>{c.emoji} {c.label}</span>
                <span className={cx(pct > 100 && 'text-red-500')}>{money(s, cur)} / {money(b[k], cur)}</span>
              </div>
              <Progress value={pct} color={tone(pct)} className="h-2" />
            </div>
          );
        })}
      </div>
      <Sheet open={editing} onClose={() => setEditing(false)} title="Trip budget 🎯">
        {editing && <BudgetForm onDone={() => setEditing(false)} />}
      </Sheet>
    </Card>
  );
}
