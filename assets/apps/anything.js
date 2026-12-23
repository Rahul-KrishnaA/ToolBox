/* Convert Anything: independent, 100% browser-side universal converter inside #view-anything.
   Inspired by convert.to.it's drop -> pick format -> convert flow, using only built-in Web APIs
   and Toolbox's existing lazy-loaded libraries (getPdfJs, heicLib, buildPDF, makeZip). */
(()=>{
const sc=tvScope('view-anything'),{root,$,$$}=sc;

/* ---------- format catalog ---------- */
const FORMATS=[
  // Image
  {ext:'jpg',  name:'JPEG Image',       cat:'image', mime:'image/jpeg'},
  {ext:'png',  name:'PNG Image',        cat:'image', mime:'image/png'},
  {ext:'webp', name:'WebP Image',       cat:'image', mime:'image/webp'},
  {ext:'bmp',  name:'Bitmap Image',     cat:'image', mime:'image/bmp'},
  {ext:'ico',  name:'Icon (ICO)',       cat:'image', mime:'image/x-icon'},
  // PDF
  {ext:'pdf',  name:'PDF Document',     cat:'pdf',   mime:'application/pdf'},
  // Audio
  {ext:'wav',  name:'WAV Audio (PCM)',  cat:'audio', mime:'audio/wav'},
  // Data
  {ext:'json', name:'JSON Data',        cat:'data',  mime:'application/json'},
  {ext:'csv',  name:'CSV Spreadsheet',  cat:'data',  mime:'text/csv'},
  {ext:'tsv',  name:'TSV Spreadsheet',  cat:'data',  mime:'text/tab-separated-values'},
  {ext:'yaml', name:'YAML Config',      cat:'data',  mime:'application/x-yaml'},
  {ext:'xml',  name:'XML Document',     cat:'data',  mime:'application/xml'},
  // Text / Doc
  {ext:'txt',  name:'Plain Text',       cat:'text',  mime:'text/plain'},
  {ext:'md',   name:'Markdown',         cat:'text',  mime:'text/markdown'},
  {ext:'html', name:'HTML Page',        cat:'text',  mime:'text/html'},
  // Encode
  {ext:'b64',  name:'Base64 Data URL',  cat:'encode',mime:'text/plain', outExt:'txt'},
];
const FMT_BY_EXT=Object.fromEntries(FORMATS.map(f=>[f.ext,f]));

const IMG_EXTS=new Set(['jpg','jpeg','png','webp','gif','bmp','svg','avif','ico','heic','heif']);
const HEIC_EXTS=new Set(['heic','heif']);
const AUDIO_EXTS=new Set(['mp3','wav','ogg','m4a','aac','flac','webm','opus']);
const DATA_EXTS=new Set(['json','csv','tsv','yaml','yml','xml']);
const TEXT_EXTS=new Set(['txt','md','markdown','html','htm','log']);

function fileExt(f){
  const m=(f.name||'').toLowerCase().match(/\.([a-z0-9]+)$/);
  if(m)return m[1];
  const t=(f.type||'').toLowerCase();
  if(t==='image/jpeg')return 'jpg';
  if(t.startsWith('image/'))return t.split('/')[1].replace('svg+xml','svg');
  if(t==='application/pdf')return 'pdf';
  if(t==='application/json')return 'json';
  if(t==='text/csv')return 'csv';
  if(t==='text/tab-separated-values')return 'tsv';
  if(t==='text/html')return 'html';
  if(t==='text/markdown')return 'md';
  if(t.startsWith('audio/'))return t.split('/')[1].replace('mpeg','mp3').replace('x-wav','wav');
  if(t.startsWith('text/'))return 'txt';
  return 'bin';
}
function fileGroup(f){
  const e=fileExt(f);
  if(IMG_EXTS.has(e)||f.type.startsWith('image/'))return HEIC_EXTS.has(e)?'heic':'image';
  if(e==='pdf'||f.type==='application/pdf')return 'pdf';
  if(AUDIO_EXTS.has(e)||f.type.startsWith('audio/'))return 'audio';
  if(e==='json'||e==='csv'||e==='tsv'||e==='yaml'||e==='yml'||e==='xml')return 'data';
  if(TEXT_EXTS.has(e)||f.type.startsWith('text/'))return 'text';
  return 'other';
}
function targetsForGroup(g){
  switch(g){
    case 'image':
    case 'heic':  return ['jpg','png','webp','bmp','ico','pdf','b64'];
    case 'pdf':   return ['jpg','png','webp','txt','b64'];
    case 'audio': return ['wav','b64'];
    case 'data':  return ['json','csv','tsv','yaml','xml','html','md','txt','b64'];
    case 'text':  return ['html','md','txt','json','b64'];
    default:      return ['b64','json'];
  }
}
function allowedTargets(list){
  if(!list.length)return FORMATS.map(f=>f.ext);
  let set=new Set(targetsForGroup(list[0].group));
  for(let i=1;i<list.length;i++){
    const next=new Set(targetsForGroup(list[i].group));
    set=new Set([...set].filter(x=>next.has(x)));
  }
  return [...set];
}

/* ---------- UI shell ---------- */
root.classList.add('tv');
root.innerHTML=tvShell({
  h1:'Any file in.<br>New format out.',
  p:'',
  panelTitle:'Convert options',
  panel:`<div class="sec"><div class="lab"><span class="n">01</span> Conversion</div>
      <div class="any-fromto"><span class="any-pill" data-from>ANY</span><span>→</span><span class="any-pill on" data-to>PICK</span></div>
      <p class="hint" data-compat style="margin-top:8px">Drop a file to filter compatible outputs, or browse formats on the right.</p></div>
    <div class="sec" data-opt="img"><div class="lab"><span class="n">02</span> Image settings</div>
      <div class="row" style="margin-top:0" data-opt="q"><span>Quality</span><input type="range" min="10" max="100" data-q><b class="mono" data-qout>90%</b></div>
      <div class="row" data-opt="bg"><span>Background</span><input type="color" data-bg><span class="mono" style="min-width:0;color:var(--g3)">replaces transparency</span></div>
      <div class="row" data-opt="resize"><span>Max width</span><input class="num" type="number" min="16" max="12000" placeholder="original" data-maxw></div>
      <label class="check" data-opt="mergepdf"><input type="checkbox" data-mergepdf checked><span>Combine multiple images into one PDF</span></label></div>
    <div class="sec" data-opt="pdf"><div class="lab"><span class="n">02</span> PDF render</div>
      <div class="row" style="margin-top:0"><span>DPI</span><select class="sel" data-dpi><option value="72">72 (screen)</option><option value="150" selected>150 (normal)</option><option value="200">200 (crisp)</option><option value="300">300 (print)</option></select></div></div>
    <div class="sec" data-opt="audio"><div class="lab"><span class="n">02</span> Audio (WAV)</div>
      <div class="row" style="margin-top:0"><span>Sample rate</span><select class="sel" data-sr><option value="44100" selected>44.1 kHz</option><option value="48000">48 kHz</option><option value="22050">22.05 kHz</option><option value="16000">16 kHz</option></select></div>
      <label class="check"><input type="checkbox" data-mono><span>Downmix to mono (half file size)</span></label></div>
    <div class="sec" data-opt="data"><div class="lab"><span class="n">02</span> Data / text</div>
      <label class="check" style="margin-top:0"><input type="checkbox" data-pretty checked><span>Pretty-print output (JSON/XML)</span></label></div>
    <div class="sec"><div class="lab"><span class="n">03</span> File name</div>
      <div class="row" style="margin-top:0"><span>Suffix</span><input class="txt" data-suffix placeholder="(optional)"></div></div>
    <div class="go"><button type="button" class="btn primary" data-go disabled>Convert</button></div>`,
  workTitle:'Convert Anything',
  work:tvDropHTML('Drop any file here','Images, HEIC, PDF, audio, JSON, CSV, YAML, XML, Markdown, HTML, TXT','*/*')+
    `<div class="any-files" data-files></div>
     <div class="any-browser">
       <div class="any-toolbar">
         <label class="any-search"><span>⌕</span><input type="text" data-search placeholder="Search output format… e.g. jpg, pdf, csv, wav"></label>
         <div class="chips" style="margin-top:0" data-cats>
           <button type="button" class="chip on" data-cat="all">All</button>
           <button type="button" class="chip" data-cat="image">Image</button>
           <button type="button" class="chip" data-cat="pdf">PDF</button>
           <button type="button" class="chip" data-cat="audio">Audio</button>
           <button type="button" class="chip" data-cat="data">Data</button>
           <button type="button" class="chip" data-cat="text">Text</button>
         </div>
       </div>
       <div class="any-grid" data-grid></div>
     </div>
     <div class="result" data-result hidden></div>`
});

/* ---------- state ---------- */
const S=loadSettings('toolbox_anything',{q:90,bg:'#ffffff',maxw:'',mergepdf:true,dpi:'150',sr:'44100',mono:false,pretty:true,suffix:''});
const save=()=>saveSettings('toolbox_anything',S);
const files=[];let uid=0,target=null,cat='all',busy=false;
const res=$('[data-result]');

function syncControls(){
  $('[data-q]').value=S.q;$('[data-qout]').textContent=S.q+'%';
  $('[data-bg]').value=S.bg;$('[data-maxw]').value=S.maxw||'';
  $('[data-mergepdf]').checked=!!S.mergepdf;
  $('[data-dpi]').value=S.dpi;$('[data-sr]').value=S.sr;
  $('[data-mono]').checked=!!S.mono;$('[data-pretty]').checked=!!S.pretty;
  $('[data-suffix]').value=S.suffix||'';
}
$('[data-q]').oninput=e=>{S.q=+e.target.value;$('[data-qout]').textContent=S.q+'%';save();};
$('[data-bg]').oninput=e=>{S.bg=e.target.value;save();};
$('[data-maxw]').oninput=e=>{S.maxw=e.target.value;save();};
$('[data-mergepdf]').onchange=e=>{S.mergepdf=e.target.checked;save();};
$('[data-dpi]').onchange=e=>{S.dpi=e.target.value;save();};
$('[data-sr]').onchange=e=>{S.sr=e.target.value;save();};
$('[data-mono]').onchange=e=>{S.mono=e.target.checked;save();};
$('[data-pretty]').onchange=e=>{S.pretty=e.target.checked;save();};
$('[data-suffix]').oninput=e=>{S.suffix=e.target.value;save();};

/* ---------- file intake ---------- */
tvDrop(sc,addFiles);
function addFiles(list){
  for(const f of list){
    const ext=fileExt(f),group=fileGroup(f);
    files.push({id:++uid,file:f,name:f.name||'file.'+ext,size:f.size,ext,group});
  }
  const allowed=allowedTargets(files);
  if(target&&!allowed.includes(target))target=null;
  if(!target&&allowed.length){
    const pref=files[0]?.group==='image'?(files[0].ext==='jpg'||files[0].ext==='jpeg'?'png':'jpg')
      :files[0]?.group==='heic'?'jpg'
      :files[0]?.group==='pdf'?'jpg'
      :files[0]?.group==='audio'?'wav'
      :files[0]?.group==='data'?(files[0].ext==='json'?'csv':'json')
      :files[0]?.group==='text'?(files[0].ext==='html'?'txt':'html')
      :'b64';
    target=allowed.includes(pref)?pref:allowed[0];
  }
  res.hidden=true;draw();
}

function draw(){
  $('.drop').classList.toggle('compact',files.length>0);
  $('.wt').textContent=files.length?`Convert Anything (${files.length} file${files.length>1?'s':''})`:'Convert Anything';

  // File chips
  $('[data-files]').innerHTML=files.map(it=>`<div class="any-chip"><b>${esc(it.ext.toUpperCase())}</b><span title="${esc(it.name)}">${esc(it.name)}</span><small>${fmt(it.size)}</small><button type="button" data-rm="${it.id}" title="Remove">✕</button></div>`).join('')
    +(files.length?`<button type="button" class="tool" data-addmore>+ Add file</button><button type="button" class="tool" data-clear>Clear</button>`:'');

  // Format grid
  const allowed=allowedTargets(files),allowedSet=new Set(allowed);
  const q=($('[data-search]').value||'').trim().toLowerCase();
  const visible=FORMATS.filter(f=>(cat==='all'||f.cat===cat)&&(!q||(f.ext+' '+f.name+' '+f.cat+' '+f.mime).toLowerCase().includes(q)));
  visible.sort((a,b)=>(allowedSet.has(b.ext)?1:0)-(allowedSet.has(a.ext)?1:0));

  $('[data-grid]').innerHTML=visible.length?visible.map(f=>{
    const ok=!files.length||allowedSet.has(f.ext);
    return `<button type="button" class="any-card${target===f.ext?' on':''}${ok?'':' off'}" data-pick="${f.ext}" ${ok?'':'disabled'}>
      <div class="any-ext">.${f.ext.toUpperCase()}</div>
      <div class="any-nm">${esc(f.name)}</div>
      <div class="any-cat">${f.cat.toUpperCase()}</div>
    </button>`;
  }).join(''):`<p class="hint" style="grid-column:1/-1;margin:6px 0">No formats match “${esc(q)}”.</p>`;

  // From -> To indicator
  const uniqExts=[...new Set(files.map(f=>f.ext.toUpperCase()))];
  $('[data-from]').textContent=!files.length?'ANY':uniqExts.length===1?uniqExts[0]:`${uniqExts.length} TYPES`;
  $('[data-to]').textContent=target?target.toUpperCase():'PICK';
  $('[data-compat]').textContent=!files.length?'Drop a file to filter compatible outputs, or browse formats on the right.'
    :!allowed.length?'These file types have no shared output format. Convert them separately.'
    :`${allowed.length} compatible output format${allowed.length>1?'s':''} available.`;

  // Contextual option groups
  const hasImg=files.some(f=>f.group==='image'||f.group==='heic');
  const hasPdf=files.some(f=>f.group==='pdf');
  const isImgOut=['jpg','png','webp','bmp','ico'].includes(target);
  $('[data-opt="img"]').hidden=!(hasImg&&(isImgOut||target==='pdf'));
  $('[data-opt="q"]').hidden=!(target==='jpg'||target==='webp');
  $('[data-opt="bg"]').hidden=!(target==='jpg'||target==='bmp');
  $('[data-opt="resize"]').hidden=!isImgOut;
  $('[data-opt="mergepdf"]').hidden=!(target==='pdf'&&files.length>1);
  $('[data-opt="pdf"]').hidden=!(hasPdf&&['jpg','png','webp'].includes(target));
  $('[data-opt="audio"]').hidden=!(target==='wav');
  $('[data-opt="data"]').hidden=!(['json','xml'].includes(target));

  // Convert button
  const go=$('[data-go]');
  go.disabled=busy||!files.length||!target||!allowedSet.has(target);
  go.textContent=busy?'Converting…':files.length&&target?`Convert ${files.length} file${files.length>1?'s':''} to ${target.toUpperCase()}`:'Convert';
}

$('[data-files]').addEventListener('click',e=>{
  const rm=e.target.closest('[data-rm]');
  if(rm){const i=files.findIndex(x=>x.id==rm.dataset.rm);if(i>=0)files.splice(i,1);const a=allowedTargets(files);if(target&&!a.includes(target))target=null;res.hidden=true;draw();return;}
  if(e.target.closest('[data-addmore]')){$('.drop input').click();return;}
  if(e.target.closest('[data-clear]')){files.length=0;target=null;res.hidden=true;draw();}
});
$('[data-search]').oninput=draw;
$('[data-cats]').addEventListener('click',e=>{
  const b=e.target.closest('[data-cat]');if(!b)return;
  cat=b.dataset.cat;$$('[data-cats] .chip').forEach(x=>x.classList.toggle('on',x===b));draw();
});
$('[data-grid]').addEventListener('click',e=>{
  const b=e.target.closest('[data-pick]');if(!b||b.disabled)return;
  target=b.dataset.pick;res.hidden=true;draw();
});

/* ---------- image encoders ---------- */
async function decodeImage(it){
  let blob=it.file;
  if(it.group==='heic'){
    const heic2any=await heicLib();
    const out=await heic2any({blob:it.file,toType:'image/png'});
    blob=Array.isArray(out)?out[0]:out;
  }
  return await createImageBitmap(blob,{imageOrientation:'from-image'});
}
function bitmapToCanvas(bmp,bg,maxW){
  let w=bmp.width,h=bmp.height;
  const mw=parseInt(maxW,10);
  if(mw>0&&w>mw){h=Math.max(1,Math.round(h*mw/w));w=mw;}
  const c=document.createElement('canvas');c.width=w;c.height=h;
  const x=c.getContext('2d');
  if(bg){x.fillStyle=bg;x.fillRect(0,0,w,h);}
  x.imageSmoothingEnabled=true;x.imageSmoothingQuality='high';
  x.drawImage(bmp,0,0,w,h);
  return c;
}
function encodeBMP(canvas){
  const w=canvas.width,h=canvas.height,data=canvas.getContext('2d').getImageData(0,0,w,h).data;
  const rowSize=Math.ceil((w*3)/4)*4,pixelSize=rowSize*h,buf=new ArrayBuffer(54+pixelSize),v=new DataView(buf),u=new Uint8Array(buf);
  u[0]=0x42;u[1]=0x4D;v.setUint32(2,54+pixelSize,true);v.setUint32(10,54,true);
  v.setUint32(14,40,true);v.setInt32(18,w,true);v.setInt32(22,h,true);v.setUint16(26,1,true);v.setUint16(28,24,true);v.setUint32(34,pixelSize,true);
  for(let y=0;y<h;y++){
    const dst=54+(h-1-y)*rowSize;
    for(let x=0;x<w;x++){const s=(y*w+x)*4;u[dst+x*3]=data[s+2];u[dst+x*3+1]=data[s+1];u[dst+x*3+2]=data[s];}
  }
  return new Blob([buf],{type:'image/bmp'});
}
async function encodeICO(bmp){
  const size=Math.min(256,Math.max(bmp.width,bmp.height));
  const c=document.createElement('canvas');c.width=size;c.height=size;
  const x=c.getContext('2d'),r=Math.min(size/bmp.width,size/bmp.height),dw=bmp.width*r,dh=bmp.height*r;
  x.drawImage(bmp,(size-dw)/2,(size-dh)/2,dw,dh);
  const png=new Uint8Array(await (await canvasBlob(c,'image/png')).arrayBuffer());
  const buf=new ArrayBuffer(22+png.length),v=new DataView(buf),u=new Uint8Array(buf);
  v.setUint16(0,0,true);v.setUint16(2,1,true);v.setUint16(4,1,true);
  u[6]=size>=256?0:size;u[7]=size>=256?0:size;v.setUint16(10,1,true);v.setUint16(12,32,true);
  v.setUint32(14,png.length,true);v.setUint32(18,22,true);u.set(png,22);
  return new Blob([buf],{type:'image/x-icon'});
}

/* ---------- audio WAV encoder ---------- */
async function convertToWav(file){
  const ab=await file.arrayBuffer();
  const ac=new (window.AudioContext||window.webkitAudioContext)();
  const decoded=await ac.decodeAudioData(ab);
  await ac.close?.();
  const sr=+S.sr||44100,ch=S.mono?1:Math.min(2,decoded.numberOfChannels);
  const offline=new OfflineAudioContext(ch,Math.ceil(decoded.duration*sr),sr);
  const src=offline.createBufferSource();src.buffer=decoded;src.connect(offline.destination);src.start(0);
  const buf=await offline.startRendering();
  const len=buf.length,dataLen=len*ch*2,out=new ArrayBuffer(44+dataLen),v=new DataView(out);
  const ws=(o,s)=>{for(let i=0;i<s.length;i++)v.setUint8(o+i,s.charCodeAt(i));};
  ws(0,'RIFF');v.setUint32(4,36+dataLen,true);ws(8,'WAVE');ws(12,'fmt ');
  v.setUint32(16,16,true);v.setUint16(20,1,true);v.setUint16(22,ch,true);v.setUint32(24,sr,true);
  v.setUint32(28,sr*ch*2,true);v.setUint16(32,ch*2,true);v.setUint16(34,16,true);ws(36,'data');v.setUint32(40,dataLen,true);
  const chans=Array.from({length:ch},(_,i)=>buf.getChannelData(i));
  let o=44;
  for(let i=0;i<len;i++)for(let c=0;c<ch;c++){
    const s=Math.max(-1,Math.min(1,chans[c][i]));
    v.setInt16(o,s<0?s*0x8000:s*0x7FFF,true);o+=2;
  }
  return new Blob([out],{type:'audio/wav'});
}

/* ---------- data & text converters ---------- */
function parseDelimited(text,delim){
  const rows=[];let row=[],cur='',q=false;
  for(let i=0;i<text.length;i++){
    const ch=text[i],nx=text[i+1];
    if(q){if(ch==='"'&&nx==='"'){cur+='"';i++;}else if(ch==='"')q=false;else cur+=ch;}
    else{if(ch==='"')q=true;else if(ch===delim){row.push(cur);cur='';}else if(ch==='\r'&&nx==='\n'){row.push(cur);rows.push(row);row=[];cur='';i++;}else if(ch==='\n'||ch==='\r'){row.push(cur);rows.push(row);row=[];cur='';}else cur+=ch;}
  }
  if(cur.length||row.length){row.push(cur);rows.push(row);}
  return rows.filter(r=>r.some(c=>c!==''));
}
function rowsToObjects(rows){
  if(!rows.length)return [];
  const head=rows[0].map((h,i)=>h.trim()||`col_${i+1}`);
  return rows.slice(1).map(r=>Object.fromEntries(head.map((k,i)=>[k,r[i]??''])));
}
function toRows(data){
  if(Array.isArray(data)){
    if(!data.length)return [];
    if(data.every(x=>x&&typeof x==='object'&&!Array.isArray(x))){
      const cols=[...new Set(data.flatMap(x=>Object.keys(x)))];
      return [cols,...data.map(x=>cols.map(k=>x[k]==null?'':typeof x[k]==='object'?JSON.stringify(x[k]):String(x[k])))];
    }
    if(data.every(Array.isArray))return data.map(r=>r.map(v=>String(v??'')));
    return [['value'],...data.map(v=>[typeof v==='object'?JSON.stringify(v):String(v??'')])];
  }
  if(data&&typeof data==='object')return [['key','value'],...Object.entries(data).map(([k,v])=>[k,typeof v==='object'?JSON.stringify(v):String(v??'')])];
  return [['value'],[String(data??'')]];
}
const escDelim=(v,d)=>{const s=String(v??'');return s.includes(d)||s.includes('"')||s.includes('\n')?'"'+s.replace(/"/g,'""')+'"':s;};
const toDelim=(rows,d)=>rows.map(r=>r.map(c=>escDelim(c,d)).join(d)).join('\n');

function toYaml(v,ind=0){
  const pad='  '.repeat(ind);
  if(v===null||v===undefined)return 'null';
  if(typeof v==='number'||typeof v==='boolean')return String(v);
  if(typeof v==='string'){
    if(/[:#\n\r"']|^\s|\s$/.test(v)||v===''||/^(true|false|null|\d+(\.\d+)?)$/i.test(v))return JSON.stringify(v);
    return v;
  }
  if(Array.isArray(v))return v.length?v.map(it=>typeof it==='object'&&it!==null?`${pad}-\n${toYaml(it,ind+1)}`:`${pad}- ${toYaml(it,ind+1)}`).join('\n'):'[]';
  const entries=Object.entries(v);
  return entries.length?entries.map(([k,val])=>typeof val==='object'&&val!==null&&!(Array.isArray(val)&&!val.length)?`${pad}${k}:\n${toYaml(val,ind+1)}`:`${pad}${k}: ${toYaml(val,ind+1)}`).join('\n'):'{}';
}
function parseSimpleYaml(text){
  const lines=text.replace(/\r/g,'').split('\n').filter(l=>l.trim()&&!l.trim().startsWith('#'));
  const parseVal=s=>{s=s.trim();if(s==='null'||s==='~')return null;if(s==='true')return true;if(s==='false')return false;if(/^-?\d+(\.\d+)?$/.test(s))return +s;if((s.startsWith('"')&&s.endsWith('"'))||(s.startsWith("'")&&s.endsWith("'")))return s.slice(1,-1);return s;};
  const root=lines[0]?.trim().startsWith('-')?[]:{};
  const stack=[{ind:-1,obj:root}];
  for(const line of lines){
    const ind=line.match(/^ */)[0].length,t=line.trim();
    while(stack.length>1&&stack[stack.length-1].ind>=ind)stack.pop();
    const cur=stack[stack.length-1].obj;
    if(t.startsWith('- ')){
      const val=t.slice(2).trim();
      const target=Array.isArray(cur)?cur:(cur._items=cur._items||[]);
      if(val.includes(':')&&!val.startsWith('"')){const [k,...r]=val.split(':');const o={[k.trim()]:parseVal(r.join(':'))};target.push(o);stack.push({ind,obj:o});}
      else target.push(parseVal(val));
    }else if(t.includes(':')){
      const idx=t.indexOf(':'),k=t.slice(0,idx).trim(),rest=t.slice(idx+1).trim();
      if(!rest){const next={};cur[k]=next;stack.push({ind,obj:next});}
      else cur[k]=parseVal(rest);
    }
  }
  return root;
}
function xmlToJson(node){
  if(node.nodeType===3)return node.nodeValue.trim();
  const kids=[...node.childNodes].filter(n=>n.nodeType===1||(n.nodeType===3&&n.nodeValue.trim()));
  if(kids.length===1&&kids[0].nodeType===3)return kids[0].nodeValue.trim();
  const obj={};
  for(const k of kids){
    if(k.nodeType===3)continue;
    const val=xmlToJson(k);
    if(k.tagName in obj){if(!Array.isArray(obj[k.tagName]))obj[k.tagName]=[obj[k.tagName]];obj[k.tagName].push(val);}
    else obj[k.tagName]=val;
  }
  return obj;
}
const escXml=s=>String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
const safeTag=s=>String(s).replace(/[^a-zA-Z0-9_-]/g,'_').replace(/^(\d)/,'_$1')||'item';
function toXml(v,tag='root',ind=0,pretty=true){
  const pad=pretty?'  '.repeat(ind):'',nl=pretty?'\n':'',t=safeTag(tag);
  if(v===null||v===undefined||typeof v!=='object')return `${pad}<${t}>${escXml(v??'')}</${t}>`;
  if(Array.isArray(v))return `${pad}<${t}>${nl}${v.map(it=>toXml(it,'item',ind+1,pretty)).join(nl)}${nl}${pad}</${t}>`;
  const inner=Object.entries(v).map(([k,val])=>toXml(val,k,ind+1,pretty)).join(nl);
  return `${pad}<${t}>${nl}${inner}${nl}${pad}</${t}>`;
}
function mdToHtml(md){
  let h=esc(md).replace(/^### (.+)$/gm,'<h3>$1</h3>').replace(/^## (.+)$/gm,'<h2>$1</h2>').replace(/^# (.+)$/gm,'<h1>$1</h1>')
    .replace(/\*\*(.+?)\*\*/g,'<strong>$1</strong>').replace(/\*(.+?)\*/g,'<em>$1</em>').replace(/`([^`]+)`/g,'<code>$1</code>')
    .replace(/\[([^\]]+)\]\(([^)]+)\)/g,'<a href="$2">$1</a>');
  h=h.split(/\n{2,}/).map(b=>/^<h[1-3]>/.test(b.trim())?b:`<p>${b.replace(/\n/g,'<br>')}</p>`).join('\n');
  return `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><title>Converted</title><style>body{font:16px/1.6 system-ui,sans-serif;max-width:740px;margin:40px auto;padding:0 16px}table{border-collapse:collapse;width:100%}th,td{border:1px solid #ccc;padding:6px 10px;text-align:left}</style></head><body>\n${h}\n</body></html>`;
}
function rowsToHtmlTable(rows){
  if(!rows.length)return '';
  const head=`<thead><tr>${rows[0].map(c=>`<th>${esc(c)}</th>`).join('')}</tr></thead>`;
  const body=`<tbody>${rows.slice(1).map(r=>`<tr>${r.map(c=>`<td>${esc(c)}</td>`).join('')}</tr>`).join('')}</tbody>`;
  return `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><title>Table</title><style>body{font:14px system-ui,sans-serif;padding:24px}table{border-collapse:collapse;width:100%}th,td{border:1px solid #000;padding:6px 10px;text-align:left}th{background:#eee}</style></head><body><table>${head}${body}</table></body></html>`;
}
function rowsToMdTable(rows){
  if(!rows.length)return '';
  const line=r=>'| '+r.map(c=>String(c).replace(/\|/g,'\\|').replace(/\n/g,' ')).join(' | ')+' |';
  return [line(rows[0]),'| '+rows[0].map(()=>'---').join(' | ')+' |',...rows.slice(1).map(line)].join('\n');
}
function htmlToText(html){
  const doc=new DOMParser().parseFromString(html,'text/html');
  return (doc.body?.textContent||'').replace(/\n{3,}/g,'\n\n').trim();
}
function readDataUrl(file){
  return new Promise((res,rej)=>{const r=new FileReader();r.onload=()=>res(String(r.result));r.onerror=()=>rej(r.error);r.readAsDataURL(file);});
}

async function convertDataOrText(it,toExt){
  const text=await it.file.text();
  if(it.group==='data'){
    let data;
    if(it.ext==='json')data=JSON.parse(text);
    else if(it.ext==='csv')data=rowsToObjects(parseDelimited(text,','));
    else if(it.ext==='tsv')data=rowsToObjects(parseDelimited(text,'\t'));
    else if(it.ext==='yaml'||it.ext==='yml')data=parseSimpleYaml(text);
    else if(it.ext==='xml'){const d=new DOMParser().parseFromString(text,'application/xml');if(d.querySelector('parsererror'))throw new Error('Invalid XML');data=xmlToJson(d.documentElement);}
    else data=text;
    const rows=toRows(data);
    if(toExt==='json')return new Blob([JSON.stringify(data,null,S.pretty?2:0)],{type:'application/json'});
    if(toExt==='csv')return new Blob([toDelim(rows,',')],{type:'text/csv'});
    if(toExt==='tsv')return new Blob([toDelim(rows,'\t')],{type:'text/tab-separated-values'});
    if(toExt==='yaml')return new Blob([toYaml(data)+'\n'],{type:'application/x-yaml'});
    if(toExt==='xml')return new Blob([`<?xml version="1.0" encoding="UTF-8"?>\n${toXml(data,'root',0,S.pretty)}`],{type:'application/xml'});
    if(toExt==='html')return new Blob([rowsToHtmlTable(rows)],{type:'text/html'});
    if(toExt==='md')return new Blob([rowsToMdTable(rows)],{type:'text/markdown'});
    if(toExt==='txt')return new Blob([toDelim(rows,'  |  ')],{type:'text/plain'});
  }
  if(toExt==='html')return new Blob([mdToHtml(text)],{type:'text/html'});
  if(toExt==='txt')return new Blob([it.ext==='html'||it.ext==='htm'?htmlToText(text):text],{type:'text/plain'});
  if(toExt==='md')return new Blob([it.ext==='html'||it.ext==='htm'?htmlToText(text):text],{type:'text/markdown'});
  if(toExt==='json')return new Blob([JSON.stringify({name:it.name,lines:text.split(/\r?\n/),text},null,S.pretty?2:0)],{type:'application/json'});
  throw new Error('Unsupported conversion');
}

/* ---------- convert runner ---------- */
$('[data-go]').onclick=async()=>{
  if(busy||!files.length||!target)return;
  busy=true;res.hidden=true;draw();
  const fmtInfo=FMT_BY_EXT[target],outExt=fmtInfo.outExt||target;
  const outs=[];
  const q=Math.max(0.1,Math.min(1,S.q/100));
  const pdfPages=[];

  try{
    for(let i=0;i<files.length;i++){
      const it=files[i];
      tvProgress(res,`Converting ${it.name}…`,i,files.length);

      if(target==='b64'){
        const du=await readDataUrl(it.file);
        outs.push({name:`${baseName(it.name)}${S.suffix||''}.txt`,blob:new Blob([du],{type:'text/plain'})});
        continue;
      }
      if(target==='json'&&it.group==='other'){
        const du=await readDataUrl(it.file);
        const obj={name:it.name,type:it.file.type||'application/octet-stream',size:it.size,dataUrl:du};
        outs.push({name:`${baseName(it.name)}${S.suffix||''}.json`,blob:new Blob([JSON.stringify(obj,null,S.pretty?2:0)],{type:'application/json'})});
        continue;
      }
      if((it.group==='image'||it.group==='heic')&&target==='pdf'){
        const bmp=await decodeImage(it);
        const c=bitmapToCanvas(bmp,S.bg||'#ffffff',S.maxw);
        const jb=await canvasBlob(c,'image/jpeg',q);
        const page={pw:c.width*.75,ph:c.height*.75,dx:0,dy:0,dw:c.width*.75,dh:c.height*.75,img:{w:c.width,h:c.height,bytes:new Uint8Array(await jb.arrayBuffer())}};
        bmp.close?.();
        if(S.mergepdf&&files.length>1)pdfPages.push(page);
        else outs.push({name:`${baseName(it.name)}${S.suffix||''}.pdf`,blob:buildPDF([page],baseName(it.name))});
        continue;
      }
      if((it.group==='image'||it.group==='heic')&&['jpg','png','webp','bmp','ico'].includes(target)){
        const bmp=await decodeImage(it);
        let blob;
        if(target==='ico')blob=await encodeICO(bmp);
        else{
          const bg=(target==='jpg'||target==='bmp')?(S.bg||'#ffffff'):null;
          const c=bitmapToCanvas(bmp,bg,S.maxw);
          blob=target==='bmp'?encodeBMP(c):await canvasBlob(c,fmtInfo.mime,target==='png'?undefined:q);
        }
        bmp.close?.();
        outs.push({name:`${baseName(it.name)}${S.suffix||''}.${outExt}`,blob});
        continue;
      }
      if(it.group==='pdf'){
        tvMessage(res,'Loading PDF engine…','This happens once per visit.');
        const pdfjs=await getPdfJs();
        const doc=await pdfjs.getDocument({data:(await it.file.arrayBuffer()).slice(0)}).promise;
        if(target==='txt'){
          const chunks=[];
          for(let p=1;p<=doc.numPages;p++){
            const pg=await doc.getPage(p),tc=await pg.getTextContent();
            chunks.push(tc.items.map(x=>x.str).join(' '));pg.cleanup();
          }
          outs.push({name:`${baseName(it.name)}${S.suffix||''}.txt`,blob:new Blob([chunks.join('\n\n')],{type:'text/plain'})});
        }else{
          const scale=(+S.dpi||150)/72;
          for(let p=1;p<=doc.numPages;p++){
            tvProgress(res,`Rendering page ${p}/${doc.numPages}…`,i,files.length);
            const pg=await doc.getPage(p),c=await renderPdfPage(pg,scale);
            const blob=await canvasBlob(c,fmtInfo.mime,target==='png'?undefined:q);
            const suffix=doc.numPages>1?`-p${p}`:'';
            outs.push({name:`${baseName(it.name)}${suffix}${S.suffix||''}.${outExt}`,blob});
            c.width=c.height=0;pg.cleanup();
          }
        }
        doc.destroy();
        continue;
      }
      if(it.group==='audio'&&target==='wav'){
        outs.push({name:`${baseName(it.name)}${S.suffix||''}.wav`,blob:await convertToWav(it.file)});
        continue;
      }
      if(it.group==='data'||it.group==='text'){
        outs.push({name:`${baseName(it.name)}${S.suffix||''}.${outExt}`,blob:await convertDataOrText(it,target)});
        continue;
      }
      throw new Error(`Can't convert ${it.ext.toUpperCase()} to ${target.toUpperCase()}`);
    }
    if(pdfPages.length){
      const base=files.length===1?baseName(files[0].name):'converted';
      outs.push({name:`${base}${S.suffix||''}.pdf`,blob:buildPDF(pdfPages,base)});
    }
    const names=uniqueNames(outs.map(o=>o.name));
    outs.forEach((o,k)=>o.name=names[k]);
    const total=outs.reduce((a,o)=>a+o.blob.size,0);
    const all=async()=>outs.length===1?download(outs[0].blob,outs[0].name):download(await makeZip(outs),'converted-files.zip');
    res.hidden=false;
    res.innerHTML=`<div class="head"><div class="info"><b class="t">${outs.length} file${outs.length>1?'s':''} ready</b><span class="mono">${outExt.toUpperCase()} · ${fmt(total)} total</span></div><button type="button" class="btn primary" data-all>${outs.length>1?'Download all (.zip)':'Download'}</button></div>`
      +(outs.length>1?`<div class="rows">${outs.map((o,k)=>`<div class="line"><span class="nm">${esc(o.name)}</span><span class="mono">${fmt(o.blob.size)}</span><button type="button" class="tool" data-one="${k}">Download</button></div>`).join('')}</div>`:'');
    res.querySelector('[data-all]').onclick=all;
    res.querySelectorAll('[data-one]').forEach(b=>b.onclick=()=>download(outs[+b.dataset.one].blob,outs[+b.dataset.one].name));
    await all();
    toast(outs.length>1?`Converted ${outs.length} files`:'Converted!');
  }catch(e){
    tvMessage(res,'Couldn\'t convert',e?.message||String(e));
  }
  busy=false;draw();
};

syncControls();draw();
})();
