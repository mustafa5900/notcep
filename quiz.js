// NotCep - Mini test hazırlama (4 şıklı 5 soru). API anahtarı sadece sunucuda durur.
const { cagir, anahtar, hataMetni } = require("./gemini.js");

// Gemini'ye cevabın tam biçimini söylüyoruz (bozuk JSON gelmesin diye)
const SEMA = {
  type: "OBJECT",
  properties: {
    sorular: {
      type: "ARRAY",
      items: {
        type: "OBJECT",
        properties: {
          soru: { type: "STRING" },
          secenekler: { type: "ARRAY", items: { type: "STRING" } },
          dogru: { type: "INTEGER" },
          aciklama: { type: "STRING" },
        },
        required: ["soru", "secenekler", "dogru", "aciklama"],
      },
    },
  },
  required: ["sorular"],
};

const harfSil = x => String(x).replace(/^\s*[A-Da-d][\)\.\:]\s+/, "").trim();

// Gelen soruyu toparla: "dogru" sayı, "B" harfi ya da şıkkın kendisi olsa da kabul et
function duzelt(q) {
  if (!q || typeof q.soru !== "string") return null;
  const ham = Array.isArray(q.secenekler) ? q.secenekler : Array.isArray(q.siklar) ? q.siklar : null;
  if (!ham || ham.length < 2) return null;
  const sec = ham.slice(0, 4).map(harfSil);
  let d = q.dogru;
  if (typeof d === "string") {
    const t = d.trim();
    if (/^[A-Da-d]$/.test(t)) d = t.toUpperCase().charCodeAt(0) - 65;
    else if (/^\d+$/.test(t)) d = parseInt(t, 10);
    else d = sec.findIndex(x => x === harfSil(t));
  }
  if (!Number.isInteger(d) || d < 0 || d >= sec.length) return null;
  return { soru: q.soru.trim(), secenekler: sec, dogru: d, aciklama: String(q.aciklama || "") };
}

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
    "Her sorunun tam 4 şıkkı olsun (şıkların başına A), B) gibi harf yazma), sadece biri doğru olsun, yanlış şıklar mantıklı görünsün. " +
    '"dogru" alanı doğru şıkkın 0-3 arası sıra numarası olsun (0 = ilk şık). Her soru için doğru cevabın neden doğru olduğunu 1 cümleyle açıkla.' +
    "\n\nDERS NOTLARI:\n" + (text || "(Notlar ekteki dosyalarda)");
  const parts = [{ text: prompt }, ...files.map(f => ({ inline_data: { mime_type: f.mime, data: f.data } }))];

  let sonHata = null;
  for (let deneme = 0; deneme < 2; deneme++) {          // biçim bozuk gelirse bir kez daha dene
    try {
      const { metin } = await cagir({ contents: [{ parts }], generationConfig: { responseMimeType: "application/json", responseSchema: SEMA } });
      const out = JSON.parse(metin.replace(/^\s*```(?:json)?|```\s*$/g, "").trim());
      const liste = Array.isArray(out) ? out : out.sorular || out.questions || [];
      const sorular = liste.map(duzelt).filter(Boolean).slice(0, 5);
      if (!sorular.length) throw new SyntaxError("Geçerli soru yok");
      return res.status(200).json({ sorular });
    } catch (e) {
      console.error("Test denemesi", deneme + 1, e.message);
      sonHata = e;
      if (!(e instanceof SyntaxError)) break;            // ağ/kota/anahtar hatasıysa tekrar deneme
    }
  }
  res.status(502).json({ hata: sonHata instanceof SyntaxError ? "Test oluşturulamadı (cevap biçimi bozuk geldi), bir kez daha bas." : hataMetni(sonHata) });
};
