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

const ROTALAR = { "/api/summarize": require("./summarize.js"), "/api/chat": require("./chat.js"), "/api/durum": require("./durum.js") };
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
  if (req.url === "/saglik") return res.end("ok");
  if (req.url !== "/" && req.url !== "/index.html") { res.statusCode = 404; return res.end("Bulunamadı"); }
  fs.readFile(path.join(__dirname, "index.html"), (err, veri) => {
    if (err) { res.statusCode = 404; return res.end("index.html bulunamadı"); }
    res.setHeader("Content-Type", "text/html; charset=utf-8");
    res.end(veri);
  });
}).listen(process.env.PORT || 3000, () => console.log("NotCep çalışıyor: http://localhost:" + (process.env.PORT || 3000) + (process.env.GEMINI_API_KEY ? " (Gemini AÇIK)" : " (DEMO modu)")));
