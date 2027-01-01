import http from "node:http"; import fs from "node:fs"; import path from "node:path";
// Servidor local para probar la tienda y el panel sin publicar (no se usa en Netlify).
// Uso:  node herramientas/servidor-local.mjs   → http://localhost:8787   (clave del panel: prueba-larga-123)
import { fileURLToPath } from "node:url";
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
// @netlify/blobs falso en memoria (el real solo existe en Netlify)
const fake = path.join(root, "node_modules/@netlify/blobs");
{ fs.mkdirSync(fake, { recursive: true });   // se reescribe siempre: un store por nombre, JSON o archivos con metadata
  fs.writeFileSync(fake + "/package.json", '{"name":"@netlify/blobs","type":"module","main":"index.js"}');
  fs.writeFileSync(fake + "/index.js", `const ALL = globalThis.__BLOBS ||= new Map();
export const getStore = (o) => { const n = typeof o === "string" ? o : (o && o.name) || "x"; if (!ALL.has(n)) ALL.set(n, new Map()); const M = ALL.get(n);
  return { get: async (k, opt) => { if (!M.has(k)) return null; const v = M.get(k); return "json" in v ? JSON.parse(v.json) : v.buf; },
    setJSON: async (k, v) => { M.set(k, { json: JSON.stringify(v) }); },
    set: async (k, data, opt) => { M.set(k, { buf: Buffer.from(data), meta: (opt && opt.metadata) || {} }); },
    getWithMetadata: async (k) => M.has(k) ? { data: M.get(k).buf, metadata: M.get(k).meta } : null,
    delete: async (k) => { M.delete(k); } }; };
`); }
process.env.PANEL_CLAVE = "prueba-larga-123"; process.env.PRECIO_KIT = "39800"; process.env.PRECIO_ALBUM = "28200"; process.env.PRECIO_COMBO = "55400"; process.env.WHATSAPP = process.env.WHATSAPP || "5493510000000";
const panel = (await import(root + "/netlify/functions/panel.mjs")).default;
const sub = (await import(root + "/netlify/functions/submission-created.mjs")).default;
const checkout = (await import(root + "/netlify/functions/checkout.mjs")).default;
const opinion = (await import(root + "/netlify/functions/opinion.mjs")).default;
const transferencia = (await import(root + "/netlify/functions/transferencia.mjs")).default;
const { enviarPendientes } = await import(root + "/netlify/functions/opiniones-mail.mjs");
const carrito = (await import(root + "/netlify/functions/carrito.mjs")).default;
const visita = (await import(root + "/netlify/functions/visita.mjs")).default;
const { revisarCarritos } = await import(root + "/netlify/functions/carritos-mail.mjs");
const { getStore } = await import("@netlify/blobs");
// /__carritos?horas=N = corre la revisión de carritos como si pasaran N horas
const cronCarritos = async (req) => Response.json(await revisarCarritos(getStore({ name: "panel" }), Date.now() + (+new URL(req.url).searchParams.get("horas") || 0) * 3600e3));
// mails: con MAILS_PRUEBA=1 no salen a Resend, quedan en /__mails para mirarlos
const MAILS = [];
if (process.env.MAILS_PRUEBA) {
  process.env.RESEND_API_KEY = "prueba"; process.env.MAIL_FROM = "Nuestrario <hola@nuestrario.com.ar>";
  const f0 = globalThis.fetch;
  globalThis.fetch = async (u, o) => String(u).startsWith("https://api.resend.com") ? (MAILS.push(JSON.parse(o.body)), new Response('{"id":"x"}', { status: 200 })) : f0(u, o);
}
const mails = async () => Response.json(MAILS);
const cron = async (req) => Response.json({ enviados: await enviarPendientes(Date.now() + (+new URL(req.url).searchParams.get("dias") || 0) * 864e5) });
const types = {".html":"text/html",".webp":"image/webp",".png":"image/png",".jpg":"image/jpeg",".webmanifest":"application/manifest+json",".js":"text/javascript",".svg":"image/svg+xml",".mp4":"video/mp4",".css":"text/css",".json":"application/json"};
http.createServer(async (req, res) => {
  const u = new URL(req.url, "http://x");
  const fn = u.pathname === "/api/panel" ? panel : u.pathname === "/api/checkout" ? checkout : u.pathname === "/api/opinion" ? opinion : u.pathname === "/api/transferencia" ? transferencia : u.pathname === "/__sub" ? sub : u.pathname === "/__cron" ? cron : u.pathname === "/api/carrito" ? carrito : u.pathname === "/api/visita" ? visita : u.pathname === "/__carritos" ? cronCarritos : u.pathname === "/__mails" ? mails : null;  // /__sub = simula el aviso de formularios de Netlify · /__cron?dias=N = corre el mail de opiniones como si pasaran N días
  if (fn) {
    const body = req.method === "POST" ? await new Promise(r => { let d = ""; req.on("data", c => d += c); req.on("end", () => r(d)); }) : undefined;
    const r = await fn(new Request("http://localhost" + req.url, { method: req.method, headers: req.headers, body }));
    const hs = { "content-type": r.headers.get("content-type") || "application/json" }; const sc = r.headers.getSetCookie ? r.headers.getSetCookie() : []; if (sc.length) hs["set-cookie"] = sc; if (r.headers.get("x-sesion")) hs["x-sesion"] = r.headers.get("x-sesion"); res.writeHead(r.status, hs); res.end(await r.text()); return;
  }
  if (req.method === "POST") { res.writeHead(200); res.end("ok"); return; }
  let p = path.join(root, u.pathname); if (p.endsWith("/")) p += "index.html";
  if (!fs.existsSync(p)) { res.writeHead(404); res.end(); return; }
  res.writeHead(200, { "content-type": types[path.extname(p)] || "application/octet-stream" }); res.end(fs.readFileSync(p));
}).listen(8787, () => console.log("ok"));
