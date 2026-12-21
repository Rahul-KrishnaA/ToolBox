/* Metadata Cleaner: runs inside #view-meta.
   Reads EXIF from JPEGs, then strips hidden data byte-for-byte (no quality loss) where possible. */
(()=>{
const sc=tvScope('view-meta'),{root,$,$$}=sc;
root.innerHTML=tvShell({
  h1:'See what\'s hidden.<br>Then wipe it.',
  p:'Photos carry hidden details: where they were taken, the phone, the date. See them, then remove them before you share.',
  panelTitle:'Clean options',
  panel:`<div class="sec"><div class="lab"><span class="n">01</span> Remove</div>
      <p class="hint" style="margin-top:0">Everything hidden: GPS location, camera and phone model, dates, software, comments, thumbnails.</p>
      <label class="check"><input type="checkbox" data-icc><span>Keep colour profile <small style="color:var(--g3)">(keeps colours accurate)</small></span></label></div>
    <div class="sec"><div class="lab"><span class="n">02</span> Quality</div>
      <p class="hint" style="margin-top:0">JPG and PNG are cleaned without re-saving, so quality stays exactly the same. Other formats, and photos that rely on a rotation tag, are re-saved at high quality.</p></div>
    <div class="go"><button type="button" class="btn primary" data-go disabled>Clean photos</button></div>`,
  workTitle:'Photos',
  work:tvDropHTML('Drop photos here','or click to choose · JPG, PNG, WebP','image/*')+`<div class="rows" data-rows></div><div class="result" data-result hidden></div>`
});
let S=loadSettings('toolbox_meta',{icc:true});
$('[data-icc]').checked=S.icc;$('[data-icc]').onchange=e=>{S.icc=e.target.checked;saveSettings('toolbox_meta',S);};
const items=[];let uid=0;const rows=$('[data-rows]'),res=$('[data-result]');
tvDrop(sc,async files=>{
  for(const f of files.filter(isImg)){const buf=await f.arrayBuffer();items.push({id:++uid,file:f,name:f.name||'photo',size:f.size,buf,info:inspect(buf,f)});}
  res.hidden=true;draw();
});

/* ---------- EXIF reading ---------- */
const TAGS={0x010F:'Camera maker',0x0110:'Camera model',0x0131:'Software',0x0132:'Modified',0x013B:'Artist',0x8298:'Copyright',0x0112:'Orientation',
  0x9003:'Taken',0xA434:'Lens',0x829A:'Exposure',0x829D:'F-number',0x8827:'ISO',0x920A:'Focal length',0xA431:'Camera serial',0xA430:'Owner'};
function readTiff(v,t){
  const le=v.getUint16(t)===0x4949,u16=o=>v.getUint16(o,le),u32=o=>v.getUint32(o,le),i32=o=>v.getInt32(o,le);
  const SZ={1:1,2:1,3:2,4:4,5:8,7:1,9:4,10:8};
  function ifd(o){
    const out={};if(o<0||o+2>v.byteLength)return out;
    const n=u16(o);
    for(let i=0;i<n;i++){
      const e=o+2+i*12;if(e+12>v.byteLength)break;
      const tag=u16(e),type=u16(e+2),cnt=u32(e+4),size=(SZ[type]||1)*cnt,p=size>4?t+u32(e+8):e+8;
      if(p+size>v.byteLength)continue;
      let val;
      if(type===2){val='';for(let k=0;k<cnt;k++){const ch=v.getUint8(p+k);if(!ch)break;val+=String.fromCharCode(ch);}val=val.trim();}
      else if(type===3)val=cnt===1?u16(p):Array.from({length:cnt},(_,k)=>u16(p+k*2));
      else if(type===4)val=cnt===1?u32(p):u32(p);
      else if(type===5||type===10){const r=k=>{const a=type===5?u32(p+k*8):i32(p+k*8),b=type===5?u32(p+k*8+4):i32(p+k*8+4);return b?a/b:0;};val=cnt===1?r(0):Array.from({length:cnt},(_,k)=>r(k));}
      else val=cnt;
      out[tag]=val;
    }
    return out;
  }
  const ifd0=ifd(t+u32(t+4)),exif=ifd0[0x8769]?ifd(t+ifd0[0x8769]):{},gps=ifd0[0x8825]?ifd(t+ifd0[0x8825]):{};
  return {...ifd0,...exif,gps};
}
function inspect(buf,f){
  const v=new DataView(buf),info={kind:'other',fields:[],gps:null,orientation:1,hidden:0};
  if(v.byteLength>3&&v.getUint16(0)===0xFFD8){
    info.kind='jpeg';let o=2;
    while(o+4<v.byteLength){
      const m=v.getUint16(o);if((m&0xFF00)!==0xFF00)break;if(m===0xFFDA)break;
      const len=v.getUint16(o+2);
      if((m>=0xFFE1&&m<=0xFFEF&&m!==0xFFEE)||m===0xFFFE)info.hidden+=len;
      if(m===0xFFE1&&v.getUint32(o+4)===0x45786966){
        try{
          const ex=readTiff(v,o+10);
          for(const [tag,label] of Object.entries(TAGS)){
            let val=ex[tag];if(val===undefined||val===''||tag==0x0112)continue;
            if(tag==0x829A)val=val<1?'1/'+Math.round(1/val)+' s':val+' s';
            if(tag==0x829D)val='f/'+(+val).toFixed(1);
            if(tag==0x920A)val=Math.round(val)+' mm';
            info.fields.push([label,String(val)]);
          }
          info.orientation=ex[0x0112]||1;
          const g=ex.gps;
          if(g&&Array.isArray(g[2])&&Array.isArray(g[4])){
            const dms=a=>a[0]+a[1]/60+a[2]/3600;
            const lat=dms(g[2])*(g[1]==='S'?-1:1),lon=dms(g[4])*(g[3]==='W'?-1:1);
            if(lat||lon)info.gps=`${lat.toFixed(5)}, ${lon.toFixed(5)}`;
          }
        }catch(e){}
      }
      o+=2+len;
    }
  }else if(v.byteLength>8&&v.getUint32(0)===0x89504E47){
    info.kind='png';let o=8;
    while(o+8<=v.byteLength){
      const len=v.getUint32(o),type=String.fromCharCode(v.getUint8(o+4),v.getUint8(o+5),v.getUint8(o+6),v.getUint8(o+7));
      if(['tEXt','zTXt','iTXt','eXIf','tIME'].includes(type)){info.hidden+=len;
        if(type==='tEXt'){let s='';for(let k=0;k<Math.min(len,120);k++){const c=v.getUint8(o+8+k);s+=c?String.fromCharCode(c):': ';}info.fields.push(['Text',s]);}}
      o+=12+len;
    }
  }else info.kind=f.type.split('/')[1]||'image';
  return info;
}

/* ---------- cleaning ---------- */
function stripJpeg(buf,keepIcc){
  const u=new Uint8Array(buf),v=new DataView(buf),parts=[u.subarray(0,2)];let o=2;
  while(o+4<=u.length){
    const m=v.getUint16(o);
    if(m===0xFFDA||(m&0xFF00)!==0xFF00){parts.push(u.subarray(o));break;}
    const len=v.getUint16(o+2),seg=u.subarray(o,o+2+len);
    const drop=(m>=0xFFE1&&m<=0xFFEF&&m!==0xFFEE&&!(keepIcc&&m===0xFFE2))||m===0xFFFE;
    if(!drop)parts.push(seg);
    o+=2+len;
  }
  return new Blob(parts,{type:'image/jpeg'});
}
function stripPng(buf){
  const u=new Uint8Array(buf),v=new DataView(buf),parts=[u.subarray(0,8)];let o=8;
  while(o+8<=u.length){
    const len=v.getUint32(o),type=String.fromCharCode(u[o+4],u[o+5],u[o+6],u[o+7]);
    if(!['tEXt','zTXt','iTXt','eXIf','tIME'].includes(type))parts.push(u.subarray(o,o+12+len));
    o+=12+len;
  }
  return new Blob(parts,{type:'image/png'});
}
async function resave(it){
  const bmp=await createImageBitmap(it.file,{imageOrientation:'from-image'}),c=document.createElement('canvas');c.width=bmp.width;c.height=bmp.height;
  const type=['image/jpeg','image/png','image/webp'].includes(it.file.type)?it.file.type:'image/png',x=c.getContext('2d');
  if(type==='image/jpeg'){x.fillStyle='#fff';x.fillRect(0,0,c.width,c.height);}
  x.drawImage(bmp,0,0);bmp.close?.();
  return canvasBlob(c,type,type==='image/png'?undefined:.95);
}
async function clean(it){
  let blob,how;
  if(it.info.kind==='jpeg'&&it.info.orientation===1){blob=stripJpeg(it.buf,S.icc);how='lossless';}
  else if(it.info.kind==='png'){blob=stripPng(it.buf);how='lossless';}
  else{blob=await resave(it);how='re-saved';}
  const ext=(it.name.match(/\.[^.]+$/)||['.'+(blob.type.split('/')[1]||'png')])[0];
  return {blob,how,name:baseName(it.name)+'_clean'+ext.replace('.jpeg','.jpg')};
}
function draw(){
  $('.drop').classList.toggle('compact',items.length>0);
  $('.wt').textContent=items.length?`Photos (${items.length})`:'Photos';
  rows.innerHTML=items.map(it=>{
    const f=it.info.fields,found=f.length+(it.info.gps?1:0);
    return `<div class="line" style="align-items:flex-start"><div style="flex:1;min-width:220px">
      <div class="nm">${esc(it.name)}</div>
      <div class="mono" style="margin:2px 0 8px">${fmt(it.size)} · ${it.out?`cleaned → ${fmt(it.out.blob.size)} (${it.out.how})`:found?`${found} hidden detail${found>1?'s':''} found`:it.info.kind==='jpeg'||it.info.kind==='png'?'No readable details found':'Details can\'t be read for this format; cleaning still removes them'}</div>
      ${it.info.gps?`<div class="gpswarn">⚠ Location inside: ${it.info.gps}</div>`:''}
      ${f.length?`<div class="kv">${f.map(([k,v])=>`<span>${esc(k)}</span><span>${esc(v)}</span>`).join('')}</div>`:''}
    </div><div class="tools">${it.out?`<button type="button" class="tool" data-dl="${it.id}">Download</button>`:''}<button type="button" class="tool" data-rm="${it.id}">✕</button></div></div>`;
  }).join('');
  $('[data-go]').disabled=!items.length;$('[data-go]').textContent=items.length>1?`Clean ${items.length} photos`:'Clean photo';
}
rows.addEventListener('click',e=>{
  const r=e.target.closest('[data-rm]');if(r){const i=items.findIndex(x=>x.id==r.dataset.rm);if(i>=0)items.splice(i,1);draw();return;}
  const d=e.target.closest('[data-dl]');if(d){const it=items.find(x=>x.id==d.dataset.dl);if(it?.out)download(it.out.blob,it.out.name);}
});
$('[data-go]').onclick=async()=>{
  const btn=$('[data-go]');btn.disabled=true;
  for(const it of items)it.out=await clean(it);
  draw();
  const outs=items.map(i=>({name:i.out.name,blob:i.out.blob})),n=uniqueNames(outs.map(o=>o.name));outs.forEach((o,i)=>o.name=n[i]);
  const all=async()=>outs.length===1?download(outs[0].blob,outs[0].name):download(await makeZip(outs),'clean-photos.zip');
  res.hidden=false;res.innerHTML=`<div class="head"><div class="info"><b class="t">${outs.length} photo${outs.length>1?'s':''} cleaned</b><span class="mono">Location, camera and date details removed</span></div><button type="button" class="btn primary" data-all>${outs.length>1?'Download all (.zip)':'Download'}</button></div>`;
  res.querySelector('[data-all]').onclick=all;await all();btn.disabled=false;
};
draw();
})();
