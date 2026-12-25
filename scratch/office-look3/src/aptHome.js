// The four city apartments as homes he can be in (aptPlans.js): the lobby off the street and the apartment high up in the same building, inside the real one
// (tools/city/apts.py). One at a time, like the public buildings (venues.js): built when somebody goes in, taken down a little after they have left, so four homes
// cost nothing while he is out in the city.
import * as THREE from 'three';
import {buildLiveHome} from './dionHome.js';
import {APT_PLANS} from './aptPlans.js';
import {APTS,APT_IDS,HX,HZ} from './aptSites.js';
import {forget} from './estateProps.js';
import {scope,register} from './stream.js';
import {HOME_AREA} from './areas.js';
import {LAND_Y} from './roadmesh.js';
const YAW={n:Math.PI,s:0,e:Math.PI/2,w:-Math.PI/2};
export class Apartments{
  // h: {scene,homes,amen,P,shell(model ids, away)}
  constructor(h){this.h=h;this.open=null;for(const id of APT_IDS){HOME_AREA[id]='city';const g=new THREE.Group();h.amen.groups['home:'+id]=g;h.scene.add(g);}}
  // where he stands outside the street door, his back to it
  out(id){const A=APTS[id];return {x:A.x+A.door,z:A.z+HZ+2.4,yaw:0};}
  doors(){return this._d||(this._d=APT_IDS.map(id=>{const A=APTS[id],x=A.x+A.door,z=A.z+HZ;return {k:'apt',id,name:A.name,x,z,r:3.2,go:[x,z+1.9],box:[x-1.6,0,z-.4,x+1.6,3.6,z+.6]};}));}
  build(id){if(this.open&&this.open.id===id){this.open.gone=0;return this.open.home;}this.close();
    const {scene,homes,amen}=this.h,A=APTS[id],plan=APT_PLANS[id](),short=id.slice(4),X=x=>A.x+x,Z=z=>A.z+z;let home=null;
    const drop=scope(()=>{home=buildLiveHome(scene,plan,{ox:A.x,oz:A.z,y0:LAND_Y+.045,area:'city',exit:this.out(id),yaw:Math.PI,lid:[2*HX,2*HZ],lids:2});});
    home.building=A.name;home.liftYaw=YAW[A.lift[2]];
    // in the lobby the whole building steps aside; up in the apartment only its own storey and the crown
    home.onView=(inside,f)=>{this.h.shell([`ap_${short}_top`],inside);this.h.shell([`ap_${short}_base`,`ap_${short}_shaft`],inside&&f===0);};
    homes[id]=home;const photos=scope(()=>register(home.root));
    const uses=plan.floors.flatMap((f,fi)=>f.uses.filter(u=>!(u.use==='bed'&&home.bed&&fi===home.bed.floor&&Math.hypot(X(u.x)-home.bed.x,Z(u.z)-home.bed.z)<1.6)).map(u=>({k:'use',use:u.use,name:u.label,x:X(u.x),z:Z(u.z),r:1.4,go:[X(u.go[0]),Z(u.go[1])],area:'home:'+id,floor:fi,
      box:[X(u.box[0]),u.box[1],Z(u.box[2]),X(u.box[3]),u.box[4],Z(u.box[5])]})));amen.spots.push(...uses);
    this.open={id,home,drop,photos,uses,gone:0};return home;}
  update(dt){const O=this.open;if(!O)return;O.home.tick(dt);const {P}=this.h;if(P.mode==='home'&&P.home===O.id){O.gone=0;return;}if((O.gone+=dt)>2.5)this.close();}
  close(){const O=this.open;if(!O)return;this.open=null;const {amen,homes,scene}=this.h;O.home.inside(false);O.home.empty();O.photos();O.drop();
    for(const u of O.uses){const i=amen.spots.indexOf(u);if(i>=0)amen.spots.splice(i,1);}
    for(const f of O.home.floors){forget(f.furniture);forget(f.ceil);f.furniture.removeFromParent();}
    O.home.root.traverse(o=>{if(o.isMesh)o.geometry.dispose();});scene.remove(O.home.root);if(homes[O.id]===O.home)delete homes[O.id];}
}
