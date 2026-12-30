// Notificaciones push al panel instalado en el celu (Web Push: RFC 8291 para cifrar, RFC 8292 para firmar).
import { paraAvisar } from "./carritos.mjs";
// Las claves de firma se generan solas la primera vez y quedan en Blobs ("panel" → "vapid"): nadie tiene que copiarlas.
// Si algún día se cargan VAPID_PUBLICA y VAPID_PRIVADA en Netlify, se usan esas.
//   VAPID_MAIL → opcional, contacto para los servicios de push (por defecto hola@nuestrario.com.ar)
// Las suscripciones (una por celu) se guardan en Blobs, store "panel", clave "push".

import crypto from "node:crypto";

const b64u = (buf) => Buffer.from(buf).toString("base64url");
const deB64u = (s) => Buffer.from(String(s || ""), "base64url");

// Par de claves nuevo (para cargar en Netlify): node -e "import('./netlify/lib/push.mjs').then(m=>console.log(m.clavesNuevas()))"
export function clavesNuevas() {
  const e = crypto.createECDH("prime256v1"); e.generateKeys();
  return { VAPID_PUBLICA: b64u(e.getPublicKey()), VAPID_PRIVADA: b64u(e.getPrivateKey()) };
}

const hmac = (key, data) => crypto.createHmac("sha256", key).update(data).digest();

// Cifra el mensaje para una suscripción (aes128gcm). salt y servidor solo se pasan para la prueba con el ejemplo del estándar.
export function cifrar(sub, texto, { salt = crypto.randomBytes(16), servidor } = {}) {
  const uaPub = deB64u(sub.keys.p256dh), auth = deB64u(sub.keys.auth);
  const as = crypto.createECDH("prime256v1");
  if (servidor) as.setPrivateKey(deB64u(servidor)); else as.generateKeys();
  const asPub = as.getPublicKey();
  const ecdh = as.computeSecret(uaPub);
  const prkKey = hmac(auth, ecdh);
  const keyInfo = Buffer.concat([Buffer.from("WebPush: info\0"), uaPub, asPub]);
  const ikm = hmac(prkKey, Buffer.concat([keyInfo, Buffer.from([1])]));
  const prk = hmac(salt, ikm);
  const cek = hmac(prk, Buffer.from("Content-Encoding: aes128gcm\0\x01", "binary")).subarray(0, 16);
  const nonce = hmac(prk, Buffer.from("Content-Encoding: nonce\0\x01", "binary")).subarray(0, 12);
  const c = crypto.createCipheriv("aes-128-gcm", cek, nonce);
  const datos = Buffer.concat([Buffer.from(texto, "utf8"), Buffer.from([2])]);   // un solo registro: 0x02 lo cierra
  const cuerpo = Buffer.concat([c.update(datos), c.final(), c.getAuthTag()]);
  const rs = Buffer.alloc(4); rs.writeUInt32BE(4096);
  return Buffer.concat([salt, rs, Buffer.from([asPub.length]), asPub, cuerpo]);
}

// Las claves: las de Netlify si están; si no, las guardadas; si no hay, se crean y se guardan
export async function claves(store) {
  if (process.env.VAPID_PUBLICA && process.env.VAPID_PRIVADA) return { pub: process.env.VAPID_PUBLICA, priv: process.env.VAPID_PRIVADA };
  let k = null; try { k = await store.get("vapid", { type: "json" }); } catch {}
  if (!k?.pub || !k?.priv) { const n = clavesNuevas(); k = { pub: n.VAPID_PUBLICA, priv: n.VAPID_PRIVADA, creadas: new Date().toISOString() }; await store.setJSON("vapid", k); }
  return k;
}

// Firma VAPID (JWT ES256) para el servicio de push de esa suscripción
function vapid(endpoint, K) {
  const pub = deB64u(K.pub), priv = deB64u(K.priv);
  const aud = new URL(endpoint).origin;
  const head = b64u(JSON.stringify({ typ: "JWT", alg: "ES256" }));
  const body = b64u(JSON.stringify({ aud, exp: Math.floor(Date.now() / 1000) + 12 * 3600, sub: "mailto:" + (process.env.VAPID_MAIL || "hola@nuestrario.com.ar") }));
  const key = crypto.createPrivateKey({ key: { kty: "EC", crv: "P-256", d: b64u(priv), x: b64u(pub.subarray(1, 33)), y: b64u(pub.subarray(33, 65)) }, format: "jwk" });
  const firma = crypto.sign("sha256", Buffer.from(head + "." + body), { key, dsaEncoding: "ieee-p1363" });
  return `vapid t=${head}.${body}.${b64u(firma)}, k=${b64u(pub)}`;
}


// Manda un aviso a todos los celus suscriptos que quieren ese tipo. aviso: { tipo, titulo, cuerpo, url }
// tipo: "compra" (comprobante o pago), "consulta", "opinion". Las suscripciones vencidas se borran solas.
export async function avisar(store, aviso) {
  let subs;
  try { subs = (await store.get("push", { type: "json" })) || {}; } catch { return 0; }
  if (!Object.keys(subs).length) return 0;
  const K = await claves(store);
  const badge = await pendientes(store);
  const texto = JSON.stringify({ titulo: String(aviso.titulo || "Nuestrario").slice(0, 80), cuerpo: String(aviso.cuerpo || "").slice(0, 180), url: aviso.url || "/panel/#hoy", tipo: aviso.tipo || "", badge });
  let enviados = 0, cambio = false;
  await Promise.all(Object.entries(subs).map(async ([id, s]) => {
    if (s.tipos && aviso.tipo && s.tipos[aviso.tipo] === false) return;
    try {
      const r = await fetch(s.sub.endpoint, {
        method: "POST",
        headers: { Authorization: vapid(s.sub.endpoint, K), "Content-Encoding": "aes128gcm", "Content-Type": "application/octet-stream", TTL: "86400", Urgency: "high" },
        body: cifrar(s.sub, texto), signal: AbortSignal.timeout(8000),
      });
      if (r.status === 404 || r.status === 410) { delete subs[id]; cambio = true; }
      else if (r.ok) enviados++;
      else console.error("push", r.status, (await r.text()).slice(0, 200));
    } catch (e) { console.error("push", e.message); }
  }));
  if (cambio) { try { await store.setJSON("push", subs); } catch {} }
  return enviados;
}

// lo que hay para hacer (numerito del ícono de la app)
export async function pendientes(store) {
  try {
    const P = Object.values((await store.get("pedidos", { type: "json" })) || {});
    const C = Object.values((await store.get("consultas", { type: "json" })) || {});
    const O = Object.values((await store.get("opiniones", { type: "json" })) || {});
    const PM = (await store.get("pedidos", { type: "json" })) || {};
    const K = Object.values((await store.get("carritos", { type: "json" })) || {}).filter((c) => paraAvisar(c, PM)).length;
    return K + P.filter((p) => p.estado === "revisar" || (p.estado === "cargado" && !p.despachado)).length
      + C.filter((c) => !c.descartada && !(c.respuestas || []).length && Date.now() - new Date(c.creado) < 14 * 864e5).length
      + O.filter((o) => o.estado === "nueva").length;
  } catch { return 0; }
}
