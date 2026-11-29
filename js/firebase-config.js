// Firebase proje ayarları (Firebase konsolu → Proje ayarları → Web uygulaması).
// Bu değerler gizli değildir (her web uygulamasında açıkça bulunur); güvenliği firestore.rules sağlar.
export const firebaseConfig = {
  apiKey: 'AIzaSyA_HIwkEwgnV2tdU4NgMwdGkEY3Jgl9-SU',
  authDomain: 'korkmazgider-caab2.firebaseapp.com',
  projectId: 'korkmazgider-caab2',
  storageBucket: 'korkmazgider-caab2.firebasestorage.app',
  messagingSenderId: '385519805971',
  appId: '1:385519805971:web:d75714adaed6e2855f81e6',
};

// App Check (reCAPTCHA Enterprise) site anahtarı — sesli giriş (Gemini) için gerekli. Gizli değildir.
export const RECAPTCHA_SITE_KEY = 'DOLDURULACAK';
