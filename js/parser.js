// "200 tl bira aldık" gibi cümleleri tutar + kategori + tür + tarihe çevirir.

export const GIDER_KATEGORI = [
  { id: 'market', ad: 'Market', ikon: '🛒', k: ['market', 'migros', 'bim', 'a101', 'şok', 'carrefour', 'manav', 'kasap', 'ekmek', 'süt', 'yumurta', 'meyve', 'sebze', 'bakkal', 'pazar', 'erzak', 'su aldık', 'damacana', 'deterjan', 'peynir', 'et aldık', 'tavuk'] },
  { id: 'sigara', ad: 'Sigara', ikon: '🚬', k: ['sigara', 'tütün', 'puro', 'tekel', 'marlboro', 'parliament', 'kent', 'camel', 'winston', 'iqos', 'elektronik sigara', 'çakmak'] },
  { id: 'alkol', ad: 'Alkol', ikon: '🍺', k: ['bira', 'rakı', 'şarap', 'viski', 'votka', 'alkol', 'efes', 'tuborg', 'cin', 'likör', 'içki'] },
  { id: 'yemek', ad: 'Dışarıda Yemek', ikon: '🍽️', k: ['restoran', 'lokanta', 'yemek yedik', 'dışarıda', 'yemeksepeti', 'getir yemek', 'trendyol yemek', 'pizza', 'burger', 'döner', 'kebap', 'lahmacun', 'pide', 'kahve', 'starbucks', 'kafe', 'cafe', 'çay', 'tatlı', 'simit', 'tost', 'dürüm', 'paket servis', 'kahvaltı', 'çiğ köfte', 'köfte'] },
  { id: 'fatura', ad: 'Fatura', ikon: '💡', k: ['fatura', 'elektrik', 'doğalgaz', 'doğal gaz', 'su faturası', 'internet', 'telefon faturası', 'aidat', 'turkcell', 'vodafone', 'türk telekom', 'superonline'] },
  { id: 'kira', ad: 'Kira', ikon: '🏠', k: ['kira'] },
  { id: 'ulasim', ad: 'Ulaşım & Yakıt', ikon: '⛽', k: ['benzin', 'mazot', 'dizel', 'yakıt', 'lpg', 'otopark', 'taksi', 'uber', 'bitaksi', 'otobüs', 'metro', 'istanbulkart', 'kentkart', 'köprü', 'otoyol', 'hgs', 'ogs', 'servis', 'uçak', 'bilet', 'araba', 'oto yıkama', 'lastik'] },
  { id: 'saglik', ad: 'Sağlık', ikon: '💊', k: ['eczane', 'ilaç', 'doktor', 'hastane', 'muayene', 'diş', 'vitamin', 'tahlil', 'gözlük'] },
  { id: 'giyim', ad: 'Giyim', ikon: '👕', k: ['giyim', 'kıyafet', 'ayakkabı', 'tişört', 'pantolon', 'mont', 'ceket', 'elbise', 'etek', 'çorap', 'zara', 'lcw', 'lc waikiki', 'defacto', 'koton', 'mavi'] },
  { id: 'ev', ad: 'Ev & Eşya', ikon: '🛋️', k: ['ev eşyası', 'mobilya', 'ikea', 'koçtaş', 'bauhaus', 'beyaz eşya', 'tamir', 'tadilat', 'temizlik', 'nalbur', 'ampul', 'mutfak'] },
  { id: 'bakim', ad: 'Kişisel Bakım', ikon: '💇', k: ['kuaför', 'berber', 'traş', 'tıraş', 'kozmetik', 'makyaj', 'parfüm', 'şampuan', 'gratis', 'watsons', 'rossmann', 'manikür', 'cilt'] },
  { id: 'eglence', ad: 'Eğlence', ikon: '🎉', k: ['sinema', 'konser', 'tiyatro', 'oyun', 'maç', 'bar', 'gezi', 'tatil', 'otel', 'eğlence', 'bowling', 'playstation', 'steam'] },
  { id: 'teknoloji', ad: 'Teknoloji', ikon: '📱', k: ['telefon aldık', 'kulaklık', 'şarj', 'bilgisayar', 'laptop', 'tablet', 'kablo', 'teknosa', 'mediamarkt', 'vatan'] },
  { id: 'hediye', ad: 'Hediye', ikon: '🎁', k: ['hediye', 'doğum günü', 'çiçek'] },
  { id: 'evcil', ad: 'Evcil Hayvan', ikon: '🐾', k: ['mama', 'veteriner', 'kedi', 'köpek', 'kum'] },
  { id: 'abonelik', ad: 'Üyelik/Abonelik', ikon: '🔁', k: ['netflix', 'spotify', 'youtube premium', 'disney', 'exxen', 'blutv', 'amazon prime', 'icloud', 'abonelik', 'üyelik', 'spor salonu'] },
  { id: 'borc', ad: 'Borç/Kart Ödemesi', ikon: '🏦', k: ['kart ödemesi', 'kredi kartı', 'kredi ödemesi', 'taksit', 'borç ödedik', 'borç ödedim', 'ekstre'] },
  { id: 'diger', ad: 'Diğer', ikon: '📦', k: [] },
];

export const GELIR_KATEGORI = [
  { id: 'maas', ad: 'Maaş', ikon: '💼', k: ['maaş', 'maas'] },
  { id: 'ek', ad: 'Ek Gelir', ikon: '💰', k: ['prim', 'ikramiye', 'freelance', 'satış yaptık', 'sattık', 'sattım', 'ek gelir', 'iş', 'komisyon'] },
  { id: 'kira_g', ad: 'Kira Geliri', ikon: '🏘️', k: ['kira geliri', 'kira yattı'] },
  { id: 'iade', ad: 'İade', ikon: '↩️', k: ['iade'] },
  { id: 'diger_g', ad: 'Diğer Gelir', ikon: '➕', k: [] },
];

const GELIR_ISARET = ['maaş', 'maas', 'gelir', 'yattı', 'yatırıldı', 'kazandı', 'kazandım', 'kazandık', 'prim', 'ikramiye', 'iade', 'sattık', 'sattım', 'harçlık geldi', 'para geldi', 'ödeme aldım', 'ödeme aldık'];

const SAYI = { sıfır: 0, bir: 1, iki: 2, üç: 3, dört: 4, beş: 5, altı: 6, yedi: 7, sekiz: 8, dokuz: 9, on: 10, yirmi: 20, otuz: 30, kırk: 40, elli: 50, altmış: 60, yetmiş: 70, seksen: 80, doksan: 90 };

export function kucuk(s) { return s.toLocaleLowerCase('tr-TR'); }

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
  return new RegExp(`(^|[^a-zçğıöşü])${k}`).test(s);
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
  return {
    tutar: t ? t.tutar : null,
    tur,
    kategori: kategoriBul(metin, tur),
    tarih: tarihBul(metin, bugun),
    not: notCikar(metin, t),
  };
}

export function kategori(id) {
  return GIDER_KATEGORI.find((c) => c.id === id) || GELIR_KATEGORI.find((c) => c.id === id) || { id, ad: id, ikon: '•' };
}

// Kategori renkleri (grafik ve ikon zeminleri)
export const KAT_RENK = {
  market: '#22b573', sigara: '#8d8d9b', alkol: '#f4a62a', yemek: '#ff7a45', fatura: '#f5c518', kira: '#4f46e5',
  ulasim: '#2f8cff', saglik: '#ff5d8f', giyim: '#d946ef', ev: '#a8794e', bakim: '#ff8fd0', eglence: '#00c2c7',
  teknoloji: '#5b6cff', hediye: '#ff4d6d', evcil: '#b9905a', abonelik: '#9a5cff', borc: '#e5484d', diger: '#9aa0b4',
  maas: '#14b06a', ek: '#2fbf8f', kira_g: '#3ac0a0', iade: '#5ad1c9', diger_g: '#7cc4a0',
};
export const katRenk = (id) => KAT_RENK[id] || '#9aa0b4';

// "Ekle" sekmesi: Ana grup → kategori → ürün
export const GRUPLAR = [
  { id: 'market', ad: 'Market', ikon: '🛒', alt: ['market', 'alkol', 'sigara'] },
  { id: 'yemeicme', ad: 'Yeme-İçme', ikon: '🍽️', alt: ['yemek'] },
  { id: 'evfatura', ad: 'Ev & Faturalar', ikon: '🏠', alt: ['kira', 'fatura', 'ev'] },
  { id: 'ulasim', ad: 'Ulaşım', ikon: '🚗', alt: ['ulasim'] },
  { id: 'saglikbakim', ad: 'Sağlık & Bakım', ikon: '💊', alt: ['saglik', 'bakim'] },
  { id: 'alisveris', ad: 'Alışveriş', ikon: '🛍️', alt: ['giyim', 'teknoloji', 'hediye'] },
  { id: 'eglence', ad: 'Eğlence', ikon: '🎉', alt: ['eglence'] },
  { id: 'diger', ad: 'Diğer', ikon: '📦', alt: ['evcil', 'abonelik', 'borc', 'diger'] },
  { id: 'gelir', ad: 'Gelir', ikon: '💰', alt: ['maas', 'ek', 'kira_g', 'iade', 'diger_g'], gelir: true },
];
export const URUNLER = {
  market: ['Genel Alışveriş', 'Ekmek', 'Süt', 'Yumurta', 'Peynir', 'Et & Tavuk', 'Meyve & Sebze', 'Su', 'İçecek', 'Atıştırmalık', 'Kahvaltılık', 'Temizlik'],
  alkol: ['Bira', 'Şarap', 'Rakı', 'Viski', 'Votka', 'Cin', 'Likör'],
  sigara: ['Sigara', 'Tütün', 'Puro', 'Elektronik Sigara', 'Çakmak'],
  yemek: ['Restoran', 'Fast Food', 'Döner & Kebap', 'Pizza', 'Kahve', 'Tatlı', 'Paket Servis', 'Kahvaltı'],
  kira: ['Kira', 'Aidat'],
  fatura: ['Elektrik', 'Doğalgaz', 'Su', 'İnternet', 'Telefon'],
  ev: ['Ev Eşyası', 'Mobilya', 'Mutfak', 'Tamir', 'Temizlik Malzemesi'],
  ulasim: ['Benzin', 'Dizel', 'LPG', 'Toplu Taşıma', 'Taksi', 'Otopark', 'Köprü & Otoyol', 'Araç Bakım'],
  saglik: ['Eczane', 'Doktor', 'Diş', 'Tahlil', 'Gözlük'],
  bakim: ['Kuaför & Berber', 'Kozmetik', 'Parfüm', 'Cilt Bakımı'],
  giyim: ['Kıyafet', 'Ayakkabı', 'Çanta & Aksesuar', 'İç Giyim'],
  teknoloji: ['Telefon', 'Bilgisayar', 'Kulaklık', 'Aksesuar'],
  hediye: ['Doğum Günü', 'Çiçek', 'Özel Gün'],
  eglence: ['Sinema', 'Konser', 'Bar', 'Oyun', 'Tatil', 'Gezi'],
  evcil: ['Mama', 'Veteriner', 'Kum', 'Oyuncak'],
  abonelik: ['Netflix', 'Spotify', 'YouTube', 'Spor Salonu', 'Diğer Üyelik'],
  borc: ['Kredi Kartı', 'Kredi Taksiti'],
  diger: ['Diğer'],
  maas: ['Maaş'], ek: ['Prim', 'İkramiye', 'Ek İş', 'Satış'], kira_g: ['Kira Geliri'], iade: ['İade'], diger_g: ['Diğer Gelir'],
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
