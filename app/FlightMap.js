'use client';
import { useEffect, useRef } from 'react';
import { useT } from './i18n';
import 'leaflet/dist/leaflet.css';

// מפה חיה בלשונית "בטיסה": המסלול הקצר בין השדות, החלק שכבר עברנו, והמטוס במיקום שלו מ-ADS-B
function arc([lat1, lon1], [lat2, lon2], n = 64) {
  const r = Math.PI / 180;
  const p1 = [lat1 * r, lon1 * r], p2 = [lat2 * r, lon2 * r];
  const d = 2 * Math.asin(Math.sqrt(Math.sin((p2[0] - p1[0]) / 2) ** 2 + Math.cos(p1[0]) * Math.cos(p2[0]) * Math.sin((p2[1] - p1[1]) / 2) ** 2));
  if (!d) return [[lat1, lon1]];
  const out = [];
  for (let i = 0; i <= n; i++) {
    const f = i / n;
    const a = Math.sin((1 - f) * d) / Math.sin(d), b = Math.sin(f * d) / Math.sin(d);
    const x = a * Math.cos(p1[0]) * Math.cos(p1[1]) + b * Math.cos(p2[0]) * Math.cos(p2[1]);
    const y = a * Math.cos(p1[0]) * Math.sin(p1[1]) + b * Math.cos(p2[0]) * Math.sin(p2[1]);
    const z = a * Math.sin(p1[0]) + b * Math.sin(p2[0]);
    out.push([Math.atan2(z, Math.sqrt(x * x + y * y)) / r, Math.atan2(y, x) / r]);
  }
  return out;
}

function bearing([a, b], [c, d]) {
  const r = Math.PI / 180;
  const y = Math.sin((d - b) * r) * Math.cos(c * r);
  const x = Math.cos(a * r) * Math.sin(c * r) - Math.sin(a * r) * Math.cos(c * r) * Math.cos((d - b) * r);
  return (Math.atan2(y, x) / r + 360) % 360;
}

const PLANE = (deg) => `<div style="transform:rotate(${deg}deg);width:34px;height:34px;display:flex;align-items:center;justify-content:center;filter:drop-shadow(0 2px 3px rgba(14,42,71,.35))"><svg width="30" height="30" viewBox="0 0 24 24" fill="#FF7A59" stroke="#fff" stroke-width="1.1"><path d="M12 2c.9 0 1.5 1.2 1.5 3v4.5l8 4.5v2l-8-2.5V18l2.5 2v1.5L12 20.5l-4 1V20l2.5-2v-4.5l-8 2.5v-2l8-4.5V5c0-1.8.6-3 1.5-3z"/></svg></div>`;
const DOT = (fill) => `<div style="width:14px;height:14px;border-radius:50%;background:${fill};border:3px solid #fff;box-shadow:0 1px 3px rgba(0,0,0,.3)"></div>`;

export default function FlightMap({ from, to, fromCode, toCode, plane }) {
  const tr = useT();
  const box = useRef(null);
  const map = useRef(null);
  const layers = useRef(null);

  useEffect(() => {
    let dead = false;
    import('leaflet').then(({ default: L }) => {
      if (dead || !box.current) return;
      if (!map.current) {
        map.current = L.map(box.current, { zoomControl: false, attributionControl: true, scrollWheelZoom: false });
        L.tileLayer('https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png', {
          maxZoom: 10, subdomains: 'abcd',
          attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> © <a href="https://carto.com/attributions">CARTO</a>'
        }).addTo(map.current);
        layers.current = L.layerGroup().addTo(map.current);
        map.current.attributionControl.setPrefix(false);
      }
      const g = layers.current;
      g.clearLayers();
      const pts = [];
      if (from && to) {
        L.polyline(arc(from, to), { color: '#0E2A47', weight: 2, opacity: 0.5, dashArray: '4 7' }).addTo(g);
        pts.push(from, to);
      }
      if (from && plane) L.polyline(arc(from, [plane.lat, plane.lon]), { color: '#FF7A59', weight: 4, opacity: 0.9 }).addTo(g);
      if (from) L.marker(from, { icon: L.divIcon({ html: DOT('#0E2A47'), className: '', iconSize: [14, 14] }), title: fromCode }).bindTooltip(fromCode || '', { permanent: true, direction: 'top', offset: [0, -8], className: 'map-code' }).addTo(g);
      if (to) L.marker(to, { icon: L.divIcon({ html: DOT('#fff'), className: '', iconSize: [14, 14] }), title: toCode }).bindTooltip(toCode || '', { permanent: true, direction: 'top', offset: [0, -8], className: 'map-code' }).addTo(g);
      if (plane) {
        const deg = plane.deg ?? (to ? bearing([plane.lat, plane.lon], to) : 0);
        L.marker([plane.lat, plane.lon], { opacity: plane.estimated ? 0.6 : 1, icon: L.divIcon({ html: PLANE(deg), className: '', iconSize: [34, 34], iconAnchor: [17, 17] }), zIndexOffset: 1000 }).addTo(g);
        pts.push([plane.lat, plane.lon]);
      }
      if (pts.length) map.current.fitBounds(L.latLngBounds(pts), { padding: [36, 36], maxZoom: 8 });
    });
    return () => { dead = true; };
  }, [from?.[0], from?.[1], to?.[0], to?.[1], plane?.lat, plane?.lon, plane?.deg, plane?.estimated]);

  useEffect(() => () => { map.current?.remove(); map.current = null; }, []);

  return (
    <section className="card" style={{ padding: 0, overflow: 'hidden', gap: 0 }}>
      <div ref={box} role="img" aria-label={tr('מפה חיה של מיקום המטוס')} style={{ height: 260, background: '#DCEFFB', direction: 'ltr' }} />
    </section>
  );
}
