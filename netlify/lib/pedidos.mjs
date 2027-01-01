// Arma el pedido que se guarda en el panel (lo usan el formulario de Mercado Pago y la compra por transferencia).
import { PRODUCTOS, comboDe, descTransf } from "./mail.mjs";

export const limpiarId = (v) => String(v || "").replace(/[^A-Za-z0-9]/g, "").slice(0, 20);
const t = (v, n = 120) => String(v ?? "").replace(/[\u0000-\u001f]/g, " ").trim().slice(0, n);
const cant = (v) => Math.min(9, Math.max(0, parseInt(v, 10) || 0));

// entrega: "domicilio" (dirección completa) o "sucursal" (la sucursal de Andreani que eligió, más ciudad, provincia y CP)
import { limpiarOrigen } from "./origen.mjs";

export function armarPedido(d, extra = {}) {
  const precios = {};
  for (const [k, [, env]] of Object.entries(PRODUCTOS)) precios[k] = Number(process.env[env] || 0);
  const items = { kit: cant(d.kit), album: cant(d.album) };
  const ar = new Date(Date.now() - 3 * 3600e3).toISOString();
  const transf = d.metodo === "transf";
  const bruto = items.kit * precios.kit + items.album * precios.album - comboDe(items, precios).descuento;
  const descT = transf ? Math.round(bruto * descTransf()) : 0;
  const suc = d.entrega === "sucursal";
  const lugar = [t(d.ciudad, 60), t(d.provincia, 60), t(d.cp, 12)].filter(Boolean).join(", ");
  return {
    fecha: ar.slice(0, 10), hora: ar.slice(11, 16), creado: new Date().toISOString(), estado: "nuevo",
    nombre: t(d.nombre, 80), email: t(d.email, 254), telefono: t(d.telefono, 40),
    entrega: suc ? "sucursal" : "domicilio", sucursal: suc ? t(d.sucursal, 120) : "",
    direccion: suc ? [`Sucursal Andreani: ${t(d.sucursal, 120)}`, lugar].filter(Boolean).join(", ")
                   : [t(d.direccion), t(d.piso, 30), lugar].filter(Boolean).join(", "),
    ciudad: t(d.ciudad, 60), provincia: t(d.provincia, 60),
    notas: t(d.notas, 300), metodo: transf ? "transf" : "mp", items, precios,
    descuento: comboDe(items, precios).descuento, descTransf: descT,
    total: bruto - descT, origen: limpiarOrigen(d.origen), ...extra,
  };
}

// La página muestra el stock publicado: con cada venta cobrada baja solo (el panel lo puede corregir con "Actualizar página").
export async function bajarPublico(store, items = {}) {
  try {
    const p = await store.get("publico", { type: "json" });
    if (!p) return;
    let cambio = false;
    for (const k of ["kit", "album"]) {
      const q = Math.max(0, +items[k] || 0);
      if (q && p[k] !== null && p[k] !== undefined) { p[k] = Math.max(0, (+p[k] || 0) - q); cambio = true; }
    }
    if (cambio) await store.setJSON("publico", { ...p, fecha: new Date().toISOString() });
  } catch (e) { console.error("stock publicado", e); }
}
