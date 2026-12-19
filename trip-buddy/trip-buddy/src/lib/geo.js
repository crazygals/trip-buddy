// Turn an itinerary place into map coordinates.
// 1) coordinates inside a full Google Maps link (…/@3.14,101.69,… or ?q=3.14,101.69)
// 2) otherwise search the place name on OpenStreetMap (Nominatim, free, ~1 request/second)

export function coordsFromMapsUrl(url = '') {
  const m = url.match(/@(-?\d+\.\d+),(-?\d+\.\d+)/) || url.match(/[?&](?:q|query|ll|destination)=(-?\d+\.\d+),\s*(-?\d+\.\d+)/);
  return m ? { lat: Number(m[1]), lng: Number(m[2]) } : null;
}

export async function geocodePlace(query, near) {
  if (!query) return null;
  const q = near && !query.toLowerCase().includes(near.toLowerCase().split(',')[0]) ? `${query}, ${near}` : query;
  try {
    const r = await fetch(`https://nominatim.openstreetmap.org/search?format=json&limit=1&q=${encodeURIComponent(q)}`, {
      headers: { 'Accept-Language': 'en' },
    });
    const j = await r.json();
    if (j[0]) return { lat: Number(j[0].lat), lng: Number(j[0].lon) };
    if (q !== query) return geocodePlace(query); // retry without the city hint
  } catch { /* offline or rate-limited */ }
  return null;
}

export async function locate({ maps_url, location }, near) {
  return coordsFromMapsUrl(maps_url || '') || (await geocodePlace(location, near));
}

export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
