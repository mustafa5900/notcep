// NotCep - Mini test hazırlama (4 şıklı 5 soru). API anahtarı sadece sunucuda durur.
const MODEL = "gemini-2.5-flash";

module.exports = async function handler(req, res) {
  if (req.method !== "POST") return res.status(405).json({ hata: "Sadece POST desteklenir." });
  const key = process.env.GEMINI_API_KEY;
  if (!key) return res.status(400).json({ hata: "Mini test için gerçek yapay zekâ gerekir. GEMINI_API_KEY ekleyip sunucuyu yeniden başlat." });

  const b = req.body || {};
  const text = (b.text || "").toString().trim();
  const izinli = ["application/pdf", "image/jpeg", "image/png", "image/webp"];
  const files = (b.files || []).filter(f => f && izinli.includes(f.mime) && typeof f.data === "string").slice(0, 5);
  if (!files.length && text.length < 50) return res.status(400).json({ hata: "Test için en az 50 karakterlik not yaz ya da dosya/resim ekle." });
  if (text.length > 20000) return res.status(400).json({ hata: "Not çok uzun (en fazla 20000 karakter)." });

  const prompt =
    "Sen bir öğretmensin. Aşağıdaki ders notlarına (varsa ekteki dosya/görsellere de) dayanarak Türkçe, tam 5 soruluk çoktan seçmeli bir mini test hazırla. " +
    "Her sorunun 4 şıkkı olsun, sadece biri doğru olsun, yanlış şıklar mantıklı görünsün. Her soru için doğru cevabın neden doğru olduğunu 1 cümleyle açıkla. " +
    'Sadece şu JSON biçiminde cevap ver: {"sorular":[{"soru":"...","secenekler":["...","...","...","..."],"dogru":0,"aciklama":"..."}]} ' +
    '("dogru" doğru şıkkın 0-3 arası sıra numarasıdır.)\n\nDERS NOTLARI:\n' + (text || "(Notlar ekteki dosyalarda)");
  const parts = [{ text: prompt }, ...files.map(f => ({ inline_data: { mime_type: f.mime, data: f.data } }))];

  try {
    const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": key },
      body: JSON.stringify({ contents: [{ parts }], generationConfig: { responseMimeType: "application/json" } }),
    });
    if (!r.ok) throw new Error("Gemini hatası: " + r.status);
    const data = await r.json();
    const out = JSON.parse(data.candidates[0].content.parts[0].text);
    const sorular = (out.sorular || [])
      .filter(q => q && typeof q.soru === "string" && Array.isArray(q.secenekler) && q.secenekler.length === 4 && Number.isInteger(q.dogru) && q.dogru >= 0 && q.dogru <= 3)
      .slice(0, 5)
      .map(q => ({ soru: q.soru, secenekler: q.secenekler.map(String), dogru: q.dogru, aciklama: String(q.aciklama || "") }));
    if (!sorular.length) throw new Error("Beklenmeyen cevap");
    res.status(200).json({ sorular });
  } catch (e) {
    console.error(e.message);
    res.status(502).json({ hata: "Test hazırlanamadı, biraz sonra tekrar dene." });
  }
};
