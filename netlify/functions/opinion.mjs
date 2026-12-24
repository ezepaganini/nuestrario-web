// Opiniones de quienes compraron.
//   GET  /api/opinion?lista=1        → opiniones publicadas (lo que ve la tienda), sin mails ni números de pedido
//   GET  /api/opinion?p=PEDIDO&t=…   → datos para la página /opinar (si el link es válido)
//   POST /api/opinion {p,t,estrellas,texto,nombre,lugar}   → guarda la opinión "para revisar" en el panel
// Una sola opinión por pedido. Nada se publica solo: se aprueba desde el panel (Opiniones).

import { getStore } from "@netlify/blobs";
import { firmaOk, idPedido, productosDe } from "../lib/opinion.mjs";
import { esc, emailOk } from "../lib/mail.mjs";
import { avisar as avisarPush } from "../lib/push.mjs";

const json = (d, status = 200, cache = "no-store") => Response.json(d, { status, headers: { "Cache-Control": cache } });
const store = () => getStore({ name: "panel", consistency: "strong" });
const leer = async (s, k) => (await s.get(k, { type: "json" })) ?? null;
const txt = (v, n) => String(v ?? "").replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g, " ").replace(/[ \t]+/g, " ").replace(/\n{3,}/g, "\n\n").trim().slice(0, n);
const MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];

async function lista(s) {
  const m = (await leer(s, "opiniones")) || {};
  const pub = Object.values(m).filter((o) => o.estado === "publicada").sort((a, b) => (a.creado < b.creado ? 1 : -1));
  const items = pub.slice(0, 60).map((o) => {
    const f = new Date(o.creado);
    return { estrellas: o.estrellas, texto: o.texto, nombre: o.nombre, lugar: o.lugar || "", productos: o.productos || [],
      cuando: isNaN(f) ? "" : `${MESES[f.getMonth()]} ${f.getFullYear()}`, respuesta: o.respuesta || "" };
  });
  const prom = pub.length ? pub.reduce((a, o) => a + o.estrellas, 0) / pub.length : 0;
  return { cantidad: pub.length, promedio: Math.round(prom * 10) / 10, items };
}

async function avisar(o, pedido) {
  const key = process.env.RESEND_API_KEY, para = process.env.MAIL_REPLY_TO;
  if (!key || !process.env.MAIL_FROM || !para) return;
  const est = "★".repeat(o.estrellas) + "☆".repeat(5 - o.estrellas);
  const text = `${est}\n${o.nombre}${o.lugar ? ", " + o.lugar : ""} · pedido ${pedido}\n\n${o.texto || "(sin comentario)"}\n\nPara publicarla o responderla: ${process.env.SITIO || "https://nuestrario.com.ar"}/panel/#opiniones`;
  const html = `<div style="font-family:Arial,sans-serif;font-size:15px;line-height:1.6;color:#172826"><p style="font-size:22px;color:#1F8A57;margin:0 0 6px">${est}</p>
    <p style="margin:0 0 14px"><b>${esc(o.nombre)}</b>${o.lugar ? ", " + esc(o.lugar) : ""} · pedido ${esc(pedido)}</p>
    <p style="margin:0 0 18px">${esc(o.texto || "(sin comentario)").replace(/\n/g, "<br>")}</p>
    <p style="margin:0"><a href="${process.env.SITIO || "https://nuestrario.com.ar"}/panel/#opiniones">Publicarla o responderla en el panel</a></p></div>`;
  try {
    const r = await fetch("https://api.resend.com/emails", { method: "POST", headers: { Authorization: "Bearer " + key, "Content-Type": "application/json" },
      body: JSON.stringify({ from: process.env.MAIL_FROM, to: [para], subject: `Nueva opinión ${est} · ${o.nombre}`, html, text }) });
    if (!r.ok) console.error("Resend opinión", r.status);
  } catch (e) { console.error("aviso opinión", e); }
}

export default async (req) => {
  const s = store();
  const u = new URL(req.url);

  if (req.method === "GET" && u.searchParams.has("lista")) return json(await lista(s), 200, "public, max-age=120");

  let b = {};
  if (req.method === "POST") { try { b = await req.json(); } catch { return json({ error: "datos" }, 400); } }
  else if (req.method === "GET") b = { p: u.searchParams.get("p"), t: u.searchParams.get("t") };
  else return json({ error: "metodo" }, 405);

  const pedido = idPedido(b.p);
  if (!(await firmaOk(pedido, b.t))) return json({ error: "link" }, 403);
  const pedidos = (await leer(s, "pedidos")) || {};
  const p = pedidos[pedido];
  if (!p || p.estado !== "cargado") return json({ error: "link" }, 403);

  if (req.method === "GET") {
    const nombre = String(p.nombre || "").trim().split(/\s+/)[0]?.slice(0, 30) || "";
    return json({ ok: true, nombre, productos: productosDe(p.items), ya: !!p.opinion });
  }

  if (b.bot) return json({ ok: true });
  if (p.opinion) return json({ error: "ya" }, 409);
  const estrellas = Math.round(+b.estrellas);
  const nombre = txt(b.nombre, 40), lugar = txt(b.lugar, 40), texto = txt(b.texto, 800);
  if (!(estrellas >= 1 && estrellas <= 5) || !nombre) return json({ error: "datos" }, 400);

  const id = pedido;
  const o = { pedido, estrellas, texto, nombre, lugar, productos: productosDe(p.items), estado: "nueva", creado: new Date().toISOString(),
    email: emailOk(String(p.email || "")) ? String(p.email).slice(0, 254) : "" };
  const m = (await leer(s, "opiniones")) || {};
  if (m[id]) return json({ error: "ya" }, 409);
  m[id] = o;
  await s.setJSON("opiniones", m);
  try { await avisarPush(s, { tipo: "opinion", titulo: `Opinión ${"★".repeat(estrellas)} de ${nombre}`, cuerpo: texto || "Sin comentario", url: "/panel/#opiniones" }); } catch (e) { console.error(e); }
  pedidos[pedido] = { ...p, opinion: id };
  await s.setJSON("pedidos", pedidos);
  await avisar(o, pedido);
  return json({ ok: true });
};

export const config = { path: "/api/opinion" };
