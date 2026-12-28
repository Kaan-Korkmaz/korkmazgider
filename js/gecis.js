// Yumuşak geçişler: sayfa yana kayar, seçili düğmenin zemini yeni düğmeye süzülür.
// Yalnız görüntü: veriye dokunmaz. "Hareketi azalt" açıksa hiçbir şey oynamaz.
const SURE = 420, EGRI = 'cubic-bezier(.32,.72,0,1)';
const HAP = '.sekmeler, .seg, .menu'; // içinde kayan zemin olan düğme grupları
const SABIT = '.yazar, .cubuk-alt, .yuzen-mik'; // ekrana yapışık duran çubuklar: yana kaymaz
const SECILI = ':scope > .aktif, :scope > .secili';
let suren = null; // süren geçiş; arada ekran yeniden çizilirse kaldığı yerden devam eder
let kapali = false;
const azalt = () => kapali || !Element.prototype.animate || matchMedia('(prefers-reduced-motion: reduce)').matches;

/** fn çalışırken geçiş oynatma (parmakla geri çekmenin kendi animasyonu var). */
export function gecissiz(fn) { kapali = true; try { fn(); } finally { kapali = false; } }

/** Düğme gruplarında seçili olanın yerini ölç. */
export function hapOlc(kok) {
  return [...kok.querySelectorAll(HAP)].map((g) => { const b = g.querySelector(SECILI); return { sinif: g.classList[0], n: g.children.length, sol: b?.offsetLeft, en: b?.offsetWidth }; });
}
/** Seçim değiştiyse zemini eski yerinden yenisine kaydır. Dönen liste yarıda kalırsa tekrar oynatmak içindir. */
export function hapKaydir(kok, once, gecen = 0) {
  if (azalt()) return;
  const gruplar = [...kok.querySelectorAll(HAP)];
  if (gruplar.length !== once.length) { const m = once.find((x) => x.sinif === 'menu'), g = gruplar.find((x) => x.classList.contains('menu')); if (!m || !g) return; return hapTek(g, m, gecen); }
  gruplar.forEach((g, i) => hapTek(g, once[i], gecen));
}
function hapTek(g, o, gecen) {
  const b = g.querySelector(SECILI);
  if (!b || o.sol == null || o.sinif !== g.classList[0] || o.n !== g.children.length || o.sol === b.offsetLeft) return;
  const dx = o.sol + o.en / 2 - (b.offsetLeft + b.offsetWidth / 2);
  const oyna = (el, kare, ek) => { try { el.animate(kare, { duration: SURE, easing: EGRI, ...ek }).currentTime = gecen; } catch {} };
  oyna(b, [{ transform: `translateX(${dx}px) scaleX(${o.en / b.offsetWidth})` }, { transform: 'none' }], { pseudoElement: '::before' });
  // Yazı rengi zeminle birlikte değişsin (zemin gelmeden beyaz yazı görünmez kalıyordu)
  const diger = [...g.children].find((x) => x !== b);
  if (diger) oyna(b, [{ color: getComputedStyle(diger).color }, { color: getComputedStyle(b).color }]);
  const ikon = g.classList.contains('menu') && b.querySelector('svg');
  if (ikon) oyna(ikon, [{ transform: 'scale(.8)' }, { transform: 'scale(1.08)', offset: 0.6 }, { transform: 'none' }]);
}

// Sayfanın yana kayacak parçaları. `sabit` verilirse o parçaya kadar olan üst bölüm yerinde kalır.
function parcalar(sayfa, sabit) {
  const hepsi = [...sayfa.children].filter((x) => !x.matches(SABIT));
  const i = sabit ? hepsi.findIndex((x) => x.matches(sabit)) : -1;
  return { ust: hepsi.slice(0, i + 1), kayan: hepsi.slice(i + 1) };
}
function yeniyiOynat(kok, g, gecen) {
  const sayfa = kok.querySelector('.sayfa');
  if (!sayfa) return;
  const en = sayfa.clientWidth, p = parcalar(sayfa, g.sabit), ayar = { duration: SURE, easing: EGRI, fill: 'backwards' };
  for (const el of p.kayan) el.animate([{ transform: `translate3d(${g.yon * en}px,0,0)` }, { transform: 'none' }], ayar).currentTime = gecen;
  for (const el of p.ust) { const h = el.matches('.ust') && el.querySelector('h1'); if (h) h.animate([{ opacity: 0 }, { opacity: 1 }], ayar).currentTime = gecen; }
  for (const [sec, kare] of [['.menu', [{ transform: 'translateY(100%)' }, { transform: 'none' }]], ['.yazar, .cubuk-alt', [{ opacity: 0 }, { opacity: 1 }]]]) {
    const el = kok.querySelector(sec);
    if (el && !g.vardi[sec]) el.animate(kare, ayar).currentTime = gecen;
  }
}

/**
 * Ekranı `ciz` ile yeniden çizer; `yon` 1 ise yeni sayfa sağdan, -1 ise soldan gelir, 0 ise sayfa yerinde kalır.
 * Eski sayfa kopyalanmaz: çizimden sonra boşa çıkan gerçek öğe geçici katmana alınıp dışarı kaydırılır.
 */
export function gecisliCiz(kok, ciz, yon = 0, sabit = '') {
  if (azalt()) { bitir(); return ciz(); }
  const simdi = performance.now(), once = hapOlc(kok), eski = kok.querySelector('.sayfa');
  if (!yon || !eski) {
    const s = suren;
    ciz();
    hapKaydir(kok, once);
    if (s && s === suren && simdi - s.t0 < SURE) { yeniyiOynat(kok, s, simdi - s.t0); hapKaydir(kok, s.once, simdi - s.t0); }
    return;
  }
  bitir();
  const ust = eski.getBoundingClientRect().top;
  const yatay = [...eski.querySelectorAll('*')].filter((x) => x.scrollLeft).map((x) => [x, x.scrollLeft]);
  const eskiMenu = kok.querySelector('.menu'), eskiCubuk = kok.querySelector('.yazar, .cubuk-alt');
  ciz();
  const g = { t0: simdi, yon, sabit, once, vardi: { '.menu': !!eskiMenu, '.yazar, .cubuk-alt': !!eskiCubuk } };
  hapKaydir(kok, once);
  if (!kok.querySelector('.sayfa')) return;

  const kat = document.createElement('div');
  kat.className = 'gecis-eski'; kat.inert = true; kat.setAttribute('aria-hidden', 'true');
  // Aynı kimlikli yazı kutusu iki kez bulunmasın
  eski.querySelectorAll('input[id], textarea[id], select[id]').forEach((x) => x.removeAttribute('id'));
  Object.assign(eski.style, { position: 'absolute', left: '0', right: '0', top: ust + 'px' });
  kat.append(eski);
  const cikis = { duration: SURE, easing: EGRI, fill: 'forwards' };
  if (eskiCubuk) { if (kok.querySelector('.yazar, .cubuk-alt')) eskiCubuk.remove(); else kat.append(eskiCubuk); }
  if (eskiMenu && !kok.querySelector('.menu')) kat.append(eskiMenu);
  document.body.append(kat);
  yatay.forEach(([x, sol]) => (x.scrollLeft = sol));
  const p = parcalar(eski, sabit), en = eski.clientWidth;
  p.ust.forEach((x) => (x.style.visibility = 'hidden'));
  p.kayan.forEach((x) => x.animate([{ transform: 'none' }, { transform: `translate3d(${-yon * en}px,0,0)` }], cikis));
  if (eskiCubuk?.isConnected) eskiCubuk.animate([{ opacity: 1 }, { opacity: 0 }], { ...cikis, duration: SURE / 2 });
  if (eskiMenu?.isConnected) eskiMenu.animate([{ transform: 'none' }, { transform: 'translateY(100%)' }], cikis);
  g.kat = kat; g.saat = setTimeout(() => { if (suren === g) bitir(); }, SURE + 30);
  suren = g;
  yeniyiOynat(kok, g, 0);
}
function bitir() { if (!suren) return; clearTimeout(suren.saat); suren.kat?.remove(); suren = null; }
// iPhone'da düğmeye basma etkisi (:active) ancak sayfa dokunmayı dinliyorsa görünür
document.addEventListener('touchstart', () => {}, { passive: true });
