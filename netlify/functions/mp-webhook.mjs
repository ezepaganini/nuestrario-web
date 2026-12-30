// Aviso de Mercado Pago: cuando un pago se acredita, el pedido se confirma solo.
// - pasa a "cargado" en el panel y se cargan las ventas (con la comisión que corresponda)
// - le llega al comprador el mail "Confirmamos tu compra"
// Configuración en Mercado Pago → Tus integraciones → la app → Webhooks:
//   URL de producción: https://nuestrario.com.ar/api/mp-webhook   ·   Evento: "Order (Mercado Pago)"
// Variables en Netlify: MP_ACCESS_TOKEN (ya está) y, opcional, MP_WEBHOOK_SECRET (la "clave secreta" de esa pantalla).
// Nunca se confía en lo que trae el aviso: el estado del pago se consulta directo a Mercado Pago.

import { gastosDelPedido } from "../lib/costos.mjs";
import { bajarPublico } from "../lib/pedidos.mjs";
import { avisar } from "../lib/push.mjs";
import { marcarComprado } from "../lib/carritos.mjs";
import { getStore } from "@netlify/blobs";
import { mailPedido } from "../lib/mail.mjs";

const PRODS = [["kit", "Kit"], ["album", "Álbum"]];
const enc = new TextEncoder();

async function firmaOk(req, dataId) {
  const secret = process.env.MP_WEBHOOK_SECRET;
  if (!secret) return true; // sin clave configurada igual es seguro: el estado se verifica con la API
  const sig = req.headers.get("x-signature") || "", rid = req.headers.get("x-request-id") || "";
  const parts = Object.fromEntries(sig.split(",").map((p) => p.trim().split("=")));
  if (!parts.ts || !parts.v1) return false;
  const manifest = `id:${String(dataId).toLowerCase()};request-id:${rid};ts:${parts.ts};`;
  const key = await crypto.subtle.importKey("raw", enc.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const hex = [...new Uint8Array(await crypto.subtle.sign("HMAC", key, enc.encode(manifest)))].map((b) => b.toString(16).padStart(2, "0")).join("");
  return hex === parts.v1;
}

export default async (req) => {
  if (req.method !== "POST") return new Response("ok");
  const token = process.env.MP_ACCESS_TOKEN;
  if (!token) return new Response("sin token", { status: 503 });

  const url = new URL(req.url);
  let body = {};
  try { body = await req.json(); } catch {}
  const id = String(url.searchParams.get("data.id") || body?.data?.id || "").replace(/[^A-Za-z0-9]/g, "").slice(0, 60);
  if (!id || (body.type && body.type !== "order")) return new Response("ignorado");
  if (!(await firmaOk(req, id))) return new Response("firma", { status: 401 });

  const r = await fetch("https://api.mercadopago.com/v1/orders/" + id, { headers: { Authorization: "Bearer " + token } });
  if (!r.ok) { console.error("MP order", r.status); return new Response("consulta", { status: 502 }); }
  const o = await r.json();
  if (o.status !== "processed") return new Response("todavía no: " + o.status);

  const ref = String(o.external_reference || "").replace(/[^A-Za-z0-9]/g, "").slice(0, 20);
  const s = getStore({ name: "panel", consistency: "strong" });
  const pedidos = (await s.get("pedidos", { type: "json" })) || {};
  const p = pedidos[ref];
  if (!p) return new Response("pedido sin registrar todavía", { status: 404 }); // Mercado Pago reintenta más tarde
  if (p.estado === "cargado") return new Response("ya estaba");

  // comisión según cómo pagó: 3 cuotas sin interés o un pago
  const cfg = (await s.get("cfg", { type: "json" })) || {};
  const coms = cfg.comisiones || [];
  const cuotas = +(o.transactions?.payments?.[0]?.payment_method?.installments || 1);
  const medio = (cuotas > 1 && coms.find((c) => /cuotas/i.test(c.medio))?.medio) || "Mercado Pago";
  const pc = +(coms.find((c) => c.medio === medio)?.pct ?? 0.043);

  const ventas = (await s.get("ventas", { type: "json" })) || {};
  const precioDe = (k, nom) => +p.precios?.[k] || +cfg.precios?.[nom] || 0;
  const lista = PRODS.reduce((a, [k, nom]) => a + (+p.items?.[k] || 0) * precioDe(k, nom), 0), desc = +p.descuento || 0;
  const ahora = new Date().toISOString();
  for (const [k, nom] of PRODS) {
    const cant = +p.items?.[k] || 0;
    if (!cant) continue;
    const pl = precioDe(k, nom), total = Math.round((cant * pl - (lista ? desc * cant * pl / lista : 0)) * 100) / 100;
    const com = Math.round(total * pc * 100) / 100;
    ventas[`${ref}-${k}`] = { fecha: p.fecha, producto: nom, cantidad: cant, precio: Math.round(total / cant * 100) / 100, medio, comisionPct: pc,
      total, comision: com, neto: Math.round((total - com) * 100) / 100, pedido: ref, notas: (p.nombre || "") + " · confirmado por Mercado Pago", creado: ahora };
  }
  await s.setJSON("ventas", ventas);
  try { await s.setJSON("gastos", gastosDelPedido((await s.get("gastos", { type: "json" })) || {}, ref, cfg, p.fecha)); } catch (e) { console.error("gastos del pedido", e); }
  pedidos[ref] = { ...p, estado: "cargado", confirmado: ahora, medio, auto: true, mpOrden: id, pagado: o.total_paid_amount || o.total_amount, avisadoAprobado: ahora };
  await s.setJSON("pedidos", pedidos);
  await bajarPublico(s, p.items);   // la página baja sola con cada venta cobrada
  await marcarComprado(s, { pedido: ref });   // el carrito que fue a Mercado Pago deja de estar "sin terminar"
  try { await avisar(s, { tipo: "compra", titulo: "Compra con Mercado Pago", cuerpo: `${p.nombre || ref} · $${Math.round(p.total || 0).toLocaleString("es-AR")} · ${[p.items?.kit && "Kit", p.items?.album && "Nuestrario"].filter(Boolean).join(" + ")} · para despachar`, url: "/panel/#ventas" }); } catch (e) { console.error(e); }

  try { await mailPedido({ nombre: p.nombre, email: p.email, pedido: ref, kit: p.items?.kit, album: p.items?.album, metodo: "mp", entrega: p.entrega, sucursal: p.sucursal }, { pagado: true }); }
  catch (e) { console.error("mail", e); }
  return new Response("confirmado");
};

export const config = { path: "/api/mp-webhook" };
