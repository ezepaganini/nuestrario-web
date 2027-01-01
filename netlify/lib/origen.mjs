// De dónde vino cada visita, carrito y venta.
// La tienda guarda el rótulo del link (utm_*), si vino de un anuncio (fbclid) y desde qué página llegó (referrer).
// Acá se limpia y se traduce a un canal simple para el panel.

const t = (v, n = 80) => String(v ?? "").replace(/[\u0000-\u001f<>]/g, " ").trim().slice(0, n);
// "Sabores Verano" → "sabores-verano": así el nombre de la campaña en Meta y en el panel coinciden aunque cambien mayúsculas o tildes
export const slug = (s) => String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 60);

// canal: meta (anuncio pago) · instagram · facebook (orgánicos) · whatsapp · tiktok · google · mail · otro · directo
export function canalDe(o = {}) {
  const src = (o.fuente || "").toLowerCase(), med = (o.medio || "").toLowerCase(), ref = (o.ref || "").toLowerCase();
  const pago = /paid|cpc|cpm|ppc|ads?$|anuncio/.test(med);
  // anuncio pago: solo si el link trae el rótulo de la campaña (los parámetros que se cargan en Meta)
  if (src === "meta" || (/^(facebook|fb|instagram|ig)$/.test(src) && pago)) return "meta";
  // fbclid sin rótulo: Meta lo agrega a cualquier link tocado en Instagram o Facebook, también a los orgánicos
  if (o.fbclid && !src) return /instagram/.test(ref) ? "instagram" : "facebook";
  if (/^(instagram|ig)$/.test(src) || (!src && /instagram/.test(ref))) return "instagram";
  if (/^(facebook|fb)$/.test(src) || (!src && /facebook|fb\.com/.test(ref))) return "facebook";
  if (/whatsapp|^wa$/.test(src) || (!src && /whatsapp|wa\.me/.test(ref))) return "whatsapp";
  if (/tiktok/.test(src) || (!src && /tiktok/.test(ref))) return "tiktok";
  if (/google/.test(src) || o.gclid || (!src && /google\./.test(ref))) return "google";
  if (/mail|newsletter/.test(src + " " + med)) return "mail";
  if (src || (ref && !/nuestrario\.com\.ar/.test(ref))) return "otro";
  return "directo";
}

export function limpiarOrigen(v) {
  let o = v;
  if (typeof o === "string") { try { o = JSON.parse(o); } catch { o = null; } }
  if (!o || typeof o !== "object") return { canal: "directo" };
  const r = {
    fuente: t(o.fuente, 40), medio: t(o.medio, 40), campana: t(o.campana, 80), anuncio: t(o.anuncio, 80),
    ref: t(o.ref, 120), entrada: t(o.entrada, 120), disp: o.disp === "celu" || o.disp === "compu" ? o.disp : "",
    fbclid: o.fbclid ? 1 : 0, gclid: o.gclid ? 1 : 0, t: t(o.t, 30),
  };
  r.canal = canalDe({ ...r, fbclid: r.fbclid, gclid: r.gclid });
  r.campanaId = slug(r.campana);
  for (const k of Object.keys(r)) if (r[k] === "" || r[k] === 0) delete r[k];
  return r;
}
