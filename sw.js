// Uygulama dosyalarını önbelleğe alır (çevrimdışı açılış). Veriler burada DEĞİL, Firebase'de.
// Her güncellemede SURUM'ü artır; telefon açılışta yeni sürümü alır.
const SURUM = 'kg-v71';
const LOGO_ONBELLEK = 'kg-logolar';
const DOSYALAR = ['./', 'index.html', 'css/app.css', 'js/app.js', 'js/parser.js', 'js/gecis.js', 'js/ses.js', 'js/firebase-config.js',
  'manifest.json', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-touch-icon.png'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(SURUM).then((c) => c.addAll(DOSYALAR)));
  self.skipWaiting();
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== SURUM && k !== LOGO_ONBELLEK).map((k) => caches.delete(k)))));
  self.clients.claim();
});
self.addEventListener('fetch', (e) => {
  const r = e.request;
  if (r.method !== 'GET') return;
  const url = new URL(r.url);
  // Firebase SDK dosyaları sürümlü: önce önbellek.
  if (url.hostname === 'www.gstatic.com' && url.pathname.startsWith('/firebasejs/')) {
    e.respondWith(caches.match(r).then((h) => h || fetch(r).then((res) => { const cp = res.clone(); caches.open(SURUM).then((c) => c.put(r, cp)); return res; })));
    return;
  }
  // Logolar: önce önbellek (kalıcı, sürüm değişse de silinmez) — anında açılır.
  const logo = (url.hostname === 'www.google.com' && url.pathname === '/s2/favicons') || (url.origin === location.origin && url.pathname.includes('/icons/logolar/'));
  if (logo) {
    e.respondWith(caches.open(LOGO_ONBELLEK).then((c) => c.match(r).then((h) => h || fetch(r).then((res) => { if (res.ok || res.type === 'opaque') c.put(r, res.clone()); return res; }))));
    return;
  }
  if (url.origin !== location.origin) return;
  // Kendi dosyalarımız: önce ağ (tarayıcı önbelleğini atlayarak, hep güncel sürüm), ağ yoksa önbellek.
  e.respondWith(fetch(r, { cache: 'reload' })
    .then((res) => { const cp = res.clone(); caches.open(SURUM).then((c) => c.put(r, cp)); return res; })
    .catch(() => caches.match(r, { ignoreSearch: true })));
});
