// ---------- AI connection (MCP through your relay) ----------
const store=(k,v)=>{try{return v===undefined?localStorage.getItem(k):localStorage.setItem(k,v)}catch{}return null};
const key=store('rmKey')||[...crypto.getRandomValues(new Uint8Array(16))].map(b=>b.toString(16).padStart(2,'0')).join('');store('rmKey',key);
document.querySelector('.bar b').insertAdjacentHTML('afterend','<button id="ai">AI</button>');
document.body.insertAdjacentHTML('beforeend',`<div id="aip" style="display:none;position:fixed;left:50px;right:20px;top:40px;background:#222;border:1px solid #777;padding:10px;z-index:10">
<p>Relay address <input id="relay" placeholder="https://rmation-relay.NAME.workers.dev" style="width:70%"></p>
<p>Connector URL (keep it private) <input id="curl" readonly style="width:70%"></p>
<button id="con">Connect</button> <button id="aix">Close</button> <span id="ast">Off</span></div>`);
$('relay').value=store('rmRelay')||'';let on=false,run=0;
const base=()=>$('relay').value.trim().replace(/\/+$/,''),showUrl=()=>$('curl').value=base()?`${base()}/mcp/${key}`:'';showUrl();$('relay').oninput=showUrl;
$('ai').onclick=()=>$('aip').style.display='block';$('aix').onclick=()=>$('aip').style.display='none';
const need=(c,m)=>{if(!c)throw Error(m)},has=(o,k)=>Object.prototype.hasOwnProperty.call(o,k),joint=j=>{need(has(piv,j),'Unknown joint: '+j);return j};
const num=(v,lo,hi)=>{need(Number.isFinite(v),'Expected a number');return Math.max(lo,Math.min(hi,v))},vec=(v,d)=>v===undefined?d:(need(Array.isArray(v)&&v.length==3,'Expected [x,y,z]'),v.map(n=>num(n,-10000,10000)));
const length=n=>{len=Math.round(num(n,1,1800));$('len').value=len};
const CMD={
 get_scene:()=>({rig:type,length:len,fps:FPS,joints:def.map(d=>({name:d.n,parent:d.p})),keyframes:tracks,effects:fx,objects:ex,presets:[...$('preset').options].slice(1).map(o=>o.value),sfx:Object.keys(SFX),vfx:Object.keys(VFX)}),
 set_keyframes:a=>{need(Array.isArray(a.keys),'keys must be a list');const L=a.keys.map(k=>({j:joint(k.joint),f:Math.round(num(k.frame,0,1800)),r:vec(k.rotation,[0,0,0]),p:vec(k.position,[0,0,0])}));
  snap();if(a.length)length(a.length);for(const k of L){(tracks[k.j]||={})[k.f]={r:k.r,p:k.p,e:5,d:2};if(k.f>len)length(k.f)}apply();return{added:L.length}},
 delete_keyframes:a=>{if(a.joint)joint(a.joint);snap();if(a.joint===undefined&&a.frame===undefined)tracks={};else for(const d of def)if(!a.joint||a.joint==d.n){if(a.frame===undefined)delete tracks[d.n];else delete tracks[d.n]?.[a.frame]}apply();return'deleted'},
 apply_preset:a=>{need([...$('preset').options].slice(1).some(o=>o.value==a.name),'Unknown preset');preset(a.name);return'applied'},
 add_effect:a=>{const t=has(SFX,a.name)?'SFX':has(VFX,a.name)?'VFX':null;need(t,'Unknown effect');const m={f:Math.round(num(a.frame,0,len)),type:t,name:a.name,part:joint(a.joint)};snap();fx.push(m);return m},
 add_object:a=>{need(has(GEO,a.kind),'Unknown kind');need(a.color===undefined||/^#[0-9a-f]{6}$/i.test(a.color),'color must be #rrggbb');
  const o={id:Date.now()+Math.floor(Math.random()*1e4),name:a.kind,kind:a.kind,parent:a.joint?joint(a.joint):'',p:vec(a.position,[0,0,0]),r:[0,0,0],s:vec(a.size,[1,1,1]),color:a.color||'#a3a2a5',t:0};snap();ex.push(o);sync();return o},
 playback:a=>{if(a.frame!==undefined){frame=num(a.frame,0,len);apply()}if(a.playing!==undefined)playing=!!a.playing;return{frame,playing}},
 load_avatar:async a=>{$('user').value=String(a.username);await $('load').onclick();return $('msg').textContent}};
async function loop_(me){const u=`${base()}/app/${key}`;while(on&&me==run){try{
  const c=await(await fetch(u+'/poll')).json();$('ast').textContent='Connected';if(!c.id)continue;
  let out;try{need(has(CMD,c.name),'Unknown tool');out={id:c.id,result:await CMD[c.name](c.args)}}catch(e){out={id:c.id,error:e.message}}
  await fetch(u+'/result',{method:'POST',body:JSON.stringify(out)})}
 catch{$('ast').textContent='Cannot reach relay, retrying';await new Promise(r=>setTimeout(r,3000))}}}
$('con').onclick=()=>{if(!on&&!base().startsWith('https://')){$('ast').textContent='Enter your https relay address first';return}
 on=!on;run++;$('con').textContent=on?'Disconnect':'Connect';$('ai').classList.toggle('on',on);$('ast').textContent=on?'Connecting…':'Off';if(on){store('rmRelay',base());loop_(run)}};
