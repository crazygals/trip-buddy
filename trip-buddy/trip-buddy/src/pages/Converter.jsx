import { useEffect, useMemo, useState } from 'react';
import { ArrowDownUp } from 'lucide-react';
import { useTripCtx } from '../hooks/useTripCtx';
import { getRates } from '../lib/currency';
import { CURRENCIES } from '../lib/constants';
import { money } from '../lib/format';
import { Card, PageHeader, Select, Sticker, cx } from '../components/ui';

const QUICK = [1, 5, 10, 20, 50, 100, 500, 1000];

export default function Converter() {
  const { trip } = useTripCtx();
  const [from, setFrom] = useState(trip.base_currency === 'MYR' ? 'THB' : trip.base_currency);
  const [to, setTo] = useState(trip.base_currency);
  const [amount, setAmount] = useState('100');
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [spin, setSpin] = useState(false);

  useEffect(() => {
    setError(null);
    getRates(from).then(setData).catch(() => setError('Could not load rates — check your connection.'));
  }, [from]);

  const rate = data?.rates?.[to];
  const all = useMemo(() => {
    const keys = Object.keys(data?.rates || {});
    return [...CURRENCIES, ...keys.filter((k) => !CURRENCIES.includes(k)).sort()];
  }, [data]);

  function swap() {
    setSpin((s) => !s);
    setFrom(to);
    setTo(from);
  }

  return (
    <div className="mx-auto max-w-xl">
      <PageHeader title="Converter" emoji="💱" subtitle="Daily rates · works offline with the last rates you loaded." />

      <Card className="p-5">
        <div className="rounded-3xl bg-cream p-4">
          <div className="flex items-center gap-2">
            <Select value={from} onChange={(e) => setFrom(e.target.value)} className="w-28 bg-white font-bold">
              {all.map((c) => <option key={c}>{c}</option>)}
            </Select>
            <input
              inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value.replace(/[^0-9.]/g, ''))}
              className="min-w-0 flex-1 bg-transparent text-right font-display text-4xl font-extrabold outline-none"
            />
          </div>
        </div>

        <div className="relative z-10 -my-4 flex justify-center">
          <button onClick={swap} aria-label="Swap currencies"
            className={cx('grid size-12 place-items-center rounded-full border-4 border-white bg-coral text-white shadow-lift transition-transform duration-500 active:scale-90', spin && 'rotate-180')}>
            <ArrowDownUp className="size-5" />
          </button>
        </div>

        <div className="rounded-3xl bg-butter/60 p-4">
          <div className="flex items-center gap-2">
            <Select value={to} onChange={(e) => setTo(e.target.value)} className="w-28 bg-white font-bold">
              {all.map((c) => <option key={c}>{c}</option>)}
            </Select>
            <p className="min-w-0 flex-1 truncate text-right font-display text-4xl font-extrabold">
              {rate ? (Number(amount || 0) * rate).toLocaleString('en-MY', { maximumFractionDigits: 2 }) : '—'}
            </p>
          </div>
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 text-sm">
          {rate && <Sticker label={`1 ${from} = ${rate.toPrecision(5)} ${to}`} bg="bg-lavender" size="md" />}
          {data?.stale && <Sticker label="Offline — last saved rates" bg="bg-rose" />}
          {error && <p className="text-red-500">{error}</p>}
        </div>
      </Card>

      {rate && (
        <Card className="mt-4 p-5">
          <p className="mb-3 font-display text-lg font-bold">Pocket cheat sheet 🧾</p>
          <div className="grid grid-cols-2 gap-2">
            {QUICK.map((q) => (
              <button key={q} onClick={() => setAmount(String(q))}
                className="flex items-center justify-between rounded-2xl bg-cream px-3 py-2.5 text-sm transition hover:bg-peach active:scale-95">
                <span className="font-semibold">{q.toLocaleString()} {from}</span>
                <span className="font-display font-extrabold">{money(q * rate, to)}</span>
              </button>
            ))}
          </div>
        </Card>
      )}
    </div>
  );
}
