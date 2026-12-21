/* Merge PDF: runs inside #view-merge. Uses pdf-lib (MIT) to join, pdf.js for thumbnails. */
(()=>{
const sc=tvScope('view-merge'),{root,$,$$}=sc;
root.innerHTML=tvShell({
  h1:'Many PDFs in.<br>One PDF out.',
  p:'Drop your PDFs, drag them into order, and get one combined file. Photos and scans can go in too; each becomes a page.',
  panelTitle:'Merge options',
  panel:`<div class="sec"><div class="lab"><span class="n">01</span> Order</div>
      <div class="tools"><button type="button" class="tool" data-sort="az">A→Z</button><button type="button" class="tool" data-sort="za">Z→A</button><button type="button" class="tool" data-sort="rev">Reverse</button></div>
      <p class="hint">Drag the cards to reorder. The first card comes first in the PDF.</p></div>
    <div class="sec"><div class="lab"><span class="n">02</span> File name</div><input class="txt" data-name placeholder="merged"></div>
    <div class="go"><button type="button" class="btn primary" data-go disabled>Merge PDFs</button></div>`,
  workTitle:'Files',
  work:tvDropHTML('Drop PDFs here','or click to choose · images become pages too','application/pdf,.pdf,image/*')+
    `<div class="notice" data-note hidden><b>The PDF engine couldn't load here.</b> Merging uses pdf-lib, which this preview blocks. It works on your live GitHub site.</div>
     <div class="bar" data-bar hidden><div class="stat" data-stat></div><div class="tools"><button type="button" class="tool" data-clear>Clear</button></div></div>
     <div class="cards" data-cards></div><div class="result" data-result hidden></div>`
});
const items=[];let uid=0;
const cards=$('[data-cards]'),res=$('[data-result]');
tvDrop(sc,addFiles);
tvOnShow(sc,()=>pdfLib().then(()=>$('[data-note]').hidden=true,()=>$('[data-note]').hidden=false));

async function thumbFor(it){
  try{
    if(it.kind==='img'){
      const b=await createImageBitmap(it.file,{imageOrientation:'from-image'}),k=160/Math.max(b.width,b.height),c=document.createElement('canvas');
      c.width=Math.max(1,b.width*k);c.height=Math.max(1,b.height*k);c.getContext('2d').drawImage(b,0,0,c.width,c.height);b.close?.();
      return c.toDataURL('image/jpeg',.8);
    }
    const pdfjs=await pdfjsLib(),doc=await pdfjs.getDocument({data:it.bytes.slice()}).promise;
    const page=await doc.getPage(1),vp=page.getViewport({scale:1}),c=await renderPdfPage(page,160/Math.max(vp.width,vp.height));
    const url=c.toDataURL('image/jpeg',.8);doc.destroy();return url;
  }catch(e){return null;}
}
async function addFiles(files){
  const ok=files.filter(f=>isPdf(f)||isImg(f));
  if(!ok.length){toast('Add PDFs or images');return;}
  for(const f of ok){
    const it={id:++uid,file:f,name:f.name||'image.png',size:f.size,kind:isPdf(f)?'pdf':'img',rot:0,pages:1};
    it.bytes=new Uint8Array(await f.arrayBuffer());
    items.push(it);
  }
  clearResult();draw();
  let lib=null;try{lib=await pdfLib();}catch(e){}
  for(const it of items.filter(x=>x.thumb===undefined)){
    it.thumb=null;
    if(it.kind==='pdf'&&lib){
      try{const d=await lib.PDFDocument.load(it.bytes,{updateMetadata:false});it.pages=d.getPageCount();}
      catch(e){it.err=/encrypt/i.test(e.message)?'Password-protected. Unlock it first.':'Couldn\'t read this PDF.';}
    }
    it.thumb=await thumbFor(it);draw();
  }
}
const PDF_ICON='<svg viewBox="0 0 64 64" fill="#fff" stroke="#000" stroke-width="3" stroke-linejoin="round"><path d="M12 4h28l12 12v44H12z"/><path d="M40 4v12h12"/><rect x="18" y="30" width="28" height="12" fill="#000" stroke="none"/></svg>';
function draw(){
  $('[data-bar]').hidden=!items.length;
  $('.drop').classList.toggle('compact',items.length>0);
  $('.wt').textContent=items.length?`Files (${items.length})`:'Files';
  const pages=items.reduce((a,i)=>a+(i.err?0:i.pages),0);
  $('[data-stat]').textContent=`${items.length} file${items.length>1?'s':''} · ${pages} page${pages>1?'s':''} total`;
  const go=$('[data-go]');go.disabled=items.filter(i=>!i.err).length<1||(items.length<2&&items[0]?.kind==='pdf');
  go.textContent=items.length?`Merge ${items.length} file${items.length>1?'s':''}`:'Merge PDFs';
  cards.innerHTML=items.map((it,i)=>`<div class="card" draggable="true" data-id="${it.id}">
    <div class="pic">${it.thumb?`<img src="${it.thumb}" alt="" style="transform:rotate(${it.rot}deg)">`:PDF_ICON}<span class="num">${i+1}</span><span class="tag">${it.kind==='img'?'IMAGE':it.pages+' PG'}</span></div>
    <div class="nm" title="${esc(it.name)}">${esc(it.name)}</div><div class="meta">${fmt(it.size)}</div>${it.err?`<div class="err">${it.err}</div>`:''}
    <div class="acts"><button type="button" data-a="left" title="Move earlier">◀</button><button type="button" data-a="rot" title="Rotate">↻</button><button type="button" data-a="right" title="Move later">▶</button><button type="button" data-a="rm" title="Remove">✕</button></div></div>`).join('')
    +(items.length?`<div class="add" data-add><span>+</span>Add files</div>`:'');
}
cards.addEventListener('click',e=>{
  if(e.target.closest('[data-add]')){$('.drop input').click();return;}
  const b=e.target.closest('[data-a]');if(!b)return;
  const i=items.findIndex(x=>x.id==b.closest('.card').dataset.id);if(i<0)return;
  const a=b.dataset.a;
  if(a==='rm')items.splice(i,1);
  if(a==='rot')items[i].rot=(items[i].rot+90)%360;
  if(a==='left'&&i>0)[items[i-1],items[i]]=[items[i],items[i-1]];
  if(a==='right'&&i<items.length-1)[items[i+1],items[i]]=[items[i],items[i+1]];
  clearResult();draw();
});
tvReorder(cards,items,()=>{clearResult();draw();});
$$('[data-sort]').forEach(b=>b.onclick=()=>{const k=b.dataset.sort;if(k==='rev')items.reverse();else items.sort((a,c)=>k==='az'?nameSort.compare(a.name,c.name):nameSort.compare(c.name,a.name));clearResult();draw();});
$('[data-clear]').onclick=()=>{items.length=0;clearResult();draw();};
function clearResult(){res.hidden=true;res.innerHTML='';}

async function imageAsJpeg(file){
  const b=await createImageBitmap(file,{imageOrientation:'from-image'}),c=document.createElement('canvas');
  c.width=b.width;c.height=b.height;const x=c.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,c.width,c.height);x.drawImage(b,0,0);b.close?.();
  return {bytes:new Uint8Array(await (await canvasBlob(c,'image/jpeg',.9)).arrayBuffer()),w:c.width,h:c.height};
}
$('[data-go]').onclick=async()=>{
  const btn=$('[data-go]');btn.disabled=true;
  try{
    const {PDFDocument,degrees}=await pdfLib(),out=await PDFDocument.create();
    const list=items.filter(i=>!i.err);
    for(let k=0;k<list.length;k++){
      const it=list[k];tvProgress(res,'Merging…',k,list.length);
      if(it.kind==='pdf'){
        const src=await PDFDocument.load(it.bytes);
        for(const p of await out.copyPages(src,src.getPageIndices())){
          if(it.rot)p.setRotation(degrees((p.getRotation().angle+it.rot)%360));
          out.addPage(p);
        }
      }else{
        const im=await imageAsJpeg(it.file),img=await out.embedJpg(im.bytes),w=im.w*.75,h=im.h*.75;
        const p=out.addPage([w,h]);p.drawImage(img,{x:0,y:0,width:w,height:h});if(it.rot)p.setRotation(degrees(it.rot));
      }
    }
    out.setProducer('Toolbox');out.setCreator('Toolbox');
    const blob=new Blob([await out.save()],{type:'application/pdf'});
    const name=(($('[data-name]').value||'').trim().replace(/\.pdf$/i,'')||'merged')+'.pdf';
    res.hidden=false;
    res.innerHTML=`<div class="head"><div class="info"><b class="t">${esc(name)}</b><span class="mono">${out.getPageCount()} pages · ${fmt(blob.size)}</span></div><button type="button" class="btn primary" data-dl>Download again</button></div>`;
    res.querySelector('[data-dl]').onclick=()=>download(blob,name);
    download(blob,name);toast('Merged');
  }catch(e){tvMessage(res,'Couldn\'t merge',e.message||String(e));}
  btn.disabled=false;draw();
};
draw();
})();
