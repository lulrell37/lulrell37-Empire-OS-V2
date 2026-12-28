// The marina on the river's north bank, east of the Empire Avenue bridge (Miami look): floating docks with finger piers and
// pilings, and boats tied up along them, all Blender models (tools/city/marine.py). Every model is instanced, full detail
// inside the circle round him, its simpler version outside (levels.js). Boats ride the water: each one bobs, pitches
// and rolls a little on its own slow swell (the docks float too, much less).
import {isDrawn} from './areas.js';
import {sunFirst,sunStamp} from './shadowCull.js';import * as THREE from 'three';
import {levels,simpler,freeGone,full,nearest,letGo,keep} from './levels.js';
import {MARINE_GLB} from './marineCatalog.js';
import {loadParts} from './homeModels.js';
import {SHADOWS} from './quality.js';
import {RIVER,MARINA} from './world.js';

const WATER_Y=-.02;
// a seeded random so the marina is the same every visit
function rng(s){return()=>{s=(s*1664525+1013904223)>>>0;return s/4294967296;};}

export function marinaLayout(){
  const R=rng(911),items=[],add=(id,x,y,z,yaw,o={})=>items.push({id,x,y,z,yaw,bob:o.bob??1,ph:R()*6.28,sp:.7+R()*.5});
  if(!MARINE_GLB.dock_main)return items;
  const bank=RIVER.z0,x0=MARINA.x0,x1=MARINA.x1;
  const dockZ=bank+1.25,dockY=WATER_Y-.17;
  // the river is 16 m wide, so boats lie alongside (side-tie, the way river marinas do it): the main dock runs along the bank in
  // 12 m floats on pilings, boats tied along its river face bow upstream, jet skis in the gaps; the channel beyond stays open
  for(let x=x0+6;x+6<=x1;x+=12.2){add('dock_main',x,dockY,dockZ,0,{bob:.15});
    for(const px of [x-6,x+6])add('piling',px,WATER_Y,dockZ+1.45,0,{bob:0});add('piling',x,WATER_Y,bank+.35,0,{bob:0});}
  const face=dockZ+1.2+.35,fleet=['motor_yacht','bowrider','center_console','sailboat','jet_ski','center_console','motor_yacht','bowrider','sailboat','jet_ski','center_console','bowrider'];
  let x=x0+2,k=0;while(true){const id=fleet[k++%fleet.length],d=MARINE_GLB[id];if(!d)continue;const L=d.length||d.size[2];if(x+L>x1)break;
    add(id,x+L/2,WATER_Y,face+d.size[0]/2,-Math.PI/2);x+=L+2+R()*2.5;}
  return items;}

export class Marina{
  constructor(scene,{areaOf=null}={}){this.group=new THREE.Group();this.group.name='marina';this.group.userData.areaShared=true;scene.add(this.group);
    this.areaOf=areaOf;this.area=null;this.items={};this.models={};this.cam=null;this.dirty=true;this.t=0;this.live=[];
    for(const it of marinaLayout())(this.items[it.id]||(this.items[it.id]=[])).push(it);
    for(const id of Object.keys(this.items))this.models[id]={near:null,far:null};
    this.M=new THREE.Matrix4();this.Q=new THREE.Quaternion();this.E=new THREE.Euler();this.P=new THREE.Vector3();this.S=new THREE.Vector3(1,1,1);this.T=new THREE.Matrix4();}
  // the graphics were taken away and given back: every model is read in again (merge.js, restored)
  reload(){for(const [id,d] of Object.entries(this.models))for(const k of ['near','far'])letGo(d,MARINE_GLB[id],k);this.dirty=true;}
  counts(){const o={};for(const [k,v] of Object.entries(this.items))o[k]=v.length;return o;}
  view(x,z){if(!this.cam||Math.hypot(x-this.cam[0],z-this.cam[1])>1||this.sunN!==sunStamp()){this.sunN=sunStamp();this.cam=[x,z];this.dirty=true;}}
  setArea(a){this.area=a;this.dirty=true;if(a)freeGone(this.items,this.models,MARINE_GLB,it=>!this.areaOf||isDrawn(this.areaOf(it.x,it.z)));}
  build(id,kind){const d=this.models[id],gl=MARINE_GLB[id];if(!d||!gl||d[kind+'P'])return;const cap=this.items[id].length;
    d[kind+'P']=(kind==='near'?full(()=>nearest(this.items[id],gl),()=>loadParts(gl.url)):loadParts(simpler(gl))).then(parts=>{if(!parts){d.nearP=null;this.dirty=true;return;}d[kind]=parts.map(p=>{
        if(/windscreen/.test(p.mat.name)){p.mat.transparent=true;p.mat.opacity=.45;p.mat.depthWrite=false;}
        const m=new THREE.InstancedMesh(p.geo,p.mat,cap);m.count=0;m.castShadow=SHADOWS;m.receiveShadow=true;m.frustumCulled=false;
        m.userData.local=p.local;m.userData.mgGo=true;m.name=`marina-${id}-${kind}-${p.mat.name}`;this.group.add(m);return m;});this.dirty=true;})
      .catch(e=>console.warn('marina model',id,kind,e&&e.message));}
  pose(it,t){const b=it.bob,w=t*it.sp+it.ph;this.E.set(Math.sin(w*.8)*.012*b,it.yaw,Math.sin(w*.63+1)*.02*b);this.Q.setFromEuler(this.E);
    this.P.set(it.x,it.y+Math.sin(w)*.05*b,it.z);return this.M.compose(this.P,this.Q,this.S);}
  update(dt=0){this.t+=dt;const cam=this.cam;
    if(this.dirty){this.dirty=false;this.live.length=0;
      for(const [id,list] of Object.entries(this.items)){const d=this.models[id];
        const vis=list.filter(it=>!this.areaOf||!this.area||isDrawn(this.areaOf(it.x,it.z)));if(vis.length)this.build(id,'far');
        const sets=levels(vis,cam,MARINE_GLB[id],d,id,'boat');keep(d,sets.want,()=>this.build(id,'near'),()=>{letGo(d,MARINE_GLB[id]);this.dirty=true;});
        for(const kind of ['near','far']){const ms=d[kind];if(!ms)continue;sunFirst(sets[kind],MARINE_GLB[id].size,ms);for(const m of ms){m.count=sets[kind].length;m.visible=m.count>0;}
          if(sets[kind].length)this.live.push([ms,sets[kind]]);}}}
    // the swell: every visible instance's pose, each frame (a few dozen at most)
    for(const [ms,L] of this.live){for(let i=0;i<L.length;i++){const P=this.pose(L[i],this.t);for(const m of ms)m.setMatrixAt(i,this.T.multiplyMatrices(P,m.userData.local));}
      for(const m of ms)m.instanceMatrix.needsUpdate=true;}}
  stats(){const o={counts:this.counts(),loaded:{}};for(const [id,d] of Object.entries(this.models))o.loaded[id]={near:d.near?d.near[0].count:'-',far:d.far?d.far[0].count:'-'};return o;}
}
