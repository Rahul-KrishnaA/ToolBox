/* HEIC to JPG: runs inside #view-heic. Uses heic2any (MIT), lazy-loaded on first file. */
(()=>{
const sc=tvScope('view-heic'),{root,$,$$}=sc;
const EXT={'image/jpeg':'jpg','image/png':'png','image/webp':'webp'};
root.innerHTML=tvShell({
  h1:'HEIC in.<br>JPG out.',
  p:'',
  panelTitle:'Convert options',
  panel:`<div class="sec"><div class="lab"><span class="n">01</span> Output format</div>
      <div class="seg" data-fmt>
        <button type="button" data-v="image/jpeg">JPG<small>compatible</small></button>
        <button type="button" data-v="image/png">PNG<small>lossless</small></button>
        <button type="button" data-v="image/webp">WebP<small>small</small></button>
      </div></div>
    <div class="sec" data-qsec><div class="lab"><span class="n">02</span> Quality</div>
      <div class="row" style="margin-top:0"><span>Quality</span><input type="range" min="20" max="100" data-q><b class="mono" data-qout></b></div>
      <p class="hint">90% keeps photos sharp with reasonable file size.</p></div>
    <div class="sec"><div class="lab"><span class="n">03</span> File name</div>
      <div class="row" style="margin-top:0"><span>Suffix</span><input class="txt" data-suffix placeholder="(optional)"></div></div>
    <div class="go"><button type="button" class="btn primary" data-go disabled>Convert to JPG</button></div>`,
  workTitle:'HEIC Photos',
  work:tvDropHTML('Drop HEIC photos here','or click to choose · .heic / .heif · batch supported','.heic,.heif,image/heic,image/heif')+
    `<div class="notice" data-note hidden><b>Couldn't load the HEIC converter.</b> Check your internet connection and try again.</div>
     <div class="bar" data-bar hidden><div class="stat" data-stat></div><div class="tools"><button type="button" class="tool" data-clear>Clear all</button></div></div>
     <div class="cards" data-cards></div><div class="result" data-result hidden></div>`
});

const DEF={fmt:'image/jpeg',q:90,suffix:''};
let S=loadSettings('toolbox_heic',DEF);
const save=()=>saveSettings('toolbox_heic',S);
const isHeic=f=>/\.(heic|heif)$/i.test(f.name)||/^image\/hei[cf]$/i.test(f.type);
const items=[];let uid=0,busy=false;
const cards=$('[data-cards]'),res=$('[data-result]');

function sync(){
  $$('[data-fmt] button').forEach(b=>b.classList.toggle('on',b.dataset.v===S.fmt));
  $('[data-qsec]').hidden=S.fmt==='image/png';
  $('[data-q]').value=S.q;
  $('[data-qout]').textContent=S.q+'%';
  $('[data-suffix]').value=S.suffix;
  const ext=EXT[S.fmt].toUpperCase();
  const go=$('[data-go]');
  go.disabled=busy||!items.length;
  go.textContent=busy?'Converting…':items.length>1?`Convert ${items.length} photos to ${ext}`:`Convert to ${ext}`;
}

$$('[data-fmt] button').forEach(b=>b.onclick=()=>{S.fmt=b.dataset.v;save();sync();clearResult();});
$('[data-q]').oninput=e=>{S.q=+e.target.value;$('[data-qout]').textContent=S.q+'%';save();};
$('[data-suffix]').oninput=e=>{S.suffix=e.target.value;save();};
$('[data-clear]').onclick=()=>{items.forEach(i=>i.url&&URL.revokeObjectURL(i.url));items.length=0;clearResult();draw();};

tvDrop(sc,addFiles);

function addFiles(files){
  const ok=files.filter(isHeic);
  if(!ok.length){toast('Add .heic or .heif photos');return;}
  for(const f of ok)items.push({id:++uid,file:f,name:f.name||'photo.heic',size:f.size,status:'ready',out:null,url:null,err:''});
  clearResult();draw();
}

function outName(it){
  return `${baseName(it.name)}${S.suffix||''}.${EXT[S.fmt]}`;
}

function draw(){
  $('[data-bar]').hidden=!items.length;
  $('.drop').classList.toggle('compact',items.length>0);
  $('.wt').textContent=items.length?`HEIC Photos (${items.length})`:'HEIC Photos';
  const done=items.filter(i=>i.status==='done').length;
  $('[data-stat]').textContent=`${items.length} file${items.length>1?'s':''}${done?` · ${done} converted`:''}`;
  cards.innerHTML=items.map((it,i)=>{
    const icon='<svg viewBox="0 0 64 64" fill="#fff" stroke="#000" stroke-width="3" stroke-linejoin="round"><rect x="8" y="10" width="48" height="44"/><path d="M12 42l12-12 9 9 7-7 12 12" fill="none"/><circle cx="24" cy="22" r="4" fill="#000" stroke="none"/></svg>';
    const tag=it.status==='done'?EXT[it.outFmt].toUpperCase():it.status==='working'?'WAIT':'HEIC';
    const meta=it.out?`${fmt(it.size)} → ${fmt(it.out.size)}`:it.status==='working'?'Converting…':fmt(it.size);
    return `<div class="card" data-id="${it.id}">
      <div class="pic">${it.url?`<img src="${it.url}" alt="">`:icon}<span class="num">${i+1}</span><span class="tag">${tag}</span></div>
      <div class="nm" title="${esc(it.name)}">${esc(it.name)}</div>
      <div class="meta">${meta}</div>
      ${it.err?`<div class="err">${esc(it.err)}</div>`:''}
      <div class="acts">${it.out?`<button type="button" data-a="dl" title="Download">↓</button>`:''}<button type="button" data-a="rm" title="Remove">✕</button></div>
    </div>`;
  }).join('')+(items.length?`<div class="add" data-add><span>+</span>Add HEIC</div>`:'');
  sync();
}

cards.addEventListener('click',e=>{
  if(e.target.closest('[data-add]')){$('.drop input').click();return;}
  const b=e.target.closest('[data-a]');if(!b)return;
  const it=items.find(x=>x.id==b.closest('.card').dataset.id);if(!it)return;
  if(b.dataset.a==='rm'){if(it.url)URL.revokeObjectURL(it.url);items.splice(items.indexOf(it),1);clearResult();draw();}
  if(b.dataset.a==='dl'&&it.out)download(it.out,it.outName);
});

function clearResult(){res.hidden=true;res.innerHTML='';}

$('[data-go]').onclick=async()=>{
  if(busy||!items.length)return;
  busy=true;clearResult();sync();
  let heic2any;
  tvMessage(res,'Loading HEIC converter…','This happens once per visit.');
  try{heic2any=await heicLib();$('[data-note]').hidden=true;res.hidden=true;}
  catch(e){$('[data-note]').hidden=false;res.hidden=true;busy=false;sync();return;}

  const type=S.fmt,quality=type==='image/png'?undefined:Math.max(0.2,Math.min(1,S.q/100));
  const names=uniqueNames(items.map(outName));
  for(let i=0;i<items.length;i++){
    const it=items[i];
    it.status='working';it.err='';draw();
    tvProgress(res,'Converting…',i,items.length);
    try{
      const out=await heic2any({blob:it.file,toType:type,quality});
      const blob=Array.isArray(out)?out[0]:out;
      if(it.url)URL.revokeObjectURL(it.url);
      it.out=blob;it.outFmt=type;it.outName=names[i];it.url=URL.createObjectURL(blob);it.status='done';
    }catch(e){
      it.status='error';it.err='Couldn\'t convert this file. It may be damaged or unsupported.';
    }
    draw();
  }

  busy=false;sync();
  const done=items.filter(i=>i.out);
  if(!done.length){tvMessage(res,'Conversion failed','None of the selected files could be converted.');return;}
  const totalOut=done.reduce((a,i)=>a+i.out.size,0);
  const all=async()=>done.length===1?download(done[0].out,done[0].outName):download(await makeZip(done.map(i=>({name:i.outName,blob:i.out}))),'converted-photos.zip');
  res.hidden=false;
  res.innerHTML=`<div class="head"><div class="info"><b class="t">${done.length} photo${done.length>1?'s':''} ready</b><span class="mono">${EXT[type].toUpperCase()} · ${fmt(totalOut)} total</span></div><button type="button" class="btn primary" data-all>${done.length>1?'Download all (.zip)':'Download'}</button></div>`;
  res.querySelector('[data-all]').onclick=all;
  await all();
  toast(done.length>1?'Zipped '+done.length+' photos':'Photo converted');
};

sync();draw();
})();
