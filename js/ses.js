// Uygulama içinden sesli kayıt: mikrofon → WAV → Gemini (Firebase AI Logic) → kayıt listesi.
// iPhone ana ekran uygulamasında tarayıcının ses tanıması çalışmadığı için ses buluta gönderilir.
import { initializeAppCheck, ReCaptchaEnterpriseProvider } from 'https://www.gstatic.com/firebasejs/13.3.0/firebase-app-check.js';
import { getAI, getGenerativeModel, GoogleAIBackend } from 'https://www.gstatic.com/firebasejs/13.3.0/firebase-ai.js';
import { RECAPTCHA_SITE_KEY } from './firebase-config.js';

let ai = null;
export function sesHazirla(app) {
  if (ai) return true;
  if (!RECAPTCHA_SITE_KEY || RECAPTCHA_SITE_KEY.startsWith('DOLDUR')) return false; // kurulum bitmedi
  const yerel = ['localhost', '127.0.0.1'].includes(location.hostname);
  if (yerel) self.FIREBASE_APPCHECK_DEBUG_TOKEN = true; // bilgisayarda test için
  initializeAppCheck(app, { provider: new ReCaptchaEnterpriseProvider(RECAPTCHA_SITE_KEY), isTokenAutoRefreshEnabled: true });
  ai = getAI(app, { backend: new GoogleAIBackend() });
  return true;
}

// ---------- Kayıt (MediaRecorder yerine ham PCM: iOS'ta daha güvenilir) ----------
export async function kayitBaslat() {
  const akis = await navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true } });
  const AC = window.AudioContext || window.webkitAudioContext;
  const ctx = new AC();
  if (ctx.state === 'suspended') await ctx.resume();
  const kaynak = ctx.createMediaStreamSource(akis);
  const isleyici = ctx.createScriptProcessor(4096, 1, 1);
  const parcalar = [];
  let seviye = 0;
  isleyici.onaudioprocess = (e) => {
    const d = e.inputBuffer.getChannelData(0);
    parcalar.push(new Float32Array(d));
    let t = 0; for (let i = 0; i < d.length; i += 16) t = Math.max(t, Math.abs(d[i]));
    seviye = t;
  };
  kaynak.connect(isleyici);
  isleyici.connect(ctx.destination);
  return {
    seviye: () => seviye,
    async durdur() {
      isleyici.disconnect(); kaynak.disconnect();
      akis.getTracks().forEach((t) => t.stop());
      const hz = ctx.sampleRate;
      await ctx.close().catch(() => {});
      return wavYap(parcalar, hz, 16000);
    },
    iptal() { try { isleyici.disconnect(); kaynak.disconnect(); } catch {} akis.getTracks().forEach((t) => t.stop()); ctx.close().catch(() => {}); },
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
const MODELLER = ['gemini-3.8-flash', 'gemini-3.5-flash-lite'];

function talimat(kategoriler, urunler, bugun) {
  return `Sen bir Türk ailesinin harcama uygulamasının asistanısın. Sana Türkçe bir ses kaydı (ya da metin) veriliyor.
Kişi bir veya birden fazla harcama/gelir söylüyor (örn: "200 lira bira aldık", "market 450, sigara 320").
Bugünün tarihi: ${bugun}.
Sadece şu JSON'u döndür, başka hiçbir şey yazma:
{"metin": "<duyduğun cümle>", "kayitlar": [{"tutar": <sayı, TL>, "tur": "gider"|"gelir", "kategori": "<kategori kimliği>", "urun": "<kısa ürün adı, Baş Harfleri Büyük>", "gunOnce": <0 bugün, 1 dün, 2 önceki gün>}]}
Kategori kimlikleri (sadece bunlardan biri): ${kategoriler}.
Bilinen ürünler (uygunsa bu adları kullan): ${urunler}.
Kurallar: "bin" = 1000 (ör. "iki bin üç yüz" = 2300). Tutar söylenmeyen kalemi ekleme. Maaş, prim, iade gibi para girişleri "gelir"dir.
Hiç harcama anlaşılmadıysa "kayitlar": [] döndür.`;
}

export async function sesiAnla({ ses, metin, kategoriler, urunler, bugun }) {
  if (!ai) throw new Error('Ses hazırlanmadı');
  const parcalar = [talimat(kategoriler, urunler, bugun)];
  if (ses) parcalar.push({ inlineData: { data: base64(ses), mimeType: 'audio/wav' } });
  if (metin) parcalar.push(`Metin: ${metin}`);
  let son;
  for (const ad of MODELLER) {
    try {
      const model = getGenerativeModel(ai, { model: ad, generationConfig: { responseMimeType: 'application/json', temperature: 0 } });
      const r = await model.generateContent(parcalar);
      const t = r.response.text().replace(/^```(json)?|```$/g, '').trim();
      const j = JSON.parse(t);
      return { metin: j.metin || '', kayitlar: Array.isArray(j.kayitlar) ? j.kayitlar : [], model: ad };
    } catch (e) { son = e; console.warn('Model hatası', ad, e); }
  }
  throw son;
}
