// Buscador de direcciones para el mapa del envío (OpenStreetMap / Nominatim).
// GET /api/geo?q=calle 123, ciudad, provincia → [{ lat, lon }]
export default async (req) => {
  const q = (new URL(req.url).searchParams.get("q") || "").trim();
  if (q.length < 3 || q.length > 200) return Response.json([], { status: 400 });
  const url = "https://nominatim.openstreetmap.org/search?format=jsonv2&limit=1&countrycodes=ar&q=" + encodeURIComponent(q);
  try {
    const r = await fetch(url, { headers: { "User-Agent": "Nuestrario/1.0 (tienda online, Argentina)", "Accept-Language": "es" } });
    if (!r.ok) return Response.json([], { status: 502 });
    const j = await r.json();
    return Response.json(j.map((x) => ({ lat: +x.lat, lon: +x.lon })), {
      headers: { "Cache-Control": "public, max-age=86400" },
    });
  } catch {
    return Response.json([], { status: 502 });
  }
};

export const config = { path: "/api/geo" };
