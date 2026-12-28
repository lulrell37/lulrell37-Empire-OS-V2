// Wheels that turn (owner, 2026-12-18: "make sure the wheels of the cars actually move when car is driving"). Every traffic vehicle is
// one welded model drawn by instancing, so its wheels can't be separate objects: the axles are measured from the model's own tyres
// (gen-vehicle-catalog.mjs: VEH_GLB[id].axles = [[y, z, radius], …], metres, front axle first), each wheel vertex is tagged with the
// centre of its wheel (aWheel), and the vertex shader rolls it about the axle by that car's own distance driven and steers the front
// ones (aRoll, one pair per car). Body vertices carry no tag and don't move.
import * as THREE from 'three';
const ROLLS=/^(tyre|rim_alloy|rim_dark|rim_gold|whitewall|bike_rim|steel_wheel|bike_alloy|brake_disc|chrome)$/;   // calipers stay still, like the real thing
// a part's wheel tag: xyz = the wheel's centre in the geometry's own space, w = 0 not a wheel, 1 rolls, 2 rolls and steers
// name null = a merged LOD, then `isWheel(i)` says which vertices came from a wheel material
export function tagWheels(geo,local,axles,{name=null,names=null,bike=false}={}){const P=geo.attributes.position,n=P.count,out=new Float32Array(n*4);let hit=0;
  if(axles&&axles.length){const inv=local.clone().invert(),v=new THREE.Vector3(),c=new THREE.Vector3(),zf=Math.max(...axles.map(a=>a[1]));
    // how far out each side's wheels sit (x), from the tyres: the steering pivot
    for(let i=0;i<n;i++){const nm=names?names[i]:name;if(!ROLLS.test(nm||''))continue;v.fromBufferAttribute(P,i).applyMatrix4(local);
      const a=axles.find(a=>Math.hypot(v.y-a[0],v.z-a[1])<=a[2]*(nm==='tyre'?1.04:.9));if(!a)continue;
      const tx=a[3]||0;if(Math.abs(Math.abs(v.x)-tx)>(a[4]||.2)+.04)continue;   // between the wheels (an exhaust, a fork's axle nut) isn't wheel
      if(bike&&(nm==='chrome'||nm==='bike_alloy')&&Math.abs(v.x)>tx+(a[4]||.05)+.006)continue;   // fork legs, stays and pipes beside the wheel stay put
      c.set(bike?0:Math.sign(v.x)*tx,a[0],a[1]).applyMatrix4(inv);out.set([c.x,c.y,c.z,a[1]===zf&&!bike?2:1],i*4);hit++;}
    // trim that only reaches into the wheel (a chrome strip along the sill) stays put whole: with one corner turning it was pulled out into a spike
    if(hit&&/^(chrome|rim)/.test(name||'')&&!bike){const I=geo.index,N=I?I.count:n,at=k=>I?I.getX(k):k;for(let more=true,g=0;more&&g<40;g++){more=false;for(let k=0;k<N;k+=3){const q=[at(k),at(k+1),at(k+2)],w=q.filter(j=>out[j*4+3]).length;if(w===1||w===2){for(const j of q)out[j*4+3]=0;more=true;}}}}}
  geo.setAttribute('aWheel',new THREE.BufferAttribute(out,4));return hit;}
export function rollAttr(geo,cap){const a=new THREE.InstancedBufferAttribute(new Float32Array(cap*2),2);a.setUsage(THREE.DynamicDrawUsage);geo.setAttribute('aRoll',a);return a;}
const FN=`attribute vec4 aWheel;
#ifdef USE_BATCHING
#define aRoll batchRoll()
#else
attribute vec2 aRoll;
#endif
vec3 wheelTurn(vec3 p){float c=cos(aRoll.x),s=sin(aRoll.x);p=vec3(p.x,p.y*c-p.z*s,p.y*s+p.z*c);
  if(aWheel.w>1.5){c=cos(aRoll.y);s=sin(aRoll.y);p=vec3(p.x*c+p.z*s,p.y,-p.x*s+p.z*c);}return p;}
`;
export function wheelShader(s){s.vertexShader=s.vertexShader.replace('#include <batching_pars_vertex>','#include <batching_pars_vertex>\n'+FN)
  .replace('#include <beginnormal_vertex>','#include <beginnormal_vertex>\n  if(aWheel.w>.5)objectNormal=wheelTurn(objectNormal);')
  .replace('#include <begin_vertex>','#include <begin_vertex>\n  if(aWheel.w>.5)transformed=aWheel.xyz+wheelTurn(position-aWheel.xyz);');}
const mats=new Map();
export const isWheelMat=name=>ROLLS.test(name||'');
export function wheelMat(src){if(mats.has(src))return mats.get(src);const m=src.clone();m.name=src.name;m.onBeforeCompile=wheelShader;m.customProgramCacheKey=()=>'carwheel';mats.set(src,m);return m;}
// one car's wheels for this frame, from how it really moved: roll by the distance along its nose, front wheels toward its turn
export function rollCar(c,axles,dt){const r=axles&&axles[0]?axles[0][2]:.34;
  if(c.wx===undefined){c.wx=c.x;c.wz=c.z;c.wyaw=c.yaw;c.roll=0;c.steer=0;return;}
  const dx=c.x-c.wx,dz=c.z-c.wz,d=dx*Math.sin(c.yaw)+dz*Math.cos(c.yaw);let dy=c.yaw-c.wyaw;dy=Math.atan2(Math.sin(dy),Math.cos(dy));c.wx=c.x;c.wz=c.z;c.wyaw=c.yaw;
  if(Math.hypot(dx,dz)>6)return;   // put somewhere else, not driven there
  c.roll=(c.roll+d/r)%(Math.PI*2);
  if(Math.abs(d)>.004){const base=axles&&axles.length>1?Math.max(1.2,axles[0][1]-axles[axles.length-1][1]):2.6,want=Math.max(-.6,Math.min(.6,Math.atan(base*dy/d)));
    c.steer+=(want-c.steer)*Math.min(1,dt*6);}}
