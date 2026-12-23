// Formularios de la página: pedidos, consultas y arrepentimientos.
// Netlify llama a esta función sola cada vez que llega un formulario verificado (no es una dirección pública).
// Queda apagada hasta que existan estas variables de entorno en Netlify:
//   RESEND_API_KEY   → clave de Resend (secreta)
//   MAIL_FROM        → remitente, ej: Nuestrario <pedidos@nuestrario.com.ar>  (dominio verificado en Resend)
//   MAIL_REPLY_TO    → adonde llegan las respuestas del comprador, ej: hola@nuestrario.com.ar
//   TRANSF_ALIAS / TRANSF_CBU / TRANSF_TITULAR → datos para transferir (opcionales)
//   PRECIO_KIT / PRECIO_ALBUM / PRECIO_COMBO → los mismos del cobro: el total se recalcula acá, no se toma del formulario

import { getStore } from "@netlify/blobs";
import { PRODUCTOS, esc, pesos, comboDe, emailOk, mailPedido, descTransf } from "../lib/mail.mjs";

// Guarda el pedido en el panel privado (/panel → Ventas → Pedidos de la web) para confirmarlo con un toque.
async function guardarPedido(d) {
  const id = String(d.pedido || "").replace(/[^A-Za-z0-9]/g, "").slice(0, 20);
  if (!id) return;
  const t = (v, n = 120) => String(v ?? "").replace(/[\u0000-\u001f]/g, " ").trim().slice(0, n);
  const cant = (v) => Math.min(9, Math.max(0, parseInt(v, 10) || 0));
  const precios = {};
  for (const [k, [, env]] of Object.entries(PRODUCTOS)) precios[k] = Number(process.env[env] || 0);
  const items = { kit: cant(d.kit), album: cant(d.album) };
  const ar = new Date(Date.now() - 3 * 3600e3).toISOString();
  const store = getStore({ name: "panel", consistency: "strong" });
  const m = (await store.get("pedidos", { type: "json" })) || {};
  if (m[id]) return;
  const transf = d.metodo === "transf";
  const bruto = items.kit * precios.kit + items.album * precios.album - comboDe(items, precios).descuento;
  const descT = transf ? Math.round(bruto * descTransf()) : 0;   // 10% por transferencia
  m[id] = {
    fecha: ar.slice(0, 10), hora: ar.slice(11, 16), creado: new Date().toISOString(), estado: "nuevo",
    nombre: t(d.nombre, 80), email: t(d.email, 254), telefono: t(d.telefono, 40),
    direccion: [t(d.direccion), t(d.piso, 30), t(d.ciudad, 60), t(d.provincia, 60), t(d.cp, 12)].filter(Boolean).join(", "),
    notas: t(d.notas, 300), metodo: transf ? "transf" : "mp", items, precios,
    descuento: comboDe(items, precios).descuento, descTransf: descT,
    total: bruto - descT,
  };
  await store.setJSON("pedidos", m);
}

// Consultas y pedidos de arrepentimiento: llegan a hola@ y al responder le contestás directo a la persona
async function aviso(payload){
  const d = payload.data || {};
  if (d.bot) return new Response("bot");
  const key = process.env.RESEND_API_KEY, para = process.env.MAIL_REPLY_TO;
  const email = String(d.email || "").trim().slice(0, 254);
  const t = (v, n) => String(v ?? "").replace(/[\u0000-\u0008\u000b-\u001f]/g, " ").trim().slice(0, n);
  const arr = payload.form_name === "arrepentimiento";
  const campos = arr
    ? [["Código", t(d.codigo, 30)], ["Nombre", t(d.nombre, 80)], ["Mail", email], ["Teléfono", t(d.telefono, 40)], ["Pedido", t(d.pedido, 30)], ["Fecha de compra", t(d.fecha, 12)], ["Motivo", t(d.motivo, 2000)]]
    : [["Nombre", t(d.nombre, 80)], ["Mail", email], ["Consulta", t(d.mensaje, 2000)]];
  // queda también en el panel (campanita), por si el mail se pierde
  try {
    const st = getStore({ name: "panel", consistency: "strong" });
    const m = (await st.get("consultas", { type: "json" })) || {};
    const id = Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
    m[id] = { tipo: arr ? "arrepentimiento" : "consulta", nombre: t(d.nombre, 80), email, texto: t(arr ? d.motivo : d.mensaje, 1500), codigo: arr ? t(d.codigo, 30) : "", creado: new Date().toISOString() };
    const ids = Object.keys(m).sort((a, b) => (m[a].creado < m[b].creado ? 1 : -1));
    for (const k of ids.slice(150)) delete m[k];
    await st.setJSON("consultas", m);
  } catch (e) { console.error("consulta al panel", e); }
  if (!key || !process.env.MAIL_FROM || !para) return new Response("mail apagado");
  const text = campos.filter(([, v]) => v).map(([k, v]) => `${k}: ${v}`).join("\n");
  const html = `<div style="font-family:Arial,sans-serif;font-size:15px;line-height:1.6;color:#172826">${campos.filter(([, v]) => v).map(([k, v]) =>
    `<p style="margin:0 0 10px"><b>${esc(k)}</b><br>${esc(v).replace(/\n/g, "<br>")}</p>`).join("")}</div>`;
  const r = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: "Bearer " + key, "Content-Type": "application/json" },
    body: JSON.stringify({
      from: process.env.MAIL_FROM, to: [para], ...(emailOk(email) ? { reply_to: email } : {}),
      subject: arr ? `Arrepentimiento ${t(d.codigo, 30)} · ${t(d.nombre, 60)}` : `Consulta de ${t(d.nombre, 60) || email}`,
      html, text,
    }),
  });
  if (!r.ok) console.error("Resend aviso", r.status, (await r.text()).slice(0, 300));
  return new Response(r.ok ? "avisado" : "error", { status: r.ok ? 200 : 502 });
}

export default async (req) => {
  let payload;
  try { ({ payload } = await req.json()); } catch { return new Response("sin datos", { status: 400 }); }
  if (payload && (payload.form_name === "consulta" || payload.form_name === "arrepentimiento")) return aviso(payload);
  if (!payload || payload.form_name !== "pedido") return new Response("no es un pedido");
  const d = payload.data || {};
  if (d.bot) return new Response("bot");

  try { await guardarPedido(d); } catch (e) { console.error("panel", e); }

  // Mercado Pago: el mail sale cuando el pago se acredita (mp-webhook). Transferencia: sale ya, con los datos para transferir.
  if (d.metodo !== "transf") return new Response("esperando el pago");
  return mailPedido(d);
};
