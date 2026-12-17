/* Nuestrario · 02 y 03. Script clásico, sin dependencias. */
(()=>{
'use strict';
if(window.NuestrarioUI)return;
const base=new URL('assets/',document.currentScript.src);
const calm=matchMedia('(prefers-reduced-motion: reduce)');
const ink='#526260';
const icons={
 troqueladora:'M5 40 Q4 37 8 36 L55 36 Q59 36 59 40 L59 48 Q59 52 55 52 H8 Q5 52 5 48 Z M10 36 V28 H26 V36 M12 28 Q6 24 11 19 L40 6 Q44 4 47 8 L50 14 Q51 17 47 19 L19 31 Q14 32 12 28 M16 23 a2 2 0 1 0 .1 0 M31 34 L55 28 M10 46 L51 45.5',
 pinza:'M6 54 L15 39 Q16 37 19 34 L51 6 Q54 4 57 8 Q60 11 57 14 L25 42 L11 57 M6 54 L22 36 L54 9 M13 48 L8 57 M38 26 L43 22 M41 27 L46 23',
 cinta:'M5 49 L15 29 Q23 15 40 11 C57 7 64 26 54 36 Q44 47 16 51 L8 54 Z M15 30 L21 47 M9 44 L13 50 M31 22 a10 10 0 1 0 18 8 a10 10 0 1 0 -18 -8 M36 25 a4 4 0 1 0 8 2 a4 4 0 1 0 -8 -2 M22 34 a5 5 0 1 0 10 0 a5 5 0 1 0 -10 0 M11 48 L27 40 L44 36',
 album:'M32 16 Q20 10 6 13 L6 48 Q19 45 32 52 Q44 45 58 48 L58 13 Q46 10 32 16 L32 52 M3 17 L3 52 Q21 49 32 55 Q43 49 61 52 V17 M12 20 L24 21 L24 35 L12 34 Z M38 22 L52 20 M38 28 L52 26 M38 34 L48 32 M13 40 L22 41',
 estampa:'M12 8 h5 q3 6 6 0 h6 q3 6 6 0 h6 q3 6 6 0 h5 v6 q-6 3 0 6 v6 q-6 3 0 6 v6 q-6 3 0 6 v6 q-6 3 0 6 H47 q-3 -6 -6 0 h-6 q-3 -6 -6 0 h-6 q-3 -6 -6 0 H12 v-6 q6 -3 0 -6 v-6 q6 -3 0 -6 v-6 q6 -3 0 -6 v-6 q6 -3 0 -6 Z M19 16 H45 V48 H19 Z M19 41 L29 29 L39 43 M34 36 L39 31 L45 38 M34 23 a3 3 0 1 0 6 0 a3 3 0 1 0 -6 0',
 envios:'M8 40 H34 V15 H7 M34 23 H48 L58 34 V43 H52 M41 43 H23 M12 43 H7 M13 44 a5 5 0 1 0 10 0 a5 5 0 1 0 -10 0 M42 44 a5 5 0 1 0 10 0 a5 5 0 1 0 -10 0 M40 24 V34 H57 M3 23 H19 M7 29 H25 M4 35 H13',
 pago:'M11 19 L49 12 Q54 11 55 16 L59 40 Q60 44 55 45 L14 52 Q9 53 8 47 L4 25 Q3 20 11 19 Z M6 27 L55 18 M6 32 L56 23 M14 39 L23 37 L24 43 L15 44 Z M32 41 L47 38 M31 37 L40 35',
 carrito:'M12 20 L52 20 L56 53 Q56 56 52 56 H11 Q8 56 8 53 Z M22 25 C19 1 45 1 42 25 M14 50 L49 51 M25 36 Q28 30 41 34 L27 42 Q20 37 39 32 Q44 42 23 40 L37 31 L31 43',
 contacto:'M7 15 L57 15 Q60 15 60 18 L60 48 Q60 50 57 50 H7 Q4 50 4 47 V18 Q4 15 7 15 M5 17 L30 36 Q32 38 35 36 L59 17 M5 49 L24 32 M59 49 L41 32 M13 20 L26 30',
 regalo:'M10 29 V54 H54 V29 M6 19 H58 V29 H6 Z M28 20 V54 M36 54 V20 M32 19 C7 19 13 1 24 9 Q29 12 32 19 C56 19 51 1 40 9 Q35 12 32 19 M31 20 L20 35 M33 20 L44 35'
};
function icon(key,size=36){
 if(!Object.hasOwn(icons,key))return '';
 return `<svg class="nu-icon" width="${+size}" height="${+size}" viewBox="0 0 64 64" fill="none" stroke="currentColor" stroke-width="1.45" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path pathLength="100" d="${icons[key]}"/><path pathLength="100" opacity=".34" stroke-width=".75" transform="rotate(1.7 32 32) translate(.65 -.25)" d="${icons[key]}"/></svg>`
}
const dots=[[[5,5]],[[2,5],[8,5]],[[5,2],[2,8],[8,8]],[[2,2],[2,8],[8,2],[8,8]],[[5,0],[2,5],[8,5],[0,10],[10,10]]];
function code(row,col){
 const n=Math.max(1,Math.min(+col||1,5)),w=18+n*4;
 return `<svg class="nu-code" aria-hidden="true" width="${w}" height="16" viewBox="0 0 ${w} 16" fill="currentColor">${(dots[row-1]||dots[0]).map(([x,y])=>`<circle cx="${x+2}" cy="${y+3}" r="1.55"/>`).join('')}${Array.from({length:n},(_,i)=>`<rect x="${17+i*4}" y="3" width="2.2" height="10" rx="1"/>`).join('')}</svg>`
}
function decorate(root=document){
 root.querySelectorAll('[data-nu-icon]').forEach(el=>el.innerHTML=icon(el.dataset.nuIcon,el.dataset.size||36));
 root.querySelectorAll('[data-nu-code]').forEach(el=>el.innerHTML=code(...el.dataset.nuCode.split(',')))
}
const css=document.createElement('style');
css.textContent=`.nu-icon,.nu-code{vertical-align:middle;display:inline-block;flex:none}.nu-icon path{stroke-dasharray:101 101}
@media(prefers-reduced-motion:no-preference){:is(.nu-icon,button,a,[data-nu-icon]):is(:hover,:focus-visible) .nu-icon path,.nu-icon:hover path{animation:nu-draw .82s ease-out both}.nu-icon:hover path+path{animation-delay:.1s}@keyframes nu-draw{from{stroke-dashoffset:101}to{stroke-dashoffset:0}}}`;
document.head.append(css);
// Coordenadas sobre la fotografía cuadrada en unidades de 400.
const items=[
 ['chocolinas','Chocolinas',88,203,48,-6,'La primera chocotorta que hice sola.'],
 ['playadito','Playadito',174,273,74,4,'El primer mate en el depto nuevo.'],
 ['enemigo','El Enemigo',184,149,69,-3,'El vino que guardamos hasta que llegó la mesa.'],
 ['havanna','Havanna',126,171,83,6,'El último alfajor de la vuelta.'],
 ['virginia','La Virginia',305,194,58,-5,'En casa de la abuela, siempre a las cinco.']
];
function die(w){
 const h=w*25/21,r=w/37,p=new Path2D();p.moveTo(-w/2,-h/2);
 for(let side=0;side<4;side++){
  const l=side%2?h:w,n=side%2?12:10,a=side*Math.PI/2;
  for(let k=0;k<n;k++){
   const s=(k+.5)*l/n-l/2;
   p.arc([s,w/2,-s,-w/2][side],[-h/2,s,h/2,-s][side],r,a+Math.PI,a,true)
  }
  p.lineTo([w/2,w/2,-w/2,-w/2][side],[-h/2,h/2,h/2,-h/2][side])
 }
 p.closePath();return p
}
const smooth=x=>(x=Math.min(1,Math.max(0,x)),x*x*(3-2*x));
function draw(ctx,img,i,x,y,width,progress,full,dim){
 const [id,,cx,cy,w,angle]=items[i],p=smooth(progress/.75),q=smooth((progress-.25)/.75);
 ctx.save();ctx.translate(x,y);ctx.rotate(angle*(1-p)*Math.PI/180);
 const z=width/w*(1-p)+full/400*p+.1*Math.sin(Math.PI*p);
 ctx.scale(z,z);ctx.globalAlpha=dim;ctx.imageSmoothingQuality='high';
 const cut=die(w),src=()=>ctx.drawImage(img,-cx,-cy,400,400);
 if(q>0){
  ctx.save();
  if(i===2){
   const path=new Path2D('M81 122 L112 67 L284 68 L315 122 L312 284 L282 340 L113 340 L81 286 Z');
   ctx.translate(-cx,-cy);ctx.clip(path);ctx.translate(cx,cy)
  }
  // Revelado progresivo, sin deformar la foto.
  const R=({chocolinas:325,playadito:303,enemigo:243,havanna:244,virginia:315})[id];
  const radius=q*R;
  ctx.beginPath();ctx.arc(0,0,radius,0,Math.PI*2);ctx.clip();src();
  const grad=ctx.createRadialGradient(0,0,Math.max(0,radius-66),0,0,radius+.01);
  grad.addColorStop(0,'rgba(255,255,255,0)');grad.addColorStop(1,'white');
  ctx.fillStyle=grad;ctx.globalAlpha=dim*(1-smooth((q-.83)/.17));ctx.fillRect(-400,-400,800,800);
  ctx.restore()
 }
 ctx.save();ctx.shadowColor='rgba(38,42,36,'+(.26-.21*q)+')';ctx.shadowBlur=(5+11*Math.sin(p*Math.PI))*ctx.canvas.width/ctx.canvas.clientWidth;
 ctx.shadowOffsetY=(2+5*Math.sin(Math.PI*p))*ctx.canvas.width/ctx.canvas.clientWidth;ctx.fillStyle='#fffcf3';ctx.fill(cut);ctx.restore();
 ctx.save();ctx.clip(cut);src();ctx.restore();
 ctx.lineWidth=.85/z;ctx.strokeStyle='rgba(255,253,244,'+(.38+.48*q)+')';ctx.stroke(cut);
 ctx.restore()
}
const style=`
:host{color:#4f605b;font-family:Raleway,'Helvetica Neue',Arial,sans-serif}
*{box-sizing:border-box}
dialog{margin:auto;padding:0;border:0;border-radius:22px;background:white;color:inherit;width:min(1100px,96vw);max-width:96vw;max-height:96dvh;overscroll-behavior:contain;box-shadow:0 20px 90px #12352b22}
dialog::backdrop{background:#172e2b70;backdrop-filter:blur(5px)}
button{border:0;background:none;cursor:pointer;color:inherit;font:inherit;padding:0;touch-action:manipulation}
button:focus-visible{outline:2px solid #21805e;outline-offset:3px;border-radius:6px}
header,footer{display:flex;align-items:center;justify-content:space-between;padding:12px clamp(16px,4vw,46px);gap:8px}
header{border-bottom:1px solid #5262601a}
footer{border-top:1px solid #5262601a}
header span,footer button,small{font:12px/1.5 'Courier New',monospace;letter-spacing:.04em}
header span{display:flex;gap:16px;align-items:center}
.close{width:42px;height:42px;font-size:29px;font-weight:200}
main{text-align:center;padding:clamp(20px,4vh,42px) 0 21px}
h2{font-size:clamp(27px,4vw,43px);font-weight:300;letter-spacing:-.035em;margin:0 0 10px}
small{display:block;color:#63736f;min-height:22px;padding:0 12px}
.stage{position:relative;height:clamp(310px,47vh,500px);overflow:hidden}
canvas{display:block;width:100%;height:100%;pointer-events:none}
.hit{position:absolute;transform:translate(-50%,-50%);display:grid;justify-items:center;align-items:end;padding-bottom:4px}
.hit svg{opacity:.78}
.hit:hover svg,.hit:focus-visible svg{color:#128160;opacity:1}
.msg{font:italic clamp(18px,2.2vw,25px)/1.3 Georgia,serif;padding:0 17px;min-height:2.65em;display:grid;place-items:center;text-wrap:balance}
.back{color:#167453;min-height:44px}
footer button:last-child{background:#526260;color:white;border-radius:3px;min-height:42px;padding:0 17px}
@media(max-width:600px){.stage{height:clamp(320px,46svh,435px)}header span,footer button,small{font-size:11px}header,footer{padding-block:7px}main{padding:21px 0 9px}.msg{margin-top:5px}}
`;
class Origins extends HTMLElement{
 constructor(){
  super();let root=this.attachShadow({mode:'open'});
  root.innerHTML=`<style>${style}</style><dialog aria-labelledby="heading"><header><span>${code(1,3)} nuestrario</span><button type="button" class="close" aria-label="Cerrar">×</button></header>
  <main><h2 id="heading">¿De dónde salió?</h2><small></small>
  <div class="stage"><canvas aria-hidden="true"></canvas>${items.map((v,i)=>`<button class="hit" type="button" aria-label="Descubrir estampa ${i+1}">${code(2,i+1)}</button>`).join('')}</div>
  <div class="msg" aria-live="polite"></div></main><footer><button type="button" class="back">← Volver</button><button type="button" class="kit">Ver el kit ↗</button></footer></dialog>`;
  const $=s=>root.querySelector(s),dialog=this.dialog=$('dialog'),canvas=$('canvas'),ctx=canvas.getContext('2d'),buttons=[...root.querySelectorAll('.hit')];
  let active=-1,goal=0,t=0,last=0,frame=0,W,H,S,coords=[],pinned=false,hover=-1,timer,loaded=false;
  const imgs=items.map(()=>new Image());
  const hint=()=>matchMedia('(hover:hover)').matches?'Pasá el cursor por una estampa o hacé clic.':'Tocá una estampa para descubrirla.';
  function render(){
   if(!W||!dialog.open)return;
   ctx.clearRect(0,0,W,H);
   const a=smooth(t/.75);
   function paint(i){
    const [x,y]=coords[i],picked=active===i,m=picked?a:0;
    const [id,,cx,cy]=items[i];
    const [ox,oy,bw,bh]=[[200,202,380,120],[200,200,185,400],[198,204,240,277],[183,195,269,215],[200,195,380,170]][i];
    const size=Math.min(W*.86/bw,H*.87/bh,2.05);
    if(imgs[i].naturalWidth&&imgs[i].complete)draw(ctx,imgs[i],i,x+(W/2+(cx-ox)*size-x)*m,y+(H/2+(cy-oy)*size-y)*m,S,picked?t:0,size*400,picked?1:1-smooth(t/.36))
   }
   items.forEach((_,i)=>{if(i!==active)paint(i);buttons[i].style.opacity=1-smooth(t/.32)});
   if(active>=0)paint(active)
  }
  function resize(){
   W=canvas.clientWidth;H=canvas.clientHeight;if(!W)return;
   const d=Math.min(devicePixelRatio||1,2.5);
   canvas.width=W*d;canvas.height=H*d;ctx.setTransform(d,0,0,d,0,0);
   const small=W<640;S=small?Math.min(W*.191,H*.212):Math.min(W*.105,H*.37);
   coords=items.map((_,i)=>small?[W*(i<3?.206+.294*i:.353+.294*(i-3)),H*(i<3?.239:.698)]:[W*(.14+.18*i),H*.46]);
   buttons.forEach((b,i)=>{const [x,y]=coords[i];Object.assign(b.style,{left:x+'px',top:y+15+'px',width:S*1.32+'px',height:S*1.32+51+'px'})});
   render()
  }
  function labels(){
   const seen=goal===1;
   $('small').textContent=seen?items[active][1]:hint();
   $('.msg').textContent=seen&&!thisEl.hasAttribute('sin-notas')?'“'+items[active][6]+'”':'';
   $('.back').textContent=seen?'← Ver las cinco':'← Volver';
   buttons.forEach((b,i)=>{b.disabled=seen&&i!==active;b.style.pointerEvents=seen&&pinned?'none':'auto';b.setAttribute('aria-pressed',String(seen&&i===active))})
  }
  const thisEl=this;
  function tick(now){
   frame=0;const dt=last?Math.min(60,now-last):16;last=now;
   t=calm.matches?goal:Math.min(1,Math.max(0,t+(goal?dt/1050:-dt/690)));
   if(!t&&!goal)active=-1;
   render();if(t!==goal)frame=requestAnimationFrame(tick);else last=0
  }
  function go(v){goal=v;labels();if(!frame)frame=requestAnimationFrame(tick)}
  function reset(){clearTimeout(timer);pinned=false;hover=-1;go(0)}
  function show(i,lock){
   if(!loaded)return; if(active!==-1&&active!==i){if(goal)return;t=0}
   active=i;pinned=lock;go(1)
  }
  buttons.forEach((b,i)=>{
   b.onpointerenter=e=>{if(e.pointerType!=='mouse'||pinned||goal)return;hover=i;clearTimeout(timer);timer=setTimeout(()=>{if(hover===i&&!pinned)show(i,false)},230)};
   b.onpointerleave=()=>{if(hover===i){hover=-1;clearTimeout(timer);if(!pinned&&active===i)reset()}};
   b.onclick=e=>{e.stopPropagation();clearTimeout(timer);if(pinned)reset();else show(i,true)}
  });
  $('.stage').onclick=()=>{if(goal)reset()};
  $('.back').onclick=()=>goal?reset():dialog.close();
  $('.close').onclick=()=>dialog.close();
  $('.kit').onclick=()=>{dialog.close();document.querySelector('#kit')?.scrollIntoView({behavior:calm.matches?'instant':'smooth'})};
  dialog.onclick=e=>{if(e.target===dialog)dialog.close()};
  dialog.onclose=()=>{clearTimeout(timer);cancelAnimationFrame(frame);frame=last=t=goal=0;hover=active=-1;pinned=false;labels();document.documentElement.style.overflow=this.prior};
  this.show=async()=>{
   if(dialog.open)return;
   this.prior=document.documentElement.style.overflow;document.documentElement.style.overflow='hidden';dialog.showModal();labels();resize();
   if(!loaded){
    $('small').textContent='Preparando las estampas…';
    try{await Promise.all(imgs.map((img,i)=>{img.src=new URL(items[i][0]+'.jpg',base);return img.decode()}));loaded=true;labels();resize()}
    catch{$('small').textContent='No se pudieron cargar las fotos. Cerrá y volvé a intentar.'}
   }
  };
  this.obs=new ResizeObserver(resize);this.canvas=canvas
 }
 connectedCallback(){this.obs.observe(this.canvas)}
 disconnectedCallback(){this.obs.disconnect();if(this.dialog.open)this.dialog.close()}
}
customElements.define('nu-origenes',Origins);
function open(){
 let el=document.querySelector('nu-origenes');
 if(!el){el=document.createElement('nu-origenes');document.body.append(el)}
 return el.show()
}
async function fly(from,to=document.querySelector('#cartBtn'),key='estampa'){
 if(!from||!to||calm.matches||!from.animate)return;
 const a=from.getBoundingClientRect(),b=to.getBoundingClientRect();
 if(!a.width||!b.width)return;
 const s=document.createElement('span');
 s.setAttribute('aria-hidden','true');s.innerHTML=icon(key,24);
 s.style.cssText='position:fixed;pointer-events:none;z-index:2147483646;display:grid;place-items:center;width:34px;height:40px;top:0;left:0;background:#278560;color:white;';
 s.style.clipPath=polygon();document.body.append(s);
 const x=a.left+a.width/2-17,y=a.top+a.height/2-20,u=b.left+b.width/2-17,v=b.top+b.height/2-20;
 const pose=(X,Y,z,r)=>'translate('+X+'px,'+Y+'px) rotate('+r+'deg) scale('+z+')';
 try{await s.animate([{transform:pose(x,y,.65,0)},{transform:pose(x+6,y-28,1.15,-9),offset:.24},{transform:pose(x+.62*(u-x)+24,y+.66*(v-y)-32,.92,8),offset:.65},{transform:pose(u,v,.4,-7),opacity:.88}],{duration:560,easing:'cubic-bezier(.28,.58,.49,1)'}).finished;
 to.animate([{scale:'1'},{scale:'1.12'},{scale:'1'}],{duration:230})}finally{s.remove()}
}
function polygon(){
 let pts=[];for(let i=0;i<4;i++){let n=i%2?10:8;for(let j=0;j<n;j++)for(let [a,b] of [[0,0],[.25,0],[.5,4],[.75,0]]){
 let x=100*(j+a)/n;pts.push([x,100-b,100-x,b][i]+'% '+[b,x,100-b,100-x][i]+'%')}}
 return 'polygon('+pts.join(',')+')'
}
window.NuestrarioUI={open,fly,icon,code,decorate,icons:Object.keys(icons)};
document.addEventListener('click',e=>{if(e.target.closest('[data-nu-open]')){e.preventDefault();open()}});
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',()=>decorate());else decorate()
})();
