/* Dashboard + router. Everything lives on one page; buttons switch views. */
(()=>{
const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)];
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const assetUrl=p=>(window.TOOLBOX_ASSETS&&window.TOOLBOX_ASSETS[p])||p;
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
 palette:'<path d="M32 6C16 6 6 18 6 30c0 14 12 26 26 26 6 0 6-6 2-9s-2-9 4-9h8c10 0 14-6 14-12C60 14 48 6 32 6z"/><circle cx="20" cy="26" r="4" class="f" fill="#000"/><circle cx="30" cy="16" r="4" class="f" fill="#000"/><circle cx="44" cy="18" r="4" class="f" fill="#000"/>',
 heic:'<rect x="6" y="10" width="32" height="28"/><path d="M10 32l8-8 6 6 5-5 5 7"/><rect x="26" y="26" width="32" height="28" class="f" fill="#fff"/><path d="M36 40h12M43 34l6 6-6 6"/>',
 synthid:'<path d="M32 5l23 9v16c0 14-9 23-23 29C18 53 9 44 9 30V14z"/><path d="M20 33l8 8 17-19"/>'
};
const HOSTED=window.TOOLBOX_BUILT===true; // set by scripts/build.sh when the real converter is built
const APPS=[
 {id:'resize',name:'Photo Resizer',desc:'Hit an exact KB, exact pixels, or both. Batch + zip.',cat:'image',icon:'resize',live:true,kw:'kb compress pixels passport exam form'},
 {id:'img2pdf',name:'Image to PDF',desc:'Photos and scans into one PDF. Page size, margins, order.',cat:'pdf',icon:'topdf',live:true,kw:'jpg png convert scan document merge'},
 {id:'anything',name:'Convert Anything',desc:'Convert images, HEIC, PDF, audio, JSON, CSV, YAML, XML & Markdown right in your browser.',cat:'utility',icon:'convert',live:true,kw:'convert format heic jpg png webp bmp ico pdf wav audio json csv tsv yaml xml html md markdown txt base64 any'},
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
 {id:'heic',name:'HEIC to JPG',desc:'Turn iPhone HEIC/HEIF photos into JPG, PNG or WebP. Batch + zip.',cat:'image',icon:'heic',live:true,kw:'heic heif iphone apple photo jpg png webp convert'},
 {id:'synthid',name:'SynthID & Metadata Cleaner',desc:'Clear image metadata; watermarks may remain.',cat:'image',icon:'synthid',live:true,kw:'synthid ai watermark c2pa exif xmp metadata image privacy'},
];
const VIEWS=['home','resize','img2pdf','pdf2img','merge','split','compress','sign','crop','mark','meta','qr','palette','heic','synthid','anything'];
const APP_ASSETS={
 resize:{css:['assets/resize.css'],js:'assets/resize.js'},
 img2pdf:{css:['assets/img2pdf.css'],js:'assets/img2pdf.js'},
 pdf2img:{css:['assets/pdf2img.css'],js:'assets/pdf2img.js'},
 merge:{css:['assets/tool.css','assets/apps.css'],js:'assets/apps/merge.js'},
 split:{css:['assets/tool.css','assets/apps.css'],js:'assets/apps/split.js'},
 compress:{css:['assets/tool.css','assets/apps.css'],js:'assets/apps/compress.js'},
 sign:{css:['assets/tool.css','assets/apps.css'],js:'assets/apps/sign.js'},
 crop:{css:['assets/tool.css','assets/apps.css'],js:'assets/apps/crop.js'},
 mark:{css:['assets/tool.css','assets/apps.css'],js:'assets/apps/mark.js'},
 meta:{css:['assets/tool.css','assets/apps.css'],js:'assets/apps/meta.js'},
 qr:{css:['assets/tool.css','assets/apps.css'],js:'assets/apps/qr.js'},
 palette:{css:['assets/tool.css','assets/apps.css'],js:'assets/apps/palette.js'},
 heic:{css:['assets/tool.css','assets/apps.css'],js:'assets/apps/heic.js'},
 anything:{css:['assets/tool.css','assets/apps.css'],js:'assets/apps/anything.js'},
 synthid:{css:['assets/synthid.css'],js:'assets/synthid.js'},
};
const _loadedCss={},_loadedApps={};
let _kitLoad=null;
function loadKit(){
  if(_kitLoad)return _kitLoad;
  _kitLoad=loadScript(assetUrl('assets/kit.js'));
  _kitLoad.catch(()=>{_kitLoad=null;});
  return _kitLoad;
}
function loadCss(p){
  if(_loadedCss[p])return _loadedCss[p];
  _loadedCss[p]=new Promise(res=>{
    const el=document.createElement('link');el.rel='stylesheet';el.href=assetUrl(p);
    el.onload=el.onerror=res;document.head.appendChild(el);
  });
  return _loadedCss[p];
}
function loadScript(p){
  return new Promise((res,rej)=>{
    const el=document.createElement('script');el.src=assetUrl(p);
    el.onload=res;el.onerror=()=>{el.remove();rej(new Error('Failed to load '+p));};
    document.head.appendChild(el);
  });
}
function ensureApp(id){
  const spec=APP_ASSETS[id];
  if(!spec)return Promise.resolve();
  if(_loadedApps[id])return _loadedApps[id];
  const el=document.getElementById('view-'+id);
  const app=APPS.find(a=>a.id===id);
  const isTv=el&&el.classList.contains('tv');
  if(isTv&&!el.children.length)el.innerHTML=`<div class="wrap"><div class="win app-loading">Loading ${esc(app?.name||'app')}…</div></div>`;
  const p=(async()=>{
    await loadKit();
    await Promise.all([...spec.css.map(loadCss),loadScript(spec.js)]);
    const themeStyles=$('#themeStyles');
    if(themeStyles)document.head.appendChild(themeStyles);
    setTimeout(()=>{
      if(['pdf2img','merge','split','compress','sign','anything'].includes(id)&&typeof getPdfJs==='function')getPdfJs().catch(()=>{});
      if(['merge','split','sign'].includes(id)&&typeof pdfLib==='function')pdfLib().catch(()=>{});
    },50);
  })();
  _loadedApps[id]=p;
  p.catch(()=>{delete _loadedApps[id];if(el)el.innerHTML=`<div class="wrap"><div class="win app-loading">Couldn't load ${esc(app?.name||'app')}. Check your connection and refresh.</div></div>`;});
  return p;
}
let cat='all',current='home';
const THEME_KEY='toolbox_theme',THEMES=['classic','minimal','dark'];
const themeSelect=$('#themeSelect'),themeQuery=window.matchMedia('(max-width:700px)');
const minimalThemeOption=themeSelect?.querySelector('option[value="minimal"]');
let preferredTheme='classic';
try{
  const savedTheme=localStorage.getItem(THEME_KEY);
  if(THEMES.includes(savedTheme))preferredTheme=savedTheme;
}catch{}
function applyTheme(){
  const mobile=themeQuery.matches;
  const effectiveTheme=preferredTheme==='minimal'&&!mobile?'classic':preferredTheme;
  if(minimalThemeOption){minimalThemeOption.hidden=!mobile;minimalThemeOption.disabled=!mobile;}
  document.documentElement.dataset.theme=effectiveTheme;
  if(themeSelect)themeSelect.value=effectiveTheme;
}
applyTheme();
themeQuery.addEventListener('change',applyTheme);
if(themeSelect)themeSelect.addEventListener('change',()=>{
  preferredTheme=themeSelect.value;
  applyTheme();
  try{localStorage.setItem(THEME_KEY,preferredTheme);}catch{}
  setNav(false);
});
window.addEventListener('storage',e=>{
  if(e.key!==THEME_KEY)return;
  preferredTheme=THEMES.includes(e.newValue)?e.newValue:'classic';
  applyTheme();
});
const svg=k=>`<svg viewBox="0 0 64 64" fill="none" stroke="#000" stroke-width="3.2" stroke-linejoin="round" stroke-linecap="round">${I[k]}</svg>`;

/* ---------- app grid ---------- */
function draw(){
  const input=$('#q'),count=$('#count'),grid=$('#appsGrid');
  if(!input||!count||!grid)return;
  const q=input.value.trim().toLowerCase();
  const list=APPS.filter(a=>(cat==='all'||a.cat===cat)&&(!q||(a.name+' '+a.desc+' '+a.kw+' '+a.cat).toLowerCase().includes(q)))
    .sort((a,b)=>(b.live?1:0)-(a.live?1:0));
  const liveCount=APPS.filter(a=>a.live).length,soonCount=APPS.length-liveCount;
  count.textContent=(q||cat!=='all')?`${list.length} OF ${APPS.length} SHOWN`:`${liveCount} LIVE${soonCount?` · ${soonCount} SOON`:''} · ${APPS.length} TOTAL`;
  const fn=$('#footerNote');if(fn)fn.textContent=soonCount?`${liveCount} tools live · ${soonCount} coming soon`:`All ${liveCount} tools run locally in your browser`;
  grid.innerHTML=list.length?list.map(a=>{
    const inner=`<div class="titlebar"><i></i><span>${a.cat.toUpperCase()}</span></div><div class="ico">${svg(a.icon)}</div>
      <div class="txt"><b>${a.name}</b><p>${a.desc}</p></div>
      <div class="foot"><span>${a.live?'Open ↗':'Coming soon'}</span><span class="pill ${a.live?'live':''}">${a.live?'LIVE':'SOON'}</span></div>`;
    return a.live?`<button type="button" class="app live" data-open="${a.id}">${inner}</button>`:`<div class="app soon" data-soon="${a.name}">${inner}</div>`;
  }).join(''):`<div class="none">No apps match “${esc(input.value)}”. Maybe that's the next one to build.</div>`;
}
function setCat(c){
  cat=c;
  $$('#filters button').forEach(x=>x.classList.toggle('on',x.dataset.cat===c));
  $$('#topnav [data-jump]').forEach(x=>x.classList.toggle('on',current==='home'&&x.dataset.jump===c));
  draw();
}
const SLUG_MAP={resize:'resize-image',img2pdf:'jpg-to-pdf',pdf2img:'pdf-to-jpg',merge:'merge-pdf',split:'split-pdf',compress:'compress-pdf',sign:'sign-pdf',crop:'crop-image',mark:'watermark-image',meta:'remove-metadata',qr:'qr-code-generator',palette:'color-picker',heic:'heic-to-jpg',anything:'convert-anything',synthid:'ai-metadata-cleaner'};
const PATH_TO_ID=Object.fromEntries(Object.entries(SLUG_MAP).map(([id,slug])=>[slug,id]));
const scrollToEl=el=>{if(el)window.scrollTo({top:el.getBoundingClientRect().top+window.scrollY-60,behavior:'smooth'});};
if($('#q'))$('#q').addEventListener('input',draw);
$$('#filters button').forEach(b=>b.onclick=()=>setCat(b.dataset.cat));

/* ---------- recent + quick links ---------- */
function renderRecent(){
  if(!$('#recentWrap')||!$('#recent'))return;
  let r=[];try{r=JSON.parse(localStorage.getItem('toolbox_recent')||'[]');}catch(e){}
  const list=r.map(id=>APPS.find(a=>a.id===id&&a.live)).filter(Boolean);
  $('#recentWrap').hidden=!list.length;
  $('#recent').innerHTML=list.map(a=>`<button type="button" data-open="${a.id}">${a.name} ↗</button>`).join('');
}
function remember(id){try{const r=JSON.parse(localStorage.getItem('toolbox_recent')||'[]').filter(x=>x!==id);r.unshift(id);localStorage.setItem('toolbox_recent',JSON.stringify(r.slice(0,4)));}catch(e){}renderRecent();}
if($('#quick'))$('#quick').innerHTML=['resize','img2pdf','synthid','pdf2img','heic'].map(id=>APPS.find(a=>a.id===id)).map(a=>{
  const label=a.id==='resize'?'Photo Resizer (custom)':a.id==='synthid'?'Strip metadata':a.name;
  return a.live?`<button type="button" data-open="${a.id}"><span class="quick-label">${label}</span><span>↗</span></button>`:`<button type="button" data-soon="${a.name}"><span class="quick-label">${label}</span><span>soon</span></button>`;
}).join('');

/* ---------- mobile menu ---------- */
const bar=$('.menubar'),navToggle=$('#navToggle');
function setNav(open){if(!bar||!navToggle)return;bar.classList.toggle('nav-open',open);navToggle.setAttribute('aria-expanded',String(open));}
if(navToggle)navToggle.onclick=e=>{e.stopPropagation();setNav(!bar.classList.contains('nav-open'));};
document.addEventListener('click',e=>{if(bar?.classList.contains('nav-open')&&!bar.contains(e.target))setNav(false);});

/* ---------- views ---------- */
function show(id,push=true){
  if(!VIEWS.includes(id))id='home';
  const targetEl=document.getElementById('view-'+id);
  if(!targetEl){
    location.href=id==='home'?'/':`/${SLUG_MAP[id]||id}`;
    return;
  }
  current=id;setNav(false);
  document.body.classList.toggle('in-app',id!=='home');
  const app=APPS.find(a=>a.id===id);
  if($('#back'))$('#back').hidden=id==='home';
  if($('#crumb')){$('#crumb').hidden=id==='home';if(app)$('#crumb').textContent=app.name;}
  if(app&&!window.TOOLBOX_INITIAL_VIEW)document.title=app.name+' · Toolbox';
  const reveal=()=>{
    if(current!==id)return;
    VIEWS.forEach(v=>{const n=document.getElementById('view-'+v);if(n)n.hidden=v!==id;});
    if($('#q')&&$('#appsGrid'))setCat(cat);
    window.scrollTo(0,0);
  };
  if(APP_ASSETS[id]&&!_loadedApps[id]){
    VIEWS.forEach(v=>{const n=document.getElementById('view-'+v);if(n)n.hidden=v!==id;});
    if(!targetEl.classList.contains('tv'))targetEl.style.visibility='hidden';
    ensureApp(id).then(()=>{targetEl.style.visibility='';reveal();},()=>{targetEl.style.visibility='';});
  }else{
    reveal();
  }
  if(push){try{history.pushState({v:id},'',id==='home'?'/':`/${SLUG_MAP[id]||id}`);}catch(e){}}
  if(app&&app.live)remember(id);
}
function route(){
  if(window.TOOLBOX_INITIAL_VIEW&&document.getElementById('view-'+window.TOOLBOX_INITIAL_VIEW)){
    show(window.TOOLBOX_INITIAL_VIEW,false);
    return;
  }
  const hash=location.hash.match(/^#\/([\w-]+)/);
  const path=location.pathname.match(/^\/([a-z0-9-]+)\/?$/i);
  const slug=path?path[1].toLowerCase():'';
  const id=hash?(PATH_TO_ID[hash[1]]||hash[1]):(PATH_TO_ID[slug]||(VIEWS.includes(slug)?slug:'home'));
  show(id,false);
}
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
  if(e.key==='Escape'&&bar?.classList.contains('nav-open')){setNav(false);return;}
  if(e.key==='Escape'&&current!=='home'){show('home');return;}
  if(e.key==='/'&&current==='home'&&document.activeElement!==$('#q')){e.preventDefault();$('#q').focus();}
});
let hoverPrefetch=null;
document.addEventListener('pointerover',e=>{
  const link=e.target.closest('[data-open]');
  if(!link||link.dataset.open==='home'||hoverPrefetch===link)return;
  hoverPrefetch=link;
  ensureApp(link.dataset.open);
},{passive:true});
document.addEventListener('focusin',e=>{
  const link=e.target.closest('[data-open]');
  if(link&&link.dataset.open!=='home')ensureApp(link.dataset.open);
});

renderRecent();draw();route();
})();
