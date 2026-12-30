// Nothing is drawn further than this from him (owner, 2026-12-28: "do the 100 mwter with nothing in the distace"): buildings, trees, cars, people, everything that stands. Only what he walks and
// drives on stays (ground, roads, paths, water) and the sky, so the world has no hole in it. Counted from him, to the nearest edge of the thing. ?reach=NN tries another, ?reach=0 = as before.
// The office's picture of the city (main.js indoorCapture) is taken with it off: that is one picture, not something drawn all the time.
import * as THREE from 'three';import {FULL} from './full.js';import {HIM} from './centre.js';import {hillGrass} from './hillGrass.js';import {boxDist,SEEN,AREAS} from './areas.js';
const Q=typeof location!=='undefined'?new URLSearchParams(location.search).get('reach'):null;
export const REACH=Q!=null?+Q:FULL?0:30;   // no limit on a computer (full.js). Was 100 (owner, 2026-12-28: "lower my thing to 30 meters")
// flat detail lying on the ground (kerbs, lane lines, the park's paving): not across the whole map, only this near ("cut the waste")
const FLAT=100,LAID=/park-floor|kerb|curb|paint/i,lim=o=>o.userData.rchF?Math.max(FLAT,REACH):REACH;
export const LIMIT={on:false,x:0,z:0};
export const past=(x,z)=>LIMIT.on&&(x-LIMIT.x)**2+(z-LIMIT.z)**2>REACH*REACH;
const S=new THREE.Sphere(),B=new THREE.Box3(),M=new THREE.Matrix4(),V=new THREE.Vector3();
const GROUND=/ground|grass|land\b|land-|road|kerb|curb|paint|path|walk|pave|floor|ocean|water|river|lake|pond|sand|beach-|trail|runway|apron|sky|dome|sun|moon|cloud|star|rain|snow|bridge|^way-/i;
// what he walks, drives or swims on: by its name, by being marked as grass, or by being far wider than it is high
function ground(o){const u=o.userData;if(u.rchG!==undefined)return u.rchG;const m=[].concat(o.material)[0]||{};let g=GROUND.test(o.name)||!!(m.userData&&m.userData.turf);
  if(!g&&!o.isInstancedMesh&&!o.isBatchedMesh&&o.geometry){const q=o.geometry;if(!q.boundingBox)q.computeBoundingBox();const b=q.boundingBox,w=Math.max(b.max.x-b.min.x,b.max.z-b.min.z),h=b.max.y-b.min.y;g=w>25&&h<w*.03&&h<4;}if(g&&LAID.test(o.name)&&!o.isInstancedMesh){g=false;u.rchF=true;}return u.rchG=g;}
// metres from him to the nearest edge of the whole mesh
function edge(o){if(o.isInstancedMesh){if(!o.count||o.userData.rchI&&o.userData.rchI.L)return 0;if(o.userData.rchV!==o.instanceMatrix.version||o.userData.rchN!==o.count){o.computeBoundingSphere();o.userData.rchV=o.instanceMatrix.version;o.userData.rchN=o.count;}S.copy(o.boundingSphere);}
  else{const g=o.geometry;if(!g.boundingSphere)g.computeBoundingSphere();S.copy(g.boundingSphere);}S.applyMatrix4(o.matrixWorld);return Math.hypot(S.center.x-LIMIT.x,S.center.z-LIMIT.z)-S.radius;}
// one mesh that holds many things over a wide piece of the map (every tower of the city, a ridge of hills): cut once into its separate things (triangles that touch), and only those near him are
// in its list to draw. A thing wider than 120 m (a ridge) goes triangle by triangle.
function pieces(o){const u=o.userData;if(u.rchP!==undefined)return u.rchP;u.rchP=null;const g=o.geometry,p=g.attributes.position;if(o.isSkinnedMesh||o.isInstancedMesh||!o.isMesh||Array.isArray(o.material)||g.groups.length||g.drawRange.count!==Infinity||!p||!p.count||(p.array||p.data.array).length<p.count*3)return null;
  if(!g.boundingBox)g.computeBoundingBox();const b=g.boundingBox;if(Math.max(b.max.x-b.min.x,b.max.z-b.min.z)<120)return null;const n=p.count,I=g.index?g.index.array:Uint32Array.from({length:n},(_,i)=>i);if(!I.length)return null;
  const up=new Int32Array(n).map((_,i)=>i),root=i=>{while(up[i]!==i)i=up[i]=up[up[i]];return i;},at=new Map(),same=new Int32Array(n),X=new Float32Array(n),Z=new Float32Array(n);
  for(let i=0;i<n;i++){V.fromBufferAttribute(p,i);const k=Math.round(V.x*50)+','+Math.round(V.y*50)+','+Math.round(V.z*50);V.applyMatrix4(o.matrixWorld);X[i]=V.x;Z[i]=V.z;const q=at.get(k);if(q===undefined){at.set(k,i);same[i]=i;}else same[i]=q;}
  for(let t=0;t<I.length;t+=3){const a=root(same[I[t]]);up[root(same[I[t+1]])]=a;up[root(same[I[t+2]])]=a;}
  const by=new Map();for(let t=0;t<I.length;t+=3){const r=root(same[I[t]]);(by.get(r)||by.set(r,[]).get(r)).push(t);}
  const list=[],add=T=>{let x0=1e9,x1=-1e9,z0=1e9,z1=-1e9;for(const t of T)for(let c=0;c<3;c++){const i=I[t+c];x0=Math.min(x0,X[i]);x1=Math.max(x1,X[i]);z0=Math.min(z0,Z[i]);z1=Math.max(z1,Z[i]);}return {T,x:(x0+x1)/2,z:(z0+z1)/2,r:Math.hypot(x1-x0,z1-z0)/2};};
  for(const T of by.values()){const q=add(T);if(q.r<=60)list.push(q);else for(const t of T)list.push(add([t]));}
  const own=new THREE.BufferGeometry();for(const k in g.attributes)own.setAttribute(k,g.attributes[k]);own.boundingSphere=g.boundingSphere;own.boundingBox=g.boundingBox;own.setIndex(new THREE.BufferAttribute(Uint32Array.from(I),1));o.geometry=own;return u.rchP={g,own,I:Uint32Array.from(I),list,on:null};}
function trim(o,q){const R=lim(o),on=q.list.filter(e=>Math.hypot(e.x-LIMIT.x,e.z-LIMIT.z)-e.r<R);if(q.on&&q.on.length===on.length&&on.every((e,i)=>e===q.on[i]))return;q.on=on;const A=q.own.index.array;let k=0;for(const e of on)for(const t of e.T){A[k++]=q.I[t];A[k++]=q.I[t+1];A[k++]=q.I[t+2];}q.own.setDrawRange(0,k);q.own.index.needsUpdate=true;}
// standing copies that no batch took over (the park's string lights): the near ones first, and only those drawn
function few(o){const u=o.userData,m=o.instanceMatrix;let q=u.rchI;if(q===undefined){u.rchI={v:m.version,n:o.count,w:3};return;}if(!q)return;if(q.L){if(m.version!==q.v||o.count!==q.c){u.rchI=null;return;}}
  else{if(m.version!==q.v||o.count!==q.n||u.casts!==undefined||o.geometry.boundingSphere&&o.count<12){u.rchI=null;return;}if(--q.w)return;q.L=[m,o.instanceColor,...Object.values(o.geometry.attributes).filter(a=>a.isInstancedBufferAttribute)].filter(Boolean).map(a=>({a,src:a.array.slice()}));q.P=[];for(let i=0;i<q.n;i++){o.getMatrixAt(i,M);M.premultiply(o.matrixWorld);q.P.push([M.elements[12],M.elements[14]]);}}
  const on=[];for(let i=0;i<q.n;i++)if(Math.hypot(q.P[i][0]-LIMIT.x,q.P[i][1]-LIMIT.z)<REACH)on.push(i);for(const {a,src} of q.L){const s=a.itemSize;on.forEach((i,k)=>{for(let c=0;c<s;c++)a.array[k*s+c]=src[i*s+c];});a.needsUpdate=true;}o.count=q.c=on.length;q.v=m.version;MINE.add(o);}
// the trees' cards (trees.js cardSet): where each stands is in aTree
function wood(o){const u=o.userData,g=o.geometry,T=g.attributes.aTree,R=g.attributes.aRot;let q=u.rchT;if(q===null)return;if(!q){if(!T||!R||T.version>1||!T.array.length){u.rchT=null;return;}q=u.rchT={t:T.array.slice(),r:R.array.slice(),n:g.instanceCount,v:T.version};}
  if(T.version!==q.v){u.rchT=null;return;}let k=0;for(let i=0;i<q.n;i++){const x=q.t[i*4],z=q.t[i*4+2];if((x-LIMIT.x)**2+(z-LIMIT.z)**2>REACH*REACH)continue;for(let c=0;c<4;c++)T.array[k*4+c]=q.t[i*4+c];R.array[k++]=q.r[i];}T.needsUpdate=R.needsUpdate=true;q.v=T.version;g.instanceCount=k;MINE.add(o);}
const MINE=new Set();
function whole(o){const w=o.userData.rchT;if(w){const g=o.geometry,T=g.attributes.aTree,R=g.attributes.aRot;T.array.set(w.t);R.array.set(w.r);T.needsUpdate=R.needsUpdate=true;w.v=T.version;g.instanceCount=w.n;}const q=o.userData.rchI;if(q&&q.L&&o.count===q.c){for(const {a,src} of q.L){a.array.set(src);a.needsUpdate=true;}o.count=q.n;o.userData.rchI={v:o.instanceMatrix.version,n:q.n,w:1};}const p=o.userData.rchP;if(p&&p.on){p.on=null;p.own.index.array.set(p.I);p.own.index.needsUpdate=true;p.own.setDrawRange(0,Infinity);}}
export class Reach{
  constructor(scene){this.scene=scene;this.hid=new Set();this.wait=0;this.at=[1e9,1e9];}
  // on: he is outdoors. A look round once he has gone 3 m, or a second later (things that moved or have just come in)
  update(dt,on){on=on&&REACH>0;if(!on){if(LIMIT.on){LIMIT.on=false;this.all();}return;}this.wait-=dt;if(LIMIT.on&&this.wait>0&&Math.hypot(HIM.x-this.at[0],HIM.z-this.at[1])<3)return;
    this.wait=1;this.at=[HIM.x,HIM.z];LIMIT.on=true;LIMIT.x=HIM.x;LIMIT.z=HIM.z;hillGrass(HIM.x,HIM.z);const L=[this.scene],O=[false];
    while(L.length){const o=L.pop();let out=O.pop();if(!o.visible||o.userData.reachAll)continue;if(o.userData.isAreaSub&&AREAS[o.userData.area])out=boxDist(o.userData.area,HIM.x,HIM.z)>SEEN;for(const c of o.children){L.push(c);O.push(out);}if(!(o.isMesh||o.isPoints||o.isLine)||o.isBatchedMesh||o.userData.mg||!o.geometry||!o.geometry.attributes.position||o.frustumCulled===false&&o.isSkinnedMesh)continue;
      let was=this.hid.has(o);if(!was&&!o.layers.mask)continue;
      // a next place still far off: none of it, its ground neither
      if(out){if(!was){o.userData.rchL=o.layers.mask;o.layers.mask=0;this.hid.add(o);}o.userData.rchO=1;continue;}
      if(o.userData.rchO){o.userData.rchO=0;if(was)this.back(o);was=false;}if(ground(o))continue;if(o.geometry.isInstancedBufferGeometry&&!o.isInstancedMesh){if(o.geometry.attributes.aTree)wood(o);continue;}
      if(o.isInstancedMesh){if(!o.frustumCulled&&!/fence-/.test(o.name))continue;if((o.userData.rchI&&o.userData.rchI.L||o.count>11))few(o);}else{const q=pieces(o);if(q){trim(o,q);MINE.add(o);continue;}if(!o.frustumCulled)continue;}
      const far=edge(o)>lim(o)+(was?0:3);if(far===was)continue;if(far){o.userData.rchL=o.layers.mask;o.layers.mask=0;this.hid.add(o);}else this.back(o);}}
  back(o){this.hid.delete(o);if(!o.userData.mg&&!o.layers.mask)o.layers.mask=o.userData.rchL||1;}
  all(){hillGrass(null);for(const o of MINE)whole(o);MINE.clear();for(const o of [...this.hid])this.back(o);}
  off(fn){const was=LIMIT.on;LIMIT.on=false;this.all();try{return fn();}finally{LIMIT.on=was;this.wait=0;}}}
