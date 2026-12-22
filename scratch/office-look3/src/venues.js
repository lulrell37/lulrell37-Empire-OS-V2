// The public buildings he can walk into (owner, 2026-12-22: the world plan's precinct, hospital, schools…). The outside of each is a Blender
// model (tools/city/civic.py) standing on its own lot, drawn by fronts.js; the inside is a floor plan (venuePlans.js) built when somebody
// goes in and taken down once they have left, like the neighbours' houses (neighbors.js): one at a time, off the map at VN.
import * as THREE from 'three';import {surface} from './pbr.js';
import {buildInterior} from './interior.js';import {place,forget} from './estateProps.js';import {scope} from './stream.js';
import {VENUE_PLANS} from './venuePlans.js';
import {VENUES,venue,venueAt} from './venueSites.js';
import {HOME_AREA} from './areas.js';
export const VN={ox:2700,oz:2000};
const LAMPS=9;
export class Venues{
  constructor(h){this.h=h;this.open=null;this.lamps=[];const slot=new THREE.Group();h.amen.groups['home:vn']=slot;h.scene.add(slot);}
  // the entrances he can tap
  doors(){if(this._d)return this._d;const nav=this.h.world.nav;return this._d=VENUES.map(v=>{const [x,z]=venueAt(v,...v.door),[gx,gz]=venueAt(v,...v.go),n=nav.nearest(gx,gz,8)||[gx,gz],w=v.size[0]/2;
    return {k:'venue',id:v.id,name:v.name,x,z,r:3.4,go:n,box:[x-w,0,z-w,x+w,v.size[1],z+w]};});}
  build(id){if(this.open&&this.open.id===id)return this.open.home;this.close();const v=venue(id);HOME_AREA.vn=v.area;const plan=VENUE_PLANS[id](),{scene,homes,amen}=this.h,lamps=this.lamps,X=x=>VN.ox+x,Z=z=>VN.oz+z;let home=null,uses=[];
    const door=this.doors().find(d=>d.id===id);
    const drop=scope(()=>{home=buildInterior(scene,plan,{...VN,area:v.area,exit:{x:door.go[0],z:door.go[1],yaw:v.yaw}});
      plan.floors.forEach((f,i)=>{const F=home.floors[i];for(const b of f.blocks)F.nav.block(X(b[0]),Z(b[1]),X(b[2]),Z(b[3]),0);for(const t of f.items)place(F.furniture,t.key,X(t.x),F.y+t.y,Z(t.z),t.yaw,t.fit);});
      uses=plan.floors.flatMap((f,fi)=>f.uses.map(u=>({k:'use',use:u.use,name:u.label,x:X(u.x),z:Z(u.z),r:1.4,go:[X(u.go[0]),Z(u.go[1])],area:'home:vn',floor:fi,box:[X(u.box[0]),u.box[1],Z(u.box[2]),X(u.box[3]),u.box[4],Z(u.box[5])]})));});
    amen.spots.push(...uses);
    // a fixed number of lamps for every building and floor (a different number makes every material compile again): they go to the biggest rooms
    for(const f of home.floors){for(const l of f.lights)l.removeFromParent();f.lights=[];}home.lights=[];
    while(lamps.length<LAMPS)lamps.push(new THREE.PointLight(0xfff0dc,0,10,1.6));const lg=new THREE.Group();lg.name='vn-lamps';for(const l of lamps)lg.add(l);home.root.add(lg);
    const area=r=>(r.x1-r.x0)*(r.z1-r.z0),aim=()=>{const f=home.floors[home.viewFloor],R=f.rooms.filter(r=>!r.void&&r.lamp!==false).sort((a,b)=>area(b)-area(a));
      lamps.forEach((l,i)=>{const r=R[i];if(!r){l.intensity=0;return;}const w=r.x1-r.x0,d=r.z1-r.z0;l.intensity=(r.lamp||(w*d>30?13:8))*.45;l.distance=Math.max(4.5,Math.max(w,d)*1.6);l.position.set(VN.ox+(r.x0+r.x1)/2,f.y+f.h-.35,VN.oz+(r.z0+r.z1)/2);});};
    const r0=home.refresh;home.refresh=function(){const f=r0.call(home);aim();return f;};
    home.root.add(outside(VN.ox,VN.oz,Math.max(...plan.floors[0].rooms.map(r=>r.z1)),plan.apron));home.title=v.title;home.venue=id;homes.vn=home;home.refresh();
    const at=c=>({x:X(c.x),z:Z(c.z),floor:c.floor||0}),cells=(plan.cells||[]).map(at),beds=(plan.beds||[]).map(at),birth=plan.birth?at(plan.birth):null;this.open={id,home,plan,drop,uses,cells,beds,birth,gone:0};return home;}
  update(dt){const O=this.open;if(!O)return;const {P}=this.h;if(P.mode==='home'&&P.home==='vn'){O.gone=0;return;}if((O.gone+=dt)>2.5)this.close();}
  // where a save should put him: outside the entrance (the inside only exists while he's in it)
  outside(){const e=this.open&&this.open.home.exit;return e?{mode:'city',x:e.x,z:e.z,yaw:e.yaw,home:'tarell',floor:0}:null;}
  close(){const O=this.open;if(!O)return;this.open=null;const {amen,homes,scene}=this.h;O.drop();for(const u of O.uses){const i=amen.spots.indexOf(u);if(i>=0)amen.spots.splice(i,1);}
    for(const f of O.home.floors){forget(f.furniture);f.furniture.removeFromParent();}for(const l of this.lamps)l.removeFromParent();
    O.home.root.traverse(o=>{if(o.isMesh)o.geometry.dispose();});scene.remove(O.home.root);if(homes.vn===O.home)delete homes.vn;}
}
// what the windows look out on: the paved forecourt, the street in front and lawn at the back
function outside(ox,oz,zf=8.5,apron=false){const g=new THREE.Group();g.name='outside';const sheet=(name,x0,z0,x1,z1,y,tile,color)=>{const W=x1-x0,D=z1-z0,geo=new THREE.PlaneGeometry(W,D);geo.rotateX(-Math.PI/2);const uv=geo.attributes.uv;for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)*W/tile,uv.getY(i)*D/tile);
    const m=new THREE.Mesh(geo,surface(name,color?{vertexColors:false,color}:{vertexColors:false}));m.position.set(ox+(x0+x1)/2,y,oz+(z0+z1)/2);m.receiveShadow=true;g.add(m);};
  const q=zf-8.5;if(apron){sheet('concrete',-190,-90,190,-20.4,-3.75,7,0x8d8b86);sheet('asphalt',-300,-150,300,-112,-3.74,7);sheet('lawn',-600,-520,600,-90,-3.8,5);sheet('lawn',-130,-19,130,zf,-.36,3);}else sheet('lawn',-50,-45,50,zf,-.36,3);sheet('paving',-50,zf,50,15+q,-.34,1.6);sheet('asphalt',-50,15+q,50,27+q,-.42,4);sheet('paving',-50,27+q,50,32+q,-.34,1.6);sheet('lawn',-50,32+q,50,52+q,-.36,3);return g;}
