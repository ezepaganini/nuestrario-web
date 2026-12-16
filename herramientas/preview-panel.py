# Arma la vista previa del panel para un artifact de Claude (datos de ejemplo, sin servidor).
# Uso: python3 herramientas/preview-panel.py SALIDA/   → después copiar panel/chico-*.webp, isotipo-h.webp, favicon.png, apple-touch-icon.png a SALIDA/
import json, os, sys
R=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..'); OUT=sys.argv[1] if len(sys.argv)>1 else 'preview-panel'
os.makedirs(OUT,exist_ok=True)
s=open(os.path.join(R,'panel/index.html')).read()
s=s.replace('href="/favicon.png"','href="favicon.png"').replace('href="/apple-touch-icon.png"','href="apple-touch-icon.png"').replace('src="/isotipo-h.webp"','src="isotipo-h.webp"')
s=s.replace('<link rel="manifest" href="/panel/manifest.webmanifest">\n','')
dias=[1,2,2,3,5,6,6,7,8,9,9,10,10,11,12,12,13,13,14,14,15,15]
ventas={}
for i,d in enumerate(dias):
    ventas[f"s{i}"]={"fecha":f"2026-12-{d:02d}","producto":"Kit" if i%3 else "Álbum","cantidad":1,"precio":34800 if i%3 else 13500,"total":34800 if i%3 else 13500,"comision":1496,"neto":33304,"medio":"Mercado Pago","pedido":f"P{i}","creado":f"2026-12-{d:02d}T1{d%10}:00:00.000Z"}
for i,(m,n) in enumerate([("2026-07",9),("2026-08",14),("2026-09",19),("2026-10",27),("2026-11",33)]):
    for k in range(n):
        ventas[f"h{i}-{k}"]={"fecha":f"{m}-{(k%27)+1:02d}","producto":"Kit","cantidad":1,"precio":34800,"total":34800,"comision":1496,"neto":33304,"medio":"Mercado Pago","pedido":f"H{i}{k}","creado":f"{m}-01T10:00:00.000Z"}
estado={"cfg":{"precios":{"Kit":34800,"Álbum":13500},"comisiones":[{"medio":"Mercado Pago","pct":0.043},{"medio":"MP 3 cuotas sin interés","pct":0.1699},{"medio":"Transferencia","pct":0},{"medio":"Efectivo","pct":0}],"socios":[{"nombre":"Ezequiel","pct":0.5},{"nombre":"Mateo","pct":0.5}],"tipos":[{"nombre":"Producción","clase":"Variable"},{"nombre":"Packaging","clase":"Variable"},{"nombre":"Envíos","clase":"Variable"},{"nombre":"Publicidad","clase":"Variable"},{"nombre":"Otros","clase":"Variable"},{"nombre":"Netlify","clase":"Fijo"},{"nombre":"Monotributo","clase":"Fijo"},{"nombre":"Dominio","clase":"Fijo"},{"nombre":"Herramientas","clase":"Fijo"}],"umbral":10,"meta":40},
 "ventas":ventas,"gastos":{"g1":{"fecha":"2026-12-14","concepto":"Plan Personal de Netlify","tipo":"Netlify","clase":"Fijo","monto":16163.09,"notas":"","creado":"2026-12-14T12:00:00Z"}},
 "fijos":{"netlify":{"concepto":"Netlify","para":"Página web","frecuencia":"Mensual","monto":16163.09,"proximo":"2027-01-14","estado":"Activo","tipo":"Netlify"}},
 "movs":{"m1":{"fecha":"2026-12-10","producto":"Kit","tipo":"Ingreso","cantidad":200,"notas":"","creado":"2026-12-10T10:00:00Z"},"m2":{"fecha":"2026-12-10","producto":"Álbum","tipo":"Ingreso","cantidad":60,"notas":"","creado":"2026-12-10T10:00:00Z"}},
 "pedidos":{},"publico":{"kit":50,"album":30,"umbral":10,"fecha":"2026-12-15T12:00:00Z"}}
mock='''<script>/* VISTA PREVIA en Claude: datos de ejemplo, nada se guarda en el panel real */
{const E=%s;const lista=c=>Object.entries(E[c]||{}).map(([id,d])=>({id,...d}));
const est=()=>({cfg:E.cfg,publico:E.publico,ventas:lista("ventas"),gastos:lista("gastos"),fijos:lista("fijos"),movs:lista("movs"),pedidos:lista("pedidos")});
try{localStorage.setItem("nuestrario-panel","vista-previa")}catch(e){}
const f0=window.fetch;window.fetch=async(u,o)=>{if(!String(u).startsWith("/api/panel"))return f0(u,o);
 const b=o&&o.body?JSON.parse(o.body):null;
 if(b&&b.op==="entrar")return new Response(JSON.stringify({token:"vista-previa"}),{headers:{"Content-Type":"application/json"}});
 if(b&&(b.op==="guardar"||b.op==="borrar")){E[b.col]=E[b.col]||{};const id=b.id||Date.now().toString(36);if(b.op==="borrar")delete E[b.col][id];else E[b.col][id]=b.data}
 if(b&&b.op==="ajustes")Object.assign(E.cfg,b.data);
 if(b&&b.op==="publicar")E.publico={...b.web,umbral:b.umbral,fecha:new Date().toISOString()};
 return new Response(JSON.stringify(est()),{headers:{"Content-Type":"application/json"}})};}
</script>''' % json.dumps(estado, ensure_ascii=False)
meta='\n<meta name="claude:search" content="Vista previa del panel privado de una marca de kits de estampas. La pantalla de inicio es un fondo sereno de estudio con una esfera de partículas en bandas que se llena de luz cálida a medida que se acerca la meta de compras del mes. Debajo hay un menú para ventas, gastos, inventario y precios, con datos de ejemplo.">'
i=s.index('</title>')+len('</title>')
s=s[:i]+meta+mock+s[i:]
s=s.replace('<div class="toast" id="toast" role="status"></div>','<div class="toast" id="toast" role="status"></div>\n<p style="position:fixed;left:12px;bottom:8px;z-index:9;margin:0;font:11px \'Courier Prime\',monospace;opacity:.5;pointer-events:none">Vista previa · datos de ejemplo</p>',1)
open(os.path.join(OUT,'index.html'),'w').write(s)
print("ok", len(s))
