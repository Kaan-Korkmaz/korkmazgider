import { initializeApp } from 'https://www.gstatic.com/firebasejs/13.3.0/firebase-app.js';
import {
  initializeAuth, indexedDBLocalPersistence, browserLocalPersistence, onAuthStateChanged, signInWithEmailAndPassword, createUserWithEmailAndPassword,
  sendPasswordResetEmail, signOut, updateProfile,
} from 'https://www.gstatic.com/firebasejs/13.3.0/firebase-auth.js';
import {
  initializeFirestore, persistentLocalCache, persistentMultipleTabManager, doc, getDoc, setDoc, updateDoc,
  deleteDoc, addDoc, collection, onSnapshot, serverTimestamp, arrayUnion, arrayRemove, increment, deleteField, runTransaction,
} from 'https://www.gstatic.com/firebasejs/13.3.0/firebase-firestore.js';
import { firebaseConfig } from './firebase-config.js';
import { gecisliCiz, gecissiz } from './gecis.js';
import { cumleCoz, GIDER_KATEGORI, GELIR_KATEGORI, kategori, ymd, katRenk, GRUPLAR, URUNLER, AKIS, grupBul, kategoriAyarUygula, kategoriAyarKopya, urunAnahtar, urunTekille, adetBul } from './parser.js';

const SURUM = '2.32.0';

// ---------- Tema (gece modu) ----------
function temaAl() { try { return localStorage.getItem('kg-tema') || 'otomatik'; } catch { return 'otomatik'; } }
function temaUygula(t) {
  try { localStorage.setItem('kg-tema', t); } catch {}
  if (t === 'otomatik') delete document.documentElement.dataset.tema; else document.documentElement.dataset.tema = t;
  const koyu = t === 'koyu' || (t === 'otomatik' && matchMedia('(prefers-color-scheme: dark)').matches);
  document.querySelector('meta[name=theme-color]')?.setAttribute('content', koyu ? '#0d0916' : '#1d1038');
}
temaUygula(temaAl());
// Tasarım (Ayarlar'dan, telefon başına): klasik | yeni
const anaTur = () => { try { return localStorage.getItem('kg-ana') === 'yeni' ? 'yeni' : 'klasik'; } catch { return 'klasik'; } };
const tasarimUygula = () => { document.documentElement.dataset.tasarim = anaTur(); };
tasarimUygula();

// ---------- Firebase ----------
const fb = initializeApp(firebaseConfig);
// Oturum telefonda kalıcı saklanır (önce IndexedDB, olmazsa localStorage) — bir kez giriş yeterli.
const auth = initializeAuth(fb, { persistence: [indexedDBLocalPersistence, browserLocalPersistence] });
const db = initializeFirestore(fb, { localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }) });

// ---------- Durum ----------
const S = {
  user: null, profil: null, hane: null, hid: null,
  tx: [], subs: [], debts: [],
  sekme: 'ana', rapor: { tur: 'ay', kaydir: 0 }, ekle: { adim: 'grup' },
  dinliyor: false, abonelikler: [],
};

// ---------- Yardımcılar ----------
const $ = (s, el = document) => el.querySelector(s);
const app = $('#app');
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const paraF = new Intl.NumberFormat('tr-TR', { minimumFractionDigits: 0, maximumFractionDigits: 2 });
const paraF2 = new Intl.NumberFormat('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const para = (n) => `${paraF2.format(Math.round((n || 0) * 100) / 100)} ₺`;
const AYLAR = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'];
const GUNLER = ['Pazar', 'Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi'];
const tarihD = (s) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
const bugunS = () => ymd(new Date());
const ayAnahtar = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
const sayi = (v) => { const n = parseFloat(String(v ?? '').replace(/\./g, '').replace(',', '.')); return isNaN(n) ? 0 : n; };
// Tutar kutusu biçimi: binlikte nokta, kuruş virgülle (1.373.737,5)
function girisBicim(v) {
  v = String(v ?? '');
  const eksi = v.trim().startsWith('-') ? '-' : '';
  const [tam, ...kus] = v.replace(/[^0-9,]/g, '').split(',');
  const t = (tam || '').replace(/^0+(?=\d)/, '').replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return eksi + (kus.length ? `${t || '0'},${kus.join('').slice(0, 2)}` : t);
}
const sayiAlan = (n) => (n || n === 0) && n !== '' ? girisBicim(String(Math.round(Number(String(n).replace(',', '.')) * 100) / 100).replace('.', ',')) : '';
// Tutar kutularında: yazarken binlik nokta konur; kutuya dokununca eski tutar seçili gelir, yazınca baştan yazılır
document.addEventListener('input', (e) => {
  const el = e.target;
  if (!el.matches?.('input[inputmode=decimal]')) return;
  const eski = el.value, sondan = eski.length - (el.selectionStart ?? eski.length);
  const yeni = girisBicim(eski);
  if (yeni === eski) return;
  el.value = yeni;
  const k = Math.max(0, yeni.length - sondan);
  try { el.setSelectionRange(k, k); } catch {}
}, true);
document.addEventListener('focusin', (e) => {
  const el = e.target;
  if (!el.matches?.('input[inputmode=decimal]') || !el.value) return;
  setTimeout(() => { try { el.setSelectionRange(0, el.value.length); } catch {} }, 0);
});

// Sayıya Türkçe iyelik eki: 1'i, 2'si, 3'ü, 6'sı, 9'u, 10'u, 20'si, 30'u…
function ekli(n) {
  n = Math.round(Number(n) || 0);
  const m = Math.abs(n), b = m % 10, o = Math.floor(m / 10) % 10;
  const BIR = ['', "'i", "'si", "'ü", "'ü", "'i", "'sı", "'si", "'i", "'u"], ON = ["'ı", "'u", "'si", "'u", "'ı", "'si", "'ı", "'i", "'i", "'ı"];
  return `${n}${b ? BIR[b] : m && m % 100 === 0 ? "'ü" : ON[o]}`;
}
function gunAdi(s) {
  const b = bugunS();
  const dun = ymd(new Date(Date.now() - 864e5));
  if (s === b) return 'Bugün';
  if (s === dun) return 'Dün';
  const d = tarihD(s);
  return `${d.getDate()} ${AYLAR[d.getMonth()]} ${GUNLER[d.getDay()]}`;
}
function kisiAdi(uid) { return (S.hane?.names?.[uid]) || 'Biri'; }
function kisiSinif(uid) {
  if (uid === 'ortak') return 'ortak';
  return (S.hane?.members || []).indexOf(uid) === 1 ? 'k2' : 'k1';
}
function kisiRenk(uid) { return uid === 'ortak' ? 'var(--soluk)' : `var(--${kisiSinif(uid)})`; }
function kisiRozet(uid) {
  if (!uid) return '';
  return `<span class="kisi ${kisiSinif(uid)}">${esc(uid === 'ortak' ? 'Ortak' : kisiAdi(uid))}</span>`;
}
// Kategori ikonu: renkli zemin
function katIkon(id, cls = 'ikon') {
  const k = kategori(id), r = katRenk(id);
  return `<span class="${cls}" style="background:${r}26;color:${r}">${k.ikon}</span>`;
}
// SVG halka grafik
function halka(dilimler, boy = 120, kalin = 16, ortaUst = '', ortaAlt = '') {
  const r = (boy - kalin) / 2, c = 2 * Math.PI * r, top = dilimler.reduce((a, d) => a + d.v, 0) || 1;
  let ofs = 0;
  const yaylar = dilimler.map((d) => {
    const u = (d.v / top) * c, bos = dilimler.length > 1 ? Math.min(3, u * 0.3) : 0;
    const el = `<circle r="${r}" cx="${boy / 2}" cy="${boy / 2}" fill="none" stroke="${d.renk}" stroke-width="${kalin}"
      stroke-dasharray="${Math.max(0, u - bos)} ${c}" stroke-dashoffset="${-ofs}" transform="rotate(-90 ${boy / 2} ${boy / 2})"/>`;
    ofs += u; return el;
  }).join('');
  return `<svg class="halka" width="${boy}" height="${boy}" viewBox="0 0 ${boy} ${boy}">
    <circle r="${r}" cx="${boy / 2}" cy="${boy / 2}" fill="none" stroke="currentColor" stroke-opacity=".12" stroke-width="${kalin}"/>${yaylar}
    ${ortaUst ? `<text x="50%" y="48%" text-anchor="middle" font-size="${boy / 7.5}" font-weight="800" fill="currentColor">${ortaUst}</text>` : ''}
    ${ortaAlt ? `<text x="50%" y="63%" text-anchor="middle" font-size="${boy / 11}" font-weight="600" fill="currentColor" opacity=".65">${ortaAlt}</text>` : ''}
  </svg>`;
}
const IKON = {
  sepet: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 4h2.2l2.3 11h10.2L20 7.5H6"/><circle cx="9" cy="19.5" r="1.4"/><circle cx="16.5" cy="19.5" r="1.4"/></svg>',
  transfer: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 8h15l-3.5-3.5M20 16H5l3.5 3.5"/></svg>',
  izgara: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3.5" y="3.5" width="7" height="7" rx="2"/><rect x="13.5" y="3.5" width="7" height="7" rx="2"/><rect x="3.5" y="13.5" width="7" height="7" rx="2"/><rect x="13.5" y="13.5" width="7" height="7" rx="2"/></svg>',
  kisiler: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.6-3.6 3-5.5 6.500-5.500s5.900 1.900 6.500 5.500M16 4.800a3.500 3.500 0 0 1 0 6.400M18 14.800c2 .8 3.200 2.600 3.500 5.200"/></svg>',
  palet: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20.500 14A8.500 8.500 0 0 1 10 3.500 8.500 8.500 0 1 0 20.500 14z"/></svg>',
  indir: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 4v11M7.500 11l4.500 4.500L16.500 11M4 20h16"/></svg>',
  yenile: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 11a8 8 0 0 0-14.500-3.500L3 10M4 13a8 8 0 0 0 14.500 3.500L21 14M3 4.500V10h5.500M21 19.500V14h-5.500"/></svg>',
  telefon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="6.500" y="2.500" width="11" height="19" rx="3"/><path d="M11 18.500h2"/></svg>',
  cikis: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M10 4H6a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h4M15 8l4 4-4 4M19 12H9"/></svg>',
  kamera: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 8h3l2-3h6l2 3h3a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1z"/><circle cx="12" cy="13.5" r="3.5"/></svg>',
  notlar: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z"/><path d="M14 3v6h6M8 13h8M8 17h5"/></svg>',
  ana: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="5"/><path d="M12 8v8M8 12h8"/></svg>',
  rapor: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12a9 9 0 1 1-9-9v9z"/><path d="M15 3.5A9 9 0 0 1 20.5 9H15z"/></svg>',
  uyelik: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17 2l4 4-4 4"/><path d="M3 11V9a3 3 0 0 1 3-3h15"/><path d="M7 22l-4-4 4-4"/><path d="M21 13v2a3 3 0 0 1-3 3H3"/></svg>',
  kartlar: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="2.5" y="5" width="19" height="14" rx="3"/><path d="M2.5 10h19M6.5 15h4"/></svg>',
  ayar: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>',
  arti: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>',
  geri: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M15 18l-6-6 6-6"/></svg>',
  kayitlar: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M8 6h13M8 12h13M8 18h13"/><circle cx="3.5" cy="6" r="1"/><circle cx="3.5" cy="12" r="1"/><circle cx="3.5" cy="18" r="1"/></svg>',
  ev: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z"/></svg>',
  gonder: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M12 19V5M5 12l7-7 7 7"/></svg>',
  goz: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>',
  gozKapali: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M10.6 5.1A10.8 10.8 0 0 1 12 5c6.4 0 10 7 10 7a17 17 0 0 1-2.8 3.7M6.6 6.6C3.7 8.4 2 12 2 12s3.6 7 10 7a9.7 9.7 0 0 0 5.4-1.6M9.9 9.9a3 3 0 0 0 4.2 4.2M3 3l18 18"/></svg>',
  mik: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="2.5" width="6" height="12" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3.5"/></svg>',
};

let toastZ;
function toast(msg, eylem, fn, sure = 2800) {
  const t = $('#toast');
  t.innerHTML = `<span>${esc(msg)}</span>${eylem ? `<button>${esc(eylem)}</button>` : ''}`;
  t.hidden = false;
  if (eylem) t.querySelector('button').onclick = () => { t.hidden = true; fn(); };
  clearTimeout(toastZ);
  toastZ = setTimeout(() => (t.hidden = true), sure);
}

// Alt pencere açıkken arka sayfa kaymaz (iPhone'da parmak arka planı kaydırıyordu)
let sheetY = null;
function govdeKilit(ac) {
  const b = document.body.style;
  if (ac && sheetY === null) { sheetY = window.scrollY; Object.assign(b, { position: 'fixed', top: `-${sheetY}px`, left: '0', right: '0', width: '100%' }); }
  else if (!ac && sheetY !== null) { const y = sheetY; sheetY = null; Object.assign(b, { position: '', top: '', left: '', right: '', width: '' }); window.scrollTo(0, y); }
}
function sheetAc(html, bagla) {
  const sh = $('#sheet');
  govdeKilit(true);
  sh.innerHTML = html;
  sh.style.transition = 'none'; sh.style.transform = '';
  sh.hidden = false; $('#sheet-arka').hidden = false; $('#sheet-arka').style.opacity = '';
  sh.scrollTop = 0;
  bagla?.(sh);
}
function sheetKapat() { const sh = $('#sheet'); document.activeElement?.blur?.(); sh.hidden = true; sh.style.transform = ''; $('#sheet-arka').hidden = true; govdeKilit(false); }
$('#sheet-arka').onclick = sheetKapat;
// Pencerede bir kutuya dokununca klavyenin altında kalmasın: kutu görünür alana kaydırılır
$('#sheet').addEventListener('focusin', (e) => {
  if (!e.target.matches?.('input:not([type=checkbox]):not([type=color]):not([type=range]), textarea, select')) return;
  setTimeout(() => e.target.scrollIntoView({ block: 'center', behavior: 'smooth' }), 350);
});
// Aşağı çekince kapanır (en üstteyken)
(() => {
  const sh = $('#sheet'), arka = $('#sheet-arka');
  let y0 = 0, x0 = 0, dy = 0, cekiyor = false, karar = false;
  sh.addEventListener('touchstart', (e) => {
    if (e.touches.length !== 1) return;
    y0 = e.touches[0].clientY; x0 = e.touches[0].clientX; dy = 0; karar = false;
    cekiyor = sh.scrollTop <= 0;
  }, { passive: true });
  sh.addEventListener('touchmove', (e) => {
    if (!cekiyor) return;
    const my = e.touches[0].clientY - y0, mx = e.touches[0].clientX - x0;
    if (!karar) {
      if (Math.abs(my) < 6 && Math.abs(mx) < 6) return;
      karar = true;
      if (my <= 0 || Math.abs(mx) > Math.abs(my) || sh.scrollTop > 0) { cekiyor = false; return; }
      document.activeElement?.blur?.();
    }
    dy = Math.max(0, my);
    e.preventDefault();
    sh.style.transition = 'none';
    sh.style.transform = `translateY(${dy}px)`;
    arka.style.opacity = String(Math.max(0.2, 1 - dy / 400));
  }, { passive: false });
  const bitir = () => {
    if (!cekiyor || !karar) { cekiyor = false; return; }
    cekiyor = false;
    sh.style.transition = 'transform .2s ease';
    if (dy > 110) { sh.style.transform = 'translateY(100%)'; setTimeout(() => { sheetKapat(); sh.style.transition = 'none'; }, 180); }
    else { sh.style.transform = 'translateY(0)'; arka.style.opacity = ''; }
  };
  sh.addEventListener('touchend', bitir);
  sh.addEventListener('touchcancel', bitir);
})();

const hRef = (...p) => (p.length ? doc(db, 'households', S.hid, ...p) : doc(db, 'households', S.hid));
const kol = (k) => collection(db, 'households', S.hid, k);
// Yazmalar çevrimdışıyken de çalışır (Firestore kuyruğa alır); bu yüzden await etmiyoruz.
const yaz = (p) => p.catch((e) => { console.error(e); toast('Kaydedilemedi: ' + (e.code || e.message)); });

function rastgeleKod(n = 20) {
  const a = 'abcdefghjkmnpqrstuvwxyz23456789';
  const r = crypto.getRandomValues(new Uint8Array(n));
  return Array.from(r, (x) => a[x % a.length]).join('');
}

// ---------- Giriş ----------
function girisEkrani(mod = 'giris', hata = '') {
  const kayit = mod === 'kayit';
  app.innerHTML = `
  <div class="karsilama">
    <img class="logo-buyuk" src="icons/icon-192.png" alt="GK">
    <h1>KorkmazGider</h1>
    <p class="alt">${kayit ? 'Hesap Oluştur' : 'Ailemizin Ortak Cüzdanı'}</p>
    ${hata ? `<p class="hata">${esc(hata)}</p>` : ''}
    <form id="f">
      ${kayit ? '<label class="alan"><span>Adın (Uygulamada Görünecek)</span><input name="ad" required autocomplete="given-name" placeholder="Örn: Kaan"></label>' : ''}
      <label class="alan"><span>E-posta</span><input name="eposta" type="email" required autocomplete="username" inputmode="email" autocapitalize="off" value="${esc(sonEposta())}"></label>
      <label class="alan"><span>Şifre ${kayit ? '(en az 6 karakter)' : ''}</span>
        <div class="sifre-kutu"><input name="sifre" type="password" required minlength="6" autocomplete="${kayit ? 'new-password' : 'current-password'}">
        <button type="button" class="goz" id="goz" aria-label="Şifreyi Göster">${IKON.goz}</button></div></label>
      <button class="btn ana tam" type="submit">${kayit ? 'Hesap Oluştur' : 'Giriş Yap'}</button>
    </form>
    <p style="text-align:center;margin-top:18px">
      <button class="link" id="degis">${kayit ? 'Hesabım Var, Giriş Yap' : 'Hesabım Yok, Oluştur'}</button>
    </p>
    ${kayit ? '' : '<p style="text-align:center"><button class="link" id="unuttum">Şifremi Unuttum</button></p>'}
  </div>`;
  $('#degis').onclick = () => girisEkrani(kayit ? 'giris' : 'kayit');
  $('#goz').onclick = () => {
    const i = $('[name=sifre]'), ac = i.type === 'password';
    i.type = ac ? 'text' : 'password';
    $('#goz').innerHTML = ac ? IKON.gozKapali : IKON.goz;
    $('#goz').setAttribute('aria-label', ac ? 'Şifreyi Gizle' : 'Şifreyi Göster');
  };
  if (!kayit && sonEposta()) setTimeout(() => $('[name=sifre]')?.focus(), 200);
  $('#unuttum')?.addEventListener('click', async () => {
    const e = $('[name=eposta]').value.trim();
    if (!e) return girisEkrani('giris', 'Önce e-posta adresini yaz.');
    try { await sendPasswordResetEmail(auth, e); toast('Şifre sıfırlama e-postası gönderildi'); } catch (er) { girisEkrani('giris', hataMetni(er)); }
  });
  $('#f').onsubmit = async (ev) => {
    ev.preventDefault();
    const f = new FormData(ev.target);
    const btn = ev.target.querySelector('button[type=submit]');
    btn.disabled = true;
    try { localStorage.setItem('kg-eposta', f.get('eposta').trim()); } catch {}
    try {
      if (kayit) {
        kayitOluyor = true;
        const c = await createUserWithEmailAndPassword(auth, f.get('eposta').trim(), f.get('sifre'));
        const ad = f.get('ad').trim();
        await updateProfile(c.user, { displayName: ad });
        await setDoc(doc(db, 'users', c.user.uid), { ad, hid: null, olusturma: serverTimestamp() });
        kayitOluyor = false;
        baslat(c.user);
      } else {
        await signInWithEmailAndPassword(auth, f.get('eposta').trim(), f.get('sifre'));
      }
    } catch (er) {
      if (kayitOluyor && auth.currentUser) { kayitOluyor = false; baslat(auth.currentUser); return; }
      kayitOluyor = false; girisEkrani(mod, hataMetni(er));
    }
  };
}

// Çıkış: iki kez onay ister
function cikisSor() {
  sheetAc(`
    <h3>Çıkış Yapmak istiyor musun?</h3>
    <p style="color:var(--soluk);margin:0 0 16px">Kayıtların silinmez, sadece bu telefonda oturum kapanır.</p>
    <button class="btn tehlike tam" id="c1">Evet, Çıkış Yap</button>
    <button class="btn ana tam" id="v1" style="margin-top:8px">Vazgeç</button>`, (sh) => {
    $('#v1', sh).onclick = sheetKapat;
    $('#c1', sh).onclick = () => sheetAc(`
      <h3>Emin misin?</h3>
      <p style="color:var(--soluk);margin:0 0 16px">Tekrar girmek için e-posta ve şifren gerekecek.</p>
      <button class="btn tehlike tam" id="c2">Eminim, Çıkış Yap</button>
      <button class="btn ana tam" id="v2" style="margin-top:8px">Vazgeç</button>`, (sh2) => {
      $('#v2', sh2).onclick = sheetKapat;
      $('#c2', sh2).onclick = () => { sheetKapat(); signOut(auth); };
    });
  });
}

function sonEposta() { try { return localStorage.getItem('kg-eposta') || ''; } catch { return ''; } }

function hataMetni(e) {
  const m = {
    'auth/invalid-credential': 'E-posta veya şifre yanlış.', 'auth/wrong-password': 'Şifre yanlış.', 'auth/user-not-found': 'Bu e-postayla hesap yok.',
    'auth/email-already-in-use': 'Bu e-postayla zaten hesap var, giriş yap.', 'auth/weak-password': 'Şifre en az 6 karakter olmalı.',
    'auth/invalid-email': 'E-posta adresi geçersiz.', 'auth/network-request-failed': 'İnternet bağlantısı yok.', 'auth/too-many-requests': 'Çok fazla deneme, biraz bekle.',
  };
  return m[e.code] || e.message;
}

// ---------- Hane kurulum ----------
function haneEkrani(hata = '') {
  const davet = new URLSearchParams(location.search).get('katil') || localStorage.getItem('kg-katil') || '';
  app.innerHTML = `
  <div class="karsilama">
    <img class="logo-buyuk" src="icons/icon-192.png" alt="GK">
    <h1>Merhaba ${esc(S.profil?.ad || '')}</h1>
    <p class="alt">Eşinle ortak bir hane kur ya da onun kurduğu haneye katıl.</p>
    ${hata ? `<p class="hata">${esc(hata)}</p>` : ''}
    <div class="kart">
      <b>Eşinin Davet Kodu Var mı?</b>
      <form id="katil" style="margin-top:10px">
        <label class="alan"><span>Davet Kodu</span><input name="kod" value="${esc(davet)}" autocapitalize="off" autocomplete="off" placeholder="Eşinin Ayarlar sayfasında"></label>
        <button class="btn ana tam">Haneye Katıl</button>
      </form>
    </div>
    <div class="kart">
      <b>İlk Kuran Sen misin?</b>
      <p style="color:var(--soluk);font-size:14px;margin:6px 0 12px">Haneyi kur, sonra Ayarlar'dan davet kodunu eşine gönder.</p>
      <button class="btn tam" id="kur">Yeni Hane Kur</button>
    </div>
    <p style="text-align:center;margin-top:20px"><button class="link" id="cik">Çıkış Yap</button></p>
  </div>`;
  $('#cik').onclick = cikisSor;
  $('#kur').onclick = async () => {
    const hid = rastgeleKod();
    try {
      await setDoc(doc(db, 'households', hid), { members: [S.user.uid], names: { [S.user.uid]: S.profil.ad }, olusturma: serverTimestamp(), ad: 'Korkmaz Ailesi' });
      await setDoc(doc(db, 'users', S.user.uid), { hid }, { merge: true });
      S.profil.hid = hid;
      haneyeBaglan(hid);
    } catch (e) { haneEkrani('Kurulamadı: ' + (e.code || e.message)); }
  };
  $('#katil').onsubmit = async (ev) => {
    ev.preventDefault();
    const hid = new FormData(ev.target).get('kod').trim();
    if (!hid) return;
    try {
      await updateDoc(doc(db, 'households', hid), { members: arrayUnion(S.user.uid), [`names.${S.user.uid}`]: S.profil.ad });
      await setDoc(doc(db, 'users', S.user.uid), { hid }, { merge: true });
      localStorage.removeItem('kg-katil');
      S.profil.hid = hid;
      haneyeBaglan(hid);
    } catch (e) {
      haneEkrani(e.code === 'permission-denied' || e.code === 'not-found' ? 'Kod hatalı ya da hane dolu (en fazla 2 kişi).' : 'Katılamadı: ' + (e.code || e.message));
    }
  };
}

// ---------- Veri dinleme ----------
let dinleyiciler = [];
function dinlemeyiBirak() { dinleyiciler.forEach((u) => u()); dinleyiciler = []; }

function haneyeBaglan(hid) {
  dinlemeyiBirak();
  S.hid = hid;
  let ilk = true;
  dinleyiciler.push(onSnapshot(hRef(), (s) => {
    if (!s.exists()) { haneEkrani('Hane bulunamadı.'); return; }
    S.hane = s.data();
    // v2.0: kategoriler baştan düzenlendi — eski kayıtlı kategori ayarı bir kez temizlenir
    if (S.hane.kategoriAyar && (S.hane.katSurum || 0) < 2) {
      delete S.hane.kategoriAyar; S.hane.katSurum = 2;
      yaz(updateDoc(hRef(), { kategoriAyar: deleteField(), katSurum: 2 }));
    }
    kategoriAyarUygula(S.hane.kategoriAyar);
    if (ilk) { ilk = false; ciz(); } else ciz(true);
  }, (e) => { console.error(e); haneEkrani('Haneye erişilemiyor: ' + e.code); }));
  const bag = (k, sirala) => dinleyiciler.push(onSnapshot(kol(k), (qs) => {
    S[k] = qs.docs.map((d) => ({ id: d.id, ...d.data() })).sort(sirala);
    if (S.hane) ciz(true);
  }, (e) => console.error(k, e)));
  bag('tx', (a, b) => (b.tarih || '').localeCompare(a.tarih || '') || (b.zaman?.toMillis?.() ?? Date.now()) - (a.zaman?.toMillis?.() ?? Date.now()));
  bag('subs', (a, b) => (a.gun || 0) - (b.gun || 0));
  bag('debts', (a, b) => (a.gun || 0) - (b.gun || 0));
  setTimeout(() => faizIsle(), 4000);
}

let SES = null;
function sesYukle() {
  if (SES) return;
  import('./ses.js').then((m) => { SES = m; }).catch((e) => console.warn('Ses modülü yüklenemedi', e));
}

async function baslat(user) {
  S.user = user;
  setTimeout(sesYukle, 1200);
  try {
    const p = await getDoc(doc(db, 'users', user.uid));
    S.profil = p.exists() ? p.data() : { ad: user.displayName || user.email.split('@')[0], hid: null };
    if (!p.exists()) await setDoc(doc(db, 'users', user.uid), { ad: S.profil.ad, hid: null });
  } catch (e) {
    S.profil = { ad: user.displayName || 'Ben', hid: localStorage.getItem('kg-hid') };
  }
  if (S.profil.hid) { localStorage.setItem('kg-hid', S.profil.hid); haneyeBaglan(S.profil.hid); setTimeout(bildirimBasla, 1200); } else haneEkrani();
}

const katil = new URLSearchParams(location.search).get('katil');
if (katil) localStorage.setItem('kg-katil', katil);

let kayitOluyor = false;
let authGeldi = false;
setTimeout(() => {
  if (authGeldi) return;
  let denendi = false; try { denendi = sessionStorage.getItem('kg-auth-yeniden') === '1'; sessionStorage.setItem('kg-auth-yeniden', '1'); } catch {}
  if (!denendi) location.reload(); else girisEkrani();
}, 8000);
onAuthStateChanged(auth, (u) => {
  authGeldi = true;
  try { sessionStorage.removeItem('kg-auth-yeniden'); } catch {}
  if (u) { if (!kayitOluyor && (!S.user || S.user.uid !== u.uid)) { dinlemeyiBirak(); baslat(u); } }
  else {
    dinlemeyiBirak(); Object.assign(S, { user: null, profil: null, hane: null, hid: null, tx: [], subs: [], debts: [] }); girisEkrani(); }
});

// ---------- Bildirim: harcama/gelir eklenince ikinizin telefonuna da gider ----------
const bildirimDestegi = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
const bildirimAcik = () => bildirimDestegi() && Notification.permission === 'granted';
async function bildirimNo(uc) { const o = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(uc))); return 'c' + [...o.slice(0, 10)].map((x) => x.toString(16).padStart(2, '0')).join(''); }
async function bildirimAbone(dene) {
  const anahtar = S.profil?.bildirimAnahtar || (await getDoc(doc(db, 'users', S.user.uid))).data()?.bildirimAnahtar;
  if (!anahtar) throw new Error('Bildirim henüz hazır değil, birazdan tekrar dene');
  const ham = Uint8Array.from(atob(anahtar.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
  const reg = await navigator.serviceWorker.ready;
  let a = await reg.pushManager.getSubscription();
  const eski = a?.options?.applicationServerKey;
  if (eski && new Uint8Array(eski).join() !== ham.join()) { await a.unsubscribe(); a = null; }
  a = a ?? await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: ham });
  const abonelik = a.toJSON(), no = await bildirimNo(abonelik.endpoint);
  const ad = /iPhone|iPad/.test(navigator.userAgent) ? 'iPhone' : /Android/.test(navigator.userAgent) ? 'Android' : 'Bilgisayar';
  await setDoc(doc(db, 'users', S.user.uid), { bildirim: { [no]: { abonelik, ad, zaman: serverTimestamp(), ...(dene ? { dene: true } : {}) } } }, { merge: true });
}
// İzin penceresi yalnız dokunuşla açılır (iPhone kuralı): ilk iş izin istenir. Dönen: açıldı mı
async function bildirimAc() {
  let oldu = false;
  try {
    if (await Notification.requestPermission() === 'granted') { await bildirimAbone(true); oldu = true; toast('Bildirimler açıldı, birazdan deneme bildirimi gelir', null, null, 4000); }
  } catch (e) { console.warn('bildirim', e); toast(e.message?.startsWith('Bildirim') ? e.message : 'Bildirim açılamadı, sonra tekrar sorulacak', null, null, 4000); }
  if (S.sekme === 'ayar' && S.hane) ciz(true);
  return oldu;
}
// Telefonda bildirim zorunlu (Kaan 2026-12-30): açılana kadar her girişte ekranı kaplayan soru çıkar.
// Telefon izni reddettiyse uygulama yeniden soramaz: ayar yolu gösterilir ve geçilebilir, kimse dışarıda kalmaz.
function bildirimSor() {
  $('#bildirim-sor')?.remove();
  if (!bildirimDestegi() || bildirimAcik() || !S.user) return;
  const ret = Notification.permission === 'denied', k = document.createElement('div');
  k.id = 'bildirim-sor'; k.setAttribute('role', 'dialog'); k.setAttribute('aria-modal', 'true');
  k.innerHTML = `<div class="bs-ic"><img src="icons/icon-192.png" alt="" width="76" height="76"><h2>Bildirimleri aç</h2>
    <p>${ret ? 'Bu telefonda Korkmazgider bildirimlerine izin verilmemiş. Telefonun Ayarlar uygulamasında Bildirimler bölümüne gir, listeden bu uygulamayı seç ve izin ver.' : 'Biriniz harcama ya da gelir ekleyince ikinizin telefonuna da haber gelir. Açılan pencerede İzin Ver\'e bas.'}</p>
    <button class="btn ana tam">${ret ? 'Tamam' : 'Bildirimi Aç'}</button></div>`;
  document.body.append(k);
  const b = $('button', k); b.focus();
  b.onclick = async () => {
    if (ret) { k.remove(); return; }
    b.disabled = true;
    const oldu = await bildirimAc();
    if (!oldu && Notification.permission === 'denied') bildirimSor(); else if (!oldu && Notification.permission === 'default') b.disabled = false; else k.remove(); // izin var ama kayıt olamadıysa sonraki girişte kendisi dener
  };
}
const telefonda = () => matchMedia('(pointer: coarse)').matches;
function bildirimBasla() {
  if (!bildirimDestegi() || !S.hid) return;
  if (bildirimAcik()) bildirimAbone(false).catch((e) => console.warn('bildirim', e)); else if (telefonda()) bildirimSor();
}
// Uygulama arkadan öne gelince de bakılır; ayarlardan izin verildiyse soru kapanır.
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && S.hane && (!bildirimAcik() || $('#bildirim-sor'))) { $('#bildirim-sor')?.remove(); bildirimBasla(); } });

// ---------- Hesaplamalar ----------
function aralik(tur, kaydir) {
  const b = new Date(); b.setHours(0, 0, 0, 0);
  let bas, son, ad, alt = '';
  if (tur === 'gun') {
    bas = new Date(b); bas.setDate(bas.getDate() + kaydir); son = new Date(bas);
    ad = gunAdi(ymd(bas)); alt = `${bas.getDate()} ${AYLAR[bas.getMonth()]} ${bas.getFullYear()}`;
  } else if (tur === 'hafta') {
    bas = new Date(b); bas.setDate(bas.getDate() - ((bas.getDay() + 6) % 7) + kaydir * 7);
    son = new Date(bas); son.setDate(son.getDate() + 6);
    ad = kaydir === 0 ? 'Bu Hafta' : kaydir === -1 ? 'Geçen Hafta' : 'Hafta';
    alt = `${bas.getDate()} ${AYLAR[bas.getMonth()]} – ${son.getDate()} ${AYLAR[son.getMonth()]}`;
  } else if (tur === 'ay') {
    bas = new Date(b.getFullYear(), b.getMonth() + kaydir, 1); son = new Date(bas.getFullYear(), bas.getMonth() + 1, 0);
    ad = `${AYLAR[bas.getMonth()]} ${bas.getFullYear()}`; alt = kaydir === 0 ? 'Bu Ay' : kaydir === -1 ? 'Geçen Ay' : '';
  } else {
    bas = new Date(b.getFullYear() + kaydir, 0, 1); son = new Date(bas.getFullYear(), 11, 31);
    ad = String(bas.getFullYear()); alt = kaydir === 0 ? 'Bu Yıl' : '';
  }
  return { bas: ymd(bas), son: ymd(son), ad, alt, basD: bas, sonD: son };
}
const aralikta = (t, a) => t.tarih >= a.bas && t.tarih <= a.son;
// Kart/borç ödemesi gider sayılmaz: harcama alışveriş anında sayıldı (iki kez sayılmasın)
const giderMi = (t) => t.tur === 'gider' && t.kategori !== 'borc';
function topla(liste) {
  const r = { gider: 0, gelir: 0, borcOdeme: 0, kisi: {}, kat: {} };
  for (const t of liste) {
    if (t.tur === 'gider' && t.kategori === 'borc') { r.borcOdeme += t.tutar; continue; }
    if (t.tur !== 'gider' && t.tur !== 'gelir') continue; // para aktarımı gider/gelir değil
    r[t.tur] += t.tutar;
    if (t.tur === 'gider') {
      r.kisi[t.kim] = (r.kisi[t.kim] || 0) + t.tutar;
      r.kat[t.kategori] = (r.kat[t.kategori] || 0) + t.tutar;
    }
  }
  return r;
}

// Ödeme günü yaklaşan üyelik/borçlar
function sonGun(y, m, gun) { return Math.min(gun, new Date(y, m + 1, 0).getDate()); }
// İlk ödenecek ay: ödeme günü geçtikten sonra eklenen kayıt o ay "geçti" sayılmaz.
function ilkAy(o) {
  if (o.ilkAy) return o.ilkAy;
  const z = o.zaman?.toDate?.();
  if (!z) return null;
  return z.getDate() > (o.gun || 1) ? ayAnahtar(new Date(z.getFullYear(), z.getMonth() + 1, 1)) : ayAnahtar(z);
}
// Bir sonraki ödeme tarihi. Bu ayın günü geçtiyse ve ödenmediyse ay boyunca "X gün geçti" yazar;
// ödenince ya da ilk ödeme gelecek aydaysa bir sonraki ayın tarihi.
function vade(o) {
  const b = new Date(); b.setHours(0, 0, 0, 0);
  const ak = ayAnahtar(b);
  const odendi = (o.odenenAylar || []).includes(ak);
  let t = new Date(b.getFullYear(), b.getMonth(), sonGun(b.getFullYear(), b.getMonth(), o.gun));
  let fark = Math.round((t - b) / 864e5);
  const ilk = ilkAy(o);
  if (odendi || (ilk && ilk > ak)) {
    const s2 = new Date(b.getFullYear(), b.getMonth() + 1, 1);
    t = new Date(s2.getFullYear(), s2.getMonth(), sonGun(s2.getFullYear(), s2.getMonth(), o.gun));
    fark = Math.round((t - b) / 864e5);
  }
  return { tarih: t, fark, odendi };
}
function yaklasanlar(gunSayisi = 10) {
  const r = [];
  const ekle = (o, tip) => {
    if (!o.gun || o.aktif === false) return;
    if (tip === 'borc' && (o.kalan || 0) <= 0) return;
    const v = vade(o);
    if (v.fark <= gunSayisi) r.push({ o, tip, tarih: v.tarih, fark: v.fark, gecti: v.fark < 0 });
  };
  S.subs.forEach((o) => ekle(o, 'abone'));
  S.debts.forEach((o) => ekle(o, 'borc'));
  return r.sort((a, b2) => a.fark - b2.fark);
}
function gunYazi(fark) { return fark < 0 ? `${-fark} gün gecikti` : fark === 0 ? 'Bugün ödenecek' : fark === 1 ? 'Yarın ödenecek' : `${fark} gün kaldı`; }

// ---------- Çizim ----------
// Ekranın geçişteki yeri: `sira` büyüyorsa yeni sayfa sağdan, küçülüyorsa soldan gelir.
// `sabit`: aynı sayfanın içinde gezerken bu parçaya kadar olan üst bölüm yerinde kalır, yalnız altı kayar.
let sonYer = null;
function ekranYeri() {
  const s = S.sekme, yer = (sira, alt = '', sabit = '') => ({ sayfa: s, ad: s + ':' + alt, sira, sabit });
  if (s === 'notlar') { const l = S.notSekme === 'liste'; return yer(l ? 0.1 : 0, l, '.sekmeler'); }
  if (s === 'kayitlar') return yer(1);
  if (s === 'ana') return yer(2 + Math.max(0, ['grup', 'kat', 'tutar'].indexOf(S.ekle.adim)) / 10, S.ekle.adim);
  if (s === 'rapor') { const { tur, kaydir } = S.rapor; return yer(3 + ['gun', 'hafta', 'ay', 'yil'].indexOf(tur) / 10 + kaydir * 1e-5, tur + kaydir, sonYer?.ad.startsWith('rapor:' + tur) ? '.donem' : '.sekmeler'); }
  if (s === 'kartlar') { const u = S.cuzdan === 'uyelik'; return yer(u ? 4.1 : 4, u, '.sekmeler'); }
  if (s === 'ayar') return yer(10);
  if (s === 'transfer') return yer(12 + (S.tr?.adim || 1) / 10, S.tr?.adim || 1, '.ust');
  if (s === 'claude') return yer(S.cnDuz ? 12.1 : 12, S.cnDuz ? 'duz' : '');
  return yer(12);
}
function ciz(guncelleme = false) {
  if (!S.hane) return;
  if (S.sekme === 'sabit') S.sekme = 'kartlar';
  if (S.sekme === 'uyelik') { S.sekme = 'kartlar'; S.cuzdan = 'uyelik'; }
  // Giriş alanına yazı yazılırken ana sayfayı yeniden çizip yazıyı kaybetme
  const inp = $('#hizli');
  const yazi = inp?.value, odak = document.activeElement === inp;
  // Ekleme ekranındayken (tutar/seçim) arka plan güncellemesi yazılanı silmesin: ekrandan çıkınca zaten yeniden çizilir
  if (guncelleme && S.sekme === 'ana' && S.ekle.adim !== 'grup' && $('#a-tutar')) return;
  // Transfer formuna yazarken gelen güncelleme klavyeyi kapatmasın
  if (guncelleme && S.sekme === 'transfer' && document.activeElement?.closest?.('#tf')) return;
  // Bütçe / Claude Notları yazarken gelen güncelleme yazılanı silmesin
  if (guncelleme && (S.sekme === 'butce' || S.sekme === 'claude' || S.sekme === 'maasplan') && document.activeElement?.matches?.('input, textarea')) return;
  // Not / alışveriş yazarken gelen güncelleme yazıyı silmesin
  const koru = ['kayit-ara', 'not-yeni','al-yeni', 'cn-yeni', 'cn-duz', 'on-para', 'on-kalsin', 'mp-gun'].map((id) => { const el = document.getElementById(id); return el && [id, el.value, document.activeElement === el]; }).filter(Boolean);
  const kayma = window.scrollY;
  const sayfalar = { ana: anaSayfa, kayitlar: kayitlarSayfa, rapor: raporSayfa, kartlar: cuzdanSayfa, notlar: notlarSayfa, kapanis: kapanisSayfa, ayar: ayarSayfa, kategoriler: kategorilerSayfa, transfer: transferSayfa, claude: claudeSayfa, butce: butceSayfa, maasplan: maasplanSayfa };
  const acikDetay = new Set([...app.querySelectorAll('details[open][data-ac]')].map((d) => d.dataset.ac));
  const yer = ekranYeri(), onceki = sonYer; sonYer = yer;
  const yon = !onceki || onceki.ad === yer.ad ? 0 : Math.sign(yer.sira - onceki.sira);
  gecisliCiz(app, () => { app.innerHTML = `<div class="sayfa">${navigator.onLine ? '' : '<div class="cevrimdisi">Çevrimdışı — kayıtlar internet gelince gönderilecek</div>'}${sayfalar[S.sekme]()}</div>${menu()}`; }, yon, onceki?.sayfa === yer.sayfa ? yer.sabit : '');
  if (acikDetay.size) app.querySelectorAll('details[data-ac]').forEach((d) => { if (acikDetay.has(d.dataset.ac)) d.open = true; });
  baglaGenel();
  if (S.sekme === 'ana') { if (S.ekle.adim === 'grup') baglaAna(yazi, odak); baglaEkle(); }
  if (S.sekme === 'kayitlar') baglaKayitlar();
  if (S.sekme === 'kategoriler') baglaKategoriler();
  if (S.sekme === 'transfer') baglaTransfer();
  if (S.sekme === 'claude') baglaClaude();
  if (S.sekme === 'butce') baglaButce();
  if (S.sekme === 'maasplan') baglaMaasplan();
  if (S.sekme === 'rapor') baglaRapor();
  if (S.sekme === 'kartlar') baglaCuzdan();
  if (S.sekme === 'notlar') baglaNotlar();
  if (S.sekme === 'kapanis') baglaKapanis();
  if (S.sekme === 'ayar') baglaAyar();
  for (const [id, v, od] of koru) { const el = document.getElementById(id); if (el && v) { el.value = v; if (od) el.focus(); } }
  if (guncelleme) window.scrollTo(0, kayma);
}
// Klavye: yazı çubuğu klavyenin hemen üstüne çıkar (iPhone'da visualViewport ile)
(() => {
  const vv = window.visualViewport;
  if (!vv) return;
  const ayarla = () => {
    const alt = Math.max(0, window.innerHeight - vv.height - vv.offsetTop);
    const acik = alt > 80;
    document.body.classList.toggle('klavye-acik', acik);
    document.documentElement.style.setProperty('--klavye', acik ? alt + 'px' : '0px');
    document.documentElement.style.setProperty('--vvh', vv.height + 'px');
  };
  vv.addEventListener('resize', ayarla);
  vv.addEventListener('scroll', ayarla);
})();
addEventListener('online', () => ciz(true));
addEventListener('offline', () => ciz(true));

function menu() {
  const m = [['notlar', 'Notlar'], ['kayitlar', 'Kayıtlar'], ['ana', 'Ana Sayfa'], ['rapor', 'Rapor'], ['kartlar', 'Kartlarım']];
  return `<nav class="menu">${m.map(([id, ad]) => id === 'ana'
    ? `<button data-sekme="ana" class="menu-ev ${S.sekme === 'ana' ? 'aktif' : ''}" aria-label="Ana Sayfa"><span>${IKON.ev}</span>${ad}</button>`
    : `<button data-sekme="${id}" class="${S.sekme === id ? 'aktif' : ''}">${IKON[id]}${ad}</button>`).join('')}</nav>
`;
}
// Sayfa geçişi. Geri dönüşte ve alt menü sekmelerinde sayfa kaldığı yerden açılır; ileri giderken (Ay Sonu, Kategoriler…) en üstten.
const KONUM = {};
const MENU_SEKME = ['notlar', 'kayitlar', 'ana', 'rapor', 'kartlar'];
function sekmeGit(hedef, geri = false) {
  const ayni = hedef === S.sekme;
  KONUM[S.sekme] = window.scrollY;
  if (hedef === 'ana') S.ekle = { adim: 'grup' };
  if (!ayni) S.kayitAra = ''; // başka sayfaya geçince arama sıfırlanır
  S.sekme = hedef; ciz();
  window.scrollTo(0, !ayni && (geri || MENU_SEKME.includes(hedef)) ? (KONUM[hedef] || 0) : 0);
}
function baglaGenel() {
  app.querySelectorAll('[data-sekme]').forEach((b) => (b.onclick = () => { if (b.dataset.ayarDon) S.ayarDonus = S.sekme; sekmeGit(b.dataset.sekme, b.classList.contains('geri-btn')); }));
  mikBagla($('#menu-mik'));
  mikBagla($('#yazar-mik'));
  app.querySelectorAll('[data-tx]').forEach((b) => (b.onclick = () => kayitSheet(S.tx.find((t) => t.id === b.dataset.tx))));
}

function satirTx(t) {
  if (t._fis) {
    const top = t._fis.reduce((a, x) => a + x.tutar, 0);
    if (t.odemeBol) return `<button class="satir" data-tx="${t.id}">
    ${katIkon(t.kategori)}
    <span class="orta"><span class="baslik">${esc(t.not || kategori(t.kategori).ad)} <small class="fis-adet">${t._fis.length} ödeme</small></span>
      <span class="detay">${kisiRozet(t.kim)}<span>${t._fis.map((x) => `${esc(hesapAd(x.odeme))} ${para(x.tutar)}`).join(' · ')}</span></span></span>
    <span class="tutar gider-y">−${para(top)}</span>
  </button>`;
    return `<button class="satir" data-tx="${t.id}">
    <span class="ikon" style="background:${katRenk('market')}26;color:${katRenk('market')}">🧾</span>
    <span class="orta"><span class="baslik">Market fişi <small class="fis-adet">${t._fis.length} parça</small></span>
      <span class="detay">${kisiRozet(t.kim)}<span>${t._fis.map((x) => `${kategori(x.kategori).ikon} ${para(x.tutar)}`).join(' · ')}</span>${odemeEtiket(t)}</span></span>
    <span class="tutar gider-y">−${para(top)}</span>
  </button>`;
  }
  if (t.tur === 'transfer') return `<button class="satir" data-tx="${t.id}">
    <span class="ikon" style="background:#5b4bd626;color:#5b4bd6">⇄</span>
    <span class="orta"><span class="baslik">${esc(hesapAd(t.odeme))} → ${esc(hesapAd(t.hedef))}</span>
      <span class="detay">${kisiRozet(t.kim)}<span>Para aktarımı${t.not ? ` · ${esc(t.not)}` : ''}</span></span></span>
    <span class="tutar">${para(t.tutar)}</span>
  </button>`;
  const k = kategori(t.kategori);
  return `<button class="satir" data-tx="${t.id}">
    ${katIkon(t.kategori)}
    <span class="orta"><span class="baslik">${esc(t.not || k.ad)}</span>
      <span class="detay">${kisiRozet(t.kim)}<span>${esc(k.ad)}${t.kimle ? ` · ${esc(kimleAd(t.kimle))}` : ''}${t.doviz ? ` · ${paraF.format(t.doviz.miktar)} ${PB[t.doviz.kod] || t.doviz.kod}` : ''}</span>${odemeEtiket(t)}</span></span>
    <span class="tutar ${t.tur}-y">${t.tur === 'gelir' ? '+' : '−'}${para(t.tutar)}</span>
  </button>`;
}
function fisTopla(liste) {
  const gor = new Set(), r = [];
  for (const t of liste) {
    if (!t.fisId) { r.push(t); continue; }
    if (gor.has(t.fisId)) continue;
    gor.add(t.fisId);
    const l = fisParcalar(t.fisId);
    r.push({ ...t, _fis: l.length ? l : [t] });
  }
  return r;
}
function gunGrupla(liste, limit = Infinity, kaydir = false) {
  const gruplar = new Map();
  for (const t of fisTopla(liste.slice(0, limit))) { if (!gruplar.has(t.tarih)) gruplar.set(t.tarih, []); gruplar.get(t.tarih).push(t); }
  if (!gruplar.size) return '<div class="liste"><div class="bos">Henüz kayıt yok.</div></div>';
  const satir = (t) => kaydir ? `<div class="kaydir" data-kid="${t.id}"><button class="duz-arka">✏️ Güncelle</button><button class="sil-arka">Sil 🗑️</button>${satirTx(t)}</div>` : satirTx(t);
  return [...gruplar].map(([g, ts]) => {
    const gider = ts.flatMap((t) => t._fis || [t]).filter(giderMi).reduce((a, t) => a + t.tutar, 0);
    return `<div class="gun-baslik"><span>${gunAdi(g)}</span><span>${gider ? '−' + para(gider) : ''}</span></div><div class="liste">${ts.map(satir).join('')}</div>`;
  }).join('');
}

// ----- Kayıtlar (sağa çekince sil) -----
function kayitlarSayfa() {
  const limit = S.kayitLimit || 150;
  return `<div class="ust"><div style="flex:1"><h1>Kayıtlar</h1><div class="alt">Sola çek: Sil · Sağa çek: Güncelle</div></div>${ayarBtn()}</div>
  <div class="ara-kutu"><input id="kayit-ara" type="search" placeholder="Ara: market, bira, 450, garanti…" autocomplete="off" autocapitalize="off" enterkeyhint="search" value="${esc(S.kayitAra || '')}"><button type="button" id="ara-sil" aria-label="Aramayı temizle" class="${S.kayitAra ? '' : 'gizli'}">✕</button></div>
  <div id="kayit-liste">${kayitListeHTML(limit)}</div>`;
}
// Kayıt arama: yazılan her kelime kayıtta geçmeli (ad, not, kategori, kart, kişi, tarih, tutar)
function kayitEsles(t, kel) {
  const o = [t.not, t.urun, t.tur === 'transfer' ? 'aktarım transfer' : kategori(t.kategori).ad, t.odeme ? hesapAd(t.odeme) : '', t.hedef ? hesapAd(t.hedef) : '',
    t.kim === 'ortak' ? 'ortak' : kisiAdi(t.kim), gunAdi(t.tarih || ''), t.tarih, String(t.tutar ?? '').replace('.', ','), paraF.format(t.tutar || 0), t.tur].join(' ').toLocaleLowerCase('tr-TR');
  return kel.every((k) => o.includes(k));
}
function kayitListeHTML(limit) {
  const kel = (S.kayitAra || '').toLocaleLowerCase('tr-TR').split(/\s+/).filter(Boolean);
  if (!kel.length) return `${gunGrupla(S.tx, limit, true)}${S.tx.length > limit ? '<button class="btn tam" id="daha" style="margin-top:14px">Daha Fazla Göster</button>' : ''}`;
  const l = S.tx.filter((t) => kayitEsles(t, kel));
  if (!l.length) return '<div class="liste"><div class="bos">Eşleşen kayıt yok.</div></div>';
  const T = topla(l);
  return `<div class="alt-ozet">${l.length} kayıt${T.gider ? ` · gider ${para(T.gider)}` : ''}${T.gelir ? ` · gelir ${para(T.gelir)}` : ''}</div>${gunGrupla(l, 300, true)}`;
}
function kayitSil(id) {
  const t = S.tx.find((x) => x.id === id); if (!t) return;
  if (t.fisId) { // fişin bütün parçaları birlikte silinir
    const l = fisParcalar(t.fisId);
    l.forEach((x) => { yaz(deleteDoc(doc(kol('tx'), x.id))); odemeEtki(x, -1); });
    toast(t.odemeBol ? 'Bölünmüş ödeme silindi' : 'Fiş silindi', 'Geri Al', () => l.forEach((x) => { const y = { ...x }; delete y.id; yaz(setDoc(doc(kol('tx'), x.id), y)); odemeEtki(x, 1); }), 3500);
    return;
  }
  const yedek = { ...t }; delete yedek.id;
  yaz(deleteDoc(doc(kol('tx'), id))); odemeEtki(t, -1); borcIsaret(t, -1); subIsaret(t, -1);
  toast('Silindi', 'Geri Al', () => { yaz(setDoc(doc(kol('tx'), id), yedek)); odemeEtki(t, 1); borcIsaret(t, 1); subIsaret(t, 1); }, 3000);
}
// Üyelik ödemesi kaydı silinince üyeliğin o ayki "Ödendi" işareti de kalkar (o ay başka ödemesi yoksa); geri alınınca geri gelir
function subIsaret(t, isaret) {
  if (!t?.subId || !S.subs.some((s) => s.id === t.subId)) return;
  const ay = (t.tarih || '').slice(0, 7); if (!ay) return;
  const ref = doc(kol('subs'), t.subId);
  if (isaret > 0) { yaz(updateDoc(ref, { odenenAylar: arrayUnion(ay) })); return; }
  const baska = S.tx.some((x) => x.id !== t.id && x.subId === t.subId && (x.tarih || '').startsWith(ay));
  if (!baska) yaz(updateDoc(ref, { odenenAylar: arrayRemove(ay) }));
}
// Kart ödemesi kaydı silinince kartın o ayki "Ödendi" işareti de kalkar (o ay başka ödeme yoksa); geri alınınca geri gelir
function borcIsaret(t, isaret) {
  if (!(t?.tur === 'gider' && t.kategori === 'borc' && t.borcId) || !S.debts.some((d) => d.id === t.borcId)) return;
  const ay = (t.tarih || '').slice(0, 7); if (!ay) return;
  const ref = doc(kol('debts'), t.borcId);
  if (isaret > 0) { yaz(updateDoc(ref, { odenenAylar: arrayUnion(ay) })); return; }
  const baska = S.tx.some((x) => x.id !== t.id && x.tur === 'gider' && x.kategori === 'borc' && x.borcId === t.borcId && (x.tarih || '').startsWith(ay));
  if (!baska) yaz(updateDoc(ref, { odenenAylar: arrayRemove(ay) }));
}
function baglaKayitlar() {
  const ara = $('#kayit-ara');
  if (ara) {
    // Yazarken yalnız liste yenilenir: klavye kapanmaz
    const yenile = () => { S.kayitAra = ara.value; $('#ara-sil').classList.toggle('gizli', !ara.value); $('#kayit-liste').innerHTML = kayitListeHTML(S.kayitLimit || 150); baglaKayitlar(); };
    ara.oninput = yenile;
    ara.onkeydown = (e) => { if (e.key === 'Enter') { e.preventDefault(); ara.blur(); } };
    $('#ara-sil').onclick = () => { ara.value = ''; yenile(); };
  }
  $('#daha')?.addEventListener('click', () => { S.kayitLimit = (S.kayitLimit || 150) + 150; ciz(true); });
  const ACIK = 104;           // buton genişliği
  const ESIK = 40;            // ikinci çekişte işlem eşiği
  const HIZ = 0.45;           // px/ms: hızlı fiske
  let acikOlan = null;        // aynı anda tek satır açık
  app.querySelectorAll('.kaydir').forEach((sar) => {
    const satir = sar.querySelector('.satir'), sil = sar.querySelector('.sil-arka'), duz = sar.querySelector('.duz-arka');
    const tx = () => S.tx.find((t) => t.id === sar.dataset.kid);
    let durum = 0;            // 0 kapalı, 1 sağda Sil açık, -1 solda Güncelle açık
    let x0 = 0, y0 = 0, t0 = 0, dx = 0, yon = null, aktif = false, oynadi = false, kare = 0, hedefX = 0;
    const taban = () => (durum === 1 ? -ACIK : durum === -1 ? ACIK : 0);
    // Sınırın ötesinde lastik etkisi
    const lastik = (v) => { const m = ACIK * 1.6; return Math.abs(v) <= m ? v : Math.sign(v) * (m + (Math.abs(v) - m) * 0.3); };
    const ciz2 = (v) => {
      satir.style.transform = `translate3d(${v}px,0,0)`;
      sil.style.opacity = v < 0 ? Math.min(1, -v / 50) : 0;
      duz.style.opacity = v > 0 ? Math.min(1, v / 50) : 0;
    };
    const git = (v, anim = true) => {
      cancelAnimationFrame(kare);
      satir.style.transition = anim ? 'transform .28s cubic-bezier(.2,.9,.3,1.05)' : 'none';
      sil.style.transition = duz.style.transition = anim ? 'opacity .2s' : 'none';
      ciz2(v);
    };
    const kapat = () => { durum = 0; git(0); if (acikOlan === kapat) acikOlan = null; };
    const ac = (d) => { if (acikOlan && acikOlan !== kapat) acikOlan(); durum = d; git(taban()); acikOlan = kapat; };
    const silYap = () => { satir.style.transition = 'transform .22s ease-in'; ciz2(-sar.offsetWidth); setTimeout(() => kayitSil(sar.dataset.kid), 200); };
    const duzYap = () => { kapat(); kayitSheet(tx()); };

    const basla = (x, y) => { x0 = x; y0 = y; t0 = performance.now(); dx = 0; yon = null; aktif = true; oynadi = false; };
    const hareket = (x, y, e) => {
      if (!aktif) return;
      const mx = x - x0, my = y - y0;
      if (!yon) {
        if (Math.abs(mx) < 7 && Math.abs(my) < 7) return;
        yon = Math.abs(mx) > Math.abs(my) * 1.1 ? 'x' : 'y';
        if (yon === 'x') { satir.style.transition = 'none'; sil.style.transition = duz.style.transition = 'none'; if (acikOlan && acikOlan !== kapat) acikOlan(); }
      }
      if (yon !== 'x') return;
      if (e.cancelable) e.preventDefault(); // dikey kaydırmayı durdur
      oynadi = true; dx = mx;
      hedefX = lastik(taban() + dx);
      cancelAnimationFrame(kare);
      kare = requestAnimationFrame(() => ciz2(hedefX)); // kare başına tek güncelleme
    };
    const bitir = () => {
      if (!aktif) return; aktif = false;
      if (yon !== 'x') return;
      const hiz = dx / Math.max(1, performance.now() - t0); // px/ms (+ sağa, - sola)
      const sola = dx < -ESIK || hiz < -HIZ, saga = dx > ESIK || hiz > HIZ;
      if (durum === 0) { if (sola) ac(1); else if (saga) ac(-1); else kapat(); }   // ilk çekiş: sadece buton
      else if (durum === 1) { if (sola) silYap(); else if (saga) kapat(); else ac(1); }      // Sil açık: tekrar sola = sil
      else { if (saga) duzYap(); else if (sola) kapat(); else ac(-1); }                    // Güncelle açık: tekrar sağa = düzenle
    };
    sar.addEventListener('touchstart', (e) => { if (e.touches.length === 1) basla(e.touches[0].clientX, e.touches[0].clientY); }, { passive: true });
    sar.addEventListener('touchmove', (e) => hareket(e.touches[0].clientX, e.touches[0].clientY, e), { passive: false });
    sar.addEventListener('touchend', bitir);
    sar.addEventListener('touchcancel', () => { aktif = false; if (yon === 'x') git(taban()); });
    // Bilgisayarda fareyle de çalışsın
    sar.addEventListener('pointerdown', (e) => { if (e.pointerType === 'mouse') basla(e.clientX, e.clientY); });
    sar.addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse') hareket(e.clientX, e.clientY, e); });
    sar.addEventListener('pointerup', (e) => { if (e.pointerType === 'mouse') bitir(); });
    satir.onclick = (e) => {
      if (oynadi) { oynadi = false; e.preventDefault(); return; }
      if (durum !== 0) { kapat(); return; }
      kayitSheet(tx());
    };
    sil.onclick = silYap;
    duz.onclick = duzYap;
  });
}

// ----- Ana sayfa (ekleme) -----
function anaSayfa() {
  if (S.ekle.adim !== 'grup') return ekleSayfa();
  const b = new Date();
  const ayT = topla(S.tx.filter((t) => aralikta(t, aralik('ay', 0))));
  const bugun = topla(S.tx.filter((t) => t.tarih === bugunS()));
  return `
  ${anaTur() === 'yeni' ? ayUst() : `<div class="ust"><img class="logo" src="icons/icon-192.png" alt="GK"><div style="flex:1"><h1>Merhaba ${esc(kisiAdi(S.user.uid))} 👋</h1><div class="alt">${b.getDate()} ${AYLAR[b.getMonth()]} ${GUNLER[b.getDay()]}</div></div>${ayarBtn()}</div>

  <button class="ozet-serit" data-sekme="rapor">
    <div><span>${AYLAR[b.getMonth()]}</span><b>${para(ayT.gider)}</b></div>
    <div><span>Bugün</span><b>${para(bugun.gider)}</b></div>
  </button>`}


  ${ekleSayfa()}

  <div class="yazar" id="yazar">
    <div class="onizleme" id="onizleme"></div>
    <div class="yazar-kutu">
      <button class="yazar-mik" id="yazar-mik" aria-label="Sesle ekle">${IKON.mik}</button>
      <input id="hizli" placeholder="Yaz: 200 TL bira aldık" autocomplete="off" enterkeyhint="send">
      <button class="yazar-gonder" id="ekle" aria-label="Ekle">${IKON.gonder}</button>
    </div>
  </div>`;
}

// Yazılan cümlede kart/nakit geçiyorsa bulur: "garanti kredi kaan", "finanstan", "nakit", "ana hesap"
const KART_GENEL = new Set(['kart', 'kartı', 'kartım', 'kartımla', 'kartla', 'kartıyla', 'banka', 'bankası', 'hesap', 'hesabı', 'hesabım', 'ek', 'kredi', 'krediden', 'main', 'ana', 'anahesap', 'ile']);
const kelimeler = (m) => (m || '').toLocaleLowerCase('tr-TR').split(/[^a-zçğıöşü0-9]+/).filter(Boolean);
function kartBul(metin) {
  const kel = kelimeler(metin);
  if (kel.some((k) => /^nakit/.test(k))) return { odeme: { tip: 'nakit' }, sil: kel.filter((k) => /^nakit/.test(k)) };
  const uyeAd = (u) => kisiAdi(u).toLocaleLowerCase('tr-TR').slice(0, 3);
  const isimKel = (k) => (S.hane.members || []).some((u) => k.length >= 3 && k.startsWith(uyeAd(u)));
  const anaDendi = kel.some((k) => /^(ana|main)/.test(k)) && kel.some((k) => /^(hesa|main|anahes)/.test(k));
  let en = null;
  for (const d of odemeKartlari().filter((x) => x.tur !== 'yemek')) {
    const tok = [...new Set(kelimeler(`${d.banka} ${d.kisa || ''}`).filter((t) => t.length > 1))];
    const ayirt = tok.filter((t) => !KART_GENEL.has(t) && !isimKel(t));
    const es = (t) => kel.filter((k) => k === t || (t.length >= 3 && k.startsWith(t) && k.length <= t.length + 5)); // ekli hâller: garantiden, finanstan
    const eslesen = tok.flatMap(es);
    const ayirtVar = ayirt.some((t) => es(t).length);
    if (!ayirtVar && !(anaDendi && anaMi(d))) continue;
    const hesapDendi = kel.some((k) => k === 'ek' || /^hesa/.test(k));
    let p = eslesen.length * 2 + (anaDendi && anaMi(d) ? 3 : 0) + (kartSahip(d) === S.user.uid ? 1 : 0)
      + (hesapDendi ? (d.tur === 'kmh' || d.tur === 'banka' ? 2 : 0) : d.tur === 'kart' ? 1 : 0); // "ek hesap" denmedikçe kredi kartı öncelikli
    const sahip = kartSahip(d), ad = sahip ? uyeAd(sahip) : '';
    const isimler = kel.filter(isimKel);
    if (isimler.length) p += isimler.some((k) => ad && k.startsWith(ad)) ? 3 : -3;
    if (!en || p > en.p) en = { p, d, sil: [...eslesen, ...isimler, ...kel.filter((k) => KART_GENEL.has(k) || /^(kart|hesa|bank)/.test(k) || (anaDendi && /^(ana|main)/.test(k)))] };
  }
  return en ? { odeme: { tip: 'kart', kartId: en.d.id }, sil: en.sil } : null;
}
const kelimeSil = (m, sil) => { const s2 = new Set(sil); return m.split(/\s+/).filter((w) => !s2.has(kelimeler(w)[0] || '')).join(' '); };
function onizlemeCiz(metin) {
  const el = $('#onizleme');
  if (!el) return;
  if (!metin.trim()) { el.innerHTML = ''; return; }
  const kb = kartBul(metin);
  const r = cumleCoz(kb ? kelimeSil(metin, kb.sil) : metin);
  const k = kategori(r.kategori);
  el.innerHTML = r.tutar
    ? `<span class="cip ${r.tur}">${r.tur === 'gelir' ? '+' : '−'}${para(r.tutar)}</span><span class="cip">${k.ikon} ${esc(k.ad)}</span>${kb ? `<span class="cip">${kb.odeme.tip === 'nakit' ? '💵 Nakit' : '💳 ' + esc(hesapAd(kb.odeme))}</span>` : ''}${r.tarih !== bugunS() ? `<span class="cip">${gunAdi(r.tarih)}</span>` : ''}${r.not ? `<span>${esc(r.not)}</span>` : ''}`
    : '<span>Tutarı da söyle: "200 TL …"</span>';
}

function baglaAna(eskiYazi, odak) {
  const inp = $('#hizli');
  if (eskiYazi) { inp.value = eskiYazi; onizlemeCiz(eskiYazi); }
  if (odak) inp.focus();
  const dolu = () => $('#ekle')?.classList.toggle('dolu', !!inp.value.trim());
  inp.oninput = () => { onizlemeCiz(inp.value); dolu(); };
  dolu();
  const gonder = () => {
    const m = inp.value.trim();
    if (!m) { inp.focus(); return; }
    const kb = kartBul(m);
    const r = cumleCoz(kb ? kelimeSil(m, kb.sil) : m);
    if (!r.tutar) { kayitSheet(null, { ...r, ham: m }); return; }
    const veri = { tutar: r.tutar, tur: r.tur, kategori: r.kategori, tarih: r.tarih, not: r.not, ham: m, kim: S.user.uid, ekleyen: S.user.uid, zaman: serverTimestamp(), ...(kb ? { odeme: kb.odeme } : {}) };
    const ref = doc(kol('tx'));
    yaz(setDoc(ref, veri)); odemeEtki(veri, 1);
    inp.value = ''; onizlemeCiz('');
    inp.blur();
    toast(`${para(r.tutar)} · ${kategori(r.kategori).ad} eklendi`, 'Düzenle', () => kayitSheet({ id: ref.id, ...veri }), 3500);
  };
  $('#ekle').onclick = () => { if (BASILI || KAYIT) mikBirak(); else gonder(); };
  inp.onkeydown = (e) => { if (e.key === 'Enter') { e.preventDefault(); gonder(); } };
}

// Sesli giriş: ortadaki 🎤'a basılı tut → konuş → bırak → Gemini anlar → direkt eklenir.
let KAYIT = null, BASILI = false, kayitZaman = null;
function dinleGoster(metin, mod = 'dinle') {
  let k = $('#dinle-katman');
  if (!metin) { k?.remove(); document.body.classList.remove('kayitta'); return; }
  if (!k) { k = document.createElement('div'); k.id = 'dinle-katman'; document.body.appendChild(k); }
  document.body.classList.toggle('kayitta', mod === 'dinle');
  k.className = 'dinle-katman ' + mod;
  k.innerHTML = mod === 'dinle' ? `<span class="dalga"><i></i><i></i><i></i><i></i><i></i></span><b>${esc(metin)}</b>` : `<b class="yukleniyor-nokta">${esc(metin)}</b>`;
}
function mikBagla(btn) {
  if (!btn) return;
  btn.addEventListener('contextmenu', (e) => e.preventDefault());
  // Bas-başlat / tekrar bas-gönder
  btn.addEventListener('click', (e) => { e.preventDefault(); if (BASILI || KAYIT) mikBirak(); else mikBas(); });
}
async function mikBas() {
  if (KAYIT || BASILI) return;
  if (!S.hane?.geminiAnahtar) { toast('Sesli giriş için Ayarlar → Sesli Giriş bölümüne anahtarı ekle', 'Ayarlar', () => { S.sekme = 'ayar'; ciz(); }, 5000); return; }
  if (!SES) { sesYukle(); toast('Ses hazırlanıyor, tekrar dene'); return; }
  if (!navigator.mediaDevices?.getUserMedia) { toast('Bu cihazda mikrofon desteklenmiyor'); return; }
  BASILI = true;
  dinleGoster('Dinliyorum… bitince 🎤 ya da ↑ bas');
  $('#ekle')?.classList.add('dolu');
  try {
    const k = await SES.kayitBaslat();
    if (!BASILI) { k.iptal(); dinleGoster(''); return; }
    KAYIT = k;
    kayitZaman = setTimeout(mikBirak, 30000);
  } catch (e) {
    BASILI = false; dinleGoster('');
    toast(e.name === 'NotAllowedError' ? 'Mikrofon izni verilmedi. Ayarlar → Safari → Mikrofon' : 'Mikrofon açılamadı: ' + (e.message || e.name), null, null, 5000);
  }
}
async function mikBirak() {
  if (!BASILI) return;
  const inp0 = $('#hizli'); $('#ekle')?.classList.toggle('dolu', !!inp0?.value.trim());
  BASILI = false; clearTimeout(kayitZaman);
  const k = KAYIT; KAYIT = null;
  if (!k) return; // mikrofon henüz açılmadan bırakıldı (yukarıda ele alınıyor)
  const { veri, saniye } = await k.durdur();
  if (saniye < 0.7) { dinleGoster(''); toast('Çok kısa: 🎤 bas, konuş, sonra tekrar bas'); return; }
  dinleGoster('Anlıyorum', 'anla');
  try {
    const gor = new Set([...GRUPLAR.flatMap((g) => g.alt), 'abonelik', 'borc']);
    const kategoriler = [...GIDER_KATEGORI, ...GELIR_KATEGORI].filter((c) => gor.has(c.id)).map((c) => `${c.id} (${c.ad})`).join(', ');
    const urunler = Object.values(URUNLER).flat().join(', ');
    const ek = `Market fişi: kişi market alışverişinin TOPLAMINI söyleyip içindeki bira/sigara/su gibi parçaları da söylerse (ör. "1200 market, içinde 4 bira 2 sigara 100 su"), her parçayı ayrı kayıt yap ve hepsine "fis": "f1" ekle; market kaydının tutarı = toplam − parçalar. Adet söylenip fiyat söylenmezse birim fiyat: bira ${birimFiyat('alkol')} TL, sigara ${birimFiyat('sigara')} TL (tutar = adet × birim, "adet" alanını da yaz). Ayrı ayrı söylenen harcamalara (ör. "market 450, sigara 320") "fis" ekleme.`;
    const r = await SES.sesiAnla({ anahtar: S.hane.geminiAnahtar, ses: veri, kategoriler, urunler, bugun: bugunS(), ek });
    dinleGoster('');
    sesKayitlariEkle(r, $('#hizli'));
  } catch (e) {
    console.error(e); dinleGoster('');
    const m = e.code === 403 || e.code === 401 || e.code === 400 ? 'Anahtar geçersiz ya da kısıtlı. Ayarlar → Sesli Giriş' : e.code === 429 ? 'Günlük ücretsiz ses hakkı doldu, yarın tekrar dene' : 'Ses anlaşılamadı: ' + (e.message || 'bağlantı hatası');
    toast(m, null, null, 5000);
  }
}
// iPhone: ses motorunu ilk dokunuşta aç (basılı tutunca hemen kayda başlayabilsin)
['touchend', 'click'].forEach((ev) => document.addEventListener(ev, () => SES?.sesKilidiAc?.(), { passive: true }));

function sesKayitlariEkle(r, inp) {
  const gecerli = new Set([...GIDER_KATEGORI, ...GELIR_KATEGORI].map((c) => c.id));
  const kayitlar = (r.kayitlar || []).filter((x) => Number(x.tutar) > 0);
  if (!kayitlar.length) {
    if (r.metin && inp) { inp.value = r.metin; onizlemeCiz(r.metin); }
    toast(r.metin ? `Tutar anlaşılamadı: “${r.metin}”` : 'Bir şey duyamadım, tekrar dene', null, null, 4000);
    return;
  }
  const refler = [], fisler = {}, kbSes = kartBul(r.metin || ''), vSes = [];
  for (const x of kayitlar) if (x.fis) fisler[x.fis] = fisler[x.fis] || rastgeleKod(12);
  for (const x of kayitlar) {
    const d = new Date(); d.setDate(d.getDate() - (Number(x.gunOnce) || 0));
    const tur = x.tur === 'gelir' ? 'gelir' : 'gider';
    const kat = gecerli.has(x.kategori) ? x.kategori : (tur === 'gelir' ? 'diger_g' : 'diger');
    const urun = String(x.urun || kategori(kat).ad).slice(0, 40);
    const ref = doc(kol('tx'));
    const fisId = x.fis && tur === 'gider' && kayitlar.filter((y) => y.fis === x.fis).length > 1 ? fisler[x.fis] : null;
    const adet = parseInt(x.adet, 10) || 0;
    yaz(setDoc(ref, { tutar: Math.round(Number(x.tutar) * 100) / 100, tur, kategori: kat, urun, not: adet > 1 ? `${urun} · ${adet} adet` : urun, tarih: ymd(d), ham: r.metin || '', sesle: true, kim: S.user.uid, ekleyen: S.user.uid, zaman: serverTimestamp(),
      ...(fisId ? { fisId } : {}), ...(adet ? { adet, birim: Math.round((Number(x.tutar) / adet) * 100) / 100 } : {}), ...(kbSes && tur === 'gider' ? { odeme: kbSes.odeme } : {}) }));
    if (kbSes && tur === 'gider') { const v = { tutar: Math.round(Number(x.tutar) * 100) / 100, tur, odeme: kbSes.odeme }; odemeEtki(v, 1); vSes.push(v); }
    refler.push(ref);
  }
  const ozet = kayitlar.map((x) => `${x.urun || ''} ${para(Number(x.tutar))}`.trim()).join(', ');
  toast(`🎤 Eklendi: ${ozet}${kbSes ? ` · ${hesapAd(kbSes.odeme)}` : ''}`, 'Geri Al', () => { refler.forEach((rf) => yaz(deleteDoc(rf))); vSes.forEach((v) => odemeEtki(v, -1)); toast('Geri alındı', null, null, 1800); }, 4500);
}

// ----- Ekle sekmesi: Grup → Kategori → Ürün → Tutar -----
function sonUrunler() {
  const gor = new Set(), r = [];
  const izinli = new Set(GRUPLAR.flatMap((g) => g.alt));
  const sinir = Date.now() - 3600e3; // sadece son 1 saatte eklenenler
  for (const t of S.tx) {
    if (!t.urun || !izinli.has(t.kategori)) continue;
    const z = t.zaman?.toMillis?.();
    if (!z || z < sinir) continue;
    const k = t.kategori + '|' + t.urun;
    if (gor.has(k)) continue;
    gor.add(k); r.push(t);
    if (r.length >= 8) break;
  }
  return r;
}
// ---------- Ödeme yöntemi: Nakit ya da kart ----------
const borcluKart = (d) => d && (d.tur === 'kart' || d.tur === 'kmh');
// Bakiyesi olan (borç tutmayan) kartlar: banka kartı ve yemek kartı (Sodexo, Multinet…)
const bakiyeli = (d) => d && (d.tur === 'banka' || d.tur === 'yemek');
// Ana hesap: kişinin bütün işlemlerini yaptığı kart (hane.anaHesap {uid: kartId}); ödeme seçimlerinde önce ve seçili gelir
const anaHesapId = (uid = S.user?.uid) => { const id = S.hane?.anaHesap?.[uid]; return id && S.debts.some((d) => d.id === id) ? id : null; };
const anaMi = (d) => !!d && Object.values(S.hane?.anaHesap || {}).includes(d.id);
const anaHesap = () => { const id = anaHesapId(); return id ? { tip: 'kart', kartId: id } : null; };
const odemeKartlari = () => {
  const uyeler = S.hane?.members || [];
  const sira = (d) => { const i = uyeler.indexOf(kartSahip(d)); return i < 0 ? 9 : i; };
  // Kullanıcının istediği sıra: Nakit → ana hesap → Finans (kırmızı kart) → diğerleri (kredi kartları önce)
  const once = (d) => (anaMi(d) ? 0 : /finans/i.test(`${d.banka} ${d.kisa || ''}`) ? 1 : 2);
  return S.debts.filter((d) => ['kart', 'kmh', 'banka', 'yemek'].includes(d.tur)).sort((a, b) => sira(a) - sira(b) || once(a) - once(b) || (a.tur === 'kart' ? 0 : 1) - (b.tur === 'kart' ? 0 : 1));
};
// Varsayılan renkler: [anahtar kelime, kredi kartı rengi, ek hesap/banka kartı rengi]
const BANKA_RENK = [['garanti', '#8a9099', '#1f8a4c'], ['finans', '#d62839', '#d62839'], ['qnb', '#d62839', '#d62839'], ['ziraat', '#f26b6b', '#f26b6b'],
  ['iş bank', '#0b2d6b', '#0b2d6b'], ['isbank', '#0b2d6b', '#0b2d6b'], ['maximum', '#0b2d6b', '#0b2d6b'], ['yapı kredi', '#1e6fd9', '#1e6fd9'], ['world', '#1e6fd9', '#1e6fd9'],
  ['akbank', '#e2001a', '#e2001a'], ['vakıf', '#d9a400', '#d9a400'], ['halk', '#0067b1', '#0067b1'], ['deniz', '#003a70', '#003a70'], ['enpara', '#6b2fbf', '#6b2fbf'],
  ['ing', '#ff6200', '#ff6200'], ['teb', '#00875a', '#00875a'], ['kuveyt', '#0c7a43', '#0c7a43'], ['papara', '#1a1a1a', '#1a1a1a'],
  ['sodexo', '#e4002b', '#e4002b'], ['pluxee', '#e4002b', '#e4002b'], ['multinet', '#f08a24', '#f08a24'], ['setcard', '#1aa34a', '#1aa34a'], ['ticket', '#c8102e', '#c8102e'], ['metropol', '#00a19a', '#00a19a']];
function kartRenk(d) {
  if (d.renk) return d.renk;
  const ad = (d.banka || '').toLocaleLowerCase('tr-TR');
  const b = BANKA_RENK.find(([k]) => ad.includes(k));
  return b ? (d.tur === 'kart' ? b[1] : b[2]) : '#5b4bd6';
}
// "Kaan Garanti Kredi" -> "K.Garanti Kredi", "Güleycan Ziraat" -> "G.Ziraat"
function kisaOneri(ad) {
  const k = (ad || '').trim().split(/\s+/).filter(Boolean);
  if (!k.length) return '';
  const isimler = Object.values(S.hane?.names || {}).map((x) => x.toLocaleLowerCase('tr-TR')).concat(['gülo', 'kaan']);
  if (k.length > 1 && isimler.includes(k[0].toLocaleLowerCase('tr-TR'))) return `${k[0].charAt(0).toLocaleUpperCase('tr-TR')}.${k.slice(1).join(' ')}`;
  return k.join(' ');
}
const kartKisa = (d) => d.kisa || kisaOneri(d.banka);
// Kartın sahibi: kayıtlı sahip > adın ilk kelimesi (Kaan / Gülo / Güleycan) > ekleyen
function kartSahip(d) {
  const uyeler = S.hane?.members || [];
  if (d.sahip && uyeler.includes(d.sahip)) return d.sahip;
  const ilk = (d.banka || '').trim().split(/\s+/)[0]?.toLocaleLowerCase('tr-TR') || '';
  for (const u of uyeler) {
    const ad = (kisiAdi(u) || '').toLocaleLowerCase('tr-TR');
    if (ilk && (ad === ilk || ad.startsWith(ilk) || ilk.startsWith(ad.slice(0, 3)))) return u;
  }
  return uyeler.includes(d.ekleyen) ? d.ekleyen : null;
}
function kartMini(d, cls = '') {
  // Tür renkten bağımsız ayırt edilir: banka kartı beyaz, ek hesap siyah şeritli; kredi kartı şeritsiz
  const tur = { kart: 'KREDİ KARTI', banka: 'BANKA KARTI', kmh: 'EK HESAP', yemek: 'YEMEK KARTI', kredi: 'KREDİ BORCU', kisi: 'KİŞİYE BORÇ' }[d.tur] || 'BORÇ';
  const cins = ['kart', 'banka', 'kmh', 'yemek'].includes(d.tur) ? d.tur : 'borc';
  return `<span class="kart-mini t-${cins} ${cls}" style="--k:${kartRenk(d)}"><i></i>${anaMi(d) ? '<em class="ana-yildiz" title="Ana hesap">★</em>' : ''}<b>${esc(kartKisa(d))}</b><small>${tur}</small></span>`;
}
function odemeSecim(sec, secenek = {}) {
  const id = sec?.tip === 'kart' ? sec.kartId : sec?.tip === 'nakit' ? 'nakit' : null;
  const tum = odemeKartlari().filter((d) => !(secenek.gelir && d.tur === 'kart') && d.id !== secenek.haric);
  const yemekler = tum.filter((d) => d.tur === 'yemek' && (!secenek.gelir || secenek.yemek));
  const kartlar = secenek.yemek ? [] : tum.filter((d) => d.tur !== 'yemek');
  // Kişiye göre satırlar: her telefonda aynı sıra — Kaan'ın kartları (Nakit ile) üstte, Gülo'nunkiler altta
  const uyeler = [...(S.hane.members || [])];
  const btn = (d) => `<button type="button" data-odeme="${d.id}" class="${id === d.id ? 'secili' : ''}">${kartMini(d)}</button>`;
  const satirlar = uyeler.map((u) => [kisiAdi(u), kartlar.filter((d) => kartSahip(d) === u)]);
  const sahipsiz = kartlar.filter((d) => !uyeler.includes(kartSahip(d)));
  if (sahipsiz.length) satirlar.push(['Diğer', sahipsiz]);
  if (secenek.yemek) return `<div class="odeme-grup"><div class="odeme-kisi">🍽️ Yemek Kartları</div><div class="odeme-secim">${yemekler.map(btn).join('') || '<span class="ipucu">Önce Kartlarım → + Kart Ekle → Tür: Yemek Kartı</span>'}</div></div>`;
  return `<div class="odeme-grup">${satirlar.map(([ad, l], i) => (i === 0 || l.length) ? `
    <div class="odeme-kisi">${esc(ad)}</div>
    <div class="odeme-secim${i === 0 && l.length + 1 > 3 ? ' iki-sira' : ''}" ${i === 0 && l.length + 1 > 3 ? `style="--sutun:${Math.ceil((l.length + 1) / 2)}"` : ''}>${i === 0 ? `<button type="button" data-odeme="nakit" class="nakit ${id === 'nakit' ? 'secili' : ''}"><span class="kart-mini nakit-mini"><b>💵 Nakit</b></span></button>` : ''}${l.map(btn).join('')}</div>` : '').join('')}
    ${yemekler.length ? `<div class="odeme-kisi">🍽️ Yemek Kartları</div><div class="odeme-secim">${yemekler.map(btn).join('')}</div>` : ''}
  </div>`;
}
function odemeBagla(kok, al) {
  let sec = kok.querySelector('[data-odeme].secili')?.dataset.odeme || null;
  const nesne = (v) => (!v ? null : v === 'nakit' ? { tip: 'nakit' } : { tip: 'kart', kartId: v });
  kok.querySelectorAll('[data-odeme]').forEach((b) => (b.onclick = () => {
    sec = sec === b.dataset.odeme ? null : b.dataset.odeme;
    kok.querySelectorAll('[data-odeme]').forEach((x) => x.classList.toggle('secili', x.dataset.odeme === sec));
    al(nesne(sec));
  }));
  al(nesne(sec));
}
// Para hareketi (isaret: +1 uygula, -1 geri al)
//  Gider: nakit → cüzdandan düşer · kredi kartı/ek hesap → borç artar · banka kartı → bakiyeden düşer
//  Gelir ("nereye yattı"): nakit → cüzdana · ek hesap/kart → borçtan düşer · banka kartı → bakiyeye
//  Kart ödemesi (borc): ödenen kartın borcu düşer (borcDus) + parası çıkan hesap (odeme) yukarıdaki gibi
//  Para aktarımı (transfer): odeme → hedef (nakit ↔ banka kartı, ek hesaptan banka kartına…)
function odemeEtki(t, isaret) {
  if (!t || !(t.tutar > 0)) return;
  const tut = t.tutar * isaret;
  if (t.tur === 'gider' && t.kategori === 'borc' && t.borcId && t.borcDus && S.debts.some((d) => d.id === t.borcId)) {
    yaz(updateDoc(doc(kol('debts'), t.borcId), { kalan: increment(-tut) }));
  }
  // Para aktarımı: kaynaktan çıkar (gider gibi), hedefe girer (gelir gibi)
  if (t.tur === 'transfer') { hesapEtki(t.odeme, tut, 1); hesapEtki(t.hedef, tut, -1); return; }
  hesapEtki(t.odeme, tut, t.tur === 'gelir' ? -1 : 1);
}
// Tek hesaba etki · yon 1: para çıkar (borç artar / bakiye azalır) · yon -1: para girer
function hesapEtki(o, tut, yon) {
  if (o?.tip === 'nakit') { yaz(updateDoc(hRef(), { nakit: increment(-yon * tut) })); return; }
  if (o?.tip !== 'kart') return;
  const k = S.debts.find((d) => d.id === o.kartId);
  if (!k) return;
  if (borcluKart(k)) yaz(updateDoc(doc(kol('debts'), k.id), { kalan: increment(yon * tut) }));
  else if (bakiyeli(k)) yaz(updateDoc(doc(kol('debts'), k.id), { bakiye: increment(-yon * tut) }));
}
function hesapAd(o) {
  if (o?.tip === 'nakit') return '💵 Nakit';
  const k = o?.tip === 'kart' && S.debts.find((d) => d.id === o.kartId);
  return k ? kartKisa(k) : 'Silinmiş kart';
}
function odemeEtiket(t) {
  if (t.odeme?.tip === 'nakit') return '<span class="od-etiket">💵 Nakit</span>';
  if (t.odeme?.tip === 'kart') { const k = S.debts.find((d) => d.id === t.odeme.kartId); return k ? `<span class="od-etiket" style="--k:${kartRenk(k)}">${esc(kartKisa(k))}</span>` : ''; }
  return '';
}
// ---------- Döviz: TCMB kuru (Frankfurter API üzerinden; tarayıcıdan çağrılabiliyor) ----------
const PB = { TRY: '₺', USD: '$', EUR: '€' };
async function kurAl(kod) {
  const ak = 'kg-kur-' + kod;
  let eski = null;
  try { eski = JSON.parse(localStorage.getItem(ak) || 'null'); if (eski && Date.now() - eski.alindi < 3 * 3600e3) return eski; } catch {}
  let j;
  try {
    const r = await fetch(`https://api.frankfurter.dev/v2/rate/${kod}/TRY?providers=TCMB`);
    if (!r.ok) throw new Error('kur ' + r.status);
    j = await r.json();
    if (!(j.rate > 0)) throw new Error('kur yok');
  } catch (e) { if (eski) return eski; throw e; } // internet yoksa son alınan kur
  const k = { oran: j.rate, tarih: j.date, alindi: Date.now() };
  try { localStorage.setItem(ak, JSON.stringify(k)); } catch {}
  return k;
}
function uyariHTML() {
  const yak = yaklasanlar(3);
  if (!yak.length) return '';
  return `<button class="uyari-serit" data-sekme="${yak[0].tip === 'borc' ? 'kartlar' : 'uyelik'}">⏰ ${yak.slice(0, 3).map((y) => `${esc(y.tip === 'borc' ? y.o.banka : y.o.ad)} ${gunYazi(y.fark).toLocaleLowerCase('tr-TR')}`).join(' · ')}${yak.length > 3 ? ` · +${yak.length - 3} daha` : ''}</button>`;
}
// ----- Yeni ana sayfa (Ayarlar → Görünüm → Ana sayfa: Yeni) -----
// Süs yok: ayın günleri çubuk, renk = kim harcadı; kategori düğmeleri o ay harcandıkça alttan dolar.
const tamPara = (n) => Math.round(n || 0).toLocaleString('tr-TR');
function ayUst() {
  const b = new Date(), bg = b.getDate(), ay = aralik('ay', 0), once = aralik('ay', -1);
  const gunSay = ay.sonD.getDate();
  const T = topla(S.tx.filter((t) => aralikta(t, ay)));
  const onceSon = once.bas.slice(0, 8) + String(Math.min(bg, once.sonD.getDate())).padStart(2, '0');
  const onceT = topla(S.tx.filter((t) => t.tarih >= once.bas && t.tarih <= onceSon)).gider;
  const kisiler = Object.keys(T.kisi).sort((x, y) => (S.hane.members || []).indexOf(x) - (S.hane.members || []).indexOf(y));
  const gunler = Array.from({ length: gunSay }, () => ({ top: 0, k: {} }));
  S.tx.forEach((t) => { if (!giderMi(t) || !aralikta(t, ay)) return; const g = gunler[+t.tarih.slice(8) - 1]; g.top += t.tutar; g.k[t.kim] = (g.k[t.kim] || 0) + t.tutar; });
  // Kira gibi tek büyük gün öbür günleri görünmez yapmasın: ölçek ortanca günün 5 katında kesilir, kesilen çubuk çentikli çizilir
  const dolu = gunler.map((g) => g.top).filter(Boolean).sort((x, y) => x - y);
  const olcek = dolu.length ? Math.min(dolu.at(-1), dolu[dolu.length >> 1] * 5) : 1;
  const cubuk = gunler.map((g, i) => {
    const gun = i + 1, h = Math.min(100, (g.top / olcek) * 100);
    return `<i class="${gun === bg ? 'bugun' : gun > bg ? 'gelecek' : ''}${g.top > olcek * 1.01 ? ' tasti' : ''}">${g.top ? `<u style="height:${h.toFixed(1)}%">${kisiler.filter((u) => g.k[u]).map((u) => `<s style="flex:${g.k[u]};background:${kisiRenk(u)}"></s>`).join('')}</u>` : ''}</i>`;
  }).join('');
  const fark = T.gider - onceT;
  return `<div class="ay-ust"><button class="ay-ozet" data-sekme="rapor" aria-label="${AYLAR[b.getMonth()]} raporunu aç">
    <span class="ay-et">${AYLAR[b.getMonth()]} harcaması · bugün ${tamPara(gunler[bg - 1].top)} ₺</span>
    <b class="ay-top">${tamPara(T.gider)}<small>₺</small></b>
    ${onceT ? `<span class="ay-fark">Geçen ay bugüne kadar ${tamPara(onceT)} ₺ · <em class="${fark > 0 ? 'cok' : 'az'}">${tamPara(Math.abs(fark))} ₺ ${fark > 0 ? 'fazla' : 'az'}</em></span>` : ''}
    <span class="ay-gunler" style="--n:${gunSay};--b:${bg}">${cubuk}</span>
    <span class="ay-alt">${kisiler.map((u) => `<span><i style="background:${kisiRenk(u)}"></i>${esc(u === 'ortak' ? 'Ortak' : kisiAdi(u))} ${tamPara(T.kisi[u])} ₺</span>`).join('')}</span>
  </button>${ayarBtn()}</div>`;
}
function grupDolu() {
  const T = topla(S.tx.filter((t) => aralikta(t, aralik('ay', 0))));
  const tutar = new Map(GRUPLAR.map((g) => [g.id, g.gelir ? T.gelir : g.alt.reduce((a, id) => a + (T.kat[id] || 0), 0)]));
  const en = Math.max(1, ...GRUPLAR.filter((g) => !g.gelir).map((g) => tutar.get(g.id)));
  // Düğmesi olmayan türler (ör. Kira) toplamla farkı açıklasın
  const olan = new Set(GRUPLAR.flatMap((g) => g.alt));
  const disi = Object.entries(T.kat).filter(([id, v]) => !olan.has(id) && v >= 1).sort((x, y) => y[1] - x[1]);
  const disiYazi = disi.length ? `<p class="grup-disi">Düğmesi olmayanlar: ${disi.slice(0, 3).map(([id, v]) => `${esc(kategori(id).ad)} ${tamPara(v)} ₺`).join(' · ')}${disi.length > 3 ? ` · ${disi.length - 3} tür daha` : ''}</p>` : '';
  return `<div class="grup-izgara dolan">${GRUPLAR.map((g) => { const t = tutar.get(g.id); return `<button data-grup="${g.id}" class="${g.gelir ? 'gelir' : ''}" style="--r:${katRenk(g.alt[0])};--d:${g.gelir || !t ? 0 : Math.max(4, (t / en) * 100).toFixed(1)}%"><b>${g.ikon}</b><span>${esc(g.ad)}</span><small>${t ? `${g.gelir ? '+' : ''}${tamPara(t)} ₺` : '&nbsp;'}</small></button>`; }).join('')}</div>${disiYazi}`;
}

function ekleSayfa() {
  const E = S.ekle;
  const grup = GRUPLAR.find((g) => g.id === E.grup);
  const ust = (baslik) => `<div class="ust"><button class="geri-btn" id="geri-adim" aria-label="Geri">${IKON.geri}</button><h1 style="flex:1">${baslik}</h1></div>`;

  if (E.adim === 'grup') {
    const son = sonUrunler();
    return `
    ${anaTur() === 'yeni' ? grupDolu() : `<div class="grup-izgara">${GRUPLAR.map((g) => `<button data-grup="${g.id}" style="--r:${katRenk(g.alt[0])}"><b>${g.ikon}</b><span>${esc(g.ad)}</span></button>`).join('')}</div>`}
    ${son.length ? `<h2>Son Eklenenler</h2><div class="hizli-cipler">${son.map((t, i) => `<button data-son="${i}" style="--r:${katRenk(t.kategori)}">${kategori(t.kategori).ikon} ${esc(t.urun)} <small>${para(t.tutar)}</small></button>`).join('')}</div>` : ''}`;
  }
  if (E.adim === 'kat') {
    if (grup.gelir) {
      const [ilk, ...diger] = grup.alt;
      return `${ust(`${grup.ikon} ${esc(grup.ad)}`)}
      <div class="gelir-secim">
        <button class="gelir-buyuk" data-kat="${ilk}" style="--r:${katRenk(ilk)}"><b>${kategori(ilk).ikon}</b><span>${esc(kategori(ilk).ad)}</span></button>
        <div class="gelir-kucuk">${diger.map((id) => `<button data-kat="${id}" style="--r:${katRenk(id)}"><b>${kategori(id).ikon}</b><span>${esc(kategori(id).ad)}</span></button>`).join('')}</div>
      </div>`;
    }
    return `${ust(`${grup.ikon} ${esc(grup.ad)}`)}<div class="secim-liste">${grup.alt.map((id) => `<button data-kat="${id}" style="--r:${katRenk(id)}">${katIkon(id)}<span class="ad">${esc(kategori(id).ad)}</span><i>›</i></button>`).join('')}</div>`;
  }
  // Adım adım: (kim) → seçenek / yazı → tutar
  const A = AKIS[E.kat] || {};
  const r = katRenk(E.kat);
  const secenekler = A.kisiler ? (S.hane.members || []).map((u) => [u, kisiAdi(u)]) : (URUNLER[E.kat] || []).map((u) => [u, u]);
  const secimVar = !!(A.yazi || secenekler.length);
  const gelir = !!grup?.gelir;
  const btn = (attr, id, ad, sec) => `<button type="button" ${attr}="${esc(id)}" class="${sec ? 'secili' : ''}">${esc(ad)}</button>`;
  return `${ust(`${kategori(E.kat).ikon} ${esc(kategori(E.kat).ad)}`)}
  <div class="akis" style="--r:${r}">
    ${A.kim ? `<section id="a-kim"><h2>Kim?</h2><div class="secim-izgara">${kimleSecenek().map(([id, ad]) => btn('data-kim', id, ad, E.kimle === id)).join('')}</div></section>` : ''}
    ${secimVar ? `<section id="a-secim" class="${A.kim && !E.kimle ? 'gizli' : ''}"><h2>${esc(A.soru || 'Ne?')}</h2>
      ${A.yazi ? `<input id="yazi" class="buyuk-giris" placeholder="${esc(A.yazi)}" autocomplete="off" enterkeyhint="next" value="${esc(E.secim || '')}">`
        : `<div class="secim-izgara">${secenekler.map(([id, ad]) => btn('data-sec', id, ad, E.secim === id)).join('')}${A.baska ? '<button type="button" data-sec="__baska" class="baska">+ Başka</button>' : ''}</div>${A.coklu ? '<p class="ipucu" style="margin:8px 0 0">Birden fazla seçebilirsin</p>' : ''}
           <input id="baska-yazi" class="buyuk-giris gizli" placeholder="Yaz…" autocomplete="off" enterkeyhint="next" style="margin-top:10px">`}
    </section>` : ''}
    <section id="a-tutar" class="${secimVar && !E.secim ? 'gizli' : ''}">
      <div class="tutar-kutu"><input id="tutar" type="text" inputmode="decimal" placeholder="Kaç para?" autocomplete="off" enterkeyhint="done" value="${A.sabit ? esc(sayiAlan(S.hane.sabitTutar?.[E.kat] || A.sabit)) : ''}"><button type="button" id="not-ac" class="pb not-ac" aria-label="Not ekle" aria-expanded="false">📝</button><button type="button" id="pb" class="pb" aria-label="Para birimi">₺</button></div>
      <div id="kur-bilgi" class="kur-bilgi gizli"></div>
      <input id="ek-not" class="ek-not gizli" placeholder="${esc(A.not || 'Not (isteğe bağlı)')}" autocomplete="off" enterkeyhint="done">
      ${E.kat === 'market' ? `<div class="fis-bol"><div class="odeme-baslik">✂️ Fişi Böl <small>fişte bira, sigara… varsa</small></div>
        <div class="fis-cipler">${BOL_KAT.filter((id) => GIDER_KATEGORI.some((c) => c.id === id)).map((id) => `<button type="button" data-bol="${id}">${kategori(id).ikon} ${esc(parcaAd(id))}</button>`).join('')}</div>
        <div id="fis-satirlar"></div><div id="fis-kalan" class="fis-kalan gizli"></div></div>` : ''}
      <div class="odeme-baslik">${gelir ? 'Nereye yattı?' : 'Nasıl ödendi?'}</div><div id="e-odeme">${A.yemekKarti ? odemeSecim((() => { const k = S.debts.find((d) => d.tur === 'yemek' && kartSahip(d) === S.user.uid); return k ? { tip: 'kart', kartId: k.id } : null; })(), { gelir, yemek: true })
        : odemeSecim(S.hane.sonOdeme?.[E.kat] && (A.sabit || gelir) && !A.kisiler ? S.hane.sonOdeme[E.kat] : !gelir ? anaHesap() : null, { gelir })}</div>
      ${!gelir && !A.yemekKarti ? `<button type="button" id="ob-ac" class="ob-ac" aria-expanded="false">➗ Ödemeyi Böl <small>birden fazla karttan / nakitten ödediysen</small></button>
        <div id="ob-kutu" class="gizli"><div id="ob-satirlar"></div><button type="button" id="ob-ekle" class="ob-ekle">+ Ödeme Ekle</button><div id="ob-kalan" class="fis-kalan"></div></div>` : ''}
      <button class="btn ana tam buyuk-btn" id="kaydet">${gelir ? 'Geliri Kaydet' : 'Kaydet'}</button>
      <div class="ek-secenek"><button type="button" id="gun-btn">📅 <span id="gun-yazi">Bugün</span></button></div>
      <input type="date" id="tarih-sec" class="gizli" value="${bugunS()}" max="${bugunS()}">
    </section>
  </div>`;
}
// ---------- Market fişini bölme: içindeki bira/sigara/su… kendi kategorisine ----------
// Her parça ayrı kayıt (fisId ortak) → Rapor/bütçe/ay sonu doğru; Kayıtlar'da tek "Market fişi" satırı.
const BOL_KAT = ['alkol', 'sigara', 'diger'];
const PARCA_AD = { alkol: 'Bira' };
const BIRIM_VARS = { alkol: 90, sigara: 120 };
const birimFiyat = (kat) => S.hane.birimFiyat?.[kat] ?? BIRIM_VARS[kat] ?? '';
const parcaAd = (kat) => PARCA_AD[kat] || kategori(kat).ad;
const fisParcalar = (fisId) => S.tx.filter((t) => t.fisId === fisId).sort((a, b) => (a.kategori === 'market' ? 0 : 1) - (b.kategori === 'market' ? 0 : 1) || b.tutar - a.tutar);
// Fişi kaydeder: parçalar [{kat, adet, birim, top}], taban = market kaydının ortak alanları
function fisKaydet(taban, toplam, parcalar) {
  const fisId = rastgeleKod(12);
  const ortak = { ...taban, fisId, fisToplam: toplam };
  delete ortak.urun; delete ortak.icerik; delete ortak.not; delete ortak.tutar; delete ortak.kategori;
  const kayitlar = parcalar.map((p) => { const ad = parcaAd(p.kat); return { ...ortak, tutar: p.top, kategori: p.kat, urun: ad, icerik: [ad], not: p.adet > 1 ? `${ad} · ${p.adet} adet` : ad, ...(p.adet ? { adet: p.adet } : {}), ...(p.birim ? { birim: p.birim } : {}) }; });
  const kalan = Math.round((toplam - parcalar.reduce((a, p) => a + p.top, 0)) * 100) / 100;
  if (kalan > 0.004) kayitlar.unshift({ ...ortak, tutar: kalan, kategori: 'market', urun: taban.urun, icerik: taban.icerik || [], not: taban.not });
  for (const v of kayitlar) { yaz(setDoc(doc(kol('tx')), v)); odemeEtki(v, 1); }
  // Değiştirilen birim fiyatı hatırla (bira 90, sigara 120 …)
  const g = {};
  for (const p of parcalar) if (p.birim && p.birim !== birimFiyat(p.kat)) g[`birimFiyat.${p.kat}`] = p.birim;
  if (Object.keys(g).length) yaz(updateDoc(hRef(), g));
  return fisId;
}
function fisSheet(fisId) {
  const l = fisParcalar(fisId); if (!l.length) return;
  const top = l.reduce((a, t) => a + t.tutar, 0), t0 = l[0];
  if (t0.odemeBol) return sheetAc(`<h3>➗ Bölünmüş Ödeme · ${para(top)}</h3>
    <p class="ipucu" style="margin:-6px 0 12px">${esc(t0.not || kategori(t0.kategori).ad)} · ${gunAdi(t0.tarih)} · ${esc(kisiAdi(t0.kim))}</p>
    <div class="liste">${l.map((t) => `<button class="satir" data-parca="${t.id}">${katIkon(t.kategori)}<span class="orta"><span class="baslik">${esc(hesapAd(t.odeme))}</span><span class="detay"><span>%${Math.round((t.tutar / top) * 100)}</span></span></span><span class="tutar gider-y">−${para(t.tutar)}</span></button>`).join('')}</div>
    <p class="ipucu" style="margin:8px 0 0">Her ödeme kendi kartına/nakde işlendi. Birine dokununca düzenleyebilirsin.</p>
    <button class="btn tehlike tam" id="sil" style="margin-top:14px">Hepsini Sil</button>`, (sh) => {
    sh.querySelectorAll('[data-parca]').forEach((b) => (b.onclick = () => kayitSheet(S.tx.find((x) => x.id === b.dataset.parca), null, true)));
    $('#sil', sh).onclick = () => { if (confirmSil(sh)) { sheetKapat(); kayitSil(t0.id); } };
  });
  sheetAc(`<h3>🧾 Market Fişi · ${para(top)}</h3>
    <p class="ipucu" style="margin:-6px 0 12px">${gunAdi(t0.tarih)} · ${esc(kisiAdi(t0.kim))} ${odemeEtiket(t0)}</p>
    <div class="liste">${l.map((t) => `<button class="satir" data-parca="${t.id}">${katIkon(t.kategori)}<span class="orta"><span class="baslik">${esc(kategori(t.kategori).ad)}${t.kategori !== 'market' ? ` · ${esc(t.urun || '')}` : ''}</span><span class="detay"><span>${t.adet ? `${t.adet} adet × ${para(t.birim || t.tutar / t.adet)}` : `%${Math.round((t.tutar / top) * 100)}`}</span></span></span><span class="tutar gider-y">−${para(t.tutar)}</span></button>`).join('')}</div>
    <p class="ipucu" style="margin:8px 0 0">Raporda her parça kendi kategorisinde sayılır. Bir parçaya dokununca düzenleyebilirsin.</p>
    <button class="btn tehlike tam" id="sil" style="margin-top:14px">Fişi Sil</button>`, (sh) => {
    sh.querySelectorAll('[data-parca]').forEach((b) => (b.onclick = () => kayitSheet(S.tx.find((x) => x.id === b.dataset.parca), null, true)));
    $('#sil', sh).onclick = () => { if (confirmSil(sh)) { sheetKapat(); kayitSil(t0.id); } };
  });
}
// Gezme & Sosyal: kim? (Kaan / Gülo / Beraber)
function kimleSecenek() { return [...(S.hane.members || []).map((u) => [u, kisiAdi(u)]), ['beraber', 'Beraber']]; }
function kimleAd(k) { return k === 'beraber' ? 'Beraber' : kisiAdi(k); }
function kimleSecim(sec) {
  return `<div class="icerik-cipler kimle-cipler">${kimleSecenek().map(([id, ad]) => `<button type="button" data-kimle="${id}" class="${sec === id ? 'secili' : ''}" style="--r:${katRenk('eglence')}">${esc(ad)}</button>`).join('')}</div>`;
}
function kimleBagla(kok, al) {
  let sec = null;
  kok.querySelectorAll('[data-kimle]').forEach((b) => {
    if (b.classList.contains('secili')) sec = b.dataset.kimle;
    b.onclick = () => {
      sec = sec === b.dataset.kimle ? null : b.dataset.kimle;
      kok.querySelectorAll('[data-kimle]').forEach((x) => x.classList.toggle('secili', x.dataset.kimle === sec));
      al(sec);
    };
  });
  al(sec);
}

function baglaEkle() {
  const E = S.ekle;
  const git = (yeni) => { if (E.adim === 'grup') KONUM.anaGrup = window.scrollY; S.ekle = { ...E, ...yeni }; ciz(); window.scrollTo(0, S.ekle.adim === 'grup' ? (KONUM.anaGrup || 0) : 0); };
  $('#geri-adim')?.addEventListener('click', () => {
    const g = GRUPLAR.find((x) => x.id === E.grup);
    if (E.adim === 'tutar' && g && g.alt.length > 1 && !E.sondan) git({ adim: 'kat', kat: null, secim: null, kimle: null });
    else git({ adim: 'grup', grup: null, kat: null, secim: null, kimle: null, sondan: false });
  });
  app.querySelectorAll('[data-grup]').forEach((b) => (b.onclick = () => {
    const g = GRUPLAR.find((x) => x.id === b.dataset.grup);
    git(g.alt.length > 1 ? { adim: 'kat', grup: g.id } : { adim: 'tutar', grup: g.id, kat: g.alt[0], secim: null, kimle: null });
  }));
  const son = sonUrunler();
  app.querySelectorAll('[data-son]').forEach((b) => (b.onclick = () => {
    const t = son[+b.dataset.son];
    const A = AKIS[t.kategori] || {};
    const secim = A.kisiler ? t.kim : (t.icerik?.[0] || (t.urun !== kategori(t.kategori).ad ? t.urun : null));
    git({ adim: 'tutar', grup: grupBul(t.kategori).id, kat: t.kategori, secim, kimle: t.kimle || null, sondan: true });
  }));
  app.querySelectorAll('[data-kat]').forEach((b) => (b.onclick = () => git({ adim: 'tutar', kat: b.dataset.kat, secim: null, kimle: null })));

  if (E.adim !== 'tutar') return;
  const A = AKIS[E.kat] || {};
  const inp = $('#tutar');
  let kim = E.kimle || null, secim = E.secim || null;
  const tutarAc = (odak) => {
    $('#a-tutar').classList.remove('gizli');
    if (odak) { inp.focus(); setTimeout(() => $('#a-tutar').scrollIntoView({ behavior: 'smooth', block: 'center' }), 50); }
  };
  const isaretle = (attr, deger) => app.querySelectorAll(`[${attr}]`).forEach((x) => x.classList.toggle('secili', x.getAttribute(attr) === deger));

  app.querySelectorAll('[data-kim]').forEach((b) => (b.onclick = () => {
    kim = b.dataset.kim; isaretle('data-kim', kim);
    $('#a-secim')?.classList.remove('gizli');
    if (secim) tutarAc(true);
  }));
  const baska = $('#baska-yazi');
  let coklu = A.coklu && E.secim ? [E.secim] : [];
  app.querySelectorAll('[data-sec]').forEach((b) => (b.onclick = () => {
    if (A.coklu) {
      const v = b.dataset.sec, ilk = !coklu.length;
      coklu = coklu.includes(v) ? coklu.filter((x) => x !== v) : [...coklu, v];
      b.classList.toggle('secili', coklu.includes(v));
      if (coklu.length) tutarAc(ilk); else $('#a-tutar').classList.add('gizli');
      return;
    }
    if (b.dataset.sec === '__baska') {
      secim = null; isaretle('data-sec', '__baska');
      baska.classList.remove('gizli'); baska.focus();
      return;
    }
    secim = b.dataset.sec; isaretle('data-sec', secim);
    baska?.classList.add('gizli');
    tutarAc(true);
    // Maaş: kişinin maaşının yattığı hesap otomatik seçilir
    if (A.kisiler) {
      const hesap = S.hane.maasHesap?.[secim];
      const hb = hesap && app.querySelector(`#e-odeme [data-odeme="${hesap}"]`);
      if (hb && !hb.classList.contains('secili')) hb.click();
    }
  }));
  const yaziBagla = (el) => {
    if (!el) return;
    el.oninput = () => { if (el.value.trim()) tutarAc(false); };
    el.onkeydown = (e) => { if (e.key === 'Enter') { e.preventDefault(); if (el.value.trim()) tutarAc(true); } };
  };
  yaziBagla($('#yazi')); yaziBagla(baska);

  // Açılışta odak: yazı alanı ya da (seçim yoksa / önceden seçiliyse) tutar — dokunuşun içinde, klavye hemen açılır
  if (!$('#a-tutar').classList.contains('gizli') && !A.sabit) inp.focus(); // sabit tutarlıda (Su) klavye açılmaz, direkt Kaydet
  else if ($('#yazi') && !A.kim) $('#yazi').focus();

  inp.onkeydown = (e) => { if (e.key === 'Enter') { e.preventDefault(); inp.blur(); } }; // Bitti: klavye kapanır, ödeme seçilir
  // Fişi böl (Market): parça satırları adet × fiyat; kalan Market'e
  const parcalar = [];
  const parcaTop = (p) => Math.round((p.adet || 1) * (p.birim || 0) * 100) / 100;
  const kalanYaz = () => {
    const kut = $('#fis-kalan'); if (!kut) return;
    if (!parcalar.length) { kut.classList.add('gizli'); return; }
    const top = sayi(inp.value), pt = parcalar.reduce((a, p) => a + parcaTop(p), 0), k = top - pt;
    kut.classList.remove('gizli');
    kut.innerHTML = !top ? 'Önce fişin toplamını yaz' : k < -0.004 ? `<b class="gider-y">Parçalar fişten ${para(-k)} fazla</b>` : `🛒 Market'e kalan: <b>${para(k)}</b>`;
  };
  const satirlariCiz = () => {
    const kut = $('#fis-satirlar'); if (!kut) return;
    kut.innerHTML = parcalar.map((p, i) => `<div class="fis-satir" data-p="${i}"><span class="fs-ad">${kategori(p.kat).ikon} ${esc(parcaAd(p.kat))}</span>
      <input class="fs-adet" inputmode="numeric" placeholder="adet" value="${p.adet || ''}" autocomplete="off"><span class="fs-x">×</span>
      <input class="fs-birim" inputmode="decimal" placeholder="fiyat" value="${esc(sayiAlan(p.birim))}" autocomplete="off"><b class="fs-top">${para(parcaTop(p))}</b><button type="button" class="fs-sil" aria-label="Kaldır">✕</button></div>`).join('');
    kut.querySelectorAll('.fis-satir').forEach((r) => {
      const p = parcalar[+r.dataset.p];
      const yenile = () => { r.querySelector('.fs-top').textContent = para(parcaTop(p)); kalanYaz(); };
      r.querySelector('.fs-adet').oninput = (e) => { p.adet = parseInt(e.target.value, 10) || 0; yenile(); };
      r.querySelector('.fs-birim').oninput = (e) => { p.birim = sayi(e.target.value); yenile(); };
      r.querySelector('.fs-sil').onclick = () => { parcalar.splice(+r.dataset.p, 1); app.querySelector(`[data-bol="${p.kat}"]`)?.classList.remove('secili'); satirlariCiz(); };
    });
    kalanYaz();
  };
  app.querySelectorAll('[data-bol]').forEach((b) => (b.onclick = () => {
    const kat = b.dataset.bol, i = parcalar.findIndex((p) => p.kat === kat);
    if (i >= 0) { parcalar.splice(i, 1); b.classList.remove('secili'); satirlariCiz(); return; }
    parcalar.push({ kat, adet: 0, birim: sayi(birimFiyat(kat)) || 0 }); b.classList.add('secili');
    satirlariCiz();
    const r = $(`#fis-satirlar [data-p="${parcalar.length - 1}"]`);
    (r?.querySelector(birimFiyat(kat) ? '.fs-adet' : '.fs-birim'))?.focus();
  }));
  inp.addEventListener('input', kalanYaz);
  // Not: varsayılan kapalı; tutar kutusundaki 📝 ile açılır
  const notInp = $('#ek-not');
  $('#not-ac').onclick = () => {
    const ac = notInp.classList.toggle('gizli') === false;
    $('#not-ac').classList.toggle('acik', ac); $('#not-ac').setAttribute('aria-expanded', String(ac));
    if (ac) notInp.focus(); else if (!notInp.value.trim()) notInp.value = '';
  };
  notInp.onkeydown = (e) => { if (e.key === 'Enter') { e.preventDefault(); notInp.blur(); } };
  let odeme = null;
  const kaydetYaz = () => { $('#kaydet').textContent = `${GRUPLAR.find((g) => g.id === S.ekle.grup)?.gelir ? 'Geliri Kaydet' : 'Kaydet'}${odeme && !bolAcik ? ` · ${hesapAd(odeme).replace('💵 ', '')}` : ''}`; };
  let bolAcik = false;
  if ($('#e-odeme')) odemeBagla($('#e-odeme'), (o) => { odeme = o; kaydetYaz(); });
  // Ödemeyi böl: tek harcama birden fazla karttan/nakitten ödendiyse her ödeme ayrı kayıt (fisId ortak, odemeBol) → her kartın borcu/bakiyesi doğru işler
  const bolum = [];
  const obSecenek = (sec) => `<option value="">Nereden?</option><option value="nakit"${sec === 'nakit' ? ' selected' : ''}>💵 Nakit</option>${odemeKartlari().map((d) => `<option value="${d.id}"${sec === d.id ? ' selected' : ''}>${esc(kartKisa(d))}${d.tur === 'yemek' ? ' 🍽️' : ''}</option>`).join('')}`;
  const obKalan = () => Math.round((sayi(inp.value) - bolum.reduce((a, p) => a + (p.tutar || 0), 0)) * 100) / 100;
  const obKalanYaz = () => {
    const kut = $('#ob-kalan'); if (!kut || !bolAcik) return;
    // Tutarı elle yazılmamış son satır kalanı kendiliğinden alır
    let oto = -1; bolum.forEach((p, i) => { if (!p.elle) oto = i; });
    if (oto > 0 && sayi(inp.value) > 0) {
      const p = bolum[oto]; p.tutar = 0; p.tutar = Math.max(0, obKalan());
      const al = $(`#ob-satirlar [data-o="${oto}"] .ob-tutar`); if (al) al.value = sayiAlan(p.tutar || '');
    }
    const k = obKalan();
    kut.innerHTML = !sayi(inp.value) ? 'Önce toplam tutarı yukarı yaz' : k > 0.004 ? `Kalan: <b>${para(k)}</b>` : k < -0.004 ? `<b class="gider-y">Ödemeler toplamdan ${para(-k)} fazla</b>` : '✅ Toplam tamam';
  };
  const obCiz = () => {
    const kut = $('#ob-satirlar'); if (!kut) return;
    kut.innerHTML = bolum.map((p, i) => `<div class="fis-satir ob-satir" data-o="${i}"><select class="ob-hesap" aria-label="Nereden ödendi">${obSecenek(p.hesap)}</select>
      <input class="ob-tutar" inputmode="decimal" placeholder="tutar" value="${esc(sayiAlan(p.tutar || ''))}" autocomplete="off" enterkeyhint="done"><button type="button" class="fs-sil" aria-label="Kaldır">✕</button></div>`).join('');
    kut.querySelectorAll('.ob-satir').forEach((r) => {
      const p = bolum[+r.dataset.o];
      r.querySelector('.ob-hesap').onchange = (e) => { p.hesap = e.target.value; };
      r.querySelector('.ob-tutar').oninput = (e) => { p.tutar = sayi(e.target.value); p.elle = !!e.target.value.trim(); obKalanYaz(); };
      r.querySelector('.ob-tutar').onkeydown = (e) => { if (e.key === 'Enter') { e.preventDefault(); e.target.blur(); } };
      r.querySelector('.fs-sil').onclick = () => { bolum.splice(+r.dataset.o, 1); obCiz(); };
    });
    obKalanYaz();
  };
  if ($('#ob-ac')) {
    $('#ob-ac').onclick = () => {
      bolAcik = !bolAcik;
      $('#ob-ac').classList.toggle('acik', bolAcik); $('#ob-ac').setAttribute('aria-expanded', String(bolAcik));
      $('#ob-kutu').classList.toggle('gizli', !bolAcik); $('#e-odeme').classList.toggle('gizli', bolAcik);
      bolum.length = 0; kaydetYaz();
      if (!bolAcik) return;
      bolum.push({ hesap: odeme?.tip === 'nakit' ? 'nakit' : odeme?.kartId || '', tutar: 0 }, { hesap: '', tutar: 0 }); // seçili kart ilk satıra gelir
      obCiz();
      if (sayi(inp.value) > 0) $('#ob-satirlar .ob-tutar')?.focus(); else inp.focus();
    };
    $('#ob-ekle').onclick = () => {
      const k = obKalan();
      bolum.forEach((p) => { if (p.tutar > 0) p.elle = true; }); bolum.push({ hesap: '', tutar: sayi(inp.value) > 0 && k > 0.004 ? k : 0 }); // yeni satır kalan tutarla gelir
      obCiz();
    };
    inp.addEventListener('input', obKalanYaz);
  }
  // Para birimi: ₺ simgesine dokun → $ → € → ₺ (TCMB kuruyla TL'ye çevrilir)
  let pb = 'TRY', kur = null;
  const kurYaz = () => {
    const kb = $('#kur-bilgi');
    if (pb === 'TRY' || !kur) { kb.classList.add('gizli'); return; }
    const m = sayi(inp.value);
    const t = new Date(kur.tarih);
    kb.classList.remove('gizli');
    kb.innerHTML = `${m > 0 ? `<b>≈ ${para(m * kur.oran)}</b> · ` : ''}1 ${PB[pb]} = ${paraF.format(kur.oran)} ₺ <small>(TCMB, ${t.getDate()} ${AYLAR[t.getMonth()].slice(0, 3)})</small>`;
  };
  inp.addEventListener('input', kurYaz);
  $('#pb').onclick = async () => {
    const sira = ['TRY', 'USD', 'EUR'];
    pb = sira[(sira.indexOf(pb) + 1) % sira.length];
    $('#pb').textContent = PB[pb]; kur = null; kurYaz();
    inp.focus();
    if (pb === 'TRY') return;
    const istenen = pb;
    try {
      const k = await kurAl(istenen);
      if (pb === istenen) { kur = k; kurYaz(); }
    } catch {
      if (pb === istenen) { pb = 'TRY'; $('#pb').textContent = '₺'; kurYaz(); toast('Kur alınamadı, internet bağlantısını kontrol et'); }
    }
  };
  let gun = 0;
  $('#gun-btn').onclick = () => {
    gun = (gun + 1) % 3;
    $('#gun-yazi').textContent = ['Bugün', 'Dün', 'Tarih seç'][gun];
    $('#tarih-sec').classList.toggle('gizli', gun !== 2);
  };
  $('#kaydet').onclick = () => {
    const miktar = sayi(inp.value);
    if (!(miktar > 0)) { toast('Tutarı yaz'); inp.focus(); return; }
    if (pb !== 'TRY' && !kur) { toast('Kur bekleniyor, bir saniye'); return; }
    if (A.yemekKarti && !odeme) { toast('Hangi yemek kartına yüklendi? Seç'); return; }
    const tutar = pb === 'TRY' ? miktar : Math.round(miktar * kur.oran * 100) / 100;
    const doviz = pb === 'TRY' ? {} : { doviz: { kod: pb, miktar, kur: kur.oran, kurTarih: kur.tarih } };
    const d = new Date(); if (gun === 1) d.setDate(d.getDate() - 1);
    const tarih = gun === 2 ? ($('#tarih-sec').value || bugunS()) : ymd(d);
    const grup = GRUPLAR.find((g) => g.id === E.grup);
    const not = $('#ek-not').value.trim();
    const yazi = ($('#yazi')?.value || (secim ? '' : baska?.value) || '').trim();
    const buyuk = (v) => v.charAt(0).toLocaleUpperCase('tr-TR') + v.slice(1);
    let urun = A.coklu ? coklu.join(', ') : secim || (yazi ? buyuk(yazi) : '');
    let kimUid = S.user.uid;
    if (A.kisiler && secim) { kimUid = secim; urun = `${kisiAdi(secim)} ${kategori(E.kat).ad}`; }
    if (A.yemekKarti && odeme?.tip === 'kart') { const yk = S.debts.find((x) => x.id === odeme.kartId); if (yk) { urun = `${kartKisa(yk)} yüklemesi`; kimUid = kartSahip(yk) || kimUid; } }
    const ad = urun || kategori(E.kat).ad;
    const veri = { tutar, tur: grup?.gelir ? 'gelir' : 'gider', kategori: E.kat, urun: ad, icerik: A.coklu ? coklu : urun ? [urun] : [], not: not ? `${ad} · ${not}` : ad,
      tarih, kim: kimUid, ekleyen: S.user.uid, zaman: serverTimestamp(), ...(A.kim && kim ? { kimle: kim } : {}), ...doviz, ...(odeme ? { odeme } : {}) };
    const gecerli = parcalar.filter((p) => parcaTop(p) > 0).map((p) => ({ ...p, adet: p.adet || 1, top: parcaTop(p) }));
    if (bolAcik) {
      const od = bolum.filter((p) => p.tutar > 0);
      if (pb !== 'TRY') { toast('Ödemeyi bölmek için tutarı ₺ olarak yaz'); return; }
      if (gecerli.length) { toast('Fişi bölme ile ödemeyi bölme birlikte olmuyor; birini kapat'); return; }
      if (od.length < 2) { toast('En az 2 ödeme yaz ya da Ödemeyi Böl\'ü kapat'); return; }
      if (od.some((p) => !p.hesap)) { toast('Her ödeme için kart ya da nakit seç'); return; }
      const k = Math.round((tutar - od.reduce((a, p) => a + p.tutar, 0)) * 100) / 100;
      if (k > 0.004) { toast(`${para(k)} açıkta kaldı; onu da bir ödemeye yaz`); return; }
      if (k < -0.004) { toast(`Ödemeler toplamdan ${para(-k)} fazla`); return; }
      const fisId = rastgeleKod(12);
      for (const p of od) {
        const kayit = { ...veri, tutar: p.tutar, odeme: p.hesap === 'nakit' ? { tip: 'nakit' } : { tip: 'kart', kartId: p.hesap }, fisId, fisToplam: tutar, odemeBol: true };
        yaz(setDoc(doc(kol('tx')), kayit)); odemeEtki(kayit, 1);
      }
      inp.blur(); S.ekle = { adim: 'grup' }; ciz(); window.scrollTo(0, KONUM.anaGrup || 0);
      toast(`${ad} · ${para(tutar)} · ${od.length} ödemeye bölündü`, 'Gör', () => fisSheet(fisId), 4000);
      return;
    }
    if (gecerli.length) {
      if (pb !== 'TRY') { toast('Fişi bölmek için tutarı ₺ olarak yaz'); return; }
      const pt = gecerli.reduce((a, p) => a + p.top, 0);
      if (pt > tutar + 0.004) { toast(`Parçalar (${para(pt)}) fişten fazla`); return; }
      const fisId = fisKaydet(veri, tutar, gecerli);
      inp.blur(); S.ekle = { adim: 'grup' }; ciz(); window.scrollTo(0, KONUM.anaGrup || 0);
      toast(`🧾 Fiş ${para(tutar)} · ${gecerli.length + (pt < tutar - 0.004 ? 1 : 0)} parçaya bölündü`, 'Gör', () => fisSheet(fisId), 4000);
      return;
    }
    const ref = doc(kol('tx'));
    yaz(setDoc(ref, veri)); odemeEtki(veri, 1);
    if (A.kisiler && secim && odeme?.tip === 'kart') yaz(updateDoc(hRef(), { [`maasHesap.${secim}`]: odeme.kartId })); // kişinin maaş hesabını hatırla
    else if (grup?.gelir && odeme && !A.yemekKarti) yaz(updateDoc(hRef(), { [`sonOdeme.${E.kat}`]: odeme }));
    if (A.sabit && pb === 'TRY') { // Su: tutarı ve kartı bir dahaki sefere hatırla
      const g = {};
      if (miktar !== (S.hane.sabitTutar?.[E.kat] || A.sabit)) g[`sabitTutar.${E.kat}`] = miktar;
      if (odeme) g[`sonOdeme.${E.kat}`] = odeme;
      if (Object.keys(g).length) yaz(updateDoc(hRef(), g));
    }
    inp.blur();
    S.ekle = { adim: 'grup' };
    ciz(); window.scrollTo(0, 0);
    const bu = '';
    toast(`${ad} · ${para(tutar)} eklendi${bu}`, 'Düzenle', () => kayitSheet({ id: ref.id, ...veri }), bu ? 5500 : 3500);
  };
}

// ----- Notlar: Notlarım + Alışveriş Listesi (ikiniz için ortak) -----
function notlarSayfa() {
  const liste = S.notSekme === 'liste';
  const notlar = [...(S.hane.notlar || [])].sort((a, b) => (b.zaman || 0) - (a.zaman || 0));
  const al = [...(S.hane.alisveris || [])].sort((a, b) => (a.alindi ? 1 : 0) - (b.alindi ? 1 : 0) || (b.zaman || 0) - (a.zaman || 0));
  const tarihY = (z) => { const d = new Date(z); return `${d.getDate()} ${AYLAR[d.getMonth()].slice(0, 3)} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; };
  return `<div class="ust"><h1 style="flex:1">${liste ? 'Alışveriş Listesi' : 'Notlarım'}</h1>${ayarBtn()}</div>
  <div class="sekmeler iki-sekme"><button data-nsekme="notlar" class="${liste ? '' : 'aktif'}">${IKON.notlar}Notlarım</button><button data-nsekme="liste" class="${liste ? 'aktif' : ''}">${IKON.sepet}Alışveriş Listesi${al.filter((x) => !x.alindi).length ? ` <small>${al.filter((x) => !x.alindi).length}</small>` : ''}</button></div>
  ${liste ? `
  <div class="liste">${al.length ? al.map((x) => `<div class="al-satir ${x.alindi ? 'alindi' : ''}"><button class="al-tik" data-al="${x.id}"><span>${x.alindi ? '✓' : ''}</span>${esc(x.ad)}</button><button class="al-sil" data-alsil="${x.id}" aria-label="Sil">✕</button></div>`).join('') : '<div class="bos">Liste boş. Eklediğin her şey ikinizde de görünür.</div>'}</div>
  ${al.some((x) => x.alindi) ? '<button class="btn tam" id="al-temizle" style="margin-top:12px">Alınanları Temizle</button>' : ''}
  <div class="yazar" id="yazar">
    <div class="yazar-kutu">
      <label class="yazar-mik yazar-foto" aria-label="Fotoğraftan ekle">${IKON.kamera}<input type="file" id="al-foto" accept="image/*" hidden></label>
      <input id="al-yeni" placeholder="Ne alınacak? Örn: Süt" autocomplete="off" enterkeyhint="send">
      <button class="yazar-gonder" id="al-ekle" aria-label="Ekle">${IKON.gonder}</button>
    </div>
  </div>`
  : `
  ${notlar.length ? notlar.map((n) => `<button class="kart not-kart" data-not="${n.id}"><span class="not-kim" title="${esc(kisiAdi(n.ekleyen))}">${/^gül/i.test(S.hane.names?.[n.ekleyen] || '') ? '👩' : '👨'}</span><p>${esc(n.metin)}</p><small class="not-tarih">${n.zaman ? new Date(n.zaman).toLocaleDateString('tr-TR', { day: 'numeric', month: 'long' }) : ''}</small></button>`).join('') : '<div class="liste"><div class="bos">Henüz not yok. Alttan yaz, ikinizde de görünür.</div></div>'}
  <div class="yazar" id="yazar">
    <div class="yazar-kutu not-kutu">
      <textarea id="not-yeni" rows="1" placeholder="Not yaz… ikinizde de görünür"></textarea>
      <button class="yazar-gonder" id="not-ekle" aria-label="Kaydet">${IKON.gonder}</button>
    </div>
  </div>`}`;
}
function baglaNotlar() {
  app.querySelectorAll('[data-nsekme]').forEach((b) => (b.onclick = () => { S.notSekme = b.dataset.nsekme; ciz(); window.scrollTo(0, 0); }));
  const kaydet = (alan, dizi) => { S.hane[alan] = dizi; ciz(true); yaz(updateDoc(hRef(), { [alan]: dizi })); };
  const yeniId = () => rastgeleKod(10);
  if (S.notSekme === 'liste') {
    const inp = $('#al-yeni');
    const ekle = () => {
      const v0 = inp.value.trim(); if (!v0) return;
      const ad = v0.charAt(0).toLocaleUpperCase('tr-TR') + v0.slice(1);
      inp.value = '';
      const k = urunAnahtar(ad);
      if ((S.hane.alisveris || []).some((x) => !x.alindi && urunAnahtar(x.ad) === k)) { toast(`${ad} zaten listede`); setTimeout(() => $('#al-yeni')?.focus(), 30); return; }
      kaydet('alisveris', [...(S.hane.alisveris || []), { id: yeniId(), ad, alindi: false, zaman: Date.now(), ekleyen: S.user.uid }]);
      setTimeout(() => $('#al-yeni')?.focus(), 30);
    };
    $('#al-ekle').onclick = ekle;
    const dolu = () => $('#al-ekle')?.classList.toggle('dolu', !!inp.value.trim());
    inp.addEventListener('input', dolu); dolu();
    inp.onkeydown = (e) => { if (e.key === 'Enter') { e.preventDefault(); ekle(); } };
    app.querySelectorAll('[data-al]').forEach((b) => (b.onclick = () => kaydet('alisveris', (S.hane.alisveris || []).map((x) => (x.id === b.dataset.al ? { ...x, alindi: !x.alindi } : x)))));
    app.querySelectorAll('[data-alsil]').forEach((b) => (b.onclick = () => kaydet('alisveris', (S.hane.alisveris || []).filter((x) => x.id !== b.dataset.alsil))));
    $('#al-temizle')?.addEventListener('click', () => kaydet('alisveris', (S.hane.alisveris || []).filter((x) => !x.alindi)));
    $('#al-foto').onchange = async (e) => {
      const dosya = e.target.files?.[0]; e.target.value = '';
      if (!dosya) return;
      if (!S.hane.geminiAnahtar) { toast('Bunun için Ayarlar → Sesli Giriş anahtarı gerekli', 'Ayarlar', () => { S.sekme = 'ayar'; ciz(); }, 5000); return; }
      sesYukle();
      dinleGoster('Fotoğraf okunuyor', 'anla');
      try {
        const gorsel = await gorselKucult(dosya);
        for (let i = 0; !SES && i < 30; i++) await new Promise((r2) => setTimeout(r2, 200));
        if (!SES) throw new Error('modül yüklenemedi');
        const ham = await SES.gorseldenListe({ anahtar: S.hane.geminiAnahtar, gorsel });
        dinleGoster('');
        if (!ham.length) { toast('Fotoğrafta ürün bulamadım, daha net çekip tekrar dene', null, null, 4000); return; }
        const acik = (S.hane.alisveris || []).filter((x) => !x.alindi).map((x) => x.ad);
        const urunler = urunTekille(ham, acik);
        if (!urunler.length) { toast('Fotoğraftaki ürünlerin hepsi zaten listede', null, null, 4000); return; }
        listeOnay(urunler, (secilen) => {
          const yeni = urunTekille(secilen, (S.hane.alisveris || []).filter((x) => !x.alindi).map((x) => x.ad)).map((ad, i) => ({ id: yeniId(), ad, alindi: false, zaman: Date.now() + i, ekleyen: S.user.uid }));
          kaydet('alisveris', [...(S.hane.alisveris || []), ...yeni]);
          toast(`${yeni.length} ürün listeye eklendi${secilen.length > yeni.length ? ` (${secilen.length - yeni.length} tanesi zaten vardı)` : ''}`);
        });
      } catch (er) {
        dinleGoster(''); console.error(er);
        toast(er.code === 429 ? 'Günlük ücretsiz hak doldu, yarın tekrar dene' : er.code >= 400 && er.code < 404 ? 'Anahtar geçersiz. Ayarlar → Sesli Giriş' : 'Fotoğraf okunamadı: ' + (er.message || 'bağlantı hatası'), null, null, 5000);
      }
    };
    return;
  }
  const nt = $('#not-yeni');
  const boyla = () => { nt.style.height = 'auto'; nt.style.height = Math.min(140, nt.scrollHeight) + 'px'; $('#not-ekle')?.classList.toggle('dolu', !!nt.value.trim()); };
  nt.addEventListener('input', boyla); boyla();
  $('#not-ekle').onclick = () => {
    const metin = nt.value.trim(); if (!metin) { nt.focus(); return; }
    nt.value = ''; boyla(); nt.blur(); window.scrollTo(0, 0);
    kaydet('notlar', [...(S.hane.notlar || []), { id: yeniId(), metin, zaman: Date.now(), ekleyen: S.user.uid }]);
    toast('Not kaydedildi');
  };
  app.querySelectorAll('[data-not]').forEach((b) => (b.onclick = () => {
    const n = (S.hane.notlar || []).find((x) => x.id === b.dataset.not); if (!n) return;
    sheetAc(`<h3>Notu Düzenle</h3><textarea id="not-duz" rows="6" class="not-alan">${esc(n.metin)}</textarea>
      <button class="btn ana tam" id="nd-kaydet" style="margin-top:12px">Kaydet</button><button class="btn tehlike tam" id="sil" style="margin-top:8px">Notu Sil</button>`, (sh) => {
      $('#nd-kaydet', sh).onclick = () => {
        const metin = $('#not-duz', sh).value.trim(); if (!metin) return;
        kaydet('notlar', (S.hane.notlar || []).map((x) => (x.id === n.id ? { ...x, metin, duzenleyen: S.user.uid } : x))); sheetKapat();
      };
      $('#sil', sh).onclick = () => { if (confirmSil(sh)) { kaydet('notlar', (S.hane.notlar || []).filter((x) => x.id !== n.id)); sheetKapat(); toast('Not silindi'); } };
    });
  }));
}

// ----- Ay Sonu Kontrol: seçilmemiş ödemeler, ödenmemiş üyelikler, bakiyeleri bankayla eşitle -----
function kapanisSayfa() {
  const k = S.kapAy || 0;
  const a = aralik('ay', k);
  const liste = S.tx.filter((t) => aralikta(t, a));
  const T = topla(liste);
  const secilmemis = liste.filter((t) => t.tur === 'gider' && t.kategori !== 'borc' && !t.odeme);
  const ak = a.bas.slice(0, 7);
  const odenmedi = k === 0 ? S.subs.filter((x) => x.aktif !== false && !(x.odenenAylar || []).includes(ak) && (!ilkAy(x) || ilkAy(x) <= ak)) : [];
  const borclu = S.debts.filter(borcluKart);
  return `<div class="ust"><button class="geri-btn" data-sekme="kartlar" aria-label="Geri">${IKON.geri}</button><h1 style="flex:1">Ay Sonu Kontrol</h1></div>
  <div class="donem"><button id="kp-geri">‹</button><div class="ad">${esc(a.ad)}</div><button id="kp-ileri" ${k >= 0 ? 'disabled style="opacity:.35"' : ''}>›</button></div>
  <div class="ozet">
    <div class="kutu"><div class="etiket">Gider</div><div class="deger gider-y">${para(T.gider)}</div><div class="not">Kart ödemeleri: ${para(T.borcOdeme)}</div></div>
    <div class="kutu"><div class="etiket">Gelir</div><div class="deger gelir-y">${para(T.gelir)}</div><div class="not">Net: ${para(T.gelir - T.gider)}</div></div>
  </div>
  <h2>1 · Ödeme yöntemi seçilmemiş <small>${secilmemis.length} kayıt</small></h2>
  ${secilmemis.length ? `<p class="ipucu" style="margin:-4px 4px 8px">Kayda dokun, hangi kartla ödediğini seç.</p><div class="liste">${secilmemis.map((t) => `<details class="kp-kayit" name="kp" data-kp="${t.id}"><summary class="kp-ust">${katIkon(t.kategori)}<span class="kp-ad">${esc(kalemAdi(t) === 'Belirtilmemiş' ? kategori(t.kategori).ad : kalemAdi(t))} <small>${gunAdi(t.tarih)}</small></span><b>${para(t.tutar)}</b><i class="kp-ok">›</i></summary>${odemeSecim(null)}</details>`).join('')}</div>`
    : '<div class="kart"><div class="bos">Hepsi tamam ✓</div></div>'}
  ${k === 0 ? `<h2>2 · Bu ay ödenmemiş üyelikler <small>${odenmedi.length}</small></h2>
  ${odenmedi.length ? `<div class="liste">${odenmedi.map((x) => `<div class="satir sub-satir"><span class="sub-ac">${subLogo(x)}<span class="orta"><span class="baslik">${esc(x.ad)}</span><span class="detay">${odemeDurum(x)}</span></span><span class="tutar">${para(x.tutar)}</span></span><button class="sub-ode" data-sub-ode="${x.id}">Ödedim ✓</button></div>`).join('')}</div>` : '<div class="kart"><div class="bos">Hepsi ödendi ✓</div></div>'}` : ''}
  <h2>3 · Bankayla eşitle</h2>
  <p class="ipucu" style="margin-top:-4px">Ekstrendeki / bankadaki güncel borcu yaz. Fazlası faiz, ücret ya da vergidir; "Faiz & Ücret" gideri olarak eklenir.</p>
  <div class="kart">${borclu.map((d) => `<div class="esitle"><span>${kartMini(d, 'kucuk')} ${esc(kartKisa(d))}<small>uygulamada ${para(d.kalan || 0)}</small></span>
    <input data-es="${d.id}" inputmode="decimal" placeholder="Bankadaki"><button class="btn kucuk ana" data-es-k="${d.id}">Eşitle</button></div>`).join('') || '<div class="bos">Kart yok</div>'}</div>
  ${k === 0 && borclu.some((d) => (d.kalan || 0) > 0) ? `<h2>4 · Neye ne kadar ödesem?</h2>
  <p class="ipucu" style="margin-top:-4px">Maaşın hepsini kartlara verme: önce ay sonuna kadar yaşayacağın para ayrılır, kalanı en akıllı şekilde dağıtılır.</p>
  <div class="kart oneri-kart">
    <label class="alan"><span>Elimdeki / gelen para (₺)</span><input id="on-para" inputmode="decimal" placeholder="Örn: maaş" value="${oneriAyar().para ? esc(sayiAlan(oneriAyar().para)) : ''}"></label>
    <label class="alan"><span>Ay sonuna kadar elimde kalsın (₺)</span><input id="on-kalsin" inputmode="decimal" value="${esc(sayiAlan(oneriAyar().kalsin))}"></label>
    <div id="on-sonuc"></div>
  </div>` : ''}`;
}
// ---------- Maaş Planı: maaş − sabit giderler → kartlara en az faizle dağıt ----------
const maasAyar = () => ({ maas: 33000, sabit: 15000, gun: 5, ...(S.hane.maasPlan || {}) });
function maasplanSayfa() {
  const m = maasAyar();
  const b = new Date();
  let sonraki = new Date(b.getFullYear(), b.getMonth(), sonGun(b.getFullYear(), b.getMonth(), m.gun));
  if (sonraki < new Date(b.getFullYear(), b.getMonth(), b.getDate())) sonraki = new Date(b.getFullYear(), b.getMonth() + 1, sonGun(b.getFullYear(), b.getMonth() + 1, m.gun));
  return `<div class="ust"><button class="geri-btn" data-sekme="kartlar" aria-label="Geri">${IKON.geri}</button><div style="flex:1"><h1>💰 Maaş Planı</h1><div class="alt">Sıradaki maaş: ${sonraki.getDate()} ${AYLAR[sonraki.getMonth()]}</div></div></div>
  <div class="kart oneri-kart">
    <label class="alan"><span>Aylık maaş (₺)</span><input id="on-para" inputmode="decimal" value="${esc(sayiAlan(m.maas))}"></label>
    <div class="yan-yana">
      <label class="alan"><span>Sabit giderler (₺)</span><input id="on-kalsin" inputmode="decimal" value="${esc(sayiAlan(m.sabit))}"></label>
      <label class="alan"><span>Maaş günü</span><input id="mp-gun" type="number" min="1" max="31" inputmode="numeric" value="${esc(m.gun)}"></label>
    </div>
    <p class="ipucu" style="margin:0">Sabit giderler (kira, faturalar, mutfak…) ayrılır; kalan para kartlara <b>en az faiz ödeyeceğin</b> şekilde dağıtılır.</p>
    <div id="on-sonuc"></div>
  </div>`;
}
function baglaMaasplan() {
  let zm;
  const sakla = () => { clearTimeout(zm); zm = setTimeout(() => { const v = { maas: sayi($('#on-para')?.value), sabit: sayi($('#on-kalsin')?.value), gun: Math.min(31, Math.max(1, parseInt($('#mp-gun')?.value, 10) || 5)) }; S.hane.maasPlan = v; yaz(updateDoc(hRef(), { maasPlan: v })); }, 1200); };
  ['#on-para', '#on-kalsin', '#mp-gun'].forEach((id) => $(id).addEventListener('input', () => { oneriCiz(true); sakla(); }));
  oneriCiz(true);
}
// ---------- Ödeme önerisi: maaş gelince neye ne kadar? ----------
function oneriAyar() {
  const o = S.hane.odemeOneri || {};
  const bankalar = S.debts.filter((d) => d.tur === 'banka');
  const param = (S.hane.nakit || 0) + bankalar.reduce((a, d) => a + (d.bakiye || 0), 0) + S.debts.filter((d) => d.tur === 'kmh' && (d.kalan || 0) < 0).reduce((a, d) => a - d.kalan, 0);
  return { para: o.para ?? (param > 0 ? param : 0), kalsin: o.kalsin ?? 12500 };
}
// Öncelik sırası (para yetmezse zarar en az olsun diye):
//  1) Kredi kartı asgarileri — ödenmezse gecikme faizi + sicil; tarihi geçmiş / en yakın önce
//  2) Ek hesap en azı (aylık faiz) — tarihi yakın önce
//  3) Fazladan ödemeler — faizi en yüksek önce (eşitse küçük borç kapanır)
function oneriHesapla(paraTop, kalsin) {
  const l = S.debts.filter(borcluKart).filter((d) => (d.kalan || 0) > 0).map((d) => {
    const v = d.gun ? vade(d) : { tarih: null, fark: 99 };
    const [faiz, tahmin] = kartFaizi(d, d.kalan);
    return { d, kalan: d.kalan, enAz: Math.min(d.kalan, aylikOdeme(d)), faiz, tahmin, v, oneri: 0 };
  });
  const enAzTop = l.reduce((a, x) => a + x.enAz, 0);
  const butce = Math.max(0, paraTop - kalsin);
  let artan = butce;
  const adimlar = [];
  const ekle = (x, istenen, seviye) => {
    const o = Math.round(Math.min(artan, istenen));
    adimlar.push({ x, istenen: Math.round(istenen), tutar: o, seviye });
    x.oneri += o; artan -= o;
  };
  const tarihSira = (a, b) => a.v.fark - b.v.fark;
  l.filter((x) => x.d.tur === 'kart' && x.enAz > 0).sort(tarihSira).forEach((x) => ekle(x, x.enAz, 1));
  l.filter((x) => x.d.tur === 'kmh' && x.enAz > 0).sort(tarihSira).forEach((x) => ekle(x, x.enAz, 2));
  for (const x of [...l].sort((a, b) => b.faiz - a.faiz || a.kalan - b.kalan)) {
    if (artan < 1) break;
    const kalanB = x.kalan - x.oneri;
    if (kalanB >= 1) ekle(x, Math.min(artan, kalanB), 3);
  }
  return { l, adimlar, enAzTop, butce, odenen: adimlar.reduce((a, s) => a + s.tutar, 0) };
}
function oneriCiz(maasModu = false) {
  const kut = $('#on-sonuc'); if (!kut) return;
  const paraTop = sayi($('#on-para').value), kalsin = sayi($('#on-kalsin').value);
  if (!paraTop) { kut.innerHTML = '<p class="ipucu" style="margin:4px 0 0">Gelen maaşı ya da elindeki toplam parayı yaz.</p>'; return; }
  const r = oneriHesapla(paraTop, kalsin);
  const tarihY = (t) => (t ? `${t.getDate()} ${AYLAR[t.getMonth()]}` : '');
  const gunY = (f) => (f < 0 ? `${-f} gün gecikti` : f === 0 ? 'bugün son gün' : f === 99 ? '' : `${f} gün kaldı`);
  const SEV = {
    1: { ok: '⇈', ad: 'Çok önemli', cls: 'on-s1', neden: 'Kredi kartı asgarisi: ödenmezse gecikme faizi işler ve sicile yansır.' },
    2: { ok: '↑', ad: 'Önemli', cls: 'on-s2', neden: 'Ek hesabın bu ayki faizi: ödenmezse borç büyür.' },
    3: { ok: '↓', ad: 'Fazladan', cls: 'on-s3', neden: 'Zorunlu değil; faiz yükünü azaltır, para yetmezse ertelenebilir.' },
  };
  let no = 0, onceki = 0;
  const satir = (s) => {
    no++;
    const x = s.x, sv = SEV[s.seviye], eksik = s.tutar < s.istenen - 0.5;
    const ayrac = s.seviye === 3 && onceki !== 3 ? '<div class="on-ayrac">Buraya kadarı zorunlu · aşağısı fazladan ödeme</div>' : '';
    onceki = s.seviye;
    return `${ayrac}<button class="oneri-satir ${sv.cls} ${s.tutar < 1 ? 'on-yok' : ''}" data-kart="${x.d.id}">
      <span class="on-no">${no}</span>
      ${kartMini(x.d, 'kucuk')}
      <span class="os-orta"><b>${esc(kartKisa(x.d))}</b>
        <small>${s.seviye === 3 ? `aylık faiz %${paraF.format(x.faiz)}${x.tahmin ? '*' : ''} · borç ${para(x.kalan)}${x.oneri >= x.kalan - 0.5 ? ' · tamamı kapanır' : ''}` : `${s.seviye === 1 ? 'Asgari' : 'Faiz (en az)'}${x.v.tarih ? ` · son ${tarihY(x.v.tarih)}, ${gunY(x.v.fark)}` : ''}`}</small>
        ${eksik ? `<small class="gider-y">${s.tutar < 1 ? 'Para yetmiyor' : `${para(s.istenen - s.tutar)} eksik`}</small>` : ''}</span>
      <span class="on-sag"><em>${para(s.tutar)}</em><i class="on-ok" title="${sv.ad}">${sv.ok}</i></span></button>`;
  };
  kut.innerHTML = `
    ${r.butce < r.enAzTop - 0.5 ? `<p class="hata" style="margin:8px 0">Kalan ${para(r.butce)} zorunlu ödemelere (${para(r.enAzTop)}) yetmiyor, ${para(r.enAzTop - r.butce)} eksik. Liste önem sırasında: önce üsttekileri öde. Mümkünse yukarıdaki sabit gideri biraz düşür.</p>` : ''}
    <div class="oneri-ozet"><div><span>Kartlara</span><b class="gider-y">${para(r.odenen)}</b></div><div><span>${maasModu ? 'Sabit giderlere + kalan' : 'Elinde kalır'}</span><b class="gelir-y">${para(paraTop - r.odenen)}</b></div></div>
    ${(() => { // En az zarar: sadece asgari ödersen işleyecek faiz ile bu planla işleyecek faiz
      const f = (x, odenen) => Math.max(0, x.kalan - odenen) * x.faiz / 100;
      const asg = r.l.reduce((a, x) => a + f(x, x.enAz), 0), plan = r.l.reduce((a, x) => a + f(x, x.oneri), 0);
      return asg > 0 ? `<div class="faiz-kiyas"><div><span>Bu planla gelecek ay faiz</span><b>~${para(plan)}</b></div><div><span>Sadece asgari ödersen</span><b class="gider-y">~${para(asg)}</b></div>${asg - plan > 1 ? `<p>Bu planla ayda <b class="gelir-y">~${para(asg - plan)}</b> daha az faiz ödersin.</p>` : ''}</div>` : '';
    })()}
    ${maasModu ? (() => { // maaştan önce son günü gelen kartlar
      const g = maasAyar().gun;
      const once = r.l.filter((x) => x.d.gun && x.d.gun < g && x.enAz > 0);
      return once.length ? `<p class="ipucu uyari-not">⚠️ ${once.map((x) => `<b>${esc(kartKisa(x.d))}</b> (ayın ${ekli(x.d.gun)})`).join(', ')} son ödeme günü maaştan (ayın ${ekli(g)}) önce: bu asgarileri bir önceki maaştan kenara ayır.</p>` : '';
    })() : ''}
    <div class="on-lejant"><span class="on-s1"><i class="on-ok">⇈</i> Çok önemli</span><span class="on-s2"><i class="on-ok">↑</i> Önemli</span><span class="on-s3"><i class="on-ok">↓</i> Fazladan</span></div>
    <div class="oneri-liste">${r.adimlar.map(satir).join('')}</div>
    <p class="ipucu" style="margin:8px 0 0">Sıra önem sırasıdır: yukarıdan aşağı öde. Para biterse en alttakiler ertelenir, zarar en az olur.<br>⇈ ${SEV[1].neden}<br>↑ ${SEV[2].neden}<br>↓ ${SEV[3].neden}</p>
    <p class="ipucu" style="margin:6px 0 0">En az tutarlar yaklaşık; ekstrede yazan esastır. Bir satıra dokununca o kartın ödemesini girebilirsin.${r.l.some((x) => x.tahmin) ? ' * Oran girilmemiş, TCMB azami oranı kullanıldı.' : ''}</p>`;
  kut.querySelectorAll('[data-kart]').forEach((b) => (b.onclick = () => kartDetay(S.debts.find((d) => d.id === b.dataset.kart))));
}
function baglaKapanis() {
  if ($('#on-para')) {
    let zm;
    const sakla = () => { clearTimeout(zm); zm = setTimeout(() => { const v = { para: sayi($('#on-para')?.value), kalsin: sayi($('#on-kalsin')?.value) }; S.hane.odemeOneri = v; yaz(updateDoc(hRef(), { odemeOneri: v })); }, 1500); };
    ['#on-para', '#on-kalsin'].forEach((id) => $(id).addEventListener('input', () => { oneriCiz(); sakla(); }));
    oneriCiz();
  }
  $('#kp-geri').onclick = () => { S.kapAy = (S.kapAy || 0) - 1; ciz(true); };
  $('#kp-ileri').onclick = () => { if ((S.kapAy || 0) < 0) { S.kapAy++; ciz(true); } };
  app.querySelectorAll('[data-kp]').forEach((kut) => {
    let onceki = null; // bu satırda önce seçilen (fikir değişirse etkisi geri alınır, iki kez düşmez)
    odemeBagla(kut, (o) => {
      if (!o && !onceki) return; // açılışta boş
      const t = S.tx.find((x) => x.id === kut.dataset.kp); if (!t) return;
      if (onceki) odemeEtki({ ...t, odeme: onceki }, -1);
      onceki = o;
      yaz(updateDoc(doc(kol('tx'), t.id), { odeme: o || deleteField() }));
      if (o) { odemeEtki({ ...t, odeme: o }, 1); toast('Kaydedildi'); }
      kut.classList.toggle('kp-tamam', !!o);
    });
  });
  app.querySelectorAll('[data-sub-ode]').forEach((b) => (b.onclick = () => subOde(S.subs.find((x) => x.id === b.dataset.subOde))));
  app.querySelectorAll('[data-es-k]').forEach((b) => (b.onclick = () => {
    const d = S.debts.find((x) => x.id === b.dataset.esK); const v = app.querySelector(`[data-es="${d.id}"]`).value;
    if (!String(v).trim()) return toast('Bankadaki borcu yaz');
    const yeni = Math.round(sayi(v) * 100) / 100, fark = Math.round((yeni - (d.kalan || 0)) * 100) / 100;
    if (Math.abs(fark) < 0.01) return toast('Zaten eşit ✓');
    if (fark > 0) {
      const veri = { tutar: fark, tur: 'gider', kategori: 'faiz', tarih: bugunS(), urun: 'Ekstre farkı', icerik: ['Ekstre farkı'], not: `Ekstre farkı (faiz/ücret/vergi) · ${kartKisa(d)}`, kim: S.user.uid, ekleyen: S.user.uid, odeme: { tip: 'kart', kartId: d.id }, zaman: serverTimestamp() };
      yaz(addDoc(kol('tx'), veri)); odemeEtki(veri, 1);
      toast(`${kartKisa(d)}: +${para(fark)} faiz/ücret eklendi`, null, null, 3500);
    } else {
      yaz(updateDoc(doc(kol('debts'), d.id), { kalan: yeni }));
      toast(`${kartKisa(d)}: borç ${para(-fark)} azaltıldı (kaydedilmemiş bir ödeme olabilir)`, null, null, 4500);
    }
  }));
}

// Fotoğrafı küçült (en uzun kenar 1600 px, JPEG) → base64
function gorselKucult(dosya) {
  return new Promise((coz, red) => {
    const url = URL.createObjectURL(dosya), img = new Image();
    img.onload = () => {
      const o = Math.min(1, 1600 / Math.max(img.width, img.height));
      const c = document.createElement('canvas'); c.width = Math.round(img.width * o); c.height = Math.round(img.height * o);
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(url);
      coz(c.toDataURL('image/jpeg', 0.85).split(',')[1]);
    };
    img.onerror = () => { URL.revokeObjectURL(url); red(new Error('Görsel açılamadı')); };
    img.src = url;
  });
}
// Fotoğraftan okunan ürünleri eklemeden önce göster: istemediğinin işaretini kaldır
function listeOnay(urunler, ekle) {
  sheetAc(`<h3>📷 Fotoğrafta bulduklarım</h3><p class="ipucu" style="margin:-6px 0 10px">İstemediğine dokunup işaretini kaldır.</p>
    <div class="liste">${urunler.map((u, i) => `<div class="al-satir"><button class="al-tik" data-lo="${i}"><span class="lo-tik">✓</span>${esc(u)}</button></div>`).join('')}</div>
    <button class="btn ana tam" id="lo-ekle" style="margin-top:12px">Listeye Ekle (${urunler.length})</button>`, (sh) => {
    const sec = new Set(urunler.map((_, i) => i));
    sh.querySelectorAll('[data-lo]').forEach((b) => (b.onclick = () => {
      const i = +b.dataset.lo; sec.has(i) ? sec.delete(i) : sec.add(i);
      b.querySelector('span').textContent = sec.has(i) ? '✓' : ''; b.querySelector('span').classList.toggle('lo-tik', sec.has(i));
      $('#lo-ekle', sh).textContent = `Listeye Ekle (${sec.size})`;
    }));
    $('#lo-ekle', sh).onclick = () => { const l = urunler.filter((_, i) => sec.has(i)); sheetKapat(); if (l.length) ekle(l); };
  });
}

// ----- Kayıt ekle/düzenle -----
function kayitSheet(t, taslak, tekParca = false) {
  if (t?.tur === 'transfer') return aktarSheet(t);
  if (t?.fisId && !tekParca) return fisSheet(t.fisId);
  const yeni = !t;
  const v = t || { tutar: taslak?.tutar ?? '', tur: taslak?.tur || 'gider', kategori: taslak?.kategori || 'diger', tarih: taslak?.tarih || bugunS(), not: taslak?.not || '', kim: S.user.uid, ham: taslak?.ham };
  const uyeler = S.hane.members || [S.user.uid];
  const gorunur = new Set(GRUPLAR.flatMap((g) => g.alt));
  const katHTML = (tur, sec) => (tur === 'gelir' ? GELIR_KATEGORI : GIDER_KATEGORI).filter((c) => gorunur.has(c.id) || c.id === sec).map((c) => `<button type="button" data-kat="${c.id}" class="${c.id === sec ? 'aktif' : ''}"><b style="background:${katRenk(c.id)}26">${c.ikon}</b>${esc(c.ad)}</button>`).join('');
  sheetAc(`
    <h3>${yeni ? 'Yeni Kayıt' : 'Kaydı Düzenle'}</h3>
    <form id="kf">
      <div class="tur-sec"><button type="button" data-tur="gider" class="gider ${v.tur === 'gider' ? 'aktif' : ''}">Gider</button><button type="button" data-tur="gelir" class="gelir ${v.tur === 'gelir' ? 'aktif' : ''}">Gelir</button></div>
      <label class="alan"><span>Tutar (₺)</span><input name="tutar" inputmode="decimal" required value="${esc(sayiAlan(v.tutar))}" placeholder="0"></label>
      <div class="kat-izgara" id="katlar">${katHTML(v.tur, v.kategori)}</div>
      <div id="d-kimle" style="margin-bottom:12px"></div>
      <label class="alan"><span><span id="d-neler">${v.tur === 'gelir' ? 'Ne İçin?' : 'Neler Aldın?'}</span> <small style="font-weight:500">(İsteğe Bağlı, Birden Fazla Seçilebilir)</small></span></label>
      <div class="icerik-cipler" id="d-icerik"></div>
      <div class="giris" style="margin:10px 0 12px"><input id="d-ozel" placeholder="Listede yoksa yaz, örn: Ekmek" autocomplete="off" enterkeyhint="done"><button type="button" class="ekle" id="d-ozel-ekle">Ekle</button></div>
      <label class="alan"><span>Not</span><input name="not" value="${esc(notAyir(v))}" placeholder="İsteğe bağlı"></label>
      <div id="d-odeme"></div>
      <label class="alan"><span>Tarih</span><input name="tarih" type="date" required value="${esc(v.tarih)}"></label>
      ${v.ham ? `<p class="ipucu">Söylenen: “${esc(v.ham)}”</p>` : ''}
      <button class="btn ana tam" type="submit">${yeni ? 'Kaydet' : 'Güncelle'}</button>
      ${yeni ? '' : '<button class="btn tehlike tam" type="button" id="sil" style="margin-top:8px">Sil</button>'}
    </form>`, (sh) => {
    let tur = v.tur, kat = v.kategori;
    let secili = icerikAyir(v);
    const cipleriCiz = () => {
      const liste = [...new Set([...(URUNLER[kat] || []), ...secili])];
      $('#d-icerik', sh).innerHTML = liste.map((u) => `<button type="button" data-dicerik="${esc(u)}" class="${secili.includes(u) ? 'secili' : ''}" style="--r:${katRenk(kat)}">${esc(u)}</button>`).join('') || '<span class="ipucu" style="margin:0">Bu kategoride hazır ürün yok, aşağıdan yazabilirsin</span>';
      sh.querySelectorAll('[data-dicerik]').forEach((b) => (b.onclick = () => {
        const u = b.dataset.dicerik;
        secili = secili.includes(u) ? secili.filter((x) => x !== u) : [...secili, u];
        b.classList.toggle('secili', secili.includes(u));
      }));
    };
    cipleriCiz();
    let kimle = v.kimle || null;
    const kimleCiz = () => {
      const kut = $('#d-kimle', sh);
      if (kat !== 'eglence') { kut.innerHTML = ''; return; }
      kut.innerHTML = `<label class="alan" style="margin-bottom:6px"><span>Kimle? <small style="font-weight:500">(İsteğe Bağlı)</small></span></label>${kimleSecim(kimle)}`;
      kimleBagla(kut, (k) => (kimle = k));
    };
    kimleCiz();
    let odeme = v.odeme || null;
    const odemeCiz = () => {
      const kut = $('#d-odeme', sh);
      if (kat === 'borc') { kut.innerHTML = ''; return; }
      kut.innerHTML = `<label class="alan" style="margin-bottom:6px"><span>${tur === 'gelir' ? 'Nereye Yattı?' : 'Nasıl Ödendi?'}</span></label>${odemeSecim(odeme, { gelir: tur === 'gelir' })}`;
      odemeBagla(kut, (o) => (odeme = o));
    };
    odemeCiz();
    const ozelEkle = () => {
      const v0 = $('#d-ozel', sh).value.trim(); if (!v0) return;
      const u = v0.charAt(0).toLocaleUpperCase('tr-TR') + v0.slice(1);
      if (!secili.includes(u)) secili.push(u);
      $('#d-ozel', sh).value = ''; cipleriCiz();
    };
    $('#d-ozel-ekle', sh).onclick = ozelEkle;
    $('#d-ozel', sh).onkeydown = (e) => { if (e.key === 'Enter') { e.preventDefault(); ozelEkle(); } };
    const katBagla = () => sh.querySelectorAll('[data-kat]').forEach((b) => (b.onclick = () => { kat = b.dataset.kat; sh.querySelectorAll('[data-kat]').forEach((x) => x.classList.toggle('aktif', x === b)); secili = secili.filter((u) => !(URUNLER[v.kategori] || []).includes(u) || (URUNLER[kat] || []).includes(u)); cipleriCiz(); kimleCiz(); odemeCiz(); }));
    katBagla();
    sh.querySelectorAll('[data-tur]').forEach((b) => (b.onclick = () => {
      tur = b.dataset.tur;
      sh.querySelectorAll('[data-tur]').forEach((x) => x.classList.toggle('aktif', x === b));
      kat = tur === 'gelir' ? 'diger_g' : 'diger';
      $('#d-neler', sh).textContent = tur === 'gelir' ? 'Ne İçin?' : 'Neler Aldın?';
      $('#katlar', sh).innerHTML = katHTML(tur, kat); katBagla(); secili = []; cipleriCiz(); kimleCiz(); odemeCiz();
    }));
    if (yeni && !v.tutar) setTimeout(() => sh.querySelector('[name=tutar]').focus(), 250);
    $('#kf', sh).onsubmit = (e) => {
      e.preventDefault();
      const f = new FormData(e.target);
      const tutar = sayi(f.get('tutar'));
      if (!(tutar > 0)) { toast('Tutar gir'); return; }
      const notu = f.get('not').trim();
      const urun = secili.length ? secili.join(', ') : '';
      const veri = { tutar, tur, kategori: kat, tarih: f.get('tarih'), urun: urun || kategori(kat).ad, icerik: secili,
        not: urun && notu ? `${urun} · ${notu}` : (urun || notu || kategori(kat).ad), kim: v.kim || S.user.uid };
      const k2 = kat === 'eglence' ? kimle : null;
      const o2 = kat !== 'borc' ? odeme : (v.odeme || null);
      if (yeni) {
        yaz(addDoc(kol('tx'), { ...veri, ...(k2 ? { kimle: k2 } : {}), ...(o2 ? { odeme: o2 } : {}), ham: v.ham || '', ekleyen: S.user.uid, zaman: serverTimestamp() }));
        odemeEtki({ ...veri, odeme: o2 }, 1);
      } else {
        yaz(setDoc(doc(kol('tx'), t.id), { ...veri, kimle: k2 || deleteField(), odeme: o2 || deleteField(), duzenleyen: S.user.uid, duzenleme: serverTimestamp() }, { merge: true }));
        odemeEtki(t, -1); odemeEtki({ ...t, ...veri, odeme: o2 }, 1); // eski etkisini geri al, yenisini uygula
        // Kart ödemesinin ayı ya da kategorisi değiştiyse "Ödendi" işareti de yeni aya taşınır
        if (t.kategori === 'borc' && (veri.kategori !== 'borc' || (veri.tarih || '').slice(0, 7) !== (t.tarih || '').slice(0, 7))) { borcIsaret(t, -1); borcIsaret({ ...t, ...veri }, 1); }
      }
      sheetKapat(); toast(yeni ? 'Kaydedildi' : 'Güncellendi');
    };
    $('#sil', sh)?.addEventListener('click', () => { sheetKapat(); kayitSil(t.id); });
  });
}

// Kayıttaki ürünleri (içerik) ve serbest notu ayırır (eski kayıtlarla uyumlu)
function icerikAyir(t) {
  if (Array.isArray(t.icerik)) return [...t.icerik];
  const kAd = kategori(t.kategori).ad;
  if (t.urun && t.urun !== kAd) return String(t.urun).split(', ').filter(Boolean);
  return [];
}
function notAyir(t) {
  const n = t.not || '', u = t.urun || '';
  if (u && n.startsWith(u + ' · ')) return n.slice(u.length + 3);
  if (!n || n === u || n === kategori(t.kategori).ad) return '';
  return icerikAyir(t).length ? '' : n;
}

// ----- Rapor -----
function raporSayfa() {
  const { tur, kaydir } = S.rapor;
  const a = aralik(tur, kaydir);
  const liste = S.tx.filter((t) => aralikta(t, a));
  const T = topla(liste);
  const onceki = topla(S.tx.filter((t) => aralikta(t, aralik(tur, kaydir - 1))));
  const fark = onceki.gider ? ((T.gider - onceki.gider) / onceki.gider) * 100 : null;
  const uyeler = [...(S.hane.members || []), ...(T.kisi.ortak ? ['ortak'] : [])];
  const katlar = Object.entries(T.kat).sort((x, y) => y[1] - x[1]);
  const maks = katlar[0]?.[1] || 1;
  const yeni = anaTur() === 'yeni';
  // Yeni tasarım: içinde olduğumuz dönem, öncekinin aynı gününe kadar olan kısmıyla kıyaslanır (yarım ayı tam ayla kıyaslamamak için)
  let oncekiG = onceki.gider;
  if (yeni && kaydir === 0) {
    const o = aralik(tur, -1), son = new Date(o.basD), b = new Date(); b.setHours(0, 0, 0, 0);
    if (tur === 'yil') son.setMonth(b.getMonth(), Math.min(b.getDate(), new Date(son.getFullYear(), b.getMonth() + 1, 0).getDate()));
    else son.setDate(son.getDate() + Math.round((b - a.basD) / 864e5));
    const s = ymd(son) < o.son ? ymd(son) : o.son;
    oncekiG = topla(S.tx.filter((t) => t.tarih >= o.bas && t.tarih <= s)).gider;
  }

  // Günlük/aylık grafik
  let grafik = '';
  const kisiTop = (l) => { const x = topla(l); return { v: x.gider, k: x.kisi }; };
  if (tur !== 'gun') {
    const sutunlar = [];
    if (tur === 'yil') {
      for (let m = 0; m < 12; m++) {
        const ak = `${a.basD.getFullYear()}-${String(m + 1).padStart(2, '0')}`;
        sutunlar.push({ e: AYLAR[m].slice(0, 3), ...kisiTop(liste.filter((t) => t.tarih.startsWith(ak))), b: ak === ayAnahtar() });
      }
    } else {
      for (let d = new Date(a.basD); d <= a.sonD; d.setDate(d.getDate() + 1)) {
        const g = ymd(d);
        sutunlar.push({ e: tur === 'hafta' ? GUNLER[d.getDay()].slice(0, 3) : (d.getDate() % 5 === 1 ? d.getDate() : ''), ...kisiTop(liste.filter((t) => t.tarih === g)), b: g === bugunS() });
      }
    }
    const mx = Math.max(...sutunlar.map((s) => s.v), 1);
    grafik = yeni ? `<div class="yn-grafik">${sutunlar.map((s) => `<div class="${s.b ? 'bugun' : ''}"><u style="height:${(s.v / mx) * 100}%">${uyeler.filter((u) => s.k[u]).map((u) => `<s style="flex:${s.k[u]};background:${kisiRenk(u)}"></s>`).join('')}</u><span>${s.e}</span></div>`).join('')}</div>` : `<div class="kart"><div class="etiket" style="font-size:13px;font-weight:700;color:var(--soluk)">Harcama Dağılımı</div>
      <div class="grafik">${sutunlar.map((s) => `<div class="sutun ${s.b ? 'bugun' : ''}" title="${para(s.v)}"><i style="height:${(s.v / mx) * 100}%"></i><span>${s.e}</span></div>`).join('')}</div></div>`;
  }

  return `
  <div class="ust"><h1 style="flex:1">Rapor</h1><button class="btn kucuk" id="rapor-indir">${IKON.indir}Excel</button>${ayarBtn()}</div>
  <div class="sekmeler">${[['gun', 'Gün'], ['hafta', 'Hafta'], ['ay', 'Ay'], ['yil', 'Yıl']].map(([id, ad]) => `<button data-rtur="${id}" class="${tur === id ? 'aktif' : ''}">${ad}</button>`).join('')}</div>
  <div class="donem"><button id="geri">‹</button><div class="ad">${esc(a.ad)}<small>${esc(a.alt)}</small></div><button id="ileri" ${kaydir >= 0 ? 'disabled style="opacity:.35"' : ''}>›</button></div>

  ${yeni ? `<div class="yn-ust"><span class="ay-et">Harcanan</span><b class="ay-top">${tamPara(T.gider)}<small>₺</small></b>
    ${oncekiG ? `<span class="ay-fark">${kaydir === 0 ? 'Önceki dönem aynı güne kadar' : 'Önceki dönem'} ${tamPara(oncekiG)} ₺ · <em class="${T.gider > oncekiG ? 'cok' : 'az'}">${tamPara(Math.abs(T.gider - oncekiG))} ₺ ${T.gider > oncekiG ? 'fazla' : 'az'}</em></span>` : ''}
    ${grafik}
    <span class="ay-alt">${uyeler.filter((u) => T.kisi[u]).map((u) => `<span><i style="background:${kisiRenk(u)}"></i>${esc(u === 'ortak' ? 'Ortak' : kisiAdi(u))} ${tamPara(T.kisi[u])} ₺</span>`).join('')}</span>
    <div class="yn-alt"><span>Gelir <b class="gelir-y">${tamPara(T.gelir)} ₺</b></span><span>${T.gelir >= T.gider ? 'Artan' : 'Açık'} <b>${tamPara(Math.abs(T.gelir - T.gider))} ₺</b></span></div></div>` : `<div class="ozet">
    <div class="kutu"><div class="etiket">Gider</div><div class="deger gider-y">${para(T.gider)}</div>
      ${fark !== null ? `<div class="karsilastir ${fark > 0 ? 'gider-y' : 'gelir-y'}">${fark > 0 ? '▲' : '▼'} %${Math.abs(fark).toFixed(0)} ${fark > 0 ? 'arttı' : 'azaldı'}</div>` : '<div class="not">&nbsp;</div>'}</div>
    <div class="kutu"><div class="etiket">Gelir</div><div class="deger gelir-y">${para(T.gelir)}</div><div class="not">Net: ${para(T.gelir - T.gider)}</div></div>
  </div>`}

  ${grafik && !yeni ? `<h2>Günlere Göre</h2>${grafik}` : ''}

  <h2>Kategoriler</h2>
  ${katlar.length ? `${yeni ? `<div class="yn-serit">${katlar.map(([id, v]) => `<i style="flex:${v};background:${katRenk(id)}"></i>`).join('')}</div>` : `<div class="kart halka-kart">${halka(katlar.map(([id, v]) => ({ v, renk: katRenk(id) })), 132, 18, paraF.format(Math.round(T.gider)), '₺ gider')}
    <div class="liste-k">${katlar.slice(0, 6).map(([id, v]) => `<div><i style="background:${katRenk(id)}"></i><span>${esc(kategori(id).ad)}</span><b>%${((v / T.gider) * 100).toFixed(0)}</b></div>`).join('')}</div></div>`}
  <div class="kart kat-detay">${katlar.map(([id, v]) => `<details data-ac="kat-${id}"><summary class="cubuk-satir">${katIkon(id, 'ik')}
    <div><div class="ad"><span>${esc(kategori(id).ad)}</span><span>%${((v / T.gider) * 100).toFixed(0)}</span></div><div class="cubuk"><i style="width:${(v / maks) * 100}%;background:${katRenk(id)}"></i></div></div>
    <span class="t">${para(v)}</span></summary>
    <div class="kalemler">${kalemler(liste, id).map((k) => `<div><span>${esc(k.ad)} <small>${k.adet} kez${adetYazi(liste, id, k.ad)}</small></span><b>${para(k.top)}</b></div>`).join('')}</div></details>`).join('')}</div>
  <p class="ipucu" style="text-align:center;margin-top:6px">Kategoriye dokun: içinde neye ne kadar gitti</p>` : '<div class="kart"><div class="bos">Bu dönemde harcama yok.</div></div>'}

  ${biraSigaraOzet(liste, tur, a)}
  ${gezmeOzet(liste)}
  ${odemeOzet(liste)}
  ${borcOdemeOzet(liste)}
  <h2>Kayıtlar <small>${liste.length} adet</small></h2>
  ${gunGrupla(liste)}
  <p class="ipucu" style="text-align:center;margin-top:14px">Kayıt girenler: ${(S.hane.members || []).map((u) => `${esc(kisiAdi(u))} ${liste.filter((t) => (t.ekleyen || t.kim) === u).length}`).join(' · ')}</p>`;
}
// Bira ve sigara: kaç adet, ne kadar; tütün ve diğer alkol adede girmez, ayrı yazılır
const ADETLI = [{ id: 'bira', kat: 'alkol', ad: 'Bira', birim: 'adet' }, { id: 'sigara', kat: 'sigara', ad: 'Sigara', birim: 'paket' }];
function adetliMi(t, u) {
  if (t.tur !== 'gider' || t.kategori !== u.kat) return false;
  const k = kalemAdi(t).toLocaleLowerCase('tr-TR');
  return u.id === 'bira' ? /bira|efes|tuborg/.test(k) : !/tütün|puro|çakmak/.test(k);
}
function adetTopla(liste, u) {
  const r = { n: 0, top: 0, tahmin: false, eksik: 0 }, gorulen = new Set();
  for (const t of liste) {
    if (!adetliMi(t, u)) continue;
    r.top += t.tutar;
    if (t.odemeBol) { if (gorulen.has(t.fisId)) continue; gorulen.add(t.fisId); } // bölünmüş ödemede adet bir kez sayılır
    const a = adetBul(t, birimFiyat(u.kat));
    if (!a) { r.eksik++; continue; }
    r.n += a.n; if (a.tahmin) r.tahmin = true;
  }
  return r;
}
function adetYazi(liste, katId, ad) {
  const u = ADETLI.find((x) => x.kat === katId); if (!u) return '';
  const r = adetTopla(liste.filter((t) => kalemAdi(t) === ad), u);
  return r.n ? ` · ${r.tahmin ? '≈' : ''}${r.n} ${u.birim}` : '';
}
// Yıl raporunda o yılın ayları, diğerlerinde dönemin ayına kadar son 6 ay (kaydı olmayan ay yazılmaz)
function biraSigaraAylar(tur, a) {
  const son = tur === 'yil' ? new Date(a.basD.getFullYear(), 11, 1) : new Date(a.sonD.getFullYear(), a.sonD.getMonth(), 1);
  const aylar = [];
  for (let i = 0; i < (tur === 'yil' ? 12 : 6); i++) {
    const d = new Date(son.getFullYear(), son.getMonth() - i, 1), ak = ayAnahtar(d);
    const l = S.tx.filter((t) => (t.tarih || '').startsWith(ak));
    const [bira, sigara] = ADETLI.map((u) => adetTopla(l, u));
    if (bira.top || sigara.top) aylar.push({ ad: AYLAR[d.getMonth()], bira, sigara });
  }
  return aylar;
}
function biraSigaraOzet(liste, tur, a) {
  const ozet = ADETLI.map((u) => ({ ...u, ...adetTopla(liste, u) })), aylar = biraSigaraAylar(tur, a);
  if (!aylar.length && !ozet.some((o) => o.top)) return '';
  const tl = (n) => `${paraF.format(Math.round(n))} ₺`;
  const sayi_ = (o) => (o.n ? `${o.tahmin ? '≈' : ''}${o.n}` : '—');
  const disi = new Map();
  for (const t of liste) if (t.tur === 'gider' && ADETLI.some((u) => u.kat === t.kategori) && !ADETLI.some((u) => adetliMi(t, u))) { const k = kalemAdi(t) === 'Belirtilmemiş' ? `Diğer ${kategori(t.kategori).ad.toLocaleLowerCase('tr-TR')}` : kalemAdi(t); disi.set(k, (disi.get(k) || 0) + t.tutar); }
  const eksik = ozet.reduce((s, o) => s + o.eksik, 0), tahmin = [...ozet, ...aylar.flatMap((x) => [x.bira, x.sigara])].some((o) => o.tahmin);
  const ipucu = [disi.size ? `Bunlara dahil değil: ${[...disi].map(([k, v]) => `${esc(k)} ${tl(v)}`).join(' · ')}.` : '',
    tahmin ? '≈ adet yazılmamış kayıtta tutar ÷ birim fiyatla bulundu.' : '', eksik ? `${eksik} kayıtta adet yok, yalnız tutarı sayıldı.` : ''].filter(Boolean).join(' ');
  return `<h2>Bira & Sigara <small>${tl(ozet[0].top + ozet[1].top)}</small></h2>
  <div class="ozet">${ozet.map((o) => `<div class="kutu"><div class="etiket">${kategori(o.kat).ikon} ${o.ad}</div><div class="deger">${sayi_(o)} <small class="bs-birim">${o.birim}</small></div><div class="not">${tl(o.top)}</div></div>`).join('')}</div>
  ${aylar.length ? `<div class="kart bs-tablo"><table><thead><tr><th>Ay</th><th>Bira</th><th>Sigara</th><th>Toplam</th></tr></thead><tbody>${aylar.map((x) => `<tr><td>${x.ad}</td>${[x.bira, x.sigara].map((o) => `<td>${sayi_(o)}<small>${tl(o.top)}</small></td>`).join('')}<td><b>${tl(x.bira.top + x.sigara.top)}</b></td></tr>`).join('')}</tbody></table></div>` : ''}
  ${ipucu ? `<p class="ipucu" style="margin-top:6px">${ipucu}</p>` : ''}`;
}
// Gezme & Sosyal: kimle ne kadar harcandı
function gezmeOzet(liste) {
  const g = liste.filter((t) => t.tur === 'gider' && t.kategori === 'eglence');
  if (!g.length) return '';
  const top = g.reduce((a, t) => a + t.tutar, 0);
  const kova = {};
  for (const t of g) { const k = t.kimle || 'yok'; kova[k] = (kova[k] || 0) + t.tutar; }
  const sira = [...kimleSecenek().map(([id]) => id), 'yok'].filter((k) => kova[k]);
  return `<h2>${kategori('eglence').ikon} ${esc(kategori('eglence').ad)} <small>${para(top)}</small></h2>
  <div class="kart">${sira.map((k) => `<div class="cubuk-satir"><span class="ik" style="background:${katRenk('eglence')}26;color:${katRenk('eglence')}">${k === 'beraber' ? '👫' : k === 'yok' ? '•' : '🙂'}</span>
    <div><div class="ad"><span>${esc(k === 'yok' ? 'Belirtilmemiş' : kimleAd(k))}</span><span>%${((kova[k] / top) * 100).toFixed(0)}</span></div><div class="cubuk"><i style="width:${(kova[k] / top) * 100}%;background:${katRenk('eglence')}"></i></div></div>
    <span class="t">${para(kova[k])}</span></div>`).join('')}</div>`;
}
function butceOzet(T) {
  const b = S.hane.butce || {}; const l = Object.entries(b);
  if (!l.length) return '';
  return `<h2>🎯 Bütçe</h2><div class="kart">${l.map(([id, sinir]) => { const v = T.kat[id] || 0, y = (v / sinir) * 100, rk = y >= 100 ? 'var(--gider)' : y >= 80 ? 'var(--uyari)' : 'var(--gelir)';
    return `<div class="cubuk-satir">${katIkon(id, 'ik')}<div><div class="ad"><span>${esc(kategori(id).ad)}</span><span style="color:${rk}">%${y.toFixed(0)}</span></div><div class="cubuk"><i style="width:${Math.min(100, y)}%;background:${rk}"></i></div></div><span class="t">${para(v)}<small style="display:block;color:var(--soluk);font-weight:600;font-size:11px">/ ${para(sinir)}</small></span></div>`; }).join('')}</div>`;
}
// Harcamalar hangi kartla / nakit
function odemeOzet(liste) {
  const g = liste.filter(giderMi);
  if (!g.length) return '';
  const top = g.reduce((a, t) => a + t.tutar, 0), m = new Map();
  for (const t of g) {
    const k = t.odeme?.tip === 'nakit' ? 'nakit' : t.odeme?.tip === 'kart' ? t.odeme.kartId : 'yok';
    if (!m.has(k)) m.set(k, { top: 0, kat: new Map() });
    const o = m.get(k); o.top += t.tutar; o.kat.set(t.kategori, (o.kat.get(t.kategori) || 0) + t.tutar);
  }
  const ad = (k) => { if (k === 'nakit') return ['💵 Nakit', '#14a564']; if (k === 'yok') return ['Seçilmemiş (kontrol et)', '#9aa0b4']; const d = S.debts.find((x) => x.id === k); return [d ? kartKisa(d) : 'Silinmiş kart', d ? kartRenk(d) : '#9aa0b4']; };
  return `<h2>Nasıl Ödendi <small>dokun: hangi kategori</small></h2><div class="kart kat-detay">${[...m].sort((a, b) => b[1].top - a[1].top).map(([k, o]) => { const [a, rk] = ad(k); return `<details data-ac="od-${k}"><summary class="cubuk-satir"><span class="ik" style="background:${rk}22;color:${rk}">${k === 'nakit' ? '💵' : k === 'yok' ? '?' : '💳'}</span>
    <div><div class="ad"><span>${esc(a)}</span><span>%${((o.top / top) * 100).toFixed(0)}</span></div><div class="cubuk"><i style="width:${(o.top / top) * 100}%;background:${rk}"></i></div></div><span class="t">${para(o.top)}</span></summary>
    <div class="kalemler">${[...o.kat].sort((x, y) => y[1] - x[1]).map(([kid, v]) => `<div><span>${kategori(kid).ikon} ${esc(kategori(kid).ad)}</span><b>${para(v)}</b></div>`).join('')}</div></details>`; }).join('')}</div>`;
}
// Kart / borç ödemeleri (gidere sayılmaz, burada ayrı görünür)
function borcOdemeOzet(liste) {
  const o = liste.filter((t) => t.tur === 'gider' && t.kategori === 'borc');
  if (!o.length) return '';
  const m = new Map();
  for (const t of o) { const d = S.debts.find((x) => x.id === t.borcId); const k = d ? kartKisa(d) : kalemAdi(t); m.set(k, (m.get(k) || 0) + t.tutar); }
  return `<h2>Kart & Borç Ödemeleri <small>${para(o.reduce((a, t) => a + t.tutar, 0))}</small></h2>
  <div class="kart kalemler" style="margin:0">${[...m].sort((a, b) => b[1] - a[1]).map(([k, v]) => `<div><span>${esc(k)}</span><b>${para(v)}</b></div>`).join('')}</div>
  <p class="ipucu" style="margin-top:6px">Gider toplamına eklenmez; harcamalar alışveriş anında sayıldı.</p>`;
}
// Kategori içindeki kalemler (Migros, Bira, Burger King…): toplam ve adet
function kalemAdi(t) {
  const kAd = kategori(t.kategori).ad, n = (t.not || '').split(' · ')[0];
  return t.icerik?.[0] || (t.urun && t.urun !== kAd ? t.urun : '') || (n && n !== kAd ? n : '') || 'Belirtilmemiş';
}
function kalemler(liste, katId) {
  const m = new Map();
  for (const t of liste) {
    if (t.tur !== 'gider' || t.kategori !== katId) continue;
    const k = kalemAdi(t), o = m.get(k) || { ad: k, top: 0, adet: 0 };
    o.top += t.tutar; o.adet++; m.set(k, o);
  }
  return [...m.values()].sort((a, b) => b.top - a.top);
}
// Rapor dönemini Excel'de açılan dosya olarak verir (telefonda paylaş → Dosyalar/Excel/Numbers)
async function raporIndir() {
  const a = aralik(S.rapor.tur, S.rapor.kaydir);
  const liste = S.tx.filter((t) => aralikta(t, a));
  const T = topla(liste);
  const sayiY = (n) => String(Math.round(n * 100) / 100).replace('.', ',');
  const satir = [[`KorkmazGider Rapor: ${a.ad}`], [], ['Toplam Gider', sayiY(T.gider)], ['Toplam Gelir', sayiY(T.gelir)], [], ['Kategori', 'Kalem', 'Adet', 'Tutar', 'Pay %']];
  for (const [id, v] of Object.entries(T.kat).sort((x, y) => y[1] - x[1])) {
    satir.push([kategori(id).ad, 'TOPLAM', '', sayiY(v), sayiY((v / T.gider) * 100)]);
    for (const k of kalemler(liste, id)) satir.push(['', k.ad, k.adet, sayiY(k.top), '']);
  }
  const bsAy = biraSigaraAylar(S.rapor.tur, a);
  if (bsAy.length) {
    satir.push([], ['Ay', 'Bira Adet', 'Bira Tutar', 'Sigara Paket', 'Sigara Tutar', 'Toplam']);
    for (const x of bsAy) satir.push([x.ad, x.bira.n || '', sayiY(x.bira.top), x.sigara.n || '', sayiY(x.sigara.top), sayiY(x.bira.top + x.sigara.top)]);
  }
  const odemeAd = (t) => t.tur === 'transfer' ? `${hesapAd(t.odeme)} → ${hesapAd(t.hedef)}` : t.odeme?.tip === 'nakit' ? 'Nakit' : t.odeme?.tip === 'kart' ? (S.debts.find((d) => d.id === t.odeme.kartId) ? kartKisa(S.debts.find((d) => d.id === t.odeme.kartId)) : 'Silinmiş kart') : t.kategori === 'borc' ? '(kart ödemesi)' : 'Seçilmemiş';
  const om = new Map();
  for (const t of liste.filter(giderMi)) om.set(odemeAd(t), (om.get(odemeAd(t)) || 0) + t.tutar);
  satir.push([], ['Ödeme Yöntemi', 'Tutar']);
  for (const [k, v] of [...om].sort((a, b) => b[1] - a[1])) satir.push([k, sayiY(v)]);
  if (T.borcOdeme) satir.push(['Kart/Borç ödemeleri (gidere dahil değil)', sayiY(T.borcOdeme)]);
  satir.push([], ['Tarih', 'Tür', 'Kategori', 'Kalem', 'Not', 'Tutar', 'Ödeme', 'Ekleyen']);
  for (const t of liste) satir.push([t.tarih, t.tur === 'transfer' ? 'aktarım' : t.tur, t.tur === 'transfer' ? 'Para aktarımı' : kategori(t.kategori).ad, kalemAdi(t), notAyir(t), sayiY(t.tutar), odemeAd(t), kisiAdi(t.ekleyen || t.kim)]);
  const csv = '﻿' + satir.map((r) => r.map((x) => `"${String(x ?? '').replace(/"/g, '""')}"`).join(';')).join('\n');
  const ad = `korkmazgider-${a.ad.replace(/\s+/g, '-')}.csv`;
  try {
    const f = new File([csv], ad, { type: 'text/csv' });
    if (navigator.canShare?.({ files: [f] })) { await navigator.share({ files: [f], title: ad }); return; }
  } catch (e) { if (e.name === 'AbortError') return; }
  indir(ad, csv, 'text/csv;charset=utf-8');
}
function baglaRapor() {
  $('#rapor-indir').onclick = raporIndir;
  app.querySelectorAll('[data-rtur]').forEach((b) => (b.onclick = () => { S.rapor = { tur: b.dataset.rtur, kaydir: 0 }; ciz(true); }));
  $('#geri').onclick = () => { S.rapor.kaydir--; ciz(true); };
  $('#ileri').onclick = () => { if (S.rapor.kaydir < 0) { S.rapor.kaydir++; ciz(true); } };
}

// ----- Borç & Üyelik (Kartlarım + Üyelikler) -----
const BORC_TUR = { kart: 'Kredi Kartı', banka: 'Banka Kartı', yemek: 'Yemek Kartı', kredi: 'Kredi', kmh: 'Ek Hesap (KMH)', kisi: 'Kişiye Borç', diger: 'Diğer' };
const kartMi = (d) => d.tur === 'kart' || d.tur === 'banka';
// BDDK (19.11.2026): limit ≤100 bin %20, 100-200 bin %30, 200 bin üstü %40 (dönem borcu üzerinden)
function asgariOran(limit) { return !limit || limit <= 100000 ? 0.2 : limit <= 200000 ? 0.3 : 0.4; }
function aylikOdeme(d) {
  if ((d.kalan || 0) <= 0 || bakiyeli(d)) return 0;
  if (d.tur === 'kart') return d.asgari || Math.round((d.kalan || 0) * asgariOran(d.limit) * 100) / 100;
  if (d.tur === 'kmh') return d.asgari || Math.round((d.kalan || 0) * (d.faiz || 0)) / 100; // ek hesapta en az: işleyen aylık faiz
  return d.taksit || d.asgari || 0;
}
// Asgari ödenirse kalan borca işleyecek aylık faiz (vergiler hariç, yaklaşık). Ek hesapta: kullanılan tutarın aylık faizi.
function faizTahmin(d) {
  if (!d.faiz) return 0;
  if (d.tur === 'kmh') return (d.kalan || 0) * d.faiz / 100;
  return Math.max(0, (d.kalan || 0) - aylikOdeme(d)) * d.faiz / 100;
}
const kartUyelikleri = (kartId) => S.subs.filter((s) => s.kartId === kartId && s.aktif !== false);

// Üyelik logoları: adından tanınır, tanınmazsa düzenlemede site adresi girilir
const LOGO_SITE = {
  netflix: 'netflix.com', spotify: 'spotify.com', 'youtube': 'youtube.com', disney: 'disneyplus.com', exxen: 'exxen.com', blutv: 'blutv.com',
  tabii: 'tabii.com', gain: 'gain.tv', 'prime': 'primevideo.com', amazon: 'amazon.com.tr', icloud: 'icloud.com', 'apple music': 'music.apple.com',
  'apple tv': 'tv.apple.com', 'apple one': 'apple.com', apple: 'apple.com', chatgpt: 'openai.com', openai: 'openai.com', claude: 'claude.ai',
  anthropic: 'claude.ai', gemini: 'gemini.google.com', 'google one': 'one.google.com', google: 'google.com', 'game pass': 'xbox.com', xbox: 'xbox.com',
  'ps plus': 'playstation.com', playstation: 'playstation.com', psn: 'playstation.com', steam: 'steampowered.com', discord: 'discord.com',
  twitch: 'twitch.tv', kick: 'kick.com', tod: 'tod.tv', 'bein': 'beinsports.com.tr', 's sport': 'ssportplus.com', ssport: 'ssportplus.com',
  mubi: 'mubi.com', hbo: 'max.com', max: 'max.com', duolingo: 'duolingo.com', canva: 'canva.com', adobe: 'adobe.com', capcut: 'capcut.com',
  microsoft: 'microsoft.com', office: 'microsoft.com', 'xbox live': 'xbox.com', dropbox: 'dropbox.com', linkedin: 'linkedin.com', tinder: 'tinder.com',
  getir: 'getir.com', trendyol: 'trendyol.com', hepsiburada: 'hepsiburada.com', yemeksepeti: 'yemeksepeti.com', turkcell: 'turkcell.com.tr',
  vodafone: 'vodafone.com.tr', 'türk telekom': 'turktelekom.com.tr', 'turk telekom': 'turktelekom.com.tr', superonline: 'superonline.net',
  twitter: 'x.com', instagram: 'instagram.com', notion: 'notion.so', midjourney: 'midjourney.com', cursor: 'cursor.com', github: 'github.com',
  higgsfield: 'higgsfield.ai', apify: 'apify.com', elevenlabs: 'elevenlabs.io', perplexity: 'perplexity.ai', grok: 'x.ai', macfit: 'macfit.com.tr',
  storytel: 'storytel.com', audible: 'audible.com', deezer: 'deezer.com', 'fizy': 'fizy.com', 'blu tv': 'blutv.com', 'puhutv': 'puhutv.com',
  'paramount': 'paramountplus.com', 'crunchyroll': 'crunchyroll.com', 'ea play': 'ea.com', 'ubisoft': 'ubisoft.com', 'epic': 'epicgames.com',
};
// Uygulamanın içinde gelen logolar (anında açılır); diğerleri Google'dan çekilir
const LOGO_YEREL = new Set(['adobe.com','amazon.com.tr','apify.com','apple.com','audible.com','blutv.com','canva.com','capcut.com','claude.ai','crunchyroll.com','cursor.com','deezer.com','discord.com','disneyplus.com','dropbox.com','duolingo.com','ea.com','elevenlabs.io','exxen.com','fizy.com','gain.tv','gemini.google.com','getir.com','github.com','google.com','hepsiburada.com','higgsfield.ai','icloud.com','instagram.com','kick.com','linkedin.com','macfit.com.tr','max.com','microsoft.com','midjourney.com','mubi.com','music.apple.com','netflix.com','notion.so','one.google.com','openai.com','paramountplus.com','perplexity.ai','playstation.com','primevideo.com','puhutv.com','spotify.com','ssportplus.com','steampowered.com','storytel.com','tabii.com','tinder.com','tod.tv','trendyol.com','tv.apple.com','twitch.tv','ubisoft.com','vodafone.com.tr','x.ai','x.com','xbox.com','yemeksepeti.com','youtube.com']);
const logoSrc = (site) => (LOGO_YEREL.has(site) ? `icons/logolar/${site}.png` : `https://www.google.com/s2/favicons?domain=${encodeURIComponent(site)}&sz=128`);
function logoSite(s) {
  if (s.site) return s.site.replace(/^https?:\/\//, '').replace(/\/.*$/, '');
  const ad = (s.ad || '').toLocaleLowerCase('tr-TR');
  let en = null;
  for (const k of Object.keys(LOGO_SITE)) if ((k.length > (en?.length || 0)) && new RegExp(`(^|[^a-zçğıöşü])${k.replace(/ /g, '\\s*')}`).test(ad)) en = k;
  return en ? LOGO_SITE[en] : null;
}
function subLogo(s, boy = 40) {
  const site = logoSite(s);
  const harf = esc((s.ad || '?').trim().charAt(0).toLocaleUpperCase('tr-TR'));
  return `<span class="sub-logo" style="width:${boy}px;height:${boy}px;font-size:${Math.round(boy * 0.45)}px"><i>${harf}</i>${site ? `<img src="${logoSrc(site)}" alt="" decoding="async" onerror="this.remove()">` : ''}</span>`;
}

function odemeDurum(o) {
  if ((o.odenenAylar || []).includes(ayAnahtar())) return '<span class="rozet tamam">Ödendi ✓</span>';
  if (!o.gun) return '';
  const { fark: f } = vade(o);
  const yazi = f < 0 ? `${-f} gün gecikti` : f === 0 ? 'Bugün' : f === 1 ? 'Yarın' : `${f} gün kaldı`;
  return `<span class="rozet ${f < 0 ? 'gecti' : f <= 5 ? 'uyari' : ''}">${yazi}</span>`;
}
const ayarBtn = () => `<button class="ust-ikon" data-sekme="ayar" data-ayar-don="1" aria-label="Ayarlar">${IKON.ayar}</button>`;

// ----- Üyelikler -----
function uyelikSayfa() {
  const ak = ayAnahtar();
  const aktif = S.subs.filter((s) => s.aktif !== false);
  const top = aktif.reduce((a, s) => a + (s.tutar || 0), 0);
  const satir = (s) => {
    const odendi = (s.odenenAylar || []).includes(ak);
    const kart = S.debts.find((d) => d.id === s.kartId);
    const f = s.gun ? vade(s).fark : 99;
    const yakin = s.aktif !== false && !odendi && f <= 5;
    return `<div class="satir sub-satir" style="${s.aktif === false ? 'opacity:.5' : ''}">
      <button class="sub-ac" data-sub="${s.id}">${subLogo(s)}
        <span class="orta"><span class="baslik">${esc(s.ad)}</span>
          <span class="detay">${s.aktif === false ? '<span>Durduruldu</span>' : yakin || odendi ? odemeDurum(s) : `<span>Her ayın ${ekli(s.gun)}</span>`}${kart ? `<span>${esc(kart.banka)}</span>` : ''}</span></span>
        <span class="tutar">${para(s.tutar)}</span></button>
      ${yakin ? `<button class="sub-ode" data-sub-ode="${s.id}">Ödedim ✓</button>` : ''}
    </div>`;
  };
  return `
  ${anaTur() === 'yeni' && top ? `<div class="yn-ust"><span class="ay-et">Her ay</span><b class="ay-top">${tamPara(top)}<small>₺</small></b><div class="yn-alt"><span>Yılda <b>${tamPara(top * 12)} ₺</b></span><span><b>${aktif.length}</b> üyelik</span></div></div>` : `<div class="alt-ozet">Aylık ${para(top)} · Yıllık ${para(top * 12)}</div>`}
  <div class="liste">${S.subs.length ? S.subs.map(satir).join('') : '<div class="bos">Netflix, Spotify, spor salonu…</div>'}</div>
  <button class="btn ana tam" id="sub-ekle" style="margin-top:14px">+ Üyelik Ekle</button>
  <p class="ipucu" style="text-align:center;margin-top:10px">Düzenlemek ya da silmek için üyeliğe dokun</p>`;
}
function cuzdanSayfa() {
  const u = S.cuzdan === 'uyelik';
  return `<div class="ust"><h1 style="flex:1">${u ? 'Üyeliklerim' : 'Kartlarım'}</h1>${ayarBtn()}</div>
  <div class="sekmeler iki-sekme"><button data-cuzdan="kartlar" class="${u ? '' : 'aktif'}">${IKON.kartlar}Kartlarım</button><button data-cuzdan="uyelik" class="${u ? 'aktif' : ''}">${IKON.uyelik}Üyeliklerim</button></div>
  ${u ? uyelikSayfa() : kartlarSayfa()}`;
}
function baglaCuzdan() {
  app.querySelectorAll('[data-cuzdan]').forEach((b) => (b.onclick = () => { S.cuzdan = b.dataset.cuzdan; ciz(); window.scrollTo(0, 0); }));
  if (S.cuzdan === 'uyelik') baglaUyelik(); else baglaKartlar();
}
function baglaUyelik() {
  $('#sub-ekle').onclick = () => subSheet(null);
  app.querySelectorAll('[data-sub]').forEach((b) => (b.onclick = () => subSheet(S.subs.find((s) => s.id === b.dataset.sub))));
  app.querySelectorAll('[data-sub-ode]').forEach((b) => (b.onclick = () => subOde(S.subs.find((s) => s.id === b.dataset.subOde))));
}

// ----- Kartlarım -----
function kartlarSayfa() {
  const borclu = S.debts.filter((d) => !bakiyeli(d));
  const borcTop = borclu.reduce((a, d) => a + Math.max(0, d.kalan || 0), 0);
  const odemeTop = borclu.reduce((a, d) => a + aylikOdeme(d), 0);
  const faizTop = borclu.reduce((a, d) => a + faizTahmin(d), 0);
  const uyeler = S.hane.members || [];
  const bankalar = S.debts.filter((d) => d.tur === 'banka');
  const artiEk = S.debts.filter((d) => d.tur === 'kmh' && (d.kalan || 0) < 0);
  const param = (S.hane.nakit || 0) + bankalar.reduce((a, d) => a + (d.bakiye || 0), 0) + artiEk.reduce((a, d) => a - d.kalan, 0);
  const kartlarK = S.debts.filter((d) => d.tur !== 'yemek');
  const yemekler = S.debts.filter((d) => d.tur === 'yemek').sort((a, b) => uyeler.indexOf(kartSahip(a)) - uyeler.indexOf(kartSahip(b)));
  const gruplar = [...uyeler.map((u) => [kisiAdi(u), kartlarK.filter((d) => kartSahip(d) === u)]), ['Diğer', kartlarK.filter((d) => !uyeler.includes(kartSahip(d)))]]
    .filter(([, l]) => l.length);
  let no = 0;
  const onizleme = (d) => {
    no++;
    const banka = bakiyeli(d);
    const doluluk = d.limit && d.tur === 'kart' ? Math.min(100, ((d.kalan || 0) / d.limit) * 100) : null;
    const uyTop = kartUyelikleri(d.id).reduce((a, s) => a + (s.tutar || 0), 0);
    const f = !banka && (d.kalan || 0) > 0 && d.gun ? vade(d).fark : null;
    const durum = f === null ? '' : (d.odenenAylar || []).includes(ayAnahtar()) ? '<span class="rozet tamam">Ödendi</span>' : `<span class="rozet ${f < 0 ? 'gecti' : f <= 5 ? 'uyari' : ''}">${f < 0 ? `${-f} gün gecikti` : f === 0 ? 'Bugün' : `${f} gün`}</span>`;
    return `<button class="kart-onizle" data-kart="${d.id}">
      <span class="ko-no">${no}</span>
      ${kartMini(d, 'buyuk')}
      <span class="ko-borc ${banka || (d.kalan || 0) < 0 ? 'gelir-y' : 'gider-y'}">${banka ? para(d.bakiye || 0) + (uyTop ? `<small>· ${para(uyTop)}/ay üyelik</small>` : '') : (d.kalan || 0) < 0 ? `+${para(-d.kalan)}<small>hesapta</small>` : para(d.kalan)}</span>
      ${doluluk !== null ? `<span class="ko-limit"><i style="width:${doluluk}%;background:${doluluk >= 90 ? 'var(--gider)' : doluluk >= 70 ? 'var(--uyari)' : 'var(--gelir)'}"></i></span>` : ''}
      <span class="ko-durum">${durum}</span>
    </button>`;
  };
  const uyari = yaklasanlar(7);
  // Sıra: 1 Toplam borç / Bu ay en az · 2 Ay sonu + Borç planı · 3 Nakit · 4 Hatırlatmalar · 5 Kartlar
  return `<div class="kartlar-akis">
  ${borclu.length && anaTur() === 'yeni' ? `<div class="yn-ust"><span class="ay-et">Toplam borç</span><b class="ay-top">${tamPara(borcTop)}<small>₺</small></b>
    <div class="yn-serit">${[...borclu].filter((d) => (d.kalan || 0) > 0).sort((x, y) => y.kalan - x.kalan).map((d) => `<i style="flex:${Math.max(d.kalan, borcTop * 0.03)};background:${kartRenk(d)}"></i>`).join('')}</div>
    <div class="yn-alt"><span>Bu ay en az <b>${tamPara(odemeTop)} ₺</b></span>${faizTop ? `<span>Aylık faiz <b>~${tamPara(faizTop)} ₺</b></span>` : ''}</div></div>` : borclu.length ? `<div class="ozet ozet-kartlar">
    <div class="kutu"><div class="etiket">Toplam Borç</div><div class="deger gider-y">${para(borcTop)}</div></div>
    <div class="kutu"><div class="etiket">Bu Ay En Az Ödenecek</div><div class="deger">${para(odemeTop)}</div>${faizTop ? `<div class="not">Aylık faiz yükü <span style="white-space:nowrap">~${para(faizTop)}</span></div>` : ''}</div>
  </div>` : ''}
  ${borclu.some((d) => borcluKart(d) && (d.kalan || 0) > 0) ? '<button class="btn ana tam maas-btn" data-sekme="maasplan">💰 Maaş Planı <small>maaş gelince neye ne kadar ödeyeyim?</small></button>' : ''}
  <div class="arac-satir"><button class="btn" data-sekme="kapanis">✅ Ay Sonu Kontrol</button><button class="btn" id="plan-ac">📉 Borç Planı</button></div>
  <div class="kart param-kart">
    <button class="param-satir" id="nakit-duz"><span>💵 Nakit</span><b>${para(S.hane.nakit || 0)}</b><small>düzenle</small></button>
    ${bankalar.map((d) => `<button class="param-satir" data-bakiye="${d.id}"><span>${kartMini(d, 'kucuk')} ${esc(kartKisa(d))}</span><b>${para(d.bakiye || 0)}</b><small>düzenle</small></button>`).join('')}
    ${artiEk.map((d) => `<div class="param-satir"><span>${kartMini(d, 'kucuk')} ${esc(kartKisa(d))}</span><b>${para(-d.kalan)}</b><small>hesapta</small></div>`).join('')}
    ${bankalar.length || artiEk.length ? `<div class="param-top"><span>Elimdeki para</span><b>${para(param)}</b></div>` : ''}
    <button class="btn tam aktar-btn" data-sekme="transfer">⇄ Transfer <small>hesaptan hesaba · kart ödemesi · nakit çekme</small></button>
  </div>
  ${uyari.length ? `<div class="kart uyari-kart"><div class="uyari-baslik">⏰ Hatırlatmalar</div>${uyari.slice(0, 5).map((y) => `<button class="uyari-satir" ${y.tip === 'borc' ? `data-kart="${y.o.id}"` : `data-uyari-sub="${y.o.id}"`}>
      <i class="uy-nokta ${y.fark < 0 ? 'gec' : y.fark <= 2 ? 'yakin' : ''}"></i><span class="uy-orta"><b>${esc(y.tip === 'borc' ? kartKisa(y.o) : y.o.ad)}</b><small class="${y.fark < 0 ? 'gecti' : ''}">${gunYazi(y.fark)}</small></span><em>${para(y.tip === 'borc' ? aylikOdeme(y.o) : y.o.tutar)}</em></button>`).join('')}${uyari.length > 5 ? `<div class="ipucu" style="text-align:center;margin:6px 0">+${uyari.length - 5} ödeme daha</div>` : ''}</div>` : ''}
  ${gruplar.map(([ad, l]) => `<section class="kart-grup"><h2>${esc(ad)} <small>${para(l.filter((d) => d.tur !== 'banka').reduce((a, d) => a + Math.max(0, d.kalan || 0), 0))} borç</small></h2>
    <div class="kart-izgara">${l.sort((a, b) => (a.tur === 'kart' ? 0 : 1) - (b.tur === 'kart' ? 0 : 1)).map(onizleme).join('')}</div></section>`).join('') || '<div class="liste"><div class="bos">Kredi kartı, ek hesap ya da banka kartı ekle.</div></div>'}
  ${yemekler.length ? `<section class="kart-grup"><h2>🍽️ Yemek Kartları <small>${para(yemekler.reduce((a, d) => a + (d.bakiye || 0), 0))} bakiye</small></h2>
    <div class="kart-izgara">${yemekler.map(onizleme).join('')}</div></section>` : ''}
  <button class="btn ana tam" id="borc-ekle">+ Kart / Borç Ekle</button>
  </div>`;
}
function baglaKartlar() {
  $('#borc-ekle').onclick = () => borcSheet(null);
  app.querySelectorAll('[data-kart]').forEach((b) => (b.onclick = () => kartDetay(S.debts.find((d) => d.id === b.dataset.kart))));
  app.querySelectorAll('[data-uyari-sub]').forEach((b) => (b.onclick = () => subSheet(S.subs.find((x) => x.id === b.dataset.uyariSub))));
  $('#nakit-duz')?.addEventListener('click', () => bakiyeSheet('Nakit (cüzdan)', S.hane.nakit || 0, (v) => yaz(updateDoc(hRef(), { nakit: v }))));
  app.querySelectorAll('[data-bakiye]').forEach((b) => (b.onclick = () => { const d = S.debts.find((x) => x.id === b.dataset.bakiye); bakiyeSheet(kartKisa(d), d.bakiye || 0, (v) => yaz(updateDoc(doc(kol('debts'), d.id), { bakiye: v }))); }));
  $('#plan-ac')?.addEventListener('click', planSheet);
}
function bakiyeSheet(ad, simdi, kaydet) {
  sheetAc(`<h3>${esc(ad)} — Bakiye</h3><p class="ipucu" style="margin:-6px 0 12px">Şu an ne kadar para var? Sonraki harcama ve gelirler buna göre otomatik değişir.</p>
    <label class="alan"><span>Tutar (₺)</span><input id="bk-t" inputmode="decimal" value="${esc(sayiAlan(simdi))}"></label>
    <button class="btn ana tam" id="bk-k">Kaydet</button>`, (sh) => {
    setTimeout(() => { const i = $('#bk-t', sh); i.focus(); i.select(); }, 250);
    $('#bk-k', sh).onclick = () => { kaydet(Math.round(sayi($('#bk-t', sh).value) * 100) / 100); sheetKapat(); toast('Bakiye güncellendi'); };
  });
}
// ---------- Borç kapatma planı (çığ yöntemi: önce en yüksek faiz) ----------
function kartFaizi(d, b) {
  if (d.faiz > 0) return [d.faiz, false];
  // Oran girilmemişse TCMB azami (1 Aralık 2026): kart dönem borcu <30 bin %3,08, 30-180 bin %3,58, üstü %4,08; ek hesap %4,08
  if (d.tur === 'kmh') return [4.08, true];
  return [b < 30000 ? 3.08 : b <= 180000 ? 3.58 : 4.08, true];
}
function planHesapla(butce) {
  const l = S.debts.filter((d) => borcluKart(d) || d.tur === 'kredi' || d.tur === 'kisi').filter((d) => (d.kalan || 0) > 0)
    .map((d) => ({ d, b: d.kalan, faizTop: 0, bitti: null }));
  let ay = 0, faizTop = 0, yetmedi = false;
  while (l.some((x) => x.b > 0.5) && ay < 240) {
    ay++;
    let enAz = 0;
    for (const x of l) {
      if (x.b <= 0.5) continue;
      const f = x.b * kartFaizi(x.d, x.b)[0] / 100;
      x.b += f; x.faizTop += f; faizTop += f;
      x.min = x.d.tur === 'kart' ? Math.min(x.b, Math.max(x.b * asgariOran(x.d.limit), f)) : x.d.tur === 'kmh' ? Math.min(x.b, f) : Math.min(x.b, x.d.taksit || f);
      enAz += x.min;
    }
    if (enAz > butce + 0.01) { yetmedi = true; break; }
    let artan = butce;
    for (const x of l) if (x.b > 0.5) { x.b -= x.min; artan -= x.min; }
    for (const x of [...l].filter((y) => y.b > 0.5).sort((a, b) => kartFaizi(b.d, b.b)[0] - kartFaizi(a.d, a.b)[0])) {
      const o = Math.min(artan, x.b); x.b -= o; artan -= o; if (artan <= 0) break;
    }
    for (const x of l) if (x.b <= 0.5 && !x.bitti) { x.b = 0; x.bitti = ay; }
  }
  return { l, ay, faizTop, yetmedi, bitmedi: l.some((x) => x.b > 0.5) };
}
function planSheet() {
  // Gerçek en az: faiz eklendikten sonra asgarileri karşılayan en küçük tutar (yüzlüğe yuvarlı)
  let alt = 0, ust = 2e6;
  while (ust - alt > 100) { const m = (alt + ust) / 2; if (planHesapla(m).yetmedi) alt = m; else ust = m; }
  const enAz = Math.ceil(ust / 100) * 100;
  const oneri = enAz + 5000;
  const ayAdi = (n) => { const t = new Date(); t.setMonth(t.getMonth() + n - 1); return `${AYLAR[t.getMonth()]} ${t.getFullYear()}`; };
  const ciz2 = (sh, butce) => {
    const p = planHesapla(butce);
    $('#pl-sonuc', sh).innerHTML = p.yetmedi ? `<p class="hata" style="margin:0">Bu tutar asgari ödemeleri ve faizi karşılamıyor (en az ~${para(enAz)}). Tutarı artır.</p>`
      : `<div class="borc"><div class="izgara">
          <div class="vurgu"><b>${p.bitmedi ? '20+ yıl' : `${p.ay} ay`}</b><span>${p.bitmedi ? 'Bitmiyor' : `Borçsuz: ${ayAdi(p.ay)}`}</span></div>
          <div><b>${para(p.faizTop)}</b><span>Toplam faiz (tahmini)</span></div>
        </div></div>
        <div class="uye-liste"><div class="uye-baslik">Sıra: önce en yüksek faizli borç kapanır</div>
        ${[...p.l].sort((a, b) => (a.bitti || 999) - (b.bitti || 999)).map((x) => { const [f, t] = kartFaizi(x.d, x.d.kalan); return `<div class="uye-mini">${kartMini(x.d, 'kucuk')}<span>${esc(kartKisa(x.d))} <small>%${paraF.format(f)}${t ? '*' : ''}</small></span><b>${x.bitti ? ayAdi(x.bitti) : '—'}</b></div>`; }).join('')}</div>
        <p class="ipucu">Her ay önce tüm asgariler/faizler ödenir, artan para en yüksek faizli borca gider. Yeni harcama yapılmadığı varsayılır; vergiler hariç. * Oran girilmemiş, TCMB azami oranı kullanıldı.</p>`;
  };
  sheetAc(`<h3>📉 Borç Kapatma Planı</h3>
    <div class="pl-ust"><span>Her ay borçlara ayıracağın</span><b id="pl-goster">${para(oneri)}</b></div>
    <input id="pl-kaydir" type="range" min="${enAz}" max="${enAz * 3}" step="500" value="${oneri}" class="pl-kaydir">
    <div class="pl-cipler">${[[enAz, 'En az'], [enAz + 5000, '+5 bin'], [enAz + 10000, '+10 bin'], [enAz + 20000, '+20 bin']].map(([v, ad]) => `<button type="button" data-pl="${v}" class="${v === oneri ? 'secili' : ''}">${ad}<small>${para(v)}</small></button>`).join('')}</div>
    <label class="alan" style="margin-top:6px"><span>ya da tutarı yaz (₺)</span><input id="pl-b" inputmode="decimal" value="${esc(sayiAlan(oneri))}"></label>
    <div id="pl-sonuc"></div>`, (sh) => {
    const inp = $('#pl-b', sh), kay = $('#pl-kaydir', sh);
    const ayarla = (v, kaynak) => {
      if (kaynak !== 'yazi') inp.value = sayiAlan(v);
      if (kaynak !== 'kaydir') kay.value = String(v);
      $('#pl-goster', sh).textContent = para(v);
      sh.querySelectorAll('[data-pl]').forEach((x) => x.classList.toggle('secili', +x.dataset.pl === v));
      ciz2(sh, v);
    };
    inp.oninput = () => ayarla(sayi(inp.value), 'yazi');
    kay.oninput = () => ayarla(+kay.value, 'kaydir');
    sh.querySelectorAll('[data-pl]').forEach((b) => (b.onclick = () => ayarla(+b.dataset.pl)));
    ciz2(sh, oneri);
  });
}
function kartDetay(d) {
  if (!d) return;
  const banka = bakiyeli(d), odeme = aylikOdeme(d), faizT = faizTahmin(d);
  const uy = kartUyelikleri(d.id), uyTop = uy.reduce((a, s) => a + (s.tutar || 0), 0);
  const kutu = (b, s, cls = '') => `<div class="${cls}"><b>${b}</b><span>${s}</span></div>`;
  sheetAc(`
    <div class="kd-ust">${kartMini(d, 'buyuk')}<div><h3 style="margin:0">${esc(d.banka)}</h3><div class="ipucu" style="margin:4px 0 0">${kartSahip(d) ? esc(kisiAdi(kartSahip(d))) : ''}</div></div></div>
    <p class="ipucu" style="margin:-6px 0 12px">${esc(BORC_TUR[d.tur] || d.tur)}${d.gun && !banka ? ` · Son ödeme her ayın ${ekli(d.gun)}` : ''} ${banka || !(d.kalan > 0) ? '' : odemeDurum(d)}</p>
    ${banka ? `<div class="borc"><div class="izgara"><div class="vurgu"><b>${para(d.bakiye || 0)}</b><span>${d.tur === 'yemek' ? 'Karttaki Bakiye' : 'Hesaptaki Para'}</span></div></div></div>` : ''}
    ${banka ? '' : `<div class="borc"><div class="izgara">
      ${kutu(para(d.kalan), 'Güncel Borç')}
      ${kutu(para(odeme), d.tur === 'kart' ? (d.asgari ? 'Asgari Ödeme' : `Asgari (%${asgariOran(d.limit) * 100})`) : d.tur === 'kmh' ? 'Aylık Faiz (En Az)' : 'Aylık Ödeme', 'vurgu')}
      ${kutu(d.faiz ? '%' + paraF.format(d.faiz) : '—', d.faiz ? 'Aylık Faiz' : 'Aylık Faiz (girilmedi)')}
      ${d.limit ? kutu(para(d.limit), 'Limit') : ''}
      ${d.limit && d.tur === 'kart' ? kutu(para(Math.max(0, d.limit - (d.kalan || 0))), `Kullanılabilir · %${Math.round(((d.kalan || 0) / d.limit) * 100)} dolu`) : ''}
    </div></div>
    ${faizT ? `<p class="ipucu" style="margin:10px 0 0">${d.tur === 'kmh' ? `Bu borç ek hesapta kaldıkça ayda ~${para(faizT)} faiz işler (vergiler hariç, yaklaşık).` : `Sadece asgariyi ödersen ~${para(faizT)} faiz işler (vergiler hariç, yaklaşık).`}</p>` : ''}
    ${d.tur === 'kart' && !d.faiz ? '<p class="ipucu" style="margin:10px 0 0">Faiz oranı girilmemiş; faiz hesabı için Düzenle’den aylık faizi ekle.</p>' : ''}
    ${!d.limit && d.tur === 'kart' ? '<p class="ipucu" style="margin:10px 0 0">Limit girilmemiş; asgari %20 sayıldı. Düzenle\'den limit ekle.</p>' : ''}`}
    ${uy.length ? `<div class="uye-liste"><div class="uye-baslik">Bu karttaki üyelikler · ${para(uyTop)}/ay${banka ? '' : ' <small>(ödenince borca eklenir)</small>'}</div>
      ${uy.map((s) => `<div class="uye-mini">${subLogo(s, 24)}<span>${esc(s.ad)}</span><b>${para(s.tutar)}</b></div>`).join('')}</div>` : ''}
    ${kartHarcama(d)}
    ${d.not ? `<p class="ipucu">${esc(d.not)}</p>` : ''}
    <div class="kd-dugme">
      ${banka ? '' : '<button class="btn ana tam" id="kd-ode">Ödeme Yaptım</button>'}
      ${d.tur !== 'yemek' ? `<button class="btn tam" id="kd-ana">${anaHesapId() === d.id ? '★ Ana hesabın · kaldır' : '☆ Ana Hesabım Yap'}</button>` : ''}
      ${d.tur !== 'yemek' ? '<button class="btn tam" id="kd-aktar">⇄ Bu Karttan Transfer</button>' : ''}
      ${banka ? '<button class="btn ana tam" id="kd-bakiye">Bakiyeyi Düzenle</button>' : ''}
      ${borcluKart(d) ? '<button class="btn tam" id="kd-faiz">+ Faiz / Ücret Ekle</button>' : ''}
      <button class="btn tam" id="kd-duz">Düzenle</button>
    </div>`, (sh) => {
    $('#kd-ode', sh)?.addEventListener('click', () => odemeSheet(d));
    $('#kd-faiz', sh)?.addEventListener('click', () => faizSheet(d));
    $('#kd-aktar', sh)?.addEventListener('click', () => { sheetKapat(); S.tr = { adim: 2, tarih: bugunS(), kaynak: { tip: 'kart', kartId: d.id } }; S.sekme = 'transfer'; ciz(); window.scrollTo(0, 0); });
    $('#kd-ana', sh)?.addEventListener('click', () => {
      const kaldir = anaHesapId() === d.id;
      yaz(updateDoc(hRef(), { [`anaHesap.${S.user.uid}`]: kaldir ? deleteField() : d.id }));
      sheetKapat(); toast(kaldir ? 'Ana hesap kaldırıldı' : `★ ${kartKisa(d)} ana hesabın oldu · giderlerde ve transferde seçili gelir`);
    });
    $('#kd-bakiye', sh)?.addEventListener('click', () => bakiyeSheet(kartKisa(d), d.bakiye || 0, (v) => yaz(updateDoc(doc(kol('debts'), d.id), { bakiye: v }))));
    $('#kd-duz', sh).onclick = () => borcSheet(d);
  });
}

// Karta elle faiz / ücret / vergi ekle (ekstrede görünen): borca eklenir, "Faiz & Ücret" gideri olur
function faizSheet(d) {
  sheetAc(`<h3>${esc(kartKisa(d))} — Faiz / Ücret</h3>
    <label class="alan"><span>Tutar (₺)</span><input id="fz-t" inputmode="decimal" placeholder="Ekstredeki faiz, ücret, vergi"></label>
    <label class="alan"><span>Açıklama</span><input id="fz-n" placeholder="Örn: Aylık faiz, kart aidatı"></label>
    <button class="btn ana tam" id="fz-k">Ekle</button>`, (sh) => {
    setTimeout(() => $('#fz-t', sh).focus(), 250);
    $('#fz-k', sh).onclick = () => {
      const tutar = sayi($('#fz-t', sh).value); if (!(tutar > 0)) return toast('Tutar gir');
      const ad = $('#fz-n', sh).value.trim() || 'Faiz / Ücret';
      const veri = { tutar, tur: 'gider', kategori: 'faiz', tarih: bugunS(), urun: ad, icerik: [ad], not: `${ad} · ${kartKisa(d)}`, kim: S.user.uid, ekleyen: S.user.uid, odeme: { tip: 'kart', kartId: d.id }, zaman: serverTimestamp() };
      yaz(addDoc(kol('tx'), veri)); odemeEtki(veri, 1);
      sheetKapat(); toast(`${para(tutar)} ${kartKisa(d)} borcuna eklendi`);
    };
  });
}
// Ek hesap faizi: her ay faiz gününde otomatik borca eklenir (iki telefon aynı anda açsa da bir kez — işlem kimliği sabit)
let faizCalisti = false;
async function faizIsle() {
  if (faizCalisti || !S.hid) return; faizCalisti = true;
  const b = new Date(); b.setHours(0, 0, 0, 0);
  const ak = ayAnahtar(b);
  for (const d0 of S.debts.filter((x) => x.tur === 'kmh' && x.faiz > 0 && x.gun)) {
    // İlk faiz ayı: eklendiği ayın bir sonraki ayı (girilen borç o ayın faizini zaten içeriyor)
    const z = d0.zaman?.toDate?.();
    const ilk = d0.faizBasAy || (z ? ayAnahtar(new Date(z.getFullYear(), z.getMonth() + 1, 1)) : ak);
    const aylar = [];
    for (let i = 3; i >= 0; i--) { // en fazla son 4 ay geriye
      const t = new Date(b.getFullYear(), b.getMonth() - i, 1);
      const a = ayAnahtar(t), gun = new Date(t.getFullYear(), t.getMonth(), sonGun(t.getFullYear(), t.getMonth(), d0.gun));
      if (a >= ilk && gun <= b) aylar.push([a, ymd(gun)]);
    }
    for (const [a, tarih] of aylar) {
      if ((d0.faizAylar || []).includes(a)) continue;
      try {
        await runTransaction(db, async (tr) => {
          const ref = doc(kol('debts'), d0.id), txRef = doc(kol('tx'), `faiz_${d0.id}_${a}`);
          const snap = await tr.get(ref);
          if (!snap.exists()) return;
          const d = snap.data();
          if ((d.faizAylar || []).includes(a) || !(d.kalan > 0)) return;
          const tutar = Math.round(d.kalan * d.faiz) / 100;
          tr.update(ref, { kalan: Math.round((d.kalan + tutar) * 100) / 100, faizAylar: arrayUnion(a) });
          tr.set(txRef, { tutar, tur: 'gider', kategori: 'faiz', tarih, urun: 'Ek hesap faizi', icerik: ['Ek hesap faizi'], not: `Ek hesap faizi · ${kartKisa(d)} (%${d.faiz})`,
            kim: S.user.uid, ekleyen: S.user.uid, otomatik: true, odeme: { tip: 'kart', kartId: d0.id }, zaman: serverTimestamp() });
        });
      } catch (e) { console.warn('faiz', e); }
    }
  }
}
// Kart detayında: bu ay bu kartla yapılan harcamalar (kategoriye göre)
function kartHarcama(d) {
  const ak = ayAnahtar();
  const l = S.tx.filter((t) => giderMi(t) && t.odeme?.tip === 'kart' && t.odeme.kartId === d.id && t.tarih.startsWith(ak));
  if (!l.length) return '';
  const m = new Map();
  for (const t of l) m.set(t.kategori, (m.get(t.kategori) || 0) + t.tutar);
  return `<div class="uye-liste"><div class="uye-baslik">Bu ay bu kartla harcanan · ${para(l.reduce((a, t) => a + t.tutar, 0))}</div>
    ${[...m].sort((a, b) => b[1] - a[1]).map(([k, v]) => `<div class="uye-mini"><span class="sub-logo" style="width:24px;height:24px;font-size:14px;background:${katRenk(k)}22"><i>${kategori(k).ikon}</i></span><span>${esc(kategori(k).ad)}</span><b>${para(v)}</b></div>`).join('')}</div>`;
}
// Üyelik ödendi: kredi kartına bağlıysa kartın borcuna eklenir (harcama kart ödenince düşer),
// banka kartı ya da kartsızsa hemen harcama olarak kayıtlara düşer.
function subOde(s) {
  if (!s) return;
  const ak = ayAnahtar();
  const kart = S.debts.find((d) => d.id === s.kartId);
  const ref = doc(kol('tx'));
  const veri = { tutar: s.tutar, tur: 'gider', kategori: 'abonelik', tarih: bugunS(), not: s.ad, urun: s.ad, icerik: [s.ad], kim: S.user.uid, ekleyen: S.user.uid, subId: s.id,
    ...(kart ? { odeme: { tip: 'kart', kartId: kart.id } } : {}), zaman: serverTimestamp() };
  yaz(setDoc(ref, veri)); odemeEtki(veri, 1);
  yaz(updateDoc(doc(kol('subs'), s.id), { odenenAylar: arrayUnion(ak) }));
  toast(kart && borcluKart(kart) ? `${s.ad} ödendi · ${kartKisa(kart)} borcuna eklendi` : `${s.ad} ödendi, kayıtlara eklendi`, 'Geri Al', () => {
    yaz(deleteDoc(ref)); odemeEtki(veri, -1);
    yaz(updateDoc(doc(kol('subs'), s.id), { odenenAylar: arrayRemove(ak) }));
  }, 4500);
}

function borcSheet(d) {
  const yeni = !d;
  d = d || { tur: 'kart' };
  sheetAc(`
    <h3>${yeni ? 'Kart / Borç Ekle' : 'Düzenle'}</h3>
    <form id="bf">
      <label class="alan"><span>Ad</span><input name="banka" required value="${esc(d.banka || '')}" placeholder="Örn: Kaan Garanti"></label>
      <div class="yan-yana" style="grid-template-columns:1fr 90px">
        <label class="alan"><span>Kısa Ad (Seçim Ekranında)</span><input name="kisa" maxlength="16" value="${esc(d.kisa || '')}" placeholder="${esc(kisaOneri(d.banka || ''))}"></label>
        <label class="alan"><span>Renk</span><input name="renk" type="color" value="${esc(kartRenk(d))}" style="padding:4px;height:48px"></label>
      </div>
      <label class="alan"><span>Kimin Kartı</span><select name="sahip">${(S.hane.members || []).map((u) => `<option value="${u}" ${u === kartSahip(d) ? 'selected' : ''}>${esc(kisiAdi(u))}</option>`).join('')}</select></label>
      <label class="alan"><span>Tür</span><select name="tur">${Object.entries(BORC_TUR).map(([k, v]) => `<option value="${k}" ${k === d.tur ? 'selected' : ''}>${v}</option>`).join('')}</select></label>
      <p class="ipucu f-banka" style="margin:0 0 12px">Banka kartında borç tutulmaz; bu karta bağladığın üyelikler burada toplanır.</p>
      <label class="alan f-yemek"><span>Karttaki Bakiye (₺)</span><input name="bakiye" inputmode="decimal" value="${esc(sayiAlan(d.bakiye))}" placeholder="0"></label>
      <p class="ipucu f-yemek" style="margin:0 0 12px">Yemek kartına yükleme Gelir → Yemek Kartı ile eklenir; bununla yapılan alışverişler bakiyeden düşer.</p>
      <div class="yan-yana f-borc">
        <label class="alan"><span>Güncel Borç (₺)</span><input name="kalan" inputmode="decimal" value="${esc(sayiAlan(d.kalan))}" placeholder="0"></label>
        <label class="alan"><span>Son Ödeme Günü</span><input name="gun" type="number" min="1" max="31" inputmode="numeric" value="${esc(d.gun || '')}" placeholder="1-31"></label>
      </div>
      <div class="yan-yana f-borc">
        <label class="alan"><span>Aylık Faiz (%)</span><input name="faiz" inputmode="decimal" value="${esc(sayiAlan(d.faiz))}" placeholder="Örn: 3,58"></label>
        <label class="alan f-kart"><span>Kart Limiti (₺)</span><input name="limit" inputmode="decimal" value="${esc(sayiAlan(d.limit))}" placeholder="Asgari oranı için"></label>
      </div>
      <div class="yan-yana f-borc">
        <label class="alan f-kart"><span>Asgari Ödeme (₺)</span><input name="asgari" inputmode="decimal" value="${esc(sayiAlan(d.asgari))}" placeholder="Boşsa hesaplanır"></label>
        <label class="alan f-kredi"><span>Aylık Ödeme (₺)</span><input name="taksit" inputmode="decimal" value="${esc(sayiAlan(d.taksit))}"></label>
      </div>
      <p class="ipucu f-kart" style="margin:0 0 12px">Asgari ödeme boşsa limite göre hesaplanır: 100 bin ₺'ye kadar %20, 200 bin ₺'ye kadar %30, üstü %40 (BDDK, Kasım 2026). Ekstrendeki tutarı yazarsan o geçerli olur.</p>
      <label class="alan"><span>Not</span><input name="not" value="${esc(d.not || '')}"></label>
      <button class="btn ana tam">${yeni ? 'Kaydet' : 'Güncelle'}</button>
      ${yeni ? '' : '<button class="btn tehlike tam" type="button" id="sil" style="margin-top:8px">Sil</button>'}
    </form>`, (sh) => {
    const turSec = $('[name=tur]', sh);
    const goster = () => {
      const t = turSec.value;
      const bk = t === 'banka' || t === 'yemek';
      sh.querySelectorAll('.f-borc').forEach((x) => x.classList.toggle('gizli', bk));
      sh.querySelectorAll('.f-banka').forEach((x) => x.classList.toggle('gizli', t !== 'banka'));
      sh.querySelectorAll('.f-yemek').forEach((x) => x.classList.toggle('gizli', t !== 'yemek'));
      sh.querySelectorAll('.f-kart').forEach((x) => x.classList.toggle('gizli', t !== 'kart'));
      sh.querySelectorAll('.f-kredi').forEach((x) => x.classList.toggle('gizli', t === 'kart' || bk));
    };
    turSec.onchange = goster; goster();
    $('#bf', sh).onsubmit = (e) => {
      e.preventDefault();
      const f = new FormData(e.target);
      const tur = f.get('tur'), banka = tur === 'banka' || tur === 'yemek';
      const veri = {
        banka: f.get('banka').trim(), tur, kalan: banka ? 0 : sayi(f.get('kalan')), gun: banka ? null : (parseInt(f.get('gun'), 10) || null),
        faiz: banka ? null : (sayi(f.get('faiz')) || null),
        limit: tur === 'kart' ? (sayi(f.get('limit')) || null) : null, asgari: tur === 'kart' ? (sayi(f.get('asgari')) || null) : null,
        taksit: tur !== 'kart' && !banka ? (sayi(f.get('taksit')) || null) : null,
        not: f.get('not').trim(), kisa: f.get('kisa').trim() || null, renk: f.get('renk') || null, sahip: f.get('sahip') || null,
        ...(tur === 'yemek' ? { bakiye: Math.round(sayi(f.get('bakiye')) * 100) / 100 } : {}),
      };
      if (yeni) yaz(addDoc(kol('debts'), { ...veri, baslangic: veri.kalan, odenenAylar: [], ilkAy: ayAnahtar(), ekleyen: S.user.uid, zaman: serverTimestamp() }));
      else yaz(setDoc(doc(kol('debts'), d.id), veri, { merge: true }));
      sheetKapat(); toast('Kaydedildi');
    };
    $('#sil', sh)?.addEventListener('click', () => {
      if (!confirmSil(sh)) return;
      yaz(deleteDoc(doc(kol('debts'), d.id)));
      kartUyelikleri(d.id).forEach((s) => yaz(updateDoc(doc(kol('subs'), s.id), { kartId: deleteField() })));
      sheetKapat(); toast('Silindi');
    });
  });
}
// Tarayıcı onay penceresi yerine iki dokunuşla silme
function confirmSil(sh) {
  const b = $('#sil', sh);
  if (b.dataset.emin) return true;
  b.dataset.emin = '1'; b.textContent = 'Emin misin? Tekrar dokun'; return false;
}

// ---------- Para aktarımı: nakit ↔ banka kartı, ek hesaptan banka kartına, banka kartından kart/ek hesap ödemesi ----------
// Hedef kredi kartı / ek hesapsa kart ödemesi olarak kaydedilir (borç düşer, "Ödendi" işaretlenir); değilse "transfer" kaydı.
function aktarSheet(t, kaynak0) {
  const yeni = !t;
  sheetAc(`
    <h3>${yeni ? '⇄ Para Aktar' : '⇄ Aktarımı Düzenle'}</h3>
    <p class="ipucu" style="margin:-6px 0 12px">Gider/gelir sayılmaz; sadece hesaplar arasında para yer değiştirir.</p>
    <form id="af">
      <label class="alan"><span>Tutar (₺)</span><input name="tutar" inputmode="decimal" required value="${esc(sayiAlan(t?.tutar ?? ''))}" placeholder="Ne kadar?"></label>
      <div class="odeme-baslik">Nereden?</div><div id="a-kaynak">${odemeSecim(t?.odeme || kaynak0 || null)}</div>
      <div class="odeme-baslik" style="margin-top:8px">Nereye?</div><div id="a-hedef">${odemeSecim(t?.hedef || null)}</div>
      <div id="a-ozet" class="ipucu" style="margin:6px 0 10px;min-height:18px"></div>
      <label class="alan"><span>Tarih</span><input name="tarih" type="date" value="${t?.tarih || bugunS()}"></label>
      <label class="alan"><span>Not (isteğe bağlı)</span><input name="not" value="${esc(t?.not || '')}" placeholder="Örn: ATM'den çektim"></label>
      <button class="btn ana tam">${yeni ? 'Aktar' : 'Kaydet'}</button>
      ${yeni ? '' : '<button type="button" class="btn tam" id="sil" style="margin-top:8px;color:var(--gider)">Sil</button>'}
    </form>`, (sh) => {
    let kaynak = null, hedef = null;
    const ayni = () => kaynak && hedef && (kaynak.tip === 'nakit' ? hedef.tip === 'nakit' : kaynak.kartId === hedef.kartId);
    const ozet = () => {
      const k = hedef?.tip === 'kart' && S.debts.find((d) => d.id === hedef.kartId);
      $('#a-ozet', sh).textContent = ayni() ? '⚠️ Nereden ve nereye aynı olamaz' : !kaynak || !hedef ? '' : borcluKart(k)
        ? `${hesapAd(kaynak)} → ${kartKisa(k)} ${k.tur === 'kmh' ? 'ek hesap' : 'kart'} ödemesi (borçtan düşer)` : `${hesapAd(kaynak)} → ${hesapAd(hedef)}`;
    };
    odemeBagla($('#a-kaynak', sh), (o) => { kaynak = o; ozet(); });
    odemeBagla($('#a-hedef', sh), (o) => { hedef = o; ozet(); });
    if (yeni) setTimeout(() => $('[name=tutar]', sh).focus(), 250);
    $('#sil', sh)?.addEventListener('click', () => { if (!confirmSil(sh)) return; sheetKapat(); kayitSil(t.id); });
    $('#af', sh).onsubmit = (e) => {
      e.preventDefault();
      const f = new FormData(e.target);
      const tutar = Math.round(sayi(f.get('tutar')) * 100) / 100;
      if (!(tutar > 0)) return toast('Tutar gir');
      if (!kaynak) return toast('Paranın nereden çıktığını seç');
      if (!hedef) return toast('Paranın nereye gittiğini seç');
      if (ayni()) return toast('Nereden ve nereye aynı olamaz');
      aktarKaydet({ tutar, kaynak, hedef, tarih: f.get('tarih') || bugunS(), not: f.get('not').trim() }, t);
      sheetKapat();
    };
  });
}

// Ortak kayıt · hedef kredi kartı/ek hesap → kart ödemesi · diğer → transfer
// eski: düzenlenen kayıt (önce etkisi geri alınıp silinir)
function aktarKaydet(v, eski) {
  const { tutar, kaynak, hedef, tarih, not } = v;
  if (eski) { yaz(deleteDoc(doc(kol('tx'), eski.id))); odemeEtki(eski, -1); borcIsaret(eski, -1); }
  const ref = doc(kol('tx'));
  const kim = eski?.kim || S.user.uid, ekleyen = eski?.ekleyen || S.user.uid;
  const geriAl = (veri, mesaj) => toast(mesaj, 'Geri Al', () => { yaz(deleteDoc(ref)); odemeEtki(veri, -1); }, 4500);
  const hk = hedef.tip === 'kart' && S.debts.find((d) => d.id === hedef.kartId);
  if (borcluKart(hk)) {
    const veri = { tutar, tur: 'gider', kategori: 'borc', tarih, not: not || `${hk.banka} ödemesi`, urun: `${hk.banka} ödemesi`, kim, ekleyen,
      borcId: hk.id, borcDus: true, odeme: kaynak, zaman: serverTimestamp() };
    yaz(setDoc(ref, veri)); odemeEtki(veri, 1);
    const g = { odenenAylar: arrayUnion(tarih.slice(0, 7)) };
    yaz(updateDoc(doc(kol('debts'), hk.id), g));
    return toast(`${kartKisa(hk)} ödemesi kaydedildi · ${hesapAd(kaynak)} −${para(tutar)}`);
  }
  const veri = { tutar, tur: 'transfer', kategori: 'transfer', tarih, not, odeme: kaynak, hedef, kim, ekleyen, zaman: eski?.zaman || serverTimestamp() };
  yaz(setDoc(ref, veri)); odemeEtki(veri, 1);
  if (eski) return toast(`Güncellendi · ${hesapAd(kaynak)} → ${hesapAd(hedef)} · ${para(tutar)}`); // düzenlemede Geri Al eskiyi geri getiremez, gösterme
  return geriAl(veri, `${hesapAd(kaynak)} → ${hesapAd(hedef)} · ${para(tutar)}`);
}
const hesapKey = (o) => o?.tip === 'kart' ? o.kartId : o?.tip || '';
const hesapVar = (o) => o?.tip === 'nakit' || (o?.tip === 'kart' && S.debts.some((d) => d.id === o.kartId));
// Bu sayfada sayılan hareketler: aktarım ve kart/ek hesap ödemesi
const trHareket = (t) => t.tur === 'transfer' || (t.tur === 'gider' && t.kategori === 'borc');
// Son kullanılan güzergâhlar (Garanti Ek → Ziraat, Ziraat → Nakit…): tek dokunuşla seç
function trRotalar() {
  const r = [], gor = new Set();
  for (const t of S.tx) {
    if (!trHareket(t) || !t.odeme) continue;
    const h = t.tur === 'transfer' ? t.hedef : { tip: 'kart', kartId: t.borcId };
    const a = hesapKey(t.odeme) + '>' + hesapKey(h);
    if (gor.has(a) || !hesapVar(t.odeme) || !hesapVar(h)) continue;
    gor.add(a); r.push([t.odeme, h]);
    if (r.length >= 4) break;
  }
  return r;
}
const hesapCip = (o) => { const k = o?.tip === 'kart' && S.debts.find((d) => d.id === o.kartId); return k ? kartMini(k, 'kucuk') : '<span class="kart-mini kucuk nakit-mini"><b>₺</b></span>'; };

// ----- Transfer sayfası: 1 Nereden → 2 Tutar → 3 Nereye (sırayla, tek tek sorar) -----
function transferSayfa() {
  const T = S.tr || (S.tr = { adim: 1, tarih: bugunS() });
  if (!T.adim) T.adim = 1;
  const tut = sayi(T.tutar);
  const ad = ['Nereden', 'Tutar', 'Nereye'];
  const ozetAdim = (n) => n === 1 ? (T.kaynak ? esc(hesapAd(T.kaynak)) : '') : n === 2 ? (tut > 0 ? para(tut) : '') : (T.hedef ? esc(hesapAd(T.hedef)) : '');
  const adimlar = `<div class="tr-adimlar">${ad.map((a, i) => { const n = i + 1, bitti = n < T.adim; return `<button type="button" class="${n === T.adim ? 'aktif' : bitti ? 'bitti' : ''}" ${bitti ? `data-adim="${n}"` : 'disabled'}><b>${bitti ? '✓' : n}</b><span>${a}</span>${bitti ? `<small>${ozetAdim(n)}</small>` : ''}</button>`; }).join('')}</div>`;
  let govde = '';
  if (T.adim === 1) {
    const rotalar = trRotalar();
    govde = `<div class="tr-soru">Para hangi karttan / hesaptan çıktı?</div>
      <div id="tf-kaynak">${odemeSecim(T.kaynak || null)}</div>
      ${rotalar.length ? `<div class="tr-alt-baslik">Ya da son yaptıkların</div><div class="tr-rotalar">${rotalar.map(([k, h], i) => `<button type="button" data-rota="${i}"><span>${esc(hesapAd(k))}</span><i>→</i><span>${esc(hesapAd(h))}</span></button>`).join('')}</div>` : ''}`;
  } else if (T.adim === 2) {
    govde = `<div class="tr-soru">Ne kadar?</div>
      <div class="tr-secilen">${hesapCip(T.kaynak)}<span>hesabından çıkan tutar</span></div>
      <div class="tr-tutar"><input id="tf-tutar" inputmode="decimal" value="${esc(T.tutar || '')}" placeholder="0" autocomplete="off"><span>₺</span></div>
      <button type="button" class="btn ana tam" id="tf-devam">Devam →</button>`;
  } else {
    govde = `<div class="tr-soru">Para hangi karta / hesaba gitti?</div>
      <div class="tr-secilen">${hesapCip(T.kaynak)}<span>→ ${para(tut)}</span></div>
      <div id="tf-hedef">${odemeSecim(T.hedef || null, { haric: T.kaynak?.kartId })}</div>
      <div id="tf-son" class="${T.hedef ? '' : 'gizli'}">
        <div id="tf-ozet" class="tr-ozet"></div>
        <div class="tr-iki">
          <label class="alan"><span>Tarih</span><input id="tf-tarih" type="date" value="${esc(T.tarih || bugunS())}"></label>
          <label class="alan"><span>Not</span><input id="tf-not" value="${esc(T.not || '')}" placeholder="İsteğe bağlı"></label>
        </div>
        <button class="btn ana tam" id="tf-kaydet">Kaydet</button>
      </div>`;
  }
  const liste = S.tx.filter(trHareket);
  const hesaplar = [...S.debts.filter((d) => d.tur === 'banka'), ...S.debts.filter((d) => d.tur === 'kmh'), ...S.debts.filter((d) => d.tur === 'kart')].sort((a, b) => (anaMi(a) ? 0 : 1) - (anaMi(b) ? 0 : 1));
  const deger = (d) => bakiyeli(d) ? `<b class="gelir-y">${para(d.bakiye || 0)}</b><small>bakiye</small>` : (d.kalan || 0) < 0 ? `<b class="gelir-y">+${para(-d.kalan)}</b><small>hesapta</small>` : `<b class="gider-y">${para(d.kalan || 0)}</b><small>borç</small>`;
  return `<div class="ust"><button class="geri-btn" data-sekme="kartlar" aria-label="Geri">${IKON.geri}</button><div style="flex:1"><h1>Transfer</h1><div class="alt">Hesaptan hesaba para · gider sayılmaz</div></div></div>
  ${adimlar}
  <form id="tf" class="kart tr-form">${govde}</form>
  <h2>Hesaplarım</h2>
  <div class="kart param-kart">
    <div class="param-satir"><span>💵 Nakit</span><b class="gelir-y">${para(S.hane.nakit || 0)}</b><small>cüzdan</small></div>
    ${hesaplar.map((d) => `<div class="param-satir"><span>${kartMini(d, 'kucuk')} ${esc(kartKisa(d))}</span>${deger(d)}</div>`).join('')}
  </div>
  <h2>Son Transferler</h2>
  ${liste.length ? gunGrupla(liste, 40) : '<div class="liste"><div class="bos">Henüz transfer yok.</div></div>'}`;
}
function baglaTransfer() {
  const T = S.tr;
  const git = (n) => { T.adim = n; ciz(); window.scrollTo(0, 0); if (n === 2) setTimeout(() => $('#tf-tutar')?.focus(), 60); };
  app.querySelectorAll('[data-adim]').forEach((b) => (b.onclick = () => git(+b.dataset.adim)));
  $('#tf').onsubmit = (e) => e.preventDefault();
  if (T.adim === 1) {
    // Kart seçilince hemen tutara geç
    app.querySelectorAll('#tf-kaynak [data-odeme]').forEach((b) => (b.onclick = () => {
      const v = b.dataset.odeme;
      T.kaynak = v === 'nakit' ? { tip: 'nakit' } : { tip: 'kart', kartId: v };
      if (T.hedef && hesapKey(T.hedef) === hesapKey(T.kaynak)) T.hedef = null;
      git(2);
    }));
    const rotalar = trRotalar();
    app.querySelectorAll('[data-rota]').forEach((b) => (b.onclick = () => { const [k, h] = rotalar[+b.dataset.rota]; T.kaynak = k; T.hedef = h; git(2); }));
    return;
  }
  if (T.adim === 2) {
    const inp = $('#tf-tutar');
    inp.oninput = () => (T.tutar = inp.value);
    const devam = () => { if (!(sayi(T.tutar) > 0)) { toast('Tutarı yaz'); inp.focus(); return; } inp.blur(); git(3); };
    $('#tf-devam').onclick = devam;
    inp.onkeydown = (e) => { if (e.key === 'Enter') { e.preventDefault(); devam(); } };
    setTimeout(() => inp.focus(), 60);
    return;
  }
  // 3: Nereye — nakitten nakite olmaz
  if (T.kaynak?.tip === 'nakit') $('#tf-hedef [data-odeme="nakit"]')?.remove();
  const ozet = () => {
    const k = T.kaynak?.tip === 'kart' && S.debts.find((d) => d.id === T.kaynak.kartId);
    const h = T.hedef?.tip === 'kart' && S.debts.find((d) => d.id === T.hedef.kartId);
    if (!T.hedef) return;
    const ne = borcluKart(h) ? `${h.tur === 'kmh' ? 'ek hesap' : 'kart'} ödemesi, borçtan düşer` : 'aktarım';
    $('#tf-ozet').textContent = `${hesapAd(T.kaynak)} → ${hesapAd(T.hedef)} · ${para(sayi(T.tutar))} · ${ne}${k && k.tur === 'kart' ? ' · kredi kartından çekiliyor: nakit avans, kart borcu artar' : ''}`;
  };
  odemeBagla($('#tf-hedef'), (o) => { T.hedef = o; $('#tf-son').classList.toggle('gizli', !o); ozet(); });
  $('#tf-tarih').onchange = (e) => (T.tarih = e.target.value);
  $('#tf-not').oninput = (e) => (T.not = e.target.value);
  $('#tf-kaydet').onclick = () => {
    const tutar = Math.round(sayi(T.tutar) * 100) / 100;
    if (!(tutar > 0)) return git(2);
    if (!T.kaynak) return git(1);
    if (!T.hedef) return toast('Paranın gittiği kartı seç');
    if (hesapKey(T.kaynak) === hesapKey(T.hedef)) return toast('Aynı hesaba aktarılamaz');
    document.activeElement?.blur?.();
    aktarKaydet({ tutar, kaynak: T.kaynak, hedef: T.hedef, tarih: T.tarih || bugunS(), not: (T.not || '').trim() });
    S.tr = { adim: 1, tarih: bugunS() };
    ciz(); window.scrollTo(0, 0);
  };
  ozet();
}

// Kart / borç ödemesi: ne kadar → nereden → ne zaman; altta sonuç önceden görünür. Kayıt biçimi değişmedi.
function odemeSheet(d) {
  const asg = Math.round(aylikOdeme(d) * 100) / 100, borc = d.kalan || 0;
  const asgAd = d.tur === 'kart' ? 'Asgari' : d.tur === 'kmh' ? 'Bu ayki faiz' : 'Aylık ödeme';
  const secenek = [...(asg > 0 && asg < borc ? [['asg', asgAd, asg]] : []), ...(borc > 0 ? [['tum', 'Tamamı', borc]] : []), ['baska', 'Başka tutar', null]];
  let sec = secenek.length === 1 ? 'baska' : d.tur !== 'kart' && asg > 0 && asg < borc ? 'asg' : null;
  // Kaynak: bakiyesi ya da ek hesabı olan hesaplar (kredi kartıyla kart ödenmez); kartın sahibinin hesapları önce
  const sahip = kartSahip(d);
  const hesaplar = odemeKartlari().filter((x) => (x.tur === 'banka' || x.tur === 'kmh') && x.id !== d.id).sort((x, y) => (kartSahip(x) === sahip ? 0 : 1) - (kartSahip(y) === sahip ? 0 : 1));
  const varsayilan = hesaplar.some((x) => x.id === anaHesapId()) ? anaHesapId() : null;
  const durum = (x) => x.tur === 'banka' ? `<b>${para(x.bakiye || 0)}</b><small>var</small>` : (x.kalan || 0) < 0 ? `<b>${para(-x.kalan)}</b><small>var</small>` : `<b class="gider-y">${para(x.kalan || 0)}</b><small>borçlu</small>`;
  const satir = (id, gorsel, ad, alt, sag) => `<button type="button" class="os-satir ${id === varsayilan ? 'secili' : ''}" data-odeme="${id}"><i class="os-yuv"></i>${gorsel}<span class="os-ad"><b>${ad}</b><small>${alt}</small></span><span class="os-sag">${sag}</span></button>`;
  const dun = new Date(); dun.setDate(dun.getDate() - 1);
  sheetAc(`
    <div class="os-bas">${kartMini(d, 'kucuk')}<div><h3>${esc(kartKisa(d))} ödemesi</h3><small>Borç ${para(borc)}</small></div></div>
    <form id="of" class="os">
      <h4>Ne kadar ödedin?</h4>
      <div class="os-tutar" style="--n:${secenek.length}">${secenek.map(([id, ad, v]) => `<button type="button" data-sec-tutar="${id}">${ad}${v ? `<b>${para(v)}</b>` : '<b>Yaz</b>'}</button>`).join('')}</div>
      <input name="tutar" id="os-yaz" class="gizli" inputmode="decimal" autocomplete="off" enterkeyhint="done" placeholder="Tutarı yaz" aria-label="Ödediğin tutar">
      <h4>Hangi hesaptan?</h4>
      <div class="os-liste" id="o-kaynak">
        ${hesaplar.map((x) => satir(x.id, kartMini(x, 'kucuk'), esc(kartKisa(x)), x.tur === 'banka' ? 'Banka kartı' : 'Ek hesap', durum(x))).join('')}
        ${satir('nakit', '<span class="kart-mini kucuk nakit-mini"><b>₺</b></span>', 'Nakit', 'Cüzdan', `<b>${para(S.hane.nakit || 0)}</b><small>var</small>`)}
      </div>
      <h4>Ne zaman?</h4>
      <div class="os-gun"><button type="button" data-gun="${bugunS()}" class="secili">Bugün</button><button type="button" data-gun="${ymd(dun)}">Dün</button><button type="button" data-gun="">Başka gün</button></div>
      <input name="tarih" type="date" class="gizli" value="${bugunS()}" max="${bugunS()}" aria-label="Ödeme tarihi">
      <details class="os-diger"><summary>Borcu elle güncelledim</summary><label><input type="checkbox" name="elle"><span>Bu ödemeyi borçtan tekrar düşme, yalnız kaydını tut</span></label></details>
      <div class="os-sonuc" id="os-sonuc" aria-live="polite"></div>
      <button class="btn ana tam" id="os-kaydet">Ödemeyi Kaydet</button>
    </form>`, (sh) => {
    let kaynak = null;
    const f = $('#of', sh), yazi = $('#os-yaz', sh), tarih = f.elements.tarih;
    const tutarAl = () => sec === 'baska' ? sayi(yazi.value) : sec ? Math.round(secenek.find((x) => x[0] === sec)[2] * 100) / 100 : 0;
    const yenile = () => {
      const t = tutarAl(), k = kaynak?.tip === 'kart' ? S.debts.find((x) => x.id === kaynak.kartId) : null;
      sh.querySelectorAll('[data-sec-tutar]').forEach((b) => b.classList.toggle('secili', b.dataset.secTutar === sec));
      const hazir = t > 0 && kaynak, sonuc = [];
      if (hazir) {
        const kalan = Math.round((borc - t) * 100) / 100;
        sonuc.push(f.elements.elle.checked ? `${esc(kartKisa(d))} borcu değişmez` : kalan >= 0 ? `${esc(kartKisa(d))} borcu <b>${para(kalan)}</b> olur` : `<em>Borçtan ${para(-kalan)} fazla ödüyorsun</em>`);
        if (k?.tur === 'kmh') { const y = (k.kalan || 0) + t; sonuc.push(y > 0 ? `${esc(kartKisa(k))} borcu <b>${para(y)}</b> olur` : `${esc(kartKisa(k))} hesabında <b>${para(-y)}</b> kalır`); }
        else { const y = Math.round(((k ? k.bakiye || 0 : S.hane.nakit || 0) - t) * 100) / 100, ad = k ? esc(kartKisa(k)) : 'Nakit'; sonuc.push(y >= 0 ? `${ad} hesabında <b>${para(y)}</b> kalır` : `<em>${ad} kaydında ${para(-y)} eksik görünüyor</em>`); }
      }
      $('#os-sonuc', sh).innerHTML = sonuc.map((x) => `<div>${x}</div>`).join('');
      const kb = $('#os-kaydet', sh);
      kb.textContent = hazir ? `${para(t)} ödemeyi kaydet` : !(t > 0) ? 'Tutarı seç' : 'Hesabı seç';
      kb.classList.toggle('bekle', !hazir);
    };
    odemeBagla($('#o-kaynak', sh), (o) => { kaynak = o; yenile(); });
    sh.querySelectorAll('[data-sec-tutar]').forEach((b) => (b.onclick = () => { sec = b.dataset.secTutar; yazi.classList.toggle('gizli', sec !== 'baska'); if (sec === 'baska') yazi.focus(); else yazi.blur(); yenile(); }));
    if (sec === 'baska') yazi.classList.remove('gizli');
    yazi.addEventListener('input', yenile);
    yazi.onkeydown = (e) => { if (e.key === 'Enter') { e.preventDefault(); yazi.blur(); } };
    sh.querySelectorAll('.os-gun [data-gun]').forEach((b) => (b.onclick = () => {
      sh.querySelectorAll('.os-gun [data-gun]').forEach((x) => x.classList.toggle('secili', x === b));
      tarih.classList.toggle('gizli', !!b.dataset.gun);
      if (b.dataset.gun) tarih.value = b.dataset.gun;
    }));
    f.elements.elle.onchange = yenile;
    f.onsubmit = (e) => {
      e.preventDefault();
      const tutar = tutarAl();
      if (!(tutar > 0)) return toast('Ne kadar ödediğini seç');
      if (!kaynak) return toast('Hangi hesaptan ödediğini seç');
      const gun = tarih.value || bugunS();
      const veri = { tutar, tur: 'gider', kategori: 'borc', tarih: gun, not: `${d.banka} ödemesi`, urun: `${d.banka} ödemesi`, kim: S.user.uid, ekleyen: S.user.uid, borcId: d.id,
        borcDus: !f.elements.elle.checked, odeme: kaynak, zaman: serverTimestamp() };
      yaz(addDoc(kol('tx'), veri)); odemeEtki(veri, 1);
      yaz(updateDoc(doc(kol('debts'), d.id), { odenenAylar: arrayUnion(gun.slice(0, 7)) }));
      sheetKapat(); toast('Ödeme kaydedildi');
    };
  });
}

function subSheet(s) {
  const yeni = !s;
  s = s || { aktif: true };
  const ak = ayAnahtar();
  const odendi = (s.odenenAylar || []).includes(ak);
  const kartlar = odemeKartlari();
  sheetAc(`
    <h3 style="display:flex;align-items:center;gap:10px">${yeni ? 'Üyelik Ekle' : `${subLogo(s, 32)}${esc(s.ad)}`}</h3>
    <form id="sf">
      <label class="alan"><span>Ad</span><input name="ad" required value="${esc(s.ad || '')}" placeholder="Örn: Netflix"></label>
      <div class="yan-yana">
        <label class="alan"><span>Aylık Tutar (₺)</span><input name="tutar" inputmode="decimal" required value="${esc(sayiAlan(s.tutar))}"></label>
        <label class="alan"><span>Her Ayın Kaçı</span><input name="gun" type="number" min="1" max="31" required inputmode="numeric" value="${esc(s.gun || '')}"></label>
      </div>
      <label class="alan"><span>Hangi Karttan</span><select name="kartId"><option value="">Seçilmedi</option>${kartlar.map((k) => `<option value="${k.id}" ${k.id === s.kartId ? 'selected' : ''}>💳 ${esc(k.banka)} (${esc(BORC_TUR[k.tur])})</option>`).join('')}</select></label>
      ${kartlar.length ? '' : '<p class="ipucu" style="margin:-4px 0 12px">Kart eklemek için: Kartlarım → + Kart / Borç Ekle</p>'}
      <div class="yan-yana">
        <label class="alan"><span>Durum</span><select name="aktif"><option value="1" ${s.aktif !== false ? 'selected' : ''}>Aktif</option><option value="0" ${s.aktif === false ? 'selected' : ''}>Durduruldu</option></select></label>
        <label class="alan"><span>Logo İçin Site</span><input name="site" value="${esc(s.site || '')}" placeholder="${esc(logoSite({ ad: s.ad || '' }) || 'örn: netflix.com')}" autocapitalize="off" inputmode="url"></label>
      </div>
      <label class="alan"><span>Not</span><input name="not" value="${esc(s.not || '')}"></label>
      <button class="btn ana tam">${yeni ? 'Kaydet' : 'Güncelle'}</button>
      ${!yeni && !odendi && s.aktif !== false ? '<button class="btn tam" type="button" id="odendi" style="margin-top:8px">Bu Ay Ödendi</button>' : ''}
      ${!yeni && odendi ? '<button class="btn tam" type="button" id="odenmedi" style="margin-top:8px">Bu Ayki Ödendi İşaretini Kaldır</button>' : ''}
      ${yeni ? '' : '<button class="btn tehlike tam" type="button" id="sil" style="margin-top:8px">Üyeliği Sil</button>'}
    </form>`, (sh) => {
    $('#sf', sh).onsubmit = (e) => {
      e.preventDefault();
      const f = new FormData(e.target);
      const gun = parseInt(f.get('gun'), 10) || 1;
      const veri = { ad: f.get('ad').trim(), tutar: sayi(f.get('tutar')), gun, aktif: f.get('aktif') === '1', not: f.get('not').trim(),
        kartId: f.get('kartId') || null, site: f.get('site').trim().toLowerCase() || null };
      if (yeni) {
        // Ödeme günü bu ay geçtiyse ilk ödeme gelecek ay
        const b = new Date();
        const ilk = b.getDate() > gun ? ayAnahtar(new Date(b.getFullYear(), b.getMonth() + 1, 1)) : ayAnahtar(b);
        yaz(addDoc(kol('subs'), { ...veri, odenenAylar: [], ilkAy: ilk, ekleyen: S.user.uid, zaman: serverTimestamp() }));
      } else yaz(setDoc(doc(kol('subs'), s.id), veri, { merge: true }));
      sheetKapat(); toast('Kaydedildi');
    };
    $('#odendi', sh)?.addEventListener('click', () => { sheetKapat(); subOde(s); });
    $('#odenmedi', sh)?.addEventListener('click', () => { yaz(updateDoc(doc(kol('subs'), s.id), { odenenAylar: arrayRemove(ak) })); sheetKapat(); toast('İşaret kaldırıldı (kayıt varsa Kayıtlar\'dan sil)', null, null, 4000); });
    $('#sil', sh)?.addEventListener('click', () => { if (confirmSil(sh)) { yaz(deleteDoc(doc(kol('subs'), s.id))); sheetKapat(); toast('Silindi'); } });
  });
}

// ----- Kategoriler (düzenleme ekranı) -----
const KORUNAN = ['diger', 'diger_g']; // silinemez
function kategorilerSayfa() {
  return `<div class="ust"><button class="geri-btn" data-sekme="ayar" aria-label="Geri">${IKON.geri}</button><div style="flex:1"><h1>Kategoriler</h1><div class="alt">Satıra dokun: düzenle · Artı: gruba yeni kategori</div></div></div>
  ${GRUPLAR.map((g) => `<div class="kart kat-grup">
    <div class="kat-grup-ust"><span class="g-ikon">${g.ikon}</span><b>${esc(g.ad)}</b>${g.gelir ? '<span class="rozet tamam">Gelir</span>' : ''}<button class="kat-dgm" data-gduz="${g.id}">Düzenle</button><button class="kat-dgm arti" data-kekle="${g.id}" aria-label="${esc(g.ad)} grubuna kategori ekle">${IKON.arti}</button></div>
    ${g.alt.map((id) => `<button class="kat-satir" data-kduz="${id}" data-grup="${g.id}">${katIkon(id)}<span class="ad">${esc(kategori(id).ad)}</span><small>${(URUNLER[id] || []).length ? (URUNLER[id] || []).length + ' ürün' : ''}</small><i>›</i></button>`).join('')}
  </div>`).join('')}
  <button class="btn tam" id="grup-ekle" style="margin-top:12px">+ Yeni Ana Kategori</button>
  ${S.hane.kategoriAyar ? '<button class="btn tam tehlike" id="kat-sifirla" style="margin-top:8px">Varsayılan Kategorilere Dön</button>' : ''}`;
}
function katAyarKaydet(degistir) {
  const a = kategoriAyarKopya();
  degistir(a);
  kategoriAyarUygula(a); ciz(true); // anında göster
  yaz(updateDoc(hRef(), { kategoriAyar: a }));
}
function baglaKategoriler() {
  app.querySelectorAll('[data-gduz]').forEach((b) => (b.onclick = () => grupSheet(GRUPLAR.find((g) => g.id === b.dataset.gduz))));
  app.querySelectorAll('[data-kduz]').forEach((b) => (b.onclick = () => katSheet(b.dataset.kduz, b.dataset.grup)));
  app.querySelectorAll('[data-kekle]').forEach((b) => (b.onclick = () => katSheet(null, b.dataset.kekle)));
  $('#grup-ekle').onclick = () => grupSheet(null);
  $('#kat-sifirla')?.addEventListener('click', () => {
    const b = $('#kat-sifirla');
    if (!b.dataset.emin) { b.dataset.emin = '1'; b.textContent = 'Emin misin? Tüm değişiklikler gider. Tekrar dokun'; return; }
    yaz(updateDoc(hRef(), { kategoriAyar: deleteField() })); kategoriAyarUygula(null); ciz(true); toast('Varsayılan kategorilere dönüldü');
  });
}
function grupSheet(g) {
  const yeni = !g;
  sheetAc(`<h3>${yeni ? 'Yeni Ana Kategori' : 'Ana Kategoriyi Düzenle'}</h3>
    <form id="gf">
      <div class="yan-yana" style="grid-template-columns:90px 1fr">
        <label class="alan"><span>İkon</span><input name="ikon" value="${esc(g?.ikon || '📁')}" maxlength="4" style="text-align:center;font-size:24px"></label>
        <label class="alan"><span>Ad</span><input name="ad" required value="${esc(g?.ad || '')}" placeholder="Örn: Çocuk"></label>
      </div>
      ${yeni ? '<label class="alan" style="display:flex;gap:10px;align-items:center"><input type="checkbox" name="gelir" style="width:22px;height:22px"><span style="margin:0">Bu bir gelir grubu</span></label>' : ''}
      <p class="ipucu" style="margin:0 0 12px">İkon için klavyeden bir emoji seç.</p>
      <button class="btn ana tam">${yeni ? 'Ekle' : 'Kaydet'}</button>
      ${!yeni && g.id !== 'diger' && g.id !== 'gelir' ? '<button class="btn tehlike tam" type="button" id="sil" style="margin-top:8px">Ana Kategoriyi Sil</button>' : ''}
    </form>`, (sh) => {
    $('#gf', sh).onsubmit = (e) => {
      e.preventDefault();
      const f = new FormData(e.target);
      const ad = f.get('ad').trim(), ikon = f.get('ikon').trim() || '📁';
      if (!ad) return;
      katAyarKaydet((a) => {
        if (yeni) a.gruplar.splice(a.gruplar.length - 1, 0, { id: 'g_' + rastgeleKod(6), ad, ikon, alt: [], ...(f.get('gelir') ? { gelir: true } : {}) });
        else Object.assign(a.gruplar.find((x) => x.id === g.id), { ad, ikon });
      });
      sheetKapat(); toast(yeni ? 'Ana kategori eklendi' : 'Kaydedildi');
    };
    $('#sil', sh)?.addEventListener('click', () => {
      if (!confirmSil(sh)) return;
      katAyarKaydet((a) => {
        const i = a.gruplar.findIndex((x) => x.id === g.id);
        const [silinen] = a.gruplar.splice(i, 1);
        const hedef = a.gruplar.find((x) => x.id === (silinen.gelir ? 'gelir' : 'diger')) || a.gruplar[a.gruplar.length - 1];
        hedef.alt.push(...silinen.alt.filter((id) => !hedef.alt.includes(id))); // içindeki kategoriler kaybolmasın
      });
      sheetKapat(); toast('Silindi, içindeki kategoriler "Diğer"e taşındı', null, null, 3500);
    });
  });
}
function katSheet(id, grupId) {
  const yeni = !id;
  const k = yeni ? { ad: '', ikon: '🏷️' } : kategori(id);
  let urunler = [...(URUNLER[id] || [])];
  const grup = GRUPLAR.find((g) => g.id === grupId);
  const cipler = () => urunler.map((u, i) => `<span class="urun-cip">${esc(u)}<button type="button" data-usil="${i}" aria-label="Kaldır">✕</button></span>`).join('') || '<span class="ipucu" style="margin:0">Henüz ürün yok</span>';
  sheetAc(`<h3>${yeni ? 'Yeni Kategori' : 'Kategoriyi Düzenle'}</h3>
    <form id="kf2">
      <div class="yan-yana" style="grid-template-columns:90px 1fr">
        <label class="alan"><span>İkon</span><input name="ikon" value="${esc(k.ikon)}" maxlength="4" style="text-align:center;font-size:24px"></label>
        <label class="alan"><span>Ad</span><input name="ad" required value="${esc(k.ad)}" placeholder="Örn: Bebek Bezi"></label>
      </div>
      <div class="yan-yana">
        <label class="alan"><span>Ana Kategori</span><select name="grup">${GRUPLAR.filter((g) => !!g.gelir === !!grup?.gelir).map((g) => `<option value="${g.id}" ${g.id === grupId ? 'selected' : ''}>${g.ikon} ${esc(g.ad)}</option>`).join('')}</select></label>
        <label class="alan"><span>Renk</span><input name="renk" type="color" value="${yeni ? '#7a45e6' : katRenk(id)}" style="padding:4px;height:48px"></label>
      </div>
      <label class="alan"><span>Ürünler (Ekle sayfasında seçilebilir)</span></label>
      <div class="urun-cipler" id="ucip">${cipler()}</div>
      <div class="giris" style="margin:10px 0 14px"><input id="yeni-urun" placeholder="Ürün ekle, örn: Tuvalet Kağıdı" autocomplete="off" enterkeyhint="done"><button type="button" class="ekle" id="urun-ekle">Ekle</button></div>
      <button class="btn ana tam" type="submit">${yeni ? 'Kategoriyi Ekle' : 'Kaydet'}</button>
      ${!yeni && !KORUNAN.includes(id) ? '<button class="btn tehlike tam" type="button" id="sil" style="margin-top:8px">Kategoriyi Sil</button>' : ''}
      ${!yeni ? '<p class="ipucu" style="margin-top:10px">Silinen kategorideki eski kayıtlar silinmez, raporlarda görünmeye devam eder.</p>' : ''}
    </form>`, (sh) => {
    const yenile = () => { $('#ucip', sh).innerHTML = cipler(); bagla(); };
    const bagla = () => sh.querySelectorAll('[data-usil]').forEach((b) => (b.onclick = () => { urunler.splice(+b.dataset.usil, 1); yenile(); }));
    bagla();
    const urunEkle = () => {
      const v0 = $('#yeni-urun', sh).value.trim(); if (!v0) return;
      const v = v0.charAt(0).toLocaleUpperCase('tr-TR') + v0.slice(1);
      if (!urunler.includes(v)) urunler.push(v);
      $('#yeni-urun', sh).value = ''; yenile(); $('#yeni-urun', sh).focus();
    };
    $('#urun-ekle', sh).onclick = urunEkle;
    $('#yeni-urun', sh).onkeydown = (e) => { if (e.key === 'Enter') { e.preventDefault(); urunEkle(); } };
    $('#kf2', sh).onsubmit = (e) => {
      e.preventDefault();
      const f = new FormData(e.target);
      const ad = f.get('ad').trim(); if (!ad) return;
      const yeniId = id || 'k_' + rastgeleKod(6);
      const hedefGrup = f.get('grup');
      katAyarKaydet((a) => {
        a.kat[yeniId] = { ad, ikon: f.get('ikon').trim() || '🏷️', renk: f.get('renk'), gelir: !!grup?.gelir };
        a.urunler[yeniId] = urunler;
        for (const g of a.gruplar) g.alt = g.alt.filter((x) => x !== yeniId);
        a.gruplar.find((g) => g.id === hedefGrup).alt.push(yeniId);
      });
      sheetKapat(); toast(yeni ? 'Kategori eklendi' : 'Kaydedildi');
    };
    $('#sil', sh)?.addEventListener('click', () => {
      if (!confirmSil(sh)) return;
      katAyarKaydet((a) => { for (const g of a.gruplar) g.alt = g.alt.filter((x) => x !== id); });
      sheetKapat(); toast('Kategori silindi');
    });
  });
}

// ----- Ayarlar -----
// Claude Notları: kullanıcının uygulama için istediği geliştirmeler (hane.claudeNotlar). Claude ~/.korkmazgider/oku.mjs claude ile okur.
function claudeSayfa() {
  const l = (S.hane.claudeNotlar || []).filter((x) => !x.yapildi).sort((a, b) => (a.zaman || 0) - (b.zaman || 0));
  const bek = l.length; let no = 0;
  const duz = l.find((x) => x.id === S.cnDuz);
  if (duz) return `<div class="ust"><button class="geri-btn" id="cn-geri" aria-label="Geri">${IKON.geri}</button><h1>Maddeyi Düzenle</h1></div>
  <div class="kart"><textarea id="cn-duz" rows="8" class="not-alan">${esc(duz.metin)}</textarea>
  <button class="btn ana tam" id="cn-kaydet" style="margin-top:12px">Kaydet</button><button class="btn tam" id="cn-vazgec" style="margin-top:8px">Vazgeç</button></div>`;
  return `<div class="ust"><button class="geri-btn" data-sekme="ayar" aria-label="Geri">${IKON.geri}</button><div style="flex:1"><h1>Claude Notları</h1><div class="alt">${bek ? `${bek} madde bekliyor` : 'Uygulamaya eklenecek geliştirmeler'}</div></div></div>
  <div class="kart">
    <p style="font-size:14px;color:var(--soluk);margin:0 0 10px">Uygulamaya eklenmesini istediğin her şeyi madde madde yaz. Claude'a "Claude notlarına bak, yap" demen yeter.</p>
    <textarea id="cn-yeni" rows="4" class="not-alan" placeholder="Örn: Rapor sayfasına geçen ayla karşılaştırma ekle"></textarea>
    <button class="btn ana tam" id="cn-ekle" style="margin-top:10px">+ Madde Ekle</button>
  </div>
  <div class="liste">${l.length ? l.map((x) => `<div class="al-satir"><button class="al-tik" data-cntik="${x.id}" aria-label="Tamamlandı"><span></span></button><button class="cn-metin" data-cn="${x.id}"><b>${++no}.</b> ${esc(x.metin)}</button><button class="al-sil" data-cnsil="${x.id}" aria-label="Sil">✕</button></div>`).join('') : '<div class="bos">Bekleyen madde yok.</div>'}</div>
  <p style="font-size:12.5px;color:var(--soluk);margin:10px 4px 0">Yuvarlak: tamamlandı · Yazı: düzenle · ✕ iki kez: sil</p>`;
}
function baglaClaude() {
  const kaydetC = (dizi) => { S.hane.claudeNotlar = dizi; yaz(updateDoc(hRef(), { claudeNotlar: dizi })); ciz(true); };
  if (S.cnDuz) {
    const kapat = () => { S.cnDuz = null; ciz(); window.scrollTo(0, KONUM.cnListe || 0); };
    $('#cn-geri').onclick = kapat; $('#cn-vazgec').onclick = kapat;
    $('#cn-kaydet').onclick = () => {
      const metin = $('#cn-duz').value.trim(); if (!metin) return;
      const id = S.cnDuz; S.cnDuz = null;
      kaydetC((S.hane.claudeNotlar || []).map((x) => (x.id === id ? { ...x, metin, duzenleyen: S.user.uid } : x))); window.scrollTo(0, KONUM.cnListe || 0); toast('Kaydedildi');
    };
    return;
  }
  $('#cn-ekle').onclick = () => {
    const metin = $('#cn-yeni').value.trim(); if (!metin) { $('#cn-yeni').focus(); return; }
    $('#cn-yeni').value = '';
    kaydetC([...(S.hane.claudeNotlar || []), { id: rastgeleKod(10), metin, zaman: Date.now(), ekleyen: S.user.uid, yapildi: false }]);
    toast('Madde eklendi');
  };
  app.querySelectorAll('[data-cntik]').forEach((b) => (b.onclick = () => {
    kaydetC((S.hane.claudeNotlar || []).filter((x) => x.id !== b.dataset.cntik)); toast('Tamamlandı ✓');
  }));
  app.querySelectorAll('[data-cnsil]').forEach((b) => (b.onclick = () => {
    if (!b.dataset.emin) { b.dataset.emin = '1'; b.textContent = 'Sil?'; b.style.color = 'var(--gider)'; b.style.fontWeight = '700'; return; }
    kaydetC((S.hane.claudeNotlar || []).filter((x) => x.id !== b.dataset.cnsil)); toast('Madde silindi');
  }));
  app.querySelectorAll('[data-cn]').forEach((b) => (b.onclick = () => { KONUM.cnListe = window.scrollY; S.cnDuz = b.dataset.cn; ciz(); window.scrollTo(0, 0); }));
}

function ayarSayfa() {
  const dolu = (S.hane.members || []).length >= 2;
  const bek = (S.hane.claudeNotlar || []).filter((x) => !x.yapildi).length;
  const anahtar = !!S.hane.geminiAnahtar;
  const kurulu = matchMedia('(display-mode: standalone)').matches || navigator.standalone;
  const ic = (ikon, renk, ad, alt, sag = '') => `<span class="ay-ikon" style="--ar:${renk}">${IKON[ikon]}</span><span class="ay-ad"><b>${ad}</b>${alt ? `<small>${alt}</small>` : ''}</span>${sag}`;
  const ok = '<i class="ay-ok">›</i>';
  return `
  <div class="ust"><button class="geri-btn" data-sekme="${S.ayarDonus || 'ana'}" aria-label="Geri">${IKON.geri}</button><h1>Ayarlar</h1></div>
  <h2 class="ay-baslik">Para</h2>
  <div class="liste">
    <button class="ay-satir" data-sekme="transfer">${ic('transfer', '#2f8cff', 'Transfer', 'Hesaplar arası aktar, kart öde, nakit çek', ok)}</button>
    <button class="ay-satir" data-sekme="kategoriler">${ic('izgara', '#e08a1e', 'Kategoriler', 'Kategori ve ürünleri ekle, değiştir, sil', ok)}</button>
  </div>
  <h2 class="ay-baslik">Görünüm</h2>
  <div class="sekmeler">${[['otomatik', 'Otomatik'], ['acik', 'Açık'], ['koyu', 'Koyu']].map(([id, ad]) => `<button data-tema="${id}" class="${temaAl() === id ? 'aktif' : ''}">${ad}</button>`).join('')}</div>
  <p class="ay-not">Otomatik, telefonunun ayarına uyar. Yalnız bu telefonda geçerli.</p>
  <h2 class="ay-baslik">Tasarım</h2>
  <div class="sekmeler">${[['klasik', 'Klasik'], ['yeni', 'Yeni']].map(([id, ad]) => `<button data-ana="${id}" class="${anaTur() === id ? 'aktif' : ''}">${ad}</button>`).join('')}</div>
  <p class="ay-not">Yeni: büyük sayılar, kişiye göre renkli çubuklar, harcadıkça dolan kategoriler. Yalnız bu telefonda değişir.</p>
  <h2 class="ay-baslik">Hane</h2>
  <div class="liste">
    <div class="ay-satir">${ic('kisiler', '#14a564', 'Üyeler', '', `<span class="ay-sag">${(S.hane.members || []).map((u) => kisiRozet(u)).join('')}</span>`)}</div>
    ${dolu ? '' : `<div class="ay-ic"><p>Eşini davet et: linki gönder ya da kodu kendisi girsin.</p>
      <div class="kod">${esc(S.hid)}</div>
      <div class="ay-dgm"><button class="btn kucuk ana" id="paylas">Davet Linkini Gönder</button><button class="btn kucuk" id="kopyala">Kodu Kopyala</button></div></div>`}
  </div>
  <h2 class="ay-baslik">Bildirimler</h2>
  <div class="liste"><button class="ay-satir" id="bildirim">${ic('telefon', '#e08a1e', 'Harcama ve gelir bildirimi', !bildirimDestegi() ? "Önce uygulamayı ana ekrana ekle, oradan aç" : Notification.permission === 'denied' ? 'Telefon ayarlarından izin ver' : bildirimAcik() ? 'Dokununca deneme bildirimi gelir' : 'Biriniz ekleyince ikinize de gelir', `<span class="rozet ${bildirimAcik() ? 'tamam' : 'uyari'}">${bildirimAcik() ? 'Açık' : 'Kapalı'}</span>${ok}`)}</button></div>
  <h2 class="ay-baslik">Sesli Giriş</h2>
  <details class="liste ay-ac" ${anahtar ? '' : 'open'}><summary class="ay-satir">${ic('mik', '#e5484d', 'Konuşarak kayıt ekle', '', `<span class="rozet ${anahtar ? 'tamam' : 'uyari'}">${anahtar ? 'Açık' : 'Kurulmadı'}</span>${ok}`)}</summary>
    <div class="ay-ic"><p>Google AI Studio'dan ücretsiz bir Gemini anahtarı al, buraya yapıştır. Bir kez yeter, eşinin telefonunda da çalışır.</p>
    <div class="sifre-kutu"><input id="gemini" type="password" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="${anahtar ? '•••••••• (kayıtlı)' : 'Anahtarı buraya yapıştır'}" style="width:100%;height:46px;padding:0 50px 0 12px;border-radius:14px;border:1px solid var(--cizgi);background:var(--kart2);font-size:16px"><button type="button" class="goz" id="gemini-goz" aria-label="Göster">${IKON.goz}</button></div>
    <div class="ay-dgm"><button class="btn kucuk ana" id="gemini-kaydet">Kaydet</button>${anahtar ? '<button class="btn kucuk tehlike" id="gemini-sil">Kaldır</button>' : ''}</div></div>
  </details>
  <h2 class="ay-baslik">Verilerim</h2>
  <div class="liste">
    <button class="ay-satir" id="csv">${ic('indir', '#0f9d8a', 'Harcamaları indir', "Excel'de açılır (CSV)", ok)}</button>
    <button class="ay-satir" id="json">${ic('indir', '#5b6b8c', 'Tam yedek indir', 'Bütün kayıtlar tek dosyada (JSON)', ok)}</button>
  </div>
  <h2 class="ay-baslik">Uygulama</h2>
  <div class="liste">
    <button class="ay-satir" id="guncelle">${ic('yenile', '#7a45e6', 'Güncellemeyi denetle', `Kurulu sürüm v${SURUM}`, ok)}</button>
    <button class="ay-satir" id="claude-ac" data-sekme="claude">${ic('notlar', '#c2643a', 'Claude Notları', 'Uygulamada olmasını istediklerini yaz', `${bek ? `<span class="rozet uyari">${bek} bekliyor</span>` : ''}${ok}`)}</button>
    ${kurulu ? '' : `<div class="ay-satir">${ic('telefon', '#3a7bd5', 'Ana ekrana ekle', "Safari'de Paylaş, sonra Ana Ekrana Ekle")}</div>`}
  </div>
  <div class="liste ay-son"><button class="ay-satir" id="cikis">${ic('cikis', '#e5484d', 'Çıkış yap', esc(S.user.email))}</button></div>
  <p class="surum">KorkmazGider v${SURUM}</p>`;
}
function indir(ad, icerik, tip) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([icerik], { type: tip }));
  a.download = ad; document.body.appendChild(a); a.click(); a.remove();
}
function butceSayfa() {
  const b = S.hane.butce || {};
  const katlar = GRUPLAR.filter((g) => !g.gelir).flatMap((g) => g.alt);
  const ak = ayAnahtar();
  const harcanan = (id) => S.tx.filter((t) => giderMi(t) && t.kategori === id && t.tarih.startsWith(ak)).reduce((a, t) => a + t.tutar, 0);
  return `<div class="ust"><button class="geri-btn" data-sekme="ayar" aria-label="Geri">${IKON.geri}</button><div style="flex:1"><h1>🎯 Aylık Bütçeler</h1><div class="alt">Kategori başına aylık sınır · ikiniz için ortak</div></div></div>
  <p class="ipucu" style="margin:0 0 12px">Boş bırakılan kategoride sınır yok. Sınırın %80'ine gelince ve aşınca kayıt eklerken uyarır.</p>
  <form id="butce-form" class="kart butce-kart">
    ${katlar.map((id) => { const h = harcanan(id); return `<label class="butce-satir"><span>${kategori(id).ikon} ${esc(kategori(id).ad)}${h ? `<small>bu ay ${para(h)}</small>` : ''}</span><input data-bt="${id}" inputmode="decimal" value="${esc(sayiAlan(b[id] || ''))}" placeholder="—" enterkeyhint="next"><em>₺</em></label>`; }).join('')}
  </form>
  <button class="btn ana tam" id="bt-k" style="margin-top:14px">Kaydet</button>`;
}
function baglaButce() {
  $('#butce-form').onsubmit = (e) => e.preventDefault();
  const girisler = [...app.querySelectorAll('[data-bt]')];
  girisler.forEach((i, n) => (i.onkeydown = (e) => { if (e.key === 'Enter') { e.preventDefault(); if (girisler[n + 1]) girisler[n + 1].focus(); else i.blur(); } }));
  $('#bt-k').onclick = () => {
    const yeni = {};
    girisler.forEach((i) => { const v = sayi(i.value); if (v > 0) yeni[i.dataset.bt] = v; });
    document.activeElement?.blur?.();
    S.hane.butce = yeni;
    yaz(updateDoc(hRef(), { butce: yeni }));
    S.sekme = 'ayar'; ciz(); window.scrollTo(0, 0); toast('Bütçeler kaydedildi');
  };
}
// Kayıttan sonra: kategori bu ay bütçenin %80'ini / tamamını geçtiyse uyar
function butceUyar(katId, ekTutar) {
  const sinir = S.hane.butce?.[katId]; if (!sinir) return '';
  const ak = ayAnahtar();
  const top = S.tx.filter((t) => giderMi(t) && t.kategori === katId && t.tarih.startsWith(ak)).reduce((a, t) => a + t.tutar, 0) + ekTutar;
  if (top >= sinir) return ` · ⚠️ ${kategori(katId).ad} bütçesi aşıldı (${para(top)} / ${para(sinir)})`;
  if (top >= sinir * 0.8) return ` · ${kategori(katId).ad} bütçesinin %${ekli(Math.round((top / sinir) * 100))}`;
  return '';
}
function baglaAyar() {
  app.querySelectorAll('[data-ana]').forEach((b) => (b.onclick = () => { try { localStorage.setItem('kg-ana', b.dataset.ana); } catch {} tasarimUygula(); ciz(true); }));
  app.querySelectorAll('[data-tema]').forEach((b) => (b.onclick = () => { temaUygula(b.dataset.tema); ciz(true); }));
  $('#guncelle').onclick = () => guncelle(true);
  $('#bildirim').onclick = () => { if (!bildirimDestegi()) toast("Safari'de Paylaş, sonra Ana Ekrana Ekle. Uygulamayı oradan aç.", null, null, 5000); else if (Notification.permission === 'denied') bildirimSor(); else bildirimAc(); };
  const link = `${location.origin}${location.pathname}?katil=${S.hid}`;
  $('#paylas')?.addEventListener('click', async () => {
    const metin = `KorkmazGider'e katıl: ${link}`;
    if (navigator.share) { try { await navigator.share({ title: 'KorkmazGider', text: metin }); } catch {} }
    else { await navigator.clipboard?.writeText(metin); toast('Link kopyalandı'); }
  });
  $('#kopyala')?.addEventListener('click', async () => { await navigator.clipboard?.writeText(S.hid); toast('Kod kopyalandı'); });
  $('#gemini-goz').onclick = () => { const i = $('#gemini'); i.type = i.type === 'password' ? 'text' : 'password'; };
  $('#gemini-kaydet').onclick = () => {
    const v = $('#gemini').value.trim();
    if (v.length < 20) { toast('Anahtarı tam yapıştır'); return; }
    yaz(updateDoc(hRef(), { geminiAnahtar: v }));
    toast('Sesli giriş açıldı 🎤 Ana sayfada mikrofona bas');
  };
  $('#gemini-sil')?.addEventListener('click', () => { yaz(updateDoc(hRef(), { geminiAnahtar: deleteField() })); toast('Anahtar kaldırıldı'); });
  $('#csv').onclick = () => {
    const satirlar = [['Tarih', 'Tür', 'Kategori', 'Açıklama', 'Tutar', 'Kim']].concat(
      S.tx.map((t) => [t.tarih, t.tur, kategori(t.kategori).ad, t.not || '', String(t.tutar).replace('.', ','), t.kim === 'ortak' ? 'Ortak' : kisiAdi(t.kim)]));
    indir(`korkmazgider-${bugunS()}.csv`, '﻿' + satirlar.map((r) => r.map((x) => `"${String(x).replace(/"/g, '""')}"`).join(';')).join('\n'), 'text/csv;charset=utf-8');
  };
  $('#json').onclick = () => {
    const temiz = (l) => l.map(({ zaman, duzenleme, ...r }) => r);
    indir(`korkmazgider-yedek-${bugunS()}.json`, JSON.stringify({ surum: SURUM, tarih: new Date().toISOString(), uyeler: S.hane.names, hane: (({ geminiAnahtar, ...r }) => r)(S.hane), tx: temiz(S.tx), subs: temiz(S.subs), debts: temiz(S.debts) }, null, 2), 'application/json');
  };
  $('#cikis').onclick = cikisSor;
}

// ---------- Sağa kaydır = geri (tek elle; ekranın her yerinden) ----------
function geriHedef() {
  if (!$('#sheet').hidden) return () => sheetKapat();
  if (S.sekme === 'ana' && S.ekle.adim !== 'grup') return () => $('#geri-adim')?.click();
  if (S.sekme === 'kategoriler' || S.sekme === 'butce') return () => sekmeGit('ayar', true);
  if (S.sekme === 'claude') return () => { if (S.cnDuz) { S.cnDuz = null; ciz(); window.scrollTo(0, KONUM.cnListe || 0); } else sekmeGit('ayar', true); };
  if (S.sekme === 'kapanis' || S.sekme === 'transfer' || S.sekme === 'maasplan') return () => sekmeGit('kartlar', true);
  if (S.sekme === 'ayar') return () => sekmeGit(S.ayarDonus || 'ana', true);
  return null;
}
(() => {
  let x0 = 0, y0 = 0, t0 = 0, dx = 0, durum = null, hedef = null, sheette = false, els = []; // durum: null | 'x' | 'iptal'
  const ESIK = () => Math.min(120, innerWidth * 0.3);
  const ogeler = () => {
    if (sheette) return [$('#sheet')];
    const sayfa = app.querySelector('.sayfa');
    return sayfa ? [...sayfa.children] : []; // tek tek kaydırılır: alttaki sabit yazı çubuğu yerinden oynamasın
  };
  const uygula = (x, gecis) => {
    for (const el of els) { el.style.transition = gecis || 'none'; el.style.transform = x ? `translate3d(${x}px,0,0)` : ''; }
    if (sheette) $('#sheet-arka').style.opacity = String(Math.max(0, 1 - x / innerWidth));
  };
  const temizle = (liste) => liste.forEach((el) => { el.style.transition = ''; el.style.transform = ''; el.style.boxShadow = ''; });
  document.addEventListener('touchstart', (e) => {
    durum = null; dx = 0; hedef = null; els = [];
    if (e.touches.length !== 1 || !S.hane || BASILI || KAYIT) { durum = 'iptal'; return; }
    if (e.target.closest?.('.kaydir, input[type=range], .yatay-kaydir, .odeme-secim, .hizli-cipler, .tr-rotalar')) { durum = 'iptal'; return; }
    hedef = geriHedef();
    if (!hedef) { durum = 'iptal'; return; }
    sheette = !$('#sheet').hidden;
    x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; t0 = performance.now();
  }, { passive: true, capture: true });
  document.addEventListener('touchmove', (e) => {
    if (durum === 'iptal' || !hedef) return;
    const mx = e.touches[0].clientX - x0, my = e.touches[0].clientY - y0;
    if (!durum) {
      if (Math.abs(mx) < 10 && Math.abs(my) < 10) return;
      if (mx > 0 && Math.abs(mx) > Math.abs(my) * 1.4) { durum = 'x'; els = ogeler(); document.activeElement?.blur?.(); if (!sheette) els.forEach((el) => (el.style.boxShadow = '-10px 0 24px rgba(0,0,0,.10)')); }
      else { durum = 'iptal'; return; }
    }
    if (e.cancelable) e.preventDefault();
    dx = Math.max(0, mx);
    uygula(dx);
  }, { passive: false, capture: true });
  const bitir = () => {
    if (durum !== 'x' || !hedef) { durum = null; hedef = null; return; }
    const hiz = dx / Math.max(1, performance.now() - t0);
    const git = dx >= ESIK() || (hiz > 0.5 && dx > 30);
    const h = hedef, liste = els, sh = sheette;
    durum = null; hedef = null; els = [];
    if (!git) { uygula(0, 'transform .25s cubic-bezier(.2,.9,.3,1)'); setTimeout(() => temizle(liste), 260); return; }
    // Bırakınca sayfa sağa atılır, önceki sayfa soldan hafifçe kayarak gelir
    liste.forEach((el) => { el.style.transition = 'transform .22s cubic-bezier(.3,.7,.4,1)'; el.style.transform = `translate3d(${innerWidth}px,0,0)`; });
    if (sh) $('#sheet-arka').style.transition = 'opacity .22s';
    setTimeout(() => {
      temizle(liste);
      if (sh) $('#sheet-arka').style.transition = '';
      gecissiz(h); // parmakla çekişin kendi animasyonu var
      if (sh) return;
      const yeni = [...(app.querySelector('.sayfa')?.children || [])];
      yeni.forEach((el) => { el.style.transition = 'none'; el.style.transform = 'translate3d(-28%,0,0)'; el.style.opacity = '.6'; });
      requestAnimationFrame(() => requestAnimationFrame(() => {
        yeni.forEach((el) => { el.style.transition = 'transform .28s cubic-bezier(.2,.9,.3,1), opacity .28s'; el.style.transform = ''; el.style.opacity = ''; });
        setTimeout(() => yeni.forEach((el) => { el.style.transition = ''; }), 300);
      }));
    }, 210);
  };
  document.addEventListener('touchend', bitir, { capture: true });
  document.addEventListener('touchcancel', bitir, { capture: true });
})();

// ---------- Güncelleme ----------
// Kullanıcı bir şey yazıyor / form dolduruyorsa sayfa kendiliğinden yenilenmez
function mesgul() {
  const a = document.activeElement;
  if (!$('#sheet').hidden || KAYIT || BASILI) return true;
  if (a && a.matches?.('input, textarea, select')) return true;
  if (['hizli', 'not-yeni', 'al-yeni', 'cn-yeni', 'cn-duz'].some((id) => document.getElementById(id)?.value)) return true;
  if (S.sekme === 'ana' && S.ekle?.adim !== 'grup') return true;
  if (S.sekme === 'transfer' && (S.tr?.adim || 1) > 1) return true;
  if (S.sekme === 'claude' && S.cnDuz) return true;
  return false;
}
// Yayındaki sürümü okur; farklıysa önbelleği temizleyip yeniden yükler (veriler Firebase'de, silinmez).
async function yayindakiSurum() {
  try {
    const t = await (await fetch('js/app.js?k=' + Date.now(), { cache: 'reload' })).text();
    return (t.match(/const SURUM = '([^']+)'/) || [])[1] || null;
  } catch { return null; }
}
async function guncelle(elle = false) {
  if (elle) toast('Kontrol ediliyor…', null, null, 4000);
  const yeni = await yayindakiSurum();
  if (!elle && (!yeni || yeni === SURUM)) return;
  if (elle && !yeni) { toast('Kontrol edilemedi, internet bağlantısını kontrol et'); return; }
  if (elle && yeni === SURUM) { toast(`Zaten en güncel sürüm (v${SURUM}) ✓`); return; }
  if (elle) toast(`v${yeni} yükleniyor…`, null, null, 4000);
  if (!elle) {
    if (mesgul()) { toast(`Yeni sürüm var (v${yeni})`, 'Güncelle', () => guncelle(true), 8000); return; }
  }
  try {
    const reg = await navigator.serviceWorker?.getRegistration();
    await reg?.update();
    for (const k of await caches.keys()) await caches.delete(k);
  } catch {}
  location.reload();
}
setTimeout(() => guncelle(false), 2500);
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') guncelle(false); });

// ---------- Service worker (güncellemeler) ----------
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('sw.js').then((reg) => {
    reg.update();
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') reg.update(); });
  });
  const ilkKurulum = !navigator.serviceWorker.controller;
  let yenilendi = ilkKurulum;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (yenilendi) return; yenilendi = true;
    // Yeni sürüm geldi: kullanıcı bir şey yazmıyorsa sessizce yenile
    if (!mesgul()) location.reload();
    else toast('Yeni Sürüm Hazır', 'Yenile', () => location.reload(), 10000);
  });
}
