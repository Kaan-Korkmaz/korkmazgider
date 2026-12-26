// "200 tl bira aldık" gibi cümleleri tutar + kategori + tür + tarihe çevirir.

export const GIDER_KATEGORI = [
  { id: 'market', ad: 'Market', ikon: '🛒', k: ['market', 'migros', 'bim', 'a101', 'şok', 'carrefour', 'manav', 'kasap', 'ekmek', 'süt', 'yumurta', 'meyve', 'sebze', 'bakkal', 'pazar', 'erzak', 'deterjan', 'peynir', 'et aldık', 'tavuk', 'sucuk', 'kola', 'cips', 'temizlik', 'şampuan', 'gratis', 'watsons', 'rossmann', 'kişisel bakım'] },
  { id: 'alkol', ad: 'Alkol', ikon: '🍺', k: ['bira', 'rakı', 'şarap', 'viski', 'votka', 'alkol', 'efes', 'tuborg', 'cin', 'likör', 'içki'] },
  { id: 'su', ad: 'Su', ikon: '💧', k: ['su', 'sular', 'şişe su', 'pet su', 'su aldık', 'su aldım', 'su söyledik', 'su geldi', 'damacana', 'sucuya', 'sucudan', 'damacana su'] },
  { id: 'sigara', ad: 'Sigara', ikon: '🚬', k: ['sigara', 'tütün', 'puro', 'tekel', 'marlboro', 'parliament', 'kent', 'camel', 'winston', 'iqos', 'elektronik sigara', 'çakmak'] },
  { id: 'yemek', ad: 'Dışarıdan Yemek', ikon: '🍽️', k: ['restoran', 'lokanta', 'yemek', 'yemek yedik', 'dışarıda', 'dışarıdan', 'yemeksepeti', 'getir yemek', 'trendyol yemek', 'pizza', 'burger', 'döner', 'kebap', 'lahmacun', 'pide', 'kahve', 'starbucks', 'kafe', 'cafe', 'çay', 'tatlı', 'simit', 'tost', 'dürüm', 'paket servis', 'kahvaltı', 'çiğ köfte', 'köfte'] },
  { id: 'fatura', ad: 'Faturalar', ikon: '💡', k: ['fatura', 'elektrik', 'doğalgaz', 'doğal gaz', 'su faturası', 'internet', 'telefon faturası', 'telefon', 'gülo telefon', 'kaan telefon', 'aidat', 'turkcell', 'vodafone', 'türk telekom', 'superonline'] },
  { id: 'ulasim', ad: 'Ulaşım', ikon: '🚌', k: ['kentkart', 'kent kart', 'istanbulkart', 'dolmuş', 'taksi', 'uber', 'bitaksi', 'otobüs', 'metro', 'tramvay', 'minibüs', 'benzin', 'mazot', 'yakıt', 'otopark', 'ulaşım'] },
    { id: 'eglence', ad: 'Gezme & Sosyal', ikon: '🥂', k: ['sinema', 'konser', 'tiyatro', '101', 'okey', 'arkadaşlarla', 'dışarı çıktık', 'maç', 'bar', 'gezi', 'gezme', 'tatil', 'otel', 'eğlence', 'bowling'] },
  { id: 'oyun', ad: 'Oyun', ikon: '🎮', k: ['oyun', 'oyunu', 'steam', 'playstation', 'ps5', 'ps4', 'ps plus', 'psn', 'epic games', 'xbox', 'fifa', 'ea fc', 'valorant', 'riot', 'pubg', 'roblox'] },
  { id: 'evcil', ad: 'ACO', ikon: '🐾', k: ['aco', 'mama', 'veteriner', 'kedi', 'köpek', 'kum'] },
  { id: 'abonelik', ad: 'Üyelik/Abonelik', ikon: '🔁', k: ['netflix', 'spotify', 'youtube premium', 'disney', 'exxen', 'blutv', 'amazon prime', 'icloud', 'abonelik', 'üyelik', 'spor salonu'] },
  { id: 'faiz', ad: 'Faiz & Ücret', ikon: '📉', k: ['faiz', 'kart aidatı', 'gecikme', 'masraf'] },
  { id: 'borc', ad: 'Borç/Kart Ödemesi', ikon: '🏦', k: ['kart ödemesi', 'kredi kartı', 'kredi ödemesi', 'taksit', 'borç ödedik', 'borç ödedim', 'ekstre'] },
  // Eski kayıtlar için (ana sayfada görünmez; yeni yazılanlar Extralar'a gider)
  { id: 'saglik', ad: 'Sağlık', ikon: '💊', k: [] },
  { id: 'kira', ad: 'Kira', ikon: '🏠', k: [] },
  { id: 'ev', ad: 'Ev & Eşya', ikon: '🛋️', k: [] },
  { id: 'bakim', ad: 'Kişisel Bakım', ikon: '💇', k: [] },
  { id: 'giyim', ad: 'Giyim', ikon: '👕', k: [] },
  { id: 'teknoloji', ad: 'Teknoloji', ikon: '📱', k: [] },
  { id: 'hediye', ad: 'Hediye', ikon: '🎁', k: [] },
  // Extralar (eski "Diğer"): yazıda tanınmayan her şey buraya düşer
  { id: 'diger', ad: 'Extralar', ikon: '✨', k: ['extra', 'ekstra', 'eczane', 'ilaç', 'doktor', 'hastane', 'muayene', 'kuaför', 'berber'] },
];

export const GELIR_KATEGORI = [
  { id: 'maas', ad: 'Maaş', ikon: '💼', k: ['maaş', 'maas'] },
  { id: 'ek', ad: 'Ek İş', ikon: '💰', k: ['prim', 'ikramiye', 'freelance', 'satış yaptık', 'sattık', 'sattım', 'ek gelir', 'ek iş', 'iş', 'komisyon'] },
  { id: 'youtube', ad: 'YouTube', ikon: '▶️', k: ['youtube', 'adsense'] },
  { id: 'yemekkarti', ad: 'Yemek Kartı', ikon: '🍽️', k: ['sodexo', 'multinet', 'pluxee', 'yemek kartı', 'yemek kartına'] },
  { id: 'kira_g', ad: 'Kira Geliri', ikon: '🏘️', k: [] },
  { id: 'iade', ad: 'İade', ikon: '↩️', k: [] },
  { id: 'diger_g', ad: 'Diğer', ikon: '➕', k: [] },
];

const GELIR_ISARET = ['maaş', 'maas', 'gelir', 'yattı', 'yatırıldı', 'kazandı', 'kazandım', 'kazandık', 'prim', 'ikramiye', 'iade', 'sattık', 'sattım', 'harçlık geldi', 'para geldi', 'ödeme aldım', 'ödeme aldık', 'youtube geliri', 'youtube parası', 'adsense'];

const SAYI = { sıfır: 0, bir: 1, iki: 2, üç: 3, dört: 4, beş: 5, altı: 6, yedi: 7, sekiz: 8, dokuz: 9, on: 10, yirmi: 20, otuz: 30, kırk: 40, elli: 50, altmış: 60, yetmiş: 70, seksen: 80, doksan: 90 };

export function kucuk(s) { return s.toLocaleLowerCase('tr-TR'); }

// Alışveriş listesi: "Süt", "süt.", "Süt 1 L", "Süt (2 adet)" → aynı anahtar "süt"
const BIRIM = /(?<!\p{L})(\d+([.,]\d+)?\s*)?(kg|kilo|gr|g|gram|lt|l|litre|ml|cl|adet|tane|paket|pk|kutu|şişe|dilim|demet|kavanoz|poşet|x)(?!\p{L})/gu;
export function urunAnahtar(ad) {
  let s = kucuk(String(ad || '')).replace(/\([^)]*\)/g, ' ');
  s = s.replace(/\d+\s*['’]?\s*(lı|li|lu|lü|lık|lik|luk|lük)(?!\p{L})/gu, ' ');
  s = s.replace(BIRIM, ' ').replace(/\d+([.,]\d+)?/g, ' ');
  s = s.replace(/[^\p{L}\s]/gu, ' ').replace(/\s+/g, ' ').trim();
  return s || kucuk(String(ad || '')).trim();
}
// Tekrarları atar; aynı üründen hangisi daha ayrıntılıysa (miktarlı) onu tutar, sırayı korur
export function urunTekille(liste, mevcut = []) {
  const var_ = new Set(mevcut.map(urunAnahtar));
  const yer = new Map(), sonuc = [];
  for (const u of liste) {
    const ad = String(u || '').trim(), k = urunAnahtar(ad);
    if (!ad || var_.has(k)) continue;
    if (yer.has(k)) { const i = yer.get(k); if (ad.length > sonuc[i].length) sonuc[i] = ad; continue; }
    yer.set(k, sonuc.length); sonuc.push(ad);
  }
  return sonuc;
}

// "1.250,50" "1250" "1,5" "2.5" -> sayı
function rakamCoz(t) {
  t = t.replace(/\s/g, '');
  if (/^\d{1,3}(\.\d{3})+(,\d+)?$/.test(t)) return parseFloat(t.replace(/\./g, '').replace(',', '.'));
  if (/^\d{1,3}(,\d{3})+(\.\d+)?$/.test(t)) return parseFloat(t.replace(/,/g, ''));
  if (/^\d+,\d{1,2}$/.test(t)) return parseFloat(t.replace(',', '.'));
  return parseFloat(t);
}

// Metindeki tutarı bulur. Dönen: { tutar, bas, son } (metindeki konum) ya da null
export function tutarBul(metin) {
  const s = kucuk(metin);
  // 1) Rakamlı: "1,5 bin", "2 bin 300", "1.250", "320tl", "₺200"
  const re = /(?:₺\s*)?(\d[\d.,]*\d|\d)(\s*(?:bin|milyon))?/g;
  let m;
  const adaylar = [];
  while ((m = re.exec(s))) {
    let n = rakamCoz(m[1]);
    if (isNaN(n)) continue;
    let son = m.index + m[1].length + (s.slice(m.index).startsWith('₺') ? s.slice(m.index).match(/^₺\s*/)[0].length : 0);
    if (m[2]) {
      n *= m[2].includes('milyon') ? 1e6 : 1e3;
      son = m.index + m[0].indexOf(m[2]) + m[2].length;
      // "2 bin 300"
      const kalan = s.slice(son).match(/^\s+(\d{1,3})(?!\d|[.,]\d)/);
      if (kalan && !/^\s+\d{1,3}\s*(adet|tane|paket|şişe|kutu|kg|gr|lt|litre)/.test(s.slice(son))) { n += parseInt(kalan[1], 10); son += kalan[0].length; }
    }
    const sonra = s.slice(son);
    const paraVar = /^\s*(tl|₺|lira|try|türk lirası)\b/.test(sonra) || s.slice(Math.max(0, m.index - 2), m.index).includes('₺');
    const adetVar = /^\s*(adet|tane|paket|şişe|kutu|kg|kilo|gr|gram|lt|litre|kişi|gün|saat|dakika)\b/.test(sonra);
    const pm = sonra.match(/^\s*(tl|₺|lira|try|türk lirası)('?[a-zçğıöşü]*)?/);
    adaylar.push({ tutar: n, bas: m.index, son: son + (pm ? pm[0].length : 0), puan: (paraVar ? 10 : 0) - (adetVar ? 10 : 0) + Math.min(n, 1e6) / 1e7 });
    re.lastIndex = son;
  }
  if (adaylar.length) {
    adaylar.sort((a, b) => b.puan - a.puan);
    const e = adaylar[0];
    if (e.puan > -5) return { tutar: Math.round(e.tutar * 100) / 100, bas: e.bas, son: e.son };
  }
  // 2) Yazıyla: "iki yüz elli lira", "bin beş yüz tl"
  const kel = s.split(/(\s+)/);
  let i = 0, pos = 0;
  while (i < kel.length) {
    const w = kel[i].replace(/[^a-zçğıöşü]/g, '');
    if (w in SAYI || w === 'yüz' || w === 'bin') {
      let top = 0, grup = 0, bas = pos, son = pos, j = i, p = pos, adet = 0;
      while (j < kel.length) {
        const x = kel[j];
        const wx = x.replace(/[^a-zçğıöşü]/g, '');
        if (/^\s+$/.test(x)) { p += x.length; j++; continue; }
        if (wx in SAYI) grup += SAYI[wx];
        else if (wx === 'yüz') grup = (grup || 1) * 100;
        else if (wx === 'bin') { top += (grup || 1) * 1000; grup = 0; }
        else break;
        adet++; p += x.length; son = p; j++;
      }
      const deger = top + grup;
      const sonra = s.slice(son);
      if (deger > 0 && (/^\s*(tl|₺|lira)/.test(sonra) || adet >= 2)) {
        const pm = sonra.match(/^\s*(tl|₺|lira)('?[a-zçğıöşü]*)?/);
        return { tutar: deger, bas, son: son + (pm ? pm[0].length : 0) };
      }
      pos = p; i = j;
      continue;
    }
    pos += kel[i].length; i++;
  }
  return null;
}

function kelimeVar(s, k) {
  if (k.includes(' ')) return s.includes(k);
  // 2 harfli kelime ("su") tam kelime olmalı: "sucuk", "suyu" su sayılmaz
  return new RegExp(`(^|[^a-zçğıöşü])${k}${k.length <= 2 ? '($|[^a-zçğıöşü])' : ''}`).test(s);
}

export function kategoriBul(metin, tur) {
  const s = kucuk(metin);
  const liste = tur === 'gelir' ? GELIR_KATEGORI : GIDER_KATEGORI;
  let en = null, enUz = 0;
  for (const c of liste) for (const k of c.k) if (k.length > enUz && kelimeVar(s, k)) { en = c; enUz = k.length; }
  return en ? en.id : (tur === 'gelir' ? 'diger_g' : 'diger');
}

export function turBul(metin) {
  const s = kucuk(metin);
  return GELIR_ISARET.some((k) => kelimeVar(s, k)) ? 'gelir' : 'gider';
}

export function ymd(d) {
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

export function tarihBul(metin, bugun = new Date()) {
  const s = kucuk(metin);
  const d = new Date(bugun.getFullYear(), bugun.getMonth(), bugun.getDate());
  if (/önceki gün|evvelsi gün|öbür gün/.test(s)) d.setDate(d.getDate() - 2);
  else if (/(^|[^a-zçğıöşü])dün/.test(s)) d.setDate(d.getDate() - 1);
  return ymd(d);
}

const DOLGU = /(^|[^a-zçğıöşü0-9])(aldık|aldım|aldı|içtik|içtim|yedik|yedim|ettik|ettim|yaptık|yaptım|ödedik|ödedim|ödendi|verdik|verdim|harcadık|harcadım|tuttu|geldi|yattı|yatırıldı|için|dün|bugün|önceki gün|evvelsi gün|bir tane|tane|de|da|ve|ile|lık|lik|luk|lük)(?=[^a-zçğıöşü0-9]|$)/g;

export function notCikar(metin, t) {
  let s = metin;
  if (t) s = s.slice(0, t.bas) + ' ' + s.slice(t.son);
  s = s.replace(/₺/g, ' ');
  s = s.replace(/(^|[^a-zA-ZçğıöşüÇĞİÖŞÜ])(tl|lira|try)('?[a-zçğıöşüA-ZÇĞİÖŞÜ]*)?(?=[^a-zA-ZçğıöşüÇĞİÖŞÜ]|$)/gi, '$1 ');
  s = kucuk(s).replace(DOLGU, '$1 ').replace(DOLGU, '$1 ').replace(/[.!?]+$/g, '').replace(/\s+/g, ' ').trim();
  return s ? s.charAt(0).toLocaleUpperCase('tr-TR') + s.slice(1) : '';
}

// Ana fonksiyon
export function cumleCoz(metin, bugun = new Date()) {
  const t = tutarBul(metin);
  const tur = turBul(metin);
  const kat = kategoriBul(metin, tur);
  let not = notCikar(metin, t);
  // "extra uzay 1000" -> Uzay · "oyun aldım gta oyunu" -> Gta
  const at = kat === 'diger' ? /(^|\s)(extra|ekstra)(?=\s|$)/gi : kat === 'oyun' ? /(^|\s)(oyunu|oyun)(?=\s|$)/gi : null;
  if (at && not) { const n2 = kucuk(not).replace(at, ' ').replace(/\s+/g, ' ').trim(); if (n2) not = n2.charAt(0).toLocaleUpperCase('tr-TR') + n2.slice(1); }
  return {
    tutar: t ? t.tutar : null,
    tur,
    kategori: kat,
    tarih: tarihBul(metin, bugun),
    not,
  };
}

export function kategori(id) {
  return GIDER_KATEGORI.find((c) => c.id === id) || GELIR_KATEGORI.find((c) => c.id === id) || { id, ad: id, ikon: '•' };
}

// Kategori renkleri (grafik ve ikon zeminleri)
export const KAT_RENK = {
  market: '#22b573', sigara: '#8d8d9b', alkol: '#f4a62a', yemek: '#ff7a45', fatura: '#f5c518', kira: '#4f46e5',
  ulasim: '#2f8cff', saglik: '#ff5d8f', giyim: '#d946ef', ev: '#a8794e', bakim: '#ff8fd0', eglence: '#00c2c7',
  teknoloji: '#5b6cff', hediye: '#ff4d6d', evcil: '#b9905a', abonelik: '#9a5cff', borc: '#e5484d', diger: '#e0a100', faiz: '#b4233c', su: '#0ea5e9', oyun: '#3b82f6', youtube: '#ff3b30',
  maas: '#14b06a', ek: '#2fbf8f', yemekkarti: '#f08a24', kira_g: '#3ac0a0', iade: '#5ad1c9', diger_g: '#7cc4a0',
};
export const katRenk = (id) => KAT_RENK[id] || '#9aa0b4';

// "Ekle" sekmesi: Ana grup → kategori → ürün
export const GRUPLAR = [
  { id: 'market', ad: 'Market', ikon: '🛒', alt: ['market'] },
  { id: 'alkol', ad: 'Alkol', ikon: '🍺', alt: ['alkol'] },
  { id: 'su', ad: 'Su', ikon: '💧', alt: ['su'] },
  { id: 'sigara', ad: 'Sigara', ikon: '🚬', alt: ['sigara'] },
  { id: 'yemek', ad: 'Dışarıdan Yemek', ikon: '🍽️', alt: ['yemek'] },
  { id: 'aco', ad: 'ACO', ikon: '🐾', alt: ['evcil'] },
  { id: 'diger', ad: 'Extralar', ikon: '✨', alt: ['diger'] },
  { id: 'fatura', ad: 'Faturalar', ikon: '💡', alt: ['fatura'] },
  { id: 'ulasim', ad: 'Ulaşım', ikon: '🚌', alt: ['ulasim'] },
  { id: 'eglence', ad: 'Gezme & Sosyal', ikon: '🥂', alt: ['eglence'] },
  { id: 'oyun', ad: 'Oyun', ikon: '🎮', alt: ['oyun'] },
  { id: 'gelir', ad: 'Gelir', ikon: '💰', alt: ['maas', 'ek', 'youtube', 'yemekkarti', 'diger_g'], gelir: true },
];
export const URUNLER = {
  market: [],
  alkol: ['Bira', 'Diğer'],
  sigara: ['Tekel', 'Tütün'],
  yemek: [],
  su: [],
  fatura: ['Elektrik', 'Doğalgaz', 'Su', 'İnternet', 'Gülo Telefon', 'Kaan Telefon'],
  ulasim: ['Kent Kart', 'Dolmuş', 'Taksi'],
  eglence: ['Sinema', '101', 'Arkadaşlarla Dışarı', 'Tatil', 'Konser'],
  oyun: ['Steam', 'PS'],
  evcil: ['Mama', 'Kum', 'Atıştırmalık', 'Oyuncak', 'Veteriner'],
  abonelik: [], borc: [], diger: [],
  maas: [], ek: [], youtube: [], yemekkarti: [], diger_g: [],
};
// Ekle akışı: önce seçenek (ya da yazı), sonra tutar. kim: önce kişi sorulur. baska: "Başka" ile yazılabilir.
export const AKIS = {
  alkol: { soru: 'Ne aldınız?' },
  su: { sabit: 210 }, // tutar hazır gelir (değiştirilirse hatırlanır), son seçilen kart hatırlanır
  sigara: { soru: 'Ne aldınız?' },
  yemek: { soru: 'Nereden yediniz?', yazi: 'Örn: Burger King' },
  fatura: { soru: 'Hangi fatura?', coklu: true },
  ulasim: { soru: 'Nasıl gittiniz?' },
  eglence: { kim: true, soru: 'Ne yaptınız?', baska: true },
  oyun: { soru: 'Nereden?', baska: true, not: 'Oyun adı (isteğe bağlı)' },
  evcil: { soru: 'ACO için ne aldınız?', baska: true },
  diger: { soru: 'Ne aldınız?', yazi: 'Örn: Uzay lambası' },
  maas: { soru: 'Kimin maaşı?', kisiler: true },
  yemekkarti: { yemekKarti: true }, // "Nereye yattı?" sadece yemek kartları
};
export const grupBul = (katId) => GRUPLAR.find((g) => g.alt.includes(katId)) || GRUPLAR.find((g) => g.id === 'diger') || GRUPLAR[GRUPLAR.length - 1];

// ---------- Hanenin kendi kategori ayarı (Ayarlar → Kategoriler) ----------
const kopya = (o) => JSON.parse(JSON.stringify(o));
const VARSAYILAN = { gider: kopya(GIDER_KATEGORI), gelir: kopya(GELIR_KATEGORI), gruplar: kopya(GRUPLAR), urunler: kopya(URUNLER), renk: { ...KAT_RENK } };
const sifirla = (hedef, kaynak) => { hedef.splice(0, hedef.length, ...kopya(kaynak)); };
const objSifirla = (hedef, kaynak) => { for (const k of Object.keys(hedef)) delete hedef[k]; Object.assign(hedef, kopya(kaynak)); };

// ayar: { gruplar: [...], urunler: {katId: [...]}, kat: {katId: {ad, ikon, renk, gelir}} }
export function kategoriAyarUygula(ayar) {
  sifirla(GIDER_KATEGORI, VARSAYILAN.gider); sifirla(GELIR_KATEGORI, VARSAYILAN.gelir);
  sifirla(GRUPLAR, VARSAYILAN.gruplar); objSifirla(URUNLER, VARSAYILAN.urunler); objSifirla(KAT_RENK, VARSAYILAN.renk);
  if (!ayar) return;
  for (const [id, d] of Object.entries(ayar.kat || {})) {
    let c = GIDER_KATEGORI.find((x) => x.id === id) || GELIR_KATEGORI.find((x) => x.id === id);
    if (!c) { c = { id, ad: d.ad, ikon: d.ikon, k: [] }; const l = d.gelir ? GELIR_KATEGORI : GIDER_KATEGORI; l.splice(Math.max(0, l.length - 1), 0, c); }
    c.ad = d.ad || c.ad; c.ikon = d.ikon || c.ikon;
    if (d.renk) KAT_RENK[id] = d.renk;
    const ad = kucuk(c.ad);
    if (!c.k.includes(ad)) c.k = [...c.k, ad];
  }
  if (Array.isArray(ayar.gruplar) && ayar.gruplar.length) sifirla(GRUPLAR, ayar.gruplar);
  const gg = GRUPLAR.find((g) => g.gelir); if (gg && !gg.alt.includes('yemekkarti')) gg.alt.splice(Math.max(0, gg.alt.indexOf('diger_g')) || gg.alt.length, 0, 'yemekkarti');
  if (ayar.urunler) {
    objSifirla(URUNLER, ayar.urunler);
    // Sonradan eklenen ürün adları yazarak girişte de tanınsın
    for (const [id, l] of Object.entries(URUNLER)) {
      const c = GIDER_KATEGORI.find((x) => x.id === id) || GELIR_KATEGORI.find((x) => x.id === id);
      const eski = new Set(VARSAYILAN.urunler[id] || []);
      if (c) c.k = [...new Set([...c.k, ...l.filter((u) => !eski.has(u)).map(kucuk)])];
    }
  }
}
export function kategoriAyarKopya() {
  const kat = {};
  for (const c of GIDER_KATEGORI) kat[c.id] = { ad: c.ad, ikon: c.ikon, renk: katRenk(c.id), gelir: false };
  for (const c of GELIR_KATEGORI) kat[c.id] = { ad: c.ad, ikon: c.ikon, renk: katRenk(c.id), gelir: true };
  return { gruplar: kopya(GRUPLAR), urunler: kopya(URUNLER), kat };
}

// Bira/sigara kaydındaki adet: { n, tahmin } ya da null (bilinmiyor).
// Önce nottaki sayı ("Bira · 6 adet", "Tekel · 2 pkt"), sonra kayıttaki adet; yoksa tutar birim fiyata tam bölünüyorsa tahmin.
export function adetBul(t, birimVars) {
  const parca = String(t.not || '').split(' · ').slice(1).join(' ');
  const m = parca.match(/(?:^|\s)(\d{1,3})(?:\s*(?:adet|tane|pkt|pk|paket|kutu|şişe|bira|sigara)(?!\p{L})|\s*$)/iu);
  const notta = m ? parseInt(m[1], 10) : 0;
  if (notta && notta !== t.adet) return { n: notta, tahmin: false };
  const birim = t.birim || birimVars, tutar = t.fisToplam && t.odemeBol ? t.fisToplam : t.tutar;
  if (t.adet && (!t.birim || Math.abs(t.adet * t.birim - tutar) < 1)) return { n: t.adet, tahmin: false };
  const b = birim ? tutar / birim : 0, y = Math.round(b);
  if (y > 0 && Math.abs(b - y) < 0.01) return { n: y, tahmin: true };
  return t.adet ? { n: t.adet, tahmin: true } : null;
}
