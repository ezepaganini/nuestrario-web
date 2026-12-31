// Panel de Nuestrario instalado en el celu: notificaciones y que abra aunque no haya señal.
const CACHE = "panel-v2";
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k !== CACHE) await caches.delete(k);
  await self.clients.claim();
})()));

// La página del panel: siempre la última de internet; si no hay señal, la guardada.
self.addEventListener("fetch", (e) => {
  const r = e.request, u = new URL(r.url);
  if (r.method !== "GET" || u.origin !== location.origin || u.pathname.startsWith("/api/")) return;
  const pagina = r.mode === "navigate" || /^\/panel\/(index\.html)?$/.test(u.pathname);
  const fija = /^\/panel\/(icono-\d+\.png|manifest\.webmanifest|m\/.+|chico-(izq|der)\.webp)$/.test(u.pathname);
  if (!pagina && !fija) return;
  e.respondWith((async () => {
    const c = await caches.open(CACHE);
    if (fija) { const h = await c.match(r); if (h) return h; const n = await fetch(r); if (n.ok) c.put(r, n.clone()); return n; }
    try { const n = await fetch(r); if (n.ok) c.put("/panel/", n.clone()); return n; }
    catch { return (await c.match("/panel/")) || Response.error(); }
  })());
});

// Avisos: { titulo, cuerpo, url, tipo, badge }
// Siempre se muestra la notificación del sistema (el iPhone corta los avisos si alguno llega sin mostrarse).
// Si la app está abierta, además le avisa para que se actualice al instante y suene su propio sonido.
self.addEventListener("push", (e) => {
  let d = {}; try { d = e.data ? e.data.json() : {}; } catch { d = { titulo: "Nuestrario", cuerpo: e.data ? e.data.text() : "" }; }
  e.waitUntil((async () => {
    if (typeof d.badge === "number" && self.navigator.setAppBadge) { try { d.badge ? await self.navigator.setAppBadge(d.badge) : await self.navigator.clearAppBadge(); } catch {} }
    await self.registration.showNotification(d.titulo || "Nuestrario", {
      body: d.cuerpo || "", icon: "/panel/icono-192.png", badge: "/panel/icono-192.png", timestamp: Date.now(),
      tag: (d.tipo || "aviso") + "-" + Date.now(), renotify: true, vibrate: [120, 60, 120], data: { url: d.url || "/panel/#hoy" },
    });
    for (const c of await self.clients.matchAll({ type: "window", includeUncontrolled: true })) c.postMessage({ push: { tipo: d.tipo || "", titulo: d.titulo, cuerpo: d.cuerpo, url: d.url } });
  })());
});

self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  const url = new URL(e.notification.data?.url || "/panel/#hoy", location.origin).href;
  e.waitUntil((async () => {
    const cs = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    for (const c of cs) if (new URL(c.url).pathname.startsWith("/panel/")) { await c.focus(); c.postMessage({ ir: new URL(url).hash }); return; }
    await self.clients.openWindow(url);
  })());
});
