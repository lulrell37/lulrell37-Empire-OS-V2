import * as THREE from 'three';
import {Batch,rng,clamp,lerp,col} from './util.js';
import {groundY,XR,ZR,RW} from './world.js';
import {labelSprite} from './textures.js';
import {BODIES,makeBody,randomLook} from './bodies.js';

const matCache=new Map();
const M=(hex,o={})=>{const k=hex+JSON.stringify(o);if(!matCache.has(k))matCache.set(k,new THREE.MeshStandardMaterial({color:hex,roughness:.7,...o}));return matCache.get(k);};
const cap=(r,l,m)=>new THREE.Mesh(new THREE.CapsuleGeometry(r,l,3,8),m);
const bx=(w,h,d,m)=>new THREE.Mesh(new THREE.BoxGeometry(w,h,d),m);

// Detailed figure: used for Mr. Burrus and the nine personas. Forward = +Z.
export function makeFigure(o){if(o.id&&BODIES.ready&&o.real!==false)return makeBody(o);const g=new THREE.Group();const skin=M(o.skin||'#c58c5f'),shirt=M(o.shirt,{roughness:.55,...(o.glow?{emissive:o.shirt,emissiveIntensity:.18}:{})}),pants=M(o.pants||'#26262e'),hair=M(o.hair||'#1b1410'),shoe=M('#15151a');
  const root=new THREE.Group();g.add(root);const P={};
  const hips=new THREE.Group();hips.position.y=.93;root.add(hips);P.hips=hips;
  const torso=cap(.2,.36,shirt);torso.position.y=.38;torso.scale.set(1.12,1,.78);hips.add(torso);P.torso=torso;
  if(o.tie){const t=bx(.07,.34,.03,M(o.tie));t.position.set(0,.4,.16);hips.add(t);}
  if(o.collar){const c=new THREE.Mesh(new THREE.TorusGeometry(.17,.04,6,14),M(o.collar,{emissive:o.collar,emissiveIntensity:.5}));c.rotation.x=Math.PI/2;c.position.y=.67;hips.add(c);}
  const head=new THREE.Group();head.position.y=.84;hips.add(head);P.head=head;
  const sk=new THREE.Mesh(new THREE.SphereGeometry(.16,14,12),skin);sk.scale.set(1,1.08,1);head.add(sk);
  const hr=new THREE.Mesh(new THREE.SphereGeometry(.17,14,10,0,Math.PI*2,0,Math.PI*.52),hair);hr.position.y=.03;hr.rotation.x=-.25;head.add(hr);
  if(o.hairLong){const b=bx(.3,.34,.1,hair);b.position.set(0,-.1,-.1);head.add(b);}
  for(const s of[-1,1]){const e=new THREE.Mesh(new THREE.SphereGeometry(.022,6,6),M('#111'));e.position.set(s*.06,.02,.145);head.add(e);}
  const limb=(side,leg)=>{const top=new THREE.Group();top.position.set(side*(leg?.1:.25),leg?0:.6,0);(leg?hips:hips).add(top);
    const up=cap(leg?.085:.06,leg?.3:.22,leg?pants:shirt);up.position.y=leg?-.22:-.17;top.add(up);
    const knee=new THREE.Group();knee.position.y=leg?-.46:-.34;top.add(knee);const lo=cap(leg?.075:.052,leg?.3:.2,leg?pants:skin);lo.position.y=leg?-.2:-.15;knee.add(lo);
    if(leg){const f=bx(.12,.07,.22,shoe);f.position.set(0,-.42,.05);knee.add(f);}return{top,knee};};
  P.legL=limb(-1,true);P.legR=limb(1,true);P.armL=limb(-1,false);P.armR=limb(1,false);
  hips.children.forEach(c=>{});P.root=root;g.userData.P=P;g.userData.pose={walk:0,sit:0,phase:0,wave:0};
  g.userData.setPose=(pose,dt)=>{const u=g.userData.pose,want=pose.sit?1:0;u.sit+=(want-u.sit)*Math.min(1,dt*9);
    const w=pose.moving?1:0;u.walk+=(w-u.walk)*Math.min(1,dt*10);u.phase+=dt*(pose.speed||4)*2.2*u.walk;const s=Math.sin(u.phase)*u.walk,sit=u.sit;
    P.legL.top.rotation.x=lerp(s*.7,-1.5,sit);P.legR.top.rotation.x=lerp(-s*.7,-1.5,sit);
    P.legL.knee.rotation.x=lerp(Math.max(0,-s)*.9,1.5,sit);P.legR.knee.rotation.x=lerp(Math.max(0,s)*.9,1.5,sit);
    const type=pose.typing?Math.sin(performance.now()*.016)*.08:0;
    P.armL.top.rotation.x=lerp(-s*.6,-.55+type,sit);P.armR.top.rotation.x=lerp(s*.6,-.55-type,sit);P.armL.knee.rotation.x=lerp(-.15,-1.1,sit);P.armR.knee.rotation.x=lerp(-.15,-1.1,sit);
    if(pose.wave){P.armR.top.rotation.x=-2.6+Math.sin(performance.now()*.012)*.4;P.armR.top.rotation.z=-.3;P.armR.knee.rotation.x=-.4;}else P.armR.top.rotation.z=0;
    hips.position.y=lerp(.93+Math.abs(s)*.035,.55,sit);hips.rotation.x=sit*0;P.head.rotation.y=pose.look||0;};
  g.traverse(m=>{if(m.isMesh){m.castShadow=true;}});
  if(o.label){const s=labelSprite(o.label,o.labelColor||'#fff',o.sub||'',o.big?1.0:.55);s.position.y=2.25;g.add(s);g.userData.label=s;}
  return g;}

// ---------- crowd (instanced, two draw calls) ----------
function crowdGeos(){const b=new Batch(),h=new Batch();const add=(bt,x0,y0,z0,x1,y1,z1,c)=>{const q=(a,bb,cc,d,nx,ny,nz)=>bt.quad(a,bb,cc,d,nx,ny,nz,0,0,1,1,c);
    q([x0,y0,z1],[x1,y0,z1],[x1,y1,z1],[x0,y1,z1],0,0,1);q([x1,y0,z0],[x0,y0,z0],[x0,y1,z0],[x1,y1,z0],0,0,-1);q([x1,y0,z1],[x1,y0,z0],[x1,y1,z0],[x1,y1,z1],1,0,0);q([x0,y0,z0],[x0,y0,z1],[x0,y1,z1],[x0,y1,z0],-1,0,0);q([x0,y1,z1],[x1,y1,z1],[x1,y1,z0],[x0,y1,z0],0,1,0);};
  const dark=col('#2a2a33'),w=col('#ffffff');add(b,-.17,0,-.08,-.03,.85,.08,dark);add(b,.03,0,-.08,.17,.85,.08,dark);add(b,-.22,.85,-.12,.22,1.5,.12,w);add(b,-.31,.85,-.07,-.22,1.4,.07,w);add(b,.22,.85,-.07,.31,1.4,.07,w);
  add(h,-.12,1.5,-.12,.12,1.74,.12,w);add(h,-.13,1.66,-.13,.13,1.78,.13,col('#2b2018'));return[b.geo(),h.geo()];}
const NAMES=['Marcus','Dee','Priya','Tomás','Keisha','Owen','Mei','Andre','Sofia','Jamal','Rita','Hank','Zoe','Luis','Nia','Gus','Tasha','Ravi','Ivy','Cal','June','Omar','Bea','Dre','Lena'];
const KINDS=[
 {job:'hot dog vendor',stay:true,lines:{hi:["Best dogs downtown, boss. Hungry?","Ayy, Mr. Burrus! Dog with everything?"],city:"Business is great since Empire Tower lit up that top floor every night.",tip:"Pro tip: the elevator to the penthouse is that gold door at the Empire Tower, north of the plaza."}},
 {job:'jogger',lines:{hi:["Can't stop, got my mile pace!","Morning! Watch the cars on the avenue."],city:"Best loop is the riverside promenade, over the bridge and back through the park.",tip:"The park past the bridge has a playground. Kids love the slide."}},
 {job:'office worker',lines:{hi:["Running late for a meeting. What's up?","Oh, hi! Big day downtown."],city:"I work in the glass tower. The view at lunch is unreal.",tip:"The tallest tower with the lit-up top? Folks say a whole team of AI runs it."}},
 {job:'student',lines:{hi:["Hey! Do you know a good coffee spot?","Sup. Just walking to class."],city:"I wish the rent downtown was lower. Suburbs are cheaper, past the river.",tip:"There's a footbridge in the park if you don't like the main bridge traffic."}},
 {job:'dog walker',lines:{hi:["Shh, he's shy. Hi though!","Hello! Nice day for a walk."],city:"The park is the best spot. Trees, benches, and no cars.",tip:"If you head south over the bridge there are quiet streets with houses."}},
 {job:'builder',lines:{hi:["Hard hat zone, friend. Just kidding. Hi.","Yo, careful, wet pavement."],city:"They keep building taller. My crew did half this block.",tip:"Empire Tower's penthouse is glass all round. You can see the whole city."}},
 {job:'tourist',lines:{hi:["Excuse me, where is the river?","Hello! First time here."],city:"This city is so big, it just goes on forever.",tip:"South of downtown. Cross the bridge and you're in the suburbs."}}];
export class Crowd{
  constructor(scene,nav,count,mobile){this.nav=nav;this.n=count;const[bg,hg]=crowdGeos();const bm=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.8}),hm=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.7});
    this.body=new THREE.InstancedMesh(bg,bm,count);this.head=new THREE.InstancedMesh(hg,hm,count);for(const m of[this.body,this.head]){m.frustumCulled=false;m.castShadow=!mobile;scene.add(m);}
    const R=rng(99),shirts=['#d9473a','#3a7bd9','#f2c230','#3aa655','#e07b39','#8e5ac8','#e8e8e8','#222','#e377a0','#4a8f8f'],skins=['#f1c8a0','#d9a273','#b57a52','#8a5a3a','#6b4429'];this.list=[];const d=new THREE.Color();
    for(let i=0;i<count;i++){let x,z,t=0;do{x=-130+R()*260;z=-140+R()*(i%4===0?420:180);t++;}while(!nav.at(x,z)&&t<80);if(i%4===0&&R()<.6){z=100+R()*150;x=-140+R()*280;}
      if(!nav.at(x,z)){const nn=nav.nearest(x,z,40);if(nn){x=nn[0];z=nn[1];}}
      const k=KINDS[i%KINDS.length];const p={i,x,z,yaw:R()*6.28,speed:1.3+R()*.9,path:null,wait:R()*4,stay:!!k.stay,kind:k,name:NAMES[i%NAMES.length],phase:R()*6,talking:0,sx:x,sz:z};this.list.push(p);
      this.body.setColorAt(i,d.set(shirts[Math.floor(R()*shirts.length)]));this.head.setColorAt(i,d.set(skins[Math.floor(R()*skins.length)]));}
    this.body.instanceColor.needsUpdate=true;this.head.instanceColor.needsUpdate=true;this.m=new THREE.Matrix4();this.q=new THREE.Quaternion();this.R=R;this.tmp=new THREE.Vector3();this.sc=new THREE.Vector3(1,1,1);this.e=new THREE.Euler();this.acc=0;}
  pickDest(p){const R=this.R;for(let t=0;t<12;t++){const a=R()*6.28,r=15+R()*70;const x=p.x+Math.cos(a)*r,z=p.z+Math.sin(a)*r;if(this.nav.at(x,z)){const pa=this.nav.path(p.x,p.z,x,z);if(pa&&pa.length){p.path=pa;return;}}}p.wait=3;}
  update(dt,time){const n=this.nav;for(const p of this.list){
    if(p.talking>0){p.talking-=dt;}
    else if(p.path&&p.path.length){const t=p.path[0],dx=t[0]-p.x,dz=t[1]-p.z,d=Math.hypot(dx,dz);if(d<.4)p.path.shift();else{const s=p.speed*dt;p.x+=dx/d*Math.min(s,d);p.z+=dz/d*Math.min(s,d);p.yaw=Math.atan2(dx,dz);p.phase+=dt*p.speed*3;}}
    else{p.wait-=dt;if(p.wait<=0){if(p.stay){p.wait=6;if(Math.hypot(p.x-p.sx,p.z-p.sz)>6){p.path=n.path(p.x,p.z,p.sx,p.sz);}else{p.yaw+=.6;}}else{p.wait=1+this.R()*4;this.pickDest(p);}}}
    const moving=p.path&&p.path.length&&p.talking<=0;const y=groundY(p.x,p.z)+(moving?Math.abs(Math.sin(p.phase))*.05:0);
    this.e.set(moving?Math.sin(p.phase)*.04:0,p.yaw,moving?Math.sin(p.phase*.5)*.05:0);this.q.setFromEuler(this.e);this.tmp.set(p.x,y,p.z);this.m.compose(this.tmp,this.q,this.sc);this.body.setMatrixAt(p.i,this.m);this.head.setMatrixAt(p.i,this.m);}
    this.body.instanceMatrix.needsUpdate=true;this.head.instanceMatrix.needsUpdate=true;}
  // the nearest strollers become real people (skinned bodies, outfits, walk cycle); the rest stay cheap instances
  attachReal(scene,n){this.pool=[];this.zero=new THREE.Matrix4().makeScale(0,0,0);if(!BODIES.ready)return;const R=rng(404);
    for(let i=0;i<n;i++){const k=i%2?'f':'m';const f=makeBody({id:'npc'+i,body:k,lookObj:randomLook(R,k),height:k==='f'?1.66+R()*.1:1.74+R()*.12});f.visible=false;scene.add(f);this.pool.push({f,npc:null});}}
  updateReal(dt,fx,fz){if(!this.pool||!this.pool.length)return;const RR=46;
    for(const s of this.pool){if(s.npc){const p=s.npc;if((p.x-fx)**2+(p.z-fz)**2>RR*RR*1.3){s.npc=null;s.f.visible=false;}}}
    const taken=new Set(this.pool.filter(s=>s.npc).map(s=>s.npc.i));const free=this.pool.filter(s=>!s.npc);
    if(free.length){const cand=this.list.filter(p=>!taken.has(p.i)&&(p.x-fx)**2+(p.z-fz)**2<RR*RR).sort((a,b)=>((a.x-fx)**2+(a.z-fz)**2)-((b.x-fx)**2+(b.z-fz)**2));
      for(const s of free){const p=cand.shift();if(!p)break;s.npc=p;s.f.visible=true;}}
    for(const s of this.pool){const p=s.npc;if(!p)continue;const moving=!!(p.path&&p.path.length&&p.talking<=0);
      s.f.position.set(p.x,groundY(p.x,p.z),p.z);s.f.rotation.y=p.yaw;s.f.userData.setPose({moving,speed:p.speed,wave:p.talking>0},dt);
      this.body.setMatrixAt(p.i,this.zero);this.head.setMatrixAt(p.i,this.zero);}
    this.body.instanceMatrix.needsUpdate=true;this.head.instanceMatrix.needsUpdate=true;}
  nearest(x,z,r=1.8){let best=null,bd=r*r;for(const p of this.list){const d=(p.x-x)**2+(p.z-z)**2;if(d<bd){bd=d;best=p;}}return best;}
  // simple dialogue tree
  dialogue(p){const L=p.kind.lines,R=this.R;const hi=L.hi[Math.floor(R()*L.hi.length)];
    return{who:`${p.name} — ${p.kind.job}`,text:hi,options:[
      {label:"How's the city today?",text:L.city},{label:'Any tips for me?',text:L.tip},{label:'What do you do?',text:`I'm a ${p.kind.job}. Name's ${p.name}.`},{label:'Goodbye',end:true}]};}
}

// ---------- cars ----------
export class Cars{
  constructor(scene,count,mobile){const b=new Batch(),l=new Batch(),L=new Batch();const w=col('#fff');const add=(bt,x0,y0,z0,x1,y1,z1,c)=>{const q=(a,bb,cc,d,nx,ny,nz)=>bt.quad(a,bb,cc,d,nx,ny,nz,0,0,1,1,c);
      q([x0,y0,z1],[x1,y0,z1],[x1,y1,z1],[x0,y1,z1],0,0,1);q([x1,y0,z0],[x0,y0,z0],[x0,y1,z0],[x1,y1,z0],0,0,-1);q([x1,y0,z1],[x1,y0,z0],[x1,y1,z0],[x1,y1,z1],1,0,0);q([x0,y0,z0],[x0,y0,z1],[x0,y1,z1],[x0,y1,z0],-1,0,0);q([x0,y1,z1],[x1,y1,z1],[x1,y1,z0],[x0,y1,z0],0,1,0);};
    add(b,-.9,.3,-2.1,.9,.95,2.1,w);add(b,-.78,.95,-1,.78,1.5,1.1,col('#cfd8e0'));add(b,-.92,0,-1.8,-.7,.4,-1.1,col('#111'));
    add(L,-.8,.45,2.1,-.45,.7,2.14,col('#fff2c0'));add(L,.45,.45,2.1,.8,.7,2.14,col('#fff2c0'));add(L,-.8,.5,-2.14,-.45,.7,-2.1,col('#ff3030'));add(L,.45,.5,-2.14,.8,.7,-2.1,col('#ff3030'));
    this.body=new THREE.InstancedMesh(b.geo(),new THREE.MeshStandardMaterial({vertexColors:true,roughness:.35,metalness:.4}),count);this.lights=new THREE.InstancedMesh(L.geo(),new THREE.MeshBasicMaterial({vertexColors:true}),count);
    for(const m of[this.body,this.lights]){m.frustumCulled=false;m.castShadow=false;scene.add(m);}
    const R=rng(5),cols=['#d9473a','#2c5fa8','#e8e8e8','#222','#c9a227','#2f8f5f','#8a8f96','#e07b39'],d=new THREE.Color();this.cars=[];
    // lanes: horizontal roads, vertical roads
    const lanes=[];for(const z of ZR)lanes.push({h:true,c:z,a:-170,b:170});for(const z of[150,220,285])lanes.push({h:true,c:z,a:-170,b:170});for(const x of XR)lanes.push({h:false,c:x,a:-170,b:50});lanes.push({h:false,c:0,a:-170,b:300});lanes.push({h:false,c:-100,a:100,b:300});lanes.push({h:false,c:100,a:100,b:300});
    for(let i=0;i<count;i++){const ln=lanes[i%lanes.length],dir=R()<.5?1:-1,len=ln.b-ln.a;this.cars.push({ln,dir,s:ln.a+R()*len,v:6+R()*6,off:ln.h?(dir>0?2.8:-2.8):(dir>0?-2.8:2.8)});this.body.setColorAt(i,d.set(cols[Math.floor(R()*cols.length)]));}
    this.body.instanceColor.needsUpdate=true;this.m=new THREE.Matrix4();this.q=new THREE.Quaternion();this.p=new THREE.Vector3();this.sc=new THREE.Vector3(1,1,1);this.e=new THREE.Euler();}
  update(dt){let i=0;for(const c of this.cars){c.s+=c.v*dt*c.dir;const ln=c.ln;if(c.s>ln.b)c.s=ln.a;if(c.s<ln.a)c.s=ln.b;
      const x=ln.h?c.s:ln.c+c.off,z=ln.h?ln.c+c.off:c.s;const yaw=ln.h?(c.dir>0?Math.PI/2:-Math.PI/2):(c.dir>0?0:Math.PI);this.e.set(0,yaw,0);this.q.setFromEuler(this.e);this.p.set(x,groundY(x,z)+.04,z);this.m.compose(this.p,this.q,this.sc);this.body.setMatrixAt(i,this.m);this.lights.setMatrixAt(i,this.m);i++;}
    this.body.instanceMatrix.needsUpdate=true;this.lights.instanceMatrix.needsUpdate=true;}
}
