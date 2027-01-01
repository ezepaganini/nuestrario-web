// Carritos sin terminar (ver netlify/lib/carritos.mjs).
//   POST { cid, items, datos, paso, pedido? }  → guarda o actualiza el carrito (solo si dejó mail o WhatsApp)
//   GET  ?c=<cid>&t=<firma>                     → lo que hace falta para retomar la compra (link del mail o del WhatsApp)
//   GET  ?baja=<cid>&t=<firma>                  → no mandarle más recordatorios

import { getStore } from "@netlify/blobs";
import { armarPedido } from "../lib/pedidos.mjs";
import { esc } from "../lib/mail.mjs";
import { limpiarCid, contactable, leerCarritos, firmaCarritoOk, firmaBajaOk, DIAS_BORRAR } from "../lib/carritos.mjs";

const CAMPOS = { nombre: 80, email: 254, telefono: 40, entrega: 12, direccion: 120, piso: 30, cp: 12, ciudad: 60, provincia: 60, sucursal: 120, notas: 300 };
const PASOS = ["datos", "pago", "mp", "transf"];
const err = (code, status = 400) => Response.json({ error: code }, { status });
const t = (v, n) => String(v ?? "").replace(/[\u0000-\u001f]/g, " ").trim().slice(0, n);

const pagina = (titulo, texto) => new Response(`<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>${esc(titulo)} · Nuestrario</title></head>
<body style="margin:0;min-height:100vh;display:grid;place-items:center;background:#EEF2F2;font-family:Raleway,'Helvetica Neue',Helvetica,Arial,sans-serif;color:#4F5F5F">
<main style="max-width:420px;padding:40px 28px;text-align:center"><div style="font-weight:300;font-size:24px;letter-spacing:9px;padding-left:9px;color:#4F5F5F">nuestrario</div>
<h1 style="font-weight:300;font-size:24px;margin:34px 0 10px;color:#172826">${esc(titulo)}</h1><p style="font-size:16px;line-height:1.6;margin:0 0 28px">${esc(texto)}</p>
<a href="/" style="color:#1F8A57;font-weight:600;text-decoration:none">Ir a nuestrario.com.ar →</a></main></body></html>`, { headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" } });

export default async (req) => {
  const store = getStore({ name: "panel", consistency: "strong" });
  const u = new URL(req.url);

  // baja: desde el link del mail (GET) o desde el botón "Desuscribir" del programa de mail (POST de un clic)
  if (u.searchParams.has("baja")) {
    const cid = limpiarCid(u.searchParams.get("baja"));
    if (!(await firmaBajaOk(cid, u.searchParams.get("t")))) return pagina("Link vencido", "Este link no es válido. Si querés, escribinos y lo resolvemos.");
    const m = await leerCarritos(store);
    if (m[cid]) { m[cid] = { ...m[cid], noMail: new Date().toISOString() }; await store.setJSON("carritos", m); }
    return pagina("Listo", "No te vamos a mandar más recordatorios de este carrito.");
  }

  if (req.method === "GET") {
    const cid = limpiarCid(u.searchParams.get("c"));
    if (!(await firmaCarritoOk(cid, u.searchParams.get("t")))) return err("link", 403);
    const m = await leerCarritos(store), c = m[cid];
    if (!c) return err("carrito", 404);
    if (c.compro) return Response.json({ compro: true });
    m[cid] = { ...c, volvio: new Date().toISOString() };
    await store.setJSON("carritos", m);
    return Response.json({ items: c.items, datos: c.datos });
  }
  if (req.method !== "POST") return err("metodo", 405);

  let b;
  try { b = await req.json(); } catch { return err("datos"); }
  const cid = limpiarCid(b.cid);
  if (!cid) return err("carrito");
  const datos = {};
  for (const [k, n] of Object.entries(CAMPOS)) if (b.datos?.[k] != null && b.datos[k] !== "") datos[k] = t(b.datos[k], n);
  if (!contactable(datos)) return Response.json({ ok: false, motivo: "sin-contacto" });   // no hay forma de volver a escribirle
  const p = armarPedido({ ...datos, kit: b.items?.kit, album: b.items?.album, metodo: b.paso === "transf" ? "transf" : "mp", origen: b.origen });
  if (!p.items.kit && !p.items.album) return Response.json({ ok: false, motivo: "vacio" });

  const m = await leerCarritos(store), ahora = new Date().toISOString(), viejo = m[cid] || {};
  if (viejo.compro) return Response.json({ ok: true, compro: true });
  const paso = PASOS.includes(b.paso) ? b.paso : "datos";
  const pasoMax = PASOS.indexOf(paso) > PASOS.indexOf(viejo.paso || "datos") || !viejo.paso ? paso : viejo.paso;
  m[cid] = {
    ...viejo, creado: viejo.creado || ahora, actualizado: ahora, datos,
    nombre: p.nombre, email: p.email, telefono: p.telefono, entrega: p.entrega, direccion: p.direccion,
    items: p.items, total: p.total, descuento: p.descuento, paso: pasoMax, origen: viejo.origen?.canal && viejo.origen.canal !== "directo" && p.origen.canal === "directo" ? viejo.origen : p.origen,
    ...(paso === "mp" && b.pedido ? { pedido: String(b.pedido).replace(/[^A-Za-z0-9]/g, "").slice(0, 20) } : {}),
  };
  // limpieza: lo muy viejo se borra (los compradores ya quedaron como pedidos)
  const corte = new Date(Date.now() - DIAS_BORRAR * 864e5).toISOString();
  for (const [k, c] of Object.entries(m)) if ((c.actualizado || c.creado || "") < corte) delete m[k];
  const ids = Object.keys(m);
  if (ids.length > 400) ids.sort((a, c) => (m[a].actualizado || "") < (m[c].actualizado || "") ? -1 : 1).slice(0, ids.length - 400).forEach((k) => delete m[k]);
  await store.setJSON("carritos", m);
  return Response.json({ ok: true });
};

export const config = { path: "/api/carrito" };
