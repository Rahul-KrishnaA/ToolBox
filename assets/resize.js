/* Photo Resizer: runs inside #view-resize */
(()=>{
const root=document.getElementById('view-resize');
const $=s=>root.querySelector(s), $$=s=>[...root.querySelectorAll(s)];
const on=()=>!root.hidden;
const DEF={mode:'size',kb:'50',unit:'KB',shrink:true,bothShrink:false,prefer:'balanced',dimUnit:'px',w:'',h:'',pct:'50',fit:'crop',
  format:'image/jpeg',quality:'88',rotate:0,flipH:false,flipV:false,gray:false,bg:'#ffffff',transparent:false,suffix:'_resized',noEnlarge:true};
let S=loadSettings('shrinkroom',DEF);
const save=()=>saveSettings('shrinkroom',S);
const items=[]; let uid=0;
const EXT={'image/jpeg':'jpg','image/png':'png','image/webp':'webp'};

/* ---------- UI binding ---------- */
function fillInputs(){$$('[data-k]').forEach(el=>{const v=S[el.dataset.k];if(el.type==='checkbox')el.checked=!!v;else el.value=v;});}
function syncUI(){
  const m=S.mode;
  $$('.tabs button').forEach(b=>b.classList.toggle('on',b.dataset.mode===m));
  $('#modeHint').textContent={size:'Keeps your pixels where possible and tunes quality to land just under the size.',
    dims:'Sets exact pixel dimensions. File size follows from the quality slider.',
    both:'Sets the pixels first, then squeezes quality until it fits under the size.'}[m];
  $('#secSize').hidden=m==='dims'; $('#secDims').hidden=m==='size';
  $('#shrinkWrap').hidden=m!=='size'; $('#bothShrinkWrap').hidden=m!=='both';
  $('#preferRow').hidden=!(m==='size'&&S.shrink);
  $('#qualityRow').hidden=m!=='dims'||S.format==='image/png';
  $('#qOut').textContent=S.quality+'%';
  $$('#dimUnitSeg button').forEach(b=>b.classList.toggle('on',b.dataset.du===S.dimUnit));
  $('#pxBox').hidden=S.dimUnit!=='px'; $('#pctBox').hidden=S.dimUnit!=='pct';
  $('#pctOut').textContent=S.pct+'%';
  $$('#fits button').forEach(b=>b.classList.toggle('on',b.dataset.fit===S.fit));
  const both=+S.w>0&&+S.h>0;
  $('#fits').style.display=both?'':'none';
  $('#fitHint').textContent=both?{crop:'Fills the exact size; trims edges that don\'t fit.',pad:'Exact size; whole photo visible, gaps filled with background.',
    inside:'Keeps proportions; fits within the box (one side may be smaller).',stretch:'Exact size; may squash or stretch the photo.'}[S.fit]
    :(+S.w>0||+S.h>0)?'Other side is calculated to keep proportions.':'Leave both empty to keep original pixels.';
  ['flipH','flipV','gray'].forEach(k=>$(`[data-toggle="${k}"]`).classList.toggle('on',!!S[k]));
  $('#rotOut').textContent=S.rotate+'°';
  $('#transWrap').hidden=S.format==='image/jpeg';
}
function changed(){save();syncUI();schedule();}
$$('[data-k]').forEach(el=>el.addEventListener('input',()=>{S[el.dataset.k]=el.type==='checkbox'?el.checked:el.value;changed();}));
$$('.tabs button').forEach(b=>b.onclick=()=>{S.mode=b.dataset.mode;changed();});
$$('#dimUnitSeg button').forEach(b=>b.onclick=()=>{S.dimUnit=b.dataset.du;changed();});
$$('#fits button').forEach(b=>b.onclick=()=>{S.fit=b.dataset.fit;changed();});
$$('#sizeChips .chip').forEach(b=>b.onclick=()=>{if(b.dataset.mb){S.kb=b.dataset.mb;S.unit='MB'}else{S.kb=b.dataset.kb;S.unit='KB'}fillInputs();changed();});
$$('#dimChips .chip').forEach(b=>b.onclick=()=>{S.w=b.dataset.w;S.h=b.dataset.h;S.dimUnit='px';fillInputs();changed();});
$$('#pctChips .chip').forEach(b=>b.onclick=()=>{S.pct=b.dataset.pct;if(+S.pct>100)S.noEnlarge=false;fillInputs();changed();});
$('#swap').onclick=()=>{[S.w,S.h]=[S.h,S.w];fillInputs();changed();};
$$('[data-toggle]').forEach(b=>b.onclick=()=>{S[b.dataset.toggle]=!S[b.dataset.toggle];changed();});
$('#rotL').onclick=()=>{S.rotate=(S.rotate+270)%360;changed();};
$('#rotR').onclick=()=>{S.rotate=(S.rotate+90)%360;changed();};
$('#reset').onclick=()=>{S={...DEF};fillInputs();changed();toast('Settings reset');};

/* ---------- file intake ---------- */
const drop=$('#drop'), fileIn=$('#file');
drop.onclick=()=>fileIn.click();
drop.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();fileIn.click();}};
fileIn.onchange=()=>{addFiles(fileIn.files);fileIn.value='';};
const isFileDrag=e=>[...(e.dataTransfer?.types||[])].includes('Files');
['dragenter','dragover'].forEach(ev=>window.addEventListener(ev,e=>{if(on()&&isFileDrag(e)){e.preventDefault();drop.classList.add('over');}}));
window.addEventListener('dragleave',e=>{if(!e.relatedTarget)drop.classList.remove('over');});
window.addEventListener('drop',e=>{if(!on()||!isFileDrag(e))return;e.preventDefault();drop.classList.remove('over');addFiles(e.dataTransfer.files);});
document.addEventListener('paste',e=>{if(!on())return;const f=[...(e.clipboardData?.files||[])];if(f.length){addFiles(f);toast('Pasted '+f.length+' image'+(f.length>1?'s':''));}});

async function addFiles(list){
  const files=[...list].filter(f=>f.type.startsWith('image/')||/\.(jpe?g|png|webp|gif|bmp|avif|heic)$/i.test(f.name));
  if(!files.length){toast('No images found');return;}
  for(const f of files){
    const it={id:++uid,file:f,name:f.name||('pasted-'+uid+'.png'),size:f.size,status:'loading',srcUrl:URL.createObjectURL(f),panX:0,panY:0};
    items.push(it);
    try{it.bmp=await createImageBitmap(f,{imageOrientation:'from-image'});it.w=it.bmp.width;it.h=it.bmp.height;it.status='queued';}
    catch(e){it.status='error';it.err='Your browser can\'t read this format (try JPG/PNG/WebP).';}
  }
  renderList();schedule();
}

/* ---------- rendering ---------- */
function layout(effW,effH,s){
  const r=layout0(effW,effH,s);
  if(s.mode!=='size'&&s.noEnlarge&&(r.cw>effW||r.ch>effH))return{cw:effW,ch:effH,dw:effW,dh:effH};
  return r;
}
function layout0(effW,effH,s){
  if(s.mode==='size')return{cw:effW,ch:effH,dw:effW,dh:effH};
  if(s.dimUnit==='pct'){const p=Math.max(1,+s.pct||100)/100;const cw=Math.round(effW*p),ch=Math.round(effH*p);return{cw,ch,dw:cw,dh:ch};}
  let W=Math.round(+s.w)||0,H=Math.round(+s.h)||0;
  if(!W&&!H)return{cw:effW,ch:effH,dw:effW,dh:effH};
  if(W&&!H)H=Math.max(1,Math.round(effH*W/effW));
  else if(H&&!W)W=Math.max(1,Math.round(effW*H/effH));
  else{
    if(s.fit==='inside'){const r=Math.min(W/effW,H/effH);const cw=Math.round(effW*r),ch=Math.round(effH*r);return{cw,ch,dw:cw,dh:ch};}
    if(s.fit==='pad'){const r=Math.min(W/effW,H/effH);return{cw:W,ch:H,dw:effW*r,dh:effH*r};}
    if(s.fit==='crop'){const r=Math.max(W/effW,H/effH);return{cw:W,ch:H,dw:effW*r,dh:effH*r};}
  }
  return{cw:W,ch:H,dw:W,dh:H};
}
function render(it,s,type,scale=1){
  const swap=s.rotate%180!==0, effW=swap?it.h:it.w, effH=swap?it.w:it.h;
  let{cw,ch,dw,dh}=layout(effW,effH,s);
  cw=Math.max(1,Math.round(cw*scale));ch=Math.max(1,Math.round(ch*scale));dw*=scale;dh*=scale;
  const c=document.createElement('canvas');c.width=cw;c.height=ch;
  const x=c.getContext('2d');
  if(type==='image/jpeg'||!s.transparent){x.fillStyle=s.bg||'#fff';x.fillRect(0,0,cw,ch);}
  x.imageSmoothingEnabled=true;x.imageSmoothingQuality='high';
  if(s.gray)x.filter='grayscale(1)';
  const ox=(it.panX||0)*Math.max(0,dw-cw)/2, oy=(it.panY||0)*Math.max(0,dh-ch)/2;
  x.translate(cw/2+ox,ch/2+oy);x.scale(s.flipH?-1:1,s.flipV?-1:1);x.rotate(s.rotate*Math.PI/180);
  const iw=swap?dh:dw, ih=swap?dw:dh;
  let src=it.bmp;
  if(it.w/iw>2.5){let tw=it.w,th=it.h;while(tw/iw>2){tw=Math.round(tw/2);th=Math.round(th/2);const t=document.createElement('canvas');t.width=tw;t.height=th;const tx=t.getContext('2d');tx.imageSmoothingQuality='high';tx.drawImage(src,0,0,tw,th);src=t;}}
  x.drawImage(src,-iw/2,-ih/2,iw,ih);
  return c;
}
let runId=0,timer;
function enc(c,type,q,my){return new Promise((res,rej)=>{if(my!==runId)return rej('stale');c.toBlob(b=>{if(my!==runId)rej('stale');else if(!b)rej(new Error('Encoding failed'));else res(b);},type,q);});}
function outType(it,s){if(s.format!=='keep')return s.format;return EXT[it.file.type]?it.file.type:'image/jpeg';}
function targetBytes(s){return Math.max(1,(+s.kb||50)*(s.unit==='MB'?1048576:1024));}

async function fitToSize(it,s,type,target,allowShrink,floor,my){
  let scale=1,last=null;
  for(let r=0;r<12;r++){
    const c=render(it,s,type,scale);
    const meta={w:c.width,h:c.height};
    if(type==='image/png'){
      const b=await enc(c,type,undefined,my);last={blob:b,...meta,q:null};
      if(b.size<=target)return last;
      if(!allowShrink||c.width<=8)return{...last,missed:true};
      scale*=Math.sqrt(target/b.size)*0.96;continue;
    }
    const lo0=allowShrink?floor:0.02;
    const top=await enc(c,type,1,my);
    if(top.size<=target)return{blob:top,...meta,q:1};
    const low=await enc(c,type,lo0,my);
    if(low.size>target){
      last={blob:low,...meta,q:lo0};
      if(!allowShrink||c.width<=8)return{...last,missed:true};
      scale*=Math.sqrt(target/low.size)*0.95;continue;
    }
    let lo=lo0,hi=1,best={blob:low,...meta,q:lo0};
    for(let i=0;i<8;i++){const mid=(lo+hi)/2;const b=await enc(c,type,mid,my);if(b.size<=target){best={blob:b,...meta,q:mid};lo=mid;}else hi=mid;}
    if(scale<1)best.shrunk=true;
    return best;
  }
  return{...last,missed:true};
}
async function processItem(it,s,my){
  const type=outType(it,s);
  if(s.mode==='dims'){
    const c=render(it,s,type);const q=type==='image/png'?undefined:(+s.quality||88)/100;
    return{blob:await enc(c,type,q,my),w:c.width,h:c.height,q,type};
  }
  const floor={pixels:0.08,balanced:0.42,quality:0.7}[s.prefer]||0.42;
  const allow=s.mode==='size'?!!s.shrink:!!s.bothShrink;
  const r=await fitToSize(it,s,type,targetBytes(s),allow,floor,my);
  r.type=type;r.target=targetBytes(s);return r;
}
function schedule(){clearTimeout(timer);timer=setTimeout(processAll,320);}
async function processAll(){
  const my=++runId, s={...S};
  const todo=items.filter(i=>i.bmp);
  todo.forEach(i=>{i.status='working';updateCard(i);});
  updateSummary();
  for(const it of todo){
    if(my!==runId)return;
    try{
      const r=await processItem(it,s,my);
      if(my!==runId)return;
      if(it.result)URL.revokeObjectURL(it.result.url);
      r.url=URL.createObjectURL(r.blob);r.mode=s.mode;it.result=r;it.status='done';
    }catch(e){if(e==='stale')return;it.status='error';it.err=e.message||String(e);}
    updateCard(it);updateSummary();
  }
}

/* ---------- list ---------- */
function outName(it){const base=it.name.replace(/\.[^.]+$/,'');return base+(S.suffix||'')+'.'+EXT[it.result.type];}
function cardHTML(it){
  const r=it.result, done=it.status==='done'&&r, working=it.status==='working'||it.status==='loading';
  let delta='',after='',note='',meter='';
  if(done){
    const pct=Math.round((1-r.blob.size/it.size)*100);
    delta=`<div class="delta ${pct<0?'up':''}">${pct>=0?'−'+pct:'+'+(-pct)}%</div>`;
    after=`${fmt(r.blob.size)} · ${r.w}×${r.h} · ${EXT[r.type].toUpperCase()}${r.q!=null?' q'+Math.round(r.q*100):''}`;
    if(r.target){
      const ratio=Math.min(1,r.blob.size/r.target);
      meter=`<div class="meter ${r.missed?'miss':''}"><i style="width:${(ratio*100).toFixed(1)}%"></i></div>`;
      note=r.missed?`<div class="note warn">Couldn't get under ${fmt(r.target)}. ${r.type==='image/png'?'PNG is lossless; try JPG or WebP.':'Allow fewer pixels, or pick a bigger size.'}</div>`
        :`<div class="note ok">✓ Under ${fmt(r.target)}${r.shrunk?` · pixels reduced from ${it.w}×${it.h} to ${r.w}×${r.h} to fit — review output`:''}</div>`;
    }
  }
  if(it.status==='error')note=`<div class="note err">${esc(it.err||'Something went wrong')}</div>`;
  const before=it.w?`${fmt(it.size)} · ${it.w}×${it.h}`:fmt(it.size);
  return `<div class="thumb" data-act="cmp">${it.srcUrl&&it.status!=='error'?`<img src="${done?r.url:it.srcUrl}" alt="">`:''}${delta}</div>
  <div class="body"><div class="fname" title="${esc(it.name)}">${esc(it.name)}</div>
    <div class="kv"><span>Before</span><span>${before}</span><span>After</span><span class="${working?'working':''}">${done?after:working?'working':'—'}</span></div>
    ${meter}${note}</div>
  <div class="actions"><button data-act="cmp" ${done?'':'disabled'}>Compare</button><button data-act="pos" ${it.bmp?'':'disabled'}>Edit</button><button data-act="dl" ${done?'':'disabled'}>Download</button><button data-act="rm">Remove</button></div>`;
}
function renderList(){
  const L=$('#list');L.innerHTML='';
  items.forEach(it=>{const d=document.createElement('div');d.className='card';d.dataset.id=it.id;d.innerHTML=cardHTML(it);L.appendChild(d);});
  $('#empty').hidden=items.length>0;drop.classList.toggle('compact',items.length>0);
  $('#winTitle').textContent=items.length?`Photos (${items.length})`:'Photos';
  updateSummary();
}
function updateCard(it){const d=$(`.card[data-id="${it.id}"]`);if(d)d.innerHTML=cardHTML(it);}
function updateSummary(){
  const sm=$('#summary');sm.hidden=!items.length;if(!items.length)return;
  const done=items.filter(i=>i.status==='done');
  const working=items.filter(i=>i.status==='working').length;
  const b=done.reduce((a,i)=>a+i.size,0),a=done.reduce((x,i)=>x+i.result.blob.size,0);
  const saved=b?Math.round((1-a/b)*100):0;
  $('#stat').innerHTML=working?`Working… <b>${done.length}/${items.length}</b><small>tuning quality to hit your target</small>`
    :`${items.length} photo${items.length>1?'s':''} · ${fmt(b)} → <b>${fmt(a)}</b><small>${saved>=0?'saved '+saved+'%':'grew '+(-saved)+'%'} · processed on this computer</small>`;
  $('#dlAll').disabled=!done.length||!!working;
  $('#dlAll').textContent=done.length>1?'Download all (.zip)':'Download';
}
$('#list').addEventListener('click',e=>{
  const btn=e.target.closest('[data-act]');if(!btn||btn.disabled)return;
  const it=items.find(i=>i.id==btn.closest('.card').dataset.id);if(!it)return;
  const act=btn.dataset.act;
  if(act==='rm'){items.splice(items.indexOf(it),1);URL.revokeObjectURL(it.srcUrl);if(it.result)URL.revokeObjectURL(it.result.url);it.bmp?.close?.();renderList();}
  if(act==='dl'&&it.result)download(it.result.blob,outName(it));
  if(act==='cmp'&&it.result)openCmp(it);
  if(act==='pos'&&it.bmp)openPos(it);
});
$('#clear').onclick=()=>{items.forEach(i=>{URL.revokeObjectURL(i.srcUrl);if(i.result)URL.revokeObjectURL(i.result.url);});items.length=0;runId++;renderList();};
$('#dlAll').onclick=async()=>{
  const done=items.filter(i=>i.status==='done');
  if(done.length===1)return download(done[0].result.blob,outName(done[0]));
  const names=uniqueNames(done.map(outName));
  download(await makeZip(done.map((i,k)=>({name:names[k],blob:i.result.blob}))),'resized-photos.zip');toast('Zipped '+done.length+' photos');
};

/* ---------- compare ---------- */
let cmpItem=null;
function setCmp(v){$('#cB').style.clipPath=`inset(0 0 0 ${v}%)`;$('#cLine').style.left=v+'%';}
function openCmp(it){
  cmpItem=it;const r=it.result;
  $('#mName').textContent=it.name;$('#cA').src=it.srcUrl;$('#cB').src=r.url;
  $('#tagL').textContent='Before · '+fmt(it.size);$('#tagR').textContent='After · '+fmt(r.blob.size);
  $('#mInfo').textContent=`${it.w}×${it.h} → ${r.w}×${r.h} · ${EXT[r.type].toUpperCase()}${r.q!=null?' quality '+Math.round(r.q*100)+'%':''}`;
  $('#cR').value=50;setCmp(50);$('#modal').hidden=false;
}
const closeM=()=>{$('#modal').hidden=true;};
$('#cR').oninput=e=>setCmp(e.target.value);
$('#mClose').onclick=closeM;$('#mX').onclick=closeM;
$('#modal').onclick=e=>{if(e.target===$('#modal'))closeM();};
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!$('#modal').hidden){e.stopImmediatePropagation();closeM();}},true);
$('#zoomBtn').onclick=()=>{const z=$('#cA').classList.toggle('zoom');$('#cB').classList.toggle('zoom',z);$('#zoomBtn').classList.toggle('on',z);};
$('#mDl').onclick=()=>{if(cmpItem?.result)download(cmpItem.result.blob,outName(cmpItem));};

/* ---------- position editor ---------- */
let posItem=null,posState={fw:0,fh:0,iw:0,ih:0,px:0,py:0},posDrag=null;
function renderPosFrame(){
  const {fw,fh,iw,ih,px,py}=posState,img=$('#posImg');
  const ox=px*Math.max(0,iw-fw)/2,oy=py*Math.max(0,ih-fh)/2;
  img.style.width=iw+'px';img.style.height=ih+'px';
  img.style.left=(fw-iw)/2+ox+'px';img.style.top=(fh-ih)/2+oy+'px';
}
function openPos(it){
  posItem=it;
  const swap=S.rotate%180!==0,effW=swap?it.h:it.w,effH=swap?it.w:it.h;
  const {cw,ch,dw,dh}=layout(effW,effH,S);
  const stage=$('#posStage'),maxW=Math.max(180,(stage.clientWidth||520)-48),maxH=Math.max(180,(stage.clientHeight||360)-48);
  const k=Math.min(maxW/cw,maxH/ch);
  const fw=Math.round(cw*k),fh=Math.round(ch*k),iw=dw*k,ih=dh*k;
  posState={fw,fh,iw,ih,px:it.panX||0,py:it.panY||0};
  const frame=$('#posFrame'),img=$('#posImg');
  frame.style.width=fw+'px';frame.style.height=fh+'px';
  img.src=it.srcUrl;
  img.style.transform=`scale(${S.flipH?-1:1},${S.flipV?-1:1}) rotate(${S.rotate}deg)`;
  $('#pName').textContent='Position · '+it.name;
  $('#pInfo').textContent=`${cw}×${ch} px${iw>fw+1||ih>fh+1?' · drag to pan':' · fits frame (no crop)'}`;
  renderPosFrame();
  $('#posModal').hidden=false;
}
const closePos=()=>{$('#posModal').hidden=true;posItem=null;};
$('#posFrame').addEventListener('pointerdown',e=>{
  e.preventDefault();$('#posFrame').setPointerCapture(e.pointerId);
  posDrag={x:e.clientX,y:e.clientY,px:posState.px,py:posState.py};
});
$('#posFrame').addEventListener('pointermove',e=>{
  if(!posDrag)return;
  const mx=Math.max(0,posState.iw-posState.fw)/2,my=Math.max(0,posState.ih-posState.fh)/2;
  if(mx>0)posState.px=Math.max(-1,Math.min(1,posDrag.px+(e.clientX-posDrag.x)/mx));
  if(my>0)posState.py=Math.max(-1,Math.min(1,posDrag.py+(e.clientY-posDrag.y)/my));
  renderPosFrame();
});
['pointerup','pointercancel'].forEach(ev=>$('#posFrame').addEventListener(ev,()=>{posDrag=null;}));
$('#pCenter').onclick=()=>{posState.px=0;posState.py=0;renderPosFrame();};
$('#pClose').onclick=closePos;$('#pX').onclick=closePos;
$('#posModal').onclick=e=>{if(e.target===$('#posModal'))closePos();};
$('#pApply').onclick=()=>{if(!posItem)return;posItem.panX=posState.px;posItem.panY=posState.py;closePos();schedule();toast('Position updated');};
$('#editPosBtn').onclick=()=>{const it=items.find(i=>i.bmp);if(!it){toast('Add a photo first');return;}openPos(it);};

fillInputs();syncUI();renderList();
})();
