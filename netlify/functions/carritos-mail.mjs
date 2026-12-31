// Cada 15 minutos: a los carritos sin terminar que dejaron mail, 2 horas después de irse, un recordatorio (uno solo).
// También los da por comprados si la misma persona compró por otro lado, y archiva los de más de 7 días.

import { getStore } from "@netlify/blobs";
import { mailCarrito } from "../lib/mail.mjs";
import { leerCarritos, linkCarrito, linkBaja, comproPorOtroLado, paraAvisar, HORAS_MAIL, HORAS_MAIL_MAX, DIAS_ARCHIVO } from "../lib/carritos.mjs";
import { avisar } from "../lib/push.mjs";

export async function revisarCarritos(store, ahora = Date.now()) {
  const m = await leerCarritos(store);
  const P = (await store.get("pedidos", { type: "json" })) || {}, pedidos = Object.values(P);
  let cambio = false, mandados = 0;
  for (const [cid, c] of Object.entries(m)) {
    if (c.compro || c.descartado) continue;
    // fue a Mercado Pago y el pago entró (por si el aviso no llegó a marcarlo)
    const ped = c.pedido && P[c.pedido];
    if ((ped && ped.estado && ped.estado !== "nuevo" && ped.estado !== "descartado") || comproPorOtroLado(c, pedidos)) {
      m[cid] = { ...c, compro: { pedido: c.pedido || "", t: new Date(ahora).toISOString() } }; cambio = true; continue;
    }
    const edad = ahora - new Date(c.actualizado || c.creado).getTime();
    if (!c.archivado && edad > DIAS_ARCHIVO * 864e5) { m[cid] = { ...c, archivado: new Date(ahora).toISOString() }; cambio = true; continue; }
    // aviso al celu: pasó 1 hora, dejó WhatsApp y nadie le escribió todavía (uno solo por carrito)
    if (!c.pushAvisado && paraAvisar(c, P, ahora)){
      const prods = [c.items?.kit > 0 && "Kit", c.items?.album > 0 && "Nuestrario"].filter(Boolean).join(" + ");
      try { await avisar(store, { tipo: "carrito", titulo: "Carrito sin terminar", cuerpo: `${c.nombre || c.telefono} · $${Math.round(c.total || 0).toLocaleString("es-AR")} · ${prods} · dejó su WhatsApp`, url: "/panel/#ventas" }); } catch (e) { console.error(e); }
      m[cid] = { ...m[cid], pushAvisado: new Date(ahora).toISOString() }; cambio = true;
    }
    if (c.email && !c.mail && !c.noMail && (c.mailIntentos || 0) < 3 && edad >= HORAS_MAIL * 3600e3 && edad < HORAS_MAIL_MAX * 3600e3) {
      const r = await mailCarrito({ nombre: c.nombre, email: c.email, cid, items: c.items, link: await linkCarrito(cid), baja: await linkBaja(cid) });
      // si no salió, se reintenta en la próxima vuelta (hasta 3 veces); "mail apagado" o un mail inválido no se reintentan
      m[cid] = r.ok ? { ...m[cid], mail: new Date(ahora).toISOString() }
        : { ...m[cid], mailError: r.motivo || "no salió", mailIntentos: r.motivo ? 3 : (c.mailIntentos || 0) + 1 };
      if (r.ok) mandados++;
      cambio = true;
    }
  }
  if (cambio) await store.setJSON("carritos", m);
  return { mandados };
}

export default async () => {
  const r = await revisarCarritos(getStore({ name: "panel", consistency: "strong" }));
  console.log("carritos", r);
};

export const config = { schedule: "*/15 * * * *" };
