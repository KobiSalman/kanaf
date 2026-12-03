// כנף בלי אינטרנט: שומר בטלפון את האתר עצמו ואת מפת העולם, כדי שיהיה אפשר לפתוח אותו במטוס.
// דפים: קודם רשת, ואם אין, מה שנשמר. קבצים קבועים (_next/static, offline): קודם מה שנשמר.
// ה-API לא נשמר כאן: פרטי הטיסה נשמרים בנפרד בדפדפן ("חבילת טיסה").
const VERSION = 'kanaf-v1';
const SHELL = ['/', '/en', '/offline/world.json', '/icon-192.png', '/manifest.webmanifest'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => Promise.all(SHELL.map((u) => c.add(u).catch(() => {})))).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});

// הדף שולח את רשימת הקבצים שכבר נטענו (לפני שה-Service Worker היה פעיל), כדי לשמור גם אותם
self.addEventListener('message', (e) => {
  if (e.data?.type === 'cache-urls' && Array.isArray(e.data.urls)) {
    e.waitUntil(caches.open(VERSION).then((c) => Promise.all(e.data.urls.slice(0, 200).map((u) => c.match(u).then((hit) => hit || c.add(u).catch(() => {}))))));
  }
});

const timeout = (ms) => new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), ms));

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin || url.pathname.startsWith('/api/')) return;

  if (req.mode === 'navigate') {
    // הדף נשמר לפי הכתובת בלי פרמטרים (?f=...), כי האפליקציה טוענת את הטיסה בעצמה
    const key = url.origin + (url.pathname.startsWith('/en') ? '/en' : '/');
    e.respondWith(
      Promise.race([fetch(req), timeout(6000)])
        .then((res) => { if (res.ok) { const copy = res.clone(); caches.open(VERSION).then((c) => c.put(key, copy)); } return res; })
        .catch(() => caches.match(key).then((hit) => hit || caches.match('/')))
    );
    return;
  }

  if (url.pathname.startsWith('/_next/static/') || url.pathname.startsWith('/offline/') || /\.(png|svg|woff2?|webmanifest)$/.test(url.pathname)) {
    e.respondWith(
      caches.match(req).then((hit) => hit || fetch(req).then((res) => {
        if (res.ok) { const copy = res.clone(); caches.open(VERSION).then((c) => c.put(req, copy)); }
        return res;
      }))
    );
  }
});
