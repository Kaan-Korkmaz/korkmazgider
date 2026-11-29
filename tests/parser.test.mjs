import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cumleCoz } from '../js/parser.js';

const B = new Date(2026, 10, 29);
const c = (s) => cumleCoz(s, B);

const vakalar = [
  ['200 tl bira aldık', 200, 'gider', 'alkol', '2026-11-29'],
  ['320 TL sigara aldık', 320, 'gider', 'sigara'],
  ['Migros 1.250,50 TL', 1250.5, 'gider', 'market'],
  ['2 bin 300 lira kira ödedik', 2300, 'gider', 'kira'],
  ['1,5 bin tl benzin', 1500, 'gider', 'ulasim'],
  ['dün 85 liraya kahve içtik', 85, 'gider', 'yemek', '2026-11-28'],
  ['maaş yattı 45000 tl', 45000, 'gelir', 'maas'],
  ['iki yüz elli lira eczane', 250, 'gider', 'saglik'],
  ['3 paket sigara 285 tl', 285, 'gider', 'sigara'],
  ['₺150 netflix', 150, 'gider', 'abonelik'],
  ['elektrik faturası 1340', 1340, 'gider', 'fatura'],
  ["500 TL'lik market alışverişi", 500, 'gider', 'market'],
  ['bin beş yüz tl ayakkabı', 1500, 'gider', 'giyim'],
  ['önceki gün 60 tl simit', 60, 'gider', 'yemek', '2026-11-27'],
];

for (const [s, tutar, tur, kat, tarih] of vakalar) {
  test(s, () => {
    const r = c(s);
    assert.equal(r.tutar, tutar, 'tutar');
    assert.equal(r.tur, tur, 'tür');
    assert.equal(r.kategori, kat, 'kategori');
    if (tarih) assert.equal(r.tarih, tarih, 'tarih');
    assert.ok(!/\d/.test(r.not) || s.includes('paket'), `not temiz: "${r.not}"`);
  });
}

test('not metni', () => {
  assert.equal(c('200 tl bira aldık').not, 'Bira');
  assert.equal(c("500 TL'lik market alışverişi").not, 'Market alışverişi');
});
