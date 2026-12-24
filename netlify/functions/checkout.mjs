// Cobro con Mercado Pago (Checkout Pro vía API de Orders).
// Variables de entorno en Netlify (Project configuration → Environment variables):
//   MP_ACCESS_TOKEN  → Access Token de producción de tu cuenta de Mercado Pago (nunca va en el código)
//   PRECIO_KIT       → precio del kit en pesos, solo el número (ej: 25000)
//   PRECIO_ALBUM     → precio del álbum en pesos, solo el número (ej: 18000)
//   PRECIO_COMBO     → precio del combo kit + álbum (opcional; sin esta variable no hay combo)
// GET  /api/checkout  → devuelve los precios para mostrarlos en la página
// POST /api/checkout  → crea la order de pago y devuelve el link de Mercado Pago
// El stock que se muestra es el que publican desde el panel privado (/panel → Actualizar página).

import { getStore } from "@netlify/blobs";
import { descTransf } from "../lib/mail.mjs";

const PRODUCTOS = {
  kit: { title: "Kit de scrapbooking", env: "PRECIO_KIT" },
  album: { title: "Nuestrario Personal Vol. 1", env: "PRECIO_ALBUM" },
};
const precioDe = (id) => {
  const v = Number(process.env[PRODUCTOS[id].env] || 0);
  return v > 0 ? v : null;
};

// Combo: cada par kit + álbum se cobra al precio del combo (si existe y es más barato que separado)
const precioCombo = () => {
  const c = Number(process.env.PRECIO_COMBO || 0), k = precioDe("kit"), a = precioDe("album");
  return c > 0 && k && a && c < k + a ? c : null;
};

// null = sin límite publicado (la tienda funciona como siempre)
async function stockPublico() {
  try {
    const p = await getStore({ name: "panel", consistency: "strong" }).get("publico", { type: "json" });
    if (!p) return null;
    const n = (v) => (v === null || v === undefined ? null : Math.max(0, +v || 0));
    return { kit: n(p.kit), album: n(p.album), umbral: +p.umbral || 0 };
  } catch (e) {
    console.error("stock", e);
    return null;
  }
}

export default async (req) => {
  if (req.method === "GET") {
    return Response.json({ precios: { kit: precioDe("kit"), album: precioDe("album"), combo: precioCombo() }, descTransf: descTransf(), stock: await stockPublico(), whatsapp: String(process.env.WHATSAPP || "").replace(/[^0-9]/g, "").slice(0, 15) || null });
  }
  if (req.method !== "POST") {
    return new Response("Método no permitido", { status: 405 });
  }

  const token = process.env.MP_ACCESS_TOKEN;
  if (!token) return Response.json({ error: "sin-configurar" }, { status: 503 });

  let body;
  try { body = await req.json(); } catch { return Response.json({ error: "datos" }, { status: 400 }); }

  // Cantidades y precios se calculan acá: nunca se confía en lo que manda el navegador.
  const stock = await stockPublico();
  const cant = {};
  for (const id of Object.keys(PRODUCTOS)) {
    cant[id] = Math.min(9, Math.max(0, parseInt((body.items || {})[id], 10) || 0));
    if (!cant[id]) continue;
    if (stock && stock[id] !== null && cant[id] > stock[id]) return Response.json({ error: "sin-stock", producto: id }, { status: 409 });
    if (!precioDe(id)) return Response.json({ error: "sin-precio" }, { status: 503 });
  }
  const items = [];
  let total = 0;
  const combo = precioCombo(), pares = combo ? Math.min(cant.kit, cant.album) : 0;
  if (pares){ total += combo * pares; items.push({ title: "Combo Kit de scrapbooking + Nuestrario", quantity: pares, unit_price: combo.toFixed(2), external_code: "combo" }); }
  for (const id of Object.keys(PRODUCTOS)) {
    const cantidad = cant[id] - pares;
    if (cantidad <= 0) continue;
    const unit = Math.round(precioDe(id) * 100) / 100;
    total += unit * cantidad;
    items.push({ title: PRODUCTOS[id].title, quantity: cantidad, unit_price: unit.toFixed(2), external_code: id });
  }
  if (!items.length) return Response.json({ error: "vacio" }, { status: 400 });

  const comprador = body.comprador || {};
  const origen = new URL(req.url).origin;
  const email = String(comprador.email || "").trim().slice(0, 128);

  // Checkout Pro vía API de Orders (la que recomienda Mercado Pago para integraciones nuevas)
  const order = {
    type: "online",
    processing_mode: "manual",
    total_amount: total.toFixed(2),
    external_reference: String(body.pedido || "").replace(/[^A-Za-z0-9_-]/g, "").slice(0, 64),
    items,
    config: {
      statement_descriptor: "NUESTRARIO",
      online: {
        success_url: origen + "/?pago=ok",
        pending_url: origen + "/?pago=pendiente",
        failure_url: origen + "/?pago=error",
        auto_return: "approved",
      },
    },
  };
  if (/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) {
    order.payer = { email, first_name: String(comprador.nombre || "").slice(0, 80) };
  }

  const r = await fetch("https://api.mercadopago.com/v1/orders", {
    method: "POST",
    headers: {
      Authorization: "Bearer " + token,
      "Content-Type": "application/json",
      "X-Idempotency-Key": crypto.randomUUID(),
    },
    body: JSON.stringify(order),
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || !j.checkout_url) {
    console.error("Mercado Pago", r.status, JSON.stringify(j).slice(0, 500));
    return Response.json({ error: "mercadopago" }, { status: 502 });
  }
  return Response.json({ url: j.checkout_url });
};

export const config = { path: "/api/checkout" };
