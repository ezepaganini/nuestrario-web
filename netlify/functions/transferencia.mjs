// Compra por transferencia: el pedido entra al panel recién cuando trae el comprobante.
//   POST { pedido: {...datos del formulario, kit, album}, archivo: { tipo, data (base64) } }  → pedido nuevo para revisar
//   POST { resubir: "<pedido>", t: "<firma>", archivo }                                       → comprobante nuevo (link del mail "Pedir otro")
//   GET  ?p=<pedido>&t=<firma>                                                                → datos para la pantalla de "subir otro"
// El comprobante se guarda aparte (store "comprobantes") y solo se ve desde el panel.

import { getStore } from "@netlify/blobs";
import { mailPedido, emailOk, pesos } from "../lib/mail.mjs";
import { armarPedido, limpiarId } from "../lib/pedidos.mjs";
import { firmaComprobanteOk } from "../lib/opinion.mjs";
import { avisar } from "../lib/push.mjs";
import { marcarComprado } from "../lib/carritos.mjs";

const MAX = 4 * 1024 * 1024;   // 4 MB ya decodificado (la página achica las fotos antes de mandarlas)
const TIPOS = { "image/jpeg": [0xff, 0xd8], "image/png": [0x89, 0x50], "image/webp": [0x52, 0x49], "application/pdf": [0x25, 0x50] };
const err = (code, status = 400) => Response.json({ error: code }, { status });

function leerArchivo(a) {
  if (!a || typeof a.data !== "string" || !TIPOS[a.tipo]) return null;
  if (a.data.length > Math.ceil(MAX / 3) * 4 + 8) return null;
  const buf = Buffer.from(a.data, "base64");
  if (!buf.length || buf.length > MAX) return null;
  const [m0, m1] = TIPOS[a.tipo];
  if (buf[0] !== m0 || buf[1] !== m1) return null;   // que sea de verdad una imagen o un PDF
  return buf;
}

async function stockPublico(store) {
  try { return await store.get("publico", { type: "json" }); } catch { return null; }
}

export default async (req) => {
  const panel = getStore({ name: "panel", consistency: "strong" });
  const comps = getStore({ name: "comprobantes", consistency: "strong" });

  if (req.method === "GET") {
    const u = new URL(req.url), id = limpiarId(u.searchParams.get("p"));
    if (!(await firmaComprobanteOk(id, u.searchParams.get("t")))) return err("link", 403);
    const p = ((await panel.get("pedidos", { type: "json" })) || {})[id];
    if (!p) return err("pedido", 404);
    return Response.json({ id, nombre: String(p.nombre || "").split(/\s+/)[0], total: p.total, totalTxt: pesos(p.total), estado: p.estado });
  }
  if (req.method !== "POST") return err("metodo", 405);

  let b;
  try { b = await req.json(); } catch { return err("datos"); }
  const buf = leerArchivo(b.archivo);
  if (!buf) return err("archivo");

  // volver a subir (pedimos otro comprobante)
  if (b.resubir) {
    const id = limpiarId(b.resubir);
    if (!(await firmaComprobanteOk(id, b.t))) return err("link", 403);
    const m = (await panel.get("pedidos", { type: "json" })) || {};
    const p = m[id];
    if (!p) return err("pedido", 404);
    if (p.estado !== "otro" && p.estado !== "revisar") return err("estado", 409);
    await comps.set(id, buf, { metadata: { tipo: b.archivo.tipo } });
    m[id] = { ...p, estado: "revisar", comprobante: { tipo: b.archivo.tipo, subido: new Date().toISOString(), veces: (+p.comprobante?.veces || 1) + 1 }, creado: new Date().toISOString() };
    await panel.setJSON("pedidos", m);
    try { await avisar(panel, { tipo: "compra", titulo: "Comprobante nuevo para revisar", cuerpo: `${p.nombre || id} volvió a subir el comprobante · ${pesos(p.total)}`, url: "/panel/#ventas" }); } catch (e) { console.error(e); }
    return Response.json({ ok: true });
  }

  // pedido nuevo
  const d = b.pedido || {};
  if (d.bot) return Response.json({ ok: true });
  const id = limpiarId(d.pedido);
  if (!id) return err("pedido");
  if (!String(d.nombre || "").trim() || !emailOk(String(d.email || "").trim())) return err("datos");
  const ped = armarPedido({ ...d, metodo: "transf" }, { estado: "revisar", comprobante: { tipo: b.archivo.tipo, subido: new Date().toISOString(), veces: 1 } });
  if (!(ped.items.kit + ped.items.album) || !(ped.total > 0)) return err("productos");

  const pub = await stockPublico(panel);
  for (const k of ["kit", "album"]) if (pub && pub[k] !== null && pub[k] !== undefined && ped.items[k] > +pub[k]) return Response.json({ error: "sin-stock", producto: k }, { status: 409 });

  const m = (await panel.get("pedidos", { type: "json" })) || {};
  if (m[id]) return Response.json({ ok: true, repetido: true });   // doble toque: ya está
  await comps.set(id, buf, { metadata: { tipo: b.archivo.tipo } });
  m[id] = ped;
  await panel.setJSON("pedidos", m);
  await marcarComprado(panel, { cid: b.cid, pedido: id });   // sale de "carritos sin terminar"

  try { await mailPedido({ ...d, pedido: id, kit: ped.items.kit, album: ped.items.album, metodo: "transf" }, { estado: "revision" }); }
  catch (e) { console.error("mail revisión", e); }
  try { await avisar(panel, { tipo: "compra", titulo: "Comprobante para revisar", cuerpo: `${ped.nombre || id} · ${pesos(ped.total)} · ${[ped.items.kit && "Kit", ped.items.album && "Nuestrario"].filter(Boolean).join(" + ")}`, url: "/panel/#ventas" }); } catch (e) { console.error(e); }
  return Response.json({ ok: true, total: ped.total });
};

export const config = { path: "/api/transferencia" };
