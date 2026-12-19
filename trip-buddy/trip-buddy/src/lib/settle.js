import { round2 } from './format';

/**
 * Net balance per member in the trip's base currency.
 * net > 0 → the group owes them; net < 0 → they owe the group.
 */
export function computeBalances(members, expenses, splits) {
  const byExpense = Object.fromEntries(expenses.map((e) => [e.id, e]));
  const map = Object.fromEntries(members.map((m) => [m.id, { ...m, paid: 0, share: 0 }]));

  for (const e of expenses) {
    if (map[e.paid_by]) map[e.paid_by].paid += Number(e.amount_base);
  }
  for (const s of splits) {
    const e = byExpense[s.expense_id];
    if (e && map[s.member_id]) map[s.member_id].share += round2(Number(s.share_amount) * Number(e.fx_rate));
  }
  return Object.values(map).map((m) => ({
    ...m,
    paid: round2(m.paid),
    share: round2(m.share),
    net: round2(m.paid - m.share),
  }));
}

/**
 * Fewest-transfers settlement (greedy: biggest debtor pays biggest creditor).
 * Returns [{ from, to, amount }] where from/to are member objects.
 */
export function simplifyDebts(balances) {
  const creditors = balances.filter((b) => b.net > 0.009).map((b) => ({ m: b, amt: b.net }));
  const debtors = balances.filter((b) => b.net < -0.009).map((b) => ({ m: b, amt: -b.net }));
  creditors.sort((a, b) => b.amt - a.amt);
  debtors.sort((a, b) => b.amt - a.amt);

  const out = [];
  let i = 0;
  let j = 0;
  while (i < debtors.length && j < creditors.length) {
    const pay = round2(Math.min(debtors[i].amt, creditors[j].amt));
    if (pay > 0) out.push({ from: debtors[i].m, to: creditors[j].m, amount: pay });
    debtors[i].amt = round2(debtors[i].amt - pay);
    creditors[j].amt = round2(creditors[j].amt - pay);
    if (debtors[i].amt <= 0.009) i++;
    if (creditors[j].amt <= 0.009) j++;
  }
  return out;
}

/** Split an amount equally to the cent; leftover cents go to the first people. */
export function equalShares(amount, memberIds) {
  const cents = Math.round(Number(amount) * 100);
  const n = memberIds.length;
  if (!n) return [];
  const base = Math.floor(cents / n);
  let rem = cents - base * n;
  return memberIds.map((id) => {
    const extra = rem > 0 ? 1 : 0;
    rem -= extra;
    return { member_id: id, share_amount: (base + extra) / 100 };
  });
}
