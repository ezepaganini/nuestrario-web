import crypto from "node:crypto";
// Panel privado de Nuestrario: números, costos fijos y stock.
// Los datos se guardan en Netlify Blobs (store "panel"), dentro del mismo sitio.
// Variable de entorno necesaria en Netlify (secreta):
//   PANEL_CLAVE → la contraseña para entrar al panel (larga, que no uses en otro lado)
// La tienda solo ve lo que se publica con "Actualizar página" (clave "publico").

import { getStore } from "@netlify/blobs";
import { linkOpinion, idPedido, linkComprobante } from "../lib/opinion.mjs";
import { mailDespacho, mailPedido, mailOtroComprobante, mailRespuesta } from "../lib/mail.mjs";
import { bajarPublico } from "../lib/pedidos.mjs";
import { linkCarrito } from "../lib/carritos.mjs";
import { avisar, claves, pendientes } from "../lib/push.mjs";

const COLS = ["ventas", "gastos", "fijos", "movs", "pedidos", "opiniones", "consultas", "caja", "cuentas", "lotes", "carritos", "campanas", "visitas"];
// Cuentas: la contraseña de cada sitio llega ya cifrada desde el navegador (caja fuerte); acá nunca se ve en claro.
const INTENTOS_MAX = 8, INTENTOS_MIN = 15; // después de 8 claves mal en 15 minutos, se bloquea la entrada 15 minutos
const DIAS_SESION = 30;

const SEED = {
  cfg: {
    precios: { Kit: 34800, "Álbum": 13500, Combo: 45000 },
    comisiones: [
      { medio: "Mercado Pago", pct: 0.043 }, { medio: "MP 3 cuotas sin interés", pct: 0.1699 },
      { medio: "Transferencia", pct: 0 }, { medio: "Efectivo", pct: 0 },
    ],
    socios: [{ nombre: "Ezequiel", pct: 0.5 }, { nombre: "Mateo", pct: 0.5 }],
    tipos: [
      ["Producción", "Variable"], ["Packaging", "Variable"], ["Envíos", "Variable"], ["Publicidad", "Variable"], ["Otros", "Variable"],
      ["Monotributo", "Fijo"], ["Netlify", "Fijo"], ["Dominio", "Fijo"], ["Herramientas", "Fijo"],
    ].map(([nombre, clase]) => ({ nombre, clase })),
    umbral: 10,
    meta: 40,
  },
  ventas: {},
  movs: {},
  gastos: {
    "netlify-2026-12": { fecha: "2026-12-14", concepto: "Plan Personal de Netlify", tipo: "Netlify", clase: "Fijo", monto: 16163.09,
      notas: "Se cobra todos los meses (US$9 más impuestos)", creado: "2026-12-14T12:58:00.000Z" },
  },
  fijos: {
    netlify: { concepto: "Netlify", para: "Página web (plan Personal)", frecuencia: "Mensual", monto: 16163.09, proximo: "2027-01-14", estado: "Activo", tipo: "Netlify" },
    dominio: { concepto: "Dominio nuestrario.com.ar", para: "Dirección de la página (DonWeb)", frecuencia: "Anual", monto: 0, proximo: "2027-12-14", estado: "Activo", tipo: "Dominio" },
    claude: { concepto: "Claude", para: "Asistente", frecuencia: "Mensual", monto: 0, proximo: "", estado: "Activo", tipo: "Herramientas" },
    monotributo: { concepto: "Monotributo", para: "Categoría A, solo impuesto integrado", frecuencia: "Mensual", monto: 5585.77, proximo: "", estado: "Pendiente", tipo: "Monotributo" },
    resend: { concepto: "Resend", para: "Mails automáticos a quienes compran", frecuencia: "Mensual", monto: 0, proximo: "", estado: "Pendiente", tipo: "Herramientas" },
  },
};

const json = (d, status = 200) => Response.json(d, { status, headers: { "Cache-Control": "no-store" } });
const enc = new TextEncoder();
const b64 = (buf) => Buffer.from(buf).toString("base64url");

async function firma(texto) {
  const key = await crypto.subtle.importKey("raw", enc.encode("nuestrario-panel:" + process.env.PANEL_CLAVE), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return b64(await crypto.subtle.sign("HMAC", key, enc.encode(texto)));
}
function igual(a, b) {
  const x = enc.encode(String(a)), y = enc.encode(String(b));
  let d = x.length ^ y.length;
  for (let i = 0; i < Math.max(x.length, y.length); i++) d |= (x[i] || 0) ^ (y[i] || 0);
  return d === 0;
}
// La sesión viaja en el encabezado (lo que guarda el panel) o en una cookie segura de respaldo:
// en el iPhone, la app instalada a veces pierde lo guardado por la página pero conserva las cookies.
const COOKIE = "np_sesion";
const deCookie = (req) => (String(req.headers.get("cookie") || "").match(new RegExp("(?:^|;\\s*)" + COOKIE + "=([^;]+)")) || [])[1] || "";
async function tokenValido(t) {
  const [vence, f] = String(t || "").split(".");
  if (!vence || !f || !(+vence > Date.now())) return false;
  return igual(f, await firma(vence));
}
async function sesionDe(req) {
  const h = (req.headers.get("authorization") || "").replace(/^Bearer /, "");
  if (await tokenValido(h)) return h;
  const c = decodeURIComponent(deCookie(req));
  return (await tokenValido(c)) ? c : "";
}
const sesionValida = async (req) => !!(await sesionDe(req));
async function tokenNuevo() { const vence = String(Date.now() + DIAS_SESION * 864e5); return vence + "." + (await firma(vence)); }
const cookieDe = (t, dias = DIAS_SESION) => `${COOKIE}=${encodeURIComponent(t)}; Max-Age=${dias * 86400}; Path=/api/panel; Secure; HttpOnly; SameSite=Strict`;
// si la sesión ya tiene más de 2 días, se renueva sola (mientras se use, no vence nunca)
async function conSesion(req, res) {
  const t = await sesionDe(req), vence = +String(t).split(".")[0];
  const porCookie = t && t !== (req.headers.get("authorization") || "").replace(/^Bearer /, "");
  if (!t || vence - Date.now() > (DIAS_SESION - 2) * 864e5) {
    if (t && !deCookie(req)) res.headers.append("Set-Cookie", cookieDe(t));
    if (porCookie) res.headers.set("X-Sesion", t);   // el panel había perdido la sesión: se la devolvemos
    return res;
  }
  const n = await tokenNuevo();
  res.headers.append("Set-Cookie", cookieDe(n)); res.headers.set("X-Sesion", n);
  return res;
}

const store = () => getStore({ name: "panel", consistency: "strong" });
const leer = async (s, k) => (await s.get(k, { type: "json" })) ?? null;

async function estado(s) {
  let cfg = await leer(s, "cfg");
  if (!cfg) { // primera vez: se cargan los datos que ya tenían en la app
    for (const k of Object.keys(SEED)) await s.setJSON(k, SEED[k]);
    cfg = SEED.cfg;
  }
  // Corrección: las 3 cuotas sin interés cuestan comisión (3,55%) + financiación (10,49%), más IVA
  const c3 = (cfg.comisiones || []).find((x) => x.medio === "MP 3 cuotas sin interés" && x.pct === 0.083);
  if (c3) { c3.pct = 0.1699; await s.setJSON("cfg", cfg); }
  const out = { cfg, publico: await leer(s, "publico") };
  for (const c of COLS) {
    const m = (await leer(s, c)) || {};
    out[c] = Object.entries(m).map(([id, d]) => ({ id, ...d }));
  }
  // carritos sin terminar: el link firmado para retomar la compra (va en el mensaje de WhatsApp)
  for (const c of out.carritos) if (!c.compro && !c.descartado && !c.archivado) c.link = await linkCarrito(c.id);
  return out;
}

const limpio = (d, max = 4000) => {
  if (!d || typeof d !== "object" || Array.isArray(d)) return null;
  const txt = JSON.stringify(d);
  return txt.length > max ? null : JSON.parse(txt);
};
const idNuevo = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const cant = (v) => (v === null || v === "" || v === undefined ? null : Math.max(0, Math.min(99999, Math.round(+v) || 0)));

export default async (req) => {
  if (!process.env.PANEL_CLAVE) return json({ error: "sin-clave" }, 503);
  const s = store();

  if (req.method === "POST") {
    let b;
    try { b = await req.json(); } catch { return json({ error: "datos" }, 400); }

    if (b.op === "entrar") {
      const ahora = Date.now(), vent = INTENTOS_MIN * 6e4;
      let it = (await leer(s, "intentos")) || { n: 0, desde: 0 };
      if (ahora - it.desde > vent) it = { n: 0, desde: ahora };
      if (it.n >= INTENTOS_MAX) return json({ error: "bloqueado" }, 429);
      if (!igual(String(b.clave || ""), process.env.PANEL_CLAVE)) {
        await s.setJSON("intentos", { n: it.n + 1, desde: it.desde || ahora });
        await new Promise((r) => setTimeout(r, 900));
        return json({ error: "clave" }, 401);
      }
      if (it.n) await s.setJSON("intentos", { n: 0, desde: 0 });
      const tk = await tokenNuevo(), r = json({ token: tk });
      r.headers.append("Set-Cookie", cookieDe(tk));
      return r;
    }
    if (b.op === "salir") { const r = json({ ok: true }); r.headers.append("Set-Cookie", cookieDe("", 0)); return r; }

    if (!(await sesionValida(req))) return json({ error: "sesion" }, 401);

    if (b.op === "guardar" || b.op === "borrar") {
      if (!COLS.includes(b.col)) return json({ error: "datos" }, 400);
      const m = (await leer(s, b.col)) || {};
      const id = String(b.id || idNuevo()).replace(/[^A-Za-z0-9_-]/g, "").slice(0, 40);
      if (b.op === "borrar") delete m[id];
      else {
        const d = limpio(b.data);
        if (!d) return json({ error: "datos" }, 400);
        m[id] = b.merge && m[id] ? { ...m[id], ...d } : d;
      }
      await s.setJSON(b.col, m);
    } else if (b.op === "ajustes") {
      const d = limpio(b.data, 16000);
      if (!d) return json({ error: "datos" }, 400);
      const prev = (await leer(s, "cfg")) || SEED.cfg;
      await s.setJSON("cfg", { ...prev, ...d });
    } else if (b.op === "publicar") {
      const w = b.web || {};
      const umbral = Math.max(0, Math.min(999, Math.round(+b.umbral) || 0));
      await s.setJSON("publico", { kit: cant(w.kit), album: cant(w.album), umbral, fecha: new Date().toISOString() });
      const prev = (await leer(s, "cfg")) || SEED.cfg;
      await s.setJSON("cfg", { ...prev, umbral });
    } else if (b.op === "despachar") {
      // marca el pedido como despachado, con su número de seguimiento, y (si se pide) le avisa por mail
      const id = idPedido(b.id), m = (await leer(s, "pedidos")) || {}, p = m[id];
      if (!p || p.estado !== "cargado") return json({ error: "datos" }, 400);
      const seg = String(b.seguimiento || "").replace(/[^A-Za-z0-9-]/g, "").slice(0, 40);
      const ar = new Date(Date.now() - 3 * 3600e3).toISOString().slice(0, 10);
      m[id] = { ...p, despachado: ar, seguimiento: seg };
      await s.setJSON("pedidos", m);
      let mail = false;
      if (b.avisar && p.email) { try { mail = await mailDespacho({ nombre: p.nombre, email: p.email, pedido: id, seguimiento: seg }); } catch (e) { console.error("mail despacho", e); } }
      return json({ ok: true, mail });
    } else if (b.op === "comprobante") {
      // el comprobante de una transferencia, para verlo antes de aprobar
      const id = idPedido(b.id);
      const r = await getStore({ name: "comprobantes", consistency: "strong" }).getWithMetadata(id, { type: "arrayBuffer" });
      if (!r || !r.data) return json({ error: "no-hay" }, 404);
      return json({ tipo: r.metadata?.tipo || "image/jpeg", data: Buffer.from(r.data).toString("base64") });
    } else if (b.op === "aprobado") {
      // la venta ya quedó cargada desde el panel: baja el stock de la página y le avisa al cliente
      const id = idPedido(b.id), m = (await leer(s, "pedidos")) || {}, p = m[id];
      if (!p || p.estado !== "cargado") return json({ error: "datos" }, 400);
      if (!p.avisadoAprobado) {
        await bajarPublico(s, p.items);
        let mail = false;
        if (p.metodo === "transf" && p.email) {
          try { mail = (await mailPedido({ nombre: p.nombre, email: p.email, pedido: id, kit: p.items?.kit, album: p.items?.album, metodo: "transf", entrega: p.entrega, sucursal: p.sucursal }, { estado: "aprobado" })).ok; }
          catch (e) { console.error("mail aprobado", e); }
        }
        m[id] = { ...p, avisadoAprobado: new Date().toISOString(), mailAprobado: mail };
        await s.setJSON("pedidos", m);
        return json({ ok: true, mail });
      }
      return json({ ok: true, mail: !!p.mailAprobado });
    } else if (b.op === "pedirOtro") {
      // el comprobante no sirve: el pedido espera uno nuevo y al cliente le llega un link para subirlo
      const id = idPedido(b.id), m = (await leer(s, "pedidos")) || {}, p = m[id];
      if (!p || p.estado !== "revisar") return json({ error: "datos" }, 400);
      m[id] = { ...p, estado: "otro", pedidoOtro: new Date().toISOString() };
      await s.setJSON("pedidos", m);
      let mail = false;
      if (p.email) { try { mail = (await mailOtroComprobante({ nombre: p.nombre, email: p.email, pedido: id, link: await linkComprobante(id), motivo: b.motivo })).ok; } catch (e) { console.error("mail otro", e); } }
      return json({ ok: true, mail });
    } else if (b.op === "responder") {
      // respuesta a una consulta escrita en el panel: sale por mail y queda guardada en la consulta
      const id = String(b.id || "").replace(/[^A-Za-z0-9]/g, "").slice(0, 30), m = (await leer(s, "consultas")) || {}, c = m[id];
      const texto = String(b.texto || "").trim().slice(0, 4000);
      if (!c || !c.email || !texto) return json({ error: "datos" }, 400);
      let r = { ok: false };
      try { r = await mailRespuesta({ nombre: c.nombre, email: c.email, texto, original: c.texto, arrepentimiento: c.tipo === "arrepentimiento" }); } catch (e) { console.error("respuesta", e); }
      if (!r.ok) return json({ error: "mail", motivo: r.motivo || "" }, 502);
      m[id] = { ...c, respuestas: [...(c.respuestas || []), { texto, fecha: new Date().toISOString() }].slice(-20) };
      await s.setJSON("consultas", m);
      return json({ ok: true });
    } else if (b.op === "push") {
      // notificaciones del celu: clave pública, alta, baja, qué avisos quiere y prueba
      const subs = (await leer(s, "push")) || {};
      const idDe = (ep) => crypto.createHash("sha256").update(String(ep || "")).digest("base64url").slice(0, 16);
      const lista = () => Object.entries(subs).map(([id, x]) => ({ id, nombre: x.nombre, tipos: { compra: true, consulta: true, opinion: true, carrito: true, ...(x.tipos || {}) }, alta: x.alta, visto: x.visto, ultimo: x.ultimo || null, ultimoOk: x.ultimoOk || null }));
      if (b.accion === "clave") return json({ clave: (await claves(s)).pub, listo: true, lista: lista(), pendientes: await pendientes(s) });
      if (b.accion === "alta") {
        const sub = b.sub || {}, ep = String(sub.endpoint || "");
        if (!/^https:\/\//.test(ep) || ep.length > 800 || !sub.keys?.p256dh || !sub.keys?.auth) return json({ error: "datos" }, 400);
        const id = idDe(ep);
        subs[id] = { sub: { endpoint: ep, keys: { p256dh: String(sub.keys.p256dh).slice(0, 200), auth: String(sub.keys.auth).slice(0, 60) } },
          nombre: String(b.nombre || subs[id]?.nombre || "Celu").slice(0, 40), tipos: { compra: true, consulta: true, opinion: true, carrito: true, ...(subs[id]?.tipos || {}) },
          alta: subs[id]?.alta || new Date().toISOString(), visto: new Date().toISOString(), ultimo: subs[id]?.ultimo, ultimoOk: subs[id]?.ultimoOk };   // "visto": la app la renovó al abrirse
        await s.setJSON("push", subs);
        return json({ ok: true, id, lista: lista() });
      }
      if (b.accion === "baja") { delete subs[String(b.id || "")]; if (b.endpoint) delete subs[idDe(b.endpoint)]; await s.setJSON("push", subs); return json({ ok: true, lista: lista() }); }
      if (b.accion === "tipos") { const x = subs[String(b.id || "")]; if (!x) return json({ error: "datos" }, 400); for (const k of ["compra", "consulta", "opinion", "carrito"]) if (typeof b.tipos?.[k] === "boolean") x.tipos[k] = b.tipos[k]; await s.setJSON("push", subs); return json({ ok: true, lista: lista() }); }
      if (b.accion === "prueba") {
        const EJ = {
          compra: { titulo: "Comprobante para revisar", cuerpo: "Lucía Gómez · $ 54.810 · Kit + Nuestrario (prueba)", url: "/panel/#ventas" },
          mp: { titulo: "Compra con Mercado Pago", cuerpo: "Carla Méndez · $ 60.900 · Kit + Nuestrario · para despachar (prueba)", url: "/panel/#ventas" },
          consulta: { titulo: "Consulta de Mateo", cuerpo: "¿Hacen envíos a Tierra del Fuego? (prueba)", url: "/panel/#consultas" },
          opinion: { titulo: "Opinión ★★★★★ de Ana", cuerpo: "Me encantó armarlo con mi hija. (prueba)", url: "/panel/#opiniones" },
          carrito: { titulo: "Carrito sin terminar", cuerpo: "Bruno Díaz · $ 43.400 · Kit · dejó su WhatsApp hace 1 h (prueba)", url: "/panel/#ventas" },
        }[b.tipo] || { titulo: "Avisos activos", cuerpo: "Así te van a llegar los avisos de Nuestrario.", url: "/panel/#hoy" };
        const det = await avisar(s, { tipo: "", ...EJ }, { detalle: true });
        const s2 = (await leer(s, "push")) || {}; Object.keys(subs).forEach(k => delete subs[k]); Object.assign(subs, s2);
        return json({ enviados: det.filter(x => x.ok).length, detalle: det, lista: lista() });
      }
      return json({ error: "datos" }, 400);
    } else if (b.op === "linkOpinion") {
      const id = idPedido(b.pedido), p = ((await leer(s, "pedidos")) || {})[id];
      if (!p || p.estado !== "cargado") return json({ error: "datos" }, 400);
      return json({ link: await linkOpinion(id) });
    } else if (b.op === "dolar") {
      // Cotización del día para la calculadora de precios (USDT/dólar cripto; si no, MEP)
      for (const [url, nombre] of [["https://dolarapi.com/v1/dolares/cripto", "cripto"], ["https://dolarapi.com/v1/dolares/bolsa", "MEP"]]) {
        try {
          const r = await fetch(url, { signal: AbortSignal.timeout(6000) });
          if (!r.ok) continue;
          const d = await r.json(), v = +d.venta;
          if (v > 0) return json({ dolar: { valor: v, tipo: nombre, fecha: d.fechaActualizacion || new Date().toISOString() } });
        } catch (e) {}
      }
      return json({ error: "dolar" }, 502);
    } else if (b.op !== "leer") {
      return json({ error: "datos" }, 400);
    }
    return json(await estado(s));
  }

  if (req.method === "GET") {
    if (!(await sesionValida(req))) return json({ error: "sesion" }, 401);
    return conSesion(req, json(await estado(s)));
  }
  return json({ error: "metodo" }, 405);
};

export const config = { path: "/api/panel" };
