// Uygulama içinden sesli kayıt: mikrofon → WAV → Gemini API (Google AI Studio anahtarı, ücretsiz katman) → kayıt listesi.
// iPhone ana ekran uygulamasında tarayıcının ses tanıması çalışmadığı için ses Gemini'ye gönderilir.
// Anahtar koda gömülmez: hane kaydında (sadece hane üyelerinin okuyabildiği Firestore belgesinde) durur.

// ---------- Kayıt (MediaRecorder yerine ham PCM: iOS'ta daha güvenilir) ----------
let ctx = null;
export function sesKilidiAc() {
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!ctx || ctx.state === 'closed') ctx = new AC();
  if (ctx.state !== 'running') ctx.resume().catch(() => {});
}
// iPhone ana ekran uygulaması mikrofon iznini hatırlamıyor (WebKit kısıtı); her getUserMedia yeniden sorar.
// Bu yüzden mikrofon akışı uygulama açıkken bir kez alınır ve tekrar kullanılır: izin açılış başına bir kez sorulur.
let akis = null;
const akisCanli = () => akis && akis.getAudioTracks().some((t) => t.readyState === 'live');
export async function kayitBaslat() {
  sesKilidiAc();
  if (!akisCanli()) akis = await navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true } });
  if (ctx.state !== 'running') await ctx.resume().catch(() => {});
  const kaynak = ctx.createMediaStreamSource(akis);
  const isleyici = ctx.createScriptProcessor(4096, 1, 1);
  const parcalar = [];
  isleyici.onaudioprocess = (e) => { parcalar.push(new Float32Array(e.inputBuffer.getChannelData(0))); };
  kaynak.connect(isleyici);
  isleyici.connect(ctx.destination);
  return {
    async durdur() {
      isleyici.disconnect(); kaynak.disconnect();
      return wavYap(parcalar, ctx.sampleRate, 16000);
    },
    iptal() { try { isleyici.disconnect(); kaynak.disconnect(); } catch {} },
  };
}

function wavYap(parcalar, kaynakHz, hedefHz) {
  const toplam = parcalar.reduce((a, p) => a + p.length, 0);
  const tum = new Float32Array(toplam);
  let o = 0; for (const p of parcalar) { tum.set(p, o); o += p.length; }
  const oran = kaynakHz / hedefHz;
  const n = Math.floor(toplam / oran);
  const pcm = new Int16Array(n);
  for (let i = 0; i < n; i++) {
    const bas = Math.floor(i * oran), son = Math.min(toplam, Math.floor((i + 1) * oran));
    let t = 0; for (let j = bas; j < son; j++) t += tum[j];
    const v = Math.max(-1, Math.min(1, t / Math.max(1, son - bas)));
    pcm[i] = v < 0 ? v * 0x8000 : v * 0x7fff;
  }
  const buf = new ArrayBuffer(44 + pcm.length * 2);
  const dv = new DataView(buf);
  const yaz = (ofs, s) => { for (let i = 0; i < s.length; i++) dv.setUint8(ofs + i, s.charCodeAt(i)); };
  yaz(0, 'RIFF'); dv.setUint32(4, 36 + pcm.length * 2, true); yaz(8, 'WAVE'); yaz(12, 'fmt ');
  dv.setUint32(16, 16, true); dv.setUint16(20, 1, true); dv.setUint16(22, 1, true);
  dv.setUint32(24, hedefHz, true); dv.setUint32(28, hedefHz * 2, true); dv.setUint16(32, 2, true); dv.setUint16(34, 16, true);
  yaz(36, 'data'); dv.setUint32(40, pcm.length * 2, true);
  new Int16Array(buf, 44).set(pcm);
  return { veri: new Uint8Array(buf), saniye: n / hedefHz };
}

function base64(u8) {
  let s = ''; const k = 0x8000;
  for (let i = 0; i < u8.length; i += k) s += String.fromCharCode.apply(null, u8.subarray(i, i + k));
  return btoa(s);
}

// ---------- Gemini ile anlama ----------
// Hızlı model önce; yanıt vermezse 25 sn sonra diğerine geçilir (takılıp kalmasın)
const MODELLER = ['gemini-3.5-flash-lite', 'gemini-3.8-flash'];
const SURE = 25000;
const UC = 'https://generativelanguage.googleapis.com/v1beta/models/';

function talimat(kategoriler, urunler, bugun, ek = '') {
  return `Sen bir Türk ailesinin harcama uygulamasının asistanısın. Sana Türkçe bir ses kaydı (ya da metin) veriliyor.
Kişi bir veya birden fazla harcama/gelir söylüyor (örn: "200 lira bira aldık", "market 450, sigara 320").
Bugünün tarihi: ${bugun}.
Sadece şu JSON'u döndür, başka hiçbir şey yazma:
{"metin": "<duyduğun cümle>", "kayitlar": [{"tutar": <sayı, TL>, "tur": "gider"|"gelir", "kategori": "<kategori kimliği>", "urun": "<kısa ürün adı, Baş Harfleri Büyük>", "gunOnce": <0 bugün, 1 dün, 2 önceki gün>}]}
Kategori kimlikleri (sadece bunlardan biri): ${kategoriler}.
Bilinen ürünler (uygunsa bu adları kullan): ${urunler}.
Kurallar: "bin" = 1000 (ör. "iki bin üç yüz" = 2300). Tutar söylenmeyen kalemi ekleme. Maaş, prim, iade gibi para girişleri "gelir"dir.
Hiçbir kategoriye uymayan ya da "extra" denen harcama "diger" (Extralar) olur; urun = söylenen şey (ör. "extra uzay 1000" -> urun "Uzay"). Oyun alımı "oyun" olur, urun = oyunun adı. Dışarıdan yemek/kafe "yemek" olur. YouTube geliri "youtube" (gelir) olur.
Hiç harcama anlaşılmadıysa "kayitlar": [] döndür.${ek ? '\n' + ek : ''}`;
}

export async function sesiAnla({ anahtar, ses, metin, kategoriler, urunler, bugun, ek }) {
  if (!anahtar) { const e = new Error('Sesli giriş anahtarı yok'); e.code = 'anahtar-yok'; throw e; }
  const parts = [{ text: talimat(kategoriler, urunler, bugun, ek) }];
  if (ses) parts.push({ inline_data: { mime_type: 'audio/wav', data: base64(ses) } });
  if (metin) parts.push({ text: `Metin: ${metin}` });
  const govde = JSON.stringify({ contents: [{ role: 'user', parts }], generationConfig: { responseMimeType: 'application/json', temperature: 0 } });
  let son;
  for (const ad of MODELLER) {
    try {
      const r = await fetch(`${UC}${ad}:generateContent`, { method: 'POST', signal: AbortSignal.timeout(SURE), headers: { 'Content-Type': 'application/json', 'x-goog-api-key': anahtar }, body: govde });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) {
        const e = new Error(j?.error?.message || `HTTP ${r.status}`); e.code = r.status;
        if (r.status === 400 || r.status === 401 || r.status === 403) throw e; // anahtar hatası: diğer modeli deneme
        son = e; continue;
      }
      const t = (j.candidates?.[0]?.content?.parts || []).map((p) => p.text || '').join('').replace(/^```(json)?|```$/g, '').trim();
      const v = JSON.parse(t);
      return { metin: v.metin || '', kayitlar: Array.isArray(v.kayitlar) ? v.kayitlar : [], model: ad };
    } catch (e) {
      if (e.code === 400 || e.code === 401 || e.code === 403) throw e;
      son = e; console.warn('Model hatası', ad, e);
    }
  }
  throw son;
}

// ---------- Fotoğraftan alışveriş listesi (el yazısı not, ekran görüntüsü, fiş, raf fotoğrafı) ----------
export async function gorseldenListe({ anahtar, gorsel, mime = 'image/jpeg' }) {
  if (!anahtar) { const e = new Error('Gemini anahtarı yok'); e.code = 'anahtar-yok'; throw e; }
  const talimat = `Bu fotoğraf bir alışveriş listesi, not, mesaj ekran görüntüsü, fiş ya da ürün fotoğrafı olabilir.
İçinden alınacak ürünleri çıkar. Türkçe, kısa ve Baş Harfi Büyük yaz (ör. "Süt", "Yumurta (30'lu)", "Domates 1 kg").
Miktar/adet yazıyorsa ürün adının yanına ekle. Fiyat, mağaza adı, tarih gibi ürün olmayan şeyleri alma. Aynı ürünü bir kez yaz.
Sadece şu JSON'u döndür: {"urunler": ["...", "..."]}. Hiç ürün yoksa {"urunler": []}.`;
  const govde = JSON.stringify({ contents: [{ role: 'user', parts: [{ text: talimat }, { inline_data: { mime_type: mime, data: gorsel } }] }],
    generationConfig: { responseMimeType: 'application/json', temperature: 0 } });
  let son;
  for (const ad of MODELLER) {
    try {
      const r = await fetch(`${UC}${ad}:generateContent`, { method: 'POST', signal: AbortSignal.timeout(SURE), headers: { 'Content-Type': 'application/json', 'x-goog-api-key': anahtar }, body: govde });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) {
        const e = new Error(j?.error?.message || `HTTP ${r.status}`); e.code = r.status;
        if (r.status === 400 || r.status === 401 || r.status === 403) throw e;
        son = e; continue;
      }
      const t = (j.candidates?.[0]?.content?.parts || []).map((p) => p.text || '').join('').replace(/^```(json)?|```$/g, '').trim();
      const v = JSON.parse(t);
      return (Array.isArray(v.urunler) ? v.urunler : []).map((x) => String(x).trim()).filter(Boolean).slice(0, 60);
    } catch (e) {
      if (e.code === 400 || e.code === 401 || e.code === 403) throw e;
      son = e; console.warn('Model hatası', ad, e);
    }
  }
  throw son;
}
