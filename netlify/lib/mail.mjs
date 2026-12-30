// Mail de confirmación del pedido (lo usan el formulario de pedidos y el aviso de pago de Mercado Pago)
export const PRODUCTOS = { kit: ["Kit de scrapbooking", "PRECIO_KIT"], album: ["Nuestrario Personal Vol. 1", "PRECIO_ALBUM"] };
export const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
export const pesos = (n) => "$" + Math.round(n).toLocaleString("es-AR");
// Combo kit + álbum: cada par sale al precio del combo
export function comboDe(items, precios){
  const c = Number(process.env.PRECIO_COMBO || 0);
  if (!(c > 0 && precios.kit > 0 && precios.album > 0 && c < precios.kit + precios.album)) return { pares: 0, descuento: 0, precio: 0 };
  const pares = Math.min(items.kit || 0, items.album || 0);
  return { pares, descuento: pares * (precios.kit + precios.album - c), precio: c };
}
// Descuento por pagar con transferencia (DESCUENTO_TRANSFERENCIA en Netlify, en %; si no está, 10)
export const descTransf = () => { const v = Number(process.env.DESCUENTO_TRANSFERENCIA ?? 10); return v > 0 && v <= 30 ? v / 100 : 0; };
export const emailOk = (e) => /^[^@\s]{1,64}@[^@\s]{1,190}\.[a-z]{2,24}$/i.test(e);


// d: { nombre, email, pedido, kit, album, metodo, entrega, sucursal }
// pagado: Mercado Pago ya confirmó el cobro · estado: "revision" (transferencia con comprobante, falta aprobar) o "aprobado"
export async function mailPedido(d, { pagado = false, estado = "" } = {}) {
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
  if (cb.pares) { lineas.push(["Combo Kit de scrapbooking + Nuestrario", cb.pares, cb.precio * cb.pares]); total += cb.precio * cb.pares; }
  for (const [id, [titulo]] of Object.entries(PRODUCTOS)) {
    const q = cant[id] - cb.pares, p = prec[id];
    if (q > 0 && p > 0) { lineas.push([titulo, q, p * q]); total += p * q; }
  }
  if (!lineas.length) return new Response("sin productos");
  const transf = d.metodo === "transf";
  if (transf && descTransf()) { const dt = Math.round(total * descTransf()); lineas.push([`Descuento por transferencia (${Math.round(descTransf()*100)}%)`, 1, -dt]); total -= dt; }

  // los mismos datos que muestra la página al elegir transferencia
  const T = {
    alias: process.env.TRANSF_ALIAS || "nuestrario.arg", cbu: process.env.TRANSF_CBU || "0000003100096075796487", titular: process.env.TRANSF_TITULAR || "Ezequiel Paganini",
  };
  const hayDatos = T.alias || T.cbu;

  const revision = transf && estado === "revision", aprobado = transf && estado === "aprobado";
  const pasos = revision ? "Recibimos también tu comprobante de transferencia. Lo revisamos y te avisamos por mail apenas quede aprobado."
    : aprobado ? "Tu transferencia quedó aprobada. Ya estamos preparando tu envío."
    : transf
    ? (hayDatos
        ? "Para confirmarlo, transferí el total a estos datos y respondé este mail con el comprobante. Apenas lo veamos, preparamos tu envío."
        : "Te vamos a escribir con los datos para transferir. Apenas se acredite, preparamos tu envío.")
    : (pagado ? "Tu pago con Mercado Pago se acreditó. Ya estamos preparando tu envío."
              : "Si ya pagaste con Mercado Pago, el comprobante te llega aparte. Te vamos a escribir para coordinar el envío.");

  const F = "font-family:Raleway,'Helvetica Neue',Helvetica,Arial,sans-serif";
  const filas = lineas.map(([t, q, s]) =>
    `<tr><td style="padding:12px 0;border-bottom:1px solid #E3E9E8;${F};font-size:15px;color:#24403D">${esc(t)}${s < 0 ? "" : `<span style="color:#7C8F8C"> × ${q}</span>`}</td><td style="padding:12px 0;border-bottom:1px solid #E3E9E8;text-align:right;${F};font-size:15px;color:#24403D;white-space:nowrap${s < 0 ? ";color:#1F8A57" : ""}">${s < 0 ? "−" + pesos(-s) : pesos(s)}</td></tr>`).join("");
  const suc = d.entrega === "sucursal", sucursal = String(d.sucursal || "").replace(/[\u0000-\u001f]/g, " ").trim().slice(0, 120);
  const envioTxt = suc ? `Retiro en sucursal del Correo${sucursal ? ": " + sucursal : ""}` : "Envío a domicilio por Correo Argentino";
  const bloqueTransf = transf && hayDatos && !revision && !aprobado
    ? `<table role="presentation" width="100%" style="margin:26px 0 0;border-collapse:separate;background:#F1F5F4;border-radius:12px"><tr><td style="padding:18px 20px;font-family:'Courier New',monospace;font-size:14px;line-height:1.9;color:#24403D">
        ${T.alias ? `Alias: <b>${esc(T.alias)}</b><br>` : ""}${T.cbu ? `CVU: <b>${esc(T.cbu)}</b><br>` : ""}${T.titular ? `Titular: ${esc(T.titular)}<br>` : ""}Total: <b>${pesos(total)}</b></td></tr></table>`
    : "";

  const html = `<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><meta name="color-scheme" content="light">
<link href="https://fonts.googleapis.com/css2?family=Raleway:wght@300;400;600&display=swap" rel="stylesheet"></head>
<body style="margin:0;padding:0;background:#E9EFEE">
<table role="presentation" width="100%" style="background:#E9EFEE;border-collapse:collapse"><tr><td align="center" style="padding:32px 12px">
<table role="presentation" width="100%" style="max-width:540px;border-collapse:separate;border-radius:18px;overflow:hidden;background:#FFFFFF">
  <tr><td align="center" style="background:#172826;padding:34px 24px 30px">
    <div style="${F};font-weight:300;font-size:26px;letter-spacing:9px;color:#FFFFFF;padding-left:9px">nuestrario</div>
    <div style="${F};font-weight:300;font-size:11px;letter-spacing:4px;color:#A3B6B3;margin-top:8px;padding-left:4px">pequeñas cosas de la vida</div>
  </td></tr>
  <tr><td style="padding:36px 32px 10px">
    <h1 style="margin:0 0 12px;${F};font-weight:300;font-size:30px;line-height:1.2;color:#172826">¡Gracias${nombre ? ", " + esc(nombre) : ""}!</h1>
    <p style="margin:0 0 26px;${F};font-size:16px;line-height:1.65;color:#4A5F5C">Recibimos tu pedido${pedido ? " <b style=\"color:#172826\">" + esc(pedido) + "</b>" : ""}. ${esc(pasos)}</p>
    <table role="presentation" width="100%" style="border-collapse:collapse;border-top:1px solid #E3E9E8">${filas}
      <tr><td style="padding:12px 0 0;${F};font-size:14px;color:#7C8F8C">${esc(envioTxt)}</td><td style="padding:12px 0 0;text-align:right;${F};font-size:14px;color:#1F8A57;font-weight:600">Gratis</td></tr>
      <tr><td style="padding:14px 0 4px;${F};font-size:17px;font-weight:600;color:#172826">Total</td><td style="padding:14px 0 4px;text-align:right;${F};font-size:20px;font-weight:600;color:#172826;white-space:nowrap">${pesos(total)}</td></tr></table>
    ${bloqueTransf}
    <p style="margin:28px 0 0;${F};font-size:14px;line-height:1.6;color:#4A5F5C">Cuando despachemos tu pedido, te mandamos el número de seguimiento. Cualquier duda, respondé este mail.</p>
  </td></tr>
  <tr><td style="padding:26px 32px 32px">
    <div style="border-top:1px solid #E3E9E8;padding-top:20px;${F};font-size:13px;line-height:1.7;color:#7C8F8C">
      <a href="https://nuestrario.com.ar" style="color:#172826;text-decoration:none;letter-spacing:3px">nuestrario.com.ar</a><br>
      <a href="mailto:hola@nuestrario.com.ar" style="color:#7C8F8C;text-decoration:none">hola@nuestrario.com.ar</a>
    </div>
  </td></tr>
</table></td></tr></table></body></html>`;

  const text = [
    `¡Gracias${nombre ? ", " + nombre : ""}!`, "",
    `Recibimos tu pedido${pedido ? " " + pedido : ""}. ${pasos}`, "",
    ...lineas.map(([t, q, s]) => s < 0 ? `${t}: −${pesos(-s)}` : `${t} × ${q}: ${pesos(s)}`), `${envioTxt} (gratis)`, `Total: ${pesos(total)}`, "",
    ...(transf && hayDatos && !revision && !aprobado ? [T.alias && `Alias: ${T.alias}`, T.cbu && `CVU: ${T.cbu}`, T.titular && `Titular: ${T.titular}`, ""].filter((x) => x !== "") : []),
    "Cuando despachemos tu pedido, te mandamos el número de seguimiento.", "Cualquier duda, respondé este mail.", "",
    "Nuestrario · pequeñas cosas de la vida", "nuestrario.com.ar · hola@nuestrario.com.ar",
  ].join("\n");

  const r = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: "Bearer " + key, "Content-Type": "application/json", "Idempotency-Key": (pagado ? "pagado-" : aprobado ? "aprobado-" : revision ? "revision-" : "pedido-") + (pedido || crypto.randomUUID()) },
    body: JSON.stringify({
      from: process.env.MAIL_FROM,
      to: [email],
      ...(process.env.MAIL_REPLY_TO ? { reply_to: process.env.MAIL_REPLY_TO } : {}),
      subject: revision ? `Recibimos tu pedido ${pedido} y tu comprobante` : aprobado ? `Aprobamos tu pago · pedido ${pedido}` : transf ? `Tu pedido ${pedido} · datos para transferir` : pagado ? `Confirmamos tu compra ${pedido}` : `Recibimos tu pedido ${pedido}`,
      html, text,
    }),
  });
  if (!r.ok) console.error("Resend", r.status, (await r.text()).slice(0, 300));
  return new Response(r.ok ? "enviado" : "error", { status: r.ok ? 200 : 502 });

}

// Pedido de opinión, unos días después de confirmada la compra. link: el link firmado de /opinar
export async function mailOpinion({ nombre, email, pedido, link }) {
  const key = process.env.RESEND_API_KEY;
  if (!key || !process.env.MAIL_FROM) return false;
  if (!emailOk(String(email || ""))) return false;
  const n = String(nombre || "").replace(/[^\p{L}\s'-]/gu, "").trim().split(/\s+/)[0]?.slice(0, 30) || "";
  const F = "font-family:Raleway,'Helvetica Neue',Helvetica,Arial,sans-serif";
  const html = `<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><meta name="color-scheme" content="light">
<link href="https://fonts.googleapis.com/css2?family=Raleway:wght@300;400;600&display=swap" rel="stylesheet"></head>
<body style="margin:0;padding:0;background:#E9EFEE">
<table role="presentation" width="100%" style="background:#E9EFEE;border-collapse:collapse"><tr><td align="center" style="padding:32px 12px">
<table role="presentation" width="100%" style="max-width:540px;border-collapse:separate;border-radius:18px;overflow:hidden;background:#FFFFFF">
  <tr><td align="center" style="background:#172826;padding:30px 24px 26px">
    <div style="${F};font-weight:300;font-size:24px;letter-spacing:9px;color:#FFFFFF;padding-left:9px">nuestrario</div>
  </td></tr>
  <tr><td style="padding:34px 32px 8px">
    <h1 style="margin:0 0 12px;${F};font-weight:300;font-size:28px;line-height:1.2;color:#172826">¿Qué te pareció${n ? ", " + esc(n) : ""}?</h1>
    <p style="margin:0 0 24px;${F};font-size:16px;line-height:1.65;color:#4A5F5C">Hace unos días te llegó tu pedido. Nos encantaría saber cómo te fue con tus primeras estampas: te lleva un minuto y ayuda a que otras personas nos conozcan.</p>
    <table role="presentation" style="border-collapse:collapse"><tr><td style="background:#1F8A57;border-radius:10px">
      <a href="${esc(link)}" style="display:inline-block;padding:14px 26px;${F};font-weight:600;font-size:15px;color:#FFFFFF;text-decoration:none">Dejar mi opinión</a></td></tr></table>
    <p style="margin:26px 0 0;${F};font-size:14px;line-height:1.6;color:#7C8F8C">Si todavía no te llegó o algo no está bien, respondé este mail y lo resolvemos.</p>
  </td></tr>
  <tr><td style="padding:24px 32px 30px"><div style="border-top:1px solid #E3E9E8;padding-top:18px;${F};font-size:13px;line-height:1.7;color:#7C8F8C">
    <a href="https://nuestrario.com.ar" style="color:#172826;text-decoration:none;letter-spacing:3px">nuestrario.com.ar</a></div></td></tr>
</table></td></tr></table></body></html>`;
  const text = [`¿Qué te pareció${n ? ", " + n : ""}?`, "", "Hace unos días te llegó tu pedido. Nos encantaría saber cómo te fue con tus primeras estampas: te lleva un minuto y ayuda a que otras personas nos conozcan.", "",
    "Dejá tu opinión acá: " + link, "", "Si todavía no te llegó o algo no está bien, respondé este mail y lo resolvemos.", "", "Nuestrario · nuestrario.com.ar"].join("\n");
  const r = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: "Bearer " + key, "Content-Type": "application/json", "Idempotency-Key": "opinion-" + pedido },
    body: JSON.stringify({ from: process.env.MAIL_FROM, to: [email], ...(process.env.MAIL_REPLY_TO ? { reply_to: process.env.MAIL_REPLY_TO } : {}),
      subject: "¿Qué te pareció tu pedido de Nuestrario?", html, text }),
  });
  if (!r.ok) console.error("Resend opinión", r.status, (await r.text()).slice(0, 300));
  return r.ok;
}

// Aviso de despacho con el número de seguimiento del Correo
export async function mailDespacho({ nombre, email, pedido, seguimiento }) {
  const key = process.env.RESEND_API_KEY;
  if (!key || !process.env.MAIL_FROM) return false;
  if (!emailOk(String(email || ""))) return false;
  const n = String(nombre || "").replace(/[^\p{L}\s'-]/gu, "").trim().split(/\s+/)[0]?.slice(0, 30) || "";
  const seg = String(seguimiento || "").replace(/[^A-Za-z0-9-]/g, "").slice(0, 40);
  const ped = String(pedido || "").replace(/[^A-Za-z0-9]/g, "").slice(0, 20);
  const link = "https://www.correoargentino.com.ar";
  const F = "font-family:Raleway,'Helvetica Neue',Helvetica,Arial,sans-serif";
  const html = `<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><meta name="color-scheme" content="light"></head>
<body style="margin:0;padding:0;background:#E9EFEE">
<table role="presentation" width="100%" style="background:#E9EFEE;border-collapse:collapse"><tr><td align="center" style="padding:32px 12px">
<table role="presentation" width="100%" style="max-width:540px;border-collapse:separate;border-radius:18px;overflow:hidden;background:#FFFFFF">
  <tr><td align="center" style="background:#172826;padding:30px 24px 26px"><div style="${F};font-weight:300;font-size:24px;letter-spacing:9px;color:#FFFFFF;padding-left:9px">nuestrario</div></td></tr>
  <tr><td style="padding:34px 32px 8px">
    <h1 style="margin:0 0 12px;${F};font-weight:300;font-size:28px;line-height:1.2;color:#172826">Tu pedido ya salió${n ? ", " + esc(n) : ""}</h1>
    <p style="margin:0 0 22px;${F};font-size:16px;line-height:1.65;color:#4A5F5C">Lo despachamos por Correo Argentino. Suele tardar entre 3 y 7 días hábiles en llegar.</p>
    ${seg ? `<table role="presentation" width="100%" style="border-collapse:separate;background:#F1F5F4;border-radius:12px"><tr><td style="padding:18px 20px;font-family:'Courier New',monospace;font-size:14px;line-height:1.8;color:#172826">Número de seguimiento<br><b style="font-size:18px;letter-spacing:1px">${esc(seg)}</b>${ped ? `<br><span style="color:#7C8F8C">Pedido ${esc(ped)}</span>` : ""}</td></tr></table>
    <p style="margin:18px 0 0;${F};font-size:15px;line-height:1.6;color:#4A5F5C">Podés seguirlo con ese número en <a href="${link}" style="color:#1F8A57">correoargentino.com.ar</a>, en “Seguimiento de envíos”.</p>` : ""}
    <p style="margin:24px 0 0;${F};font-size:14px;line-height:1.6;color:#7C8F8C">Si tenés alguna duda, respondé este mail.</p>
  </td></tr>
  <tr><td style="padding:24px 32px 30px"><div style="border-top:1px solid #E3E9E8;padding-top:18px;${F};font-size:13px;line-height:1.7;color:#7C8F8C"><a href="https://nuestrario.com.ar" style="color:#172826;text-decoration:none;letter-spacing:3px">nuestrario.com.ar</a></div></td></tr>
</table></td></tr></table></body></html>`;
  const text = [`Tu pedido ya salió${n ? ", " + n : ""}`, "", "Lo despachamos por Correo Argentino. Suele tardar entre 3 y 7 días hábiles en llegar.", "",
    ...(seg ? [`Número de seguimiento: ${seg}`, ped ? `Pedido ${ped}` : "", `Seguilo en ${link} (Seguimiento de envíos)`, ""] : []), "Si tenés alguna duda, respondé este mail.", "", "Nuestrario · nuestrario.com.ar"].join("\n");
  const r = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: "Bearer " + key, "Content-Type": "application/json", "Idempotency-Key": "despacho-" + ped + "-" + seg },
    body: JSON.stringify({ from: process.env.MAIL_FROM, to: [email], ...(process.env.MAIL_REPLY_TO ? { reply_to: process.env.MAIL_REPLY_TO } : {}),
      subject: `Tu pedido de Nuestrario ya salió${seg ? " · seguimiento " + seg : ""}`, html, text }),
  });
  if (!r.ok) console.error("Resend despacho", r.status, (await r.text()).slice(0, 300));
  return r.ok;
}

// Pedimos otro comprobante (la foto no se veía, no coincide el monto, etc.): link firmado para subirlo de nuevo
export async function mailOtroComprobante({ nombre, email, pedido, link, motivo }) {
  const key = process.env.RESEND_API_KEY;
  if (!key || !process.env.MAIL_FROM) return { ok: false, motivo: "mail apagado" };
  if (!emailOk(String(email || ""))) return { ok: false, motivo: "mail inválido" };
  const n = String(nombre || "").replace(/[^\p{L}\s'-]/gu, "").trim().split(/\s+/)[0]?.slice(0, 30) || "";
  const ped = String(pedido || "").replace(/[^A-Za-z0-9]/g, "").slice(0, 20);
  const mot = String(motivo || "").replace(/[\u0000-\u001f]/g, " ").trim().slice(0, 300);
  const F = "font-family:Raleway,'Helvetica Neue',Helvetica,Arial,sans-serif";
  const html = `<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="color-scheme" content="light"></head><body style="margin:0;padding:0;background:#E9EFEE">
<table role="presentation" width="100%" style="background:#E9EFEE"><tr><td align="center" style="padding:32px 12px">
<table role="presentation" width="100%" style="max-width:540px;border-radius:18px;overflow:hidden;background:#FFFFFF">
<tr><td align="center" style="background:#172826;padding:30px 24px"><div style="${F};font-weight:300;font-size:26px;letter-spacing:9px;color:#FFFFFF;padding-left:9px">nuestrario</div></td></tr>
<tr><td style="padding:34px 32px 30px">
<h1 style="margin:0 0 12px;${F};font-weight:300;font-size:26px;color:#172826">Hola${n ? ", " + esc(n) : ""}</h1>
<p style="margin:0 0 14px;${F};font-size:16px;line-height:1.65;color:#4A5F5C">Revisamos el comprobante de tu pedido <b style="color:#172826">${esc(ped)}</b> y necesitamos que nos mandes otro.${mot ? " " + esc(mot) : ""}</p>
<p style="margin:0 0 24px;${F};font-size:16px;line-height:1.65;color:#4A5F5C">Lo podés subir acá, en un minuto:</p>
<a href="${esc(link)}" style="display:inline-block;background:#1F8A57;color:#FFFFFF;text-decoration:none;${F};font-weight:600;font-size:15px;padding:14px 22px;border-radius:10px">Subir el comprobante</a>
<p style="margin:26px 0 0;${F};font-size:13px;line-height:1.6;color:#7C8F8C">Cualquier duda, respondé este mail.</p>
</td></tr></table></td></tr></table></body></html>`;
  const text = `Hola${n ? ", " + n : ""}.\n\nRevisamos el comprobante de tu pedido ${ped} y necesitamos que nos mandes otro.${mot ? " " + mot : ""}\n\nSubilo acá: ${link}\n\nCualquier duda, respondé este mail.\nNuestrario · nuestrario.com.ar`;
  const r = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: "Bearer " + key, "Content-Type": "application/json", "Idempotency-Key": `otro-${ped}-${Date.now().toString(36)}` },
    body: JSON.stringify({ from: process.env.MAIL_FROM, to: [email], ...(process.env.MAIL_REPLY_TO ? { reply_to: process.env.MAIL_REPLY_TO } : {}),
      subject: `Necesitamos otro comprobante · pedido ${ped}`, html, text }),
  });
  if (!r.ok) console.error("Resend otro comprobante", r.status, (await r.text()).slice(0, 300));
  return { ok: r.ok };
}

// Respuesta a una consulta, escrita desde el panel. Sale de hola@ y si la persona contesta, llega a Gmail como siempre.
export async function mailRespuesta({ nombre, email, texto, original, arrepentimiento }) {
  const key = process.env.RESEND_API_KEY;
  if (!key || !process.env.MAIL_FROM) return { ok: false, motivo: "mail apagado" };
  if (!emailOk(String(email || ""))) return { ok: false, motivo: "mail inválido" };
  const n = String(nombre || "").replace(/[^\p{L}\s'-]/gu, "").trim().split(/\s+/)[0]?.slice(0, 30) || "";
  const t = String(texto || "").replace(/[\u0000-\u0008\u000b-\u001f]/g, " ").trim().slice(0, 4000);
  const o = String(original || "").replace(/[\u0000-\u0008\u000b-\u001f]/g, " ").trim().slice(0, 1500);
  if (!t) return { ok: false, motivo: "vacío" };
  const F = "font-family:Raleway,'Helvetica Neue',Helvetica,Arial,sans-serif";
  const html = `<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="color-scheme" content="light"></head><body style="margin:0;padding:0;background:#E9EFEE">
<table role="presentation" width="100%" style="background:#E9EFEE"><tr><td align="center" style="padding:32px 12px">
<table role="presentation" width="100%" style="max-width:540px;border-radius:18px;overflow:hidden;background:#FFFFFF">
<tr><td align="center" style="background:#172826;padding:26px 24px"><div style="${F};font-weight:300;font-size:24px;letter-spacing:9px;color:#FFFFFF;padding-left:9px">nuestrario</div></td></tr>
<tr><td style="padding:30px 32px 26px">
<p style="margin:0 0 16px;${F};font-size:16px;line-height:1.7;color:#24403D">${esc(t).replace(/\n/g, "<br>")}</p>
${o ? `<div style="margin:22px 0 0;padding:12px 16px;border-left:3px solid #C9D6D3;${F};font-size:14px;line-height:1.6;color:#7C8F8C">${n ? esc(n) + " escribió:" : "Tu mensaje:"}<br>${esc(o).replace(/\n/g, "<br>")}</div>` : ""}
<p style="margin:24px 0 0;${F};font-size:13px;color:#7C8F8C">Nuestrario · <a href="https://nuestrario.com.ar" style="color:#172826;text-decoration:none">nuestrario.com.ar</a><br>Podés responder este mail directamente.</p>
</td></tr></table></td></tr></table></body></html>`;
  const text = `${t}\n\n${o ? (n ? n + " escribió:" : "Tu mensaje:") + "\n> " + o.replace(/\n/g, "\n> ") + "\n\n" : ""}Nuestrario · nuestrario.com.ar\nPodés responder este mail directamente.`;
  const r = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: "Bearer " + key, "Content-Type": "application/json" },
    body: JSON.stringify({ from: process.env.MAIL_FROM, to: [email], ...(process.env.MAIL_REPLY_TO ? { reply_to: process.env.MAIL_REPLY_TO } : {}),
      subject: arrepentimiento ? "Re: tu pedido de arrepentimiento" : "Re: tu consulta a Nuestrario", html, text }),
  });
  if (!r.ok) console.error("Resend respuesta", r.status, (await r.text()).slice(0, 300));
  return { ok: r.ok };
}

// Recordatorio de carrito sin terminar: uno solo, 2 h después de que se fue. Con link para retomar y otro para no recibir más.
export async function mailCarrito({ nombre, email, cid, items = {}, link, baja }) {
  const key = process.env.RESEND_API_KEY;
  if (!key || !process.env.MAIL_FROM) return { ok: false, motivo: "mail apagado" };
  if (!emailOk(String(email || ""))) return { ok: false, motivo: "mail inválido" };
  const n = String(nombre || "").replace(/[^\p{L}\s'-]/gu, "").trim().split(/\s+/)[0]?.slice(0, 30) || "";
  const prods = [items.kit > 0 && "el Kit de scrapbooking", items.album > 0 && "el Nuestrario"].filter(Boolean);
  const que = items.kit > 0 && items.album > 0 ? "el combo: el Kit de scrapbooking y el Nuestrario" : prods[0] || "tu pedido";
  const F = "font-family:Raleway,'Helvetica Neue',Helvetica,Arial,sans-serif";
  const html = `<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="color-scheme" content="light"></head><body style="margin:0;padding:0;background:#E9EFEE">
<table role="presentation" width="100%" style="background:#E9EFEE"><tr><td align="center" style="padding:32px 12px">
<table role="presentation" width="100%" style="max-width:540px;border-radius:18px;overflow:hidden;background:#FFFFFF">
<tr><td align="center" style="background:#172826;padding:30px 24px"><div style="${F};font-weight:300;font-size:26px;letter-spacing:9px;color:#FFFFFF;padding-left:9px">nuestrario</div><div style="${F};font-size:11px;letter-spacing:4px;color:#A3B6B3;margin-top:6px;padding-left:4px">PEQUEÑAS COSAS DE LA VIDA</div></td></tr>
<tr><td style="padding:34px 32px 30px">
<h1 style="margin:0 0 12px;${F};font-weight:300;font-size:26px;color:#172826">Hola${n ? ", " + esc(n) : ""}</h1>
<p style="margin:0 0 14px;${F};font-size:16px;line-height:1.65;color:#4A5F5C">Te guardamos el carrito tal como lo dejaste, con ${esc(que)}.</p>
<p style="margin:0 0 24px;${F};font-size:16px;line-height:1.65;color:#4A5F5C">Cuando quieras, lo retomás desde acá. Tus datos ya están cargados.</p>
<a href="${esc(link)}" style="display:inline-block;background:#1F8A57;color:#FFFFFF;text-decoration:none;${F};font-weight:600;font-size:15px;padding:14px 22px;border-radius:10px">Retomar mi compra</a>
<p style="margin:22px 0 0;${F};font-size:14px;line-height:1.6;color:#4A5F5C">Envío gratis a todo el país · 3 cuotas sin interés con tarjeta · ${Math.round(descTransf() * 100)}% off por transferencia</p>
<p style="margin:26px 0 0;${F};font-size:13px;line-height:1.6;color:#7C8F8C">¿Te quedó alguna duda? Respondé este mail y te contestamos.</p>
<p style="margin:14px 0 0;${F};font-size:12px;line-height:1.6;color:#9AAAA7">Te escribimos una sola vez. Si no querés recibir este recordatorio, <a href="${esc(baja)}" style="color:#9AAAA7">tocá acá</a>.</p>
</td></tr></table></td></tr></table></body></html>`;
  const text = `Hola${n ? ", " + n : ""}.\n\nTe guardamos el carrito tal como lo dejaste, con ${que}. Cuando quieras, lo retomás desde acá (tus datos ya están cargados):\n${link}\n\nEnvío gratis a todo el país · 3 cuotas sin interés con tarjeta · ${Math.round(descTransf() * 100)}% off por transferencia\n\n¿Te quedó alguna duda? Respondé este mail.\n\nTe escribimos una sola vez. Para no recibir este recordatorio: ${baja}\nNuestrario · nuestrario.com.ar`;
  const r = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: "Bearer " + key, "Content-Type": "application/json", "Idempotency-Key": `carrito-${String(cid).slice(0, 24)}` },
    body: JSON.stringify({ from: process.env.MAIL_FROM, to: [email], ...(process.env.MAIL_REPLY_TO ? { reply_to: process.env.MAIL_REPLY_TO } : {}),
      subject: "Tu carrito te está esperando", html, text,
      headers: { "List-Unsubscribe": `<${baja}>`, "List-Unsubscribe-Post": "List-Unsubscribe=One-Click" } }),
  });
  if (!r.ok) console.error("Resend carrito", r.status, (await r.text()).slice(0, 300));
  return { ok: r.ok };
}
