import { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';

// Free OpenStreetMap map of one day's stops, numbered in order with a dotted route line.
export default function TripMap({ items, onSelect }) {
  const el = useRef(null);
  const map = useRef(null);
  const layer = useRef(null);

  useEffect(() => {
    map.current = L.map(el.current, { zoomControl: true, attributionControl: true });
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '© OpenStreetMap',
    }).addTo(map.current);
    layer.current = L.layerGroup().addTo(map.current);
    map.current.setView([3.139, 101.687], 11);
    return () => map.current.remove();
  }, []);

  useEffect(() => {
    const pts = items.filter((i) => i.lat != null && i.lng != null);
    layer.current.clearLayers();
    pts.forEach((it, idx) => {
      const icon = L.divIcon({
        className: '',
        iconSize: [38, 38],
        iconAnchor: [19, 38],
        html: `<div style="position:relative;width:38px;height:38px;border-radius:14px 14px 14px 2px;background:#fff;border:2px solid #2b2340;display:grid;place-items:center;font-size:18px;box-shadow:0 6px 14px -6px rgba(43,35,64,.5);transform:rotate(-6deg)">${it.emoji || '📍'}<span style="position:absolute;top:-8px;right:-8px;background:#ff7a6b;color:#fff;border-radius:999px;font:700 11px/18px sans-serif;width:18px;height:18px;text-align:center">${idx + 1}</span></div>`,
      });
      L.marker([it.lat, it.lng], { icon }).addTo(layer.current)
        .bindTooltip(it.title, { direction: 'top', offset: [0, -36] })
        .on('click', () => onSelect?.(it));
    });
    if (pts.length > 1) {
      L.polyline(pts.map((p) => [p.lat, p.lng]), { color: '#ff7a6b', weight: 4, dashArray: '6 8', opacity: 0.9 }).addTo(layer.current);
    }
    if (pts.length === 1) map.current.setView([pts[0].lat, pts[0].lng], 14);
    else if (pts.length > 1) map.current.fitBounds(L.latLngBounds(pts.map((p) => [p.lat, p.lng])), { padding: [40, 40] });
    setTimeout(() => map.current?.invalidateSize(), 50);
  }, [items, onSelect]);

  return <div ref={el} className="h-[55vh] min-h-[320px] w-full overflow-hidden rounded-3xl border border-ink/10 shadow-soft" />;
}
