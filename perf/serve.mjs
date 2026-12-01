// Tiny static server for out/ (no compression, like the desktop app reading files from disk).
// Usage: node serve.mjs <outDir> <port>
import http from "node:http";
import fs from "node:fs";
import path from "node:path";

const root = path.resolve(process.argv[2]);
const port = Number(process.argv[3] || 4321);
const types = {
  ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".mjs": "text/javascript", ".css": "text/css",
  ".json": "application/json", ".txt": "text/plain", ".svg": "image/svg+xml", ".png": "image/png", ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg", ".webp": "image/webp", ".avif": "image/avif", ".gif": "image/gif", ".ico": "image/x-icon",
  ".woff2": "font/woff2", ".woff": "font/woff", ".ttf": "font/ttf", ".wasm": "application/wasm", ".mp3": "audio/mpeg",
  ".ogg": "audio/ogg", ".wav": "audio/wav", ".mp4": "video/mp4", ".webm": "video/webm",
};

function resolve(urlPath) {
  const p = decodeURIComponent(urlPath.split("?")[0]);
  const base = path.join(root, p);
  if (!base.startsWith(root)) return null;
  const tries = p.endsWith("/") ? [path.join(base, "index.html")] : [base + ".html", base, path.join(base, "index.html")];
  for (const f of tries) { try { if (fs.statSync(f).isFile()) return f; } catch {} }
  return null;
}

http.createServer((req, res) => {
  const f = resolve(req.url);
  if (!f) { res.writeHead(404); res.end("not found"); return; }
  res.writeHead(200, { "Content-Type": types[path.extname(f).toLowerCase()] || "application/octet-stream", "Cache-Control": "no-cache" });
  fs.createReadStream(f).pipe(res);
}).listen(port, "127.0.0.1", () => console.log(`serving ${root} on http://127.0.0.1:${port}`));
