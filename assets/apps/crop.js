/* Crop & Rotate: runs inside #view-crop */
(()=>{
const sc=tvScope('view-crop'),{root,$,$$}=sc;
const RATIOS=[['free','Free'],['orig','Original'],['1:1','1:1'],['4:3','4:3'],['3:4','3:4'],['16:9','16:9'],['9:16','9:16'],['3:2','3:2'],['4:5','4:5'],['35:45','Passport']];
root.innerHTML=tvShell({
  h1:'Crop it.<br>Turn it. Straighten it.',
  p:'Drag the box to crop, pick a shape, or type exact pixels. Rotate, flip and level wonky horizons.',
  panelTitle:'Crop & rotate',
  panel:`<div class="sec"><div class="lab"><span class="n">01</span> Shape</div>
      <div class="chips" style="margin-top:0" data-ratios>${RATIOS.map(([k,l])=>`<button type="button" class="chip" data-r="${k}">${l}</button>`).join('')}</div></div>
    <div class="sec"><div class="lab"><span class="n">02</span> Crop size (px)</div>
      <div class="row" style="margin-top:0"><input class="num" type="number" min="1" data-cw aria-label="Width"><span style="min-width:0">×</span><input class="num" type="number" min="1" data-ch aria-label="Height"></div>
      <p class="hint" data-pos></p></div>
    <div class="sec"><div class="lab"><span class="n">03</span> Rotate</div>
      <div class="tools"><button type="button" class="tool" data-rot="-90">↺ Left</button><button type="button" class="tool" data-rot="90">↻ Right</button><button type="button" class="tool" data-flip="h">⇋ Flip</button><button type="button" class="tool" data-flip="v">⇵ Flip</button></div>
      <div class="row"><span>Straighten</span><input type="range" min="-45" max="45" step="0.5" data-angle><b class="mono" data-aout>0°</b></div></div>
    <div class="sec"><div class="lab"><span class="n">04</span> Save as</div>
      <select class="sel" data-fmt><option value="keep">Same as original</option><option value="image/jpeg">JPG</option><option value="image/png">PNG</option><option value="image/webp">WebP</option></select></div>
    <div class="go"><button type="button" class="btn primary" data-go disabled>Download</button><button type="button" class="btn ghost" data-all hidden>Download all (.zip)</button><button type="button" class="btn ghost" data-reset disabled style="width:100%;margin-top:8px">Reset this image</button></div>`,
  workTitle:'Image',
  work:tvDropHTML('Drop images here','or click to choose · or paste with <kbd>Ctrl</kbd> <kbd>V</kbd>','image/*')+
    `<div class="strip" data-strip></div><div class="stage" data-stage hidden><canvas data-cv></canvas><div class="cbox" data-box>${['nw','n','ne','e','se','s','sw','w'].map(h=>`<i data-h="${h}"></i>`).join('')}</div></div>`
});
const items=[];let uid=0,cur=null,work=null,ds=1,fmtSel=loadSettings('toolbox_crop',{fmt:'keep'}).fmt;
const cv=$('[data-cv]'),box=$('[data-box]'),stage=$('[data-stage]');
$('[data-fmt]').value=fmtSel;$('[data-fmt]').onchange=e=>{fmtSel=e.target.value;saveSettings('toolbox_crop',{fmt:fmtSel});};
tvDrop(sc,addFiles);

async function addFiles(files){
  const ok=files.filter(isImg);if(!ok.length){toast('Add images');return;}
  for(const f of ok){
    try{const bmp=await createImageBitmap(f,{imageOrientation:'from-image'});items.push({id:++uid,file:f,name:f.name||'image.png',bmp,w:bmp.width,h:bmp.height,rot:0,fh:false,fv:false,angle:0,ratio:'free',crop:null});}
    catch(e){toast('Couldn\'t read '+f.name);}
  }
  if(!cur&&items.length)select(items[items.length-ok.length]?.id??items[0].id);else drawStrip();
}
function ratioValue(it){
  if(it.ratio==='free')return null;
  if(it.ratio==='orig'){const sw=it.rot%180?[it.h,it.w]:[it.w,it.h];return sw[0]/sw[1];}
  const [a,b]=it.ratio.split(':').map(Number);return a/b;
}
function buildWork(it){
  const a=(it.rot+it.angle)*Math.PI/180,cos=Math.abs(Math.cos(a)),sin=Math.abs(Math.sin(a));
  const W=Math.max(1,Math.round(it.w*cos+it.h*sin)),H=Math.max(1,Math.round(it.w*sin+it.h*cos));
  const c=document.createElement('canvas');c.width=W;c.height=H;const x=c.getContext('2d');
  x.imageSmoothingQuality='high';x.translate(W/2,H/2);x.rotate(a);x.scale(it.fh?-1:1,it.fv?-1:1);x.drawImage(it.bmp,-it.w/2,-it.h/2);
  return c;
}
/* largest crop with the right shape that stays inside the straightened photo */
function defaultCrop(it){
  const bw=it.rot%180?it.h:it.w,bh=it.rot%180?it.w:it.h,t=Math.abs(it.angle)*Math.PI/180;
  const k=t?1/(Math.cos(t)+Math.sin(t)*Math.max(bw/bh,bh/bw)):1;
  let w=bw*k,h=bh*k;const r=ratioValue(it);
  if(r){if(w/h>r)w=h*r;else h=w/r;}
  return {x:(work.width-w)/2,y:(work.height-h)/2,w,h};
}
function select(id){
  cur=items.find(i=>i.id===id)||null;
  stage.hidden=!cur;$('.drop').classList.toggle('compact',items.length>0);
  ['[data-go]','[data-reset]'].forEach(s=>$(s).disabled=!cur);
  $('[data-all]').hidden=items.length<2;
  if(!cur){drawStrip();return;}
  work=buildWork(cur);if(!cur.crop)cur.crop=defaultCrop(cur);
  layoutStage();drawStrip();syncPanel();
}
function layoutStage(){
  if(!cur)return;
  const maxW=Math.max(200,stage.clientWidth-24),maxH=Math.max(260,Math.min(560,window.innerHeight-260));
  ds=Math.min(1,maxW/work.width,maxH/work.height);
  cv.width=Math.round(work.width*ds);cv.height=Math.round(work.height*ds);
  cv.getContext('2d').drawImage(work,0,0,cv.width,cv.height);
  placeBox();
}
function placeBox(){
  const c=cur.crop;
  box.style.left=cv.offsetLeft+c.x*ds+'px';box.style.top=cv.offsetTop+c.y*ds+'px';
  box.style.width=c.w*ds+'px';box.style.height=c.h*ds+'px';
  $('[data-cw]').value=Math.round(c.w);$('[data-ch]').value=Math.round(c.h);
  $('[data-pos]').textContent=`From ${Math.round(c.x)}, ${Math.round(c.y)} · image is ${work.width}×${work.height}`;
}
function syncPanel(){
  $$('[data-r]').forEach(b=>b.classList.toggle('on',b.dataset.r===cur.ratio));
  $('[data-angle]').value=cur.angle;$('[data-aout]').textContent=cur.angle+'°';
}
function drawStrip(){
  $('.wt').textContent=cur?`${cur.name} (${cur.w}×${cur.h})`:'Image';
  $('[data-strip]').innerHTML=items.length>1||items.length&&!cur?items.map(it=>`<button type="button" class="sth ${it===cur?'on':''}" data-pick="${it.id}" title="${esc(it.name)}"><span>${esc(it.name)}</span><i data-del="${it.id}" title="Remove">✕</i></button>`).join(''):'';
}
$('[data-strip]').addEventListener('click',e=>{
  const del=e.target.closest('[data-del]');
  if(del){const i=items.findIndex(x=>x.id==del.dataset.del);if(i>=0){items[i].bmp.close?.();const was=items[i]===cur;items.splice(i,1);if(was)select(items[0]?.id);else{drawStrip();$('[data-all]').hidden=items.length<2;}}return;}
  const p=e.target.closest('[data-pick]');if(p)select(+p.dataset.pick);
});
window.addEventListener('resize',()=>{if(sc.on()&&cur)layoutStage();});
tvOnShow(sc,()=>{if(cur)requestAnimationFrame(layoutStage);});

/* ---------- dragging the crop box ---------- */
let drag=null;
box.addEventListener('pointerdown',e=>{e.preventDefault();drag={h:e.target.dataset.h||'move',x:e.clientX,y:e.clientY,c:{...cur.crop}};box.setPointerCapture(e.pointerId);});
box.addEventListener('pointermove',e=>{
  if(!drag)return;
  const dx=(e.clientX-drag.x)/ds,dy=(e.clientY-drag.y)/ds,W=work.width,H=work.height,r=ratioValue(cur),hd=drag.h;
  let {x,y,w,h}=drag.c;
  if(hd==='move'){x=Math.min(Math.max(0,x+dx),W-w);y=Math.min(Math.max(0,y+dy),H-h);}
  else{
    const right=x+w,bottom=y+h;
    if(hd.includes('w'))x=Math.min(Math.max(0,x+dx),right-8);
    if(hd.includes('e'))w=Math.min(Math.max(8,w+dx),W-x);
    if(hd.includes('n'))y=Math.min(Math.max(0,y+dy),bottom-8);
    if(hd.includes('s'))h=Math.min(Math.max(8,h+dy),H-y);
    if(hd.includes('w'))w=right-x;
    if(hd.includes('n'))h=bottom-y;
    if(r){
      if(hd==='n'||hd==='s'){const nw=h*r,cx=x+w/2;w=Math.min(nw,W);h=w/r;x=Math.min(Math.max(0,cx-w/2),W-w);}
      else{h=w/r;if(hd.includes('n'))y=bottom-h;if(y<0){y=0;h=bottom;w=h*r;if(hd.includes('w'))x=right-w;}if(y+h>H){h=H-y;w=h*r;if(hd.includes('w'))x=right-w;}}
    }
  }
  cur.crop={x,y,w,h};placeBox();
});
['pointerup','pointercancel'].forEach(ev=>box.addEventListener(ev,()=>{drag=null;}));
/* exact sizes */
function setSize(w,h){
  const W=work.width,H=work.height,r=ratioValue(cur),c=cur.crop,cx=c.x+c.w/2,cy=c.y+c.h/2;
  w=Math.min(Math.max(8,w),W);h=Math.min(Math.max(8,h),H);
  if(r){if(w/h>r)w=h*r;else h=w/r;}
  cur.crop={x:Math.min(Math.max(0,cx-w/2),W-w),y:Math.min(Math.max(0,cy-h/2),H-h),w,h};placeBox();
}
$('[data-cw]').onchange=e=>{if(!cur)return;const r=ratioValue(cur),w=+e.target.value||cur.crop.w;setSize(w,r?w/r:cur.crop.h);};
$('[data-ch]').onchange=e=>{if(!cur)return;const r=ratioValue(cur),h=+e.target.value||cur.crop.h;setSize(r?h*r:cur.crop.w,h);};
$$('[data-r]').forEach(b=>b.onclick=()=>{if(!cur)return;cur.ratio=b.dataset.r;cur.crop=defaultCrop(cur);placeBox();syncPanel();});
function rebuild(){work=buildWork(cur);cur.crop=defaultCrop(cur);layoutStage();syncPanel();drawStrip();}
$$('[data-rot]').forEach(b=>b.onclick=()=>{if(!cur)return;cur.rot=(cur.rot+ +b.dataset.rot+360)%360;rebuild();});
$$('[data-flip]').forEach(b=>b.onclick=()=>{if(!cur)return;if(b.dataset.flip==='h')cur.fh=!cur.fh;else cur.fv=!cur.fv;const c={...cur.crop};work=buildWork(cur);cur.crop=c;layoutStage();});
$('[data-angle]').oninput=e=>{if(!cur)return;cur.angle=+e.target.value;$('[data-aout]').textContent=cur.angle+'°';rebuild();};
$('[data-reset]').onclick=()=>{if(!cur)return;Object.assign(cur,{rot:0,fh:false,fv:false,angle:0,ratio:'free'});rebuild();};

/* ---------- export ---------- */
async function exportItem(it){
  const w=buildWork(it),c=it.crop||{x:0,y:0,w:w.width,h:w.height};
  let type=fmtSel==='keep'?(['image/jpeg','image/png','image/webp'].includes(it.file.type)?it.file.type:'image/png'):fmtSel;
  if(it.angle&&type==='image/jpeg'&&fmtSel==='keep'&&!it.crop)type='image/png';
  const o=document.createElement('canvas');o.width=Math.max(1,Math.round(c.w));o.height=Math.max(1,Math.round(c.h));
  const x=o.getContext('2d');if(type==='image/jpeg'){x.fillStyle='#fff';x.fillRect(0,0,o.width,o.height);}
  x.drawImage(w,-Math.round(c.x),-Math.round(c.y));
  const ext={'image/jpeg':'jpg','image/png':'png','image/webp':'webp'}[type];
  return {name:`${baseName(it.name)}_cropped.${ext}`,blob:await canvasBlob(o,type,type==='image/png'?undefined:.92)};
}
$('[data-go]').onclick=async()=>{if(!cur)return;const r=await exportItem(cur);download(r.blob,r.name);};
$('[data-all]').onclick=async()=>{
  const outs=[];for(const it of items){if(!it.crop){const keep=cur;cur=it;work=buildWork(it);it.crop=defaultCrop(it);cur=keep;work=keep?buildWork(keep):null;}outs.push(await exportItem(it));}
  const n=uniqueNames(outs.map(o=>o.name));outs.forEach((o,i)=>o.name=n[i]);
  download(await makeZip(outs),'cropped-images.zip');toast('Zipped '+outs.length+' images');
};
})();
