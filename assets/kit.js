/* Shared helpers for every Toolbox app */
const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)];
const fmt=b=>b<1024?b+' B':b<1048576?(b/1024).toFixed(1)+' KB':(b/1048576).toFixed(2)+' MB';
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
function toast(m){let t=$('#toast');if(!t){t=document.createElement('div');t.id='toast';t.className='toast';document.body.appendChild(t);}
  t.textContent=m;t.classList.add('show');clearTimeout(toast.t);toast.t=setTimeout(()=>t.classList.remove('show'),2200);}
function download(blob,name){const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),5000);}
function markRecent(id){try{const r=JSON.parse(localStorage.getItem('toolbox_recent')||'[]').filter(x=>x!==id);r.unshift(id);localStorage.setItem('toolbox_recent',JSON.stringify(r.slice(0,4)));}catch(e){}}
function loadSettings(key,def){const s={...def};try{Object.assign(s,JSON.parse(localStorage.getItem(key)||'{}'));}catch(e){}return s;}
function saveSettings(key,s){try{localStorage.setItem(key,JSON.stringify(s));}catch(e){}}
function uniqueNames(list){const used=new Set();return list.map(n=>{let out=n,k=2;while(used.has(out))out=n.replace(/(\.\w+)?$/,m=>`(${k++})${m}`);used.add(out);return out;});}
const baseName=n=>String(n).replace(/\.[^.]+$/,'');
const isPdf=f=>f.type==='application/pdf'||/\.pdf$/i.test(f.name);
const isImg=f=>f.type.startsWith('image/')||/\.(jpe?g|png|webp|gif|bmp|avif)$/i.test(f.name);
const canvasBlob=(c,type='image/png',q)=>new Promise((res,rej)=>c.toBlob(b=>b?res(b):rej(new Error('Encoding failed')),type,q));
async function copyText(t){try{await navigator.clipboard.writeText(t);toast('Copied '+t);}catch(e){toast('Copy failed');}}

/* ---------- tool views: scoping, layout, file drop ---------- */
function tvScope(id){const root=document.getElementById(id);return{root,$:s=>root.querySelector(s),$$:s=>[...root.querySelectorAll(s)],on:()=>!root.hidden};}
const TV_ICON='<svg viewBox="0 0 64 64" fill="#fff" stroke="#000" stroke-width="3" stroke-linejoin="round"><path d="M12 4h28l12 12v44H12z"/><path d="M40 4v12h12"/><path d="M32 46V26M24 34l8-8 8 8" fill="none"/></svg>';
function tvDropHTML(title,sub,accept,multiple=true,icon=TV_ICON){
  return `<div class="drop" role="button" aria-label="${esc(title)}" tabindex="0">${icon}<div><h2>${title}</h2><p>${sub}</p></div><input type="file" accept="${accept}" ${multiple?'multiple':''} hidden></div>`;
}
function tvShell(o){
  return `<div class="wrap"><section class="hero"><div><h1>${o.h1}</h1>${o.p?`<p>${o.p}</p>`:''}</div><div class="badge"><b>PRIVATE</b>${o.badge||'Your files never leave this computer. Nothing is uploaded.'}</div></section>
  <div class="layout"><aside class="win ticket"><div class="titlebar"><i></i><span>${o.panelTitle||'Options'}</span></div>${o.panel}</aside>
  <div class="win" style="min-width:0"><div class="titlebar"><i></i><span class="wt">${o.workTitle||'Files'}</span></div><div class="workbody">${o.work}</div></div></div></div>`;
}
function tvDrop(sc,onFiles){
  const drop=sc.$('.drop'),inp=sc.$('.drop input[type=file]');
  drop.addEventListener('click',e=>{if(e.target!==inp)inp.click();});
  drop.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();inp.click();}});
  inp.addEventListener('change',()=>{const f=[...inp.files];inp.value='';if(f.length)onFiles(f);});
  const isF=e=>[...(e.dataTransfer?.types||[])].includes('Files');
  ['dragenter','dragover'].forEach(ev=>window.addEventListener(ev,e=>{if(sc.on()&&isF(e)){e.preventDefault();drop.classList.add('over');}}));
  window.addEventListener('dragleave',e=>{if(!e.relatedTarget)drop.classList.remove('over');});
  window.addEventListener('drop',e=>{if(!sc.on()||!isF(e))return;e.preventDefault();drop.classList.remove('over');onFiles([...e.dataTransfer.files]);});
  document.addEventListener('paste',e=>{if(!sc.on())return;const f=[...(e.clipboardData?.files||[])];if(f.length)onFiles(f);});
  return {open:()=>inp.click()};
}
function tvProgress(el,label,done,total){
  el.hidden=false;
  el.innerHTML=`<div class="head"><div class="info"><b class="t">${label}</b><span class="mono">${done} of ${total}</span><div class="progress"><i style="width:${Math.max(4,done/Math.max(1,total)*100)}%"></i></div></div></div>`;
}
function tvMessage(el,title,msg){el.hidden=false;el.innerHTML=`<div class="head"><div class="info"><b class="t">${esc(title)}</b><span class="mono">${esc(msg)}</span></div></div>`;}
/* run a callback whenever the view becomes visible */
function tvOnShow(sc,fn){new MutationObserver(()=>{if(sc.on())fn();}).observe(sc.root,{attributes:true,attributeFilter:['hidden']});if(sc.on())fn();}

/* ---------- trusted libraries: copied into assets/vendor by the deploy build, CDN as fallback ---------- */
const _libs={};
function loadGlobal(name,srcs){
  if(window[name])return Promise.resolve(window[name]);
  if(_libs[name])return _libs[name];
  const p=(async()=>{
    for(const s of srcs){
      try{
        await new Promise((res,rej)=>{const el=document.createElement('script');el.src=s;el.onload=res;el.onerror=()=>{el.remove();rej(new Error(s));};document.head.appendChild(el);});
        if(window[name])return window[name];
      }catch(e){}
    }
    throw new Error(name+' could not load');
  })();
  _libs[name]=p;p.catch(()=>{delete _libs[name];});
  return p;
}
const assetUrl=p=>(window.TOOLBOX_ASSETS&&window.TOOLBOX_ASSETS[p])||p;
const PDFJS_VERSION='4.10.38';
let _pdfjs=null;
function getPdfJs(){
  if(!_pdfjs){
    _pdfjs=(async()=>{
      const srcs=[['assets/vendor/pdfjs/pdf.min.mjs','assets/vendor/pdfjs/pdf.worker.min.mjs'],
        [`https://cdn.jsdelivr.net/npm/pdfjs-dist@${PDFJS_VERSION}/build/pdf.min.mjs`,`https://cdn.jsdelivr.net/npm/pdfjs-dist@${PDFJS_VERSION}/build/pdf.worker.min.mjs`]];
      let last;
      for(const [lib,worker] of srcs){
        try{
          const lu=new URL(lib,location.href).href,wu=new URL(worker,location.href).href,m=await import(lu);
          m.GlobalWorkerOptions.workerSrc=new URL(wu).origin===location.origin?wu:URL.createObjectURL(new Blob([`import ${JSON.stringify(wu)};`],{type:'text/javascript'}));
          return m;
        }catch(e){last=e;}
      }
      throw last||new Error('pdf.js could not load');
    })();
    _pdfjs.catch(()=>{_pdfjs=null;});
  }
  return _pdfjs;
}
const pdfLib=()=>loadGlobal('PDFLib',['assets/vendor/pdf-lib/pdf-lib.min.js','https://cdn.jsdelivr.net/npm/pdf-lib@1.17.1/dist/pdf-lib.min.js']);
const qrLib=()=>loadGlobal('qrcode',['assets/vendor/qrcode/qrcode.js','https://cdn.jsdelivr.net/npm/qrcode-generator@1.4.4/qrcode.js']);
const heicLib=()=>loadGlobal('heic2any',['assets/vendor/heic2any/heic2any.min.js','https://cdn.jsdelivr.net/npm/heic2any@0.0.4/dist/heic2any.min.js']);
/* render a pdf.js page onto a white canvas */
async function renderPdfPage(page,scale){
  const base=page.getViewport({scale:1});
  scale=Math.min(scale,Math.sqrt(36e6/(base.width*base.height)));
  const vp=page.getViewport({scale}),c=document.createElement('canvas');
  c.width=Math.max(1,Math.floor(vp.width));c.height=Math.max(1,Math.floor(vp.height));
  const x=c.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,c.width,c.height);
  await page.render({canvasContext:x,viewport:vp}).promise;
  return c;
}
/* shared drag-to-reorder for a list of cards with data-id */
function tvReorder(container,items,onChange){
  let dragId=null;
  container.addEventListener('dragstart',e=>{const p=e.target.closest('.card[data-id]');if(!p)return;dragId=+p.dataset.id;p.classList.add('dragging');e.dataTransfer.effectAllowed='move';e.dataTransfer.setData('text/plain',String(dragId));});
  container.addEventListener('dragend',()=>{dragId=null;container.querySelectorAll('.card').forEach(p=>p.classList.remove('dragging','target'));});
  container.addEventListener('dragover',e=>{if(dragId==null)return;e.preventDefault();const p=e.target.closest('.card[data-id]');container.querySelectorAll('.card.target').forEach(x=>x!==p&&x.classList.remove('target'));if(p&&+p.dataset.id!==dragId)p.classList.add('target');});
  container.addEventListener('drop',e=>{
    if(dragId==null)return;e.preventDefault();e.stopPropagation();
    const p=e.target.closest('.card[data-id]');if(!p)return;
    const from=items.findIndex(x=>x.id===dragId),to=items.findIndex(x=>x.id==p.dataset.id);
    if(from<0||to<0||from===to)return;
    const [m]=items.splice(from,1);items.splice(to,0,m);onChange();
  });
}
const nameSort=new Intl.Collator(undefined,{numeric:true,sensitivity:'base'});
/* "1-3, 5, 8-" → sorted unique page numbers within 1..n, or null if malformed */
function parsePages(str,n){
  const out=new Set();
  for(const part of String(str).split(/[,\s]+/).filter(Boolean)){
    const m=part.match(/^(\d*)-(\d*)$/);
    if(m){let a=m[1]?+m[1]:1,b=m[2]?+m[2]:n;if(a>b)[a,b]=[b,a];for(let p=Math.max(1,a);p<=Math.min(n,b);p++)out.add(p);}
    else if(/^\d+$/.test(part)){const p=+part;if(p>=1&&p<=n)out.add(p);}
    else return null;
  }
  return [...out].sort((a,b)=>a-b);
}
/* "1-3, 4-6, 9-" → list of ranges [[1,2,3],[4,5,6],[9..n]] keeping the order typed */
function parseGroups(str,n){
  const groups=[];
  for(const part of String(str).split(/[,;\s]+/).filter(Boolean)){
    const g=parsePages(part,n);if(g===null)return null;if(g.length)groups.push(g);
  }
  return groups;
}

/* store-only ZIP writer */
const CRC_T=(()=>{const t=new Uint32Array(256);for(let n=0;n<256;n++){let c=n;for(let k=0;k<8;k++)c=c&1?0xEDB88320^(c>>>1):c>>>1;t[n]=c>>>0;}return t;})();
function crc32(u){let c=0xFFFFFFFF;for(let i=0;i<u.length;i++)c=CRC_T[(c^u[i])&255]^(c>>>8);return(c^0xFFFFFFFF)>>>0;}
async function makeZip(entries){
  const te=new TextEncoder(),parts=[],cd=[];let off=0;
  const d=new Date(),time=(d.getHours()<<11)|(d.getMinutes()<<5)|(d.getSeconds()>>1),date=((d.getFullYear()-1980)<<9)|((d.getMonth()+1)<<5)|d.getDate();
  for(const e of entries){
    const data=new Uint8Array(await e.blob.arrayBuffer()),nm=te.encode(e.name),crc=crc32(data);
    const h=new DataView(new ArrayBuffer(30));
    h.setUint32(0,0x04034b50,true);h.setUint16(4,20,true);h.setUint16(6,0x0800,true);h.setUint16(10,time,true);h.setUint16(12,date,true);
    h.setUint32(14,crc,true);h.setUint32(18,data.length,true);h.setUint32(22,data.length,true);h.setUint16(26,nm.length,true);
    parts.push(h.buffer,nm,data);
    const c=new DataView(new ArrayBuffer(46));
    c.setUint32(0,0x02014b50,true);c.setUint16(4,20,true);c.setUint16(6,20,true);c.setUint16(8,0x0800,true);c.setUint16(12,time,true);c.setUint16(14,date,true);
    c.setUint32(16,crc,true);c.setUint32(20,data.length,true);c.setUint32(24,data.length,true);c.setUint16(28,nm.length,true);c.setUint32(42,off,true);
    cd.push(c.buffer,nm);off+=30+nm.length+data.length;
  }
  const cdSize=cd.reduce((a,b)=>a+b.byteLength,0),eo=new DataView(new ArrayBuffer(22));
  eo.setUint32(0,0x06054b50,true);eo.setUint16(8,entries.length,true);eo.setUint16(10,entries.length,true);eo.setUint32(12,cdSize,true);eo.setUint32(16,off,true);
  return new Blob([...parts,...cd,eo.buffer],{type:'application/zip'});
}

/* minimal PDF writer: one JPEG image per page (DCTDecode) */
function buildPDF(pages,title){
  const te=new TextEncoder(),parts=[],offs=[];let len=0;
  const push=x=>{const u=typeof x==='string'?te.encode(x):x;parts.push(u);len+=u.length;};
  const f=n=>(Math.round(n*100)/100).toString();
  const open=n=>{offs[n]=len;push(`${n} 0 obj\n`);};
  push(new Uint8Array([37,80,68,70,45,49,46,52,10,37,226,227,207,211,10])); // %PDF-1.4 + binary marker
  const n=pages.length,total=3+n*3;
  const pageId=i=>4+i*3;
  open(1);push('<< /Type /Catalog /Pages 2 0 R >>\nendobj\n');
  open(2);push(`<< /Type /Pages /Kids [${pages.map((_,i)=>pageId(i)+' 0 R').join(' ')}] /Count ${n} >>\nendobj\n`);
  const d=new Date(),p=x=>String(x).padStart(2,'0');
  const safeTitle=(title||'Document').replace(/[^\x20-\x7E]/g,'').replace(/([()\\])/g,'\\$1');
  open(3);push(`<< /Title (${safeTitle}) /Producer (Toolbox) /CreationDate (D:${d.getFullYear()}${p(d.getMonth()+1)}${p(d.getDate())}${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}) >>\nendobj\n`);
  pages.forEach((pg,i)=>{
    const pid=pageId(i),cid=pid+1,iid=pid+2;
    open(pid);push(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${f(pg.pw)} ${f(pg.ph)}] /Resources << /XObject << /Im0 ${iid} 0 R >> /ProcSet [/PDF /ImageC] >> /Contents ${cid} 0 R >>\nendobj\n`);
    const c=`q\n${f(pg.dw)} 0 0 ${f(pg.dh)} ${f(pg.dx)} ${f(pg.dy)} cm\n/Im0 Do\nQ\n`;
    open(cid);push(`<< /Length ${c.length} >>\nstream\n${c}endstream\nendobj\n`);
    open(iid);push(`<< /Type /XObject /Subtype /Image /Width ${pg.img.w} /Height ${pg.img.h} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${pg.img.bytes.length} >>\nstream\n`);
    push(pg.img.bytes);push('\nendstream\nendobj\n');
  });
  const xref=len;
  let x=`xref\n0 ${total+1}\n0000000000 65535 f \n`;
  for(let i=1;i<=total;i++)x+=String(offs[i]).padStart(10,'0')+' 00000 n \n';
  push(x);push(`trailer\n<< /Size ${total+1} /Root 1 0 R /Info 3 0 R >>\nstartxref\n${xref}\n%%EOF\n`);
  return new Blob(parts,{type:'application/pdf'});
}
