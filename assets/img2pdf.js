/* Image to PDF: runs inside #view-img2pdf */
(()=>{
const root=document.getElementById('view-img2pdf');
const $=s=>root.querySelector(s), $$=s=>[...root.querySelectorAll(s)];
const on=()=>!root.hidden;
const PAGE={a4:[595.28,841.89],letter:[612,792],legal:[612,1008],a3:[841.89,1190.55],a5:[419.53,595.28]};
const MARG={none:0,small:20,big:48};
const QUAL={original:[Infinity,.92],balanced:[3508,.82],small:[1600,.62]};
const DEF={size:'a4',orient:'auto',margin:'small',merge:true,quality:'balanced',place:'fit',fname:''};
let S=loadSettings('toolbox_img2pdf',DEF);
const items=[];let uid=0,dragId=null,resultUrl=null;

/* ---------- settings ---------- */
function sync(){
  $('#size').value=S.size;$('#merge').checked=S.merge;$('#quality').value=S.quality;$('#place').value=S.place;$('#fname').value=S.fname;
  $$('#orient button').forEach(b=>b.classList.toggle('on',b.dataset.v===S.orient));
  $$('#margin button').forEach(b=>b.classList.toggle('on',b.dataset.v===S.margin));
  $('#orientSec').hidden=S.size==='fit';
  $('#place').closest('.row').hidden=S.size==='fit';
}
function changed(){saveSettings('toolbox_img2pdf',S);sync();drawGrid();clearResult();}
$('#size').onchange=e=>{S.size=e.target.value;changed();};
$('#merge').onchange=e=>{S.merge=e.target.checked;changed();};
$('#quality').onchange=e=>{S.quality=e.target.value;changed();};
$('#place').onchange=e=>{S.place=e.target.value;changed();};
$('#fname').oninput=e=>{S.fname=e.target.value;saveSettings('toolbox_img2pdf',S);clearResult();};
$$('#orient button').forEach(b=>b.onclick=()=>{S.orient=b.dataset.v;changed();});
$$('#margin button').forEach(b=>b.onclick=()=>{S.margin=b.dataset.v;changed();});

/* ---------- geometry ---------- */
const idims=it=>it.rot%180?[it.h,it.w]:[it.w,it.h];
function pageFor(it){
  const [iw,ih]=idims(it),m=MARG[S.margin];
  if(S.size==='fit')return{pw:iw*.75+2*m,ph:ih*.75+2*m,m};
  let [pw,ph]=PAGE[S.size];
  const land=S.orient==='landscape'||(S.orient==='auto'&&iw>ih);
  if(land)[pw,ph]=[ph,pw];
  return{pw,ph,m};
}
function place(it,pg){
  const [iw,ih]=idims(it),aw=pg.pw-2*pg.m,ah=pg.ph-2*pg.m;
  const fill=S.place==='fill'&&S.size!=='fit';
  const r=fill?Math.max(aw/iw,ah/ih):Math.min(aw/iw,ah/ih);
  const dw=iw*r,dh=ih*r;
  return{dx:(pg.pw-dw)/2,dy:(pg.ph-dh)/2,dw,dh,fill};
}

/* ---------- intake ---------- */
const drop=$('#drop'),fileIn=$('#file');
drop.onclick=()=>fileIn.click();
drop.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();fileIn.click();}};
fileIn.onchange=()=>{addFiles(fileIn.files);fileIn.value='';};
const isFileDrag=e=>[...(e.dataTransfer?.types||[])].includes('Files');
['dragenter','dragover'].forEach(ev=>window.addEventListener(ev,e=>{if(on()&&isFileDrag(e)){e.preventDefault();drop.classList.add('over');}}));
window.addEventListener('dragleave',e=>{if(!e.relatedTarget)drop.classList.remove('over');});
window.addEventListener('drop',e=>{if(!on()||!isFileDrag(e))return;e.preventDefault();drop.classList.remove('over');addFiles(e.dataTransfer.files);});
document.addEventListener('paste',e=>{if(!on())return;const f=[...(e.clipboardData?.files||[])];if(f.length){addFiles(f);toast('Pasted '+f.length+' image'+(f.length>1?'s':''));}});

function thumb(it){
  const [w,h]=idims(it),k=Math.min(1,360/Math.max(w,h)),c=document.createElement('canvas');
  c.width=Math.max(1,Math.round(w*k));c.height=Math.max(1,Math.round(h*k));
  const x=c.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,c.width,c.height);
  x.translate(c.width/2,c.height/2);x.rotate(it.rot*Math.PI/180);
  x.drawImage(it.bmp,-it.w*k/2,-it.h*k/2,it.w*k,it.h*k);
  it.thumb=c.toDataURL('image/jpeg',.8);
}
async function addFiles(list){
  const files=[...list].filter(f=>f.type.startsWith('image/')||/\.(jpe?g|png|webp|gif|bmp|avif)$/i.test(f.name));
  if(!files.length){toast('No images found');return;}
  let bad=0;
  for(const f of files){
    try{
      const bmp=await createImageBitmap(f,{imageOrientation:'from-image'});
      const it={id:++uid,name:f.name||('pasted-'+uid+'.png'),size:f.size,bmp,w:bmp.width,h:bmp.height,rot:0};
      thumb(it);items.push(it);
    }catch(e){bad++;}
  }
  if(bad)toast(`${bad} file${bad>1?'s':''} couldn't be read (HEIC isn't supported yet)`);
  clearResult();drawGrid();
}

/* ---------- grid ---------- */
const G=$('#grid');
function drawGrid(){
  $('#pagesWrap').hidden=!items.length;
  $('#convert').disabled=!items.length;
  drop.style.padding=items.length?'14px':'';
  $('#winTitle').textContent=items.length?`Pages (${items.length})`:'Pages';
  const files=S.merge?1:items.length;
  $('#stat').textContent=items.length?`${items.length} image${items.length>1?'s':''} → ${files} PDF${files>1?'s':''}`:'';
  $('#convert').textContent=S.merge||items.length<2?'Convert to PDF':`Convert to ${items.length} PDFs`;
  G.innerHTML=items.map((it,i)=>{
    const pg=pageFor(it),pl=place(it,pg);
    const k=Math.min(150/pg.pw,180/pg.ph),W=pg.pw*k,H=pg.ph*k,m=pg.m*k;
    return `<div class="pg" draggable="true" data-id="${it.id}">
      <div class="stage"><div class="sheet" style="width:${W}px;height:${H}px">
        <div style="position:absolute;left:${m}px;top:${m}px;right:${m}px;bottom:${m}px;overflow:hidden">
        <img src="${it.thumb}" alt="" style="left:${pl.dx*k-m}px;top:${pl.dy*k-m}px;width:${pl.dw*k}px;height:${pl.dh*k}px"></div></div>
        <span class="num">${i+1}</span><span class="dim">${it.w}×${it.h}</span></div>
      <div class="nm" title="${esc(it.name)}">${esc(it.name)}</div>
      <div class="acts"><button data-a="left" title="Move earlier">◀</button><button data-a="rot" title="Rotate">↻</button><button data-a="right" title="Move later">▶</button><button data-a="rm" title="Remove">✕</button></div>
    </div>`;}).join('')+`<div class="add" data-add><span>+</span>Add images</div>`;
}
G.addEventListener('click',e=>{
  if(e.target.closest('[data-add]')){fileIn.click();return;}
  const b=e.target.closest('[data-a]');if(!b)return;
  const i=items.findIndex(x=>x.id==b.closest('.pg').dataset.id);if(i<0)return;
  const a=b.dataset.a,it=items[i];
  if(a==='rm'){items.splice(i,1);it.bmp.close?.();}
  if(a==='rot'){it.rot=(it.rot+90)%360;thumb(it);}
  if(a==='left'&&i>0)[items[i-1],items[i]]=[items[i],items[i-1]];
  if(a==='right'&&i<items.length-1)[items[i+1],items[i]]=[items[i],items[i+1]];
  clearResult();drawGrid();
});
G.addEventListener('dragstart',e=>{const p=e.target.closest('.pg');if(!p)return;dragId=+p.dataset.id;p.classList.add('dragging');e.dataTransfer.effectAllowed='move';e.dataTransfer.setData('text/plain',String(dragId));});
G.addEventListener('dragend',()=>{dragId=null;$$('.pg').forEach(p=>p.classList.remove('dragging','target'));});
G.addEventListener('dragover',e=>{if(dragId==null)return;e.preventDefault();const p=e.target.closest('.pg');$$('.pg.target').forEach(x=>x!==p&&x.classList.remove('target'));if(p&&+p.dataset.id!==dragId)p.classList.add('target');});
G.addEventListener('drop',e=>{
  if(dragId==null)return;e.preventDefault();e.stopPropagation();
  const p=e.target.closest('.pg');if(!p)return;
  const from=items.findIndex(x=>x.id===dragId),to=items.findIndex(x=>x.id==p.dataset.id);
  if(from<0||to<0||from===to)return;
  const [m]=items.splice(from,1);items.splice(to,0,m);clearResult();drawGrid();
});
const coll=new Intl.Collator(undefined,{numeric:true,sensitivity:'base'});
$('#sortAZ').onclick=()=>{items.sort((a,b)=>coll.compare(a.name,b.name));clearResult();drawGrid();};
$('#sortZA').onclick=()=>{items.sort((a,b)=>coll.compare(b.name,a.name));clearResult();drawGrid();};
$('#reverse').onclick=()=>{items.reverse();clearResult();drawGrid();};
$('#rotAll').onclick=()=>{items.forEach(it=>{it.rot=(it.rot+90)%360;thumb(it);});clearResult();drawGrid();};
$('#clear').onclick=()=>{items.forEach(it=>it.bmp.close?.());items.length=0;clearResult();drawGrid();};

/* ---------- build ---------- */
async function jpegFor(it,pg,pl){
  const [iw,ih]=idims(it),[maxSide,q]=QUAL[S.quality];
  let srcW=iw,srcH=ih,crop=null;
  if(pl.fill){
    const aw=pg.pw-2*pg.m,ah=pg.ph-2*pg.m,r=pl.dw/iw;
    const vw=Math.min(iw,aw/r),vh=Math.min(ih,ah/r);
    crop={sx:(iw-vw)/2,sy:(ih-vh)/2,vw,vh};srcW=vw;srcH=vh;
  }
  const k=Math.min(1,maxSide/Math.max(srcW,srcH));
  const cw=Math.max(1,Math.round(srcW*k)),ch=Math.max(1,Math.round(srcH*k));
  const c=document.createElement('canvas');c.width=cw;c.height=ch;
  const x=c.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,cw,ch);x.imageSmoothingQuality='high';
  x.scale(k,k);
  if(crop)x.translate(-crop.sx,-crop.sy);
  x.translate(iw/2,ih/2);x.rotate(it.rot*Math.PI/180);
  x.drawImage(it.bmp,-it.w/2,-it.h/2,it.w,it.h);
  const blob=await new Promise(r=>c.toBlob(r,'image/jpeg',q));
  return{bytes:new Uint8Array(await blob.arrayBuffer()),w:cw,h:ch,crop};
}
async function pageData(it){
  const pg=pageFor(it),pl=place(it,pg),img=await jpegFor(it,pg,pl);
  if(img.crop){const aw=pg.pw-2*pg.m,ah=pg.ph-2*pg.m;return{...pg,dx:pg.m,dy:pg.m,dw:aw,dh:ah,img};}
  return{...pg,dx:pl.dx,dy:pl.dy,dw:pl.dw,dh:pl.dh,img};
}
function clearResult(){if(resultUrl){URL.revokeObjectURL(resultUrl);resultUrl=null;}$('#result').hidden=true;}
function progress(done,total){
  const R=$('#result');R.hidden=false;
  R.innerHTML=`<div class="info"><b>Building your PDF…</b><span class="mono">Page ${done} of ${total}</span><div class="progress"><i style="width:${Math.max(6,done/total*100)}%"></i></div></div>`;
}
$('#convert').onclick=async()=>{
  if(!items.length)return;
  const btn=$('#convert');btn.disabled=true;
  const base=(S.fname||'').trim().replace(/\.pdf$/i,'')||(items.length===1?items[0].name.replace(/\.[^.]+$/,''):'images');
  try{
    let blob,name,summary;
    if(S.merge||items.length===1){
      const pages=[];
      for(let i=0;i<items.length;i++){progress(i,items.length);pages.push(await pageData(items[i]));}
      blob=buildPDF(pages,base);name=base+'.pdf';summary=`${pages.length} page${pages.length>1?'s':''} · ${fmt(blob.size)}`;
    }else{
      const names=uniqueNames(items.map(it=>it.name.replace(/\.[^.]+$/,'')+'.pdf')),entries=[];
      for(let i=0;i<items.length;i++){progress(i,items.length);entries.push({name:names[i],blob:buildPDF([await pageData(items[i])],names[i])});}
      blob=await makeZip(entries);name=base+'-pdfs.zip';summary=`${entries.length} PDFs in a .zip · ${fmt(blob.size)}`;
    }
    resultUrl=URL.createObjectURL(blob);
    const R=$('#result');R.hidden=false;
    R.innerHTML=`<svg viewBox="0 0 64 64" fill="#fff" stroke="#000" stroke-width="3" stroke-linejoin="round"><path d="M12 4h28l12 12v44H12z"/><path d="M40 4v12h12"/><path d="M22 36l7 7 13-15" stroke-width="4" fill="none"/></svg>
      <div class="info"><b>${esc(name)}</b><span class="mono">${summary}</span></div>
      <div class="acts"><button class="btn primary" data-dl>Download again</button></div>`;
    R.querySelector('[data-dl]').onclick=()=>download(blob,name);
    download(blob,name);toast('PDF ready');
  }catch(e){$('#result').hidden=false;$('#result').innerHTML=`<div class="info"><b>Something went wrong</b><span class="mono">${esc(e.message||e)}</span></div>`;}
  btn.disabled=false;
};

sync();drawGrid();
})();
