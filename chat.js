// NotCep - Yapay zekâ ile sohbet. API anahtarı sadece sunucuda durur.
const MODEL = "gemini-2.5-flash";

module.exports = async function handler(req, res) {
  if (req.method !== "POST") return res.status(405).json({ hata: "Sadece POST desteklenir." });
  const key = process.env.GEMINI_API_KEY;
  if (!key) return res.status(400).json({ hata: "Sohbet için gerçek yapay zekâ gerekir. GEMINI_API_KEY ekleyip sunucuyu yeniden başlat." });

  const b = req.body || {};
  const notlar = (b.text || "").toString().slice(0, 20000);
  const izinli = ["application/pdf", "image/jpeg", "image/png", "image/webp"];
  const files = (b.files || []).filter(f => f && izinli.includes(f.mime) && typeof f.data === "string").slice(0, 5);
  let mesajlar = (Array.isArray(b.messages) ? b.messages : [])
    .filter(m => m && (m.role === "user" || m.role === "ai") && typeof m.text === "string" && m.text.trim())
    .map(m => ({ role: m.role, text: m.text.slice(0, 2000) }))
    .slice(-12);
  while (mesajlar.length && mesajlar[0].role !== "user") mesajlar.shift(); // ilk mesaj kullanıcıdan olmalı
  if (!mesajlar.length || mesajlar[mesajlar.length - 1].role !== "user") return res.status(400).json({ hata: "Bir mesaj yaz." });

  const contents = mesajlar.map(m => ({ role: m.role === "user" ? "user" : "model", parts: [{ text: m.text }] }));
  files.forEach(f => contents[0].parts.push({ inline_data: { mime_type: f.mime, data: f.data } }));

  const sistem =
    "Sen NotCep adlı bir ders çalışma asistanısın. Öğrenciyle Türkçe, sade ve samimi konuş. " +
    "Öğrencinin notları aşağıda (ve varsa ekteki dosya/görsellerde). Soruları öncelikle bu notlara göre cevapla; " +
    "konu anlatırken basit örnekler ver, istenirse soru sorup öğrenciyi test et. Notlarda olmayan bir şeyi biliyorsan bunu belirterek ekle. Cevapları kısa tut.\n\n" +
    "ÖĞRENCİNİN NOTLARI:\n" + (notlar || "(Yazılı not yok, ekteki dosyalara bak.)");

  try {
    const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": key },
      body: JSON.stringify({ system_instruction: { parts: [{ text: sistem }] }, contents }),
    });
    if (!r.ok) throw new Error("Gemini hatası: " + r.status);
    const data = await r.json();
    const cevap = data.candidates[0].content.parts.map(p => p.text || "").join("").trim();
    res.status(200).json({ cevap });
  } catch (e) {
    console.error(e.message);
    res.status(502).json({ hata: "Yapay zekâ şu an cevap veremedi, biraz sonra tekrar dene." });
  }
};
