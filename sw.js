// Uygulama dosyalarını önbelleğe alır (çevrimdışı açılış). Veriler burada DEĞİL, Firebase'de.
// Her güncellemede SURUM'ü artır; telefon açılışta yeni sürümü alır.
const SURUM = 'kg-v26';
const DOSYALAR = ['./', 'index.html', 'css/app.css', 'js/app.js', 'js/parser.js', 'js/ses.js', 'js/firebase-config.js',
  'manifest.json', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-touch-icon.png'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(SURUM).then((c) => c.addAll(DOSYALAR)));
  self.skipWaiting();
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== SURUM).map((k) => caches.delete(k)))));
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
  if (url.origin !== location.origin) return;
  // Kendi dosyalarımız: önce ağ (tarayıcı önbelleğini atlayarak, hep güncel sürüm), ağ yoksa önbellek.
  e.respondWith(fetch(r, { cache: 'reload' })
    .then((res) => { const cp = res.clone(); caches.open(SURUM).then((c) => c.put(r, cp)); return res; })
    .catch(() => caches.match(r, { ignoreSearch: true })));
});
