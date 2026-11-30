# NotCep
Yapay zekâ destekli ders notu özetleme sitesi (okul projesi).

## Yerelde çalıştırma
1. Node.js 18+ kur (nodejs.org).
2. Klasörde: `node server.js`
3. Tarayıcıda: http://localhost:3000
Anahtarsız hâlde DEMO modunda çalışır (gerçek yapay zekâ değildir).

## Gerçek yapay zekâ (ücretsiz Gemini)
1. https://aistudio.google.com/apikey adresinden ücretsiz API anahtarı al.
2. `.env.example` dosyasının adını `.env` yap, `GEMINI_API_KEY=` sonrasına anahtarı yapıştır.
3. Sunucuyu yeniden başlat.

## Ücretsiz yayınlama (Vercel)
1. Klasörü GitHub'a yükle (.env dosyasını YÜKLEME).
2. vercel.com -> Add New Project -> repoyu seç -> Environment Variables: GEMINI_API_KEY = anahtarın -> Deploy.

## Özellikler
- Notlarımı Özetle: özet + 5 tekrar sorusu (anahtarsız demo da çalışır)
- Yapay Zekâ ile Çalış: notlarla sohbet (GEMINI_API_KEY gerekir)
- Mini Test Hazırla: 4 şıklı 5 soruluk test (GEMINI_API_KEY gerekir)
