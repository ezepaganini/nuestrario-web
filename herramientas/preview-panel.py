# Arma la vista previa del panel para un artifact de Claude (datos de ejemplo, sin servidor).
# Uso: python3 herramientas/preview-panel.py SALIDA/   → después copiar panel/chico-*.webp, isotipo-h.webp, favicon.png, apple-touch-icon.png a SALIDA/
import json, os, sys
R=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..'); OUT=sys.argv[1] if len(sys.argv)>1 else 'preview-panel'
os.makedirs(OUT,exist_ok=True)
s=open(os.path.join(R,'panel/index.html')).read()
s=s.replace('href="/favicon.png"','href="favicon.png"').replace('href="/apple-touch-icon.png"','href="apple-touch-icon.png"').replace('src="/isotipo-h.webp"','src="isotipo-h.webp"').replace('"/f/t/','"f/t/').replace('"/panel/m/','"m/').replace('"/isotipo-h.webp"','"isotipo-h.webp"')
s=s.replace('<link rel="manifest" href="/panel/manifest.webmanifest">\n','')
dias=[1,2,2,3,5,6,6,7,8,9,9,10,10,11,12,12,13,13,14,14,15,15]
ventas={}
for i,d in enumerate(dias):
    ventas[f"s{i}"]={"fecha":f"2026-12-{d:02d}","producto":"Kit" if i%3 else "Álbum","cantidad":1,"precio":34800 if i%3 else 13500,"total":34800 if i%3 else 13500,"comision":1496,"neto":33304,"medio":"Mercado Pago","pedido":f"P{i}","creado":f"2026-12-{d:02d}T1{d%10}:00:00.000Z"}
for i,(m,n) in enumerate([("2026-07",9),("2026-08",14),("2026-09",19),("2026-10",27),("2026-11",33)]):
    for k in range(n):
        ventas[f"h{i}-{k}"]={"fecha":f"{m}-{(k%27)+1:02d}","producto":"Kit","cantidad":1,"precio":34800,"total":34800,"comision":1496,"neto":33304,"medio":"Mercado Pago","pedido":f"H{i}{k}","creado":f"{m}-01T10:00:00.000Z"}
estado={"cfg":{"precios":{"Kit":39800,"Álbum":28200,"Combo":55400},"estrategia":{"margen":0.3,"medio":"MP 3 cuotas sin interés","redondeo":True,"dolar":1705,"comUsd":0.09,"dolarFecha":"2026-12-21T13:26:00Z","dolarTipo":"cripto","lote":"l1"},"costos":{"Kit":{"fijos":True,"items":[{"concepto":"Packaging","monto":1000,"pedido":True},{"concepto":"Envío al cliente (Correo Argentino)","monto":10000,"pedido":True}]},"Álbum":{"fijos":True,"items":[{"concepto":"Packaging","monto":1000,"pedido":True},{"concepto":"Envío al cliente (Correo Argentino)","monto":10000,"pedido":True}]}},"comisiones":[{"medio":"Mercado Pago","pct":0.043},{"medio":"MP 3 cuotas sin interés","pct":0.1699},{"medio":"Transferencia","pct":0},{"medio":"Efectivo","pct":0}],"socios":[{"nombre":"Ezequiel","pct":0.5},{"nombre":"Mateo","pct":0.5}],"tipos":[{"nombre":"Producción","clase":"Variable"},{"nombre":"Packaging","clase":"Variable"},{"nombre":"Envíos","clase":"Variable"},{"nombre":"Publicidad","clase":"Variable"},{"nombre":"Otros","clase":"Variable"},{"nombre":"Netlify","clase":"Fijo"},{"nombre":"Monotributo","clase":"Fijo"},{"nombre":"Dominio","clase":"Fijo"},{"nombre":"Herramientas","clase":"Fijo"}],"umbral":10,"meta":40},
 "ventas":ventas,"gastos":{"g1":{"fecha":"2026-12-14","concepto":"Plan Personal de Netlify","tipo":"Netlify","clase":"Fijo","monto":16163.09,"notas":"","creado":"2026-12-14T12:00:00Z"}},
 "fijos":{"netlify":{"concepto":"Netlify","para":"Página web","frecuencia":"Mensual","monto":16163.09,"proximo":"2027-01-14","estado":"Activo","tipo":"Netlify"}},
 "movs":{"m1":{"fecha":"2026-12-10","producto":"Troqueladora","tipo":"Ingreso","cantidad":200,"notas":"","creado":"2026-12-10T10:00:00Z"},"m3":{"fecha":"2026-12-10","producto":"Cinta","tipo":"Ingreso","cantidad":180,"notas":"","creado":"2026-12-10T10:01:00Z"},"m4":{"fecha":"2026-12-10","producto":"Pinza","tipo":"Ingreso","cantidad":240,"notas":"","creado":"2026-12-10T10:02:00Z"},"m5":{"fecha":"2026-12-10","producto":"Caja","tipo":"Ingreso","cantidad":250,"notas":"","creado":"2026-12-10T10:03:00Z"},"m2":{"fecha":"2026-12-10","producto":"Álbum","tipo":"Ingreso","cantidad":60,"notas":"","creado":"2026-12-10T10:00:00Z"}},
 "pedidos":{"NV2T7":{"fecha":"2026-12-23","hora":"21:12","creado":"2026-12-24T00:12:00Z","estado":"revisar","nombre":"Lucía Gómez","email":"lucia@ejemplo.com","telefono":"351 555 0101","entrega":"sucursal","sucursal":"Sucursal Nueva Córdoba","direccion":"Sucursal del Correo: Sucursal Nueva Córdoba, Córdoba, Córdoba, 5000","metodo":"transf","items":{"kit":1,"album":1},"precios":{"kit":39800,"album":28200},"descuento":12600,"descTransf":5540,"total":49860,"comprobante":{"tipo":"image/jpeg","subido":"2026-12-24T00:12:00Z","veces":1}},
   "NV1M3":{"fecha":"2026-12-23","hora":"19:40","creado":"2026-12-23T22:40:00Z","estado":"nuevo","nombre":"Diego Paz","email":"diego@ejemplo.com","entrega":"domicilio","direccion":"Belgrano 450, Rosario, Santa Fe, 2000","metodo":"mp","items":{"kit":1},"total":39800},
  "NU8K2":{"fecha":"2026-12-17","hora":"18:40","creado":"2026-12-17T21:40:00Z","confirmado":"2026-12-17T21:41:00Z","estado":"cargado","nombre":"Carla Méndez","email":"carla@ejemplo.com","telefono":"0351 15 555-0199","entrega":"domicilio","direccion":"Av. Colón 1234, Córdoba, Córdoba, 5000","metodo":"mp","items":{"kit":1,"album":1},"total":45000},
   "NU7P1":{"fecha":"2026-12-16","hora":"11:05","creado":"2026-12-16T14:05:00Z","confirmado":"2026-12-16T14:06:00Z","estado":"cargado","nombre":"Pablo Ríos","email":"pablo@ejemplo.com","metodo":"mp","items":{"kit":1},"total":34800,"opinionMail":"2026-12-28T15:17:00Z"}},
 "opiniones":{"NU5A1":{"pedido":"NU5A1","estrellas":5,"texto":"Me encantó armarlo con mi hija. Ya cortamos los envoltorios de todos los alfajores del viaje.","nombre":"Laura","lugar":"Córdoba","productos":["Kit de scrapbooking","Nuestrario"],"estado":"publicada","creado":"2026-12-12T20:00:00Z","email":"laura@ejemplo.com"},
   "NU5B2":{"pedido":"NU5B2","estrellas":4,"texto":"La troqueladora corta perfecto. La cinta podría venir con un poco más.","nombre":"Martín","lugar":"Rosario","productos":["Kit de scrapbooking"],"estado":"publicada","creado":"2026-12-13T15:00:00Z","respuesta":"¡Gracias, Martín! Tomamos nota de la cinta.","email":"martin@ejemplo.com"},
   "NU5C3":{"pedido":"NU5C3","estrellas":5,"texto":"","nombre":"Sofi","lugar":"CABA","productos":["Nuestrario"],"estado":"publicada","creado":"2026-12-14T12:00:00Z","email":"sofi@ejemplo.com"},
   "NU6D4":{"pedido":"NU6D4","estrellas":5,"texto":"Lo regalé para un cumpleaños y fue un éxito. El packaging es hermoso.","nombre":"Valentina","lugar":"La Plata","productos":["Kit de scrapbooking","Nuestrario"],"estado":"nueva","creado":"2026-12-18T09:20:00Z","email":"vale@ejemplo.com"},
   "NU6E5":{"pedido":"NU6E5","estrellas":3,"texto":"Muy lindo, pero tardó más de lo que esperaba en llegar.","nombre":"Diego","lugar":"Salta","productos":["Kit de scrapbooking"],"estado":"nueva","creado":"2026-12-18T08:05:00Z","email":"diego@ejemplo.com"}},
 "lotes":{"l1":{"nombre":"Lote 1 · China","fecha":"2026-12-22","dolar":1705,"com":9,"comFlete":False,"items":[{"n":"Troqueladora","en":"kit","usd":447.84,"u":216},{"n":"Pinza","en":"kit","usd":62,"u":300},{"n":"Cinta doble faz","en":"kit","usd":115,"u":250},{"n":"Cuaderno","en":"nu","usd":360,"u":250}],"flete":1322,"aduana":0,"otros":0,"meta":3000000,"creado":"2026-12-22T18:00:00Z"}},
 "caja":{"k1":{"fecha":"2026-12-01","tipo":"Aporte","monto":1500000,"notas":"Aporte inicial","creado":"2026-12-01T10:00:00Z"}},
 "consultas":{"c1":{"tipo":"consulta","nombre":"Ana","email":"ana@ejemplo.com","texto":"¿Hacen envíos a Tierra del Fuego? ¿Cuánto tarda?","creado":"2026-12-18T07:50:00Z"},
   "c2":{"tipo":"consulta","nombre":"Lucía","email":"lucia@ejemplo.com","texto":"¿La troqueladora corta cartón grueso?","creado":"2026-12-15T22:10:00Z"}},
 "publico":{"kit":50,"album":30,"umbral":10,"fecha":"2026-12-15T12:00:00Z"}}
mock='''<script>/* VISTA PREVIA en Claude: datos de ejemplo, nada se guarda en el panel real */
{const E=%s;const lista=c=>Object.entries(E[c]||{}).map(([id,d])=>({id,...d}));
const est=()=>({cfg:E.cfg,publico:E.publico,ventas:lista("ventas"),gastos:lista("gastos"),fijos:lista("fijos"),movs:lista("movs"),pedidos:lista("pedidos"),opiniones:lista("opiniones"),consultas:lista("consultas"),caja:lista("caja"),cuentas:lista("cuentas"),lotes:lista("lotes")});
try{localStorage.setItem("nuestrario-panel","vista-previa");if(!localStorage.getItem("nuestrario-visto"))localStorage.setItem("nuestrario-visto","2026-12-16T00:00:00.000Z")}catch(e){}
const COMP="%s";const f0=window.fetch;window.fetch=async(u,o)=>{if(!String(u).startsWith("/api/panel"))return f0(u,o);
 const b=o&&o.body?JSON.parse(o.body):null;
 if(b&&b.op==="entrar")return new Response(JSON.stringify({token:"vista-previa"}),{headers:{"Content-Type":"application/json"}});
 if(b&&(b.op==="guardar"||b.op==="borrar")){E[b.col]=E[b.col]||{};const id=b.id||Date.now().toString(36)+Math.random().toString(36).slice(2,6);if(b.op==="borrar")delete E[b.col][id];else E[b.col][id]=b.merge&&E[b.col][id]?{...E[b.col][id],...b.data}:b.data}
 if(b&&b.op==="linkOpinion")return new Response(JSON.stringify({link:"https://nuestrario.com.ar/opinar/?p="+b.pedido+"&t=ejemplo"}),{headers:{"Content-Type":"application/json"}});
 if(b&&b.op==="dolar")return new Response(JSON.stringify({dolar:{valor:1764.05,tipo:"cripto",fecha:new Date().toISOString()}}),{headers:{"Content-Type":"application/json"}});
 if(b&&b.op==="despachar"){const pd=E.pedidos&&E.pedidos[b.id];if(pd){pd.despachado=new Date().toISOString().slice(0,10);pd.seguimiento=b.seguimiento}return new Response(JSON.stringify({ok:true,mail:!!b.avisar}),{headers:{"Content-Type":"application/json"}})}
 if(b&&b.op==="comprobante")return new Response(JSON.stringify({tipo:"image/jpeg",data:COMP}),{headers:{"Content-Type":"application/json"}});
 if(b&&b.op==="aprobado"){const pd=E.pedidos[b.id];if(pd&&E.publico)for(const k of ["kit","album"])if(E.publico[k]!=null)E.publico[k]=Math.max(0,E.publico[k]-(pd.items[k]||0));if(pd)pd.avisadoAprobado=new Date().toISOString();return new Response(JSON.stringify({ok:true,mail:true}),{headers:{"Content-Type":"application/json"}})}
 if(b&&b.op==="pedirOtro"){const pd=E.pedidos[b.id];if(pd){pd.estado="otro";pd.pedidoOtro=new Date().toISOString()}return new Response(JSON.stringify({ok:true,mail:true}),{headers:{"Content-Type":"application/json"}})}
 if(b&&b.op==="responder"){const c=E.consultas[b.id];if(c)c.respuestas=[...(c.respuestas||[]),{texto:b.texto,fecha:new Date().toISOString()}];return new Response(JSON.stringify({ok:true}),{headers:{"Content-Type":"application/json"}})}
 if(b&&b.op==="ajustes")Object.assign(E.cfg,b.data);
 if(b&&b.op==="publicar")E.publico={...b.web,umbral:b.umbral,fecha:new Date().toISOString()};
 return new Response(JSON.stringify(est()),{headers:{"Content-Type":"application/json"}})};}
</script>''' % (json.dumps(estado, ensure_ascii=False), __import__('base64').b64encode(open(os.path.join(os.path.dirname(os.path.abspath(__file__)),'comprobante-ejemplo.jpg'),'rb').read()).decode())
meta='\n<meta name="claude:search" content="Vista previa del panel privado de una marca de kits de estampas. La pantalla de inicio es un fondo sereno de estudio con una esfera de partículas en bandas que se llena de luz cálida a medida que se acerca la meta de compras del mes. Debajo hay un menú para ventas, gastos, inventario y precios, con datos de ejemplo.">'
i=s.index('</title>')+len('</title>')
s=s[:i]+meta+mock+s[i:]
s=s.replace('<div class="toast" id="toast" role="status"></div>','<div class="toast" id="toast" role="status"></div>\n<p style="position:fixed;left:12px;bottom:8px;z-index:9;margin:0;font:11px \'Courier Prime\',monospace;opacity:.5;pointer-events:none">Vista previa · datos de ejemplo</p>',1)
open(os.path.join(OUT,'index.html'),'w').write(s)
print("ok", len(s))
