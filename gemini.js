// Ortak Gemini yardımcıları: anahtarı temizler, model dener, hatayı Türkçe açıklar.
const MODELLER = ["gemini-2.5-flash", "gemini-2.0-flash", "gemini-flash-latest"];

function anahtar() {
  return (process.env.GEMINI_API_KEY || "").trim().replace(/^["']+|["']+$/g, "").trim();
}

async function cagir(govde) {
  const key = anahtar();
  let son = { kod: 0, mesaj: "bilinmeyen hata" };
  for (const m of MODELLER) {
    let r;
    try {
      r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${m}:generateContent`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-goog-api-key": key },
        body: JSON.stringify(govde),
      });
    } catch (e) { son = { kod: 0, mesaj: e.message }; continue; }
    if (r.ok) {
      const data = await r.json();
      const parca = data.candidates && data.candidates[0] && data.candidates[0].content && data.candidates[0].content.parts;
      if (!parca) { son = { kod: 200, mesaj: "Boş cevap (içerik engellenmiş olabilir)" }; continue; }
      return { metin: parca.map(p => p.text || "").join("").trim(), model: m };
    }
    let mesaj = ""; try { mesaj = ((await r.json()).error || {}).message || ""; } catch {}
    son = { kod: r.status, mesaj };
    console.error("Gemini hatası", m, r.status, mesaj);
    if (/API key/i.test(mesaj) || r.status === 401 || r.status === 403) break; // başka model denemek işe yaramaz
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
