// Opcional. Cargar después de nuestrario.js, con defer y en orden.
(()=>{
 const ui=window.NuestrarioUI;if(!ui)return;
 const pick=s=>document.querySelector(s);
 ['#kit .inf h2','#album .inf h2',null,'#nosotros h2','#contacto h2'].forEach((selector,i)=>{
  if(!selector)return;
  const el=pick(selector);if(!el||el.parentNode.querySelector('.nu-marca'))return;
  const mark=document.createElement('span');mark.className='nu-marca';mark.setAttribute('aria-hidden','true');
  mark.style.cssText='display:block;color:var(--soft,#526260);line-height:1;margin-bottom:12px';
  mark.innerHTML=ui.code(1,i+1);el.before(mark)
 });
 function put(el,key,size){
  if(!el||el.querySelector('.nu-icon'))return;
  const box=document.createElement('span');box.setAttribute('aria-hidden','true');box.style.cssText='display:inline-flex;align-items:center;vertical-align:middle;flex:none;margin-inline-end:8px';
  box.innerHTML=ui.icon(key,size);const svg=box.firstChild;
  svg.style.cssText='width:'+size+'px;height:'+size+'px;stroke-width:1.65;fill:none;stroke:currentColor';
  const old=el.querySelector(':scope > svg');
  if(old)old.replaceWith(box);else el.prepend(box)
 }
 document.querySelectorAll('.prod .ben li').forEach(el=>{if(/envío/i.test(el.textContent))put(el,'envios',23)});
 document.querySelectorAll('#kit details li').forEach(el=>{
  const text=el.textContent.toLowerCase();
  for(const k of ['troqueladora','pinza','cinta'])if(text.includes(k))put(el,k,28)
 });
 put(pick('#probarBtn'),'estampa',23);
 put(pick('#t-envios'),'envios',30);
})();
