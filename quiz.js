// NotCep - Mini test hazırlama (4 şıklı 5 soru). API anahtarı sadece sunucuda durur.
const { cagir, anahtar, hataMetni } = require("./gemini.js");

module.exports = async function handler(req, res) {
  if (req.method !== "POST") return res.status(405).json({ hata: "Sadece POST desteklenir." });
  if (!anahtar()) return res.status(400).json({ hata: "Mini test için gerçek yapay zekâ gerekir. Render'da GEMINI_API_KEY ekli değil." });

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
    const { metin } = await cagir({ contents: [{ parts }], generationConfig: { responseMimeType: "application/json" } });
    const out = JSON.parse(metin.replace(/^```json|```$/g, "").trim());
    const sorular = (out.sorular || [])
      .filter(q => q && typeof q.soru === "string" && Array.isArray(q.secenekler) && q.secenekler.length === 4 && Number.isInteger(q.dogru) && q.dogru >= 0 && q.dogru <= 3)
      .slice(0, 5)
      .map(q => ({ soru: q.soru, secenekler: q.secenekler.map(String), dogru: q.dogru, aciklama: String(q.aciklama || "") }));
    if (!sorular.length) throw new SyntaxError("Beklenmeyen cevap");
    res.status(200).json({ sorular });
  } catch (e) {
    console.error(e.message);
    res.status(502).json({ hata: e instanceof SyntaxError ? "Test oluşturulamadı, tekrar dene." : hataMetni(e) });
  }
};
