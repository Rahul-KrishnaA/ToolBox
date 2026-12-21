/* Dashboard + router. Everything lives on one page; buttons switch views. */
(()=>{
const I={
 resize:'<rect x="8" y="8" width="48" height="48" stroke-dasharray="5 4"/><rect x="8" y="30" width="26" height="26"/><path d="M38 26l14-14M42 12h10v10"/>',
 toimg:'<path d="M8 6h22l8 8v26H8z"/><rect x="28" y="26" width="28" height="30"/><path d="M31 50l7-7 5 5 4-3 6 5"/>',
 topdf:'<rect x="8" y="8" width="26" height="22"/><path d="M11 26l6-6 4 4 3-3 7 5"/><path d="M28 28h18l10 10v20H28z"/><path d="M34 46h14M34 52h10"/>',
 convert:'<rect x="6" y="14" width="22" height="28"/><rect x="36" y="22" width="22" height="28"/><path d="M14 52c4 6 18 8 26 2M44 12c-4-6-18-8-26-2"/><path d="M40 50l2 6 6-2M20 12l-2-6-6 2"/>',
 crop:'<path d="M18 6v40h40M6 18h40v40"/><rect x="18" y="18" width="28" height="28" class="f" fill="#000" opacity=".15"/>',
 merge:'<rect x="6" y="8" width="20" height="26"/><rect x="38" y="8" width="20" height="26"/><path d="M16 34v8h32v-8M32 42v14M26 50l6 6 6-6"/>',
 split:'<rect x="18" y="6" width="28" height="22"/><path d="M32 28v8M14 36h36M14 36v6M50 36v6"/><rect x="4" y="42" width="20" height="16"/><rect x="40" y="42" width="20" height="16"/>',
 squeeze:'<rect x="18" y="14" width="28" height="36"/><path d="M4 32h10M10 26l6 6-6 6M60 32H50M54 26l-6 6 6 6"/>',
 sign:'<path d="M8 50c8-2 10-18 16-18s2 14 8 14 6-10 10-10 4 8 10 6"/><path d="M8 58h48"/><path d="M42 10l10 10-18 18H24V28z"/>',
 qr:'<rect x="8" y="8" width="18" height="18"/><rect x="38" y="8" width="18" height="18"/><rect x="8" y="38" width="18" height="18"/><rect x="14" y="14" width="6" height="6" class="f" fill="#000"/><rect x="44" y="14" width="6" height="6" class="f" fill="#000"/><rect x="14" y="44" width="6" height="6" class="f" fill="#000"/><path d="M38 38h6v6h-6zM50 38h6M38 50h6v6M50 50h6v6h-6"/>',
 meta:'<rect x="8" y="12" width="40" height="32"/><path d="M12 38l10-10 8 8 6-5 8 7"/><circle cx="46" cy="44" r="10" class="f" fill="#fff"/><path d="M42 40l8 8M50 40l-8 8"/>',
 mark:'<rect x="8" y="10" width="48" height="40"/><path d="M14 40l10-12 8 8 6-6 12 10"/><path d="M30 18h20" stroke-dasharray="3 3"/>',
 palette:'<path d="M32 6C16 6 6 18 6 30c0 14 12 26 26 26 6 0 6-6 2-9s-2-9 4-9h8c10 0 14-6 14-12C60 14 48 6 32 6z"/><circle cx="20" cy="26" r="4" class="f" fill="#000"/><circle cx="30" cy="16" r="4" class="f" fill="#000"/><circle cx="44" cy="18" r="4" class="f" fill="#000"/>'
};
const APPS=[
 {id:'resize',name:'Photo Resizer',desc:'Hit an exact KB, exact pixels, or both. Batch + zip.',cat:'image',icon:'resize',live:true,kw:'kb compress pixels passport exam form'},
 {id:'img2pdf',name:'Image to PDF',desc:'Photos and scans into one PDF. Page size, margins, order.',cat:'pdf',icon:'topdf',live:true,kw:'jpg png convert scan document merge'},
 {id:'anything',name:'Convert Anything',desc:'Any file to any format: images, audio, video, docs, PDFs.',cat:'utility',icon:'convert',live:true,kw:'convert format heic webp mp4 mp3 docx pdf video audio any'},
 {id:'pdf2img',name:'PDF to Image',desc:'Pages to JPG/PNG, or pull out the photos inside a PDF.',cat:'pdf',icon:'toimg',live:true,kw:'convert extract pages jpg png images dpi'},
 {id:'merge',name:'Merge PDF',desc:'Join PDFs (and images) into one. Drag to reorder.',cat:'pdf',icon:'merge',live:true,kw:'combine join pdf images'},
 {id:'split',name:'Split PDF',desc:'Cut by page ranges, or keep only the pages you pick.',cat:'pdf',icon:'split',live:true,kw:'pages extract range separate'},
 {id:'compress',name:'Compress PDF',desc:'Shrink PDFs, or squeeze them under an exact size.',cat:'pdf',icon:'squeeze',live:true,kw:'reduce size kb mb smaller email upload'},
 {id:'sign',name:'Sign PDF',desc:'Draw, type or upload a signature and place it anywhere.',cat:'pdf',icon:'sign',live:true,kw:'signature fill form date initials'},
 {id:'crop',name:'Crop & Rotate',desc:'Drag to crop, pick a shape, rotate, flip and straighten.',cat:'image',icon:'crop',live:true,kw:'trim aspect ratio straighten rotate flip passport'},
 {id:'mark',name:'Watermark',desc:'Stamp text or a logo across a batch of photos.',cat:'image',icon:'mark',live:true,kw:'logo stamp copyright text'},
 {id:'meta',name:'Metadata Cleaner',desc:'See and remove hidden GPS location, camera and dates.',cat:'image',icon:'meta',live:true,kw:'exif gps privacy location strip remove'},
 {id:'qr',name:'QR Maker',desc:'Links, Wi-Fi, UPI and contacts as crisp QR codes.',cat:'utility',icon:'qr',live:true,kw:'qrcode wifi upi link vcard contact'},
 {id:'palette',name:'Colour Picker',desc:'Pick any pixel and get an image\'s main colours.',cat:'utility',icon:'palette',live:true,kw:'color colour hex rgb eyedropper palette'},
];
const VIEWS=['home','resize','img2pdf','pdf2img','merge','split','compress','sign','crop','mark','meta','qr','palette','anything'];
const HOSTED=window.TOOLBOX_BUILT===true; // set by scripts/build.sh when the real converter is built
let cat='all',current='home';
const svg=k=>`<svg viewBox="0 0 64 64" fill="none" stroke="#000" stroke-width="3.2" stroke-linejoin="round" stroke-linecap="round">${I[k]}</svg>`;

/* ---------- app grid ---------- */
function draw(){
  const q=$('#q').value.trim().toLowerCase();
  const list=APPS.filter(a=>(cat==='all'||a.cat===cat)&&(!q||(a.name+' '+a.desc+' '+a.kw+' '+a.cat).toLowerCase().includes(q)))
    .sort((a,b)=>(b.live?1:0)-(a.live?1:0));
  $('#count').textContent=`${APPS.filter(a=>a.live).length} LIVE · ${APPS.length} TOTAL`;
  $('#appsGrid').innerHTML=list.length?list.map(a=>{
    const inner=`<div class="titlebar"><i></i><span>${a.cat.toUpperCase()}</span></div><div class="ico">${svg(a.icon)}</div>
      <div class="txt"><b>${a.name}</b><p>${a.desc}</p></div>
      <div class="foot"><span>${a.live?'Open ↗':'On the roadmap'}</span><span class="pill ${a.live?'live':''}">${a.live?'LIVE':'SOON'}</span></div>`;
    return a.live?`<button type="button" class="app live" data-open="${a.id}">${inner}</button>`:`<div class="app soon" data-soon="${a.name}">${inner}</div>`;
  }).join(''):`<div class="none">No apps match “${esc($('#q').value)}”. Maybe that's the next one to build.</div>`;
}
function setCat(c){
  cat=c;
  $$('#filters button').forEach(x=>x.classList.toggle('on',x.dataset.cat===c));
  $$('#topnav [data-jump]').forEach(x=>x.classList.toggle('on',current==='home'&&x.dataset.jump===c));
  draw();
}
const scrollToEl=el=>window.scrollTo({top:el.getBoundingClientRect().top+window.scrollY-60,behavior:'smooth'});
$('#q').addEventListener('input',draw);
$$('#filters button').forEach(b=>b.onclick=()=>setCat(b.dataset.cat));

/* ---------- recent + quick links ---------- */
function renderRecent(){
  let r=[];try{r=JSON.parse(localStorage.getItem('toolbox_recent')||'[]');}catch(e){}
  const list=r.map(id=>APPS.find(a=>a.id===id&&a.live)).filter(Boolean);
  $('#recentWrap').hidden=!list.length;
  $('#recent').innerHTML=list.map(a=>`<button type="button" data-open="${a.id}">${a.name} ↗</button>`).join('');
}
function remember(id){try{const r=JSON.parse(localStorage.getItem('toolbox_recent')||'[]').filter(x=>x!==id);r.unshift(id);localStorage.setItem('toolbox_recent',JSON.stringify(r.slice(0,4)));}catch(e){}renderRecent();}
$('#quick').innerHTML=['resize','img2pdf','anything','pdf2img'].map(id=>APPS.find(a=>a.id===id)).map(a=>
  a.live?`<button type="button" data-open="${a.id}">${a.name} <span>↗</span></button>`:`<button type="button" data-soon="${a.name}">${a.name} <span>soon</span></button>`).join('');

/* ---------- views ---------- */
function show(id,push=true){
  if(!VIEWS.includes(id))id='home';
  if(id==='anything'&&HOSTED){location.href='convert/index.html';return;} // real converter is its own page on the live site
  current=id;
  VIEWS.forEach(v=>{document.getElementById('view-'+v).hidden=v!==id;});
  const app=APPS.find(a=>a.id===id);
  $('#back').hidden=id==='home';$('#crumb').hidden=id==='home';
  if(app)$('#crumb').textContent=app.name;
  document.title=app?app.name+' · Toolbox':'Toolbox · Every little app in one place';
  setCat(cat);
  window.scrollTo(0,0);
  if(push){try{history.pushState({v:id},'',id==='home'?location.pathname+location.search:'#/'+id);}catch(e){}}
  if(app)remember(id);
}
function route(){const m=location.hash.match(/^#\/([\w-]+)/);show(m?m[1]:'home',false);}
window.addEventListener('popstate',route);
window.addEventListener('hashchange',route);

/* one click handler for every button that opens something */
document.addEventListener('click',e=>{
  const o=e.target.closest('[data-open]');
  if(o){e.preventDefault();show(o.dataset.open);return;}
  const s=e.target.closest('[data-soon]');
  if(s){e.preventDefault();toast(s.dataset.soon+' is coming soon');return;}
  const j=e.target.closest('[data-jump]');
  if(j){e.preventDefault();if(current!=='home')show('home');setCat(j.dataset.jump);requestAnimationFrame(()=>scrollToEl($('#apps')));return;}
  const sc=e.target.closest('[data-scroll]');
  if(sc){e.preventDefault();if(current!=='home')show('home');requestAnimationFrame(()=>scrollToEl($(sc.dataset.scroll)));}
});
document.addEventListener('keydown',e=>{
  if(e.key==='Escape'&&current!=='home'){show('home');return;}
  if(e.key==='/'&&current==='home'&&document.activeElement!==$('#q')){e.preventDefault();$('#q').focus();}
});

renderRecent();draw();route();
})();
