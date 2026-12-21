/* Watermark: runs inside #view-mark */
(()=>{
const sc=tvScope('view-mark'),{root,$,$$}=sc;
const POS=['tl','tc','tr','ml','mc','mr','bl','bc','br'];
root.innerHTML=tvShell({
  h1:'Stamp it.<br>Every photo at once.',
  p:'Add your name, a copyright line or your logo across a whole batch of photos.',
  panelTitle:'Watermark',
  panel:`<div class="sec"><div class="lab"><span class="n">01</span> Type</div>
      <div class="seg" data-kind><button type="button" data-v="text">Text</button><button type="button" data-v="logo">Logo image</button></div>
      <div data-k="text"><div class="row"><input class="txt" data-text placeholder="© Your name"></div>
        <div class="row"><span>Font</span><select class="sel" data-font><option value="sans">Clean</option><option value="serif">Classic</option><option value="mono">Typewriter</option><option value="bold">Heavy</option><option value="script">Handwritten</option></select></div>
        <div class="row"><span>Colour</span><input type="color" data-color><label class="check" style="margin:0"><input type="checkbox" data-outline><span>Outline</span></label></div></div>
      <div data-k="logo"><div class="row"><button type="button" class="tool" data-pickLogo>Choose logo…</button><span class="mono" data-logoName style="min-width:0">none yet</span><input type="file" accept="image/*" data-logoFile hidden></div>
        <p class="hint">PNG with a transparent background looks best.</p></div></div>
    <div class="sec"><div class="lab"><span class="n">02</span> Position</div>
      <div class="pgrid" data-pos>${POS.map(p=>`<button type="button" data-p="${p}" title="${p}"></button>`).join('')}</div>
      <label class="check"><input type="checkbox" data-tile><span>Repeat across the whole photo</span></label></div>
    <div class="sec"><div class="lab"><span class="n">03</span> Look</div>
      <div class="row" style="margin-top:0"><span>Size</span><input type="range" min="2" max="60" data-size><b class="mono" data-sizeOut></b></div>
      <div class="row"><span>Opacity</span><input type="range" min="5" max="100" data-op><b class="mono" data-opOut></b></div>
      <div class="row"><span>Rotation</span><input type="range" min="-90" max="90" data-rotate><b class="mono" data-rotOut></b></div></div>
    <div class="go"><button type="button" class="btn primary" data-go disabled>Add watermark</button></div>`,
  workTitle:'Preview',
  work:tvDropHTML('Drop photos here','or click to choose · as many as you like','image/*')+
    `<div class="stage" data-stage hidden style="margin-top:14px"><canvas data-cv style="max-width:100%;display:block"></canvas></div><div class="strip" data-strip></div><div class="result" data-result hidden></div>`
});
const FONTS={sans:'600 {s}px "Segoe UI",Geneva,Verdana,sans-serif',serif:'italic 600 {s}px Georgia,"Times New Roman",serif',mono:'700 {s}px "Courier New",monospace',bold:'900 {s}px Impact,"Arial Black",sans-serif',script:'700 {s}px "Segoe Script","Brush Script MT","Lucida Handwriting",cursive'};
const DEF={kind:'text',text:'© Your name',font:'sans',color:'#ffffff',outline:true,pos:'br',tile:false,size:6,op:60,rotate:0,logoSize:20};
let S=loadSettings('toolbox_mark',DEF),logo=null;
const items=[];let uid=0,cur=null;const res=$('[data-result]');
tvDrop(sc,async files=>{
  for(const f of files.filter(isImg)){try{const bmp=await createImageBitmap(f,{imageOrientation:'from-image'});items.push({id:++uid,file:f,name:f.name||'photo.png',bmp});}catch(e){toast('Couldn\'t read '+f.name);}}
  if(!cur&&items.length)cur=items[0];res.hidden=true;drawAll();
});
const save=()=>saveSettings('toolbox_mark',S);
function sync(){
  $$('[data-kind] button').forEach(b=>b.classList.toggle('on',b.dataset.v===S.kind));
  $('[data-k="text"]').hidden=S.kind!=='text';$('[data-k="logo"]').hidden=S.kind!=='logo';
  $('[data-text]').value=S.text;$('[data-font]').value=S.font;$('[data-color]').value=S.color;$('[data-outline]').checked=S.outline;
  $$('[data-p]').forEach(b=>b.classList.toggle('on',b.dataset.p===S.pos&&!S.tile));$('[data-tile]').checked=S.tile;
  const sz=S.kind==='text'?S.size:S.logoSize;$('[data-size]').value=sz;$('[data-sizeOut]').textContent=sz+'%';
  $('[data-op]').value=S.op;$('[data-opOut]').textContent=S.op+'%';$('[data-rotate]').value=S.rotate;$('[data-rotOut]').textContent=S.rotate+'°';
  $('[data-go]').disabled=!items.length||(S.kind==='logo'&&!logo);
  $('[data-go]').textContent=items.length>1?`Watermark ${items.length} photos`:'Add watermark';
}
function changed(){save();sync();preview();}
$$('[data-kind] button').forEach(b=>b.onclick=()=>{S.kind=b.dataset.v;changed();});
$('[data-text]').oninput=e=>{S.text=e.target.value;changed();};
$('[data-font]').onchange=e=>{S.font=e.target.value;changed();};
$('[data-color]').oninput=e=>{S.color=e.target.value;changed();};
$('[data-outline]').onchange=e=>{S.outline=e.target.checked;changed();};
$$('[data-p]').forEach(b=>b.onclick=()=>{S.pos=b.dataset.p;S.tile=false;changed();});
$('[data-tile]').onchange=e=>{S.tile=e.target.checked;changed();};
$('[data-size]').oninput=e=>{if(S.kind==='text')S.size=+e.target.value;else S.logoSize=+e.target.value;changed();};
$('[data-op]').oninput=e=>{S.op=+e.target.value;changed();};
$('[data-rotate]').oninput=e=>{S.rotate=+e.target.value;changed();};
$('[data-pickLogo]').onclick=()=>$('[data-logoFile]').click();
$('[data-logoFile]').onchange=async e=>{const f=e.target.files[0];e.target.value='';if(!f)return;try{logo=await createImageBitmap(f);$('[data-logoName]').textContent=f.name;changed();}catch(err){toast('Couldn\'t read that logo');}};

/* draw the mark on a W×H canvas context */
function stamp(x,W,H){
  x.save();x.globalAlpha=S.op/100;
  const m=Math.min(W,H)*.03,rot=S.rotate*Math.PI/180;
  let mw,mh,paint;
  if(S.kind==='text'){
    const txt=S.text||' ',fs=Math.max(8,W*S.size/100*.55);
    x.font=FONTS[S.font].replace('{s}',fs.toFixed(1));x.textAlign='center';x.textBaseline='middle';
    mw=x.measureText(txt).width;mh=fs*1.2;
    paint=()=>{if(S.outline){x.lineWidth=Math.max(1,fs/14);x.strokeStyle=lum(S.color)>.5?'rgba(0,0,0,.55)':'rgba(255,255,255,.6)';x.lineJoin='round';x.strokeText(txt,0,0);}x.fillStyle=S.color;x.fillText(txt,0,0);};
  }else{
    if(!logo){x.restore();return;}
    mw=W*S.logoSize/100;mh=mw*logo.height/logo.width;paint=()=>x.drawImage(logo,-mw/2,-mh/2,mw,mh);
  }
  // rotated bounding box so corners stay inside the photo
  const bw=Math.abs(mw*Math.cos(rot))+Math.abs(mh*Math.sin(rot)),bh=Math.abs(mw*Math.sin(rot))+Math.abs(mh*Math.cos(rot));
  const one=(cx,cy)=>{x.save();x.translate(cx,cy);x.rotate(rot);paint();x.restore();};
  if(S.tile){
    const gx=bw+Math.max(W,H)*.08,gy=bh+Math.max(W,H)*.08;
    for(let yy=gy/2,row=0;yy<H+gy;yy+=gy,row++)for(let xx=(row%2?gx/2:0);xx<W+gx;xx+=gx)one(xx,yy);
  }else{
    const col=S.pos[1],rw=S.pos[0];
    const cx=col==='l'?m+bw/2:col==='r'?W-m-bw/2:W/2,cy=rw==='t'?m+bh/2:rw==='b'?H-m-bh/2:H/2;
    one(cx,cy);
  }
  x.restore();
}
function lum(hex){const n=parseInt(hex.slice(1),16);return((n>>16&255)*.299+(n>>8&255)*.587+(n&255)*.114)/255;}
function preview(){
  const st=$('[data-stage]');st.hidden=!cur;if(!cur)return;
  const k=Math.min(1,900/cur.bmp.width,560/cur.bmp.height),c=$('[data-cv]');
  c.width=Math.round(cur.bmp.width*k);c.height=Math.round(cur.bmp.height*k);
  const x=c.getContext('2d');x.drawImage(cur.bmp,0,0,c.width,c.height);stamp(x,c.width,c.height);
}
function drawAll(){
  $('.drop').classList.toggle('compact',items.length>0);
  $('.wt').textContent=items.length?`Preview (${items.length} photo${items.length>1?'s':''})`:'Preview';
  $('[data-strip]').innerHTML=items.length>1?items.map(it=>`<button type="button" class="sth ${it===cur?'on':''}" data-pick="${it.id}"><span>${esc(it.name)}</span><i data-del="${it.id}" title="Remove">✕</i></button>`).join(''):(items.length?`<button type="button" class="sth on"><span>${esc(items[0].name)}</span><i data-del="${items[0].id}" title="Remove">✕</i></button>`:'');
  sync();preview();
}
$('[data-strip]').addEventListener('click',e=>{
  const d=e.target.closest('[data-del]');if(d){const i=items.findIndex(x=>x.id==d.dataset.del);if(i>=0){const was=items[i]===cur;items.splice(i,1);if(was)cur=items[0]||null;}drawAll();return;}
  const p=e.target.closest('[data-pick]');if(p){cur=items.find(x=>x.id==p.dataset.pick);drawAll();}
});
$('[data-go]').onclick=async()=>{
  const btn=$('[data-go]');btn.disabled=true;const outs=[];
  for(let i=0;i<items.length;i++){
    tvProgress(res,'Stamping…',i,items.length);
    const it=items[i],c=document.createElement('canvas');c.width=it.bmp.width;c.height=it.bmp.height;
    const x=c.getContext('2d'),type=['image/jpeg','image/png','image/webp'].includes(it.file.type)?it.file.type:'image/jpeg';
    if(type==='image/jpeg'){x.fillStyle='#fff';x.fillRect(0,0,c.width,c.height);}
    x.drawImage(it.bmp,0,0);stamp(x,c.width,c.height);
    outs.push({name:`${baseName(it.name)}_watermarked.${{'image/jpeg':'jpg','image/png':'png','image/webp':'webp'}[type]}`,blob:await canvasBlob(c,type,type==='image/png'?undefined:.92)});
  }
  const n=uniqueNames(outs.map(o=>o.name));outs.forEach((o,i)=>o.name=n[i]);
  const all=async()=>outs.length===1?download(outs[0].blob,outs[0].name):download(await makeZip(outs),'watermarked-photos.zip');
  res.hidden=false;res.innerHTML=`<div class="head"><div class="info"><b class="t">${outs.length} photo${outs.length>1?'s':''} watermarked</b><span class="mono">${fmt(outs.reduce((a,o)=>a+o.blob.size,0))} total</span></div><button type="button" class="btn primary" data-all>${outs.length>1?'Download all (.zip)':'Download'}</button></div>`;
  res.querySelector('[data-all]').onclick=all;await all();btn.disabled=false;sync();
};
sync();
})();
