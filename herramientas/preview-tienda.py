# Arma la vista previa de la tienda para un artifact de Claude: el index real + precios/stock simulados.
# Uso: python3 herramientas/preview-tienda.py SALIDA/   → publicar SALIDA/index.html (las imágenes f/ ya están en el artifact)
import os, sys
R=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..'); OUT=sys.argv[1] if len(sys.argv)>1 else 'preview'
os.makedirs(OUT,exist_ok=True)
MOCK="<script>/* VISTA PREVIA en Claude: simula precios y stock, porque acá no hay servidor */{const f0=window.fetch;window.fetch=(u,o)=>{if(String(u).startsWith('/api/checkout')&&(!o||!o.method||o.method==='GET'))return Promise.resolve(new Response(JSON.stringify({precios:{kit:34800,album:13500,combo:45000},stock:{kit:50,album:50,umbral:10}}),{headers:{'Content-Type':'application/json'}}));return f0(u,o)}}</script>"
s=open(os.path.join(R,'index.html')).read()
open(os.path.join(OUT,'index.html'),'w').write(s.replace('<title>Nuestrario</title>','<title>Nuestrario</title>'+MOCK,1))
print('ok')
