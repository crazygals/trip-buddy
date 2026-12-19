import { useMemo, useState } from 'react';
import { ArrowRight, Paperclip, Plus, QrCode } from 'lucide-react';
import BudgetCard from '../components/BudgetCard';
import { PrivateImage } from '../components/Files';
import { supabase } from '../lib/supabase';
import { useTripCtx } from '../hooks/useTripCtx';
import { useTripTable } from '../hooks/useTripTable';
import { useToast } from '../components/Toast';
import { computeBalances, simplifyDebts } from '../lib/settle';
import { EXPENSE_CATEGORIES, SETTLEMENT } from '../lib/constants';
import { fmtDate, money, todayISO } from '../lib/format';
import ExpenseForm from '../components/ExpenseForm';
import { Avatar, Button, Card, Chip, Empty, Fab, PageHeader, Sheet, Sticker, cx } from '../components/ui';

export default function Expenses() {
  const { trip, tripId, members, me } = useTripCtx();
  const toast = useToast();
  const { rows: expenses } = useTripTable('expenses', tripId, { order: 'expense_date', ascending: false });
  const { rows: splits } = useTripTable('expense_splits', tripId, { order: 'expense_id' });
  const [sheet, setSheet] = useState(null); // null | 'new' | expense
  const [filter, setFilter] = useState('all');
  const [settling, setSettling] = useState(null);
  const [paying, setPaying] = useState(null); // transfer whose QR is shown
  const cur = trip.base_currency;

  const memberById = useMemo(() => Object.fromEntries(members.map((m) => [m.id, m])), [members]);
  const balances = useMemo(() => computeBalances(members, expenses, splits), [members, expenses, splits]);
  const transfers = useMemo(() => simplifyDebts(balances), [balances]);

  const real = expenses.filter((e) => e.category !== 'settlement');
  const total = real.reduce((s, e) => s + Number(e.amount_base), 0);
  const myShare = balances.find((b) => b.id === me?.id)?.share ?? 0;
  const cats = Object.entries(EXPENSE_CATEGORIES)
    .map(([k, c]) => ({ k, ...c, total: real.filter((e) => e.category === k).reduce((s, e) => s + Number(e.amount_base), 0) }))
    .filter((c) => c.total > 0)
    .sort((a, b) => b.total - a.total);

  const shown = expenses.filter((e) => filter === 'all' || e.category === filter);
  const grouped = shown.reduce((acc, e) => {
    (acc[e.expense_date] ||= []).push(e);
    return acc;
  }, {});

  async function markPaid(t) {
    setSettling(t);
    const { error } = await supabase.rpc('save_expense', {
      p_expense: {
        trip_id: tripId, description: `💸 ${t.from.display_name} paid ${t.to.display_name}`,
        amount: t.amount, currency: cur, fx_rate: 1, category: 'settlement',
        expense_date: todayISO(), paid_by: t.from.id, split_type: 'custom',
      },
      p_splits: [{ member_id: t.to.id, share_amount: t.amount }],
    });
    setSettling(null);
    if (error) return toast(error.message, 'error');
    toast('Marked as paid 🎉');
  }

  return (
    <div>
      <PageHeader title="Money" emoji="💰" subtitle={`Everything settles in ${cur}`} />

      <div className="grid grid-cols-1 gap-3 md:grid-cols-3 md:gap-4">
        <Card className="bg-butter/60 p-5">
          <p className="text-xs font-bold uppercase tracking-wider text-ink/45">Group total</p>
          <p className="mt-1 font-display text-3xl font-extrabold">{money(total, cur)}</p>
          <p className="mt-1 text-sm font-semibold text-ink/55">Your share {money(myShare, cur)}</p>
          <div className="mt-4 flex h-3 overflow-hidden rounded-full bg-white/60">
            {cats.map((c) => <div key={c.k} style={{ width: `${(c.total / total) * 100}%`, background: c.bar }} title={c.label} />)}
          </div>
          <div className="mt-3 flex flex-wrap gap-1.5">
            {cats.map((c) => <Sticker key={c.k} emoji={c.emoji} label={money(c.total, cur)} bg="bg-white" tilt={false} />)}
          </div>
        </Card>

        {/* Who owes whom */}
        <Card className="p-5 md:col-span-2">
          <div className="mb-3 flex items-center justify-between">
            <p className="font-display text-lg font-bold">Who owes whom 🤝</p>
            <Sticker label={`${transfers.length} transfer${transfers.length === 1 ? '' : 's'}`} bg="bg-lavender" />
          </div>
          {transfers.length === 0 ? (
            <p className="rounded-2xl bg-mint/40 p-4 text-center font-semibold">Everyone's square! 🎉</p>
          ) : (
            <ul className="space-y-2">
              {transfers.map((t) => (
                <li key={`${t.from.id}-${t.to.id}`} className="flex flex-wrap items-center gap-2 rounded-2xl bg-cream p-2.5 pr-3">
                  <Avatar member={t.from} size="sm" />
                  <span className="truncate text-sm font-semibold">{t.from.display_name}</span>
                  <ArrowRight className="size-4 shrink-0 text-ink/40" />
                  <Avatar member={t.to} size="sm" />
                  <span className="truncate text-sm font-semibold">{t.to.display_name}</span>
                  <span className="ml-auto whitespace-nowrap font-display font-extrabold">{money(t.amount, cur)}</span>
                  <span className="flex gap-1.5 max-sm:w-full max-sm:justify-end">
                  <Button size="sm" variant="ghost" onClick={() => setPaying(t)} aria-label={`How to pay ${t.to.display_name}`}><QrCode className="size-4" /></Button>
                  <Button size="sm" variant="white" loading={settling === t} onClick={() => markPaid(t)}>Paid</Button>
                  </span>
                </li>
              ))}
            </ul>
          )}
          <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3">
            {balances.map((b) => (
              <div key={b.id} className="flex items-center gap-2 rounded-2xl border border-ink/[0.07] p-2">
                <Avatar member={b} size="sm" />
                <div className="min-w-0">
                  <p className="truncate text-xs font-semibold text-ink/60">{b.display_name}</p>
                  <p className={cx('text-sm font-extrabold', b.net > 0.009 ? 'text-emerald-600' : b.net < -0.009 ? 'text-coral' : '')}>
                    {b.net > 0 ? '+' : ''}{money(b.net, cur)}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </Card>
      </div>

      <div className="mt-4"><BudgetCard expenses={expenses} /></div>

      {/* Filters */}
      <div className="no-scrollbar -mx-4 mt-6 flex gap-2 overflow-x-auto px-4 pb-1">
        <Chip active={filter === 'all'} onClick={() => setFilter('all')}>All</Chip>
        {Object.entries(EXPENSE_CATEGORIES).map(([k, c]) => (
          <Chip key={k} active={filter === k} onClick={() => setFilter(k)}>{c.emoji} {c.label}</Chip>
        ))}
        <Chip active={filter === 'settlement'} onClick={() => setFilter('settlement')}>💸 Settle-ups</Chip>
      </div>

      {/* List */}
      <div className="mt-4 space-y-5">
        {Object.entries(grouped).map(([day, list]) => (
          <div key={day}>
            <p className="mb-2 px-1 font-hand text-2xl text-ink/60">{fmtDate(day, { weekday: 'long', day: 'numeric', month: 'short' })}</p>
            <div className="space-y-2">
              {list.map((e) => {
                const c = e.category === 'settlement' ? SETTLEMENT : EXPENSE_CATEGORIES[e.category];
                const payer = memberById[e.paid_by];
                return (
                  <Card as="button" lift key={e.id} onClick={() => setSheet(e)} className="flex w-full items-center gap-3 p-3 text-left">
                    <span className={cx('grid size-12 shrink-0 -rotate-3 place-items-center rounded-2xl text-2xl', c.bg)}>{c.emoji}</span>
                    <div className="min-w-0 flex-1">
                      <p className="flex items-center gap-1 truncate font-bold">{e.description}{e.receipt_path && <Paperclip className="size-3.5 shrink-0 text-ink/40" />}</p>
                      <p className="flex items-center gap-1 truncate text-xs font-semibold text-ink/50">
                        {payer?.avatar_emoji} {payer?.display_name} paid
                        {e.split_type === 'personal' && ' · personal'}
                        {e.split_type === 'equal' && ' · split equally'}
                        {e.split_type === 'custom' && e.category !== 'settlement' && ' · custom split'}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="font-display font-extrabold">{money(e.amount, e.currency)}</p>
                      {e.currency !== cur && <p className="text-xs font-semibold text-ink/45">≈ {money(e.amount_base, cur)}</p>}
                    </div>
                  </Card>
                );
              })}
            </div>
          </div>
        ))}
        {shown.length === 0 && (
          <Empty emoji="🧾" title="No expenses yet" text="Log the first one — boat noodles count too." />
        )}
      </div>

      <Sheet open={!!paying} onClose={() => setPaying(null)} title="Pay up 💸">
        {paying && (
          <div className="text-center">
            <p className="text-sm text-ink/60">{paying.from.display_name} pays {paying.to.display_name}</p>
            <p className="my-2 font-display text-4xl font-extrabold">{money(paying.amount, cur)}</p>
            {memberById[paying.to.id]?.payment_qr_path ? (
              <PrivateImage path={memberById[paying.to.id].payment_qr_path} alt="Payment QR" className="mx-auto my-3 aspect-square w-64 rounded-3xl border border-ink/10 object-contain p-2" />
            ) : (
              <p className="my-4 rounded-2xl bg-cream p-4 text-sm text-ink/60">{paying.to.display_name} hasn't added a DuitNow / bank QR yet. They can add one in <b>More → Trip &amp; crew</b>.</p>
            )}
            {memberById[paying.to.id]?.payment_note && (
              <p className="mb-3 whitespace-pre-line rounded-2xl bg-butter/50 p-3 text-sm font-semibold">{memberById[paying.to.id].payment_note}</p>
            )}
            <Button variant="coral" size="lg" className="w-full justify-center" loading={settling === paying}
              onClick={async () => { await markPaid(paying); setPaying(null); }}>I've paid ✅</Button>
          </div>
        )}
      </Sheet>

      <Fab onClick={() => setSheet('new')} label="Add expense"><Plus className="size-5" /> Expense</Fab>

      <Sheet open={!!sheet} onClose={() => setSheet(null)} title={sheet === 'new' ? 'New expense 🧾' : 'Edit expense'}>
        {sheet && (
          <ExpenseForm
            key={sheet === 'new' ? 'new' : sheet.id}
            expense={sheet === 'new' ? null : sheet}
            expenseSplits={sheet === 'new' ? [] : splits.filter((s) => s.expense_id === sheet.id)}
            onDone={() => setSheet(null)}
          />
        )}
      </Sheet>
    </div>
  );
}
