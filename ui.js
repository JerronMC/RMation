// ---------- Blender-style layout, Explorer, Properties, gizmos ----------
document.head.insertAdjacentHTML('beforeend',`<style>
body{grid-template-columns:44px 1fr 230px;grid-template-rows:36px 1fr 32%;background:#1d1d1d;color:#e6e6e6}
.bar{grid-column:1/4;background:#303030}#tl{grid-column:1/4;border-top:3px solid #111}button,select,input,.drag{background:#545454}.on,#tools .on{background:#4772b3;color:#fff}
#tools{display:flex;flex-direction:column;gap:3px;padding:3px;overflow-y:auto;touch-action:pan-y;background:#303030}#tools button{padding:7px 0;font-size:10px;touch-action:pan-y}
#right{display:grid;grid-template-rows:45% 55%;min-height:0;background:#303030}#right>div{overflow:auto;touch-action:pan-y;padding:4px;min-height:0}#right *{touch-action:pan-y}
#side{border-top:3px solid #111}#side>*{flex:none}#side .drag{touch-action:none}
.row{display:flex;align-items:center;gap:4px;padding:2px;white-space:nowrap}.row span{flex:1}.row.on{background:#4772b3}.row button{padding:1px 7px}
.row input,.row select{width:0;flex:1;min-width:0;padding:3px}#menu{position:fixed;right:234px;top:40px;display:none;grid-template-columns:1fr 1fr;gap:3px;background:#222;padding:6px;border:1px solid #666;z-index:9}
</style>`);
const mk=(tag,id)=>Object.assign(document.createElement(tag),{id});
const tools=mk('div','tools'),right=mk('div','right'),exp=mk('div','exp'),props=mk('div','props'),menu=mk('div','menu'),side=$('side');
$('view').before(tools);side.before(right);right.append(exp,side);side.prepend(props);document.body.append(menu);
let obj=null,gizmoOn=true,wire=false,lastSig='',lastProp='',addTo='';
const byId=()=>ex.find(o=>o.id==obj),meshes={},V=()=>new T.Vector3();
// ---------- inserted objects ----------
const GEO={Part:()=>new T.BoxGeometry(1,1,1),Ball:()=>new T.SphereGeometry(.5,24,16),Cylinder:()=>new T.CylinderGeometry(.5,.5,1,24),Wedge:()=>new T.ConeGeometry(.7,1,4),PointLight:()=>new T.SphereGeometry(.15,8,8)};
function sync(){for(const id in meshes){meshes[id].removeFromParent();delete meshes[id]}
 for(const o of ex){const m=new T.Mesh(GEO[o.kind](),o.kind=='PointLight'?new T.MeshBasicMaterial():new T.MeshLambertMaterial());if(o.kind=='PointLight')m.add(new T.PointLight(0xffffff,1.5,12));(piv[o.parent]||scene).add(m);meshes[o.id]=m;paint(o)}}
function paint(o){const m=meshes[o.id];m.position.set(...o.p);m.rotation.set(...o.r.map(v=>v*D));m.scale.set(...o.s);m.material.color.set(o.color);m.material.transparent=o.t>0;m.material.opacity=1-o.t;m.children[0]?.color.set(o.color)}
function insert(kind){menu.style.display='none';snap();
 if(kind in SFX||kind in VFX){const m={f:Math.round(frame),type:kind in SFX?'SFX':'VFX',name:kind,part:addTo||sel};fx.push(m);play1(m);return}
 const o={id:Date.now(),name:kind,kind,parent:addTo,p:addTo?[0,-.5,-1]:[3,.5,0],r:[0,0,0],s:[1,1,1],color:'#a3a2a5',t:0};ex.push(o);obj=o.id;sync()}
for(const k of[...Object.keys(GEO),...Object.keys(SFX),...Object.keys(VFX)]){const b=mk('button','');b.textContent=(k in SFX?'♪ ':k in VFX?'✦ ':'')+k;b.onclick=()=>insert(k);menu.append(b)}
const close=mk('button','');close.textContent='Close';close.onclick=()=>menu.style.display='none';menu.append(close);
// ---------- explorer ----------
function row(label,depth,on,pick,add){const r=mk('div','');r.className='row'+(on?' on':'');r.style.paddingLeft=depth*9+'px';const s=mk('span','');s.textContent=label;s.onclick=pick;r.append(s);
 if(add!=null){const b=mk('button','');b.textContent='+';b.onclick=()=>{addTo=add;menu.style.display='grid'};r.append(b)}exp.append(r)}
function explorer(){const top=exp.scrollTop;exp.textContent='';row('▾ Workspace',0,false,null,'');
 const kids=(parent,depth)=>{for(const o of ex)if((piv[o.parent]?o.parent:'')==parent)row('◆ '+o.name,depth,o.id==obj,()=>obj=o.id)};
 const tree=(p,depth)=>{for(const d of def)if(d.p==p){row('▸ '+d.n,depth,!obj&&sel==d.n,()=>{obj=null;sel=d.n;$('joint').value=sel},d.n);kids(d.n,depth+1);
   for(const m of fx)if(m.part==d.n)row(`${m.type=='SFX'?'♪':'✦'} ${m.name} @${m.f}  ✕`,depth+1,false,()=>{snap();fx=fx.filter(x=>x!==m)});tree(d.n,depth+1)}};
 row('▾ Rig',1,false);tree(null,2);kids('',1);exp.scrollTop=top}
// ---------- properties ----------
function field(label,vals,set,type='number'){const r=mk('div','');r.className='row';r.innerHTML=`<b style="width:52px">${label}</b>`;
 vals.forEach((v,i)=>{const x=mk('input','');x.type=type;x.step='any';x.value=type=='number'?+v.toFixed(2):v;x.onchange=()=>{snap();set(type=='number'?+x.value||0:x.value,i)};r.append(x)});props.append(r)}
function button(t,f){const b=mk('button','');b.textContent=t;b.onclick=f;props.append(b)}
const ownMesh=()=>piv[sel]?.children.filter(c=>c.isMesh&&!Object.values(meshes).includes(c))||[];
function properties(){props.textContent='';const o=byId();
 if(o){field('Name',[o.name],v=>o.name=v,'text');
  for(const[l,k]of[['Position','p'],['Rotation','r'],['Size','s']])field(l,o[k],(v,i)=>{o[k][i]=v;paint(o)});
  field('Color',[o.color],v=>{o.color=v;paint(o)},'color');field('Transp.',[o.t],v=>{o.t=Math.max(0,Math.min(1,v));paint(o)});
  const r=mk('div','');r.className='row';r.innerHTML='<b style="width:52px">Parent</b>';const s=mk('select','');s.innerHTML=['Workspace',...def.map(d=>d.n)].map(n=>`<option>${n}</option>`).join('');s.value=piv[o.parent]?o.parent:'Workspace';s.onchange=()=>{snap();o.parent=piv[s.value]?s.value:'';sync()};r.append(s);props.append(r);
  button('Duplicate',()=>{snap();const c={...clone(o),id:Date.now()};c.p[0]+=1;ex.push(c);obj=c.id;sync()});button('Delete',()=>{snap();ex=ex.filter(x=>x!==o);obj=null;sync()})}
 else{const q=pose[sel];field('Position',q.p,(v,i)=>{q.p[i]=v;show();if(auto)setKey(sel)});field('Rotation',q.r,(v,i)=>{q.r[i]=v;show();if(auto)setKey(sel)});
  const m=ownMesh()[0];if(m){field('Color',['#'+m.material.color.getHexString()],v=>{colors[sel]=v;ownMesh().forEach(x=>x.material.color.set(v))},'color');
   field('Transp.',[1-m.material.opacity],v=>ownMesh().forEach(x=>{x.material.transparent=v>0;x.material.opacity=1-Math.max(0,Math.min(1,v))}))}}}
// ---------- gizmo ----------
const giz=new T.Group(),axes=[[1,0,0],[0,1,0],[0,0,1]].map(a=>new T.Vector3(...a)),cols=[0xff3352,0x8bdc00,0x2890ff];
const arrows=new T.Group(),rings=new T.Group();giz.add(arrows,rings);scene.add(giz);
axes.forEach((a,i)=>{const m=new T.MeshBasicMaterial({color:cols[i],depthTest:false,transparent:true}),q=new T.Quaternion().setFromUnitVectors(axes[1],a);
 for(const[g,y]of[[new T.CylinderGeometry(.07,.07,1.6),.8],[new T.ConeGeometry(.22,.5,12),1.8]]){const x=new T.Mesh(g,m);x.position.copy(a).multiplyScalar(y);x.quaternion.copy(q);x.userData.a=i;x.renderOrder=9;arrows.add(x)}
 const t=new T.Mesh(new T.TorusGeometry(1.5,.08,8,64),m);t.quaternion.setFromUnitVectors(axes[2],a);t.userData.a=i;t.renderOrder=9;rings.add(t)});
const target3=()=>obj?meshes[obj]:piv[sel];
const screen=p=>{const v=p.clone().project(cam),b=el.getBoundingClientRect();return new T.Vector2(b.left+(v.x+1)*b.width/2,b.top+(1-v.y)*b.height/2)};
let grab=null;const view=$('view');
view.addEventListener('pointerdown',e=>{if(e.target!==el||!gizmoOn||playing)return;const b=el.getBoundingClientRect(),ray=new T.Raycaster();
 ray.setFromCamera(new T.Vector2((e.clientX-b.left)/b.width*2-1,1-(e.clientY-b.top)/b.height*2),cam);
 const h=ray.intersectObjects((mode?arrows:rings).children)[0];if(!h)return;e.stopPropagation();view.setPointerCapture(e.pointerId);snap();grab={a:h.object.userData.a,x:e.clientX,y:e.clientY}},true);
view.addEventListener('pointermove',e=>{if(!grab)return;const t=target3(),o=byId(),w=axes[grab.a].clone().applyQuaternion(giz.quaternion),c=screen(giz.position);
 if(mode){const d=screen(giz.position.clone().add(w)).sub(c),amt=((e.clientX-grab.x)*d.x+(e.clientY-grab.y)*d.y)/Math.max(100,d.lengthSq());
  if(o){o.p[grab.a]+=amt;paint(o)}else{pose[sel].p[grab.a]+=amt;show()}}
 else{const ang=(x,y)=>Math.atan2(c.y-y,x-c.x);let d=ang(e.clientX,e.clientY)-ang(grab.x,grab.y);d=Math.atan2(Math.sin(d),Math.cos(d));if(w.dot(cam.getWorldDirection(V()))>0)d=-d;
  const q=new T.Quaternion().setFromAxisAngle(axes[grab.a],d).multiply(t.quaternion),u=new T.Euler().setFromQuaternion(q,'XYZ'),r=[u.x/D,u.y/D,u.z/D];
  if(o){o.r=r;paint(o)}else{pose[sel].r=r;show()}}
 grab.x=e.clientX;grab.y=e.clientY;if(!o&&auto)setKey(sel)});
for(const n of['pointerup','pointercancel'])view.addEventListener(n,()=>{if(grab){grab=null;lastProp=''}});
// ---------- toolbar, viewport extras ----------
const grid=scene.children.find(c=>c.type=='GridHelper');
for(const[c,a]of[[0xff3352,axes[0]],[0x2890ff,axes[2]]])scene.add(new T.Line(new T.BufferGeometry().setFromPoints([a.clone().multiplyScalar(-20).setY(.01),a.clone().multiplyScalar(20).setY(.01)]),new T.LineBasicMaterial({color:c})));
scene.background.set(0x393939);
const outline=new T.Box3Helper(new T.Box3(),0xff9a1f);scene.add(outline);
const setMode=m=>{gizmoOn=true;mode=m;$('mode').textContent='Mode: '+(m?'Move':'Rotate')};
for(const[t,f]of[['Select',()=>gizmoOn=false],['Move',()=>setMode(1)],['Rotate',()=>setMode(0)],['Front',()=>{yaw=Math.PI;pitch=0}],['Side',()=>{yaw=Math.PI/2;pitch=0}],['Top',()=>{pitch=1.4;yaw=Math.PI}],
 ['Focus',()=>{target3().getWorldPosition(target);dist=8}],['Wire',()=>{wire=!wire;scene.traverse(o=>{if(o.isMesh&&o.parent!=arrows&&o.parent!=rings)o.material.wireframe=wire})}],['Grid',()=>grid.visible=!grid.visible]]){const b=mk('button','');b.textContent=t;b.onclick=f;tools.append(b)}
let seenRig,seenSel=sel;
function ui(){if(seenRig!=rig){seenRig=rig;sync()}
 if(seenSel!=sel){seenSel=sel;obj=null}if(obj&&!byId())obj=null;
 const t=target3();if(t){t.getWorldPosition(giz.position);t.parent.getWorldQuaternion(giz.quaternion);giz.scale.setScalar(cam.position.distanceTo(giz.position)/14);
  outline.box.makeEmpty();for(const m of obj?[meshes[obj]]:ownMesh())outline.box.expandByObject(m)}
 giz.visible=gizmoOn&&!playing;arrows.visible=!!mode;rings.visible=!mode;outline.visible=!playing;
 [...tools.children].slice(0,3).forEach((b,i)=>b.classList.toggle('on',i==(!gizmoOn?0:mode?1:2)));
 const sig=JSON.stringify([rig.uuid,sel,obj,fx,ex.map(o=>[o.name,o.parent,o.id])]);if(sig!=lastSig){lastSig=sig;lastProp='';explorer()}
 const p=JSON.stringify([sig,Math.round(frame),byId()||pose[sel]]);if(p!=lastProp&&!playing&&!grab&&!props.contains(document.activeElement)){lastProp=p;properties()}
 requestAnimationFrame(ui)}
requestAnimationFrame(ui);
