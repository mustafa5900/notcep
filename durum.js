// Teşhis sayfası: siteadresin/api/durum  (anahtarın kendisini göstermez)
const { cagir, anahtar, hataMetni } = require("./gemini.js");
module.exports = async function (req, res) {
  const ham = process.env.GEMINI_API_KEY || "";
  const k = anahtar();
  const bilgi = { anahtarVar: !!ham, uzunluk: k.length, basindaSondaBosluk: ham !== ham.trim(), AIzaIleBaslar: k.startsWith("AIza") };
  if (!k) return res.status(200).json({ ...bilgi, sonuc: "Render'da GEMINI_API_KEY bulunamadı." });
  let modeller = [];
  try {
    const lr = await fetch("https://generativelanguage.googleapis.com/v1beta/models?pageSize=100", { headers: { "x-goog-api-key": k } });
    if (lr.ok) modeller = ((await lr.json()).models || []).filter(m => (m.supportedGenerationMethods || []).includes("generateContent") && /flash/.test(m.name)).map(m => m.name.replace("models/", ""));
  } catch {}
  bilgi.kullanilabilirFlashModeller = modeller;
  try {
    const { model } = await cagir({ contents: [{ parts: [{ text: "Sadece 'tamam' yaz." }] }] });
    res.status(200).json({ ...bilgi, sonuc: "Gemini çalışıyor", model });
  } catch (e) { res.status(200).json({ ...bilgi, sonuc: "Gemini hatası", kod: e.kod, neden: hataMetni(e), ham: (e.message || "").slice(0, 300) }); }
};
