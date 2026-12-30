// Street furniture from Blender (tools/city/street.py): traffic signals at every signalled junction, cobra-head street lamps on every
// lamp spot (replacing the old box lamps), glass bus shelters and bus stop signs at the traffic simulation's bus stops.
//  - Signals are assembled per approach, the way US junctions are built: a galvanised pole on the FAR right corner, a mast arm
//    reaching over the lanes that continue across (scaled to the road's width), one three-lens head over each of those lanes facing
//    the drivers coming in, a pedestrian head on the pole. With no leg straight across (a T), the pole stands on the near corner.
//  - The heads show the simulation's own light (traffic.js light(node, leg)): the lit lens glows (emissive, picked up by bloom),
//    the others are dark; pedestrian heads show the walking person while their crossing has its red-for-cars, the hand otherwise.
//  - Every model is instanced: the full model inside the circle round him, its simpler one outside (levels.js, centre.js).
import {isDrawn} from './areas.js';
import {sunFirst,sunStamp} from './shadowCull.js';import * as THREE from 'three';
import {signalSpot} from './signalSpot.js';
import {levels,simpler,freeGone,full,nearest,letGo,keep} from './levels.js';
import {STREET_GLB} from './streetCatalog.js';import {FULL} from './full.js';
// what hangs over the road stands there as its lighter model close up too: a signal head was 13,000 triangles, a lamp's bulb 5,000 (owner, 2026-12-28: "cut the waste")
if(!FULL)for(const k of ['signal_head','ped_head','signal_lamp','signal_arm','signal_pole','street_lamp'])if(STREET_GLB[k])STREET_GLB[k].url=STREET_GLB[k].lod;
import {hillY} from './hills.js';
import {loadParts} from './homeModels.js';
import {SHADOWS} from './quality.js';
import {rsLight} from './rsLight.js';

const LAND_Y=.1;
const ON=new THREE.Color(1,1,1),OFF=new THREE.Color(.008,.008,.008),WHITE=new THREE.Color(1,1,1);
const LENS={lens_red:'r',lens_amber:'y',lens_green:'g',lens_hand:'hand',lens_walk:'walk'};
// a lens glows only when its instance colour says so: emissive (and the lens itself) scaled by the instance colour
function patchLens(m){if(m.userData.lensPatched)return;m.userData.lensPatched=true;m.emissiveIntensity=Math.max(m.emissiveIntensity||1,2.2);
  m.onBeforeCompile=s=>{s.fragmentShader=s.fragmentShader.replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
    #if defined(USE_INSTANCING_COLOR)||defined(USE_COLOR)
    totalEmissiveRadiance*=vColor;
    #endif`);};m.customProgramCacheKey=()=>'lens';m.needsUpdate=true;}
const right=t=>[-t[1],t[0]];   // the right-hand side of travel along t (traffic.js lane offsets; was the left until 2026-12-19)

export class StreetKit{
  constructor(scene,{world,net,traffic,areaOf=null}){this.group=new THREE.Group();this.group.name='street-kit';this.group.userData.areaShared=true;scene.add(this.group);
    this.areaOf=areaOf;this.area=null;this.traffic=traffic;this.items={};this.models={};this.glow=[];this.cam=null;this.dirty=true;this.heads=[];this.peds=[];
    if(!STREET_GLB.signal_pole)return;
    const add=(id,x,y,z,yaw,o={})=>{(this.items[id]||(this.items[id]=[])).push({x,y,z,yaw,sx:o.sx||1,meta:o.meta||null,i:-1});};
    // ---- signals
    const y0=LAND_Y,P=STREET_GLB.signal_pole.anchors,armY=P.arm[1],armX=P.arm[0];
    for(const k of net.nodes){if(k.kind!=='x'||!k.signal)continue;
      for(let li=0;li<k.legs.length;li++){const g=k.legs[li],m=[-g.t[0],-g.t[1]];   // m: the way the incoming cars drive
        const g2=k.legs.find(h=>h!==g&&h.t[0]*m[0]+h.t[1]*m[1]>.8);
        let base,road,e2,t2,lanes,lw,m2;
        if(g2){e2=g2.e;t2=g2.t;const s=g2.atA?g2.s+.6:g2.s-.6;base=e2.line.at(s);lanes=e2.t.lanes;lw=e2.t.lw;m2=e2.t.median/2;}   // far side: across the junction
        else{e2=g.e;t2=m;const s=g.atA?g.s+.3:g.s-.3;base=e2.line.at(s);lanes=g.e.t.lanes;lw=g.e.t.lw;m2=g.e.t.median/2;}           // a T: the near corner
        const spot=signalSpot(k,g,g2);t2=spot.t;const r=right(t2),hw=e2.hw,px=spot.x,pz=spot.z;
        const f=[-t2[0],-t2[1]],yaw=Math.atan2(f[0],f[1]);                                     // heads face the drivers coming in
        const reach=hw+.9-m2-.4;add('signal_pole',px,y0,pz,yaw+Math.PI);
        if(e2.t.style==='city')add('signal_lamp',px,y0,pz,0,{meta:{lampDir:[-r[0],-r[1]]}});   // (only its top: a whole second lamp stood inside the mast until 2026-12-26, its base cutting through) the same mast carries a street light: the middle of every crossing was black at night (2026-12-25)
          // the arm and its clamp are built along +X, and the road is on the pole's other side (it reached over the pavement after the lanes changed sides, 2026-12-19, and the lights hung on nothing)
       
        const ax=px-r[0]*armX,az=pz-r[1]*armX;add('signal_arm',ax,y0+armY,az,yaw+Math.PI,{sx:reach/10});
        for(let i=0;i<lanes;i++){const off=m2+lw*(i+.5),d=hw+.9-off;if(d<.6)continue;const t=Math.min(1,(d-armX)/reach);
          const hx=px-r[0]*d,hz=pz-r[1]*d;add('signal_head',hx,y0+armY+.32*t*t-.12,hz,yaw,{meta:{node:k.id,leg:li}});}
        // the pedestrian head on the pole, facing along the crosswalk across this road
        const pl=g2?k.legs.indexOf(g2):li;add('ped_head',px+f[0]*.22,y0+2.7,pz+f[1]*.22,Math.atan2(r[0],r[1]),{meta:{node:k.id,leg:pl,ped:true}});}}
    // ---- lamps (the spots roadmesh.js planned for the old box lamps)
    for(const L of world.street.lamps){if(L.rs)continue;const y=L.style==='city'?LAND_Y:hillY(L.x,L.z);add('street_lamp',L.x,y,L.z,0,{meta:{lampDir:L.dir}});}
    // ---- bus stops
    for(const b of traffic.busStops||[]){const e=b.e,p=e.line.at(b.s),t0=e.line.tan(b.s),t=[t0[0]*b.dir,t0[1]*b.dir],r=right(t);
      const walk=e.t.walk||3,o=e.hw+Math.min(walk*.55,2.4),x=p[0]+r[0]*o,z=p[1]+r[1]*o;
      add('bus_shelter',x,LAND_Y,z,Math.atan2(-r[0],-r[1]));                                  // its open side faces the road
      const sx=p[0]+r[0]*(e.hw+.45)-t[0]*3.2,sz=p[1]+r[1]*(e.hw+.45)-t[1]*3.2;add('bus_sign',sx,LAND_Y,sz,Math.atan2(t[0],t[1]));}
    // lamps: their arm (+X in the model) must point at the road
    for(const it of [...this.items.street_lamp||[],...this.items.signal_lamp||[]]){const d=it.meta.lampDir;it.yaw=Math.atan2(-d[1],d[0]);}
    // they stand there for real (owner, 2026-12-24: "player should not be able to walk through car or other objects")
    if(world.nav&&world.nav.solid){for(const [k,r] of [['street_lamp',.17],['signal_pole',.17],['bus_sign',.08]])for(const it of this.items[k]||[])world.nav.solid(it.x,it.z,r,r);
      for(const it of this.items.bus_shelter||[])world.nav.solid(it.x-Math.sin(it.yaw)*.62,it.z-Math.cos(it.yaw)*.62,2.05,.1,it.yaw);}
    for(const id of Object.keys(this.items))this.models[id]={near:null,far:null};
    this.M=new THREE.Matrix4();this.R=new THREE.Matrix4();this.S=new THREE.Matrix4();this.O=new THREE.Matrix4();this.Tm=new THREE.Matrix4();}
  // the graphics were taken away and given back: every model is read in again (merge.js, restored)
  reload(){for(const [id,d] of Object.entries(this.models))for(const k of ['near','far'])letGo(d,STREET_GLB[id],k);this.dirty=true;}
  counts(){const o={};for(const [k,v] of Object.entries(this.items))o[k]=v.length;return o;}
  view(x,z){if(!this.cam||Math.hypot(x-this.cam[0],z-this.cam[1])>1||this.sunN!==sunStamp()){this.sunN=sunStamp();this.cam=[x,z];this.dirty=true;}}
  setArea(a){this.area=a;this.dirty=true;if(a)freeGone(this.items,this.models,STREET_GLB,it=>!this.areaOf||isDrawn(this.areaOf(it.x,it.z)));}
  build(id,kind){const d=this.models[id],gl=STREET_GLB[id];if(!d||!gl||d[kind+'P'])return;const cap=this.items[id].length;
    d[kind+'P']=(kind==='near'?full(()=>nearest(this.items[id],gl),()=>loadParts(gl.url)):loadParts(simpler(gl))).then(parts=>{if(!parts){d.nearP=null;this.dirty=true;return;}const ms=parts.map(p=>{const lens=LENS[p.mat.name];if(lens)patchLens(p.mat);
        if(p.mat.name==='lamp_glow'&&!this.glow.includes(p.mat))this.glow.push(p.mat);
        // weathered zinc is a dull grey: as shiny as bare metal it mirrored the sky and every pole in town was baby blue (2026-12-25)
        if(p.mat.name==='galvanised'&&!p.mat.userData.zinc){p.mat.userData.zinc=1;p.mat.metalness*=.3;p.mat.roughness=Math.min(1,p.mat.roughness*1.35);p.mat.color.multiply(new THREE.Color('#c9c3b8'));}
        if(p.mat.name==='clear_pane'){p.mat.transparent=true;p.mat.opacity=.25;p.mat.depthWrite=false;p.mat.envMapIntensity=.4;}else if(!lens&&p.mat.name!=='lamp_glow')rsLight(p.mat);
        const m=new THREE.InstancedMesh(p.geo,p.mat,cap);m.count=0;m.castShadow=SHADOWS&&!lens&&p.mat.name!=='clear_pane';m.receiveShadow=true;
        m.userData.local=p.local;m.userData.mgGo=true;m.userData.lens=lens||null;m.name=`street-${id}-${kind}-${p.mat.name}`;m.frustumCulled=false;
        if(lens)m.instanceColor=new THREE.InstancedBufferAttribute(new Float32Array(cap*3).fill(1),3);this.group.add(m);return m;});
        // shaders built in the background before the model is used (this.warm, main.js): building them on first sight froze the picture
        const show=()=>{d[kind]=ms;this.dirty=true;};if(this.warm)Promise.resolve(this.warm(ms)).then(show,show);else show();})
      .catch(e=>console.warn('street model',id,kind,e&&e.message));}
  matrixOf(id,it){const a=STREET_GLB[id].anchors.origin||[0,0,0];this.O.makeTranslation(-a[0],-a[1],-a[2]);this.S.makeScale(it.sx,1,1);
    this.R.makeRotationY(it.yaw);this.Tm.makeTranslation(it.x,it.y,it.z);return this.M.copy(this.Tm).multiply(this.R).multiply(this.S).multiply(this.O);}
  // lay out the instances (after the camera moved or the area changed), then light the lenses every call
  update(){if(!this.traffic)return;const cam=this.cam;
    if(this.dirty){this.dirty=false;this.heads.length=0;this.peds.length=0;
      for(const [id,list] of Object.entries(this.items)){const d=this.models[id];
        const vis=list.filter(it=>!this.areaOf||!this.area||isDrawn(this.areaOf(it.x,it.z)));if(vis.length)this.build(id,'far');
        const sets=levels(vis,cam,STREET_GLB[id],d,id,'street');keep(d,sets.want,()=>this.build(id,'near'),()=>{letGo(d,STREET_GLB[id]);this.dirty=true;});
        for(const kind of ['near','far']){const ms=d[kind];if(!ms)continue;const L=sunFirst(sets[kind],STREET_GLB[id].size,ms);
          for(const m of ms){m.count=L.length;L.forEach((it,i)=>{m.setMatrixAt(i,this.Tm.copy(this.matrixOf(id,it)).multiply(m.userData.local));});
            m.instanceMatrix.needsUpdate=true;m.visible=L.length>0;}
          if(id==='signal_head')for(const m of ms)if(m.userData.lens)this.heads.push([m,L]);
          if(id==='ped_head')for(const m of ms)if(m.userData.lens)this.peds.push([m,L]);}}}
    const T=this.traffic;
    for(const [m,L] of this.heads){const want=m.userData.lens;L.forEach((it,i)=>{const st=T.light(it.meta.node,it.meta.leg);m.setColorAt(i,st===want?ON:OFF);});m.instanceColor.needsUpdate=true;}
    for(const [m,L] of this.peds){const want=m.userData.lens;L.forEach((it,i)=>{const st=T.light(it.meta.node,it.meta.leg),walk=st==='r'&&T.lightLeft(it.meta.node,it.meta.leg)>5;
      m.setColorAt(i,(walk?'walk':'hand')===want?ON:OFF);});m.instanceColor.needsUpdate=true;}}
  // night: the lamps' lenses glow (main.js, with the old lamp material)
  night(k){for(const m of this.glow)m.emissiveIntensity=.15+k*2.2;}
  stats(){const o={counts:this.counts(),loaded:{}};for(const [id,d] of Object.entries(this.models))o.loaded[id]={near:d.near?d.near[0].count:'-',far:d.far?d.far[0].count:'-'};
    o.lit=this.heads.reduce((a,[m,L])=>a+L.filter((it,i)=>m.instanceColor.array[i*3]>.5).length,0);return o;}
}
