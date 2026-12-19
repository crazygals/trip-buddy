export const round2 = (n) => Math.round((Number(n) || 0) * 100) / 100;

export function money(n, cur = 'MYR') {
  try {
    return new Intl.NumberFormat('en-MY', { style: 'currency', currency: cur, maximumFractionDigits: 2 }).format(Number(n) || 0);
  } catch {
    return `${cur} ${(Number(n) || 0).toFixed(2)}`;
  }
}

/** Local date as YYYY-MM-DD */
export const todayISO = () => new Date().toLocaleDateString('en-CA');

const parseDay = (d) => new Date(`${d}T00:00:00`);

export function fmtDate(d, opts = { day: 'numeric', month: 'short' }) {
  if (!d) return '';
  return parseDay(d).toLocaleDateString('en-MY', opts);
}

export const fmtTime = (t) => (t ? t.slice(0, 5) : '');

export function fmtDateTime(ts) {
  return new Date(ts).toLocaleString('en-MY', { dateStyle: 'medium', timeStyle: 'short' });
}

/** Inclusive list of YYYY-MM-DD between two dates */
export function daysBetween(start, end) {
  if (!start || !end) return [];
  const out = [];
  const d = new Date(`${start}T00:00:00Z`);
  const last = new Date(`${end}T00:00:00Z`);
  while (d <= last && out.length < 60) {
    out.push(d.toISOString().slice(0, 10));
    d.setUTCDate(d.getUTCDate() + 1);
  }
  return out;
}

export function diffDays(a, b) {
  return Math.round((parseDay(b) - parseDay(a)) / 86400000);
}

export function tripStatus(trip) {
  if (!trip?.start_date) return { label: 'Dates TBD', tone: 'bg-white/70' };
  const today = todayISO();
  const toGo = diffDays(today, trip.start_date);
  if (toGo > 0) return { label: toGo === 1 ? 'Tomorrow! 🎉' : `${toGo} days to go`, tone: 'bg-butter' };
  const end = trip.end_date || trip.start_date;
  if (diffDays(today, end) >= 0) {
    const day = diffDays(trip.start_date, today) + 1;
    const total = diffDays(trip.start_date, end) + 1;
    return { label: `Day ${day} of ${total} ✨`, tone: 'bg-mint' };
  }
  return { label: 'Trip wrapped 💛', tone: 'bg-lavender' };
}

export const mapsLink = (q) => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(q)}`;
export const wazeLink = (q) => `https://waze.com/ul?q=${encodeURIComponent(q)}&navigate=yes`;

export function domainOf(url) {
  try { return new URL(url).hostname.replace(/^www\./, ''); } catch { return url; }
}
