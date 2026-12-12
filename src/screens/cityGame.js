// The playable layer of the Empire City (Mr. Burrus, 2026-12-11): the places beyond the city (Wayne Manor over the Batcave,
// Latveria, Abraham's chapel, Jackie's studio, Stephanie and Malaysia's mansion over the BIG underground lab, Dion's
// mansion, and Mr. Burrus's small place), a river with a road bridge, a park, the people living in them,
// and the player: Mr. Burrus (or Dion) who walks the streets, talks to whoever he passes and rides the elevator in the tower.
// Real CC0 models only (Kenney kits, Quaternius people); pure three.js, no canvas / DOM textures, so it runs in expo-gl.
// Logic (paths, relationships, family, money) lives in src/game/*, tested in Node.
import*as THREE from 'three';
import{PLACES,placeById}from '../game/places';
import{path as roadPath}from '../game/cityPath';
import{WORLD_PEOPLE}from '../game/roster';
import{getPersona,PERSONA_GENDER}from '../personas/personas';
import{kitClone}from './kitCity';
import{createOfficeCharacter,preloadOfficeModel,preloadBodyModel}from './command/officeCharacter';

// ---- people ------------------------------------------------------------------------------------------------------
// Every person is a real rigged human (Quaternius Universal Base Characters, CC0, the same bodies and outfits as the
// office: officeCharacter.js + officeOutfits.js), walking and standing with the Universal Animation Library's clips.
// No block figures anywhere. A person with no photo-based outfit keeps the plain painted body.
const FEMALE=new Set(['elisa','dina','malaysia','resident1','resident2','resident3','resident4','cloneBlue','cloneGreen','muse1','jackie']);
const HEIGHT={burrus:1.82,dion:1.85,elisa:1.68,dina:1.68,diondre:1.62,dino:0.95,malaysia:1.7,spock:1.83,alien:1.6,batman:1.9,doom:1.85,abraham:1.78};
const rc=id=>{try{return getPersona(id).color;}catch{return '#888888';}};
export function preloadPeople(){return Promise.all([preloadOfficeModel(),preloadBodyModel('quaterniusMale'),preloadBodyModel('quaterniusFemale')]);}
export function makeFigure(id){
  const lookId=id==='jackie'?'muse1':id;
  const body=(FEMALE.has(id)||PERSONA_GENDER[lookId]==='f')?'quaterniusFemale':'quaterniusMale';
  const ch=createOfficeCharacter({persona:{id:lookId,color:rc(lookId)},bodyModel:body});
  const g=new THREE.Group();
  ch.group.rotation.y=ch.forwardOffset;g.add(ch.group);
  g.scale.setScalar((HEIGHT[id]||1.72)/1.78);
  let last=null,was=null;
  g.userData={char:ch,
    pose:(t,moving)=>{const dt=last==null?0:Math.min(0.1,Math.max(0,t-last));last=t;if(moving!==was){was=moving;ch.setMoving(!!moving);}ch.update(dt);}};
  return g;
}

// ---- places ------------------------------------------------------------------------------------------------------
// The estates are built from the Kenney Castle Kit (Wayne Manor, Latveria, the chapel), City Kit Suburban (the mansions,
// his small place) and City Kit Commercial (the studio), placed the same way the city is. Nothing is a box.
export function buildWorldExtras(scenes,night=false){
  const g=new THREE.Group();g.name='worldExtras';
  const mats=new Map();
  const put=(name,x,z,ry=0,s=3,y=0)=>{const c=kitClone(scenes,name,x,y,z,ry,s,mats,night);if(c)g.add(c);return c;};
  const tower=(x,z,s,mids=2,roof='tower-square-top-roof-high')=>{ // a stacked square tower: base, mids, roof
    let y=0;const unit=1*s;
    put('tower-square-base',x,z,0,s,y);y+=unit*1.0;
    for(let i=0;i<mids;i++){put(i%2?'tower-square-mid':'tower-square-mid-windows',x,z,0,s,y);y+=unit*1.0;}
    put(roof,x,z,0,s,y);return y;};
  const wallRun=(x0,z0,x1,z1,s=3)=>{const L=Math.hypot(x1-x0,z1-z0),n=Math.max(1,Math.round(L/s)),ang=Math.atan2(x1-x0,z1-z0)-Math.PI/2;
    for(let i=0;i<n;i++){const t=(i+0.5)/n;put('wall',x0+(x1-x0)*t,z0+(z1-z0)*t,ang,s);}};
  const lawn=(x,z,w,d,col=0x4f8a46)=>{const m=new THREE.Mesh(new THREE.PlaneGeometry(w,d).rotateX(-Math.PI/2),new THREE.MeshStandardMaterial({color:night?0x1c2e1c:col,roughness:1}));m.position.set(x,0.03,z);g.add(m);};
  const P=id=>placeById(id).at;
  // Wayne Manor: a long gothic house of three stone towers joined by walls, a gate in front
  {const[x,z]=P('wayne');lawn(x,z,30,24,0x3f6f3f);
    tower(x,z,3.4,3);tower(x-9,z,3,2,'tower-square-top-roof');tower(x+9,z-1,3,4);
    wallRun(x-7.5,z+1,x-2.2,z+1,3);wallRun(x+2.2,z+1,x+7.5,z+1,3);
    put('gate',x,z+8,0,3.2);wallRun(x-12,z+8,x-2.6,z+8,3);wallRun(x+2.6,z+8,x+12,z+8,3);
    put('flag-wide',x+9,z-1,0,3,14.5);}
  // Latveria: four corner towers, curtain walls, a gate, the keep, green banners
  {const[x,z]=P('latveria');lawn(x,z,32,28,0x4a5a44);
    for(const[sx,sz]of[[-12,10],[12,10],[-12,-10],[12,-10]]){let y=0;const s=3;put('tower-hexagon-base',x+sx,z+sz,0,s,y);y+=s;put('tower-hexagon-mid',x+sx,z+sz,0,s,y);y+=s;put('tower-hexagon-roof',x+sx,z+sz,0,s,y);}
    wallRun(x-10.5,z+10,x-2.4,z+10,3);wallRun(x+2.4,z+10,x+10.5,z+10,3);put('gate',x,z+10,0,3.2);
    wallRun(x-10.5,z-10,x+10.5,z-10,3);wallRun(x-12,z+8.5,x-12,z-8.5,3);wallRun(x+12,z+8.5,x+12,z-8.5,3);
    tower(x,z,4.6,3);put('flag-banner-long',x-3,z+4,0,3,9);put('flag-banner-long',x+3,z+4,0,3,9);}
  // Abraham's chapel: one stone tower with a high roof, a door, a small yard wall
  {const[x,z]=P('chapel');lawn(x,z,15,15,0x6f9a58);tower(x,z,3.4,2);put('door',x,z+1.8,0,3.4);put('rocks-small',x+5,z+4,0,3);put('rocks-small',x-5,z+4,2,3);}
  // Jackie's studio: a modern commercial block
  {const[x,z]=P('studio');lawn(x,z,14,12,0x7a9a6a);put('building-k',x,z,Math.PI,3.6);}
  // the mansions and his own small place come from the suburban and commercial kits
  {const[x,z]=P('mansion');lawn(x,z,26,22,0x5c8f4e);put('building-type-o',x,z,0,6.2);put('fence',x-8,z+8,0,3);put('fence',x+8,z+8,0,3);}
  {const[x,z]=P('dionMansion');lawn(x,z,30,24,0x5c8f4e);put('building-type-m',x,z,Math.PI,7);put('fence',x-9,z+9,0,3);put('fence',x+9,z+9,0,3);}
  {const[x,z]=P('box');lawn(x,z,8,8,0x80a070);put('building-d',x,z,Math.PI/2,2.2);}
  // a river on the south side with a real road bridge on the tower avenue (road tiles on bridge pillars)
  const rv=new THREE.Mesh(new THREE.PlaneGeometry(260,10).rotateX(-Math.PI/2),new THREE.MeshStandardMaterial({color:night?0x14283c:0x3b86b8,roughness:0.15,metalness:0.2,transparent:true,opacity:0.92}));
  rv.position.set(0,0.05,46);rv.name='river';g.add(rv);
  for(let z=40;z<=52;z+=3){put('road-straight-barrier',0,z,Math.PI/2,3,0.35);}
  for(const z of[42,50])put('bridge-pillar',0,z,0,3,0);
  // the park: lawn, real trees
  lawn(-6,-40,22,16,0x4f8f4a);
  const trng=(()=>{let s=5;return()=>{s=(s*16807)%2147483647;return s/2147483647;};})();
  for(let i=0;i<22;i++)put(i%3?'tree-large':'tree-small',-16+trng()*20,-46+trng()*12,trng()*6.28,3.2);
  return g;
}

// ---- interiors under the ground: the Batcave under Wayne Manor and the BIG laboratory under the mansion ---------------
// Built from the castle kit (cave: stone walls and rocks) and the office's Poly Haven props (lab: desks, laptops, lamps).
export const UNDER_Y=-60;
export function buildUnderground(scenes,props,night=false){
  const g=new THREE.Group();g.name='underground';g.position.y=UNDER_Y;g.visible=false;
  const mats=new Map();
  const put=(name,x,z,ry=0,s=3,y=0,list=scenes)=>{const c=kitClone(list,name,x,y,z,ry,s,mats,night);if(c)g.add(c);return c;};
  const floor=(x,z,w,d,col)=>{const m=new THREE.Mesh(new THREE.PlaneGeometry(w,d).rotateX(-Math.PI/2),new THREE.MeshStandardMaterial({color:col,roughness:0.6}));m.position.set(x,0,z);g.add(m);};
  const lab=placeById('lab').at,cave=placeById('batcave').at;
  {const[x,z]=lab;floor(x,z,46,34,0xcfd8e0);
    for(let i=-7;i<=7;i++){put('wall',x+i*3,z-17,0,3);put('wall',x+i*3,z+17,Math.PI,3);}
    for(let i=-5;i<=5;i++){put('wall',x-23,z+i*3,Math.PI/2,3);put('wall',x+23,z+i*3,-Math.PI/2,3);}
    const desks=[],bot=new THREE.Group();
    if(props&&props.desk)for(let i=-3;i<=3;i++){const d=(props.desk.clone?props.desk.clone(true):props.desk());if(d){d.position.set(x+i*5.5,0,z-13);g.add(d);}const l=(props.laptop&&(props.laptop.clone?props.laptop.clone(true):props.laptop()));if(l){l.position.set(x+i*5.5,0.8,z-13);g.add(l);}}
    for(const[px,col]of[[-8,0x3a8bff],[8,0x3adf6a]]){const pod=new THREE.Mesh(new THREE.CylinderGeometry(2,2,6,24),new THREE.MeshStandardMaterial({color:col,transparent:true,opacity:0.3,emissive:col,emissiveIntensity:0.5}));pod.position.set(x+px,3,z+2);g.add(pod);}
    const pl=new THREE.PointLight(0xcfe8ff,1.6,60);pl.position.set(x,8,z);g.add(pl);
    const b=new THREE.Mesh(new THREE.CapsuleGeometry(0.35,0.7,6,12),new THREE.MeshStandardMaterial({color:0xff6fae,roughness:0.4}));b.position.set(x+15,0.9,z);bot.add(b);g.add(bot);g.userData.bot=bot;}
  {const[x,z]=cave;floor(x,z,34,28,0x23242c);
    for(let i=-5;i<=5;i++){put('wall',x+i*3.2,z-14,0,3.2);}
    for(let i=-4;i<=4;i++){put('wall',x-17,z+i*3.2,Math.PI/2,3.2);put('wall',x+17,z+i*3.2,-Math.PI/2,3.2);}
    for(const[rx,rz]of[[-12,8],[13,-6],[-4,10],[8,9]])put('rocks-large',x+rx,z+rz,rx,2.6);
    const pl=new THREE.PointLight(0x4ab0ff,2,50);pl.position.set(x,6,z-8);g.add(pl);}
  return g;
}

// ---- the game -----------------------------------------------------------------------------------------------------
export const TOWER={door:[0,22.5],at:[0,25]};
export class CityGame{
  // people are real rigged humans, so their models load first; the places and the city never wait on it failing
  static async create(parent,onState,scenes,props,night){try{await preloadPeople();}catch(e){console.warn('CITY: people models failed to load',e?.message||e);throw e;}return new CityGame(parent,onState,scenes,props,night);}
  constructor(parent,onState,scenes,props,night){
    this.parent=parent;this.onState=onState;this.t=0;this.acc=0;
    this.extras=buildWorldExtras(scenes,night);parent.add(this.extras);
    this.under=buildUnderground(scenes,props,night);parent.add(this.under);
    this.who='burrus';this.mode='city';this.elevator=null;
    this.people=[];this.figs={};
    this.player=makeFigure('burrus');parent.add(this.player);
    this.me={x:PLACES.find(p=>p.id==='box').door[0],z:PLACES.find(p=>p.id==='box').door[1],yaw:Math.PI/2,path:null,speed:4.2,moving:false,onArrive:null};
    this.player.position.set(this.me.x,0,this.me.z);
    this._spawnPeople();
  }
  setPlaying(id){ // switch between Mr. Burrus and Dion; each starts from their own front door
    this.who=id==='dion'?'dion':'burrus';
    const old=this.player;this.parent.remove(old);
    this.player=makeFigure(this.who);this.parent.add(this.player);
    const home=PLACES.find(p=>p.id===(this.who==='dion'?'dionMansion':'box'));
    this.me.x=home.door[0];this.me.z=home.door[1];this.me.path=null;this.player.position.set(this.me.x,this.mode==='city'?0:UNDER_Y,this.me.z);
    this.mode='city';this.under.visible=false;
  }
  _spawnPeople(){
    const at=(id)=>{const p=PLACES.find(q=>q.owners.includes(id));return p?{x:p.door?p.door[0]:p.at[0],z:p.door?p.door[1]:p.at[1]}:{x:0,z:0};};
    for(const w of WORLD_PEOPLE){
      if(w.id==='burrus'||(w.id==='dion'&&false))continue;
      const home=w.id==='spock'||w.id==='alien'||w.id==='cloneBlue'||w.id==='cloneGreen';
      const fig=makeFigure(w.id);const underground=home;
      const base=at(w.persona||w.id);const o={id:w.id,name:w.name,x:base.x+(Math.random()-0.5)*3,z:base.z+(Math.random()-0.5)*3,fig,under:underground,roam:/^resident/.test(w.id),wait:Math.random()*4,path:null,home:w.home};
      if(underground){const lab=placeById('lab').at;const idx=['spock','alien','cloneBlue','cloneGreen'].indexOf(w.id);o.x=lab[0]-10+idx*6;o.z=lab[1]-6+Math.random()*4;}
      fig.position.set(o.x,underground?UNDER_Y:0,o.z);this.parent.add(fig);this.people.push(o);this.figs[w.id]=o;
    }
    for(const id of['batman','doom','abraham']){ // persona residents outside the office
      const home=PLACES.find(p=>p.owners.includes(id));if(!home)continue;
      const fig=makeFigure(id);const o={id,name:getPersona(id).name,persona:id,x:home.door[0],z:home.door[1]+1.6,fig,under:false,roam:false,wait:0,path:null,home:home.id};
      fig.position.set(o.x,0,o.z);this.parent.add(fig);this.people.push(o);this.figs[id]=o;}
  }
  // ---- control
  walkTo(x,z,onArrive){
    const from={x:this.me.x,z:this.me.z};
    this.me.path=this.mode==='city'?roadPath(from,{x,z}):[{x,z}];this.me.onArrive=onArrive||null;
  }
  walkToDoor(placeId,onArrive){const p=placeById(placeId);if(p&&p.door)this.walkTo(p.door[0],p.door[1],onArrive);}
  nearest(r=3.2){
    let best=null,bd=r;
    for(const p of this.people){if((p.under?'under':'city')!==(this.mode==='city'?'city':'under'))continue;const d=Math.hypot(p.x-this.me.x,p.z-this.me.z);if(d<bd){bd=d;best=p;}}
    return best;
  }
  nearDoor(r=3.4){
    if(this.mode!=='city')return null;
    if(Math.hypot(this.me.x-TOWER.door[0],this.me.z-TOWER.door[1])<r)return{kind:'elevator',id:'tower',name:'The Empire tower — elevator up'};
    for(const p of PLACES){if(!p.door||p.id==='tower')continue;if(Math.hypot(this.me.x-p.door[0],this.me.z-p.door[1])<r)return{kind:'place',id:p.id,name:p.name,under:p.under};}
    return null;
  }
  goUnder(placeId){ // the hatch / lift: Wayne Manor down to the Batcave, the mansion down to the lab
    const lab=placeId==='mansion';const dest=placeById(lab?'lab':'batcave').at;
    this.mode=lab?'lab':'cave';this.under.visible=true;this.me.x=dest[0]+(lab?-14:-8);this.me.z=dest[1]+(lab?6:6);this.me.path=null;
    for(const p of this.people)p.fig.visible=p.under?lab:(p.id==='batman'&&!lab?false:p.fig.visible);
  }
  goUp(){const id=this.mode==='lab'?'mansion':'wayne';const p=placeById(id);this.mode='city';this.under.visible=false;this.me.x=p.door[0]+2;this.me.z=p.door[1]+2;this.me.path=null;for(const q of this.people)q.fig.visible=true;}
  update(dt){
    this.t+=dt;const me=this.me;
    const y0=this.mode==='city'?0:UNDER_Y;
    if(me.path&&me.path.length){
      const t=me.path[0],dx=t.x-me.x,dz=t.z-me.z,d=Math.hypot(dx,dz);
      if(d<0.15){me.path.shift();if(!me.path.length){me.path=null;const f=me.onArrive;me.onArrive=null;f&&f();}}
      else{const s=Math.min(me.speed*dt,d);me.x+=dx/d*s;me.z+=dz/d*s;me.yaw=Math.atan2(dx,dz);me.moving=true;}
    }else me.moving=false;
    this.player.position.set(me.x,y0,me.z);this.player.rotation.y=me.yaw;this.player.userData.pose(this.t,me.moving);
    // everybody else: residents stroll the streets, the rest stand near their door, turning to face him when he is close
    for(const p of this.people){
      const f=p.fig;
      if(p.roam){
        if(p.path&&p.path.length){const t=p.path[0],dx=t.x-p.x,dz=t.z-p.z,d=Math.hypot(dx,dz);if(d<0.2)p.path.shift();else{const s=Math.min(1.5*dt,d);p.x+=dx/d*s;p.z+=dz/d*s;f.rotation.y=Math.atan2(dx,dz);}f.userData.pose(this.t,true,0.7);}
        else{p.wait-=dt;f.userData.pose(this.t,false);if(p.wait<=0){p.wait=3+Math.random()*6;const R=[-18,-9,0,9,18];p.path=roadPath({x:p.x,z:p.z},{x:R[Math.floor(Math.random()*R.length)]+(Math.random()<0.5?1.2:-1.2),z:R[Math.floor(Math.random()*R.length)]});}}
      }else{
        f.userData.pose(this.t,false);
        const d=Math.hypot(me.x-p.x,me.z-p.z);if(d<8)f.rotation.y=Math.atan2(me.x-p.x,me.z-p.z);
      }
      f.position.set(p.x,p.under?UNDER_Y:0,p.z);
    }
    const b=this.under.userData.bot;if(b)b.position.y=Math.abs(Math.sin(this.t*0.4))*8; // the pink robot rides between the floors
    this.acc+=dt;
    if(this.acc>0.2){this.acc=0;const n=this.nearest(),dr=this.nearDoor();this.onState&&this.onState({x:me.x,z:me.z,mode:this.mode,who:this.who,talker:n&&{id:n.id,name:n.name,persona:n.persona},door:dr});}
  }
  dispose(){this.parent.remove(this.extras,this.under,this.player);for(const p of this.people)this.parent.remove(p.fig);}
}
