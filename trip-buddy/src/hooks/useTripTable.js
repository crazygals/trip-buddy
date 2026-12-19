import { useCallback, useEffect, useRef, useState } from 'react';
import { supabase } from '../lib/supabase';

// Offline mode: every table load is saved to this device, so the last copy
// still shows when there's no signal (e.g. roaming overseas).
const cacheKey = (table, id) => `tb:cache:${table}:${id}`;
function readCache(key) {
  try { return JSON.parse(localStorage.getItem(key)); } catch { return null; }
}
function writeCache(key, value) {
  try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* storage full — skip */ }
}

/**
 * Loads every row of `table` for a trip and keeps it live via Supabase Realtime.
 * Any insert/update/delete by anyone in the trip triggers a quick refetch,
 * so all friends see the same data within a second.
 */
export function useTripTable(table, tripId, { order = 'created_at', ascending = true } = {}) {
  const key = cacheKey(table, tripId);
  const [rows, setRowsState] = useState(() => readCache(key) ?? []);
  const [loading, setLoading] = useState(() => readCache(key) === null);
  const timer = useRef(null);

  const setRows = useCallback((updater) => {
    setRowsState((prev) => {
      const next = typeof updater === 'function' ? updater(prev) : updater;
      writeCache(key, next);
      return next;
    });
  }, [key]);

  const load = useCallback(async () => {
    if (!tripId) return;
    const { data, error } = await supabase
      .from(table).select('*').eq('trip_id', tripId).order(order, { ascending });
    if (!error && data) {
      setRowsState(data);
      writeCache(key, data);
    }
    setLoading(false);
  }, [table, tripId, order, ascending, key]);

  useEffect(() => {
    if (!tripId) return undefined;
    load();
    const channel = supabase
      .channel(`${table}:${tripId}:${Math.random().toString(36).slice(2)}`)
      .on('postgres_changes', { event: '*', schema: 'public', table, filter: `trip_id=eq.${tripId}` }, () => {
        clearTimeout(timer.current);
        timer.current = setTimeout(load, 150); // batch bursts (e.g. expense + splits)
      })
      .subscribe();
    const onOnline = () => load();
    window.addEventListener('online', onOnline);
    return () => {
      clearTimeout(timer.current);
      window.removeEventListener('online', onOnline);
      supabase.removeChannel(channel);
    };
  }, [table, tripId, load]);

  return { rows, setRows, loading, reload: load };
}

/** The trip row itself, live (and cached for offline). */
export function useTrip(tripId) {
  const key = cacheKey('trips', tripId);
  const [trip, setTrip] = useState(() => readCache(key));
  const [loading, setLoading] = useState(() => readCache(key) === null);

  const load = useCallback(async () => {
    const { data, error } = await supabase.from('trips').select('*').eq('id', tripId).maybeSingle();
    if (!error) {
      setTrip(data);
      if (data) writeCache(key, data);
    }
    setLoading(false);
  }, [tripId, key]);

  useEffect(() => {
    load();
    const channel = supabase
      .channel(`trip:${tripId}:${Math.random().toString(36).slice(2)}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'trips', filter: `id=eq.${tripId}` }, load)
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [tripId, load]);

  return { trip, loading, reload: load };
}

/** true while the device has no connection */
export function useOffline() {
  const [offline, setOffline] = useState(typeof navigator !== 'undefined' && !navigator.onLine);
  useEffect(() => {
    const on = () => setOffline(false);
    const off = () => setOffline(true);
    window.addEventListener('online', on);
    window.addEventListener('offline', off);
    return () => { window.removeEventListener('online', on); window.removeEventListener('offline', off); };
  }, []);
  return offline;
}
