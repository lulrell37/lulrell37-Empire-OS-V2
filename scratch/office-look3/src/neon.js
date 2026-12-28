// Neon on downtown's buildings (the Miami night look): Blender signs (tools/city/neon.py) hung on the facades the facade kit dresses
// (world.kitJobs): deco blade signs on building corners, script lettering and neon shapes (flamingo, palm, cocktail) over the
// storefronts, OPEN signs in shop windows, one hotel marquee. Which building gets what is seeded by its position, so the city is the
// same every visit. Signs are instanced, full model inside the circle round him, the simpler one outside; the glass glows softly by day and bright at
// night (night(k) from main.js, with the bloom picking it up). Only the area he is in draws.
import {isDrawn} from './areas.js';
import {sunFirst,sunStamp} from './shadowCull.js';import * as THREE from 'three';
import {levels,simpler,freeGone,full,nearest,letGo,keep} from './levels.js';
import {NEON_GLB} from './neonCatalog.js';
import {loadParts} from './homeModels.js';
import {SHADOWS} from './quality.js';
import {OUT as OOUT} from './facadeKit.js';


function hash(x,z,s){const h=Math.sin(x*127.1+z*311.7+s*74.7)*43758.5453;return h-Math.floor(h);}

// where the signs go: pure layout from the kit jobs (exported for tests)
export function neonLayout(jobs){const out=[];let marquee=false;
  if(!NEON_GLB.blade_hotel)return out;
  const STORE=3.6;   // storefront floor height
  for(const job of jobs){const t0=job.tiers[0];if(!t0)continue;const [a0,b0,a1,b1,h]=t0,W=a1-a0;if(W<8||h<7)continue;
    const p0=job.xf(0,0),px=job.xf(1,0),yaw=Math.atan2(-(px[1]-p0[1]),px[0]-p0[0]);   // lot x axis in world (facadeKit.layout)
    const at=(x,y,z,id,face=0)=>{const [wx,wz]=job.xf(x,z);out.push({id,x:wx,y,z:wz,yaw:yaw+face});};
    const r=hash(p0[0],p0[1],3),r2=hash(p0[0],p0[1],5),z=b1+OOUT,deco=job.style==='deco';
    // a blade sign on the front corner of deco and modern blocks tall enough for it
    if(job.style!=='glass'&&h>=STORE+7&&r<.7){const id=r<.3?'blade_hotel':r<.5?'blade_diner':'blade_bar',H=NEON_GLB[id].height||5;
      at(a0+1.0+(r2<.5?0:W-2.0),Math.min(h-1,STORE+.6+H),z,id);}
    // over the storefront: script lettering, a neon shape, or (once, on a deco block) the hotel marquee over the door
    if(deco&&!marquee&&W>=12){marquee=true;at((a0+a1)/2,STORE-.15,z,'marquee');}
    else if(r2<.75){const pick=['script_nights','script_cocktails','flamingo','palm','cocktail'][Math.floor(hash(p0[0],p0[1],8)*5)%5];
      const w=NEON_GLB[pick].width||2;if(w<W-3)at(a0+W*(.3+.4*hash(p0[0],p0[1],9)),pick.startsWith('script')?STORE+.9:STORE+.3,z,pick);}
    // an OPEN sign in a shop window
    if(hash(p0[0],p0[1],11)<.4)at(a1-2.4,1.9,z-.25,'script_open');}
  return out;}

export class NeonKit{
  constructor(scene,{world,areaOf=null}){this.group=new THREE.Group();this.group.name='neon';this.group.userData.areaShared=true;scene.add(this.group);
    this.areaOf=areaOf;this.area=null;this.items={};this.models={};this.cam=null;this.dirty=true;this.glow=new Set();this.k=0;
    for(const it of neonLayout(world.kitJobs||[]))(this.items[it.id]||(this.items[it.id]=[])).push(it);
    for(const id of Object.keys(this.items))this.models[id]={near:null,far:null};
    this.M=new THREE.Matrix4();this.Q=new THREE.Quaternion();this.P=new THREE.Vector3();this.S=new THREE.Vector3(1,1,1);this.T=new THREE.Matrix4();this.O=new THREE.Matrix4();}
  // the graphics were taken away and given back: every model is read in again (merge.js, restored)
  reload(){for(const [id,d] of Object.entries(this.models))for(const k of ['near','far'])letGo(d,NEON_GLB[id],k);this.dirty=true;}
  counts(){const o={};for(const [k,v] of Object.entries(this.items))o[k]=v.length;return o;}
  view(x,z){if(!this.cam||Math.hypot(x-this.cam[0],z-this.cam[1])>1||this.sunN!==sunStamp()){this.sunN=sunStamp();this.cam=[x,z];this.dirty=true;}}
  setArea(a){this.area=a;this.dirty=true;if(a)freeGone(this.items,this.models,NEON_GLB,it=>!this.areaOf||isDrawn(this.areaOf(it.x,it.z)));}
  build(id,kind){const d=this.models[id],gl=NEON_GLB[id];if(!d||!gl||d[kind+'P'])return;const cap=this.items[id].length;
    d[kind+'P']=(kind==='near'?full(()=>nearest(this.items[id],gl),()=>loadParts(gl.url)):loadParts(simpler(gl))).then(parts=>{if(!parts){d.nearP=null;this.dirty=true;return;}d[kind]=parts.map(p=>{
        if(/^neon_|marquee_bulb/.test(p.mat.name)){this.glow.add(p.mat);p.mat.toneMapped=false;this.night(this.k);}
        if(p.mat.name==='tube_support'){p.mat.transparent=true;p.mat.opacity=.35;p.mat.depthWrite=false;}
        const m=new THREE.InstancedMesh(p.geo,p.mat,cap);m.count=0;m.castShadow=SHADOWS&&!/^neon_/.test(p.mat.name);m.receiveShadow=true;
        m.frustumCulled=false;m.userData.local=p.local;m.userData.mgGo=true;m.name=`neon-${id}-${kind}-${p.mat.name}`;this.group.add(m);return m;});this.dirty=true;})
      .catch(e=>console.warn('neon model',id,kind,e&&e.message));}
  matrixOf(id,it){const a=NEON_GLB[id].anchors.origin||[0,0,0];this.O.makeTranslation(-a[0],-a[1],-a[2]);
    this.Q.setFromAxisAngle(this.P.set(0,1,0),it.yaw);this.P.set(it.x,it.y,it.z);return this.M.compose(this.P,this.Q,this.S).multiply(this.O);}
  update(){if(!this.dirty)return;this.dirty=false;const cam=this.cam;
    for(const [id,list] of Object.entries(this.items)){const d=this.models[id];
      const vis=list.filter(it=>!this.areaOf||!this.area||isDrawn(this.areaOf(it.x,it.z)));if(vis.length)this.build(id,'far');
      const sets=levels(vis,cam,NEON_GLB[id],d,id,'neon');keep(d,sets.want,()=>this.build(id,'near'),()=>{letGo(d,NEON_GLB[id]);this.dirty=true;});
      for(const kind of ['near','far']){const ms=d[kind];if(!ms)continue;const L=sunFirst(sets[kind],NEON_GLB[id].size,ms);
        for(const m of ms){m.count=L.length;L.forEach((it,i)=>m.setMatrixAt(i,this.T.copy(this.matrixOf(id,it)).multiply(m.userData.local)));m.instanceMatrix.needsUpdate=true;m.visible=L.length>0;}}}}
  // the glow: a soft lit-glass look by day, full neon at night
  night(k){this.k=k;for(const m of this.glow)m.emissiveIntensity=(/bulb/.test(m.name)?.3:.55)+k*(/bulb/.test(m.name)?2.2:3.2);}
  stats(){const o={counts:this.counts(),loaded:{}};for(const [id,d] of Object.entries(this.models))o.loaded[id]={near:d.near?d.near[0].count:'-',far:d.far?d.far[0].count:'-'};return o;}
}
