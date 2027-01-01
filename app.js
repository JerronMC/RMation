const $=id=>document.getElementById(id),T=THREE,D=Math.PI/180;
// ---------- rigs: name, parent, joint position, box center, box size ----------
function makeDef(type){
 const L=[],add=(n,p,j,c,s)=>L.push({n,p,j,c,s});
 if(type=='R6'){add('Torso',null,[0,3,0],[0,3,0],[2,2,1]);add('Head','Torso',[0,4,0],[0,4.6,0],[1.2,1.2,1.2]);
  for(const[S,x]of[['Left',-1],['Right',1]]){add(S+' Arm','Torso',[x,3.5,0],[1.5*x,3,0],[1,2,1]);add(S+' Leg','Torso',[x,2,0],[.5*x,1,0],[1,2,1])}}
 else{add('LowerTorso',null,[0,2.2,0],[0,2.2,0],[2,.4,1]);add('UpperTorso','LowerTorso',[0,2.4,0],[0,3.2,0],[2,1.6,1]);add('Head','UpperTorso',[0,4,0],[0,4.6,0],[1.2,1.2,1.2]);
  for(const[S,x]of[['Left',-1],['Right',1]]){
   add(S+'UpperArm','UpperTorso',[1.25*x,3.7,0],[1.5*x,3.4,0],[1,1.2,1]);add(S+'LowerArm',S+'UpperArm',[1.5*x,2.8,0],[1.5*x,2.4,0],[1,.8,1]);add(S+'Hand',S+'LowerArm',[1.5*x,2,0],[1.5*x,1.85,0],[1,.3,1]);
   add(S+'UpperLeg','LowerTorso',[.5*x,2,0],[.5*x,1.55,0],[1,.9,1]);add(S+'LowerLeg',S+'UpperLeg',[.5*x,1.1,0],[.5*x,.7,0],[1,.8,1]);add(S+'Foot',S+'LowerLeg',[.5*x,.3,0],[.5*x,.15,0],[1,.3,1])}}
 return L}
// ---------- state ----------
let type='R15',def,piv={},tracks={},frame=0,len=60,playing=false,loop=true,sel,mode=0,auto=true,pose={},clip,undo=[],redo=[],colors={},fx=[],ex=[];
const FXP=[['Walk',1,'SFX','Step','LeftFoot'],['Walk',16,'SFX','Step','RightFoot'],['Run',1,'SFX','Step','LeftFoot'],['Run',10,'SFX','Step','RightFoot'],['Jump',8,'SFX','Jump','LowerTorso'],['Jump',34,'VFX','Dust','LeftFoot'],['Punch',13,'SFX','Hit','RightHand'],['Punch',13,'VFX','Burst','RightHand'],['Kick',16,'SFX','Whoosh','RightFoot'],['Backflip',14,'SFX','Whoosh','LowerTorso'],['Backflip',32,'VFX','Shockwave','LeftFoot'],['Cheer',9,'VFX','Confetti','Head']];
const FPS=30,zero=()=>({r:[0,0,0],p:[0,0,0]}),clone=o=>JSON.parse(JSON.stringify(o));
// ---------- scene ----------
const R=new T.WebGLRenderer({antialias:true,powerPreference:'high-performance'});R.setPixelRatio(Math.min(devicePixelRatio,2));$('view').prepend(R.domElement);
const scene=new T.Scene();scene.background=new T.Color(0x6f7f93);
const cam=new T.PerspectiveCamera(50,1,.1,500);
scene.add(new T.HemisphereLight(0xffffff,0x555566,1));const sun=new T.DirectionalLight(0xffffff,.5);sun.position.set(3,8,-5);scene.add(sun,new T.GridHelper(40,40));
let rig;
function build(parts){
 if(rig)scene.remove(rig);rig=new T.Group();scene.add(rig);def=makeDef(type);piv={};
 for(const d of def){const g=new T.Group(),par=def.find(x=>x.n==d.p);
  g.userData={joint:d.n,rest:d.j.map((v,i)=>v-(par?par.j[i]:0))};
  (par?piv[par.n]:rig).add(g);piv[d.n]=g;
  if(!parts){const m=new T.Mesh(new T.BoxGeometry(...d.s),new T.MeshLambertMaterial({color:colors[d.n]||(d.n=='Head'?0xf5cd30:d.n.includes('Leg')||d.n.includes('Foot')?0x4b974b:d.n.includes('Torso')?0x0d69ac:0xf5cd30)}));
   m.position.set(...d.c.map((v,i)=>v-d.j[i]));g.add(m)}}
 if(parts)for(const[n,m]of parts){const d=def.find(x=>x.n==n);m.position.set(-d.j[0],-d.j[1],-d.j[2]);piv[n].add(m)}
 $('joint').innerHTML=def.map(d=>`<option>${d.n}</option>`).join('');if(!piv[sel])sel=def[0].n;$('joint').value=sel;$('rigBtn').textContent=type;apply()}
// ---------- keyframes ----------
function ease(t,s,d){if(s==1)return 0;if(s==0)return t;
 const inn=x=>s==5?x*x*x:s==3?1-bounce(1-x):x==0||x==1?x:-Math.pow(2,10*x-10)*Math.sin((x*10-10.75)*2.094);
 return d==0?inn(t):d==1?1-inn(1-t):t<.5?inn(2*t)/2:1-inn(2-2*t)/2}
function bounce(x){const n=7.5625,k=2.75;return x<1/k?n*x*x:x<2/k?n*(x-=1.5/k)*x+.75:x<2.5/k?n*(x-=2.25/k)*x+.9375:n*(x-=2.625/k)*x+.984375}
const frames=j=>Object.keys(tracks[j]||{}).map(Number).sort((a,b)=>a-b);
function sample(j,f){const t=tracks[j],k=frames(j);if(!k.length)return zero();
 let a=k[0],b=a;for(const x of k){if(x<=f)a=x;b=x;if(x>f)break}
 if(f<=a||a==b)return clone(t[f<k[0]?k[0]:a]);
 const A=t[a],B=t[b],u=ease((f-a)/(b-a),A.e,A.d),mix=q=>A[q].map((v,i)=>v+(B[q][i]-v)*u);return{r:mix('r'),p:mix('p')}}
function show(){for(const d of def){const g=piv[d.n],q=pose[d.n];g.position.set(...g.userData.rest.map((v,i)=>v+q.p[i]));g.rotation.set(...q.r.map(v=>v*D))}}
function apply(){for(const d of def)pose[d.n]=sample(d.n,frame);show()}
const snap=()=>{undo.push(JSON.stringify([tracks,fx,ex]));if(undo.length>60)undo.shift();redo=[]};
function setKey(j,q=pose[j]){(tracks[j]||={})[Math.round(frame)]={r:[...q.r],p:[...q.p],e:+$('ease').value,d:+$('dir').value}}
function hist(a,b){if(!a.length)return;b.push(JSON.stringify([tracks,fx,ex]));[tracks,fx,ex]=JSON.parse(a.pop());sync();apply()}
// ---------- presets: [frame, {joint:[rx,ry,rz, px,py,pz]}] ----------
const S=['Left','Right'];
function preset(name){const k=[];
 const P=(f,o)=>k.push([f,o]),arm=(s,x,z=0,el=0)=>({[s+'UpperArm']:[x,0,z],[s+'LowerArm']:[el,0,0],[s+' Arm']:[x,0,z]}),leg=(s,x,kn=0)=>({[s+'UpperLeg']:[x,0,0],[s+'LowerLeg']:[-kn,0,0],[s+' Leg']:[x,0,0]});
 const root=(y=0,rx=0,ry=0)=>({LowerTorso:[rx,ry,0,0,y,0],Torso:[rx,ry,0,0,y,0]}),J=Object.assign;
 const gait=(n,a,kn,el,b,lean)=>{for(let i=0;i<=4;i++){const s=[1,0,-1,0][i%4];P(i*n/4,J(root(s?0:b,-lean),leg('Left',a*s,i%4==1?kn:10),leg('Right',-a*s,i%4==3?kn:10),arm('Left',-a*s,0,el),arm('Right',a*s,0,el)))}};
 if(name=='Walk')gait(32,30,50,15,.15,3);
 if(name=='Run')gait(20,50,90,80,.3,12);
 if(name=='Idle')for(const[f,v]of[[0,0],[30,1],[60,0]])P(f,J(root(-.05*v),{Head:[-2*v,0,0]},arm('Left',0,-5-4*v),arm('Right',0,5+4*v)));
 if(name=='Wave')for(let i=0;i<=4;i++)P(i*10,J(arm('Right',0,150+(i%2)*30,0),{Head:[0,0,-6]}));
 if(name=='Jump'){P(0,root());P(8,J(root(-.6,-15),leg('Left',40,80),leg('Right',40,80),arm('Left',-40),arm('Right',-40)));P(20,J(root(2.5),arm('Left',170),arm('Right',170),leg('Left',15,30),leg('Right',0,10)));P(34,J(root(-.5,-10),leg('Left',35,70),leg('Right',35,70)));P(44,root())}
 if(name=='Dance')for(let i=0;i<=8;i++){const s=i%2?1:-1;P(i*8,J(root(i%2?-.25:0,0,20*s),arm('Left',20,s>0?-140:-30,40),arm('Right',20,s>0?30:140,40),leg('Left',0),leg('Right',0),{Head:[0,0,10*s]}))}
 if(name=='Punch'){P(0,J(root(),arm('Right',30,0,100),arm('Left',40,0,100)));P(8,J(root(0,0,-25),arm('Right',-20,0,120)));P(13,J(root(0,-8,35),arm('Right',95,0,0)));P(28,J(root(),arm('Right',30,0,100),arm('Left',40,0,100)))}
 if(name=='Kick'){P(0,root());P(10,J(leg('Right',-30,70),root(0,5)));P(16,J(leg('Right',100,0),root(0,15),arm('Left',40,-40),arm('Right',-30,40)));P(32,J(root(),leg('Right',0)))}
 if(name=='Sit'){P(0,root());P(20,J(root(-1.4),leg('Left',90,90),leg('Right',90,90),arm('Left',25,0,40),arm('Right',25,0,40)))}
 if(name=='Cheer')for(let i=0;i<=4;i++)P(i*9,J(root(i%2?.6:-.15),arm('Left',0,i%2?-165:-130),arm('Right',0,i%2?165:130),leg('Left',0),leg('Right',0),{Head:[12,0,0]}));
 if(name=='Backflip'){P(0,root());P(8,J(root(-.6),leg('Left',50,90),leg('Right',50,90)));for(let i=1;i<=4;i++)P(8+i*6,J(root(i%4?2.5:0,i*90),leg('Left',i<4?80:0,i<4?100:0),leg('Right',i<4?80:0,i<4?100:0),arm('Left',i<4?150:0),arm('Right',i<4?150:0)))}
 if(name=='Zombie')for(let i=0;i<=4;i++){const a=[1,0,-1,0][i%4]*20;P(i*15,J(root(0,-10),arm('Left',90+a/3),arm('Right',90-a/3),leg('Left',a,10),leg('Right',-a,10),{Head:[0,0,a/2]}))}
 if(name=='Salute'){P(0,J(root(),arm('Right',0)));P(12,J(root(),arm('Right',40,90,110)));P(45,J(root(),arm('Right',40,90,110)));P(60,J(root(),arm('Right',0)))}
 snap();tracks={};fx=[];len=Math.round(k[k.length-1][0]);$('len').value=len;
 const used=new Set(k.flatMap(x=>Object.keys(x[1])).filter(n=>piv[n]));
 for(const[f,o]of k)for(const j of used){const v=o[j]||[0,0,0];(tracks[j]||={})[Math.round(f)]={r:v.slice(0,3),p:[v[3]||0,v[4]||0,v[5]||0],e:5,d:2}}
 if(name=='Backflip')for(const j in tracks)for(const f in tracks[j])tracks[j][f].e=0;
 for(const[n,f,t,x,p]of FXP)if(n==name)fx.push({f,type:t,name:x,part:piv[p]?p:def[0].n});
 frame=0;apply()}
$('preset').innerHTML=['Preset…','Idle','Walk','Run','Jump','Wave','Dance','Punch','Kick','Sit','Cheer','Backflip','Zombie','Salute'].map(n=>`<option>${n}</option>`).join('');
$('preset').onchange=e=>{if(e.target.selectedIndex)preset(e.target.value);e.target.selectedIndex=0};
// ---------- Roblox export ----------
const esc=s=>String(s).replace(/[<&>]/g,c=>({'<':'&lt;','&':'&amp;','>':'&gt;'}[c]));
let ref=0;const item=(c,name,props,kids='')=>`<Item class="${c}" referent="R${ref++}"><Properties><string name="Name">${esc(name)}</string>${props}</Properties>${kids}</Item>`;
function cframe(j,q){let m=new T.Matrix4().makeRotationFromEuler(new T.Euler(...q.r.map(v=>v*D))),p=new T.Vector3(...q.p);
 if(type=='R6'){const c=new T.Matrix4(),s=j.startsWith('Right')?1:-1;
  if(j=='Torso'||j=='Head')c.set(-1,0,0,0, 0,0,1,0, 0,1,0,0, 0,0,0,1);else c.set(0,0,s,0, 0,1,0,0, -s,0,0,0, 0,0,0,1);
  const i=c.clone().invert();p.applyMatrix4(i);m=i.multiply(m).multiply(c)}
 const e=m.elements,v={X:p.x,Y:p.y,Z:p.z};for(let r=0;r<3;r++)for(let c=0;c<3;c++)v['R'+r+c]=e[c*4+r];
 return '<CoordinateFrame name="CFrame">'+Object.entries(v).map(([k,n])=>`<${k}>${+n.toFixed(6)}</${k}>`).join('')+'</CoordinateFrame>'}
function sequence(){const all=[...new Set(def.flatMap(d=>frames(d.n)).concat(0,fx.map(x=>x.f)))].filter(f=>f<=len).sort((a,b)=>a-b);
 const pz=(j,f,kids)=>{const k=tracks[j]?.[f];return item('Pose',j,cframe(j,k||zero())+`<float name="Weight">${k?1:0}</float><token name="EasingStyle">${k?k.e:0}</token><token name="EasingDirection">${k?k.d:0}</token>`,kids)};
 const tree=(p,f)=>def.filter(d=>d.p==p).map(d=>pz(d.n,f,tree(d.n,f))).join('');
 return item('KeyframeSequence','RMation',`<bool name="Loop">${loop}</bool><token name="Priority">2</token>`,all.map(f=>item('Keyframe','Keyframe',`<float name="Time">${f/FPS}</float>`,pz('HumanoidRootPart',f,tree(null,f))+fx.filter(x=>x.f==f).map(x=>item('KeyframeMarker',x.type,`<string name="Value">${x.name}:${x.part}</string>`)).join(''))).join(''))}
const wrap=x=>`<roblox version="4">${x}</roblox>`,stamp=()=>new Date().toISOString().replace(/\D/g,'').slice(0,14);
const save=(n,t)=>window.Native?Native.save(n,t):Object.assign(document.createElement('a'),{download:n,href:URL.createObjectURL(new Blob([t]))}).click();
$('xm').onclick=()=>save(`RMation_${stamp()}.rbxmx`,wrap(sequence()));
$('xl').onclick=()=>save(`RMation_${stamp()}.rbxlx`,wrap(item('ServerStorage','ServerStorage','',sequence())));
$('save').onclick=()=>save(`RMation_${stamp()}.json`,JSON.stringify({type,len,loop,tracks,fx,ex}));
$('open').onclick=()=>$('file').click();
$('file').onchange=async e=>{try{const o=JSON.parse(await e.target.files[0].text());if(!o.tracks)throw 0;snap();if(o.type!=type){type=o.type;build()}tracks=o.tracks;fx=o.fx||[];ex=o.ex||[];sync();len=o.len;loop=o.loop;$('len').value=len;frame=0;apply()}catch{alert('That is not an RMation .json project')}e.target.value=''};
// ---------- Roblox avatar ----------
const wait={};let rid=0;window.__res=(id,s,b)=>{wait[id](s,Uint8Array.from(atob(b),c=>c.charCodeAt(0)),b);delete wait[id]};
const get=(url,body='')=>new Promise((ok,no)=>{wait[++rid]=(s,by,b64)=>s>=200&&s<300?ok({text:new TextDecoder().decode(by),b64}):no(Error(`HTTP ${s} from ${new URL(url).host}`));Native.request(rid,url,body)});
const json=async(u,b)=>JSON.parse((await get(u,b)).text);
const cdn=h=>{if(h.startsWith('http'))return h;let i=31;for(const c of h.slice(0,38))i^=c.charCodeAt(0);return`https://t${i%8}.rbxcdn.com/${h}`};
const info=t=>$('msg').textContent=t;
$('load').onclick=async()=>{try{info('Finding user…');
 const u=(await json('https://users.roblox.com/v1/usernames/users',JSON.stringify({usernames:[$('user').value.trim()],excludeBannedUsers:true}))).data[0];if(!u)throw Error('No user with that name');
 const av=await json(`https://avatar.roblox.com/v1/users/${u.id}/avatar`);
 snap();if(av.playerAvatarType!=type){type=av.playerAvatarType=='R6'?'R6':'R15';tracks={}}
 const bc=av.bodyColor3s||{};colors={};for(const d of makeDef(type)){const k=d.n=='Head'?'head':d.n.includes('Torso')?'torso':(d.n.startsWith('Left')?'left':'right')+(/Arm|Hand/.test(d.n)?'Arm':'Leg');const h=bc[k+'Color3'];if(h)colors[d.n]='#'+h.replace('#','')}
 build();info('Loading 3D mesh…');
 let t;for(let i=0;i<5;i++){t=await json(`https://thumbnails.roblox.com/v1/users/avatar-3d?userId=${u.id}`);if(t.state!='Pending')break;await new Promise(r=>setTimeout(r,1500))}
 if(t.state!='Completed')throw Error('3D avatar is '+t.state);
 await mesh(await json(t.imageUrl));info(u.name+' loaded')}catch(e){info('Avatar: '+e.message+'. Using block rig.')}};
async function mesh(m){
 const mats={};let cur;
 for(const l of (await get(cdn(m.mtl))).text.split('\n')){const[a,b]=l.trim().split(/\s+/);
  if(a=='newmtl')mats[cur=b]=new T.MeshLambertMaterial({side:T.DoubleSide,alphaTest:.3});
  if(a=='map_Kd'){const x=new T.TextureLoader().load('data:image/png;base64,'+(await get(cdn(b))).b64);x.wrapS=x.wrapT=T.RepeatWrapping;mats[cur].map=x}}
 const v=[],vt=[],groups=[];let g,mat;
 for(const l of (await get(cdn(m.obj))).text.split('\n')){const s=l.trim().split(/\s+/);
  if(s[0]=='v')v.push(s.slice(1,4).map(Number));else if(s[0]=='vt')vt.push([+s[1],+s[2]]);
  else if(s[0]=='g'||s[0]=='o')g=null;else if(s[0]=='usemtl'){mat=s[1];g=null}
  else if(s[0]=='f'){if(!g)groups.push(g={mat,t:[]});for(let i=2;i<s.length-1;i++)g.t.push([s[1],s[i],s[i+1]].map(c=>c.split('/').map(Number)))}}
 const box=new T.Box3();for(const p of v)box.expandByPoint(new T.Vector3(...p));
 const k=5.2/(box.max.y-box.min.y),mid=box.getCenter(new T.Vector3()),fix=p=>[(p[0]-mid.x)*k,(p[1]-box.min.y)*k,(p[2]-mid.z)*k];
 const boxes=def.map(d=>[d.n,new T.Box3().setFromCenterAndSize(new T.Vector3(...d.c),new T.Vector3(...d.s))]);
 const near=tris=>{const c=new T.Vector3();let n=0;for(const t of tris)for(const q of t){c.add(new T.Vector3(...fix(v[q[0]-1])));n++}c.divideScalar(n);
  return boxes.map(([name,b])=>[b.distanceToPoint(c)+b.getCenter(new T.Vector3()).distanceTo(c)*.05,name]).sort((a,b)=>a[0]-b[0])[0][1]};
 const out={};
 for(const gr of groups)for(const tris of groups.length<6?gr.t.map(t=>[t]):[gr.t]){const n=near(tris),o=out[n+'|'+gr.mat]||={n,mat:gr.mat,p:[],u:[]};
  for(const t of tris)for(const q of t){o.p.push(...fix(v[q[0]-1]));o.u.push(...(vt[q[1]-1]||[0,0]))}}
 build(Object.values(out).map(o=>{const G=new T.BufferGeometry();G.setAttribute('position',new T.Float32BufferAttribute(o.p,3));G.setAttribute('uv',new T.Float32BufferAttribute(o.u,2));G.computeVertexNormals();return[o.n,new T.Mesh(G,mats[o.mat]||new T.MeshLambertMaterial())]}))}
// ---------- camera, joystick, picking ----------
let yaw=Math.PI,pitch=.15,dist=13,joy=[0,0],lift=0,target=new T.Vector3(0,2.8,0);const pts=new Map(),el=R.domElement;let moved=0;
el.onpointerdown=e=>{el.setPointerCapture(e.pointerId);pts.set(e.pointerId,[e.clientX,e.clientY]);if(pts.size==1)moved=0;else moved=99};
el.onpointermove=e=>{const o=pts.get(e.pointerId);if(!o)return;const dx=e.clientX-o[0],dy=e.clientY-o[1];
 if(pts.size==2){const q=[...pts].find(x=>x[0]!=e.pointerId)[1];dist=Math.max(3,Math.min(60,dist*Math.hypot(o[0]-q[0],o[1]-q[1])/Math.max(1,Math.hypot(e.clientX-q[0],e.clientY-q[1]))))}
 else{yaw-=dx*.008;pitch=Math.max(-1.4,Math.min(1.4,pitch+dy*.008));moved+=Math.abs(dx)+Math.abs(dy)}pts.set(e.pointerId,[e.clientX,e.clientY])};
el.onpointerup=el.onpointercancel=e=>{pts.delete(e.pointerId);if(moved>8||e.type!='pointerup')return;
 const b=el.getBoundingClientRect(),ray=new T.Raycaster();ray.setFromCamera(new T.Vector2((e.clientX-b.left)/b.width*2-1,1-(e.clientY-b.top)/b.height*2),cam);
 let o=ray.intersectObject(rig,true)[0]?.object;while(o&&!o.userData.joint)o=o.parent;if(o)$('joint').value=sel=o.userData.joint};
const stick=(e)=>{const b=$('joy').getBoundingClientRect();let x=(e.clientX-b.left)/45-1,y=(e.clientY-b.top)/45-1,l=Math.max(1,Math.hypot(x,y));joy=[x/l,y/l];$('knob').style.transform=`translate(${joy[0]*30}px,${joy[1]*30}px)`};
$('joy').onpointerdown=e=>{$('joy').setPointerCapture(e.pointerId);stick(e)};
$('joy').onpointermove=e=>{if($('joy').hasPointerCapture(e.pointerId))stick(e)};
$('joy').onpointerup=$('joy').onpointercancel=()=>{joy=[0,0];$('knob').style.transform=''};
for(const[id,v]of[['up',1],['dn',-1]]){$(id).onpointerdown=()=>lift=v;$(id).onpointerup=$(id).onpointercancel=$(id).onpointerleave=()=>lift=0}
// ---------- tools ----------
$('joint').onchange=e=>sel=e.target.value;
$('mode').onclick=e=>{mode^=1;e.target.textContent='Mode: '+(mode?'Move':'Rotate')};
for(const d of document.querySelectorAll('.drag')){let x=null;
 d.onpointerdown=e=>{d.setPointerCapture(e.pointerId);x=e.clientX;playing=false;snap()};
 d.onpointermove=e=>{if(x==null)return;const a=+d.dataset.a,q=pose[sel],k=mode?'p':'r';q[k][a]+=(e.clientX-x)*(mode?.02:1);x=e.clientX;d.textContent='XYZ'[a]+'  '+q[k][a].toFixed(mode?2:0);show();if(auto)setKey(sel)};
 d.onpointerup=d.onpointercancel=()=>x=null}
const tog=(id,f)=>$(id).onclick=()=>$(id).classList.toggle('on',f());
tog('auto',()=>auto=!auto);tog('loop',()=>loop=!loop);
$('play').onclick=()=>{playing=!playing;if(playing&&frame>=len)frame=0};
$('len').onchange=e=>len=Math.max(1,Math.min(1800,+e.target.value||60));
for(const id of['ease','dir'])$(id).onchange=()=>{const k=tracks[sel]?.[Math.round(frame)];if(k){snap();k.e=+$('ease').value;k.d=+$('dir').value}};
$('key').onclick=()=>{snap();for(const d of def)setKey(d.n)};
$('del').onclick=()=>{snap();delete tracks[sel]?.[Math.round(frame)];apply()};
$('copy').onclick=()=>clip=clone(pose);
$('paste').onclick=()=>{if(!clip)return;snap();for(const d of def)if(clip[d.n]){pose[d.n]=clone(clip[d.n]);setKey(d.n)}show()};
$('mirror').onclick=()=>{snap();const o=clone(pose);for(const d of def){const q=o[d.n.replace(/Left|Right/,s=>s=='Left'?'Right':'Left')];pose[d.n]={r:[q.r[0],-q.r[1],-q.r[2]],p:[-q.p[0],q.p[1],q.p[2]]};setKey(d.n)}show()};
$('reset').onclick=()=>{snap();pose[sel]=zero();setKey(sel);show()};
$('undo').onclick=()=>hist(undo,redo);$('redo').onclick=()=>hist(redo,undo);
$('rigBtn').onclick=()=>{if(confirm('Switch rig? This clears the keyframes.')){snap();type=type=='R15'?'R6':'R15';tracks={};colors={};build()}};
// ---------- timeline: drag ruler to scrub, drag a diamond to move it ----------
const tl=$('tl'),c=tl.getContext('2d'),LW=100,RH=15;let scroll=0,drag=null;
const fx_=f=>LW+8+f/len*(tl.clientWidth-LW-16),xf=x=>Math.max(0,Math.min(len,Math.round((x-LW-8)/(tl.clientWidth-LW-16)*len)));
tl.onpointerdown=e=>{tl.setPointerCapture(e.pointerId);playing=false;const x=e.offsetX,y=e.offsetY,d=y>18&&def[Math.floor((y-18+scroll)/RH)];
 if(d){$('joint').value=sel=d.n;const k=frames(d.n).find(f=>Math.abs(fx_(f)-x)<10);if(k!=null){snap();drag={j:d.n,f:k};frame=k;$('ease').value=tracks[d.n][k].e;$('dir').value=tracks[d.n][k].d;apply();return}
  if(x<LW){drag={y,s:scroll};return}}
 drag={scrub:1};frame=xf(x);apply()};
tl.onpointermove=e=>{if(!drag)return;if(drag.y!=null){scroll=Math.max(0,Math.min(def.length*RH-tl.clientHeight+18,drag.s+drag.y-e.offsetY));return}
 const f=xf(e.offsetX);if(drag.j&&f!=drag.f&&!tracks[drag.j][f]){tracks[drag.j][f]=tracks[drag.j][drag.f];delete tracks[drag.j][drag.f];drag.f=f}frame=f;apply()};
tl.onpointerup=tl.onpointercancel=()=>drag=null;
function drawTL(){const w=tl.clientWidth,h=tl.clientHeight;if(tl.width!=w||tl.height!=h){tl.width=w;tl.height=h}
 c.fillStyle='#171a1f';c.fillRect(0,0,w,h);c.font='11px sans-serif';
 def.forEach((d,i)=>{const y=18+i*RH-scroll;if(d.n==sel){c.fillStyle='#343b47';c.fillRect(0,y,w,RH)}c.fillStyle='#aeb7c4';c.fillText(d.n,4,y+11);
  c.fillStyle='#ffb000';for(const f of frames(d.n)){const x=fx_(f);c.beginPath();c.moveTo(x,y+2);c.lineTo(x+5,y+7);c.lineTo(x,y+12);c.lineTo(x-5,y+7);c.fill()}});
 c.fillStyle='#2b313b';c.fillRect(0,0,w,18);c.fillStyle='#e8ecf2';const step=Math.max(5,Math.ceil(len/12/5)*5);for(let f=0;f<=len;f+=step)c.fillText(f,fx_(f)-4,13);
 for(const m of fx){c.fillStyle=m.type=='SFX'?'#4cf':'#f6c';c.fillRect(fx_(m.f)-2,m.type=='SFX'?0:9,5,8)}
 c.fillStyle='#f55';c.fillRect(fx_(frame)-1,0,2,h)}
// ---------- loop ----------
$('info').innerHTML='<div id="fps"></div><div id="msg">Tap a body part to select it</div>';
let last=performance.now(),n=0,acc=0;
function tick(now){const dt=Math.min(.1,(now-last)/1000);last=now;n++;acc+=dt;if(acc>.5){$('fps').textContent=Math.round(n/acc)+' fps';n=0;acc=0}
 if(playing){const was=frame<=0?-1:frame;frame+=dt*FPS*+$('speed').value;if(frame>len){if(loop)frame%=len;else{frame=len;playing=false}}fire(was,frame);apply()}
 $('play').textContent=playing?'Pause':'Play';
 const sp=dt*8,s=Math.sin(yaw),co=Math.cos(yaw);target.x+=(joy[0]*co+joy[1]*s)*sp;target.z+=(-joy[0]*s+joy[1]*co)*sp;target.y+=lift*sp;
 const w=$('view').clientWidth,h=$('view').clientHeight;if(el.clientWidth!=w||el.clientHeight!=h){R.setSize(w,h);cam.aspect=w/h;cam.updateProjectionMatrix()}
 cam.position.set(target.x+dist*s*Math.cos(pitch),target.y+dist*Math.sin(pitch),target.z+dist*co*Math.cos(pitch));cam.lookAt(target);
 effects(dt);R.render(scene,cam);cam.position.y-=jolt;drawTL();requestAnimationFrame(tick)}
// ---------- SFX (synthesised, no files needed) ----------
let ac,noise,live=[],jolt=0,ghost,ghostOf,onion=false;
function tone(f0,f1,d,wave='sine',vol=.25){const o=ac.createOscillator(),g=ac.createGain(),t=ac.currentTime;o.type=wave;o.frequency.setValueAtTime(f0,t);o.frequency.exponentialRampToValueAtTime(f1,t+d);g.gain.setValueAtTime(vol,t);g.gain.exponentialRampToValueAtTime(.001,t+d);o.connect(g).connect(ac.destination);o.start();o.stop(t+d)}
function hiss(f0,f1,d,vol=.5){if(!noise){noise=ac.createBuffer(1,ac.sampleRate*2,ac.sampleRate);const a=noise.getChannelData(0);for(let i=0;i<a.length;i++)a[i]=Math.random()*2-1}
 const s=ac.createBufferSource(),q=ac.createBiquadFilter(),g=ac.createGain(),t=ac.currentTime;s.buffer=noise;q.frequency.setValueAtTime(f0,t);q.frequency.exponentialRampToValueAtTime(f1,t+d);g.gain.setValueAtTime(vol,t);g.gain.exponentialRampToValueAtTime(.001,t+d);s.connect(q).connect(g).connect(ac.destination);s.start();s.stop(t+d)}
const SFX={Whoosh:()=>hiss(300,5000,.3),Hit:()=>{tone(160,40,.15,'square');hiss(2000,200,.12)},Jump:()=>tone(200,700,.25,'square',.15),Step:()=>hiss(600,100,.08),
 Boom:()=>{hiss(900,40,.9,1);tone(90,30,.7)},Laser:()=>tone(1400,120,.3,'sawtooth',.15),Coin:()=>{tone(990,990,.08,'square',.12);setTimeout(()=>tone(1320,1320,.3,'square',.12),80)},Magic:()=>[0,80,160,240].forEach((t,i)=>setTimeout(()=>tone(600+i*250,900+i*300,.25),t))};
// ---------- VFX: colour, count, speed, gravity, life, size ----------
const VFX={Burst:[0xffcc33,60,6,-6,.6,.25],Fire:[0xff5511,80,1.5,4,.9,.4],Smoke:[0x999999,50,1,1.5,1.5,.8],Sparkles:[0xffffff,40,3,0,1,.18],Dust:[0xc2a878,40,3,-2,.7,.35],Blood:null,Aura:[0x55ddff,90,.5,2.5,1.2,.25],Confetti:[0xff44aa,90,5,-5,1.4,.22],Shockwave:[0x88ccff,70,9,0,.5,.3],Lightning:[0xbbddff,80,.4,0,.25,.3],Shake:[]};
delete VFX.Blood;
function spawn(name,part){if(name=='Shake'){jolt=.5;return}const v=VFX[name];if(!v||!piv[part])return;const[col,n,sp,gr,life,size]=v,at=new T.Box3().setFromObject(piv[part].children.find(x=>x.isMesh)||piv[part]).getCenter(new T.Vector3()),P=new Float32Array(n*3),V=[];
 for(let i=0;i<n;i++){const u=new T.Vector3().randomDirection().multiplyScalar(sp*(.4+Math.random()*.6));if(name=='Shockwave')u.setY(0).setLength(sp);const o=at.clone();if(name=='Lightning')o.y+=i/n*6,o.x+=(Math.random()-.5)*.7;o.toArray(P,i*3);V.push(u)}
 const G=new T.BufferGeometry();G.setAttribute('position',new T.BufferAttribute(P,3));const pts=new T.Points(G,new T.PointsMaterial({color:col,size,transparent:true,depthWrite:false}));pts.frustumCulled=false;scene.add(pts);live.push({pts,V,gr,life,t:0})}
function effects(dt){live=live.filter(e=>{e.t+=dt;const a=e.pts.geometry.attributes.position;e.V.forEach((v,i)=>{v.y+=e.gr*dt;a.setXYZ(i,a.getX(i)+v.x*dt,a.getY(i)+v.y*dt,a.getZ(i)+v.z*dt)});a.needsUpdate=true;e.pts.material.opacity=Math.max(0,1-e.t/e.life);
  if(e.t<e.life)return true;scene.remove(e.pts);e.pts.geometry.dispose();e.pts.material.dispose()});
 jolt=jolt>.01?jolt*Math.exp(-7*dt)*-1:0;cam.position.y+=jolt;
 if(ghostOf!=rig){if(ghost)scene.remove(ghost);ghost=rig.clone(true);ghostOf=rig;const m=new T.MeshBasicMaterial({color:0x33ddff,transparent:true,opacity:.22,depthWrite:false});ghost.traverse(o=>{if(o.isMesh)o.material=m});scene.add(ghost)}
 ghost.visible=onion&&!playing;if(ghost.visible)ghost.traverse(o=>{const j=o.userData.joint;if(j){const q=sample(j,Math.max(0,frame-6));o.position.set(...o.userData.rest.map((v,i)=>v+q.p[i]));o.rotation.set(...q.r.map(v=>v*D))}})}
function play1(m){if(m.type=='SFX'){ac||=new AudioContext();ac.resume();SFX[m.name]?.()}else spawn(m.name,m.part)}
function fire(a,b){for(const m of fx)if(b>=a?m.f>a&&m.f<=b:m.f>a||m.f<=b)play1(m)}
for(const[type_,list]of[['SFX',SFX],['VFX',VFX]]){const s=$(type_);s.innerHTML=[`+ ${type_}`,...Object.keys(list)].map(n=>`<option>${n}</option>`).join('');
 s.onchange=()=>{if(s.selectedIndex){snap();const m={f:Math.round(frame),type:type_,name:s.value,part:sel};fx.push(m);play1(m)}s.selectedIndex=0}}
$('unfx').onclick=()=>{snap();fx=fx.filter(m=>m.f!=Math.round(frame))};
$('onion').onclick=()=>$('onion').classList.toggle('on',onion=!onion);
for(const[id,d]of[['prev',-1],['next',1]])$(id).onclick=()=>{playing=false;frame=Math.max(0,Math.min(len,Math.round(frame)+d));apply()};
build();requestAnimationFrame(tick);
