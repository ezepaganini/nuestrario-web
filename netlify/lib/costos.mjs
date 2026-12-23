// Envío y packaging de cada pedido: salen de Panel → Precios → Costos (el mayor entre kit y Nuestrario).
// Al cobrar un pedido se cargan como gastos con id fijo (ped-<pedido>-envio / -pack), así nunca se duplican.
export function envPackDe(cfg) {
  const C = cfg?.costos || {};
  const de = (re) => Math.max(0, ...["Kit", "Álbum"].map((n) => (C[n]?.items || []).filter((x) => re.test(x.concepto || "")).reduce((a, x) => a + (+x.monto || 0), 0)));
  return { envio: de(/env[ií]o|correo/i), pack: de(/packag|caja|bolsa|sobre/i) };
}
export function gastosDelPedido(gastos, ref, cfg, fecha) {
  const { envio, pack } = envPackDe(cfg), ahora = new Date().toISOString();
  if (envio && !gastos[`ped-${ref}-envio`]) gastos[`ped-${ref}-envio`] = { fecha, concepto: `Envío del pedido ${ref}`, tipo: "Envíos", clase: "Variable", monto: envio, notas: "Estimado: corregilo si el Correo cobró otra cosa", pedido: ref, creado: ahora };
  if (pack && !gastos[`ped-${ref}-pack`]) gastos[`ped-${ref}-pack`] = { fecha, concepto: `Packaging del pedido ${ref}`, tipo: "Packaging", clase: "Variable", monto: pack, notas: "", pedido: ref, creado: ahora };
  return gastos;
}
