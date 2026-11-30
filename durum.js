// Teşhis sayfası: siteadresin/api/durum  (anahtarın kendisini göstermez)
const { cagir, anahtar, hataMetni } = require("./gemini.js");
module.exports = async function (req, res) {
  const ham = process.env.GEMINI_API_KEY || "";
  const k = anahtar();
  const bilgi = { anahtarVar: !!ham, uzunluk: k.length, basindaSondaBosluk: ham !== ham.trim(), AIzaIleBaslar: k.startsWith("AIza") };
  if (!k) return res.status(200).json({ ...bilgi, sonuc: "Render'da GEMINI_API_KEY bulunamadı." });
  try {
    const { model } = await cagir({ contents: [{ parts: [{ text: "Sadece 'tamam' yaz." }] }] });
    res.status(200).json({ ...bilgi, sonuc: "Gemini çalışıyor", model });
  } catch (e) { res.status(200).json({ ...bilgi, sonuc: "Gemini hatası", kod: e.kod, neden: hataMetni(e), ham: (e.message || "").slice(0, 300) }); }
};
