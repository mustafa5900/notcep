// Yerel sunucu - ek paket gerekmez (Node.js 18+).
const http = require("http");
const fs = require("fs");
const path = require("path");

// .env dosyasını oku (varsa)
try {
  fs.readFileSync(path.join(__dirname, ".env"), "utf8").split(/\r?\n/).forEach(l => {
    const m = l.match(/^\s*([A-Z_]+)\s*=\s*(.*)\s*$/);
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^["']|["']$/g, "");
  });
} catch {}

const ROTALAR = { "/api/summarize": require("./api/summarize.js"), "/api/chat": require("./api/chat.js"), "/api/quiz": require("./api/quiz.js") };
const TIPLER = { ".html": "text/html; charset=utf-8", ".css": "text/css", ".js": "text/javascript", ".svg": "image/svg+xml" };

http.createServer((req, res) => {
  if (ROTALAR[req.url]) {
    let govde = "";
    req.on("data", c => (govde += c));
    req.on("end", () => {
      try { req.body = JSON.parse(govde || "{}"); } catch { req.body = {}; }
      res.status = c => { res.statusCode = c; return res; };
      res.json = o => { res.setHeader("Content-Type", "application/json; charset=utf-8"); res.end(JSON.stringify(o)); };
      ROTALAR[req.url](req, res);
    });
    return;
  }
  const dosya = path.join(__dirname, "public", req.url === "/" ? "index.html" : path.normalize(req.url).replace(/^(\.\.[\/\\])+/, ""));
  fs.readFile(dosya, (err, veri) => {
    if (err) { res.statusCode = 404; return res.end("Bulunamadı"); }
    res.setHeader("Content-Type", TIPLER[path.extname(dosya)] || "application/octet-stream");
    res.end(veri);
  });
}).listen(3000, () => console.log("NotCep çalışıyor: http://localhost:3000" + (process.env.GEMINI_API_KEY ? " (Gemini AÇIK)" : " (DEMO modu)")));
