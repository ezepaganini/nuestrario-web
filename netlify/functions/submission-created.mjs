// Formularios de la página: pedidos, consultas y arrepentimientos.
// Netlify llama a esta función sola cada vez que llega un formulario verificado (no es una dirección pública).
// Queda apagada hasta que existan estas variables de entorno en Netlify:
//   RESEND_API_KEY   → clave de Resend (secreta)
//   MAIL_FROM        → remitente, ej: Nuestrario <pedidos@nuestrario.com.ar>  (dominio verificado en Resend)
//   MAIL_REPLY_TO    → adonde llegan las respuestas del comprador, ej: hola@nuestrario.com.ar
//   TRANSF_ALIAS / TRANSF_CBU / TRANSF_TITULAR → datos para transferir (opcionales)
//   PRECIO_KIT / PRECIO_ALBUM / PRECIO_COMBO → los mismos del cobro: el total se recalcula acá, no se toma del formulario

import { getStore } from "@netlify/blobs";
import { esc, emailOk } from "../lib/mail.mjs";
import { armarPedido, limpiarId } from "../lib/pedidos.mjs";
import { avisar } from "../lib/push.mjs";

// Guarda el pedido en el panel privado. Los de Mercado Pago quedan "sin terminar" hasta que se acredita el pago;
// los de transferencia ya no pasan por acá: entran con su comprobante por /api/transferencia.
async function guardarPedido(d) {
  const id = limpiarId(d.pedido);
  if (!id) return;
  const store = getStore({ name: "panel", consistency: "strong" });
  const m = (await store.get("pedidos", { type: "json" })) || {};
  if (m[id]) return;
  m[id] = armarPedido(d);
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
    try { await avisar(st, { tipo: "consulta", titulo: arr ? "Pedido de arrepentimiento" : `Consulta de ${t(d.nombre, 40) || email}`, cuerpo: t(arr ? d.motivo : d.mensaje, 160), url: "/panel/#consultas" }); } catch (e) { console.error(e); }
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

  // las transferencias entran por /api/transferencia, con el comprobante
  if (d.metodo === "transf") return new Response("las transferencias van por /api/transferencia");
  try { await guardarPedido(d); } catch (e) { console.error("panel", e); }
  // Mercado Pago: el mail sale cuando el pago se acredita (mp-webhook)
  return new Response("esperando el pago");
};
