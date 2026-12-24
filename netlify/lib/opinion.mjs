// Opiniones: solo opina quien compró. Cada pedido confirmado recibe un link firmado (no se puede adivinar ni reusar en otro pedido).
// La firma usa PANEL_CLAVE: si algún día cambia la contraseña del panel, los links viejos dejan de servir (los nuevos sí).

const enc = new TextEncoder();
export const SITIO = () => (process.env.SITIO || "https://nuestrario.com.ar").replace(/\/$/, "");
export const idPedido = (v) => String(v || "").replace(/[^A-Za-z0-9]/g, "").slice(0, 20);

export async function firmaOpinion(pedido) {
  const key = await crypto.subtle.importKey("raw", enc.encode("nuestrario-opinion:" + (process.env.PANEL_CLAVE || "")), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return Buffer.from(await crypto.subtle.sign("HMAC", key, enc.encode(idPedido(pedido)))).toString("base64url").slice(0, 24);
}
export async function firmaOk(pedido, t) {
  if (!process.env.PANEL_CLAVE || !pedido || !t) return false;
  const a = await firmaOpinion(pedido), b = String(t);
  let d = a.length ^ b.length;
  for (let i = 0; i < Math.max(a.length, b.length); i++) d |= (a.charCodeAt(i) || 0) ^ (b.charCodeAt(i) || 0);
  return d === 0;
}
export const linkOpinion = async (pedido) => `${SITIO()}/opinar/?p=${idPedido(pedido)}&t=${await firmaOpinion(pedido)}`;

// qué compró, en palabras (para mostrar "Compró: Kit + Nuestrario")
export const productosDe = (items = {}) => [items.kit > 0 && "Kit de scrapbooking", items.album > 0 && "Nuestrario"].filter(Boolean);

// Link firmado para volver a subir el comprobante de una transferencia (lo manda el panel con "Pedir otro comprobante")
async function firmaCon(prefijo, pedido) {
  const key = await crypto.subtle.importKey("raw", enc.encode(prefijo + ":" + (process.env.PANEL_CLAVE || "")), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return Buffer.from(await crypto.subtle.sign("HMAC", key, enc.encode(idPedido(pedido)))).toString("base64url").slice(0, 24);
}
export const firmaComprobante = (pedido) => firmaCon("nuestrario-comprobante", pedido);
export async function firmaComprobanteOk(pedido, t) {
  if (!process.env.PANEL_CLAVE || !pedido || !t) return false;
  const a = await firmaComprobante(pedido), b = String(t);
  let d = a.length ^ b.length;
  for (let i = 0; i < Math.max(a.length, b.length); i++) d |= (a.charCodeAt(i) || 0) ^ (b.charCodeAt(i) || 0);
  return d === 0;
}
export const linkComprobante = async (pedido) => `${SITIO()}/?comprobante=${idPedido(pedido)}&t=${await firmaComprobante(pedido)}`;
