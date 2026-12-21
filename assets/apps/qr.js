/* QR Maker: runs inside #view-qr. Uses qrcode-generator (MIT, Kazuhiko Arase). */
(()=>{
const sc=tvScope('view-qr'),{root,$,$$}=sc;
const TYPES=[['url','Link'],['text','Text'],['wifi','Wi-Fi'],['upi','UPI'],['vcard','Contact'],['email','Email'],['tel','Phone']];
const FIELDS={
  url:[['url','Web address','https://example.com']],
  text:[['text','Text','Anything you like','area']],
  wifi:[['ssid','Network name','MyWiFi'],['pass','Password',''],['sec','Security','WPA','sel:WPA=WPA/WPA2/WPA3,WEP=WEP,nopass=None'],['hidden','Hidden network','','check']],
  upi:[['pa','UPI ID','name@bank'],['pn','Payee name',''],['am','Amount (₹, optional)',''],['tn','Note (optional)','']],
  vcard:[['n','Full name',''],['tel','Phone',''],['em','Email',''],['org','Company (optional)',''],['web','Website (optional)','']],
  email:[['to','To','someone@example.com'],['sub','Subject',''],['body','Message','','area']],
  tel:[['num','Phone number','+91 98765 43210']],
};
root.innerHTML=tvShell({
  h1:'Type it.<br>Scan it.',
  p:'Make QR codes for links, Wi-Fi, UPI payments and contacts. Crisp enough to print.',
  badge:'Made on this computer. Nothing is sent anywhere, and the codes never expire.',
  panelTitle:'QR code',
  panel:`<div class="sec"><div class="lab"><span class="n">01</span> What's in it?</div>
      <div class="seg wrap4" data-types>${TYPES.map(([k,l])=>`<button type="button" data-t="${k}">${l}</button>`).join('')}</div>
      <div data-fields></div></div>
    <div class="sec"><div class="lab"><span class="n">02</span> Look</div>
      <div class="row" style="margin-top:0"><span>Colours</span><input type="color" data-fg><input type="color" data-bg><button type="button" class="tool" data-swap title="Swap">⇄</button></div>
      <div class="row"><span>Size</span><input type="range" min="256" max="2048" step="64" data-size><b class="mono" data-sizeOut></b></div>
      <div class="row"><span>Border</span><input type="range" min="0" max="8" data-margin><b class="mono" data-marginOut></b></div>
      <label class="check"><input type="checkbox" data-dots><span>Round dots</span></label></div>
    <details><summary>More options</summary><div class="in">
      <div class="lab" style="margin-top:2px">Error correction</div>
      <div class="seg" data-ec><button type="button" data-v="L">Low</button><button type="button" data-v="M">Medium</button><button type="button" data-v="Q">High</button><button type="button" data-v="H">Max</button></div>
      <p class="hint">Higher survives scratches and smudges, but makes a denser code.</p></div></details>
    <div class="go"><button type="button" class="btn primary" data-png disabled>Download PNG</button><button type="button" class="btn ghost" data-svg disabled style="width:100%">Download SVG</button><button type="button" class="btn ghost" data-copy disabled style="width:100%;margin-top:8px">Copy image</button></div>`,
  workTitle:'Preview',
  work:`<div class="notice" data-note hidden><b>The QR engine couldn't load here.</b> This app uses the open-source qrcode-generator library, which this preview blocks. It works on your live GitHub site.</div>
    <div class="stage" style="background:#fff;min-height:380px;flex-direction:column;gap:12px;padding:20px"><canvas data-cv style="max-width:100%;image-rendering:pixelated"></canvas><div class="mono" data-info></div></div>`
});
const DEF={t:'url',fg:'#000000',bg:'#ffffff',size:1024,margin:4,dots:false,ec:'M',v:{}};
let S=loadSettings('toolbox_qr',DEF);S.v=S.v||{};
const save=()=>saveSettings('toolbox_qr',S);
let lib=null,last=null;
tvOnShow(sc,()=>qrLib().then(q=>{lib=q;q.stringToBytes=q.stringToBytesFuncs['UTF-8'];$('[data-note]').hidden=true;render();},()=>{$('[data-note]').hidden=false;}));

function fieldsHTML(){
  return FIELDS[S.t].map(([k,label,ph,kind])=>{
    const val=S.v[S.t+'.'+k]??'';
    if(kind==='area')return `<div class="row"><textarea class="txt" data-f="${k}" placeholder="${esc(label)}">${esc(val)}</textarea></div>`;
    if(kind==='check')return `<label class="check"><input type="checkbox" data-f="${k}" ${val?'checked':''}><span>${label}</span></label>`;
    if(kind&&kind.startsWith('sel:')){const opts=kind.slice(4).split(',').map(o=>o.split('='));return `<div class="row"><span>${label}</span><select class="sel" data-f="${k}">${opts.map(([v,l])=>`<option value="${v}" ${(val||opts[0][0])===v?'selected':''}>${l}</option>`).join('')}</select></div>`;}
    return `<div class="row"><input class="txt" data-f="${k}" placeholder="${esc(label)}${ph?' · '+esc(ph):''}" value="${esc(val)}" ${k==='am'?'inputmode="decimal"':''}></div>`;
  }).join('');
}
function sync(){
  $$('[data-t]').forEach(b=>b.classList.toggle('on',b.dataset.t===S.t));
  $('[data-fields]').innerHTML=fieldsHTML();
  $('[data-fg]').value=S.fg;$('[data-bg]').value=S.bg;$('[data-size]').value=S.size;$('[data-sizeOut]').textContent=S.size+' px';
  $('[data-margin]').value=S.margin;$('[data-marginOut]').textContent=S.margin;$('[data-dots]').checked=S.dots;
  $$('[data-ec] button').forEach(b=>b.classList.toggle('on',b.dataset.v===S.ec));
}
const val=k=>{const v=S.v[S.t+'.'+k];return typeof v==='string'?v.trim():v;};
const wesc=s=>String(s||'').replace(/([\\;,:"])/g,'\\$1');
function payload(){
  switch(S.t){
    case 'url':{let u=val('url')||'';if(u&&!/^[a-z][\w+.-]*:/i.test(u))u='https://'+u;return u;}
    case 'text':return val('text')||'';
    case 'wifi':return val('ssid')?`WIFI:T:${val('sec')||'WPA'};S:${wesc(val('ssid'))};${(val('sec')||'WPA')!=='nopass'?`P:${wesc(val('pass'))};`:''}${val('hidden')?'H:true;':''};`:'';
    case 'upi':{if(!val('pa'))return '';const q=new URLSearchParams({pa:val('pa')});if(val('pn'))q.set('pn',val('pn'));if(val('am'))q.set('am',(+val('am')||0).toFixed(2));if(val('tn'))q.set('tn',val('tn'));q.set('cu','INR');return 'upi://pay?'+q.toString().replace(/\+/g,'%20');}
    case 'vcard':{if(!val('n')&&!val('tel'))return '';const L=['BEGIN:VCARD','VERSION:3.0',`N:${val('n')||''};;;;`,`FN:${val('n')||''}`];if(val('tel'))L.push('TEL;TYPE=CELL:'+val('tel'));if(val('em'))L.push('EMAIL:'+val('em'));if(val('org'))L.push('ORG:'+val('org'));if(val('web'))L.push('URL:'+val('web'));L.push('END:VCARD');return L.join('\n');}
    case 'email':{if(!val('to'))return '';const q=[];if(val('sub'))q.push('subject='+encodeURIComponent(val('sub')));if(val('body'))q.push('body='+encodeURIComponent(val('body')));return 'mailto:'+val('to')+(q.length?'?'+q.join('&'):'');}
    case 'tel':return val('num')?'tel:'+val('num').replace(/[^\d+]/g,''):'';
  }
  return '';
}
function build(){
  const data=payload();if(!lib||!data)return null;
  try{const q=lib(0,S.ec);q.addData(data,'Byte');q.make();return {q,n:q.getModuleCount(),data};}
  catch(e){return {err:'Too much text for one QR code. Shorten it or lower error correction.'};}
}
function render(){
  const c=$('[data-cv]'),x=c.getContext('2d'),r=build();last=r&&!r.err?r:null;
  ['[data-png]','[data-svg]','[data-copy]'].forEach(s=>$(s).disabled=!last);
  if(!last){c.width=c.height=240;x.fillStyle='#fff';x.fillRect(0,0,240,240);x.strokeStyle='#000';x.lineWidth=2;x.setLineDash([6,5]);x.strokeRect(8,8,224,224);
    $('[data-info]').textContent=r?.err||(lib?'Fill in the details to make your code':'');return;}
  const {q,n}=last,tot=n+S.margin*2,cell=Math.max(1,Math.floor(S.size/tot)),px=cell*tot;
  c.width=c.height=px;c.style.width=Math.min(px,420)+'px';
  x.fillStyle=S.bg;x.fillRect(0,0,px,px);x.fillStyle=S.fg;
  for(let r=0;r<n;r++)for(let cc=0;cc<n;cc++)if(q.isDark(r,cc)){
    const X=(cc+S.margin)*cell,Y=(r+S.margin)*cell;
    if(S.dots&&!finder(r,cc,n)){x.beginPath();x.arc(X+cell/2,Y+cell/2,cell*.46,0,Math.PI*2);x.fill();}else x.fillRect(X,Y,cell,cell);
  }
  $('[data-info]').textContent=`${px}×${px} px · ${n}×${n} modules · ${last.data.length} characters`;
}
const finder=(r,c,n)=>(r<7&&c<7)||(r<7&&c>=n-7)||(r>=n-7&&c<7);
function svg(){
  const {q,n}=last,tot=n+S.margin*2;let d='';
  for(let r=0;r<n;r++)for(let c=0;c<n;c++)if(q.isDark(r,c)){
    const X=c+S.margin,Y=r+S.margin;
    d+=S.dots&&!finder(r,c,n)?`M${X+.04},${Y+.5}a.46,.46 0 1,0 .92,0a.46,.46 0 1,0 -.92,0z`:`M${X},${Y}h1v1h-1z`;
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${tot} ${tot}" shape-rendering="crispEdges"><rect width="100%" height="100%" fill="${S.bg}"/><path fill="${S.fg}" d="${d}"/></svg>`;
}
const fname=()=>'qr-'+S.t;
$('[data-types]').onclick=e=>{const b=e.target.closest('[data-t]');if(b){S.t=b.dataset.t;save();sync();render();}};
$('[data-fields]').addEventListener('input',e=>{const f=e.target.closest('[data-f]');if(!f)return;S.v[S.t+'.'+f.dataset.f]=f.type==='checkbox'?f.checked:f.value;save();render();});
$('[data-fg]').oninput=e=>{S.fg=e.target.value;save();render();};
$('[data-bg]').oninput=e=>{S.bg=e.target.value;save();render();};
$('[data-swap]').onclick=()=>{[S.fg,S.bg]=[S.bg,S.fg];save();sync();render();};
$('[data-size]').oninput=e=>{S.size=+e.target.value;$('[data-sizeOut]').textContent=S.size+' px';save();render();};
$('[data-margin]').oninput=e=>{S.margin=+e.target.value;$('[data-marginOut]').textContent=S.margin;save();render();};
$('[data-dots]').onchange=e=>{S.dots=e.target.checked;save();render();};
$$('[data-ec] button').forEach(b=>b.onclick=()=>{S.ec=b.dataset.v;save();sync();render();});
$('[data-png]').onclick=async()=>{if(last)download(await canvasBlob($('[data-cv]')),fname()+'.png');};
$('[data-svg]').onclick=()=>{if(last)download(new Blob([svg()],{type:'image/svg+xml'}),fname()+'.svg');};
$('[data-copy]').onclick=async()=>{if(!last)return;try{await navigator.clipboard.write([new ClipboardItem({'image/png':await canvasBlob($('[data-cv]'))})]);toast('QR code copied');}catch(e){toast('Your browser blocked copying; use Download');}};
sync();render();
})();
