'use client';
import { useEffect, useRef } from 'react';
import { geoOrthographic, geoPath, geoGraticule10, geoInterpolate, geoDistance, geoContains } from 'd3-geo';
import { feature } from 'topojson-client';

// גלובוס מסתובב: המדינות שיש לנו עליהן מידע צבועות, וקווים מתל אביב לכל יעד.
// גוררים כדי לסובב, ולחיצה על נקודה או על מדינה פותחת אותה
let WORLD = null;
async function loadWorld() {
  if (WORLD) return WORLD;
  const topo = await fetch('/geo/countries-110m.json').then((r) => r.json());
  WORLD = feature(topo, topo.objects.countries).features;
  return WORLD;
}

const TLV = [34.8867, 32.0114];
const C = { ocean: '#BFE3F8', land: '#FFFFFF', ours: '#FFB59E', oursHot: '#FF7A59', line: 'rgba(14,42,71,.45)', ink: '#0E2A47', grid: 'rgba(255,255,255,.5)' };

export default function Globe({ size = 220, points = [], onPick, interactive = false, focus = null, zoomIn = '+', zoomOut = '-' }) {
  const ref = useRef(null);
  const st = useRef({ zoom: 1, ptrs: new Map(), pinch: null, rot: [-25, -30], drag: null, moved: false, raf: 0, last: 0, target: null, idle: 0 });

  useEffect(() => {
    let dead = false;
    const canvas = ref.current;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = size * dpr; canvas.height = size * dpr;
    const ctx = canvas.getContext('2d');
    ctx.scale(dpr, dpr);
    const proj = geoOrthographic().scale(size / 2 - 2).translate([size / 2, size / 2]).clipAngle(90).precision(0.6);
    const path = geoPath(proj, ctx);
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const ours = new Set(points.map((p) => p.num).filter(Boolean));
    const hot = points.find((p) => p.id === focus)?.num;
    const grid = geoGraticule10();
    const s = st.current;
    let world = null;
    let visible = true;
    const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; }, { threshold: 0 });
    io.observe(canvas);

    const draw = () => {
      proj.rotate(s.rot).scale((size / 2 - 2) * s.zoom);
      ctx.clearRect(0, 0, size, size);
      ctx.beginPath(); path({ type: 'Sphere' }); ctx.fillStyle = C.ocean; ctx.fill();
      ctx.beginPath(); path(grid); ctx.strokeStyle = C.grid; ctx.lineWidth = 0.6; ctx.stroke();
      if (world) {
        for (const f of world) {
          ctx.beginPath(); path(f);
          ctx.fillStyle = hot && f.id === hot ? C.oursHot : ours.has(f.id) ? C.ours : C.land;
          ctx.fill();
          ctx.strokeStyle = 'rgba(14,42,71,.12)'; ctx.lineWidth = 0.5; ctx.stroke();
        }
      }
      // קווים מתל אביב
      const center = [-s.rot[0], -s.rot[1]];
      for (const p of points) {
        const ip = geoInterpolate(TLV, p.lonlat);
        ctx.beginPath(); path({ type: 'LineString', coordinates: Array.from({ length: 24 }, (_, i) => ip(i / 23)) });
        ctx.strokeStyle = C.line; ctx.lineWidth = 0.8; ctx.setLineDash([2, 3]); ctx.stroke(); ctx.setLineDash([]);
      }
      for (const p of points) {
        if (geoDistance(p.lonlat, center) > Math.PI / 2) continue;
        const [x, y] = proj(p.lonlat);
        ctx.beginPath(); ctx.arc(x, y, focus && p.id === focus ? 4.5 : 2.6, 0, 2 * Math.PI);
        ctx.fillStyle = C.oursHot; ctx.fill(); ctx.strokeStyle = '#fff'; ctx.lineWidth = 1; ctx.stroke();
      }
      if (geoDistance(TLV, center) < Math.PI / 2) {
        const [x, y] = proj(TLV);
        ctx.beginPath(); ctx.arc(x, y, 4, 0, 2 * Math.PI); ctx.fillStyle = C.ink; ctx.fill(); ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.5; ctx.stroke();
      }
      // הילה עדינה
      ctx.beginPath(); path({ type: 'Sphere' }); ctx.strokeStyle = 'rgba(14,42,71,.18)'; ctx.lineWidth = 1; ctx.stroke();
    };

    const tick = (t) => {
      if (dead) return;
      const dt = Math.min(64, t - (s.last || t)); s.last = t;
      if (s.target) {
        // סיבוב חלק אל מדינה שנבחרה
        const k = Math.min(1, dt / 220);
        s.rot = [s.rot[0] + (s.target[0] - s.rot[0]) * k, s.rot[1] + (s.target[1] - s.rot[1]) * k];
        if (Math.abs(s.target[0] - s.rot[0]) < 0.2 && Math.abs(s.target[1] - s.rot[1]) < 0.2) s.target = null;
      } else if (!s.drag && !reduce && visible && !document.hidden && t > s.idle && s.zoom < 1.5) {
        s.rot = [s.rot[0] + dt * 0.012, s.rot[1]];
      }
      if (visible) draw();
      s.raf = requestAnimationFrame(tick);
    };

    loadWorld().then((w) => { if (!dead) { world = w; draw(); } }).catch(() => {});
    draw();
    s.raf = requestAnimationFrame(tick);
    return () => { dead = true; cancelAnimationFrame(s.raf); io.disconnect(); };
  }, [size, points, focus]);

  // מעבר למדינה שנבחרה מבחוץ (מהרשימה)
  useEffect(() => {
    if (!focus) return;
    const p = points.find((x) => x.id === focus);
    if (!p) return;
    const s = st.current;
    let lon = -p.lonlat[0];
    while (lon - s.rot[0] > 180) lon -= 360;
    while (lon - s.rot[0] < -180) lon += 360;
    s.target = [lon, Math.max(-60, Math.min(60, -p.lonlat[1]))];
    s.zoom = Math.max(s.zoom, 1.8);
    s.idle = performance.now() + 4000;
  }, [focus, points]);

  const pick = (ev) => {
    if (!onPick) return;
    const r = ref.current.getBoundingClientRect();
    const x = ev.clientX - r.left, y = ev.clientY - r.top;
    const s = st.current;
    const proj = geoOrthographic().scale((size / 2 - 2) * s.zoom).translate([size / 2, size / 2]).clipAngle(90).rotate(s.rot);
    const center = [-s.rot[0], -s.rot[1]];
    let best = null, bd = 22;
    for (const p of points) {
      if (geoDistance(p.lonlat, center) > Math.PI / 2) continue;
      const [px, py] = proj(p.lonlat);
      const d = Math.hypot(px - x, py - y);
      if (d < bd) { bd = d; best = p; }
    }
    if (!best && WORLD) {
      const ll = proj.invert([x, y]);
      if (ll) {
        const hit = WORLD.find((f) => points.some((p) => p.num === f.id) && geoContains(f, ll));
        if (hit) best = points.find((p) => p.num === hit.id);
      }
    }
    if (best) onPick(best);
  };

  const setZoom = (z) => { const s = st.current; s.zoom = Math.max(1, Math.min(6, z)); s.idle = performance.now() + 3000; };
  const handlers = interactive ? {
    onPointerDown: (e) => {
      const s = st.current;
      s.ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
      e.currentTarget.setPointerCapture?.(e.pointerId);
      s.target = null;
      if (s.ptrs.size === 2) {
        // שתי אצבעות: צביטה לזום
        const [a, b] = [...s.ptrs.values()];
        s.pinch = { d: Math.hypot(a.x - b.x, a.y - b.y), zoom: s.zoom };
        s.drag = null; s.moved = true;
      } else {
        s.drag = { x: e.clientX, y: e.clientY, rot: s.rot }; s.moved = false;
      }
    },
    onPointerMove: (e) => {
      const s = st.current;
      if (!s.ptrs.has(e.pointerId)) return;
      s.ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (s.pinch && s.ptrs.size >= 2) {
        const [a, b] = [...s.ptrs.values()];
        setZoom(s.pinch.zoom * (Math.hypot(a.x - b.x, a.y - b.y) / (s.pinch.d || 1)));
        return;
      }
      if (!s.drag) return;
      const dx = e.clientX - s.drag.x, dy = e.clientY - s.drag.y;
      if (Math.abs(dx) + Math.abs(dy) > 4) s.moved = true;
      const k = 180 / size / s.zoom;
      s.rot = [s.drag.rot[0] + dx * k, Math.max(-80, Math.min(80, s.drag.rot[1] - dy * k))];
    },
    onPointerUp: (e) => {
      const s = st.current;
      s.ptrs.delete(e.pointerId);
      if (s.pinch) { if (s.ptrs.size < 2) s.pinch = null; s.drag = null; s.idle = performance.now() + 3000; return; }
      const moved = s.moved; s.drag = null; s.idle = performance.now() + 3000;
      if (!moved) pick(e);
    },
    onPointerCancel: (e) => { const s = st.current; s.ptrs.delete(e.pointerId); s.drag = null; s.pinch = null; },
    onWheel: (e) => { setZoom(st.current.zoom * (e.deltaY < 0 ? 1.15 : 1 / 1.15)); }
  } : {};

  const canvas = <canvas ref={ref} style={{ width: size, height: size, display: 'block', borderRadius: '50%', touchAction: interactive ? 'none' : 'auto', cursor: interactive ? 'grab' : 'inherit' }} aria-hidden="true" {...handlers} />;
  if (!interactive) return canvas;
  return (
    <div style={{ position: 'relative', width: size, height: size }}>
      {canvas}
      <div className="globe-zoom">
        <button type="button" aria-label={zoomIn} onClick={() => setZoom(st.current.zoom * 1.5)}>+</button>
        <button type="button" aria-label={zoomOut} onClick={() => setZoom(st.current.zoom / 1.5)}>−</button>
      </div>
    </div>
  );
}

