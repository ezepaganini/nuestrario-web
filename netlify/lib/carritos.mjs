// Carritos sin terminar: alguien armó el carrito, dejó un mail o un WhatsApp y no pagó.
// Se guardan en el store "panel", clave "carritos" ({ cid: carrito }). No tocan el stock ni suman ventas.
// Sin mail ni WhatsApp no se guarda nada: no hay forma de volver a contactarlo.

import { SITIO } from "./opinion.mjs";
import { emailOk } from "./mail.mjs";

export const HORAS_MAIL = 2;          // el recordatorio sale 2 h después del último cambio
export const HORAS_MAIL_MAX = 48;     // pasado ese tiempo ya no se manda (llegaría tarde)
export const DIAS_ARCHIVO = 7;        // a los 7 días deja de verse en el panel
export const DIAS_BORRAR = 30;        // a los 30 días se borra

const enc = new TextEncoder();
export const limpiarCid = (v) => { const s = String(v || "").replace(/[^A-Za-z0-9]/g, "").slice(0, 24); return /^C[A-Za-z0-9]{8,}$/.test(s) ? s : ""; };
export const telOk = (t) => String(t || "").replace(/\D/g, "").length >= 8;
export const contactable = (d = {}) => emailOk(String(d.email || "")) || telOk(d.telefono);

async function firma(prefijo, cid) {
  const key = await crypto.subtle.importKey("raw", enc.encode(prefijo + ":" + (process.env.PANEL_CLAVE || "")), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return Buffer.from(await crypto.subtle.sign("HMAC", key, enc.encode(cid))).toString("base64url").slice(0, 24);
}
async function ok(prefijo, cid, t) {
  if (!process.env.PANEL_CLAVE || !cid || !t) return false;
  const a = await firma(prefijo, cid), b = String(t);
  let d = a.length ^ b.length;
  for (let i = 0; i < Math.max(a.length, b.length); i++) d |= (a.charCodeAt(i) || 0) ^ (b.charCodeAt(i) || 0);
  return d === 0;
}
export const firmaCarritoOk = (cid, t) => ok("nuestrario-carrito", cid, t);
export const firmaBajaOk = (cid, t) => ok("nuestrario-carrito-baja", cid, t);
export const linkCarrito = async (cid) => `${SITIO()}/?carrito=${cid}&t=${await firma("nuestrario-carrito", cid)}`;
export const linkBaja = async (cid) => `${SITIO()}/api/carrito?baja=${cid}&t=${await firma("nuestrario-carrito-baja", cid)}`;

export const leerCarritos = async (store) => { try { return (await store.get("carritos", { type: "json" })) || {}; } catch { return {}; } };

// Ya compró: el carrito sale de "sin terminar". Se busca por id de carrito o por el pedido de Mercado Pago que generó.
export async function marcarComprado(store, { cid, pedido }) {
  try {
    const m = await leerCarritos(store);
    const id = limpiarCid(cid) || Object.keys(m).find((k) => pedido && m[k].pedido === pedido);
    if (!id || !m[id] || m[id].compro) return;
    m[id] = { ...m[id], compro: { pedido: pedido || "", t: new Date().toISOString() } };
    await store.setJSON("carritos", m);
  } catch (e) { console.error("carrito comprado", e); }
}

// ¿Este carrito terminó en una compra que entró por otro lado (otro dispositivo, otra pestaña)? Misma persona, pedido posterior.
export function comproPorOtroLado(c, pedidos = []) {
  const mail = String(c.datos?.email || "").toLowerCase(), tel = String(c.datos?.telefono || "").replace(/\D/g, "").slice(-8);
  return pedidos.some((p) => p.estado && p.estado !== "nuevo" && p.estado !== "descartado" && (p.creado || "") >= (c.creado || "")
    && ((mail && String(p.email || "").toLowerCase() === mail) || (tel.length === 8 && String(p.telefono || "").replace(/\D/g, "").slice(-8) === tel)));
}

// Sigue sin terminar (lo que el panel muestra)
export const activo = (c, P = {}) => !c.compro && !c.descartado && !c.archivado
  && !(c.pedido && P[c.pedido] && P[c.pedido].estado !== "nuevo") && !comproPorOtroLado(c, Object.values(P));
// Para avisar por WhatsApp: tiene número, nadie le escribió todavía y ya pasó 1 hora sin que vuelva (antes puede seguir comprando)
export const HORAS_AVISO = 1;
export const paraAvisar = (c, P = {}, ahora = Date.now()) => activo(c, P) && telOk(c.telefono) && !c.avisado
  && ahora - new Date(c.actualizado || c.creado).getTime() >= HORAS_AVISO * 3600e3;
