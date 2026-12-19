import { useCallback, useEffect, useRef, useState } from 'react';
import { supabase } from '../lib/supabase';

/**
 * Loads every row of `table` for a trip and keeps it live via Supabase Realtime.
 * Any insert/update/delete by anyone in the trip triggers a quick refetch,
 * so all friends see the same data within a second.
 */
export function useTripTable(table, tripId, { order = 'created_at', ascending = true } = {}) {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const timer = useRef(null);

  const load = useCallback(async () => {
    if (!tripId) return;
    const { data, error } = await supabase
      .from(table).select('*').eq('trip_id', tripId).order(order, { ascending });
    if (!error) setRows(data ?? []);
    setLoading(false);
  }, [table, tripId, order, ascending]);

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
    return () => {
      clearTimeout(timer.current);
      supabase.removeChannel(channel);
    };
  }, [table, tripId, load]);

  return { rows, setRows, loading, reload: load };
}

/** The trip row itself, live. */
export function useTrip(tripId) {
  const [trip, setTrip] = useState(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    const { data } = await supabase.from('trips').select('*').eq('id', tripId).maybeSingle();
    setTrip(data);
    setLoading(false);
  }, [tripId]);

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
