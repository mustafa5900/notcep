// Ortak Gemini yardımcıları: anahtarı temizler, model dener, hatayı Türkçe açıklar.
const MODELLER = ["gemini-2.5-flash", "gemini-flash-latest", "gemini-2.5-flash-lite", "gemini-flash-lite-latest", "gemini-2.0-flash"];
const bekle = ms => new Promise(r => setTimeout(r, ms));

function anahtar() {
  return (process.env.GEMINI_API_KEY || "").trim().replace(/^["']+|["']+$/g, "").trim();
}

// Gemini 2.5 modelleri varsayılan olarak "düşünür", bu da yavaşlatır. Kısa işler için kapatıyoruz.
function hizli(govde, model) {
  if (!/2\.5-flash/.test(model)) return govde;
  return { ...govde, generationConfig: { ...(govde.generationConfig || {}), thinkingConfig: { thinkingBudget: 0 } } };
}

async function cagir(govde) {
  const key = anahtar();
  let son = { kod: 0, mesaj: "bilinmeyen hata" };
  for (const m of MODELLER) {
    for (let deneme = 0; deneme < 2; deneme++) {   // yoğunluk (503) olursa aynı modeli 1 kez daha dene
      let r;
      try {
        r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${m}:generateContent`, {
          method: "POST",
          headers: { "Content-Type": "application/json", "x-goog-api-key": key },
          body: JSON.stringify(hizli(govde, m)),
        });
      } catch (e) { son = { kod: 0, mesaj: e.message }; break; }
      if (r.ok) {
        const data = await r.json();
        const parca = data.candidates && data.candidates[0] && data.candidates[0].content && data.candidates[0].content.parts;
        if (!parca) { son = { kod: 200, mesaj: "Boş cevap (içerik engellenmiş olabilir)" }; break; }
        return { metin: parca.map(p => p.text || "").join("").trim(), model: m };
      }
      let mesaj = ""; try { mesaj = ((await r.json()).error || {}).message || ""; } catch {}
      son = { kod: r.status, mesaj };
      console.error("Gemini hatası", m, r.status, mesaj);
      if (/API key/i.test(mesaj) || r.status === 401 || r.status === 403) { const err = new Error(son.mesaj); err.kod = son.kod; throw err; }
      if (r.status === 503 && deneme === 0) { await bekle(800); continue; }
      break; // 404/429/diğer: sıradaki modele geç
    }
  }
  const err = new Error(son.mesaj); err.kod = son.kod; throw err;
}

function hataMetni(e) {
  const m = e.message || "";
  if (!e.kod) return "Gemini'ye bağlanılamadı (" + m.slice(0, 120) + ")";
  if (/API key/i.test(m) || e.kod === 401) return "API anahtarı geçersiz görünüyor. Anahtarı Google'dan yeniden kopyalayıp Render'a yapıştır.";
  if (e.kod === 403) return "Anahtarın yetkisi yok ya da Gemini bu projede/bölgede kapalı (403).";
  if (e.kod === 429) return "Ücretsiz kota doldu. Bir-iki dakika bekleyip tekrar dene.";
  if (e.kod >= 500) return "Gemini şu an yoğun, biraz sonra tekrar dene.";
  return "Gemini hatası (" + e.kod + "): " + m.slice(0, 150);
}

module.exports = { cagir, anahtar, hataMetni };
