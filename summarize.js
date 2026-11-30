// NotCep - özetleme. API anahtarı SADECE sunucuda (ortam değişkeni) tutulur.
const { cagir, anahtar, hataMetni } = require("./gemini.js");

async function geminiOzet(text, files) {
  const prompt =
    "Sen bir öğrenci asistanısın. Aşağıdaki ders notlarını Türkçe olarak ayrıntılı bir özete dönüştür: 3-4 kısa paragraf, toplam yaklaşık 10-15 cümle olsun; ana başlıkları, önemli kavram ve tanımları, örnekleri ve sıralamayı (tarih, aşama vb.) koru. Paragrafları boş satırla ayır. Sonra " +
    "konuyla ilgili tam 5 tekrar sorusu hazırla ve her sorunun doğru cevabını 1-3 cümleyle yaz. Ekte görsel/PDF varsa içindeki yazıları (el yazısı dahil) oku ve onları da kullan. " +
    'Sadece şu JSON biçiminde cevap ver: {"ozet":"...","sorular":[{"soru":"...","cevap":"..."}]}\n\nDERS NOTLARI:\n' + (text || "(Notlar ekteki dosyalarda)");
  const parts = [{ text: prompt }, ...files.map(f => ({ inline_data: { mime_type: f.mime, data: f.data } }))];
  const { metin } = await cagir({ contents: [{ parts }], generationConfig: { responseMimeType: "application/json", responseSchema: { type: "OBJECT", properties: { ozet: { type: "STRING" }, sorular: { type: "ARRAY", items: { type: "OBJECT", properties: { soru: { type: "STRING" }, cevap: { type: "STRING" } }, required: ["soru", "cevap"] } } }, required: ["ozet", "sorular"] } } });
  const out = JSON.parse(metin.replace(/^```json|```$/g, "").trim());
  if (!out.ozet || !Array.isArray(out.sorular)) throw new Error("Beklenmeyen cevap");
  const sorular = out.sorular.slice(0, 5).map(q => typeof q === "string" ? { soru: q, cevap: "" } : { soru: String(q.soru || ""), cevap: String(q.cevap || "") }).filter(q => q.soru);
  if (!sorular.length) throw new Error("Beklenmeyen cevap");
  return { ozet: String(out.ozet), sorular, mod: "ai" };
}

// Demo: gerçek yapay zekâ DEĞİL. Kelime sıklığına dayalı basit bir yöntem.
const DURAK = new Set("ve ile bir bu şu o de da ki için gibi çok daha en olan olarak veya ama fakat ya her bazı ise mi mı mu mü ne nasıl kadar sonra önce üzerinde içinde arasında göre kendi olan olur olduğu edilir yapılır".split(" "));
function demoOzet(text) {
  const cumleler = text.replace(/\s+/g, " ").match(/[^.!?]+[.!?]*/g).map(s => s.trim()).filter(s => s.length > 20);
  const kelimeler = text.toLowerCase().match(/[a-zçğıöşü]{4,}/g) || [];
  const sayac = {};
  kelimeler.forEach(k => { if (!DURAK.has(k)) sayac[k] = (sayac[k] || 0) + 1; });
  const puan = c => (c.toLowerCase().match(/[a-zçğıöşü]{4,}/g) || []).reduce((t, k) => t + (sayac[k] || 0), 0) / Math.sqrt(c.length);
  const secilen = cumleler.map((c, i) => ({ c, i, p: puan(c) })).sort((a, b) => b.p - a.p).slice(0, Math.min(6, Math.max(3, Math.ceil(cumleler.length / 5)))).sort((a, b) => a.i - b.i);
  const ozet = (secilen.length ? secilen.map(s => s.c) : [text.slice(0, 200)]).join(" ");
  const anahtar = Object.keys(sayac).sort((a, b) => sayac[b] - sayac[a]).slice(0, 5);
  const sablon = [
    k => `"${k}" kavramı nedir ve notlarda neden önemlidir?`,
    k => `"${k}" ile ilgili verilen bilgileri kendi cümlelerinle anlat.`,
    k => `"${k}" hangi durumlarda karşımıza çıkar? Örnek ver.`,
    k => `"${k}" konusunun diğer kavramlarla ilişkisi nedir?`,
    k => `"${k}" hakkında en önemli nokta sence nedir?`,
  ];
  const sorular = sablon.map((f, i) => {
    const k = anahtar[i] || anahtar[0] || "bu konu";
    const cevap = cumleler.find(c => c.toLowerCase().includes(k)) || ozet;
    return { soru: f(k), cevap };
  });
  return { ozet, sorular, mod: "demo" };
}

module.exports = async function handler(req, res) {
  if (req.method !== "POST") return res.status(405).json({ hata: "Sadece POST desteklenir." });
  const text = ((req.body && req.body.text) || "").toString().trim();
  const izinli = ["application/pdf", "image/jpeg", "image/png", "image/webp"];
  const files = ((req.body && req.body.files) || []).filter(f => f && izinli.includes(f.mime) && typeof f.data === "string").slice(0, 5);
  if (!files.length && text.length < 50) return res.status(400).json({ hata: "Lütfen en az 50 karakterlik bir not gir ya da dosya/resim ekle." });
  if (text.length > 20000) return res.status(400).json({ hata: "Not çok uzun (en fazla 20000 karakter)." });
  const key = anahtar();
  if (files.length && !key) return res.status(400).json({ hata: "Resim ve PDF okumak için gerçek yapay zekâ (GEMINI_API_KEY) gerekir. Demo modunda sadece yazı, Word ve Excel çalışır." });
  let uyari = "";
  if (key) {
    try { return res.status(200).json(await geminiOzet(text, files)); }
    catch (e) {
      console.error(e.message);
      uyari = e instanceof SyntaxError ? "Yapay zekâ cevabı okunamadı, tekrar dene." : hataMetni(e);
      if (files.length) return res.status(502).json({ hata: uyari });
    }
  }
  res.status(200).json({ ...demoOzet(text), uyari });
};
