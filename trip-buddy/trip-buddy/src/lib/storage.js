import { supabase } from './supabase';

// Private bucket for receipts, documents and payment QRs: trip-files/<trip_id>/<folder>/<file>
export const BUCKET = 'trip-files';
const cache = new Map(); // path -> { url, exp }

export async function uploadTripFile(tripId, folder, file, maxMB = 10) {
  if (file.size > maxMB * 1024 * 1024) throw new Error(`${file.name} is over ${maxMB} MB`);
  const ext = (file.name.split('.').pop() || 'bin').toLowerCase().replace(/[^a-z0-9]/g, '');
  const path = `${tripId}/${folder}/${crypto.randomUUID()}.${ext}`;
  const { error } = await supabase.storage.from(BUCKET).upload(path, file, { contentType: file.type, upsert: false });
  if (error) throw error;
  return path;
}

export async function removeTripFile(path) {
  if (!path) return;
  cache.delete(path);
  await supabase.storage.from(BUCKET).remove([path]);
}

/** Signed URL (1 hour), cached for 50 minutes. */
export async function signedUrl(path) {
  if (!path) return null;
  const hit = cache.get(path);
  if (hit && hit.exp > Date.now()) return hit.url;
  const { data } = await supabase.storage.from(BUCKET).createSignedUrl(path, 3600);
  if (data?.signedUrl) cache.set(path, { url: data.signedUrl, exp: Date.now() + 50 * 60 * 1000 });
  return data?.signedUrl ?? null;
}

/** Open a private file in a new tab (opens the tab first so popup blockers allow it). */
export async function openTripFile(path) {
  const w = window.open('', '_blank');
  const url = await signedUrl(path);
  if (w && url) w.location.href = url;
  else if (url) window.location.href = url;
}

export const isImage = (path = '') => /\.(png|jpe?g|gif|webp|heic|avif)$/i.test(path);
