// The public buildings he can walk into (owner, 2026-12-22: the world plan's precinct, hospital, schools…). The outside of each is a Blender
// model (tools/city/civic.py) standing on its own lot, drawn by fronts.js; the inside is a floor plan (venuePlans.js) built when somebody
// goes in and taken down once they have left, like the neighbours' houses (neighbors.js): one at a time, off the map at VN.
import * as THREE from 'three';import {surface} from './pbr.js';
import {buildInterior,FILL} from './interior.js';import {place,stand,forget} from './estateProps.js';import {scope,register} from './stream.js';
import {VENUE_PLANS} from './venuePlans.js';
import {VENUES,venue,venueAt} from './venueSites.js';
import {HOME_AREA} from './areas.js';
import {ESC,escY} from './mallIn.js';import {buildLiveHome} from './dionHome.js';import {half} from './stephIn.js';
export const VN={ox:2700,oz:2000};
const LAMPS=9;
export class Venues{
  constructor(h){this.h=h;this.open=null;this.lamps=[];const slot=new THREE.Group();h.amen.groups['home:vn']=slot;h.scene.add(slot);}
  // the entrances he can tap
  doors(){if(this._d)return this._d;const nav=this.h.world.nav;return this._d=VENUES.map(v=>{const [x,z]=venueAt(v,...v.door),[gx,gz]=venueAt(v,...v.go),n=nav.nearest(gx,gz,8)||[gx,gz],w=v.size[0]/2;
    return {k:'venue',id:v.id,name:v.name,x,z,r:3.4,go:n,box:[x-w,0,z-w,x+w,v.size[1],z+w]};});}
  build(id){if(this.open&&this.open.id===id)return this.open.home;this.close();const v=venue(id);HOME_AREA.vn=v.area;if(v.live)return this.buildLive(id,v);const plan=VENUE_PLANS[id](),{scene,homes,amen}=this.h,lamps=this.lamps,X=x=>VN.ox+x,Z=z=>VN.oz+z;let home=null,uses=[];
    const door=this.doors().find(d=>d.id===id);
    const drop=scope(()=>{home=buildInterior(scene,plan,{...VN,area:v.area,exit:{x:door.go[0],z:door.go[1],yaw:v.yaw}});
      plan.floors.forEach((f,i)=>{const F=home.floors[i];for(const b of f.blocks)F.nav.block(X(b[0]),Z(b[1]),X(b[2]),Z(b[3]),0);for(const t of f.items)place(F.furniture,t.key,X(t.x),F.y+t.y,Z(t.z),t.yaw,t.fit);
        for(const t of f.over||[])place(F.ceil,t.key,X(t.x),F.y+f.h+(t.y||0),Z(t.z),t.yaw||0);} );
      uses=plan.floors.flatMap((f,fi)=>f.uses.map(u=>({k:'use',use:u.use,car:u.car,item:u.item,lane:u.lane,name:u.label,x:X(u.x),z:Z(u.z),r:1.4,go:[X(u.go[0]),Z(u.go[1])],area:'home:vn',floor:fi,box:[X(u.box[0]),u.box[1],Z(u.box[2]),X(u.box[3]),u.box[4],Z(u.box[5])]})));});
    amen.spots.push(...uses);const moving=plan.escalators?escalators(home,X(0),home.floors[0].y,Z(0)):plan.moves?plan.moves(home,X,Z,stand):null;
    // a fixed number of lamps for every building and floor (a different number makes every material compile again): they go to the biggest rooms
    for(const f of home.floors){for(const l of f.lights)l.removeFromParent();f.lights=[];}home.lights=[];
    while(lamps.length<LAMPS)lamps.push(new THREE.PointLight(0xfff0dc,0,10,1.6));const lg=new THREE.Group();lg.name='vn-lamps';for(const l of lamps)lg.add(l);home.root.add(lg);
    const area=r=>(r.x1-r.x0)*(r.z1-r.z0),aim=()=>{const f=home.floors[home.viewFloor],PL=plan.floors[home.viewFloor].lamps;
      // a big dark room says where its light falls (plan.floors[].lamps: [x, height, z, strength, reach, colour]); the rest go to the biggest rooms as ever
      if(PL){lamps.forEach((l,i)=>{const q=PL[i];if(!q){l.intensity=0;return;}l.position.set(VN.ox+q[0],f.y+q[1],VN.oz+q[2]);l.intensity=q[3]*FILL;l.distance=q[4];l.color.set(q[5]);});return;}for(const l of lamps)l.color.set(0xfff0dc);const R=f.rooms.filter(r=>!r.void&&r.lamp!==false).sort((a,b)=>area(b)-area(a));
      lamps.forEach((l,i)=>{const r=R[i];if(!r){l.intensity=0;return;}const w=r.x1-r.x0,d=r.z1-r.z0;l.intensity=(r.lamp||(w*d>30?13:8))*.45*FILL;l.distance=Math.max(4.5,Math.max(w,d)*1.6);l.position.set(VN.ox+(r.x0+r.x1)/2,f.y+(r.ch||f.h)-.35,VN.oz+(r.z0+r.z1)/2);});};
    const r0=home.refresh;home.refresh=function(){const f=r0.call(home);aim();return f;};
    home.root.add(outside(VN.ox,VN.oz,Math.max(...plan.floors[0].rooms.map(r=>r.z1)),plan.apron));home.title=v.title;home.venue=id;homes.vn=home;home.refresh();
    // its floors and grounds get their photos now (the start set was registered long ago) and give them back when it comes down
    const photos=scope(()=>register(home.root));
    const at=c=>({x:X(c.x),z:Z(c.z),floor:c.floor||0}),cells=(plan.cells||[]).map(at),beds=(plan.beds||[]).map(at),birth=plan.birth?at(plan.birth):null;this.open={id,home,moving,plan,drop,photos,uses,cells,beds,birth,gone:0};return home;}
  // a building that stands open to its own ground (v.live; the country club): the rooms go up inside the real one, turned as it is (a half turn), and through the
  // glass is the place itself. v.shell = the models that step aside while he's in; the porch, the terrace and the garden stay
  buildLive(id,v){const {scene,homes,amen}=this.h,plan=half({bed:[0,0,0,0,0,null],spots:{},...VENUE_PLANS[id]()}),door=this.doors().find(d=>d.id===id),X=x=>v.x+x,Z=z=>v.z+z;delete plan.bed;delete plan.bedBox;let home=null;
    const drop=scope(()=>{home=buildLiveHome(scene,plan,{ox:v.x,oz:v.z,y0:v.y,area:v.area,exit:{x:door.go[0],z:door.go[1],yaw:v.yaw},yaw:v.yaw+Math.PI,lid:v.lid||[v.lot[2],v.lot[3]],lids:1});});
    home.onView=inside=>{if(this.h.shell)this.h.shell(v.shell||[],inside);};home.title=v.title;home.venue=id;homes.vn=home;const photos=scope(()=>register(home.root));
    const uses=plan.floors.flatMap((f,fi)=>f.uses.map(u=>({k:'use',use:u.use,car:u.car,item:u.item,lane:u.lane,name:u.label,x:X(u.x),z:Z(u.z),r:1.4,go:[X(u.go[0]),Z(u.go[1])],area:'home:vn',floor:fi,box:[X(u.box[0]),u.box[1],Z(u.box[2]),X(u.box[3]),u.box[4],Z(u.box[5])]})));amen.spots.push(...uses);
    this.open={id,home,moving:dt=>home.tick(dt),plan,drop,photos,uses,cells:[],beds:[],birth:null,gone:0,live:true};return home;}
  update(dt){const O=this.open;if(!O)return;if(O.moving)O.moving(dt);const {P}=this.h;if(P.mode==='home'&&P.home==='vn'){O.gone=0;return;}if((O.gone+=dt)>2.5)this.close();}
  // where a save should put him: outside the entrance (the inside only exists while he's in it)
  outside(){const e=this.open&&this.open.home.exit;return e?{mode:'city',x:e.x,z:e.z,yaw:e.yaw,home:'tarell',floor:0}:null;}
  close(){const O=this.open;if(!O)return;this.open=null;const {amen,homes,scene}=this.h;if(O.live){O.home.inside(false);O.home.empty();}O.photos();O.drop();for(const u of O.uses){const i=amen.spots.indexOf(u);if(i>=0)amen.spots.splice(i,1);}
    for(const f of O.home.floors){forget(f.furniture);forget(f.ceil);f.furniture.removeFromParent();}if(!O.live)for(const l of this.lamps)l.removeFromParent();
    O.home.root.traverse(o=>{if(o.isMesh)o.geometry.dispose();});scene.remove(O.home.root);if(homes.vn===O.home)delete homes.vn;}
}
// what the windows look out on: the paved forecourt, the street in front and lawn at the back
function outside(ox,oz,zf=8.5,apron=false){const g=new THREE.Group();g.name='outside';const sheet=(name,x0,z0,x1,z1,y,tile,color)=>{const W=x1-x0,D=z1-z0,geo=new THREE.PlaneGeometry(W,D);geo.rotateX(-Math.PI/2);const uv=geo.attributes.uv;for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)*W/tile,uv.getY(i)*D/tile);
    const m=new THREE.Mesh(geo,surface(name,color?{vertexColors:false,color}:{vertexColors:false}));m.position.set(ox+(x0+x1)/2,y,oz+(z0+z1)/2);m.receiveShadow=true;g.add(m);};
  const q=zf-8.5;if(apron){sheet('concrete',-190,-90,190,-20.4,-3.75,7,0x8d8b86);sheet('asphalt',-300,-150,300,-112,-3.74,7);sheet('lawn',-600,-520,600,-90,-3.8,5);sheet('lawn',-130,-19,130,zf,-.36,3);}else sheet('lawn',-50,-45,50,zf,-.36,3);sheet('paving',-50,zf,50,15+q,-.34,1.6);sheet('asphalt',-50,15+q,50,27+q,-.42,4);sheet('paving',-50,27+q,50,32+q,-.34,1.6);sheet('lawn',-50,32+q,50,52+q,-.36,3);return g;}

// the escalators' steps: cleated treads with their curved risers, going round for ever (mallIn.js ESC, escY; the body is tools/interiors b_escalator)
function escalators(home,ox,y,oz){const p=.4,q0=-1.24,span=ESC.run-2*q0,n=Math.floor(span/p),pitch=span/n,w=ESC.w/2-.006,P=[],N=[],I=[];
  const strip=(a,b,nx,ny,nz)=>{const k=P.length/3;P.push(...a[0],...a[1],...b[1],...b[0]);for(let i=0;i<4;i++)N.push(nx,ny,nz);I.push(k,k+1,k+2,k,k+2,k+3);};
  // the tread's cleats: thirty ridges running the way it travels (x across, y up, z toward the foot)
  const c=30,cw=2*w/c;for(let i=0;i<c;i++){const x=-w+i*cw,m=x+cw*.55,e=x+cw;strip([[x,0,p/2],[m,0,p/2]],[[x,0,-p/2],[m,0,-p/2]],0,1,0);strip([[m,-.011,p/2],[e,-.011,p/2]],[[m,-.011,-p/2],[e,-.011,-p/2]],0,1,0);
    strip([[m,0,p/2],[m,-.011,p/2]],[[m,0,-p/2],[m,-.011,-p/2]],1,0,0);strip([[e,-.011,p/2],[e,0,p/2]],[[e,-.011,-p/2],[e,0,-p/2]],-1,0,0);
    // the riser under its front edge, bowed, cleated to mesh with the step below
    for(let j=0;j<5;j++){const f=t=>[-.30*t,p/2-.05*t*t],[y0,z0]=f(j/5),[y1,z1]=f((j+1)/5),l=Math.hypot(y1-y0,z1-z0);for(const [a,b,d] of [[x,m,0],[m,e,.011]])strip([[a,y1,z1-d],[b,y1,z1-d]],[[a,y0,z0-d],[b,y0,z0-d]],0,(z1-z0)/l,(y0-y1)/l);}}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(N,3));g.setIndex(I);
  const mat=new THREE.MeshStandardMaterial({color:'#8d9297',metalness:.75,roughness:.42,side:THREE.DoubleSide}),edge=new THREE.MeshStandardMaterial({color:'#e2a616',roughness:.5}),eg=new THREE.PlaneGeometry(2*w,.022).rotateX(-Math.PI/2).translate(0,.0012,p/2-.012);
  const sets=ESC.at.map(e=>[new THREE.InstancedMesh(g,mat,n),new THREE.InstancedMesh(eg,edge,n)].map(m=>{m.name='escalator-steps';m.frustumCulled=false;m.receiveShadow=true;home.floors[0].furniture.parent.add(m);return m;})),M=new THREE.Matrix4();let t=0;
  const run=dt=>{t=(t+dt*.5)%pitch;ESC.at.forEach((e,i)=>{for(let k=0;k<n;k++){const q=q0+k*pitch+(e.up?t:pitch-t);M.makeTranslation(ox+e.x,y+escY(q)+.004,oz+ESC.z-q);for(const m of sets[i])m.setMatrixAt(k,M);}for(const m of sets[i])m.instanceMatrix.needsUpdate=true;});};run(0);return run;}
