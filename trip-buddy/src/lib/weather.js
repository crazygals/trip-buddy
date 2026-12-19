// Free, no-key weather from Open-Meteo. Forecasts reach ~16 days ahead.
const CODES = [
  [[0], '☀️', 'Clear'], [[1, 2], '🌤️', 'Partly cloudy'], [[3], '☁️', 'Cloudy'],
  [[45, 48], '🌫️', 'Fog'], [[51, 53, 55, 56, 57], '🌦️', 'Drizzle'],
  [[61, 63, 65, 66, 67, 80, 81, 82], '🌧️', 'Rain'], [[71, 73, 75, 77, 85, 86], '❄️', 'Snow'],
  [[95, 96, 99], '⛈️', 'Thunderstorm'],
];
export function describe(code) {
  const hit = CODES.find(([list]) => list.includes(code));
  return hit ? { emoji: hit[1], label: hit[2] } : { emoji: '🌡️', label: 'Weather' };
}

function cacheGet(key, ttl) {
  try {
    const c = JSON.parse(localStorage.getItem(key));
    if (c && Date.now() - c.t < ttl) return c.v;
  } catch { /* ignore */ }
  return null;
}
function cacheSet(key, v) {
  try { localStorage.setItem(key, JSON.stringify({ t: Date.now(), v })); } catch { /* ignore */ }
}

export async function geocodeCity(name) {
  const q = (name || '').split(',')[0].trim();
  if (!q) return null;
  const key = `tb:geo:${q.toLowerCase()}`;
  const cached = cacheGet(key, 30 * 86400000);
  if (cached) return cached;
  const r = await fetch(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(q)}&count=1`);
  const j = await r.json();
  const hit = j.results?.[0];
  if (!hit) return null;
  const v = { lat: hit.latitude, lng: hit.longitude, name: hit.name, country: hit.country };
  cacheSet(key, v);
  return v;
}

/** { 'YYYY-MM-DD': { emoji, label, max, min, rain } } for the dates the forecast covers. */
export async function forecastFor(destination, start, end) {
  if (!destination || !start) return {};
  const place = await geocodeCity(destination);
  if (!place) return {};
  const today = new Date().toLocaleDateString('en-CA');
  const last = new Date(Date.now() + 15 * 86400000).toLocaleDateString('en-CA');
  const s = start > today ? start : today;
  const e = (end || start) < last ? (end || start) : last;
  if (s > e) return {};
  const key = `tb:wx:${place.lat},${place.lng}:${s}:${e}`;
  const cached = cacheGet(key, 3 * 3600000);
  if (cached) return cached;
  const url = `https://api.open-meteo.com/v1/forecast?latitude=${place.lat}&longitude=${place.lng}`
    + '&daily=weathercode,temperature_2m_max,temperature_2m_min,precipitation_probability_max'
    + `&timezone=auto&start_date=${s}&end_date=${e}`;
  const j = await (await fetch(url)).json();
  const out = {};
  (j.daily?.time || []).forEach((d, i) => {
    out[d] = {
      ...describe(j.daily.weathercode[i]),
      max: Math.round(j.daily.temperature_2m_max[i]),
      min: Math.round(j.daily.temperature_2m_min[i]),
      rain: j.daily.precipitation_probability_max?.[i] ?? null,
    };
  });
  cacheSet(key, out);
  return out;
}
