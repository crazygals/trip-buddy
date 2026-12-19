// Free, no-key exchange rates (updated daily). Cached in the browser for 6 hours,
// and the last good copy is used if you're offline mid-trip.
const TTL = 6 * 60 * 60 * 1000;

function readCache(key) {
  try { return JSON.parse(localStorage.getItem(key)); } catch { return null; }
}

export async function getRates(base = 'MYR') {
  const key = `tb:rates:${base}`;
  const cached = readCache(key);
  if (cached && Date.now() - cached.t < TTL) return cached;
  try {
    const res = await fetch(`https://open.er-api.com/v6/latest/${base}`);
    const j = await res.json();
    if (j.result !== 'success') throw new Error('Rates unavailable');
    const out = { t: Date.now(), rates: j.rates, updated: j.time_last_update_utc };
    try { localStorage.setItem(key, JSON.stringify(out)); } catch { /* storage full/blocked */ }
    return out;
  } catch (e) {
    if (cached) return { ...cached, stale: true };
    throw e;
  }
}

/** How much 1 unit of `currency` is worth in `base`. */
export async function rateToBase(currency, base) {
  if (!currency || currency === base) return 1;
  const { rates } = await getRates(base);
  return rates[currency] ? 1 / rates[currency] : null;
}
