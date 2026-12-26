import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cumleCoz, urunTekille, adetBul } from '../js/parser.js';

const B = new Date(2026, 10, 29);
const c = (s) => cumleCoz(s, B);

const vakalar = [
  ['200 tl bira aldık', 200, 'gider', 'alkol', '2026-11-29'],
  ['320 TL sigara aldık', 320, 'gider', 'sigara'],
  ['Migros 1.250,50 TL', 1250.5, 'gider', 'market'],
  ['2 bin 300 lira kira ödedik', 2300, 'gider', 'diger'],
  ['1,5 bin tl benzin', 1500, 'gider', 'ulasim'],
  ['dün 85 liraya kahve içtik', 85, 'gider', 'yemek', '2026-11-28'],
  ['maaş yattı 45000 tl', 45000, 'gelir', 'maas'],
  ['iki yüz elli lira eczane', 250, 'gider', 'diger'],
  ['3 paket sigara 285 tl', 285, 'gider', 'sigara'],
  ['₺150 netflix', 150, 'gider', 'abonelik'],
  ['elektrik faturası 1340', 1340, 'gider', 'fatura'],
  ["500 TL'lik market alışverişi", 500, 'gider', 'market'],
  ['bin beş yüz tl ayakkabı', 1500, 'gider', 'diger'],
  ['market 2000', 2000, 'gider', 'market'],
  ['extra uzay 1000', 1000, 'gider', 'diger'],
  ['oyun aldım gta oyunu 2000 tl', 2000, 'gider', 'oyun'],
  ['kent kart 200', 200, 'gider', 'ulasim'],
  ['dolmuş 40 tl', 40, 'gider', 'ulasim'],
  ['damacana su 210', 210, 'gider', 'su'],
  ['200 su', 200, 'gider', 'su'],
  ['su 150', 150, 'gider', 'su'],
  ['su faturası 300', 300, 'gider', 'fatura'],
  ['meyve suyu 60', 60, 'gider', 'market'],
  ['sucuk 200', 200, 'gider', 'market'],
  ['telefon 450', 450, 'gider', 'fatura'],
  ['fifa 2000', 2000, 'gider', 'oyun'],
  ['youtube geliri 3500', 3500, 'gelir', 'youtube'],
  ['aco mama 600', 600, 'gider', 'evcil'],
  ['101 oynadık 300 tl', 300, 'gider', 'eglence'],
  ['kuaför 500', 500, 'gider', 'diger'],
  ['gülo telefon 450', 450, 'gider', 'fatura'],
  ['önceki gün 60 tl simit', 60, 'gider', 'yemek', '2026-11-27'],
];

for (const [s, tutar, tur, kat, tarih] of vakalar) {
  test(s, () => {
    const r = c(s);
    assert.equal(r.tutar, tutar, 'tutar');
    assert.equal(r.tur, tur, 'tür');
    assert.equal(r.kategori, kat, 'kategori');
    if (tarih) assert.equal(r.tarih, tarih, 'tarih');
    assert.ok(!/\d/.test(r.not) || s.includes('paket') || s.includes('101'), `not temiz: "${r.not}"`);
  });
}

test('not metni', () => {
  assert.equal(c('200 tl bira aldık').not, 'Bira');
  assert.equal(c("500 TL'lik market alışverişi").not, 'Market alışverişi');
  assert.equal(c('extra uzay 1000').not, 'Uzay');
  assert.equal(c('oyun aldım gta oyunu 2000 tl').not, 'Gta');
});

test('alışveriş listesi tekrarları', () => {
  assert.deepEqual(urunTekille(['Süt', 'Ekmek', 'süt', 'Süt 1 L', "Yumurta (30'lu)", 'Yumurta']), ['Süt 1 L', 'Ekmek', "Yumurta (30'lu)"]);
  assert.deepEqual(urunTekille(['Süt', 'Peynir', 'Domates 1 kg'], ['süt', 'Domates']), ['Peynir']);
  assert.deepEqual(urunTekille(['Süt.', 'SÜT', 'Ayran']), ['Süt.', 'Ayran']);
});

test('bira/sigara adedi', () => {
  const n = (t, b) => adetBul(t, b);
  assert.deepEqual(n({ tutar: 540, adet: 6, birim: 90, not: 'Bira · 6 adet' }, 90), { n: 6, tahmin: false });
  assert.deepEqual(n({ tutar: 125, adet: 1, birim: 125, not: 'Sigara' }, 125), { n: 1, tahmin: false });
  assert.deepEqual(n({ tutar: 240, not: 'Tekel · 2 pkt' }, 125), { n: 2, tahmin: false });
  assert.deepEqual(n({ tutar: 580, not: 'Bira · 6' }, 90), { n: 6, tahmin: false });
  assert.deepEqual(n({ tutar: 630, not: 'Bira' }, 90), { n: 7, tahmin: true }); // adet yok: 630 / 90
  assert.deepEqual(n({ tutar: 540, adet: 5, birim: 90, not: 'Bira' }, 90), { n: 6, tahmin: true }); // tutar sonradan düzeltilmiş
  assert.deepEqual(n({ tutar: 450, adet: 5, birim: 90, not: 'Bira · 7 adet' }, 90), { n: 7, tahmin: false }); // not düzeltilmiş
  assert.equal(n({ tutar: 435, not: 'Bira' }, 90), null);
  assert.equal(n({ tutar: 435, not: 'Bira · 50 cl' }, 90), null);
});
