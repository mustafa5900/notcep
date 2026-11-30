// NotCep - özetleme mantığı. Hem yerelde (server.js) hem Vercel'de çalışır.
// API anahtarı SADECE sunucuda (ortam değişkeni) tutulur, tarayıcıya gitmez.

const MODEL = "gemini-2.5-flash";

async function geminiOzet(text, files, key) {
  const prompt =
    "Sen bir öğrenci asistanısın. Aşağıdaki ders notlarını Türkçe olarak 3-5 cümlelik kısa bir özete dönüştür " +
    "ve konuyla ilgili tam 5 tekrar sorusu hazırla. Ekte görsel/PDF varsa içindeki yazıları (el yazısı dahil) oku ve onları da kullan. " +
    'Sadece şu JSON biçiminde cevap ver: {"ozet":"...","sorular":["...","...","...","...","..."]}\n\nDERS NOTLARI:\n' + (text || "(Notlar ekteki dosyalarda)");
  const parts = [{ text: prompt }, ...files.map(f => ({ inline_data: { mime_type: f.mime, data: f.data } }))];
  const r = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": key },
      body: JSON.stringify({
        contents: [{ parts }],
        generationConfig: { responseMimeType: "application/json" },
      }),
    }
  );
  if (!r.ok) throw new Error("Gemini hatası: " + r.status);
  const data = await r.json();
  const out = JSON.parse(data.candidates[0].content.parts[0].text);
  if (!out.ozet || !Array.isArray(out.sorular)) throw new Error("Beklenmeyen cevap");
  return { ozet: String(out.ozet), sorular: out.sorular.slice(0, 5).map(String), mod: "ai" };
}

// Demo: gerçek yapay zekâ DEĞİL. Kelime sıklığına dayalı basit bir yöntem.
const DURAK = new Set("ve ile bir bu şu o de da ki için gibi çok daha en olan olarak veya ama fakat ya her bazı ise mi mı mu mü ne nasıl kadar sonra önce üzerinde içinde arasında göre kendi olan olur olduğu edilir yapılır".split(" "));
function demoOzet(text) {
  const cumleler = text.replace(/\s+/g, " ").match(/[^.!?]+[.!?]*/g).map(s => s.trim()).filter(s => s.length > 20);
  const kelimeler = text.toLowerCase().match(/[a-zçğıöşü]{4,}/g) || [];
  const sayac = {};
  kelimeler.forEach(k => { if (!DURAK.has(k)) sayac[k] = (sayac[k] || 0) + 1; });
  const puan = c => (c.toLowerCase().match(/[a-zçğıöşü]{4,}/g) || []).reduce((t, k) => t + (sayac[k] || 0), 0) / Math.sqrt(c.length);
  const secilen = cumleler.map((c, i) => ({ c, i, p: puan(c) })).sort((a, b) => b.p - a.p).slice(0, 3).sort((a, b) => a.i - b.i);
  const ozet = (secilen.length ? secilen.map(s => s.c) : [text.slice(0, 200)]).join(" ");
  const anahtar = Object.keys(sayac).sort((a, b) => sayac[b] - sayac[a]).slice(0, 5);
  const sablon = [
    k => `"${k}" kavramı nedir ve notlarda neden önemlidir?`,
    k => `"${k}" ile ilgili verilen bilgileri kendi cümlelerinle anlat.`,
    k => `"${k}" hangi durumlarda karşımıza çıkar? Örnek ver.`,
    k => `"${k}" konusunun diğer kavramlarla ilişkisi nedir?`,
    k => `"${k}" hakkında en önemli nokta sence nedir?`,
  ];
  const sorular = sablon.map((f, i) => f(anahtar[i] || anahtar[0] || "bu konu"));
  return { ozet, sorular, mod: "demo" };
}

module.exports = async function handler(req, res) {
  if (req.method !== "POST") return res.status(405).json({ hata: "Sadece POST desteklenir." });
  const text = ((req.body && req.body.text) || "").toString().trim();
  const izinli = ["application/pdf", "image/jpeg", "image/png", "image/webp"];
  const files = ((req.body && req.body.files) || []).filter(f => f && izinli.includes(f.mime) && typeof f.data === "string").slice(0, 5);
  if (!files.length && text.length < 50) return res.status(400).json({ hata: "Lütfen en az 50 karakterlik bir not gir ya da dosya/resim ekle." });
  if (text.length > 20000) return res.status(400).json({ hata: "Not çok uzun (en fazla 20000 karakter)." });
  const key = process.env.GEMINI_API_KEY;
  if (files.length && !key) return res.status(400).json({ hata: "Resim ve PDF okumak için gerçek yapay zekâ (GEMINI_API_KEY) gerekir. Demo modunda sadece yazı, Word ve Excel çalışır." });
  try {
    if (key) return res.status(200).json(await geminiOzet(text, files, key));
  } catch (e) {
    console.error(e.message);
    if (files.length) return res.status(502).json({ hata: "Yapay zekâ şu an cevap veremedi, biraz sonra tekrar dene." });
  }
  res.status(200).json(demoOzet(text));
};
