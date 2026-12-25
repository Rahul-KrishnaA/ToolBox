/* Compress PDF: runs inside #view-compress.
   Re-draws each page with pdf.js and rebuilds the PDF with compressed images (kit.js buildPDF). */
(()=>{
const sc=tvScope('view-compress'),{root,$,$$}=sc;
root.innerHTML=tvShell({
  h1:'Big PDF in.<br>Small PDF out.',
  p:'',
  panelTitle:'Compression',
  panel:`<div class="sec"><div class="lab"><span class="n">01</span> Level</div>
      <div class="modes">
        <button type="button" data-lv="extreme"><span><b>Extreme</b><small>Smallest file, lower quality</small></span></button>
        <button type="button" data-lv="recommended"><span><b>Recommended</b><small>Good quality, good compression</small></span></button>
        <button type="button" data-lv="less"><span><b>Less</b><small>High quality, less compression</small></span></button>
      </div></div>
    <div class="sec"><div class="lab"><span class="n">02</span> Size limit</div>
      <label class="check" style="margin-top:0"><input type="checkbox" data-useT><span>Keep each PDF under a size</span></label>
      <div class="row" data-trow><input class="num" type="number" min="1" step="any" data-tval><select class="sel" data-tunit style="flex:0 0 76px"><option>KB</option><option>MB</option></select></div>
      <div class="chips" data-trow><button type="button" class="chip" data-t="200">200 KB</button><button type="button" class="chip" data-t="500">500 KB</button><button type="button" class="chip" data-t="1024">1 MB</button><button type="button" class="chip" data-t="2048">2 MB</button><button type="button" class="chip" data-t="5120">5 MB</button></div>
    </div>
    <details><summary>More options</summary><div class="in">
      <label class="check" style="margin-top:0"><input type="checkbox" data-gray><span>Black &amp; white (smaller)</span></label>
      <p class="hint">Pages are redrawn as images, so text can't be selected or searched afterwards. Best for scans and photo-heavy PDFs.</p>
    </div></details>
    <div class="go"><button type="button" class="btn primary" data-go disabled>Compress PDF</button></div>`,
  workTitle:'PDFs',
  work:tvDropHTML('Drop PDFs here','or click to choose · several at once is fine','application/pdf,.pdf')+
    `<div class="notice" data-note hidden><b>Couldn't load the PDF engine.</b> Check your internet connection and try again.</div>
     <div class="rows" data-rows></div><div class="result" data-result hidden></div>`
});
const LEVELS={extreme:[72,.45],recommended:[110,.62],less:[150,.78]};
const LADDER=[[150,.78],[130,.7],[110,.62],[96,.55],[85,.48],[72,.42],[60,.36],[50,.3],[40,.25]];
const DEF={lv:'recommended',useT:false,tval:'1',tunit:'MB',gray:false};
let S=loadSettings('toolbox_compress',DEF);
const docs=[];let uid=0,busy=false;const rows=$('[data-rows]'),res=$('[data-result]');
tvDrop(sc,addFiles);
const save=()=>saveSettings('toolbox_compress',S);
function sync(){
  $$('[data-lv]').forEach(b=>b.classList.toggle('on',b.dataset.lv===S.lv));
  $('[data-useT]').checked=S.useT;$('[data-tval]').value=S.tval;$('[data-tunit]').value=S.tunit;$('[data-gray]').checked=S.gray;
  $$('[data-trow]').forEach(r=>r.hidden=!S.useT);
  const n=docs.length,go=$('[data-go]');go.disabled=busy||!n;
  go.textContent=busy?'Compressing…':n>1?`Compress ${n} PDFs`:'Compress PDF';
}
$$('[data-lv]').forEach(b=>b.onclick=()=>{S.lv=b.dataset.lv;save();sync();});
$('[data-useT]').onchange=e=>{S.useT=e.target.checked;save();sync();};
$('[data-tval]').oninput=e=>{S.tval=e.target.value;save();};
$('[data-tunit]').onchange=e=>{S.tunit=e.target.value;save();};
$('[data-gray]').onchange=e=>{S.gray=e.target.checked;save();};
$$('[data-t]').forEach(b=>b.onclick=()=>{const k=+b.dataset.t;if(k>=1024){S.tval=String(k/1024);S.tunit='MB';}else{S.tval=String(k);S.tunit='KB';}S.useT=true;save();sync();});

async function addFiles(files){
  const ok=files.filter(isPdf);if(!ok.length){toast('Those aren\'t PDFs');return;}
  for(const f of ok)docs.push({id:++uid,file:f,name:f.name,size:f.size,bytes:new Uint8Array(await f.arrayBuffer())});
  res.hidden=true;draw();
  if(S.useT){
    tvMessage(res,'Loading PDF engine…','This happens once per visit.');
    getPdfJs().then(()=>{$('[data-note]').hidden=true;if(res.textContent.includes('Loading PDF engine'))res.hidden=true;},()=>{$('[data-note]').hidden=false;res.hidden=true;});
  }
}
function draw(){
  $('.drop').classList.toggle('compact',docs.length>0);
  $('.wt').textContent=docs.length?`PDFs (${docs.length})`:'PDFs';
  rows.innerHTML=docs.map(d=>`<div class="line" data-id="${d.id}"><span class="nm" title="${esc(d.name)}">${esc(d.name)}</span>
    <span class="mono">${fmt(d.size)}${d.out?` → <b>${fmt(d.out.blob.size)}</b>`:''}</span>
    ${d.out?`<span class="delta" title="${esc(d.out.method||'compression')}">${d.out.kept?(d.out.method||'retained'):'−'+Math.max(0,Math.round((1-d.out.blob.size/d.size)*100))+'%'}</span><button type="button" class="tool" data-dl="${d.id}">Download</button>`:''}
    ${d.status?`<span class="mono">${esc(d.status)}</span>`:''}
    <button type="button" class="tool" data-rm="${d.id}" title="Remove">✕</button>${d.err?`<div class="err" style="width:100%;padding:0">${esc(d.err)}</div>`:''}</div>`).join('');
  sync();
}
rows.addEventListener('click',e=>{
  const rm=e.target.closest('[data-rm]');if(rm){const i=docs.findIndex(d=>d.id==rm.dataset.rm);if(i>=0)docs.splice(i,1);draw();return;}
  const dl=e.target.closest('[data-dl]');if(dl){const d=docs.find(x=>x.id==dl.dataset.dl);if(d?.out)download(d.out.blob,d.out.name);}
});

async function rebuild(pdf,dpi,q,gray,onPage){
  const pages=[];
  for(let i=1;i<=pdf.numPages;i++){
    onPage?.(i);
    const page=await pdf.getPage(i),vp=page.getViewport({scale:1});
    let c=await renderPdfPage(page,dpi/72);
    if(gray){const g=document.createElement('canvas');g.width=c.width;g.height=c.height;const x=g.getContext('2d');x.filter='grayscale(1)';x.drawImage(c,0,0);c=g;}
    const blob=await canvasBlob(c,'image/jpeg',q);
    pages.push({pw:vp.width,ph:vp.height,dx:0,dy:0,dw:vp.width,dh:vp.height,img:{bytes:new Uint8Array(await blob.arrayBuffer()),w:c.width,h:c.height}});
    c.width=c.height=0;page.cleanup();
  }
  return pages;
}
async function structurePreservingSave(bytes){
  const {PDFDocument}=await pdfLib();
  const pdf=await PDFDocument.load(bytes,{updateMetadata:false,ignoreEncryption:true});
  const saved=await pdf.save({useObjectStreams:true,updateFieldAppearances:false});
  return new Blob([saved],{type:'application/pdf'});
}
$('[data-go]').onclick=async()=>{
  if(busy)return;
  const btn=$('[data-go]');busy=true;btn.disabled=true;res.hidden=true;sync();
  let pdfjs;
  const target=S.useT?Math.max(1,(+S.tval||1)*(S.tunit==='MB'?1048576:1024)):0;
  if(target){
    tvMessage(res,'Loading PDF engine…','This happens once per visit.');
    try{pdfjs=await getPdfJs();$('[data-note]').hidden=true;res.hidden=true;}catch(e){$('[data-note]').hidden=false;res.hidden=true;busy=false;sync();return;}
  }
  for(const d of docs){
    d.err='';d.out=null;
    try{
      if(!target){
        d.status='Structure-preserving re-save';
        draw();
        let saved;
        try{saved=await structurePreservingSave(d.bytes);}
        catch(e){d.status='';d.out={blob:new Blob([d.bytes],{type:'application/pdf'}),name:baseName(d.name)+'_compressed.pdf',kept:true,method:'structure-preserving re-save'};d.err='The structure-preserving re-save could not read or process this PDF; original retained.';draw();continue;}
        d.status='';
        const name=baseName(d.name)+'_compressed.pdf';
        if(saved.size<d.size){d.out={blob:saved,name,method:'structure-preserving re-save'};}
        else{d.out={blob:new Blob([d.bytes],{type:'application/pdf'}),name,kept:true,method:'structure-preserving re-save'};d.err='The structure-preserving re-save could not beat the original size; original retained.';}
        draw();
        continue;
      }
      d.status='Structure-preserving re-save';
      draw();
      let structure=null;
      try{
        const saved=await structurePreservingSave(d.bytes);
        if(saved.size<d.size)structure=saved;
        if(structure&&structure.size<=target){d.status='';d.out={blob:structure,name:baseName(d.name)+'_compressed.pdf',method:'structure-preserving re-save'};draw();continue;}
      }catch(e){}
      d.status='';
      if(!pdfjs){
        tvMessage(res,'Loading PDF engine…','This happens once per visit.');
        try{pdfjs=await getPdfJs();$('[data-note]').hidden=true;res.hidden=true;}catch(e){$('[data-note]').hidden=false;res.hidden=true;busy=false;sync();return;}
      }
      const pdf=await pdfjs.getDocument({data:d.bytes.slice()}).promise;
      const tries=target?LADDER.slice(Math.max(0,LADDER.findIndex(([dpi])=>dpi<=LEVELS[S.lv][0]))):[LEVELS[S.lv]];
      let raster=null;
      for(let t=0;t<tries.length;t++){
        const [dpi,q]=tries[t];
        const pages=await rebuild(pdf,dpi,q,S.gray,i=>{d.status=`page ${i}/${pdf.numPages}${tries.length>1?` · try ${t+1}`:''}`;draw();});
        const blob=buildPDF(pages,baseName(d.name));
        if(!raster||blob.size<raster.size)raster=blob;
        if(blob.size<=target)break;
      }
      pdf.destroy();
      const name=baseName(d.name)+'_compressed.pdf';
      let best=structure;
      if(raster&&(!best||raster.size<best.size))best=raster;
      if(!best||best.size>=d.size){d.out={blob:new Blob([d.bytes],{type:'application/pdf'}),name,kept:true,method: raster?'rasterized compression':'structure-preserving re-save'};d.err='Compression could not beat the original; original retained.';}
      else{d.out={blob:best,name,method:best===structure?'structure-preserving re-save':'rasterized compression'};if(target&&best.size>target)d.err=`Smallest possible was ${fmt(best.size)}, still over the limit.`;}
    }catch(e){d.err=e?.name==='PasswordException'?'Password-protected. Unlock it first.':'Couldn\'t read this PDF.';}
    d.status='';draw();
  }
  const done=docs.filter(d=>d.out);
  if(done.length){
    const before=done.reduce((a,d)=>a+d.size,0),after=done.reduce((a,d)=>a+d.out.blob.size,0);
    res.hidden=false;
    res.innerHTML=`<div class="head"><div class="info"><b class="t">${fmt(before)} → ${fmt(after)}</b><span class="mono">saved ${Math.max(0,Math.round((1-after/before)*100))}% across ${done.length} PDF${done.length>1?'s':''}</span></div><button type="button" class="btn primary" data-all>${done.length>1?'Download all (.zip)':'Download'}</button></div>`;
    const all=async()=>done.length===1?download(done[0].out.blob,done[0].out.name):download(await makeZip(done.map(d=>({name:d.out.name,blob:d.out.blob}))),'compressed-pdfs.zip');
    res.querySelector('[data-all]').onclick=all;await all();
  }
  busy=false;sync();
};
sync();draw();
})();
