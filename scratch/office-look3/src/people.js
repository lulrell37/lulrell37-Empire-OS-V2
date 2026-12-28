import {sunFirst} from './shadowCull.js';import * as THREE from 'three';
import {simpler,full,leave,stay,waited} from './levels.js';import {CIRCLE,edgeOf,inCircle,gapY} from './centre.js';
const ZERO=new THREE.Vector3(0,0,0);   // a hidden instance (another area's person or car)
import {Batch,rng,clamp,lerp,col} from './util.js';
import {groundY,NET} from './world.js';
import {VEH_GLB} from './vehicleCatalog.js';import {rsLight} from './rsLight.js';import {wearMat,darkInside} from './carWear.js';
import {Traffic} from './traffic.js';import {APART} from './areas.js';import {carMix} from './carPlaces.js';
import {SHADOWS} from './quality.js';
import {tagWheels,rollAttr,wheelShader,wheelMat,isWheelMat,rollCar} from './wheels.js';
import {loadParts,unloadParts} from './homeModels.js';import {CarGlow,lensAt} from './carGlow.js';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
const WHITE_C=new THREE.Color(1,1,1);
import {labelSprite} from './textures.js';
import {armDirs,gesturePose} from './gestures.js';
const _DOWN=new THREE.Vector3(0,-1,0),_qa=new THREE.Quaternion(),_qb=new THREE.Quaternion(),_va=new THREE.Vector3();
// a gesture on a procedural figure (gestures.js): arms aimed by direction, the whole upper body leant from the hips (legs kept
// under him), head tilt, bob, sway, one knee down
function poseGesture(P,root,gp){const w=gp.w;
  for(const [lm,side] of [[P.armR,1],[P.armL,-1]]){const d=armDirs(gp,side);if(!d)continue;
    _qa.setFromUnitVectors(_DOWN,_va.set(...d.u));lm.top.quaternion.slerp(_qa,w);
    _qb.copy(lm.top.quaternion).invert();_va.set(...d.l).applyQuaternion(_qb).normalize();_qa.setFromUnitVectors(_DOWN,_va);lm.knee.quaternion.slerp(_qa,w);}
  const lean=(gp.lean||0)*w,k=(gp.kneel||0)*w;P.hips.rotation.x=lean;
  P.legL.top.rotation.x=P.legL.top.rotation.x*(1-k)+0*k-lean;P.legL.knee.rotation.x=P.legL.knee.rotation.x*(1-k)+1.5*k;
  P.legR.top.rotation.x=P.legR.top.rotation.x*(1-k)-1.45*k-lean;P.legR.knee.rotation.x=P.legR.knee.rotation.x*(1-k)+1.5*k;
  P.hips.position.y+=(gp.bob||0)*w-(P.hips.position.y-.56)*k;
  P.head.rotation.x=(gp.headPitch||0)*w;P.head.rotation.z=(gp.headRoll||0)*w;P.head.rotation.y+=(gp.headYaw||0)*w;root.rotation.y=(gp.sway||0)*w;}
import {current as actNow,library as actLib,Puppet} from './anim.js';

const matCache=new Map();
const M=(hex,o={})=>{const k=hex+JSON.stringify(o);if(!matCache.has(k))matCache.set(k,new THREE.MeshStandardMaterial({color:hex,roughness:.7,...o}));return matCache.get(k);};
const cap=(r,l,m)=>new THREE.Mesh(new THREE.CapsuleGeometry(r,l,3,8),m);
const bx=(w,h,d,m)=>new THREE.Mesh(new THREE.BoxGeometry(w,h,d),m);

// Detailed figure: used for Mr. Burrus and the nine personas. Forward = +Z.
export function makeFigure(o){const g=new THREE.Group();const skin=M(o.skin||'#c58c5f'),shirt=M(o.shirt,{roughness:.55,...(o.glow?{emissive:o.shirt,emissiveIntensity:.18}:{})}),pants=M(o.pants||'#26262e'),hair=M(o.hair||'#1b1410'),shoe=M('#15151a');
  const root=new THREE.Group();g.add(root);const P={};
  const hips=new THREE.Group();hips.position.y=.93;root.add(hips);P.hips=hips;
  const torso=cap(.2,.36,shirt);torso.position.y=.38;torso.scale.set(o.heavy?1.5:1.12,1,o.heavy?1.12:.78);hips.add(torso);P.torso=torso;
  if(o.tie){const t=bx(.07,.34,.03,M(o.tie));t.position.set(0,.4,.16);hips.add(t);}
  if(o.collar){const c=new THREE.Mesh(new THREE.TorusGeometry(.17,.04,6,14),M(o.collar,{emissive:o.collar,emissiveIntensity:.5}));c.rotation.x=Math.PI/2;c.position.y=.67;hips.add(c);}
  const head=new THREE.Group();head.position.y=.84;hips.add(head);P.head=head;
  const sk=new THREE.Mesh(new THREE.SphereGeometry(.16,14,12),skin);sk.scale.set(1,1.08,1);head.add(sk);
  const hr=new THREE.Mesh(new THREE.SphereGeometry(.17,14,10,0,Math.PI*2,0,Math.PI*.52),hair);hr.position.y=.03;hr.rotation.x=-.25;head.add(hr);
  if(o.hairLong){const b=bx(.3,.34,.1,hair);b.position.set(0,-.1,-.1);head.add(b);}
  if(o.bun){const b=new THREE.Mesh(new THREE.SphereGeometry(.1,12,10),hair);b.position.set(0,.13,-.13);b.scale.set(1,.85,1);head.add(b);} // long hair up in a bun
  for(const s of[-1,1]){const e=new THREE.Mesh(new THREE.SphereGeometry(.022,6,6),M('#111'));e.position.set(s*.06,.02,.145);head.add(e);}
  const hv=o.heavy?1.35:1;const limb=(side,leg)=>{const top=new THREE.Group();top.position.set(side*(leg?.1*hv:.25*(o.heavy?1.3:1)),leg?0:.6,0);(leg?hips:hips).add(top);
    const up=cap((leg?.085:.06)*hv,leg?.3:.22,leg?pants:shirt);up.position.y=leg?-.22:-.17;top.add(up);
    const knee=new THREE.Group();knee.position.y=leg?-.46:-.34;top.add(knee);const lo=cap((leg?.075:.052)*hv,leg?.3:.2,leg?pants:skin);lo.position.y=leg?-.2:-.15;knee.add(lo);
    if(leg){const f=bx(.12,.07,.22,shoe);f.position.set(0,-.42,.05);knee.add(f);}return{top,knee};};
  P.legL=limb(-1,true);P.legR=limb(1,true);P.armL=limb(-1,false);P.armR=limb(1,false);
  hips.children.forEach(c=>{});P.root=root;g.userData.P=P;g.userData.pose={walk:0,sit:0,phase:0,wave:0};
  // an act (anim.js): a real clip played on an invisible copy of the skeleton, the figure's joints following its bones
  g.userData.setPose=(pose,dt)=>{const act=actNow(g),lib=actLib();
    if(act&&lib){const pp=g.userData.puppet||(g.userData.puppet=new Puppet(lib));pp.set(act.key,act.n);pp.apply(P,dt);g.userData.puppeted=true;return;}
    if(g.userData.puppeted){Puppet.reset(P);g.userData.puppeted=false;}
    const u=g.userData.pose,want=pose.sit?1:0;u.sit+=(want-u.sit)*Math.min(1,dt*9);
    const w=pose.moving?1:0;u.walk+=(w-u.walk)*Math.min(1,dt*10);u.phase+=dt*(pose.speed||4)*2.2*u.walk;const s=Math.sin(u.phase)*u.walk,sit=u.sit;
    P.legL.top.rotation.x=lerp(s*.7,-1.5,sit);P.legR.top.rotation.x=lerp(-s*.7,-1.5,sit);
    P.legL.knee.rotation.x=lerp(Math.max(0,-s)*.9,1.5,sit);P.legR.knee.rotation.x=lerp(Math.max(0,s)*.9,1.5,sit);
    const type=pose.typing?Math.sin(performance.now()*.016)*.08:0;
    P.armL.top.rotation.x=lerp(-s*.6,-.55+type,sit);P.armR.top.rotation.x=lerp(s*.6,-.55-type,sit);P.armL.knee.rotation.x=lerp(-.15,-1.1,sit);P.armR.knee.rotation.x=lerp(-.15,-1.1,sit);
    if(pose.wave){P.armR.top.rotation.x=-2.6+Math.sin(performance.now()*.012)*.4;P.armR.top.rotation.z=-.3;P.armR.knee.rotation.x=-.4;}else P.armR.top.rotation.z=0;
    hips.position.y=lerp(.93+Math.abs(s)*.035,.55,sit);hips.rotation.x=sit*0;P.head.rotation.set(0,pose.look||0,0);root.rotation.y=0;
    // a gesture (social action, self action): only standing still; the limbs' other axes are reset first so a finished one never sticks
    for(const lm of[P.armL,P.armR,P.legL,P.legR]){lm.top.rotation.y=0;if(lm!==P.armR||!pose.wave)lm.top.rotation.z=0;lm.knee.rotation.y=0;lm.knee.rotation.z=0;}
    const gp=!pose.moving&&!pose.sit&&sit<.05&&(pose.gesture||null);if(gp&&gp.w>0)poseGesture(P,root,gp);};
  g.traverse(m=>{if(m.isMesh){m.castShadow=true;}});
  if(o.label){const s=labelSprite(o.label,o.labelColor||'#fff',o.sub||'',o.big?1.0:.55);s.position.y=2.25;g.add(s);g.userData.label=s;}
  return g;}

// ---------- crowd (drawn by crowdFar.js from far, crowdBodies.js near: real bodies, no block figures) ----------
const NAMES=['Marcus','Dee','Priya','Tomás','Keisha','Owen','Mei','Andre','Sofia','Jamal','Rita','Hank','Zoe','Luis','Nia','Gus','Tasha','Ravi','Ivy','Cal','June','Omar','Bea','Dre','Lena'];
const KINDS=[
 {job:'hot dog vendor',stay:true,lines:{hi:["Best dogs downtown, boss. Hungry?","Ayy, Mr. Burrus! Dog with everything?"],city:"Business is great since Empire Tower lit up that top floor every night.",tip:"Pro tip: the elevator to the penthouse is that gold door at the Empire Tower, north of the plaza."}},
 {job:'jogger',lines:{hi:["Can't stop, got my mile pace!","Morning! Watch the cars on the avenue."],city:"Best loop is the riverside promenade, over the bridge and back through the park.",tip:"The park past the bridge has a playground. Kids love the slide."}},
 {job:'office worker',lines:{hi:["Running late for a meeting. What's up?","Oh, hi! Big day downtown."],city:"I work in the glass tower. The view at lunch is unreal.",tip:"The tallest tower with the lit-up top? Folks say a whole team of AI runs it."}},
 {job:'student',lines:{hi:["Hey! Do you know a good coffee spot?","Sup. Just walking to class."],city:"I wish the rent downtown was lower. Suburbs are cheaper, past the river.",tip:"There's a footbridge in the park if you don't like the main bridge traffic."}},
 {job:'dog walker',lines:{hi:["Shh, he's shy. Hi though!","Hello! Nice day for a walk."],city:"The park is the best spot. Trees, benches, and no cars.",tip:"If you head south over the bridge there are quiet streets with houses."}},
 {job:'builder',lines:{hi:["Hard hat zone, friend. Just kidding. Hi.","Yo, careful, wet pavement."],city:"They keep building taller. My crew did half this block.",tip:"Empire Tower's penthouse is glass all round. You can see the whole city."}},
 {job:'tourist',lines:{hi:["Excuse me, where is the river?","Hello! First time here."],city:"This city is so big, it just goes on forever.",tip:"South of downtown. Cross the bridge and you're in the suburbs."}}];
// Who each person in the crowd is, for his phone's Contacts (owner, 2026-12-13: "they know who they are, like
// gender-wise"). Everything comes from the crowd's own data (index, name, job, colours), so the same person is always the
// same: crowd person i always has NAMES[i%25] and KINDS[i%7] whatever the crowd size.
const GENDER={Marcus:'male',Dee:'female',Priya:'female','Tomás':'male',Keisha:'female',Owen:'male',Mei:'female',Andre:'male',Sofia:'female',Jamal:'male',Rita:'female',Hank:'male',Zoe:'female',Luis:'male',Nia:'female',Gus:'male',Tasha:'female',Ravi:'male',Ivy:'female',Cal:'male',June:'female',Omar:'male',Bea:'female',Dre:'male',Lena:'female'};
const AGES={'hot dog vendor':[28,62],jogger:[22,45],'office worker':[24,55],student:[18,23],'dog walker':[20,60],builder:[22,58],tourist:[25,65]};
const ROLE={'police officer':'Walks the beat for the 1st Precinct.','hot dog vendor':'Runs a hot dog stand downtown near the plaza.',jogger:'Runs the riverside loop most mornings.','office worker':'Works in one of the glass towers downtown.',student:'A student who walks to class through downtown.','dog walker':'Walks dogs around the city and the park.',builder:'Construction worker on the crews building downtown.',tourist:'Visiting the city for the first time.'};
const SKIN={'#f1c8a0':'light skin','#d9a273':'tan skin','#b57a52':'brown skin','#8a5a3a':'dark brown skin','#6b4429':'deep brown skin'};
const SHIRT={'#d9473a':'red','#3a7bd9':'blue','#f2c230':'yellow','#3aa655':'green','#e07b39':'orange','#8e5ac8':'purple','#e8e8e8':'white','#222':'black','#e377a0':'pink','#4a8f8f':'teal'};
export function crowdIdentity(p,where){if(p.who)return{...p.who,met:{where:p.where||where||'the city'}};const job=p.kind.job,[lo,hi]=AGES[job]||[20,60];
  return{id:'npc:'+p.i,name:p.name,gender:GENDER[p.name]||'male',age:lo+(p.i*37)%(hi-lo+1),job,role:ROLE[job]||'',look:[SKIN[p.skin],p.shirt&&SHIRT[p.shirt]?SHIRT[p.shirt]+' top':''].filter(Boolean).join(', '),met:{where:where||'the city'},backstory:''};}
const LIE=new THREE.Euler(0,0,0,'YXZ');
const BEAT=10;
const FOLK={eastside:1,courts:1,alder:.9,press:1,stadium:.8,midtown:.7,westgate:.6,university:.8};
export class Crowd{
  constructor(scene,nav,count,mobile){this.nav=nav;this.n=count;this.far=null;
    const R=rng(99),shirts=['#d9473a','#3a7bd9','#f2c230','#3aa655','#e07b39','#8e5ac8','#e8e8e8','#222','#e377a0','#4a8f8f'],skins=['#f1c8a0','#d9a273','#b57a52','#8a5a3a','#6b4429'];this.list=[];const d=new THREE.Color();
    for(let i=0;i<count;i++){let x,z,t=0;do{x=-130+R()*260;z=-140+R()*(i%4===0?420:180);t++;}while(!nav.at(x,z)&&t<80);if(i%4===0&&R()<.6){z=100+R()*150;x=-140+R()*280;}
      if(!nav.at(x,z)){const nn=nav.nearest(x,z,40);if(nn){x=nn[0];z=nn[1];}}
      const k=KINDS[i%KINDS.length];const p={i,x,z,yaw:R()*6.28,speed:1.3+R()*.9,path:null,wait:R()*4,stay:!!k.stay,kind:k,name:NAMES[i%NAMES.length],phase:R()*6,talking:0,sx:x,sz:z};this.list.push(p);
      p.shirt=shirts[Math.floor(R()*shirts.length)];p.skin=skins[Math.floor(R()*skins.length)];}
    this.beat(nav);
    this.m=new THREE.Matrix4();this.q=new THREE.Quaternion();this.R=R;this.tmp=new THREE.Vector3();this.sc=new THREE.Vector3(1,1,1);this.e=new THREE.Euler();this.acc=0;}
  // the last of them keep to the real-look street, up and down its two pavements (owner, 2026-12-25)
  beat(nav){const L=this.list.slice(-BEAT);L.forEach((p,k)=>{if(k>=BEAT)return;const x=k%3===2?91.95:108.75+(k%2)*.75,z=-60-(k*7.3)%30,n=nav.at(x,z)?[x,z]:nav.nearest(x,z,6);if(!n)return;p.x=p.sx=n[0];p.z=p.sz=n[1];p.stay=false;p.beat=k%3===2?91.95:109.1;p.speed=1.15+(k%4)*.09;p.wait=0;});}
  pickDest(p){if(p.beat){const x=p.beat+(p.beat>100?(this.R()-.5)*1.1:0),z=p.z<-75?-56-this.R()*12:-84-this.R()*12;if(this.nav.at(x,z)){const pa=this.nav.path(p.x,p.z,x,z);if(pa&&pa.length){p.path=pa;return;}}}const R=this.R;for(let t=0;t<12;t++){const a=R()*6.28,r=15+R()*70;const x=p.x+Math.cos(a)*r,z=p.z+Math.sin(a)*r;if(this.nav.at(x,z)){const pa=this.nav.path(p.x,p.z,x,z);if(pa&&pa.length){p.path=pa;return;}}}p.wait=3;}
  update(dt,time){const n=this.nav,far=this.far;if(far)far.begin(dt);for(const p of this.list){
    // hurt (health.js): knocked down, being thrown or taken away by the ambulance = no walking. Down far from the camera they lie flat
    // here; near it main.js shows a full body doing the fall and the get-up instead (p.hidden).
    if(p.downT>0||p.fly||p.gone>0){p.path=null;const lying=p.downT>0&&!p.gone;LIE.set(lying?-Math.PI/2:0,p.yaw,0);this.q.setFromEuler(LIE);   /* yaw first, then tipped over along it */
      this.tmp.set(p.x,groundY(p.x,p.z)+(lying?.2:0),p.z);if(far&&this.inArea(p.x,p.z)&&!p.hidden&&!p.rig&&!p.gone){this.m.compose(this.tmp,this.q,this.sc);far.put(p,this.m,false,dt);}continue;}
    if(p.talking>0){p.talking-=dt;}
    else if(p.path&&p.path.length){const t=p.path[0],dx=t[0]-p.x,dz=t[1]-p.z,d=Math.hypot(dx,dz);if(d<.4)p.path.shift();else{const s=p.speed*dt;p.x+=dx/d*Math.min(s,d);p.z+=dz/d*Math.min(s,d);p.yaw=Math.atan2(dx,dz);p.phase+=dt*p.speed*3;}}
    else{p.wait-=dt;if(p.wait<=0){if(p.stay){p.wait=6;if(Math.hypot(p.x-p.sx,p.z-p.sz)>6){p.path=n.path(p.x,p.z,p.sx,p.sz);}else{p.yaw+=.6;}}else{p.wait=1+this.R()*4;this.pickDest(p);}}}
    const moving=p.path&&p.path.length&&p.talking<=0;const gp=!moving&&p.gesture?gesturePose(p.gesture):null,gw=gp?gp.w:0;
    // a social action on a crowd person (gestures.js): no limbs, so the whole body leans in, bobs, sways and drops for a knee
    const y=groundY(p.x,p.z)+(gp?((gp.bob||0)*1.5-(gp.kneel||0)*.45)*gw:0);
    this.e.set(moving?0:gp?((gp.lean||0)*.8+(gp.headPitch||0)*.15)*gw:0,p.yaw+(gp?(gp.sway||0)*gw:0),moving?0:gp?(gp.headRoll||0)*.25*gw:0);this.q.setFromEuler(this.e);this.tmp.set(p.x,y,p.z);if(far&&this.inArea(p.x,p.z)&&!p.hidden&&!p.rig){this.m.compose(this.tmp,this.q,this.sc);far.put(p,this.m,!!moving,dt);}}
    if(far)far.end();}
  // the people go where he goes (2026-12-26): in these parts of the map whoever was left far behind walks round him instead, up on the pavements, never in the
  // road and never appearing close by. Officers, the crews' men and the ones on the real-look street stay where they are
  follow(px,pz,area){const w=FOLK[area];if(!w)return;const first=this.at!==area;this.at=area;const N=this.nav,L=this.list.filter(p=>!p.police&&!p.tac&&!p.gang&&!p.crew&&!p.calling&&!p.beat&&!p.rig&&!p.hidden&&!(p.downT>0)&&!(p.gone>0)&&p.home0!==false),n=Math.round(L.length*w);let k=0;
    for(let i=0;i<n;i++){const p=L[i],d=Math.hypot(p.x-px,p.z-pz);if(d<155&&this.inArea(p.x,p.z))continue;if(!first&&++k>4)break;
      for(let t=0;t<26;t++){const a=this.R()*6.283,r=first?14+this.R()*105:78+this.R()*55,x=px+Math.cos(a)*r,z=pz+Math.sin(a)*r;if(!N.at(x,z)||!this.inArea(x,z)||this.offRoad&&!this.offRoad(x,z))continue;p.x=p.sx=x;p.z=p.sz=z;p.path=null;p.wait=this.R()*2;break;}}}
  // somebody gets out of a car (theftPlay.js): one of the people out of his sight steps out at (x, z)
  stepOut(x,z,yaw,px=x,pz=z){let p=null,bd=-1;for(const q of this.list){if(q.police||q.tac||q.gang||q.crew||q.calling||q.beat||q.rig||q.hidden||q.downT>0||q.gone>0||q.kind.job==='student')continue;const d=this.inArea(q.x,q.z)?Math.hypot(q.x-px,q.z-pz):1e4;if(d>bd){bd=d;p=q;}}
    if(!p)return null;p.x=p.sx=x;p.z=p.sz=z;p.yaw=yaw;p.path=null;p.wait=1;p.talking=0;return p;}
  // areas.js: only the people of the area he is in are drawn or can be tapped (main.js sets area + areaOf)
  inArea(x,z){return !this.areaOf||this.areaOf(x,z)===this.area;}
  nearest(x,z,r=1.8){let best=null,bd=r*r;for(const p of this.list){if(!this.inArea(p.x,p.z))continue;const d=(p.x-x)**2+(p.z-z)**2;if(d<bd){bd=d;best=p;}}return best;}
  // simple dialogue tree
  dialogue(p){const L=p.kind.lines,R=this.R;const hi=L.hi[Math.floor(R()*L.hi.length)];
    return{who:`${p.name} — ${p.kind.job}`,text:hi,options:[
      {label:"How's the city today?",text:L.city},{label:'Any tips for me?',text:L.tip},{label:'What do you do?',text:`I'm a ${p.kind.job}. Name's ${p.name}.`},{label:'Goodbye',end:true}]};}
}

// ---------- cars ----------
// The street traffic: real modelled vehicles (tools/vehicles/vehicles.py and fleet.py, Blender; no box cars, owner's rule 2), driven by the
// GTA-style simulation in traffic.js (dense around him, lights, queues, braking, turns through junctions, parked cars, buses at stops).
// Hundreds of models (owner, 2026-12-18: "i need hundreds of cars modeled and put in the game"), drawn so a tablet keeps up:
//  - a rotating pool: POOL models are on the streets at once, picked by how common their family is; every ROTATE seconds one leaves the
//    pool (its cars drive on until they leave the area) and another joins, so the streets keep changing;
//  - inside the circle round him a car is its full model, one instanced mesh per material; outside it its simpler one merged into ONE mesh with
//    the paint as a vertex attribute (one draw call per model);
//  - a model out of the pool with no car left is freed (GPU and memory).
// Every car keeps its own paint (taxis yellow, police black-and-white, ambulances white from the catalog).
const SIM_DT=.045;
// how far off him a car's own nearest side is (centre.js: the one circle)
const sideOf=(c,cam)=>{const g=VEH_GLB[c.type],s=g?g.size:[1.9,1.5,4.6];return Math.hypot(edgeOf(cam[0],cam[1],c.x,c.z,c.yaw||0,s[0],s[2]),gapY(c.y,s[1]));};
// a car out of the camera's view isn't placed or drawn (main.js sets frustum each picture); CAR_VIEW_R is generous so a car just
// outside the edge still throws its shadow into the picture and one picture of camera lag never shows a gap
const CAR_VIEW_R=14;
const VKIND={bus:'bus',taxi:'taxi',police:'police'};
const VWEIGHT={sedan:3,suv:3,taxi:2,pickup:2,van:2,police:1,bus:3};
// how common each family is on the road (fleet.py families)
const FAMW={motorbike:5,bikepark:4,compact:10,midsize:12,fullsize:6,luxury:4,coupe:4,hatch:8,wagon:3,sports:2.5,muscle:2,convertible:1.5,cruiser:1,lowrider:1,crossover:11,
  suv:11,pickup:8,minivan:4,cargovan:3,limo:.4,ambulance:.5,boxtruck:2,stepvan:1.5,taxi:7,police:2.5};
const PAINTS=['#b8322a','#1f4f99','#e6e6e6','#1a1a1c','#b8b9bc','#6c7279','#0f3b2e','#7a1420','#c9a227','#2b3f5c','#f2f0ea','#3a3a3d','#5b2a86','#e07b39','#9fb7c9','#2e2e30'];
const ROTATE=12,FREE_EVERY=5;
const hash01=k=>{let h=2166136261;for(let i=0;i<k.length;i++)h=Math.imul(h^k.charCodeAt(i),16777619);h^=h>>>16;h=Math.imul(h,2246822507);h^=h>>>13;return (h>>>0)/4294967296;};
// the far LOD's one material: vertex colours from each part's material, paint parts (aPaint 1) take the car's own colour
const farMat=(()=>{const m=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.5,metalness:.25,envMapIntensity:.8,side:THREE.DoubleSide,shadowSide:THREE.BackSide});m.name='car-far';
  m.onBeforeCompile=s=>{wheelShader(s);s.vertexShader='attribute float aPaint;\n'+s.vertexShader.replace('#include <color_vertex>',`#ifdef USE_COLOR
      vColor=vec3(1.0);vColor*=color.xyz;
      #ifdef USE_INSTANCING_COLOR
      vColor=mix(vColor,vColor*instanceColor.xyz,aPaint);
      #endif
      #ifdef USE_BATCHING
      vColor=mix(vColor,vColor*batchTint(),aPaint);
      #endif
    #endif`);};m.customProgramCacheKey=()=>'car-far';return m;})();
// one geometry from a model's parts: positions and normals baked through each part's matrix, colour per part, paint flag
function mergeFar(parts,axles,bike){const geos=[];const nm=new THREE.Matrix3(),v=new THREE.Vector3(),c=new THREE.Color();
  for(const p of parts){const g=p.geo,P=g.attributes.position,N=g.attributes.normal;if(!P)continue;const n=P.count;nm.getNormalMatrix(p.local);
    const pos=new Float32Array(n*3),nor=new Float32Array(n*3),colr=new Float32Array(n*3),paint=new Float32Array(n);
    const mat=p.mat,lamp=mat.emissive&&mat.emissiveIntensity>0&&mat.emissive.getHex()!==0;c.copy(lamp?mat.emissive:mat.color||WHITE_C);if(lamp)c.multiplyScalar(.9);
    if(/glass/i.test(mat.name))c.setRGB(.04,.05,.06);
    const isPaint=p.key==='body'?1:0;
    for(let i=0;i<n;i++){v.fromBufferAttribute(P,i).applyMatrix4(p.local);pos.set([v.x,v.y,v.z],i*3);
      if(N){v.fromBufferAttribute(N,i).applyMatrix3(nm).normalize();nor.set([v.x,v.y,v.z],i*3);}colr.set([c.r,c.g,c.b],i*3);paint[i]=isPaint;}
    const out=new THREE.BufferGeometry();out.setAttribute('position',new THREE.BufferAttribute(pos,3));out.setAttribute('normal',new THREE.BufferAttribute(nor,3));
    out.setAttribute('color',new THREE.BufferAttribute(colr,3));out.setAttribute('aPaint',new THREE.BufferAttribute(paint,1));
    tagWheels(out,new THREE.Matrix4(),axles,{name:mat.name,bike});
    out.setIndex(g.index?Array.from(g.index.array):Array.from({length:n},(_,i)=>i));geos.push(out);}
  const m=geos.length?mergeGeometries(geos,false):null;for(const g of geos)g.dispose();if(m&&!N_OK(m))m.computeVertexNormals();return m;}
const N_OK=g=>{const a=g.attributes.normal.array;for(let i=0;i<a.length;i+=97)if(a[i]||a[i+1]||a[i+2])return true;return false;};
// tail and head lamps of the full models: their glow is set per car (instance colour, red channel = how bright) — brake lights
// come on when the simulation brakes (traffic.js c.brake), tails dim and headlights glow at night (night(k), main.js)
const LAMP={lamp_tail:'brake',lamp_head:'headlamp'},GLOW=new THREE.Color(),LAMPMATS=new Map();
function lampMat(src){if(LAMPMATS.has(src))return LAMPMATS.get(src);const m=src.clone();m.emissiveIntensity=src.name==='lamp_tail'?14:6;
  m.onBeforeCompile=sh=>{sh.fragmentShader=sh.fragmentShader.replace('#include <color_fragment>','').replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
    #if defined(USE_INSTANCING_COLOR)||defined(USE_COLOR)
    totalEmissiveRadiance*=vColor.r;
    #endif`);};m.customProgramCacheKey=()=>'carlamp';LAMPMATS.set(src,m);return m;}
const CAR_BOX=[2.6,2.4,7];
// what of a motorbike's model is its rider: hidden once he has been knocked off it (riders.js)
export const RIDER=/^(rider|helmet|visor)/;
const NONE=[],SHOWN2=['near','far'];
export class Cars{
  constructor(scene,count,mobile){this.group=new THREE.Group();this.group.name='traffic';this.group.userData.areaShared=true;scene.add(this.group);
    this.body=this.lights=this.group;this.glow=new CarGlow(this.group);this.shadows=SHADOWS;this.nightK=0;this.cap=mobile?140:260;this.R=rng(77);
    this.all=Object.entries(VEH_GLB).map(([id,g])=>{const fam=g.family;const fw=fam&&FAMW[fam]!=null?FAMW[fam]:null;
      const nFam=fam?Object.values(VEH_GLB).filter(x=>x.family===fam).length:1;
      return {id,len:g.size[2],kind:VKIND[id]||(fam==='taxi'?'taxi':fam==='police'?'police':fam==='motorbike'?'bike':fam==='bikepark'?'bikepark':(fam==='stepvan'||fam==='cargovan'||fam==='boxtruck')?'delivery':'car'),family:fam||id,
        weight:fw!=null?fw/nFam:(VWEIGHT[id]||1)*(Object.values(VEH_GLB).some(x=>x.family)?.15:1)};});
    this.POOL=Math.min(this.all.length,mobile?16:28);
    this.sim=new Traffic(NET,{rng:rng(5),types:[],max:count,radius:mobile?170:230,allow:(x,z)=>!this.areaOf||this.areaOf(x,z)===this.area});this.sim.hwOf=c=>c.hwT===c.type?c.hwV:(c.hwT=c.type,c.hwV=this.size(c).hw);
    this.types={};this.pool=[];this.fillPool();this.tRot=0;this.tFree=0;this.swaps=0;this.freed=0;
    this.T=new THREE.Matrix4();this.q=new THREE.Quaternion();this.p=new THREE.Vector3();this.cs=new THREE.Sphere();this.frustum=null;this.sc=new THREE.Vector3(1,1,1);this.e=new THREE.Euler();this.cam=null;this.paused=false;}
  get cars(){return this.sim.cars.concat(this.sim.parked);}
  // ---- the pool
  drawOne(exclude){const cand=this.all.filter(t=>!exclude.has(t.id)),w=cand.map(t=>t.weight*carMix(this.area,t));let x=this.R()*w.reduce((a,b)=>a+b,0);   // the cars of this part of town (carPlaces.js)
    for(let i=0;i<cand.length;i++)if((x-=w[i])<0)return cand[i];return cand[0];}
  // another part of town, other cars: the whole pool is drawn again (behind the loading screen), the old models are let go as usual
  areaPool(){if(this.poolArea===this.area)return;const first=this.poolArea===undefined;this.poolArea=this.area;if(first&&!this.area)return;this.pool=[];this.fillPool();}
  fillPool(){const have=new Set(this.pool.map(t=>t.id));
    for(const must of ['bus'])if(VEH_GLB[must]&&!have.has(must)){const t=this.all.find(t=>t.id===must);this.pool.push(t);have.add(must);}
    if(!this.pool.some(t=>t.kind==='bike')){const b=this.all.filter(t=>t.kind==='bike'&&!have.has(t.id));if(b.length){const w=b.map(t=>carMix(this.area,t));let x=this.R()*w.reduce((a,c)=>a+c,0),t=b.find((q,i)=>(x-=w[i])<0)||b[0];this.pool.push(t);have.add(t.id);}}   // always some motorbikes
    if(!this.pool.some(t=>t.kind==='bikepark')){const b=this.all.filter(t=>t.kind==='bikepark'&&!have.has(t.id));if(b.length){const w=b.map(t=>carMix(this.area,t));let x=this.R()*w.reduce((a,c)=>a+c,0),t=b.find((q,i)=>(x-=w[i])<0)||b[0];this.pool.push(t);have.add(t.id);}}
    while(this.pool.length<this.POOL){const t=this.drawOne(have);if(!t)break;this.pool.push(t);have.add(t.id);}
    this.syncPool();}
  syncPool(){for(const t of this.pool)if(!this.types[t.id]){this.types[t.id]={};this.build(t.id,'far');}
    this.sim.setTypes(this.pool.map(t=>({...t,weight:t.id==='bus'?2:Math.sqrt(t.weight*carMix(this.area,t))})));}
  // the graphics were taken away and given back: the far cars, whose points only the chip had, are read in again
  reload(){for(const [t,d] of Object.entries(this.types))if(d.far){for(const m of d.far){m.removeFromParent();m.dispose();m.geometry.userData.dead=true;m.geometry.dispose();}d.far=d.farP=null;this.build(t,'far');}}
  rotate(){const out=this.pool.filter(t=>t.id!=='bus');if(!out.length||this.all.length<=this.POOL)return;
    const gone=out[Math.floor(this.R()*out.length)];this.pool=this.pool.filter(t=>t!==gone);
    const t=this.drawOne(new Set([...this.pool.map(t=>t.id),gone.id]));if(t)this.pool.push(t);this.swaps++;this.syncPool();}
  // the police (patrol.js): a patrol car of the fleet, its model made ready, sent to a place
  callIn(x,z,o,fam='police'){const L=this.all.filter(t=>[].concat(fam).includes(t.family));if(!L.length)return null;const have=L.filter(t=>this.types[t.id]),t=have.length?have[Math.floor(this.R()*have.length)]:L[Math.floor(this.R()*L.length)];if(!this.types[t.id]){this.types[t.id]={};this.build(t.id,'far');}return this.sim.send(t,x,z,o);}
  freeUnused(){const inPool=new Set(this.pool.map(t=>t.id));
    // parked cars hold their model while he stays put: past a few extra models, parked cars of retired models that are out of view
    // (well outside the circle) take a pooled model instead, so the retired one can be freed; close ones never change in front of him
    const extra=Object.keys(this.types).filter(id=>!inPool.has(id));
    if(extra.length>4){const swap=this.pool.filter(t=>t.id!=='bus'&&t.kind!=='police');const cam=this.cam;
      for(const c of this.sim.parked){if(inPool.has(c.type)||!swap.length)continue;if(cam&&Math.hypot(c.x-cam[0],c.z-cam[1])<CIRCLE+10)continue;
        c.type=swap[Math.floor(hash01(c.id)*swap.length)%swap.length].id;c.pal=null;}}
    // moving cars of retired models stay out on the streets for minutes now: far from him (out of the full-model range) they take
    // a pooled model of the same kind and near the same length, so the swap is never seen and the retired model can be freed
    if(extra.length>2){const cam=this.cam;
      for(const c of this.sim.cars){if(inPool.has(c.type)||c.kind==='bus'||c.kind==='police')continue;if(cam&&Math.hypot(c.x-cam[0],c.z-cam[1])<CIRCLE+10)continue;
        const like=this.pool.filter(t=>t.kind===c.kind&&Math.abs(t.len-c.len)<.5);if(!like.length)continue;
        const t=like[Math.floor(hash01(c.id)*like.length)%like.length];c.type=t.id;c.len=t.len;c.pal=null;}}
    const used=new Set(this.cars.map(c=>c.type));
    for(const [id,d] of Object.entries(this.types)){if(inPool.has(id)||used.has(id))continue;
      stay(d);for(const k of ['near','far','nearWait'])if(d[k])for(const m of d[k]){m.removeFromParent();m.dispose();if(k==='far'){m.geometry.userData.dead=true;m.geometry.dispose();}}d.nearWait=null;
      const gl=VEH_GLB[id];if(gl){if(d.nearP)unloadParts(gl.url);unloadParts(simpler(gl));}delete this.types[id];this.freed++;}}
  build(t,kind){const d=this.types[t],gl=VEH_GLB[t];if(!d||!gl||d[kind+'P'])return;const cap=this.cap;
    d[kind+'P']=(kind==='near'?full(()=>this.nearestOf(t),()=>loadParts(gl.url)):loadParts(simpler(gl))).then(parts=>{if(this.types[t]!==d)return;if(!parts){d.nearP=null;return;}
      if(kind!=='near'){const geo=mergeFar(parts,gl.axles,/bike/.test(gl.family));if(!geo)return;const roll=rollAttr(geo,cap);unloadParts(simpler(gl));   // merged: the file's own geometry isn't needed
        const m=new THREE.InstancedMesh(geo,farMat,cap);m.count=0;m.castShadow=this.shadows;m.receiveShadow=true;m.userData.paint='body';m.userData.local=new THREE.Matrix4();
        m.userData.roll=roll;m.userData.mgGo=true;m.userData.areaShared=true;m.name=`car-${t}-${kind}`;m.frustumCulled=false;m.instanceColor=new THREE.InstancedBufferAttribute(new Float32Array(cap*3).fill(1),3);
        this.group.add(m);d[kind]=[m];return;}
      // the close-up model's shaders are built in the background first (this.warm, main.js) and the car keeps its far model until
      // they're ready: building them on first sight froze the picture for a moment on a phone (owner, 2026-12-19: "still laggy")
      const ms=d.nearWait=parts.map(p=>{const lamp=LAMP[p.mat.name];if(!/^(glass|lens)/.test(p.mat.name)){p.mat.side=THREE.DoubleSide;p.mat.shadowSide=THREE.BackSide;}if(p.mat.name==='paint_body'&&t!=='r_eldora')darkInside(p.mat);const turns=isWheelMat(p.mat.name)&&tagWheels(p.geo,p.local,gl.axles,{name:p.mat.name,bike:/bike/.test(gl.family)})>0;
        const m=new THREE.InstancedMesh(p.geo,lamp?lampMat(p.mat):rsLight(turns?wheelMat(p.mat):p.key==='body'?wearMat(p.mat,t,gl.axles,p.local):p.mat),cap);if(turns)m.userData.roll=rollAttr(p.geo,cap);m.count=0;
        m.castShadow=this.shadows&&!lamp;m.receiveShadow=true;m.userData.paint=lamp||p.key;m.userData.local=p.local;m.userData.rider=RIDER.test(p.mat.name);m.userData.areaShared=true;m.name=`car-${t}-near-${p.mat.name}`;
        m.frustumCulled=false;m.instanceColor=new THREE.InstancedBufferAttribute(new Float32Array(cap*3).fill(1),3);this.group.add(m);return m;});
      d.parts=parts;{const h=lensAt(parts,'lamp_head'),q=lensAt(parts,'lamp_tail');d.lens={...(h&&{hx:h.x,hy:h.y,hz:h.z}),...(q&&{tx:q.x,ty:q.y,tz:q.z})};}const show=()=>{if(this.types[t]===d&&d.nearWait===ms){d.near=ms;d.nearWait=null;}};
      if(this.warm)Promise.resolve(this.warm(ms)).then(show,show);else show();}).catch(e=>console.warn('vehicle model',t,kind,e&&e.message));}
  nearestOf(t){let m=Infinity;if(this.cam)for(const c of this.cars)if(c.type===t){const e=sideOf(c,this.cam);if(e<m)m=e;}return m;}
  // the last car of this kind has left the circle: its full model leaves memory
  freeNear(t,d){if(this.types[t]!==d||!d.near)return;for(const m of d.near){m.removeFromParent();m.dispose();}d.near=null;d.nearP=null;d.parts=null;unloadParts(VEH_GLB[t].url);}
  // is a car here drawn? His own area's, the open road between places (nobody's area) and anything close by over a border: what isn't drawn can't be hit (c.ghost)
  shows(x,z,cam){if(this.seeR<Infinity&&cam&&Math.hypot(x-cam[0],z-cam[1])>this.seeR)return false;if(!this.areaOf)return true;const a=this.areaOf(x,z);return !a||a===this.area||!!cam&&!APART.has(a)&&!APART.has(this.area)&&Math.hypot(x-cam[0],z-cam[1])<120;}
  // camera position (main.js, every quarter second): traffic is kept full around it; full models near, LODs far
  view(cx,cz){this.cam=[cx,cz];this.sim.setFocus(cx,cz);}
  // the close-up parts of a model already loaded (wrecks.js draws a dented car from them)
  nearParts(t){const d=this.types[t];return d&&d.near&&d.parts||null;}
  size(c){const g=VEH_GLB[c.type],s=g?g.size:[1.9,1.5,4.6],k=c.type==='bus'?7:g&&/bike/.test(g.family)?.25:/truck|stepvan|ambulance/.test(g&&g.family||'')?2.6:1;const bike=k===.25;return {hl:s[2]/2-(bike?.06:.08),hw:bike?(s[0]>1?.5:.26):s[0]/2*.86,m:k,cut:bike?.1:.34};}   // the catalogue's width is mirror to mirror; the body is narrower
  pal(c){if(!c.pal){const gl=VEH_GLB[c.type];c.pal={body:new THREE.Color(gl&&gl.tint||PAINTS[Math.floor(c.paint*PAINTS.length)%PAINTS.length]),acc:new THREE.Color('#f4f4f2')};}return c.pal;}
  // The traffic thinks some 22 times a second, not on every picture, and is drawn moving evenly from one place to the next in between (2026-12-27, the lag: 300 drivers deciding was the
  // dearest thing in a downtown picture). c.x, c.z, c.yaw are always where a car is seen; a car somebody else moved (a crash) stays where they put it.
  drive(dt){const S=this.sim;this.lag=(this.lag||0)+dt;
    if(this.lag>=SIM_DT){for(const c of S.cars){const w=c._w;if(w&&w.on&&c.x===w.x&&c.z===w.z){c.x=w.bx;c.z=w.bz;c.yaw=w.byaw;}}   // back to their real places, then a step
      for(const c of S.cars){const w=c._w||(c._w={on:false});if(!w.on||w.x===undefined){w.x=c.x;w.z=c.z;w.yaw=c.yaw;}w.ax=w.x;w.az=w.z;w.ayaw=w.yaw;}
      S.step(this.lag);this.span=this.lag;this.lag=0;
      for(const c of S.cars){const w=c._w||(c._w={});w.bx=c.x;w.bz=c.z;w.byaw=c.yaw;w.on=w.ax!==undefined&&Math.abs(w.bx-w.ax)+Math.abs(w.bz-w.az)<6;}}
    const k=Math.min(1,(this.lag+dt)/(this.span||SIM_DT));   // full way there just before the next step
    for(const c of S.cars){const w=c._w;if(!w||!w.on)continue;if(this.lag&&(c.x!==w.x||c.z!==w.z)){w.on=false;w.x=undefined;continue;}
      const t=Math.atan2(Math.sin(w.byaw-w.ayaw),Math.cos(w.byaw-w.ayaw));c.x=w.x=w.ax+(w.bx-w.ax)*k;c.z=w.z=w.az+(w.bz-w.az)*k;c.yaw=w.yaw=w.ayaw+t*k;}}
  update(dt){if(!this.paused){if(dt)this.drive(dt);this.tRot+=dt;this.tFree+=dt;
      this.areaPool();if(this.tRot>ROTATE){this.tRot=0;this.rotate();}if(this.tFree>FREE_EVERY){this.tFree=0;this.freeUnused();}}
    const cam=this.cam,all=this.cars;const by=this._by||(this._by=new Map()),tmp=this._tmp||(this._tmp=[]);for(const L of by.values())L.length=0;   // the lists are kept from picture to picture (2026-12-27, the hitches)
    if(this.wrecks){tmp.length=0;for(let i=0;i<all.length;i++){const c=all[i];if((c.dmg||c.opens)&&c.near&&c.m&&this.types[c.type])tmp.push(c);}this.wrecks.update(tmp,cam,this.nightK,(this.sim.time*1.6)%1<.5);}
    this.turn=(this.turn||0)+1;for(let i=0;i<all.length;i++){const c=all[i],far=!c.wreckOn&&c.m&&this.frustum;if(far){c.shown=this.shows(c.x,c.z,cam);if(!c.shown||!this.frustum.intersectsSphere(this.cs.set(this.p.set(c.x,(c.gy||0)+1,c.z),CAR_VIEW_R+2))){   // out of the picture: nothing more to work out
        c.vis=false;const T=this.types[c.type]||(this.types[c.type]={});if(!T.farP)this.build(c.type,'far');if(cam&&(c.near=c.shown&&inCircle(sideOf(c,cam),c.near))){T.hot=this.turn;this.build(c.type,'near');}waited(c,c.near,!!T.near,'car',c.type);c.ghost=!c.shown||!(T.near||T.far);continue;}}
      if(!c.m)c.m=new THREE.Matrix4();const ln=c.lean||0;this.e.set(0,c.yaw,ln,'YXZ');this.q.setFromEuler(this.e);this.p.set(c.x,(c.gy=groundY(c.x,c.z))+.02+Math.sin(Math.abs(ln))*.26,c.z);c.m.compose(this.p,this.q,this.sc);
      if(!c.parked)rollCar(c,(VEH_GLB[c.type]||{}).axles,dt);
      c.shown=this.shows(c.x,c.z,cam);c.vis=c.shown&&(!this.frustum||this.frustum.intersectsSphere(this.cs.set(this.p.set(c.x,this.p.y+1,c.z),CAR_VIEW_R)));
      if(!this.types[c.type]){this.types[c.type]={};this.build(c.type,'far');}
      {const T=this.types[c.type];if(cam&&(c.near=c.shown&&inCircle(sideOf(c,cam),c.near))){T.hot=this.turn;this.build(c.type,'near');}waited(c,c.near,!!T.near,'car',c.type);c.ghost=!c.shown||!(c.wreckOn||T.near||T.far);}
      if(c.vis&&!c.wreckOn){let L=by.get(c.type);if(!L)by.set(c.type,L=[]);L.push(c);}}
    tmp.length=0;for(let i=0;i<all.length;i++){const c=all[i];if(c.vis&&!c.wreckOn&&!c.ghost)tmp.push(c);}
    this.glow.update(tmp,cam,this.nightK,c=>this.size(c),t=>this.types[t]&&this.types[t].lens,(this.sim.time*1.6)%1<.5);
    for(const t in this.types){const d=this.types[t],mine=by.get(t)||NONE,nearOk=!!d.near,S=d.sets||(d.sets={near:[],far:[]}),cap=this.cap;S.near.length=S.far.length=0;if(d.hot===this.turn)stay(d);else if(nearOk)leave(d,()=>this.freeNear(t,d));
      for(let i=0;i<mine.length;i++){const c=mine[i];if(nearOk&&c.near){if(S.near.length<cap)S.near.push(c);continue;}if(S.far.length<cap)S.far.push(c);}
      for(let q=0;q<2;q++){const kind=SHOWN2[q],ms=d[kind];if(!ms)continue;const list1=S[kind],bare=list1.some(c=>c.down)?list1.filter(c=>!c.down):list1;
        for(let w=0;w<ms.length;w++){const m=ms[w],list=m.userData.rider?bare:list1;if(!list.length&&!m.count&&!m.visible)continue;if(kind!=='near'&&this.shadows&&!w)sunFirst(list1,CAR_BOX,ms);const key=m.userData.paint,L=m.userData.local;m.count=list.length;
          if(key==='brake'||key==='headlamp'){const nt=this.nightK,blink=(this.sim.time*1.6)%1<.5,lv=key==='brake'?c=>GLOW.setScalar(c.brake||(c.hazard&&blink)?1:.06+nt*.3):()=>GLOW.setScalar(.02+nt*.9);
            list.forEach((c,i)=>{m.setMatrixAt(i,this.T.multiplyMatrices(c.m,L));m.setColorAt(i,lv(c));});}
          else list.forEach((c,i)=>{m.setMatrixAt(i,this.T.multiplyMatrices(c.m,L));const P=this.pal(c);m.setColorAt(i,key&&P[key]?P[key]:WHITE_C);});
          const ro=m.userData.roll;if(ro){list.forEach((c,i)=>ro.setXY(i,c.roll||0,c.steer||0));ro.needsUpdate=true;}
          if(m.instanceColor)m.instanceColor.needsUpdate=true;m.instanceMatrix.needsUpdate=true;m.visible=list.length>0;}}}}
  stats(){const o={sim:this.sim.stats(),models:Object.keys(VEH_GLB).length,pool:this.pool.map(t=>t.id),loaded:Object.keys(this.types).length,swaps:this.swaps,freed:this.freed,
      onStreet:new Set(this.cars.map(c=>c.type)).size,drawCalls:0};
    for(const [t,d] of Object.entries(this.types)){o[t]={near:d.near?d.near[0]&&d.near[0].count:'-',far:d.far?d.far[0]&&d.far[0].count:'-'};
      for(const k of ['near','far'])if(d[k])o.drawCalls+=d[k].filter(m=>m.visible&&m.count>0).length;}
    return o;}
}
