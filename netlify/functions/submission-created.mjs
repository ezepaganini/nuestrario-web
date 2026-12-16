// Mail de confirmación a quien compra.
// Netlify llama a esta función sola cada vez que llega un formulario verificado (no es una dirección pública).
// Queda apagada hasta que existan estas variables de entorno en Netlify:
//   RESEND_API_KEY   → clave de Resend (secreta)
//   MAIL_FROM        → remitente, ej: Nuestrario <pedidos@nuestrario.com.ar>  (dominio verificado en Resend)
//   MAIL_REPLY_TO    → adonde llegan las respuestas del comprador, ej: hola@nuestrario.com.ar
//   TRANSF_ALIAS / TRANSF_CBU / TRANSF_TITULAR → datos para transferir (opcionales)
//   PRECIO_KIT / PRECIO_ALBUM / PRECIO_COMBO → los mismos del cobro: el total se recalcula acá, no se toma del formulario

import { getStore } from "@netlify/blobs";

const PRODUCTOS = { kit: ["Kit Nuestrario", "PRECIO_KIT"], album: ["Nuestrario Personal Vol. 1", "PRECIO_ALBUM"] };
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const pesos = (n) => "$" + Math.round(n).toLocaleString("es-AR");
// Combo kit + álbum: cada par sale al precio del combo
function comboDe(items, precios){
  const c = Number(process.env.PRECIO_COMBO || 0);
  if (!(c > 0 && precios.kit > 0 && precios.album > 0 && c < precios.kit + precios.album)) return { pares: 0, descuento: 0, precio: 0 };
  const pares = Math.min(items.kit || 0, items.album || 0);
  return { pares, descuento: pares * (precios.kit + precios.album - c), precio: c };
}
const emailOk = (e) => /^[^@\s]{1,64}@[^@\s]{1,190}\.[a-z]{2,24}$/i.test(e);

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
  m[id] = {
    fecha: ar.slice(0, 10), hora: ar.slice(11, 16), creado: new Date().toISOString(), estado: "nuevo",
    nombre: t(d.nombre, 80), email: t(d.email, 254), telefono: t(d.telefono, 40),
    direccion: [t(d.direccion), t(d.piso, 30), t(d.ciudad, 60), t(d.provincia, 60), t(d.cp, 12)].filter(Boolean).join(", "),
    notas: t(d.notas, 300), metodo: d.metodo === "transf" ? "transf" : "mp", items, precios,
    descuento: comboDe(items, precios).descuento,
    total: items.kit * precios.kit + items.album * precios.album - comboDe(items, precios).descuento,
  };
  await store.setJSON("pedidos", m);
}

export default async (req) => {
  let payload;
  try { ({ payload } = await req.json()); } catch { return new Response("sin datos", { status: 400 }); }
  if (!payload || payload.form_name !== "pedido") return new Response("no es un pedido");
  const d = payload.data || {};
  if (d.bot) return new Response("bot");

  try { await guardarPedido(d); } catch (e) { console.error("panel", e); }

  const key = process.env.RESEND_API_KEY;
  if (!key || !process.env.MAIL_FROM) return new Response("mail apagado");

  const email = String(d.email || "").trim().slice(0, 254);
  if (!emailOk(email)) return new Response("mail inválido");

  // Solo datos que armamos nosotros: nombre corto y sin links, productos y total recalculados.
  const nombre = String(d.nombre || "").replace(/[^\p{L}\s'-]/gu, "").trim().split(/\s+/)[0]?.slice(0, 30) || "";
  const pedido = String(d.pedido || "").replace(/[^A-Za-z0-9]/g, "").slice(0, 20);
  const lineas = [];
  let total = 0;
  const cant = {}, prec = {};
  for (const [id, [, env]] of Object.entries(PRODUCTOS)) { cant[id] = Math.min(9, Math.max(0, parseInt(d[id], 10) || 0)); prec[id] = Number(process.env[env] || 0); }
  const cb = comboDe(cant, prec);
  if (cb.pares) { lineas.push(["Combo Kit + Nuestrario Personal", cb.pares, cb.precio * cb.pares]); total += cb.precio * cb.pares; }
  for (const [id, [titulo]] of Object.entries(PRODUCTOS)) {
    const q = cant[id] - cb.pares, p = prec[id];
    if (q > 0 && p > 0) { lineas.push([titulo, q, p * q]); total += p * q; }
  }
  if (!lineas.length) return new Response("sin productos");
  const transf = d.metodo === "transf";

  const T = {
    alias: process.env.TRANSF_ALIAS || "", cbu: process.env.TRANSF_CBU || "", titular: process.env.TRANSF_TITULAR || "",
  };
  const hayDatos = T.alias || T.cbu;

  const pasos = transf
    ? (hayDatos
        ? "Para confirmarlo, transferí el total a estos datos y respondé este mail con el comprobante. Apenas lo veamos, preparamos tu envío."
        : "Te vamos a escribir con los datos para transferir. Apenas se acredite, preparamos tu envío.")
    : "Si ya pagaste con Mercado Pago, el comprobante te llega aparte. Te vamos a escribir para coordinar el envío.";

  const filas = lineas.map(([t, q, s]) =>
    `<tr><td style="padding:6px 0;color:#4F5F5F">${esc(t)} × ${q}</td><td style="padding:6px 0;text-align:right;color:#4F5F5F">${pesos(s)}</td></tr>`).join("");
  const bloqueTransf = transf && hayDatos
    ? `<div style="margin:22px 0;padding:16px 18px;border-radius:10px;background:#EEF2F2;font-family:'Courier New',monospace;font-size:14px;color:#3C4848;line-height:1.7">
        ${T.alias ? `Alias: <b>${esc(T.alias)}</b><br>` : ""}${T.cbu ? `CBU: <b>${esc(T.cbu)}</b><br>` : ""}${T.titular ? `Titular: ${esc(T.titular)}<br>` : ""}Total: <b>${pesos(total)}</b></div>`
    : "";

  const html = `<!doctype html><html><body style="margin:0;background:#EEF2F2;padding:28px 12px">
<div style="max-width:520px;margin:0 auto;background:#FFFFFF;border-radius:16px;padding:34px 30px;font-family:Georgia,'Times New Roman',serif">
  <p style="margin:0 0 26px;font-family:Arial,sans-serif;letter-spacing:5px;font-size:15px;color:#4F5F5F">nuestrario</p>
  <h1 style="margin:0 0 14px;font-weight:normal;font-size:28px;color:#3C4848">¡Gracias${nombre ? ", " + esc(nombre) : ""}!</h1>
  <p style="margin:0 0 22px;font-size:16px;line-height:1.6;color:#4F5F5F">Recibimos tu pedido${pedido ? " <b>" + esc(pedido) + "</b>" : ""}. ${esc(pasos)}</p>
  <table style="width:100%;border-collapse:collapse;font-size:15px;border-top:1px solid #DDE4E4;border-bottom:1px solid #DDE4E4">${filas}
    <tr><td style="padding:10px 0 6px;color:#3C4848"><b>Total</b></td><td style="padding:10px 0 6px;text-align:right;color:#3C4848"><b>${pesos(total)}</b></td></tr></table>
  ${bloqueTransf}
  <p style="margin:24px 0 0;font-size:14px;line-height:1.6;color:#7A8888">Cualquier duda, respondé este mail.<br><i>Pequeñas cosas de la vida.</i></p>
</div></body></html>`;

  const text = [
    `¡Gracias${nombre ? ", " + nombre : ""}!`, "",
    `Recibimos tu pedido${pedido ? " " + pedido : ""}. ${pasos}`, "",
    ...lineas.map(([t, q, s]) => `${t} × ${q}: ${pesos(s)}`), `Total: ${pesos(total)}`, "",
    ...(transf && hayDatos ? [T.alias && `Alias: ${T.alias}`, T.cbu && `CBU: ${T.cbu}`, T.titular && `Titular: ${T.titular}`, ""].filter((x) => x !== "") : []),
    "Cualquier duda, respondé este mail.", "Nuestrario · Pequeñas cosas de la vida",
  ].join("\n");

  const r = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: "Bearer " + key, "Content-Type": "application/json", "Idempotency-Key": "pedido-" + (pedido || crypto.randomUUID()) },
    body: JSON.stringify({
      from: process.env.MAIL_FROM,
      to: [email],
      ...(process.env.MAIL_REPLY_TO ? { reply_to: process.env.MAIL_REPLY_TO } : {}),
      subject: transf ? `Tu pedido ${pedido} · datos para transferir` : `Recibimos tu pedido ${pedido}`,
      html, text,
    }),
  });
  if (!r.ok) console.error("Resend", r.status, (await r.text()).slice(0, 300));
  return new Response(r.ok ? "enviado" : "error", { status: r.ok ? 200 : 502 });
};
