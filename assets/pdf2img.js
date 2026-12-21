/* PDF to Image: runs inside #view-pdf2img.
   Uses Mozilla pdf.js (Apache-2.0). The deploy build copies it into
   assets/vendor/pdfjs/; if that's missing it falls back to the jsDelivr CDN. */
(()=>{
const root=document.getElementById('view-pdf2img');
const $=s=>root.querySelector(s), $$=s=>[...root.querySelectorAll(s)];
const on=()=>!root.hidden;

/* ---------- engine ---------- */
const PDFJS_VER='4.10.38';
const SOURCES=[
  ['assets/vendor/pdfjs/pdf.min.mjs','assets/vendor/pdfjs/pdf.worker.min.mjs'],
  [`https://cdn.jsdelivr.net/npm/pdfjs-dist@${PDFJS_VER}/build/pdf.min.mjs`,`https://cdn.jsdelivr.net/npm/pdfjs-dist@${PDFJS_VER}/build/pdf.worker.min.mjs`],
];
let enginePromise=null;
function engine(){
  if(!enginePromise){
    enginePromise=(async()=>{
      let last;
      for(const [lib,worker] of SOURCES){
        try{
          const libUrl=new URL(lib,location.href).href, workerUrl=new URL(worker,location.href).href;
          const m=await import(libUrl);
          // a worker from another site must be wrapped, browsers only start same-site workers
          m.GlobalWorkerOptions.workerSrc=new URL(workerUrl).origin===location.origin?workerUrl
            :URL.createObjectURL(new Blob([`import ${JSON.stringify(workerUrl)};`],{type:'text/javascript'}));
          return m;
        }catch(e){last=e;}
      }
      throw last||new Error('PDF engine unavailable');
    })();
    enginePromise.catch(()=>{enginePromise=null;});
  }
  return enginePromise;
}
function engineReady(ok){$('#engineNote').hidden=ok;}
new MutationObserver(()=>{if(on())engine().then(()=>engineReady(true),()=>engineReady(false));}).observe(root,{attributes:true,attributeFilter:['hidden']});
if(on())engine().then(()=>engineReady(true),()=>engineReady(false));

/* ---------- settings ---------- */
const DEF={mode:'pages',fmt:'image/jpeg',quality:'normal',dpi:'200',pages:'all',range:'',gray:false};
let S=loadSettings('toolbox_pdf2img',DEF);
const EXT={'image/jpeg':'jpg','image/png':'png','image/webp':'webp'};
const DPI=()=>S.quality==='normal'?150:S.quality==='high'?300:Math.min(600,Math.max(36,+S.dpi||150));
function sync(){
  $$('.modes button').forEach(b=>b.classList.toggle('on',b.dataset.v===S.mode));
  $$('#fmtSeg button').forEach(b=>b.classList.toggle('on',b.dataset.v===S.fmt));
  $$('#qSeg button').forEach(b=>b.classList.toggle('on',b.dataset.v===S.quality));
  $$('#pgSeg button').forEach(b=>b.classList.toggle('on',b.dataset.v===S.pages));
  $('#qSec').hidden=S.mode!=='pages';
  $('#dpiRow').hidden=S.quality!=='custom';
  $('#rangeRow').hidden=S.pages!=='range';
  $('#dpi').value=S.dpi;$('#range').value=S.range;$('#gray').checked=S.gray;
  $('#modeHint').textContent=S.mode==='pages'?'Every page becomes one image, exactly as it looks.':'Saves the photos and pictures embedded inside the PDF, at their original size.';
  validateRange();updateButton();
}
function changed(){saveSettings('toolbox_pdf2img',S);sync();clearResult();}
$$('.modes button').forEach(b=>b.onclick=()=>{S.mode=b.dataset.v;changed();});
$$('#fmtSeg button').forEach(b=>b.onclick=()=>{S.fmt=b.dataset.v;changed();});
$$('#qSeg button').forEach(b=>b.onclick=()=>{S.quality=b.dataset.v;changed();});
$$('#pgSeg button').forEach(b=>b.onclick=()=>{S.pages=b.dataset.v;changed();if(S.pages==='range')$('#range').focus();});
$('#dpi').oninput=e=>{S.dpi=e.target.value;saveSettings('toolbox_pdf2img',S);clearResult();};
$('#range').oninput=e=>{S.range=e.target.value;saveSettings('toolbox_pdf2img',S);validateRange();updateButton();clearResult();};
$('#gray').onchange=e=>{S.gray=e.target.checked;changed();};

/* "1-3, 5, 8-" → sorted page numbers within 1..n */
function parseRange(str,n){
  const out=new Set();
  for(const part of String(str).split(/[,\s]+/).filter(Boolean)){
    const m=part.match(/^(\d*)\s*-\s*(\d*)$/);
    if(m){let a=m[1]?+m[1]:1,b=m[2]?+m[2]:n;if(!a&&!b)return null;if(a>b)[a,b]=[b,a];for(let p=Math.max(1,a);p<=Math.min(n,b);p++)out.add(p);}
    else if(/^\d+$/.test(part)){const p=+part;if(p>=1&&p<=n)out.add(p);}
    else return null;
  }
  return [...out].sort((a,b)=>a-b);
}
function validateRange(){const bad=S.pages==='range'&&(!S.range.trim()||parseRange(S.range,99999)===null);$('#range').classList.toggle('bad',bad);return !bad;}
function pagesFor(doc){return S.pages==='range'?(parseRange(S.range,doc.pages)||[]):Array.from({length:doc.pages},(_,i)=>i+1);}

/* ---------- intake ---------- */
const docs=[];let uid=0;
const drop=$('#drop'),fileIn=$('#file');
drop.onclick=()=>fileIn.click();
drop.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();fileIn.click();}};
fileIn.onchange=()=>{addFiles(fileIn.files);fileIn.value='';};
const isFileDrag=e=>[...(e.dataTransfer?.types||[])].includes('Files');
['dragenter','dragover'].forEach(ev=>window.addEventListener(ev,e=>{if(on()&&isFileDrag(e)){e.preventDefault();drop.classList.add('over');}}));
window.addEventListener('dragleave',e=>{if(!e.relatedTarget)drop.classList.remove('over');});
window.addEventListener('drop',e=>{if(!on()||!isFileDrag(e))return;e.preventDefault();drop.classList.remove('over');addFiles(e.dataTransfer.files);});
document.addEventListener('paste',e=>{if(!on())return;const f=[...(e.clipboardData?.files||[])];if(f.length)addFiles(f);});

async function addFiles(list){
  const files=[...list].filter(f=>f.type==='application/pdf'||/\.pdf$/i.test(f.name));
  if(!files.length){toast('Those aren\'t PDFs');return;}
  for(const f of files){
    const d={id:++uid,file:f,name:f.name,size:f.size,status:'loading',pass:''};
    docs.push(d);
    d.buf=await f.arrayBuffer();
  }
  clearResult();drawDocs();
  for(const d of docs.filter(x=>x.status==='loading'))await openDoc(d);
}
async function openDoc(d){
  let pdfjs;
  try{pdfjs=await engine();}catch(e){d.status='noengine';drawDocs();return;}
  try{
    d.doc?.destroy?.();
    d.doc=await pdfjs.getDocument({data:d.buf.slice(0),password:d.pass||undefined}).promise;
    d.pages=d.doc.numPages;d.status='ready';d.err='';
    const page=await d.doc.getPage(1),vp=page.getViewport({scale:1}),k=140/Math.max(vp.width,vp.height);
    const c=await renderPage(page,k,false);d.thumb=c.toDataURL('image/jpeg',.8);
  }catch(e){
    if(e?.name==='PasswordException'){d.status='locked';d.err=d.pass?'Wrong password, try again.':'';}
    else{d.status='error';d.err='This PDF couldn\'t be opened. It may be damaged.';}
  }
  drawDocs();
}
function drawDocs(){
  $('#docs').innerHTML=docs.map(d=>{
    const meta=d.status==='ready'?`${d.pages} page${d.pages>1?'s':''} · ${fmt(d.size)}`:d.status==='loading'?'Opening…':fmt(d.size);
    const lock=d.status==='locked'?`<div class="lock"><input type="password" placeholder="This PDF has a password" data-pass="${d.id}" value="${esc(d.pass)}"><button type="button" class="tool" data-unlock="${d.id}">Unlock</button></div>`:'';
    const err=d.err?`<div class="err">${esc(d.err)}</div>`:d.status==='noengine'?'<div class="err">PDF engine not loaded (see note above).</div>':'';
    return `<div class="doc" data-id="${d.id}"><div class="th">${d.thumb?`<img src="${d.thumb}" alt="">`:''}</div>
      <div class="info"><div class="nm" title="${esc(d.name)}">${esc(d.name)}</div><div class="meta">${meta}</div>${lock}${err}</div>
      <button type="button" class="rm" data-rm="${d.id}" title="Remove">✕</button></div>`;
  }).join('');
  drop.classList.toggle('compact',docs.length>0);
  $('#winTitle').textContent=docs.length?`PDFs (${docs.length})`:'PDFs';
  updateButton();
}
$('#docs').addEventListener('click',e=>{
  const rm=e.target.closest('[data-rm]');
  if(rm){const i=docs.findIndex(d=>d.id==rm.dataset.rm);if(i>=0){docs[i].doc?.destroy?.();docs.splice(i,1);}clearResult();drawDocs();return;}
  const un=e.target.closest('[data-unlock]');
  if(un){const d=docs.find(x=>x.id==un.dataset.unlock);d.pass=root.querySelector(`[data-pass="${d.id}"]`).value;d.status='loading';drawDocs();openDoc(d);}
});
$('#docs').addEventListener('keydown',e=>{const p=e.target.closest('[data-pass]');if(p&&e.key==='Enter'){e.preventDefault();root.querySelector(`[data-unlock="${p.dataset.pass}"]`).click();}});
function updateButton(){
  const ready=docs.filter(d=>d.status==='ready');
  const btn=$('#convert');
  btn.disabled=!ready.length||!validateRange();
  const fmtName=EXT[S.fmt].toUpperCase();
  if(S.mode==='pages'&&ready.length){
    const n=ready.reduce((a,d)=>a+pagesFor(d).length,0);
    btn.textContent=n?`Convert ${n} page${n>1?'s':''} to ${fmtName}`:'No pages in that range';
    if(!n)btn.disabled=true;
  }else btn.textContent=S.mode==='pages'?`Convert to ${fmtName}`:'Extract images';
}

/* ---------- rendering ---------- */
const MAX_PIXELS=36e6;
async function renderPage(page,scale,gray){
  const base=page.getViewport({scale:1});
  scale=Math.min(scale,Math.sqrt(MAX_PIXELS/(base.width*base.height)));
  const vp=page.getViewport({scale});
  const c=document.createElement('canvas');c.width=Math.max(1,Math.floor(vp.width));c.height=Math.max(1,Math.floor(vp.height));
  const x=c.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,c.width,c.height);
  await page.render({canvasContext:x,viewport:vp,background:'#ffffff'}).promise;
  return gray?toGray(c):c;
}
function toGray(src){const c=document.createElement('canvas');c.width=src.width;c.height=src.height;const x=c.getContext('2d');x.filter='grayscale(1)';x.drawImage(src,0,0);return c;}
function encode(c){
  // JPG has no transparency: put extracted images on white first
  if(S.fmt==='image/jpeg'){const w=document.createElement('canvas');w.width=c.width;w.height=c.height;const x=w.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,w.width,w.height);x.drawImage(c,0,0);c=w;}
  return new Promise((res,rej)=>c.toBlob(b=>b?res(b):rej(new Error('Encoding failed')),S.fmt,S.fmt==='image/png'?undefined:.92));
}
/* embedded image object from pdf.js → canvas */
function imgToCanvas(img){
  if(!img||!img.width||!img.height)return null;
  const c=document.createElement('canvas');c.width=img.width;c.height=img.height;const x=c.getContext('2d');
  if(img.bitmap){x.drawImage(img.bitmap,0,0);return c;}
  if(!img.data)return null;
  const out=x.createImageData(img.width,img.height),o=out.data,d=img.data,n=img.width*img.height;
  if(img.kind===3){o.set(d.subarray(0,n*4));}
  else if(img.kind===2){for(let i=0,j=0;i<n;i++,j+=3){o[i*4]=d[j];o[i*4+1]=d[j+1];o[i*4+2]=d[j+2];o[i*4+3]=255;}}
  else if(img.kind===1){const row=(img.width+7)>>3;for(let y=0;y<img.height;y++)for(let xx=0;xx<img.width;xx++){const bit=(d[y*row+(xx>>3)]>>(7-(xx&7)))&1,v=bit?255:0,i=(y*img.width+xx)*4;o[i]=o[i+1]=o[i+2]=v;o[i+3]=255;}}
  else return null;
  x.putImageData(out,0,0);return c;
}
const getObj=(page,name)=>new Promise(res=>{
  const store=name.startsWith('g_')?page.commonObjs:page.objs;
  try{if(store.has(name)){res(store.get(name));return;}store.get(name,res);}catch(e){res(null);}
  setTimeout(()=>res(null),8000);
});
async function extractImages(pdfjs,page){
  const ops=await page.getOperatorList(),found=[],seen=new Set();
  for(let i=0;i<ops.fnArray.length;i++){
    const fn=ops.fnArray[i],args=ops.argsArray[i];
    if(fn===pdfjs.OPS.paintImageXObject||fn===pdfjs.OPS.paintImageXObjectRepeat){
      const name=args[0];if(seen.has(name))continue;seen.add(name);
      const c=imgToCanvas(await getObj(page,name));if(c)found.push(c);
    }else if(fn===pdfjs.OPS.paintInlineImageXObject){
      const c=imgToCanvas(args[0]);if(c)found.push(c);
    }
  }
  return found.filter(c=>c.width>=24&&c.height>=24); // skip tiny icons and masks
}

/* ---------- convert ---------- */
let outs=[];
function clearResult(){outs.forEach(o=>URL.revokeObjectURL(o.url));outs=[];$('#result').hidden=true;$('#result').innerHTML='';}
function progress(label,done,total){
  const R=$('#result');R.hidden=false;
  R.innerHTML=`<div class="head"><div class="info"><b class="t">${label}</b><span class="mono">${done} of ${total}</span><div class="progress"><i style="width:${Math.max(4,done/Math.max(1,total)*100)}%"></i></div></div></div>`;
}
const pad=(n,w)=>String(n).padStart(Math.max(2,String(w).length),'0');
$('#convert').onclick=async()=>{
  const ready=docs.filter(d=>d.status==='ready');if(!ready.length)return;
  const btn=$('#convert');btn.disabled=true;clearResult();
  try{
    const pdfjs=await engine(),ext=EXT[S.fmt],scale=DPI()/72;
    const jobs=ready.flatMap(d=>pagesFor(d).map(p=>({d,p})));
    const raw=[];let k=0;
    for(const {d,p} of jobs){
      progress(S.mode==='pages'?'Converting pages…':'Looking for images…',k++,jobs.length);
      const page=await d.doc.getPage(p),base=d.name.replace(/\.pdf$/i,'');
      if(S.mode==='pages'){
        const c=await renderPage(page,scale,S.gray);
        raw.push({name:`${base}-page-${pad(p,d.pages)}.${ext}`,blob:await encode(c),w:c.width,h:c.height});
        c.width=c.height=0;
      }else{
        const imgs=await extractImages(pdfjs,page);
        for(let i=0;i<imgs.length;i++){const c=S.gray?toGray(imgs[i]):imgs[i];raw.push({name:`${base}-p${pad(p,d.pages)}-img${i+1}.${ext}`,blob:await encode(c),w:c.width,h:c.height});}
      }
      page.cleanup();
    }
    if(!raw.length){$('#result').hidden=false;$('#result').innerHTML=`<div class="head"><div class="info"><b class="t">No images found</b><span class="mono">These pages don't contain embedded pictures. Try “Page to image” instead.</span></div></div>`;btn.disabled=false;return;}
    const names=uniqueNames(raw.map(r=>r.name));
    outs=raw.map((r,i)=>({...r,name:names[i],url:URL.createObjectURL(r.blob)}));
    const total=outs.reduce((a,o)=>a+o.blob.size,0);
    const zipName=(ready.length===1?ready[0].name.replace(/\.pdf$/i,''):'pdf-images')+'-'+ext+'.zip';
    const R=$('#result');R.hidden=false;
    R.innerHTML=`<div class="head">
        <div class="info"><b class="t">${outs.length} image${outs.length>1?'s':''} ready</b><span class="mono">${ext.toUpperCase()} · ${S.mode==='pages'?DPI()+' DPI · ':''}${fmt(total)} total</span></div>
        <button type="button" class="btn primary" data-all>${outs.length>1?'Download all (.zip)':'Download'}</button>
      </div>
      <div class="outs">${outs.map((o,i)=>`<div class="out"><div class="pic"><img src="${o.url}" alt="" loading="lazy"></div>
        <div class="cap" title="${esc(o.name)}">${esc(o.name)}<br>${o.w}×${o.h} · ${fmt(o.blob.size)}</div>
        <button type="button" data-one="${i}">Download</button></div>`).join('')}</div>`;
    const all=async()=>{if(outs.length===1)download(outs[0].blob,outs[0].name);else download(await makeZip(outs.map(o=>({name:o.name,blob:o.blob}))),zipName);};
    R.querySelector('[data-all]').onclick=all;
    R.querySelectorAll('[data-one]').forEach(b=>b.onclick=()=>{const o=outs[+b.dataset.one];download(o.blob,o.name);});
    await all();toast(outs.length>1?'Zipped '+outs.length+' images':'Image ready');
  }catch(e){$('#result').hidden=false;$('#result').innerHTML=`<div class="head"><div class="info"><b class="t">Something went wrong</b><span class="mono">${esc(e.message||String(e))}</span></div></div>`;}
  btn.disabled=false;updateButton();
};

sync();drawDocs();
})();
