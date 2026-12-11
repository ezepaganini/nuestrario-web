// Cobro con Mercado Pago (Checkout Pro).
// Variables de entorno en Netlify (Project configuration → Environment variables):
//   MP_ACCESS_TOKEN  → Access Token de producción de tu cuenta de Mercado Pago (nunca va en el código)
//   PRECIO_KIT       → precio del kit en pesos, solo el número (ej: 25000)
//   PRECIO_ALBUM     → precio del álbum en pesos, solo el número (ej: 18000)
// GET  /api/checkout  → devuelve los precios para mostrarlos en la página
// POST /api/checkout  → crea la preferencia de pago y devuelve el link de Mercado Pago

const PRODUCTOS = {
  kit: { title: "Kit Nuestrario", env: "PRECIO_KIT" },
  album: { title: "Nuestrario Personal Vol. 1", env: "PRECIO_ALBUM" },
};
const precioDe = (id) => {
  const v = Number(process.env[PRODUCTOS[id].env] || 0);
  return v > 0 ? v : null;
};

export default async (req) => {
  if (req.method === "GET") {
    return Response.json({ precios: { kit: precioDe("kit"), album: precioDe("album") } });
  }
  if (req.method !== "POST") {
    return new Response("Método no permitido", { status: 405 });
  }

  const token = process.env.MP_ACCESS_TOKEN;
  if (!token) return Response.json({ error: "sin-configurar" }, { status: 503 });

  let body;
  try { body = await req.json(); } catch { return Response.json({ error: "datos" }, { status: 400 }); }

  // Cantidades y precios se calculan acá: nunca se confía en lo que manda el navegador.
  const items = [];
  for (const id of Object.keys(PRODUCTOS)) {
    const cantidad = Math.min(9, Math.max(0, parseInt((body.items || {})[id], 10) || 0));
    if (!cantidad) continue;
    const precio = precioDe(id);
    if (!precio) return Response.json({ error: "sin-precio" }, { status: 503 });
    items.push({ id, title: PRODUCTOS[id].title, quantity: cantidad, unit_price: precio, currency_id: "ARS" });
  }
  if (!items.length) return Response.json({ error: "vacio" }, { status: 400 });

  const comprador = body.comprador || {};
  const origen = new URL(req.url).origin;

  const preferencia = {
    items,
    payer: {
      name: String(comprador.nombre || "").slice(0, 80),
      email: String(comprador.email || "").slice(0, 120),
    },
    back_urls: {
      success: origen + "/?pago=ok",
      pending: origen + "/?pago=pendiente",
      failure: origen + "/?pago=error",
    },
    auto_return: "approved",
    external_reference: String(body.pedido || "").slice(0, 64),
    statement_descriptor: "NUESTRARIO",
  };

  const r = await fetch("https://api.mercadopago.com/checkout/preferences", {
    method: "POST",
    headers: { Authorization: "Bearer " + token, "Content-Type": "application/json" },
    body: JSON.stringify(preferencia),
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || !j.init_point) {
    return Response.json({ error: "mercadopago" }, { status: 502 });
  }
  return Response.json({ url: j.init_point });
};

export const config = { path: "/api/checkout" };
