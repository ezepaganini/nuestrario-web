// Cobro con Mercado Pago (Checkout Pro).
// Variables de entorno en Netlify (Project configuration → Environment variables):
//   MP_ACCESS_TOKEN  → Access Token de producción de tu cuenta de Mercado Pago (nunca va en el código)
//   PRECIO_KIT       → precio del kit en pesos, solo el número (ej: 25000)
// GET  /api/checkout  → devuelve el precio para mostrarlo en la página
// POST /api/checkout  → crea la preferencia de pago y devuelve el link de Mercado Pago

export default async (req) => {
  const precio = Number(process.env.PRECIO_KIT || 0);

  if (req.method === "GET") {
    return Response.json({ precio: precio > 0 ? precio : null });
  }
  if (req.method !== "POST") {
    return new Response("Método no permitido", { status: 405 });
  }

  const token = process.env.MP_ACCESS_TOKEN;
  if (!token || !(precio > 0)) {
    return Response.json({ error: "sin-configurar" }, { status: 503 });
  }

  let body;
  try { body = await req.json(); } catch { return Response.json({ error: "datos" }, { status: 400 }); }

  // La cantidad y el precio se calculan acá, nunca se confía en lo que manda el navegador.
  const cantidad = Math.min(9, Math.max(1, parseInt(body.cantidad, 10) || 1));
  const comprador = body.comprador || {};
  const origen = new URL(req.url).origin;

  const preferencia = {
    items: [{ id: "kit-nuestrario", title: "Kit Nuestrario", quantity: cantidad, unit_price: precio, currency_id: "ARS" }],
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
