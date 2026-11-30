// Ortak Gemini yardımcıları: anahtarı temizler, iki modeli yarıştırır, hatayı Türkçe açıklar.
const ILK = ["gemini-2.5-flash-lite", "gemini-2.5-flash"];   // aynı anda denenir, ilk cevap veren kazanır
const YEDEK = ["gemini-flash-latest", "gemini-flash-lite-latest", "gemini-2.0-flash"]; // ikisi de olmazsa sırayla

function anahtar() {
  return (process.env.GEMINI_API_KEY || "").trim().replace(/^["']+|["']+$/g, "").trim();
}

// 2.5 modelleri varsayılan olarak "düşünür", bu da yavaşlatır. Kısa işler için kapatıyoruz.
function hizli(govde, model) {
  if (!/2\.5-flash/.test(model)) return govde;
  return { ...govde, generationConfig: { ...(govde.generationConfig || {}), thinkingConfig: { thinkingBudget: 0 } } };
}

async function tek(model, govde, key, sinyal, sure) {
  const kd = new AbortController();
  const zaman = setTimeout(() => kd.abort(), sure);
  if (sinyal) sinyal.addEventListener("abort", () => kd.abort());
  try {
    let r;
    try {
      r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-goog-api-key": key },
        body: JSON.stringify(hizli(govde, model)),
        signal: kd.signal,
      });
    } catch (e) {
      const err = new Error(e.name === "AbortError" ? "zaman aşımı" : e.message); err.kod = 0; throw err;
    }
    if (r.ok) {
      const data = await r.json();
      const parca = data.candidates && data.candidates[0] && data.candidates[0].content && data.candidates[0].content.parts;
      if (!parca) { const err = new Error("Boş cevap (içerik engellenmiş olabilir)"); err.kod = 200; throw err; }
      return { metin: parca.map(p => p.text || "").join("").trim(), model };
    }
    let mesaj = ""; try { mesaj = ((await r.json()).error || {}).message || ""; } catch {}
    console.error("Gemini hatası", model, r.status, mesaj);
    const err = new Error(mesaj); err.kod = r.status;
    err.anahtar = /API key/i.test(mesaj) || r.status === 401 || r.status === 403;
    throw err;
  } finally { clearTimeout(zaman); }
}

async function cagir(govde, sure = 35000) {
  const key = anahtar();
  let son = new Error("bilinmeyen hata"); son.kod = 0;
  const ortak = new AbortController();
  try {
    const sonuc = await Promise.any(ILK.map(m => tek(m, govde, key, ortak.signal, sure)));
    ortak.abort();            // geride kalan isteği iptal et
    return sonuc;
  } catch (agg) {
    ortak.abort();
    const liste = agg.errors || [agg];
    const k = liste.find(e => e.anahtar);
    if (k) throw k;
    son = liste.find(e => e.kod) || liste[0] || son;
  }
  for (const m of YEDEK) {
    try { return await tek(m, govde, key, null, sure); }
    catch (e) { if (e.anahtar) throw e; son = e; }
  }
  throw son;
}

function hataMetni(e) {
  const m = e.message || "";
  if (!e.kod && /zaman/.test(m)) return "Yapay zekâ çok geç cevap verdi (zaman aşımı). Gemini yoğun olabilir, tekrar dene.";
  if (!e.kod) return "Gemini'ye bağlanılamadı (" + m.slice(0, 120) + ")";
  if (/API key/i.test(m) || e.kod === 401) return "API anahtarı geçersiz görünüyor. Anahtarı Google'dan yeniden kopyalayıp Render'a yapıştır.";
  if (e.kod === 403) return "Anahtarın yetkisi yok ya da Gemini bu projede/bölgede kapalı (403).";
  if (e.kod === 429) return "Ücretsiz kota doldu. Bir-iki dakika bekleyip tekrar dene.";
  if (e.kod >= 500) return "Gemini şu an yoğun, biraz sonra tekrar dene.";
  return "Gemini hatası (" + e.kod + "): " + m.slice(0, 150);
}

module.exports = { cagir, anahtar, hataMetni };
