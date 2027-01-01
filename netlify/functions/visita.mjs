// Cuenta visitas por día, canal y campaña (una por sesión), para ver el recorrido: entraron → carrito → compra.
// Se guardan solo números, sin datos de la persona.
import { getStore } from "@netlify/blobs";
import { limpiarOrigen } from "../lib/origen.mjs";

export default async (req) => {
  if (req.method !== "POST") return new Response(null, { status: 405 });
  let b = {}; try { b = await req.json(); } catch {}
  const o = limpiarOrigen(b.origen);
  const store = getStore({ name: "panel", consistency: "strong" });
  const dia = new Date(Date.now() - 3 * 3600e3).toISOString().slice(0, 10);
  let m = {}; try { m = (await store.get("visitas", { type: "json" })) || {}; } catch {}
  const d = m[dia] || (m[dia] = { total: 0, canal: {}, campana: {}, disp: {} });
  d.total++; d.canal[o.canal] = (d.canal[o.canal] || 0) + 1;
  if (o.campanaId) d.campana[o.campanaId] = (d.campana[o.campanaId] || 0) + 1;
  if (o.disp) d.disp[o.disp] = (d.disp[o.disp] || 0) + 1;
  const corte = new Date(Date.now() - 400 * 864e5).toISOString().slice(0, 10);
  for (const k of Object.keys(m)) if (k < corte) delete m[k];
  await store.setJSON("visitas", m);
  return new Response(null, { status: 204 });
};

export const config = { path: "/api/visita" };
