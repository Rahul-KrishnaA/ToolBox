/* Split PDF: runs inside #view-split. pdf-lib splits, pdf.js draws page thumbnails. */
(()=>{
const sc=tvScope('view-split'),{root,$,$$}=sc;
root.innerHTML=tvShell({
  h1:'One PDF in.<br>Just the pages you need.',
  p:'',
  panelTitle:'Split options',
  panel:`<div class="sec"><div class="lab"><span class="n">01</span> How?</div>
      <div class="modes">
        <button type="button" data-mode="range"><span><b>Split by range</b><small>Cut into several PDFs</small></span></button>
        <button type="button" data-mode="extract"><span><b>Extract pages</b><small>Keep only the pages you pick</small></span></button>
      </div></div>
    <div class="sec" data-sec="range">
      <div class="lab"><span class="n">02</span> Ranges</div>
      <div class="seg" data-rk><button type="button" data-v="custom">Custom</button><button type="button" data-v="every">Every N pages</button><button type="button" data-v="each">Every page</button></div>
      <div class="row" data-row="custom"><span>Ranges</span><input class="txt" data-ranges placeholder="e.g. 1-3, 4-8, 9-"></div>
      <div class="row" data-row="every"><span>Pages each</span><input class="num" type="number" min="1" data-every></div>
      <label class="check" data-row="custom"><input type="checkbox" data-mergeall><span>Merge all ranges into one PDF</span></label>
    </div>
    <div class="sec" data-sec="extract">
      <div class="lab"><span class="n">02</span> Pages</div>
      <div class="tools"><button type="button" class="tool" data-pick="all">All</button><button type="button" class="tool" data-pick="none">None</button><button type="button" class="tool" data-pick="odd">Odd</button><button type="button" class="tool" data-pick="even">Even</button><button type="button" class="tool" data-pick="inv">Invert</button></div>
      <div class="row"><span>Or type</span><input class="txt" data-picktxt placeholder="e.g. 1, 3, 5-7"></div>
      <label class="check"><input type="checkbox" data-sep><span>Save each page as its own PDF</span></label>
    </div>
    <div class="go"><button type="button" class="btn primary" data-go disabled>Split PDF</button></div>`,
  workTitle:'Pages',
  work:tvDropHTML('Drop a PDF here','or click to choose · one file at a time','application/pdf,.pdf',false)+
    `<div class="notice" data-note hidden><b>Couldn't load the PDF engine.</b> Check your internet connection and try again.</div>
     <div class="bar" data-bar hidden><div class="stat" data-stat></div><div class="tools"><button type="button" class="tool" data-clear>Remove</button></div></div>
     <div class="cards" data-cards></div><div class="result" data-result hidden></div>`
});
const DEF={mode:'range',rk:'custom',ranges:'1-',every:'2',mergeall:false,sep:false};
let S=loadSettings('toolbox_split',DEF);
if(!S.ranges.trim()){S.ranges='1-';saveSettings('toolbox_split',S);}
let doc=null;const sel=new Set();
const cards=$('[data-cards]'),res=$('[data-result]');
tvDrop(sc,files=>{const f=files.find(isPdf);if(f)load(f);else toast('That isn\'t a PDF');});

function sync(){
  $$('[data-mode]').forEach(b=>b.classList.toggle('on',b.dataset.mode===S.mode));
  $$('[data-rk] button').forEach(b=>b.classList.toggle('on',b.dataset.v===S.rk));
  $('[data-sec="range"]').hidden=S.mode!=='range';$('[data-sec="extract"]').hidden=S.mode!=='extract';
  $$('[data-row="custom"]').forEach(r=>r.hidden=S.rk!=='custom');$('[data-row="every"]').hidden=S.rk!=='every';
  $('[data-ranges]').value=S.ranges;$('[data-every]').value=S.every;$('[data-mergeall]').checked=S.mergeall;$('[data-sep]').checked=S.sep;
  update();
}
const save=()=>saveSettings('toolbox_split',S);
$$('[data-mode]').forEach(b=>b.onclick=()=>{S.mode=b.dataset.mode;save();sync();});
$$('[data-rk] button').forEach(b=>b.onclick=()=>{S.rk=b.dataset.v;save();sync();});
$('[data-ranges]').oninput=e=>{S.ranges=e.target.value;save();update();};
$('[data-every]').oninput=e=>{S.every=e.target.value;save();update();};
$('[data-mergeall]').onchange=e=>{S.mergeall=e.target.checked;save();update();};
$('[data-sep]').onchange=e=>{S.sep=e.target.checked;save();update();};

/* output plan: list of page groups (1-based) */
function plan(){
  if(!doc)return null;const n=doc.pages;
  if(S.mode==='extract'){const p=[...sel].sort((a,b)=>a-b);if(!p.length)return [];return S.sep?p.map(x=>[x]):[p];}
  if(S.rk==='each')return Array.from({length:n},(_,i)=>[i+1]);
  if(S.rk==='every'){const k=Math.max(1,Math.floor(+S.every||1)),g=[];for(let i=1;i<=n;i+=k)g.push(Array.from({length:Math.min(k,n-i+1)},(_,j)=>i+j));return g;}
  const g=parseGroups(S.ranges,n);if(g===null)return null;
  return S.mergeall&&g.length?[g.flat()]:g;
}
function update(){
  const p=plan(),btn=$('[data-go]');
  $('[data-ranges]').classList.toggle('bad',S.mode==='range'&&S.rk==='custom'&&!!S.ranges.trim()&&p===null);
  btn.disabled=!doc||!p||!p.length;
  btn.textContent=!doc?'Split PDF':!p||!p.length?(S.mode==='extract'?'Pick some pages':'Type some ranges'):
    p.length===1?`Save ${p[0].length} page${p[0].length>1?'s':''} as a PDF`:`Split into ${p.length} PDFs`;
  // label each page with the part it ends up in
  const where=new Map();(p||[]).forEach((g,i)=>g.forEach(pg=>{if(!where.has(pg))where.set(pg,i+1);}));
  cards.querySelectorAll('.card').forEach(c=>{
    const pg=+c.dataset.pg,t=c.querySelector('.tag');
    c.classList.toggle('sel',S.mode==='extract'&&sel.has(pg));
    t.textContent=S.mode==='range'?(where.has(pg)?'PART '+where.get(pg):'—'):(sel.has(pg)?'✓ KEEP':'');
    t.hidden=!t.textContent;
  });
  $('.wt').textContent=doc?`Pages (${doc.pages})`:'Pages';
}

async function load(f){
  clearResult();sel.clear();
  tvMessage(res,'Loading PDF engine…','This happens once per visit.');
  const bytes=new Uint8Array(await f.arrayBuffer());
  try{
    const {PDFDocument}=await pdfLib();
    $('[data-note]').hidden=true;
    const d=await PDFDocument.load(bytes,{updateMetadata:false});
    doc={file:f,name:f.name,size:f.size,bytes,pages:d.getPageCount()};
    clearResult();
  }catch(e){
    doc=null;cards.innerHTML='';$('[data-bar]').hidden=true;
    if(/could not load/i.test(e.message))$('[data-note]').hidden=false;
    tvMessage(res,'Couldn\'t open this PDF',/encrypt/i.test(e.message)?'It is password-protected. Unlock it first.':/could not load/i.test(e.message)?'Check your internet connection and try again.':'The file may be damaged.');
    return;
  }
  $('[data-bar]').hidden=false;$('.drop').classList.add('compact');
  $('[data-stat]').textContent=`${doc.name} · ${doc.pages} pages · ${fmt(doc.size)}`;
  cards.innerHTML=Array.from({length:doc.pages},(_,i)=>`<div class="card" data-pg="${i+1}" style="cursor:pointer"><div class="pic"><span class="num">${i+1}</span><span class="tag" hidden></span></div></div>`).join('');
  sync();
  // thumbnails, one at a time
  const mine=doc;
  try{
    const pdfjs=await getPdfJs(),pd=await pdfjs.getDocument({data:bytes.slice()}).promise;
    for(let i=1;i<=Math.min(pd.numPages,300)&&doc===mine;i++){
      const page=await pd.getPage(i),vp=page.getViewport({scale:1}),c=await renderPdfPage(page,150/Math.max(vp.width,vp.height));
      const pic=cards.querySelector(`.card[data-pg="${i}"] .pic`);if(pic)pic.prepend(c);page.cleanup();
    }
    pd.destroy();
  }catch(e){}
}
cards.addEventListener('click',e=>{
  const c=e.target.closest('.card[data-pg]');if(!c||!doc)return;
  if(S.mode!=='extract'){S.mode='extract';save();sync();}
  const pg=+c.dataset.pg;sel.has(pg)?sel.delete(pg):sel.add(pg);syncPickText();update();
});
function syncPickText(){
  const p=[...sel].sort((a,b)=>a-b),parts=[];
  for(let i=0;i<p.length;){let j=i;while(j+1<p.length&&p[j+1]===p[j]+1)j++;parts.push(i===j?p[i]:`${p[i]}-${p[j]}`);i=j+1;}
  $('[data-picktxt]').value=parts.join(', ');
}
$('[data-picktxt]').oninput=e=>{if(!doc)return;const p=parsePages(e.target.value,doc.pages);e.target.classList.toggle('bad',p===null);if(p){sel.clear();p.forEach(x=>sel.add(x));update();}};
$$('[data-pick]').forEach(b=>b.onclick=()=>{
  if(!doc)return;const k=b.dataset.pick,n=doc.pages;
  if(k==='none')sel.clear();
  else if(k==='inv'){for(let i=1;i<=n;i++)sel.has(i)?sel.delete(i):sel.add(i);}
  else{sel.clear();for(let i=1;i<=n;i++)if(k==='all'||(k==='odd'&&i%2)||(k==='even'&&!(i%2)))sel.add(i);}
  syncPickText();update();
});
$('[data-clear]').onclick=()=>{doc=null;sel.clear();cards.innerHTML='';$('[data-bar]').hidden=true;$('.drop').classList.remove('compact');clearResult();update();};
function clearResult(){res.hidden=true;res.innerHTML='';}

const label=g=>{const a=g[0],b=g[g.length-1];return g.length===1?`page-${a}`:(b-a+1===g.length?`pages-${a}-${b}`:`pages-${a}-etc`);};
$('[data-go]').onclick=async()=>{
  const p=plan();if(!doc||!p||!p.length)return;
  const btn=$('[data-go]');btn.disabled=true;
  try{
    const {PDFDocument}=await pdfLib(),src=await PDFDocument.load(doc.bytes),base=baseName(doc.name),outs=[];
    for(let i=0;i<p.length;i++){
      tvProgress(res,'Splitting…',i,p.length);
      const out=await PDFDocument.create();
      for(const pg of await out.copyPages(src,p[i].map(x=>x-1)))out.addPage(pg);
      outs.push({name:`${base}-${label(p[i])}.pdf`,blob:new Blob([await out.save()],{type:'application/pdf'}),pages:p[i].length});
    }
    const names=uniqueNames(outs.map(o=>o.name));outs.forEach((o,i)=>o.name=names[i]);
    const total=outs.reduce((a,o)=>a+o.blob.size,0);
    const all=async()=>outs.length===1?download(outs[0].blob,outs[0].name):download(await makeZip(outs),base+'-split.zip');
    res.hidden=false;
    res.innerHTML=`<div class="head"><div class="info"><b class="t">${outs.length} PDF${outs.length>1?'s':''} ready</b><span class="mono">${fmt(total)} total</span></div><button type="button" class="btn primary" data-all>${outs.length>1?'Download all (.zip)':'Download'}</button></div>
      <div class="rows">${outs.map((o,i)=>`<div class="line"><span class="nm">${esc(o.name)}</span><span class="mono">${o.pages} page${o.pages>1?'s':''} · ${fmt(o.blob.size)}</span><button type="button" class="tool" data-one="${i}">Download</button></div>`).join('')}</div>`;
    res.querySelector('[data-all]').onclick=all;
    res.querySelectorAll('[data-one]').forEach(b=>b.onclick=()=>download(outs[+b.dataset.one].blob,outs[+b.dataset.one].name));
    await all();
  }catch(e){tvMessage(res,'Couldn\'t split',e.message||String(e));}
  btn.disabled=false;update();
};
sync();
})();
