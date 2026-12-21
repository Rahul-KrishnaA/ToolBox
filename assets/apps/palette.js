/* Colour Picker: runs inside #view-palette */
(()=>{
const sc=tvScope('view-palette'),{root,$,$$}=sc;
const canEye='EyeDropper' in window;
root.innerHTML=tvShell({
  h1:'Point at it.<br>Get the colour.',
  p:'Drop an image to pick any pixel and get its main colours. Click a colour to copy it.',
  panelTitle:'Colours',
  panel:`<div class="sec"><div class="lab"><span class="n">01</span> Picked</div>
      <div class="sw" data-picked><p class="hint" style="margin:0">Click the image to pick colours.</p></div>
      ${canEye?'<button type="button" class="btn ghost" data-eye style="width:100%;margin-top:10px">Pick from anywhere on screen</button>':''}</div>
    <div class="sec"><div class="lab" style="justify-content:space-between"><span style="display:flex;gap:8px;align-items:center"><span class="n">02</span> Main colours</span>
        <select class="sel" data-k style="flex:0 0 70px;width:70px;padding:2px 4px">${[3,4,5,6,8,10,12].map(n=>`<option>${n}</option>`).join('')}</select></div>
      <div class="sw" data-auto><p class="hint" style="margin:0">Appears when you add an image.</p></div></div>
    <div class="sec"><div class="lab"><span class="n">03</span> Copy as</div>
      <div class="seg" data-fmt><button type="button" data-v="hex">HEX</button><button type="button" data-v="rgb">RGB</button><button type="button" data-v="hsl">HSL</button></div></div>
    <div class="go"><button type="button" class="btn primary" data-css disabled>Copy as CSS</button><button type="button" class="btn ghost" data-png disabled style="width:100%">Download palette image</button><button type="button" class="btn ghost" data-clear style="width:100%;margin-top:8px">Clear picked</button></div>`,
  workTitle:'Image',
  work:tvDropHTML('Drop an image here','or click to choose · or paste with <kbd>Ctrl</kbd> <kbd>V</kbd>','image/*',false)+
    `<div class="stage" data-stage hidden style="margin-top:14px;cursor:crosshair"><canvas data-cv style="display:block;max-width:100%"></canvas><canvas class="loupe" data-loupe width="132" height="132" hidden></canvas><span class="lchip" data-chip hidden></span></div>`
});
let S=loadSettings('toolbox_palette',{k:6,fmt:'hex',picked:[]});
const save=()=>saveSettings('toolbox_palette',S);
let full=null,fx=null,auto=[];
const cv=$('[data-cv]'),loupe=$('[data-loupe]'),chip=$('[data-chip]'),stage=$('[data-stage]');
tvDrop(sc,files=>{const f=files.find(isImg);if(f)load(f);});

const hex=([r,g,b])=>'#'+[r,g,b].map(v=>v.toString(16).padStart(2,'0')).join('').toUpperCase();
function hsl([r,g,b]){r/=255;g/=255;b/=255;const mx=Math.max(r,g,b),mn=Math.min(r,g,b),l=(mx+mn)/2;let h=0,s=0;
  if(mx!==mn){const d=mx-mn;s=l>.5?d/(2-mx-mn):d/(mx+mn);h=mx===r?(g-b)/d+(g<b?6:0):mx===g?(b-r)/d+2:(r-g)/d+4;h*=60;}
  return `hsl(${Math.round(h)}, ${Math.round(s*100)}%, ${Math.round(l*100)}%)`;}
const asText=c=>S.fmt==='rgb'?`rgb(${c[0]}, ${c[1]}, ${c[2]})`:S.fmt==='hsl'?hsl(c):hex(c);
const fromHex=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16));
const light=c=>(c[0]*.299+c[1]*.587+c[2]*.114)>150;

async function load(f){
  try{
    const bmp=await createImageBitmap(f,{imageOrientation:'from-image'});
    full=document.createElement('canvas');full.width=bmp.width;full.height=bmp.height;fx=full.getContext('2d',{willReadFrequently:true});fx.drawImage(bmp,0,0);bmp.close?.();
    stage.hidden=false;$('.drop').classList.add('compact');$('.wt').textContent=`${f.name} (${full.width}×${full.height})`;
    layout();analyse();
  }catch(e){toast('Couldn\'t read that image');}
}
function layout(){
  if(!full)return;
  const k=Math.min(1,(stage.clientWidth-24)/full.width,Math.min(620,window.innerHeight-200)/full.height);
  cv.width=Math.max(1,Math.round(full.width*k));cv.height=Math.max(1,Math.round(full.height*k));
  cv.getContext('2d').drawImage(full,0,0,cv.width,cv.height);
}
window.addEventListener('resize',()=>{if(sc.on())layout();});
tvOnShow(sc,()=>requestAnimationFrame(layout));

/* k-means palette on a small copy of the image */
function analyse(){
  const k=Math.min(160/full.width,160/full.height,1),w=Math.max(1,Math.round(full.width*k)),h=Math.max(1,Math.round(full.height*k));
  const s=document.createElement('canvas');s.width=w;s.height=h;const sx=s.getContext('2d');sx.drawImage(full,0,0,w,h);
  const d=sx.getImageData(0,0,w,h).data,px=[];
  for(let i=0;i<d.length;i+=4)if(d[i+3]>127)px.push([d[i],d[i+1],d[i+2]]);
  if(!px.length){auto=[];drawSw();return;}
  const K=Math.min(S.k,px.length),cent=[px[Math.floor(px.length/2)]];
  while(cent.length<K){let best=null,bd=-1;for(let i=0;i<px.length;i+=7){const p=px[i];let m=1e9;for(const c of cent){const dd=(p[0]-c[0])**2+(p[1]-c[1])**2+(p[2]-c[2])**2;if(dd<m)m=dd;}if(m>bd){bd=m;best=p;}}cent.push(best.slice());}
  let cnt=new Array(K).fill(0);
  for(let it=0;it<12;it++){
    const sum=cent.map(()=>[0,0,0]);cnt=new Array(K).fill(0);
    for(const p of px){let bi=0,bm=1e9;for(let j=0;j<K;j++){const c=cent[j],dd=(p[0]-c[0])**2+(p[1]-c[1])**2+(p[2]-c[2])**2;if(dd<bm){bm=dd;bi=j;}}sum[bi][0]+=p[0];sum[bi][1]+=p[1];sum[bi][2]+=p[2];cnt[bi]++;}
    for(let j=0;j<K;j++)if(cnt[j])cent[j]=sum[j].map(v=>Math.round(v/cnt[j]));
  }
  auto=cent.map((c,j)=>({c,share:cnt[j]/px.length})).filter(x=>x.share>0).sort((a,b)=>b.share-a.share);
  drawSw();
}
function swatch(c,extra=''){return `<button type="button" class="swb" data-copyc="${hex(c)}" style="background:${hex(c)};color:${light(c)?'#000':'#fff'}" title="Copy ${asText(c)}"><b>${hex(c)}</b><small>${extra||asText(c).replace(/^#.*/,'')}</small></button>`;}
function drawSw(){
  $$('[data-fmt] button').forEach(b=>b.classList.toggle('on',b.dataset.v===S.fmt));$('[data-k]').value=S.k;
  $('[data-auto]').innerHTML=auto.length?auto.map(a=>swatch(a.c,Math.round(a.share*100)+'%')).join(''):'<p class="hint" style="margin:0">Appears when you add an image.</p>';
  $('[data-picked]').innerHTML=S.picked.length?S.picked.map(h=>swatch(fromHex(h))).join(''):'<p class="hint" style="margin:0">Click the image to pick colours.</p>';
  $('[data-css]').disabled=$('[data-png]').disabled=!(S.picked.length||auto.length);
}
const colourList=()=>S.picked.length?S.picked.map(fromHex):auto.map(a=>a.c);
root.addEventListener('click',e=>{const b=e.target.closest('[data-copyc]');if(b)copyText(asText(fromHex(b.dataset.copyc)));});
$$('[data-fmt] button').forEach(b=>b.onclick=()=>{S.fmt=b.dataset.v;save();drawSw();});
$('[data-k]').onchange=e=>{S.k=+e.target.value;save();if(full)analyse();};
$('[data-clear]').onclick=()=>{S.picked=[];save();drawSw();};
$('[data-css]').onclick=()=>copyText(':root {\n'+colourList().map((c,i)=>`  --colour-${i+1}: ${asText(c)};`).join('\n')+'\n}');
$('[data-png]').onclick=async()=>{
  const list=colourList(),w=160,c=document.createElement('canvas');c.width=w*list.length;c.height=220;const x=c.getContext('2d');
  list.forEach((col,i)=>{x.fillStyle=hex(col);x.fillRect(i*w,0,w,170);x.fillStyle='#fff';x.fillRect(i*w,170,w,50);x.fillStyle='#000';x.font='700 20px Consolas,monospace';x.textAlign='center';x.fillText(hex(col),i*w+w/2,202);});
  download(await canvasBlob(c),'palette.png');
};
function pick(c){const h=hex(c);S.picked=[h,...S.picked.filter(x=>x!==h)].slice(0,24);save();drawSw();copyText(asText(c));}
const at=e=>{const r=cv.getBoundingClientRect(),X=Math.floor((e.clientX-r.left)/r.width*full.width),Y=Math.floor((e.clientY-r.top)/r.height*full.height);return [Math.min(full.width-1,Math.max(0,X)),Math.min(full.height-1,Math.max(0,Y))];};
cv.addEventListener('pointermove',e=>{
  if(!full)return;const [X,Y]=at(e),d=fx.getImageData(X,Y,1,1).data,c=[d[0],d[1],d[2]];
  const lx=loupe.getContext('2d');lx.imageSmoothingEnabled=false;lx.fillStyle='#fff';lx.fillRect(0,0,132,132);
  lx.drawImage(full,X-5,Y-5,11,11,0,0,132,132);lx.strokeStyle='#000';lx.lineWidth=2;lx.strokeRect(60,60,12,12);
  const sr=stage.getBoundingClientRect();let L=e.clientX-sr.left+18,T=e.clientY-sr.top+18;if(L+140>sr.width)L-=170;if(T+170>sr.height)T-=200;
  loupe.style.left=L+'px';loupe.style.top=T+'px';chip.style.left=L+'px';chip.style.top=T+136+'px';
  chip.textContent=asText(c);loupe.hidden=chip.hidden=false;
});
cv.addEventListener('pointerleave',()=>{loupe.hidden=chip.hidden=true;});
cv.addEventListener('click',e=>{if(!full)return;const [X,Y]=at(e),d=fx.getImageData(X,Y,1,1).data;pick([d[0],d[1],d[2]]);});
if(canEye)$('[data-eye]').onclick=async()=>{try{const r=await new EyeDropper().open();pick(fromHex(r.sRGBHex.length===7?r.sRGBHex:'#000000'));}catch(e){}};
drawSw();
})();
