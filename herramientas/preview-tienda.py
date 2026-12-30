# Arma la vista previa de la tienda para un artifact de Claude: el index real + precios/stock simulados.
# Uso: python3 herramientas/preview-tienda.py SALIDA/   → publicar SALIDA/index.html (las imágenes f/ ya están en el artifact)
import os, sys
R=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..'); OUT=sys.argv[1] if len(sys.argv)>1 else 'preview'
os.makedirs(OUT,exist_ok=True)
MOCK="<script>/* VISTA PREVIA en Claude: simula precios y stock, porque acá no hay servidor */{const f0=window.fetch;window.fetch=(u,o)=>{if(String(u).startsWith('/api/checkout')&&(!o||!o.method||o.method==='GET'))return Promise.resolve(new Response(JSON.stringify({precios:{kit:39800,album:28200,combo:55400},stock:{kit:50,album:50,umbral:10},whatsapp:'5490000000000'}),{headers:{'Content-Type':'application/json'}}));if(String(u).startsWith('/api/carrito'))return Promise.resolve(new Response(JSON.stringify({ok:true}),{headers:{'Content-Type':'application/json'}}));if(String(u).startsWith('/api/transferencia'))return Promise.resolve(new Response(JSON.stringify({ok:true}),{headers:{'Content-Type':'application/json'}}));if(String(u).startsWith('/api/opinion?lista'))return Promise.resolve(new Response(JSON.stringify({cantidad:3,promedio:4.7,items:[{estrellas:5,texto:\"Me encantó armarlo con mi hija. Ya cortamos los envoltorios de todos los alfajores del viaje.\",nombre:\"Laura\",lugar:\"Córdoba\",productos:[\"Kit de scrapbooking\",\"Nuestrario\"],cuando:\"diciembre 2026\",respuesta:\"\"},{estrellas:4,texto:\"La troqueladora corta perfecto. La cinta podría venir con un poco más.\",nombre:\"Martín\",lugar:\"Rosario\",productos:[\"Kit de scrapbooking\"],cuando:\"diciembre 2026\",respuesta:\"¡Gracias, Martín! Tomamos nota de la cinta.\"},{estrellas:5,texto:\"\",nombre:\"Sofi\",lugar:\"CABA\",productos:[\"Nuestrario\"],cuando:\"diciembre 2026\",respuesta:\"\"}]}),{headers:{'Content-Type':'application/json'}}));return f0(u,o)}}</script>"
s=open(os.path.join(R,'index.html')).read()
import re
assert re.search(r'</title>',s), 'falta <title>'
open(os.path.join(OUT,'index.html'),'w').write(re.sub(r'(</title>)',lambda m:m.group(1)+MOCK,s,count=1))
print('ok')
