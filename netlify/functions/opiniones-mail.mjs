// Una vez por día: a quien compró hace OPINION_DIAS días (12 si no está la variable) le llega el mail para dejar su opinión.
// Solo pedidos confirmados desde que existe este sistema (DESDE), con mail válido, y una sola vez por pedido.
import { getStore } from "@netlify/blobs";
import { mailOpinion, emailOk } from "../lib/mail.mjs";
import { linkOpinion } from "../lib/opinion.mjs";

const DESDE = "2026-12-18";

export async function enviarPendientes(ahora = Date.now()) {
  const dias = Math.max(1, +process.env.OPINION_DIAS || 12);
  const s = getStore({ name: "panel", consistency: "strong" });
  const pedidos = (await s.get("pedidos", { type: "json" })) || {};
  let enviados = 0;
  for (const [id, p] of Object.entries(pedidos)) {
    if (enviados >= 40) break;
    if (p.estado !== "cargado" || p.opinion || p.opinionMail || !emailOk(String(p.email || ""))) continue;
    const base = p.despachado || p.confirmado || p.creado || (p.fecha ? p.fecha + "T12:00:00Z" : "");
    if (!base || base < DESDE || ahora - Date.parse(base) < dias * 864e5) continue;
    const ok = await mailOpinion({ nombre: p.nombre, email: p.email, pedido: id, link: await linkOpinion(id) });
    if (!ok) continue;
    const actual = (await s.get("pedidos", { type: "json" })) || {};
    if (actual[id]) { actual[id] = { ...actual[id], opinionMail: new Date(ahora).toISOString() }; await s.setJSON("pedidos", actual); }
    enviados++;
  }
  return enviados;
}

export default async () => {
  const n = await enviarPendientes();
  console.log("mails de opinión enviados:", n);
  return new Response("ok " + n);
};

export const config = { schedule: "17 15 * * *" }; // todos los días 12:17 de Argentina
