(function(){
  var b=document.querySelector('button[onclick="later(abrirPrecios)"]');
  if(b){var n=document.createElement("button");n.className="btn sm ghost";n.style.marginTop="8px";n.textContent="Logo y favicon de la web";n.onclick=function(){later(abrirMarca)};b.insertAdjacentElement("afterend",n)}
})();

let MK={a:{},logo:null,fav:null};
const marcaUrl=p=>p?SB_URL+"/storage/v1/object/public/marca/"+encodeURIComponent(p):"";
const toBlob=(c,t,q)=>new Promise(r=>c.toBlob(r,t,q));
const kb=b=>Math.max(1,Math.round(b.size/1024))+" KB";
function cargaImg(f){return new Promise((ok,no)=>{const i=new Image(),u=URL.createObjectURL(f);
  i.onload=()=>{URL.revokeObjectURL(u);ok(i)};i.onerror=()=>{URL.revokeObjectURL(u);no(new Error("Imagen no válida"))};i.src=u})}
async function comprimirLogo(f){
  const img=await cargaImg(f),MAX=40*1024;let w=Math.min(img.width,520),best=null;
  while(w>=140){
    const h=Math.round(img.height*w/img.width),c=document.createElement("canvas");
    c.width=w;c.height=h;c.getContext("2d").drawImage(img,0,0,w,h);
    for(const q of [.88,.78,.68]){
      const b=await toBlob(c,"image/webp",q);if(!b)continue;best=b;
      if(b.size<=MAX)return b;if(b.type!=="image/webp")break;
    }
    w=Math.round(w*.85);
  }
  return best;
}
async function comprimirFav(f){
  const img=await cargaImg(f),L=180,c=document.createElement("canvas");c.width=c.height=L;
  const l=Math.min(img.width,img.height);
  c.getContext("2d").drawImage(img,(img.width-l)/2,(img.height-l)/2,l,l,0,0,L,L);
  return toBlob(c,"image/png");
}
function mkPinta(){
  const p=(id,blob,path,bg)=>{const el=$(id);if(!el)return;
    const src=blob?URL.createObjectURL(blob):marcaUrl(path);
    el.innerHTML=src?`<img alt="" src="${src}" style="object-fit:contain;padding:8px">`:"Sin imagen (se usa la de GitHub)";
    el.style.background=bg};
  p("#mkLogo",MK.logo,MK.a.logo,"#12301f");p("#mkFav",MK.fav,MK.a.favicon,"#fff");
  $("#mkLogoI").textContent=MK.logo?"Nuevo: "+kb(MK.logo):"";$("#mkFavI").textContent=MK.fav?"Nuevo: "+kb(MK.fav):"";
}
async function mkElegir(inp,tipo){
  const f=inp.files&&inp.files[0];if(!f)return;
  try{if(tipo==="logo")MK.logo=await comprimirLogo(f);else MK.fav=await comprimirFav(f);mkPinta()}
  catch(e){toast(e.message||"No se pudo leer la imagen")}
  inp.value="";
}
async function abrirMarca(){
  const {data}=await sb.from("ajustes_web").select("logo,favicon,v").eq("id",1).maybeSingle();
  MK={a:data||{},logo:null,fav:null};
  abrir(`<div class="sh"><h3>Logo y favicon</h3><button class="ico" onclick="cerrar()">&#10005;</button></div>
  <label class="l">Logo de la web de reservas</label>
  <div class="tn-foto" id="mkLogo" style="height:110px"></div><div class="sum" id="mkLogoI"></div>
  <label class="btn xs ghost" style="display:block;text-align:center;margin-bottom:16px">Elegir logo<input type="file" accept="image/*" style="display:none" onchange="mkElegir(this,'logo')"></label>
  <label class="l">Favicon (isotipo)</label>
  <div class="tn-foto" id="mkFav" style="height:110px"></div><div class="sum" id="mkFavI"></div>
  <label class="btn xs ghost" style="display:block;text-align:center;margin-bottom:16px">Elegir favicon<input type="file" accept="image/*" style="display:none" onchange="mkElegir(this,'fav')"></label>
  <div class="sum">Se comprimen solos antes de subir. El favicon se recorta cuadrado al centro.</div>
  <button class="btn" id="mkOk" style="margin-bottom:0" onclick="guardarMarca()">Guardar y publicar</button>`);
  mkPinta();
}
async function guardarMarca(){
  if(!MK.logo&&!MK.fav)return toast("Elige al menos una imagen");
  const b=$("#mkOk");b.disabled=true;b.textContent="Subiendo...";
  const items=[];
  if(MK.logo)items.push({col:"logo",blob:MK.logo,ext:MK.logo.type==="image/webp"?"webp":"png"});
  if(MK.fav)items.push({col:"favicon",blob:MK.fav,ext:"png"});
  const nuevo={id:1,v:Date.now()},subidos=[],viejos=[];
  try{
    for(const it of items){
      const path=it.col+"-"+Date.now()+"."+it.ext;
      const up=await sb.storage.from("marca").upload(path,it.blob,{contentType:it.blob.type,cacheControl:"31536000",upsert:false});
      if(up.error)throw up.error;
      subidos.push(path);nuevo[it.col]=path;if(MK.a[it.col])viejos.push(MK.a[it.col]);
    }
    const r=await sb.from("ajustes_web").upsert(nuevo,{onConflict:"id"}).select("id");
    if(r.error||!(r.data||[]).length)throw r.error||new Error("sin permiso");
    if(viejos.length)sb.storage.from("marca").remove(viejos).catch(()=>{});
    cerrar();toast("Publicado en la web de reservas");
  }catch(e){
    if(subidos.length)sb.storage.from("marca").remove(subidos).catch(()=>{});
    b.disabled=false;b.textContent="Guardar y publicar";toast("No se pudo guardar");
  }
}
async function mkRestaurar(col){
  if(!confirm("¿Volver a "+(col==="logo"?"el logo":"el favicon")+" original de GitHub?"))return;
  const old=MK.a[col];
  const r=await sb.from("ajustes_web").update({[col]:null,v:Date.now()}).eq("id",1).select("id");
  if(r.error||!(r.data||[]).length)return toast("No se pudo restaurar");
  if(old)sb.storage.from("marca").remove([old]).catch(()=>{});
  MK.a[col]=null;MK[col==="logo"?"logo":"fav"]=null;mkPinta();
  toast("Restaurado el original de GitHub");
}
const _abrirMarca=abrirMarca;
abrirMarca=async function(){
  await _abrirMarca();
  const ok=document.getElementById("mkOk");if(!ok)return;
  ok.insertAdjacentHTML("beforebegin",`<div class="grid2" style="margin:0 0 14px"><button class="btn xs ghost" onclick="mkRestaurar('logo')">Quitar logo</button><button class="btn xs ghost" onclick="mkRestaurar('favicon')">Quitar favicon</button></div>`);
};
/* ---------- QUITAR FONDO LISO DEL LOGO ---------- */
function quitarFondo(c){
  const w=c.width,h=c.height,ctx=c.getContext("2d"),im=ctx.getImageData(0,0,w,h),d=im.data;
  for(const [x,y] of [[0,0],[w-1,0],[0,h-1],[w-1,h-1]])if(d[(y*w+x)*4+3]<250)return "ya tenía fondo transparente";
  const borde=[];
  for(let x=0;x<w;x++){borde.push(x);borde.push((h-1)*w+x)}
  for(let y=1;y<h-1;y++){borde.push(y*w);borde.push(y*w+w-1)}
  // color de fondo = el más común en el borde
  const bins=new Map();
  borde.forEach(i=>{const o=i*4,k=((d[o]>>4)<<8)|((d[o+1]>>4)<<4)|(d[o+2]>>4);
    const b=bins.get(k)||{n:0,r:0,g:0,b:0};b.n++;b.r+=d[o];b.g+=d[o+1];b.b+=d[o+2];bins.set(k,b)});
  let top=null;bins.forEach(b=>{if(!top||b.n>top.n)top=b});
  const R=top.r/top.n,G=top.g/top.n,B=top.b/top.n,T1=40,T2=95;
  const dist=i=>{const o=i*4,a=d[o]-R,b=d[o+1]-G,e=d[o+2]-B;return Math.sqrt(a*a+b*b+e*e)};
  if(borde.filter(i=>dist(i)<=T1).length<borde.length*.6)return "el fondo no es liso, no se quitó";
  // relleno desde los bordes: solo se borra el fondo conectado al exterior
  const rem=new Uint8Array(w*h),q=new Int32Array(w*h);let qs=0,qe=0;
  borde.forEach(i=>{if(!rem[i]&&dist(i)<=T1){rem[i]=1;q[qe++]=i}});
  while(qs<qe){
    const i=q[qs++],x=i%w,y=(i/w)|0;
    if(x>0&&!rem[i-1]&&dist(i-1)<=T1){rem[i-1]=1;q[qe++]=i-1}
    if(x<w-1&&!rem[i+1]&&dist(i+1)<=T1){rem[i+1]=1;q[qe++]=i+1}
    if(y>0&&!rem[i-w]&&dist(i-w)<=T1){rem[i-w]=1;q[qe++]=i-w}
    if(y<h-1&&!rem[i+w]&&dist(i+w)<=T1){rem[i+w]=1;q[qe++]=i+w}
  }
  if(qe<w*h*.02)return "no se detectó fondo";
  // borde suave: los píxeles pegados al fondo quedan semitransparentes y sin halo
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const i=y*w+x,o=i*4;
    if(rem[i]){d[o+3]=0;continue}
    const cerca=(x>0&&rem[i-1])||(x<w-1&&rem[i+1])||(y>0&&rem[i-w])||(y<h-1&&rem[i+w]);
    if(!cerca)continue;
    const a=Math.min(1,Math.max(0,(dist(i)-T1)/(T2-T1)));
    if(a>=1)continue;
    if(a<.04){d[o+3]=0;continue}
    d[o]=Math.max(0,Math.min(255,(d[o]-R*(1-a))/a));
    d[o+1]=Math.max(0,Math.min(255,(d[o+1]-G*(1-a))/a));
    d[o+2]=Math.max(0,Math.min(255,(d[o+2]-B*(1-a))/a));
    d[o+3]=Math.round(a*255);
  }
  ctx.putImageData(im,0,0);
  return "fondo quitado";
}
async function comprimirLogo(f){
  const img=await cargaImg(f),MAX=40*1024,w0=Math.min(img.width,520),h0=Math.round(img.height*w0/img.width);
  const base=document.createElement("canvas");base.width=w0;base.height=h0;
  base.getContext("2d").drawImage(img,0,0,w0,h0);
  MK.msg=quitarFondo(base);
  let w=w0,best=null;
  while(w>=140){
    const h=Math.round(h0*w/w0),c=document.createElement("canvas");
    c.width=w;c.height=h;c.getContext("2d").drawImage(base,0,0,w,h);
    for(const q of [.88,.78,.68]){
      const b=await toBlob(c,"image/webp",q);if(!b)continue;best=b;
      if(b.size<=MAX)return b;if(b.type!=="image/webp")break;
    }
    w=Math.round(w*.85);
  }
  return best;
}
const _mkPinta=mkPinta;
mkPinta=function(){
  _mkPinta();
  if(MK.logo&&MK.msg){const e=document.getElementById("mkLogoI");if(e)e.textContent+=" · "+MK.msg}
};
/* ---------- QUITAR FONDO (incluye huecos interiores) ---------- */
function quitarFondo(c){
  const w=c.width,h=c.height,ctx=c.getContext("2d"),im=ctx.getImageData(0,0,w,h),d=im.data;
  const transp=[[0,0],[w-1,0],[0,h-1],[w-1,h-1]].some(([x,y])=>d[(y*w+x)*4+3]<250);
  let R=255,G=255,B=255;
  if(!transp){
    const borde=[];
    for(let x=0;x<w;x++){borde.push(x);borde.push((h-1)*w+x)}
    for(let y=1;y<h-1;y++){borde.push(y*w);borde.push(y*w+w-1)}
    const bins=new Map();
    borde.forEach(i=>{const o=i*4,k=((d[o]>>4)<<8)|((d[o+1]>>4)<<4)|(d[o+2]>>4);
      const b=bins.get(k)||{n:0,r:0,g:0,b:0};b.n++;b.r+=d[o];b.g+=d[o+1];b.b+=d[o+2];bins.set(k,b)});
    let top=null;bins.forEach(b=>{if(!top||b.n>top.n)top=b});
    R=top.r/top.n;G=top.g/top.n;B=top.b/top.n;
    const liso=borde.filter(i=>{const o=i*4,a=d[o]-R,b=d[o+1]-G,e=d[o+2]-B;return Math.sqrt(a*a+b*b+e*e)<=40}).length;
    if(liso<borde.length*.6)return "el fondo no es liso, no se quitó";
  }
  const T1=40,T2=95,cl=v=>Math.max(0,Math.min(255,v));
  let quitados=0;
  for(let i=0;i<w*h;i++){
    const o=i*4;if(d[o+3]===0)continue;
    const dr=d[o]-R,dg=d[o+1]-G,db=d[o+2]-B,dist=Math.sqrt(dr*dr+dg*dg+db*db);
    if(dist>=T2)continue;
    const a=Math.max(0,(dist-T1)/(T2-T1));
    quitados++;
    if(a<.04){d[o+3]=0;continue}
    d[o]=cl((d[o]-R*(1-a))/a);d[o+1]=cl((d[o+1]-G*(1-a))/a);d[o+2]=cl((d[o+2]-B*(1-a))/a);
    d[o+3]=Math.min(d[o+3],Math.round(a*255));
  }
  ctx.putImageData(im,0,0);
  return quitados?"fondo y huecos quitados":"no se detectó fondo";
}
