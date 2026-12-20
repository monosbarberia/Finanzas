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
