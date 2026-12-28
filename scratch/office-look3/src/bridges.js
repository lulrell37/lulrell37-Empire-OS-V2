// The river crossings: Miami causeway bridges modelled in Blender (tools/city/bridge.py) — the four-lane causeway on Empire Avenue
// and the deco footbridge west of it. One model each, full detail inside the circle round him, the simpler one outside (levels.js); they are in Empire City's
// area (the river is its south edge). Their deck is the curve world.js bridgeY walks and drives on. The lanterns glow at night.
import {isDrawn} from './areas.js';
import * as THREE from 'three';
import {BRIDGE_GLB} from './bridgeCatalog.js';
import {loadParts,unloadParts} from './homeModels.js';import {full,nearest,leave,stay,simpler,waited} from './levels.js';import {near as inside} from './centre.js';
import {SHADOWS} from './quality.js';
import {BRIDGES,BRIDGE_SPAN} from './world.js';

const MID=(BRIDGE_SPAN.z0+BRIDGE_SPAN.z1)/2;

export class Bridges{
  constructor(scene){this.group=new THREE.Group();this.group.name='bridges';this.group.userData.areaShared=true;scene.add(this.group);
    this.list=BRIDGES.filter(b=>BRIDGE_GLB[b.model]).map(b=>({...b,z:MID,near:null,far:null,nearP:null,farP:null,kind:null}));
    this.glow=new Set();this.k=0;this.area=null;this.areaOf=null;this.cam=null;}
  setArea(a){this.area=a;this.apply();}
  view(x,z){this.cam=[x,z];this.apply();}
  load(b,kind){const key=kind+'P';if(b[key])return;const gl=BRIDGE_GLB[b.model];
    b[key]=(kind==='near'?full(()=>nearest([b],gl),()=>loadParts(gl.url)):loadParts(simpler(gl))).then(parts=>{if(!parts){b.nearP=null;return;}const g=new THREE.Group();g.name=`bridge-${b.model}-${kind}`;
        const a=gl.anchors.origin||[0,0,0];g.position.set(b.x-a[0],-a[1],b.z-a[2]);
        for(const p of parts){if(/lamp_glow/.test(p.mat.name)){this.glow.add(p.mat);p.mat.toneMapped=false;}
          const m=new THREE.Mesh(p.geo,p.mat);m.matrixAutoUpdate=false;m.matrix.copy(p.local);m.castShadow=SHADOWS&&!/lamp_glow/.test(p.mat.name);m.receiveShadow=true;g.add(m);}
        g.visible=false;this.group.add(g);b[kind]=g;this.night(this.k);this.apply();})
      .catch(e=>console.warn('bridge model',b.model,kind,e&&e.message));}
  gone(b,k){if(!b[k])return;b[k].removeFromParent();b[k]=null;b[k+'P']=null;const g=BRIDGE_GLB[b.model];unloadParts(k==='near'?g.url:simpler(g));}
  apply(){for(const b of this.list){const here=!this.areaOf||!this.area||isDrawn('suburbs')||isDrawn(this.areaOf(b.x,b.z-10));   // both banks see them
      const gl=BRIDGE_GLB[b.model],near=here&&this.cam&&inside(b,gl,this.cam[0],this.cam[1]);waited(b,near,!!b.near,'bridge',b.model);
      if(here){this.load(b,'far');if(near){stay(b);this.load(b,'near');}else if(b.near)leave(b,()=>{this.gone(b,'near');this.apply();});}
      const kind=!here?null:near&&b.near?'near':b.far?'far':b.near?'near':null;b.kind=kind;
      if(!here)for(const k of ['near','far'])this.gone(b,k);   // out of sight, out of memory
      if(b.near)b.near.visible=kind==='near';if(b.far)b.far.visible=kind==='far';}}
  night(k){this.k=k;for(const m of this.glow)m.emissiveIntensity=.12+k*2.4;}
  stats(){return this.list.map(b=>({model:b.model,x:b.x,kind:b.kind,near:!!b.near,far:!!b.far}));}
}
