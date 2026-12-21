/* Sign PDF: runs inside #view-sign. pdf.js shows pages, pdf-lib writes the signature in. */
(()=>{
const sc=tvScope('view-sign'),{root,$,$$}=sc;
const SIG_FONTS=[['"Segoe Script","Brush Script MT","Lucida Handwriting",cursive','Script'],['"Lucida Handwriting","Segoe Print","Comic Sans MS",cursive','Hand'],['"Brush Script MT","Segoe Script",cursive','Brush']];
root.innerHTML=tvShell({
  h1:'Sign it.<br>Without printing it.',
  p:'Draw, type or upload your signature, drop it on the page, add a date, and download the signed PDF.',
  badge:'Your PDF and signature stay on this computer. Nothing is uploaded.',
  panelTitle:'Signature',
  panel:`<div class="sec"><div class="lab"><span class="n">01</span> Your signature</div>
      <div class="seg" data-sm><button type="button" data-v="draw">Draw</button><button type="button" data-v="type">Type</button><button type="button" data-v="upload">Upload</button></div>
      <div data-m="draw" style="margin-top:10px"><canvas class="pad" data-pad></canvas><div class="row"><span>Pen</span><div class="tools" data-pens><button type="button" class="tool" data-pen="#111111">Black</button><button type="button" class="tool" data-pen="#1a3fa8">Blue</button></div><button type="button" class="tool" data-padclear style="margin-left:auto">Clear</button></div></div>
      <div data-m="type"><div class="row"><input class="txt" data-name placeholder="Your full name"></div><div class="fontpick" data-fonts>${SIG_FONTS.map(([f,l],i)=>`<button type="button" data-fi="${i}" style="font-family:${f.replace(/"/g,"'")}">${l}</button>`).join('')}</div></div>
      <div data-m="upload"><div class="row"><button type="button" class="tool" data-up>Choose image…</button><span class="mono" data-upname style="min-width:0">none yet</span><input type="file" accept="image/*" data-upfile hidden></div>
        <label class="check"><input type="checkbox" data-white checked><span>Remove white background</span></label></div>
      <button type="button" class="btn primary" data-add disabled style="width:100%;margin-top:12px">Place signature on page</button></div>
    <div class="sec"><div class="lab"><span class="n">02</span> Add more</div>
      <div class="tools"><button type="button" class="tool" data-addtext>+ Text</button><button type="button" class="tool" data-adddate>+ Today's date</button><button type="button" class="tool" data-addinit>+ Initials</button></div>
      <p class="hint">Drag to move. Drag the corner to resize. Double-click text to edit. Select and press Delete to remove.</p></div>
    <div class="go"><button type="button" class="btn primary" data-go disabled>Download signed PDF</button></div>`,
  workTitle:'Document',
  work:tvDropHTML('Drop a PDF here','or click to choose · one file','application/pdf,.pdf',false)+
    `<div class="notice" data-note hidden><b>The PDF engine couldn't load here.</b> Signing uses pdf.js and pdf-lib, which this preview blocks. It works on your live GitHub site.</div>
     <div class="pages" data-pages></div><div class="result" data-result hidden></div>`
});
let S=loadSettings('toolbox_sign',{sm:'draw',pen:'#111111',name:'',fi:0,white:true});
const save=()=>saveSettings('toolbox_sign',S);
let doc=null,pages=[],items=[],uid=0,selId=null,curPage=0,upload=null;
const pagesEl=$('[data-pages]'),res=$('[data-result]');
tvDrop(sc,files=>{const f=files.find(isPdf);if(f)load(f);else toast('That isn\'t a PDF');});
tvOnShow(sc,()=>{sizePad();Promise.all([pdfjsLib(),pdfLib()]).then(()=>$('[data-note]').hidden=true,()=>$('[data-note]').hidden=false);if(doc)relayout();});

/* ---------- signature sources ---------- */
const pad=$('[data-pad]'),px=pad.getContext('2d');let inked=false,stroke=null;
function sizePad(){const r=pad.getBoundingClientRect();if(!r.width)return;const d=devicePixelRatio||1;if(pad.width===Math.round(r.width*d))return;pad.width=Math.round(r.width*d);pad.height=Math.round(r.height*d);inked=false;updateAdd();}
pad.addEventListener('pointerdown',e=>{sizePad();pad.setPointerCapture(e.pointerId);const r=pad.getBoundingClientRect(),d=pad.width/r.width;stroke={d,pts:[[(e.clientX-r.left)*d,(e.clientY-r.top)*d]]};});
pad.addEventListener('pointermove',e=>{
  if(!stroke)return;const r=pad.getBoundingClientRect(),p=[(e.clientX-r.left)*stroke.d,(e.clientY-r.top)*stroke.d],q=stroke.pts[stroke.pts.length-1];
  px.strokeStyle=S.pen;px.lineWidth=2.6*stroke.d;px.lineCap=px.lineJoin='round';px.beginPath();px.moveTo(q[0],q[1]);
  px.quadraticCurveTo(q[0],q[1],(q[0]+p[0])/2,(q[1]+p[1])/2);px.lineTo(p[0],p[1]);px.stroke();stroke.pts.push(p);inked=true;updateAdd();
});
['pointerup','pointercancel'].forEach(ev=>pad.addEventListener(ev,()=>{stroke=null;}));
$('[data-padclear]').onclick=()=>{px.clearRect(0,0,pad.width,pad.height);inked=false;updateAdd();};
function trim(c){
  const x=c.getContext('2d'),{width:w,height:h}=c,d=x.getImageData(0,0,w,h).data;let t=h,l=w,b=-1,r=-1;
  for(let y=0;y<h;y++)for(let xx=0;xx<w;xx++)if(d[(y*w+xx)*4+3]>8){if(y<t)t=y;if(y>b)b=y;if(xx<l)l=xx;if(xx>r)r=xx;}
  if(b<0)return null;const p=6,o=document.createElement('canvas');o.width=r-l+1+p*2;o.height=b-t+1+p*2;o.getContext('2d').drawImage(c,l-p,t-p,o.width,o.height,0,0,o.width,o.height);return o;
}
function textCanvas(txt,font,color){
  const c=document.createElement('canvas'),x=c.getContext('2d'),fs=120;x.font=`${fs}px ${font}`;
  c.width=Math.ceil(x.measureText(txt).width+fs*.6);c.height=Math.ceil(fs*1.7);
  x.font=`${fs}px ${font}`;x.fillStyle=color;x.textBaseline='middle';x.fillText(txt,fs*.3,c.height/2);return trim(c);
}
function sigCanvas(){
  if(S.sm==='draw')return inked?trim(pad):null;
  if(S.sm==='type')return S.name.trim()?textCanvas(S.name.trim(),SIG_FONTS[S.fi][0],S.pen):null;
  if(!upload)return null;
  const c=document.createElement('canvas');c.width=upload.width;c.height=upload.height;const x=c.getContext('2d');x.drawImage(upload,0,0);
  if(S.white){const im=x.getImageData(0,0,c.width,c.height),d=im.data;for(let i=0;i<d.length;i+=4){const m=Math.min(d[i],d[i+1],d[i+2]);if(m>235)d[i+3]=0;else if(m>200)d[i+3]=Math.round(d[i+3]*(235-m)/35);}x.putImageData(im,0,0);}
  return trim(c)||c;
}
function syncSig(){
  $$('[data-sm] button').forEach(b=>b.classList.toggle('on',b.dataset.v===S.sm));
  $$('[data-m]').forEach(m=>m.hidden=m.dataset.m!==S.sm);
  $$('[data-pen]').forEach(b=>b.classList.toggle('on',b.dataset.pen===S.pen));
  $$('[data-fi]').forEach(b=>{b.classList.toggle('on',+b.dataset.fi===S.fi);b.textContent=S.name.trim()||SIG_FONTS[b.dataset.fi][1];b.style.color=S.pen;});
  $('[data-name]').value=S.name;$('[data-white]').checked=S.white;
  if(S.sm==='draw')requestAnimationFrame(sizePad);
  updateAdd();
}
function updateAdd(){
  const has=S.sm==='draw'?inked:S.sm==='type'?!!S.name.trim():!!upload;
  $('[data-add]').disabled=!doc||!has;$('[data-go]').disabled=!doc||!items.length;
  ['[data-addtext]','[data-adddate]','[data-addinit]'].forEach(s=>$(s).disabled=!doc);
}
$$('[data-sm] button').forEach(b=>b.onclick=()=>{S.sm=b.dataset.v;save();syncSig();});
$$('[data-pen]').forEach(b=>b.onclick=()=>{S.pen=b.dataset.pen;save();syncSig();});
$('[data-name]').oninput=e=>{S.name=e.target.value;save();$$('[data-fi]').forEach(b=>b.textContent=S.name.trim()||SIG_FONTS[b.dataset.fi][1]);updateAdd();};
$$('[data-fi]').forEach(b=>b.onclick=()=>{S.fi=+b.dataset.fi;save();syncSig();});
$('[data-white]').onchange=e=>{S.white=e.target.checked;save();};
$('[data-up]').onclick=()=>$('[data-upfile]').click();
$('[data-upfile]').onchange=async e=>{const f=e.target.files[0];e.target.value='';if(!f)return;try{upload=await createImageBitmap(f);$('[data-upname]').textContent=f.name;updateAdd();}catch(err){toast('Couldn\'t read that image');}};

/* ---------- document ---------- */
async function load(f){
  res.hidden=true;items=[];selId=null;pagesEl.innerHTML='';
  let pdfjs;
  try{pdfjs=await pdfjsLib();await pdfLib();}catch(e){$('[data-note]').hidden=false;return;}
  const bytes=new Uint8Array(await f.arrayBuffer());
  try{doc?.pdf?.destroy?.();doc={name:f.name,bytes,pdf:await pdfjs.getDocument({data:bytes.slice()}).promise};}
  catch(e){doc=null;tvMessage(res,'Couldn\'t open this PDF',e?.name==='PasswordException'?'It is password-protected. Unlock it first.':'The file may be damaged.');updateAdd();return;}
  $('.drop').classList.add('compact');$('.wt').textContent=`${f.name} · ${doc.pdf.numPages} page${doc.pdf.numPages>1?'s':''}`;
  pages=[];
  for(let i=0;i<doc.pdf.numPages;i++){
    const page=await doc.pdf.getPage(i+1),vp=page.getViewport({scale:1});
    const w=document.createElement('div');w.className='pgw';w.dataset.i=i;w.innerHTML=`<span class="pnum">${i+1}</span>`;
    pagesEl.appendChild(w);pages.push({w,page,vw:vp.width,vh:vp.height,c:null});
  }
  curPage=0;relayout();updateAdd();
  for(const p of pages){const c=await renderPdfPage(p.page,(p.w.clientWidth/p.vw)*(devicePixelRatio||1)*1.2);p.c=c;p.w.prepend(c);p.page.cleanup();}
}
function relayout(){
  if(!doc)return;
  const avail=Math.max(260,Math.min(880,pagesEl.clientWidth-12));
  for(const p of pages){const W=avail,H=W*p.vh/p.vw;p.w.style.width=W+'px';p.w.style.height=H+'px';p.w.classList.toggle('cur',+p.w.dataset.i===curPage);}
  drawItems();
}
window.addEventListener('resize',()=>{if(sc.on())relayout();});

/* ---------- placed items ---------- */
function visiblePage(){
  let best=curPage,bd=1e9;const mid=window.innerHeight/2;
  pages.forEach((p,i)=>{const r=p.w.getBoundingClientRect();const d=r.top<=mid&&r.bottom>=mid?0:Math.min(Math.abs(r.top-mid),Math.abs(r.bottom-mid));if(d<bd){bd=d;best=i;}});
  return best;
}
function addImage(c,widthFrac){
  const i=visiblePage(),p=pages[i],ar=c.width/c.height,w=widthFrac,h=w*p.vw/p.vh/ar;
  items.push({id:++uid,kind:'img',page:i,src:c.toDataURL('image/png'),ar,x:(1-w)/2,y:Math.max(0,Math.min(.62,1-h)),w,h});selId=uid;curPage=i;relayout();updateAdd();
}
function addText(txt){
  const i=visiblePage();items.push({id:++uid,kind:'text',page:i,text:txt,fs:.022,x:.12,y:.7,w:.2,h:.03,color:'#111111'});selId=uid;curPage=i;relayout();updateAdd();
}
$('[data-add]').onclick=()=>{const c=sigCanvas();if(c)addImage(c,.28);};
$('[data-addtext]').onclick=()=>addText('Your text');
$('[data-adddate]').onclick=()=>addText(new Date().toLocaleDateString('en-GB'));
$('[data-addinit]').onclick=()=>{const n=(S.name||'').trim();const ini=n?n.split(/\s+/).map(s=>s[0].toUpperCase()).join(''):'';const c=ini?textCanvas(ini,SIG_FONTS[S.fi][0],S.pen):sigCanvas();if(c)addImage(c,.1);else toast('Type your name above first');};
function drawItems(){
  pages.forEach(p=>p.w.querySelectorAll('.it').forEach(n=>n.remove()));
  for(const it of items){
    const p=pages[it.page];if(!p)continue;
    const el=document.createElement('div');el.className='it'+(it.id===selId?' sel':'');el.dataset.id=it.id;
    el.style.left=it.x*100+'%';el.style.top=it.y*100+'%';
    if(it.kind==='img'){el.style.width=it.w*100+'%';el.style.height=it.h*100+'%';el.innerHTML=`<img src="${it.src}" alt="">`;}
    else{el.innerHTML=`<div class="tx" spellcheck="false" style="font-size:${it.fs*p.w.clientHeight}px;color:${it.color}">${esc(it.text)}</div>`;}
    el.insertAdjacentHTML('beforeend','<i class="rs" data-rs></i><b class="x" data-del title="Remove">✕</b>');
    p.w.appendChild(el);
    if(it.kind==='text'){it.w=el.offsetWidth/p.w.clientWidth;it.h=el.offsetHeight/p.w.clientHeight;}
  }
}
let drag=null;
pagesEl.addEventListener('pointerdown',e=>{
  const pw=e.target.closest('.pgw');if(pw){curPage=+pw.dataset.i;pages.forEach((p,i)=>p.w.classList.toggle('cur',i===curPage));}
  const el=e.target.closest('.it');
  if(!el){if(selId){selId=null;drawItems();}return;}
  const it=items.find(x=>x.id==el.dataset.id);
  if(e.target.closest('[data-del]')){items=items.filter(x=>x!==it);selId=null;drawItems();updateAdd();return;}
  if(e.target.isContentEditable)return;
  e.preventDefault();
  if(selId!==it.id){selId=it.id;pagesEl.querySelectorAll('.it').forEach(n=>n.classList.toggle('sel',n.dataset.id==selId));}
  const p=pages[it.page].w;drag={it,el,rs:!!e.target.closest('[data-rs]'),x:e.clientX,y:e.clientY,o:{...it},W:p.clientWidth,H:p.clientHeight};
  el.setPointerCapture(e.pointerId);
});
pagesEl.addEventListener('pointermove',e=>{
  if(!drag)return;const {it,el,o,W,H}=drag,dx=(e.clientX-drag.x)/W,dy=(e.clientY-drag.y)/H;
  if(drag.rs){
    if(it.kind==='img'){it.w=Math.min(1-it.x,Math.max(.03,o.w+dx));it.h=it.w*W/H/it.ar;el.style.width=it.w*100+'%';el.style.height=it.h*100+'%';}
    else{it.fs=Math.max(.008,Math.min(.15,o.fs*(1+dy/Math.max(.01,o.h))));el.firstChild.style.fontSize=it.fs*H+'px';}
  }else{
    it.x=Math.min(Math.max(0,o.x+dx),1-it.w);it.y=Math.min(Math.max(0,o.y+dy),1-it.h);el.style.left=it.x*100+'%';el.style.top=it.y*100+'%';
  }
});
pagesEl.addEventListener('pointerup',()=>{if(drag&&drag.it.kind==='text'){drag.it.w=drag.el.offsetWidth/drag.W;drag.it.h=drag.el.offsetHeight/drag.H;}drag=null;});
pagesEl.addEventListener('dblclick',e=>{const t=e.target.closest('.tx');if(!t)return;t.contentEditable='true';t.focus();document.getSelection().selectAllChildren(t);});
pagesEl.addEventListener('focusout',e=>{const t=e.target.closest('.tx');if(!t)return;t.contentEditable='false';const it=items.find(x=>x.id==t.parentElement.dataset.id);if(it){it.text=t.textContent.trim()||' ';const p=pages[it.page].w;it.w=t.parentElement.offsetWidth/p.clientWidth;it.h=t.parentElement.offsetHeight/p.clientHeight;}});
pagesEl.addEventListener('keydown',e=>{if(e.target.classList?.contains('tx')&&e.key==='Enter'){e.preventDefault();e.target.blur();}});
document.addEventListener('keydown',e=>{if(!sc.on()||!selId||document.activeElement?.isContentEditable||/INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName))return;if(e.key==='Delete'||e.key==='Backspace'){items=items.filter(x=>x.id!==selId);selId=null;drawItems();updateAdd();}});

/* ---------- write the PDF ---------- */
function textPng(it,hPt){
  const fsPx=Math.max(24,hPt*4/1.25),c=document.createElement('canvas'),x=c.getContext('2d'),font=`${fsPx}px "Segoe UI",Geneva,Verdana,sans-serif`;
  x.font=font;c.width=Math.ceil(x.measureText(it.text).width)+2;c.height=Math.ceil(fsPx*1.25);
  x.font=font;x.fillStyle=it.color;x.textBaseline='middle';x.fillText(it.text,1,c.height/2);return c;
}
$('[data-go]').onclick=async()=>{
  if(!doc||!items.length)return;const btn=$('[data-go]');btn.disabled=true;
  try{
    const {PDFDocument,degrees}=await pdfLib(),pdf=await PDFDocument.load(doc.bytes);
    pagesEl.querySelectorAll('.tx').forEach(t=>t.blur());
    for(const it of items){
      const page=pdf.getPage(it.page),cb=page.getCropBox(),W=cb.width,H=cb.height,r=((page.getRotation().angle%360)+360)%360;
      const Vw=r%180?H:W,Vh=r%180?W:H,u=it.x,v=it.y+it.h;
      let x,y;
      if(r===90){x=v*W;y=u*H;}else if(r===180){x=W-u*W;y=v*H;}else if(r===270){x=W-v*W;y=H-u*H;}else{x=u*W;y=H-v*H;}
      let png,wPt=it.w*Vw,hPt=it.h*Vh;
      if(it.kind==='img')png=it.src;
      else{const c=textPng(it,hPt);wPt=hPt*c.width/c.height;png=c.toDataURL('image/png');}
      const img=await pdf.embedPng(png);
      page.drawImage(img,{x:cb.x+x,y:cb.y+y,width:wPt,height:hPt,rotate:degrees(r)});
    }
    const blob=new Blob([await pdf.save()],{type:'application/pdf'}),name=baseName(doc.name)+'_signed.pdf';
    res.hidden=false;res.innerHTML=`<div class="head"><div class="info"><b class="t">${esc(name)}</b><span class="mono">${items.length} item${items.length>1?'s':''} placed · ${fmt(blob.size)}</span></div><button type="button" class="btn primary" data-dl>Download again</button></div>`;
    res.querySelector('[data-dl]').onclick=()=>download(blob,name);download(blob,name);toast('Signed PDF ready');
  }catch(e){tvMessage(res,'Couldn\'t sign',e.message||String(e));}
  btn.disabled=false;
};
syncSig();
})();
