import http from "node:http"; import fs from "node:fs"; import path from "node:path";
// Servidor local para probar la tienda y el panel sin publicar (no se usa en Netlify).
// Uso:  node herramientas/servidor-local.mjs   → http://localhost:8787   (clave del panel: prueba-larga-123)
import { fileURLToPath } from "node:url";
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
// @netlify/blobs falso en memoria (el real solo existe en Netlify)
const fake = path.join(root, "node_modules/@netlify/blobs");
if (!fs.existsSync(fake + "/index.js")) { fs.mkdirSync(fake, { recursive: true });
  fs.writeFileSync(fake + "/package.json", '{"name":"@netlify/blobs","type":"module","main":"index.js"}');
  fs.writeFileSync(fake + "/index.js", 'const M = globalThis.__BLOBS ||= new Map();\nexport const getStore = () => ({ get: async (k) => M.has(k) ? JSON.parse(M.get(k)) : null, setJSON: async (k, v) => { M.set(k, JSON.stringify(v)); } });\n'); }
process.env.PANEL_CLAVE = "prueba-larga-123"; process.env.PRECIO_KIT = "44900"; process.env.PRECIO_ALBUM = "21500"; process.env.PRECIO_COMBO = "54900";
const panel = (await import(root + "/netlify/functions/panel.mjs")).default;
const sub = (await import(root + "/netlify/functions/submission-created.mjs")).default;
const checkout = (await import(root + "/netlify/functions/checkout.mjs")).default;
const opinion = (await import(root + "/netlify/functions/opinion.mjs")).default;
const { enviarPendientes } = await import(root + "/netlify/functions/opiniones-mail.mjs");
const cron = async (req) => Response.json({ enviados: await enviarPendientes(Date.now() + (+new URL(req.url).searchParams.get("dias") || 0) * 864e5) });
const types = {".html":"text/html",".webp":"image/webp",".png":"image/png",".jpg":"image/jpeg",".webmanifest":"application/manifest+json",".js":"text/javascript",".svg":"image/svg+xml",".mp4":"video/mp4",".css":"text/css",".json":"application/json"};
http.createServer(async (req, res) => {
  const u = new URL(req.url, "http://x");
  const fn = u.pathname === "/api/panel" ? panel : u.pathname === "/api/checkout" ? checkout : u.pathname === "/api/opinion" ? opinion : u.pathname === "/__sub" ? sub : u.pathname === "/__cron" ? cron : null;  // /__sub = simula el aviso de formularios de Netlify · /__cron?dias=N = corre el mail de opiniones como si pasaran N días
  if (fn) {
    const body = req.method === "POST" ? await new Promise(r => { let d = ""; req.on("data", c => d += c); req.on("end", () => r(d)); }) : undefined;
    const r = await fn(new Request("http://localhost" + req.url, { method: req.method, headers: req.headers, body }));
    res.writeHead(r.status, { "content-type": "application/json" }); res.end(await r.text()); return;
  }
  if (req.method === "POST") { res.writeHead(200); res.end("ok"); return; }
  let p = path.join(root, u.pathname); if (p.endsWith("/")) p += "index.html";
  if (!fs.existsSync(p)) { res.writeHead(404); res.end(); return; }
  res.writeHead(200, { "content-type": types[path.extname(p)] || "application/octet-stream" }); res.end(fs.readFileSync(p));
}).listen(8787, () => console.log("ok"));
