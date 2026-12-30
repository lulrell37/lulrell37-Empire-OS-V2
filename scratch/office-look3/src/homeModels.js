// The modelled homes (tools/homes, Blender; owner 2026-12-18: "they look like they are in a roblox game… rule number one is the
// highest quality of detail"). Each design is one glTF with full detail (modelled tiles, trim, windows with frames and muntins,
// porches, railings) plus a lighter LOD copy. Every placed copy of a design is drawn by instancing: one InstancedMesh per material
// of the design, so a street of homes costs a few dozen draw calls. Inside the circle round him a home uses the full model,
// outside it the simpler one; the full model is only there while some home of that design is inside.
// Per-home colours: the design's paintable materials (paint_wall_*, paint_trim, paint_door, paint_shutter, paint_accent,
// tint_roof_*) carry near-white photo textures, and each copy multiplies them by its own palette through instanceColor.
import {sunFirst,sunStamp} from './shadowCull.js';import * as THREE from 'three';
import {batchReady,back} from './merge.js';import {isDrawn} from './areas.js';
import {gltfLoader} from './gltf.js';
import {manager as mgr} from './stream.js';
import {HOME_GLB} from './homeCatalog.js';
import {share,shareTextures} from './matCache.js';
import {LEAST,near as inside} from './centre.js';import {REACH} from './reach.js';import {FULL} from './full.js';import {full,further,nearest,leave,stay,waited} from './levels.js';
export {HOME_GLB};
// material name -> palette key
export function paintKey(name){const n=(name||'').toLowerCase();
  if(n.startsWith('paint_wall'))return 'wall';if(n.startsWith('paint_trim'))return 'trim';if(n.startsWith('paint_door'))return 'door';
  if(n.startsWith('paint_shutter'))return 'shut';if(n.startsWith('paint_accent'))return 'acc';if(n.startsWith('paint_body'))return 'body';if(n.startsWith('tint_roof'))return 'roof';return null;}
const cache={};
// url -> Promise<[{geo, mat, key}]>: every primitive of the model, its transform baked in
// forget a model's file (traffic's rotating pool): its geometry leaves memory; shared materials and textures stay
export function unloadParts(url){const pr=cache[url];if(!pr)return;delete cache[url];pr.then(parts=>{for(const p of parts){p.geo.userData.dead=true;p.geo.dispose();}}).catch(()=>{});}
export function loadParts(url){if(cache[url])return cache[url].then(ps=>{for(const p of ps)back(p.geo);return ps;});   // (someone else wants it too: its points are in the page for them)
  const get=()=>gltfLoader(mgr).loadAsync(url);
  return cache[url]=(/_(lod|tiny|imp)\.glb$/.test(url)?further(get):get()).then(g=>{const parts=[];g.scene.updateMatrixWorld(true);shareTextures(g.scene);
    g.scene.traverse(o=>{if(!o.isMesh)return;const geo=o.geometry,local=o.matrixWorld.clone();   // kept quantized (compact): the node's matrix goes into each instance's
      for(const m of [].concat(o.material)){if(m.map)m.map.colorSpace=THREE.SRGBColorSpace;m.envMapIntensity=m.envMapIntensity??1;
        if(/glass/i.test(m.name)){m.transparent=false;}}
      const mat=share(o.material);parts.push({geo,mat,local,key:paintKey(mat.name)});});
    return parts;});}

// a bed of flowers across the street: one leaf in k, each as big as the ones left out, so it is as full as before for a sixth of the work
export function fewer(g,k){const P=g.attributes.position,I=g.index;if(!P||!I||I.count<900)return g;if(g.userData.fewer)return g.userData.fewer;const n=Math.floor(I.count/3/k),out=new THREE.BufferGeometry(),s=Math.sqrt(k),ids=[];for(let t=0;t<n;t++){const q=(t*k+(t*7)%k)*3;ids.push(I.getX(q),I.getX(q+1),I.getX(q+2));}
  for(const nm in g.attributes){const A=g.attributes[nm],z=A.itemSize,arr=new (A.isInterleavedBufferAttribute?A.data.array:A.array).constructor(ids.length*z),B=new THREE.BufferAttribute(arr,z,A.normalized),get=['getX','getY','getZ','getW'],set=['setX','setY','setZ','setW'];ids.forEach((v,i)=>{for(let c=0;c<z;c++)B[set[c]](i,A[get[c]](v));});
    if(nm==='position')for(let t=0;t<n;t++)for(let c=0;c<3;c++){const a=B[get[c]](t*3),b=B[get[c]](t*3+1),d=B[get[c]](t*3+2),m=(a+b+d)/3,lim=B.normalized?1:Infinity;[a,b,d].forEach((v,j)=>B[set[c]](t*3+j,Math.max(-lim,Math.min(lim,m+(v-m)*s))));}
    out.setAttribute(nm,B);}
  out.setIndex(new THREE.BufferAttribute(ids.length>65535?Uint32Array.from(ids,(_,i)=>i):Uint16Array.from(ids,(_,i)=>i),1));out.computeBoundingSphere();return g.userData.fewer=out;}
const simple=c=>LEAST&&c.tiny||c.lod;   // what stands outside the circle (centre.js)
// the little things of a yard, across the street and further: a dot on the screen, so past this many metres they aren't drawn at all (owner, 2026-12-28: "how about no trinagles in simpler version places?").
// What makes the outline of a yard (fence, shed, patio, swing, hoop) stays, as its lightest version.
const LITTLE=/^yd_(bath|bed2?|bins|mail2?|veg)$/,SEEN=60;
const WHITE=new THREE.Color(1,1,1);
// The instances of every design. homes: [{id, m: Matrix4 (world placement), pal: {wall, trim, …} colours, x, z}]
export class HomeInstances{
  constructor(parent,{shadows=true,area='suburbs',name='homes-glb',thin=false}={}){this.thin=thin;this.area=area;this.group=new THREE.Group();this.group.name=name;this.group.userData.areaFixed=area;parent.add(this.group);
    this.shadows=shadows;this.items=[];this.byDesign={};this.ready={};this.cam=null;}
  set(items){this.items=items;for(const it of items){if(it.near===undefined)it.near=false;const e=it.m.elements;it.yaw=Math.atan2(e[8],e[10]);it.sx=Math.hypot(e[0],e[1],e[2]);it.y=e[13];}
    const ids=new Set(items.map(i=>i.id));
    for(const id of Object.keys(this.byDesign))if(!ids.has(id))this.drop(id);
    for(const id of ids){const d=this.byDesign[id]||(this.byDesign[id]={near:null,far:null,cap:0});const n=items.filter(i=>i.id===id).length;
      if(n>d.cap){const hadNear=!!(d.near||d.nearP);for(const k of ['near','far']){if(d[k])this.free(d[k]);d[k]=null;d[k+'P']=null;}d.cap=Math.max(n,Math.ceil(d.cap*1.5));if(hadNear)this.build(id,'near');}
      if(!d.far&&!d.farP)this.build(id,'far');}
    this.layout(true);}
  drop(id){const d=this.byDesign[id];if(!d)return;for(const k of ['near','far'])if(d[k])this.free(d[k]);delete this.byDesign[id];}
  free(meshes){if(Array.isArray(meshes))for(const m of meshes){m.removeFromParent();m.dispose();}}
  // make the InstancedMeshes of one design's near or far model once its file has loaded
  build(id,kind){const c=HOME_GLB[id],d=this.byDesign[id];if(!c||!d||d[kind+'P'])return;
    const cap=d.cap;d[kind+'P']=(kind==='near'?full(()=>nearest(this.items.filter(i=>i.id===id),c),()=>loadParts(c.url)):loadParts(simple(c))).then(parts=>{if(!parts){d.nearP=null;return;}const dd=this.byDesign[id];if(!dd||dd!==d||d.cap!==cap||d[kind]||this.asleep)return;
      const ms=parts.map(p=>{const leafy=this.thin&&kind==='far'&&!(LEAST&&c.tiny)&&/leaf|blade|petal|flower/.test(p.mat.name);const m=new THREE.InstancedMesh(leafy?fewer(p.geo,6):p.geo,p.mat,d.cap);m.count=0;m.castShadow=this.shadows&&!leafy;m.receiveShadow=true;
        m.frustumCulled=true;m.userData.paint=p.key;m.userData.local=p.local;m.userData.mgGo=!leafy;m.name=`home-${id}-${kind}-${p.mat.name}`;m.userData.areaFixed=this.area;
        m.instanceColor=new THREE.InstancedBufferAttribute(new Float32Array(d.cap*3).fill(1),3);this.group.add(m);return m;});
      d[kind]=ms;this.layout();}).catch(e=>{console.warn('home model',id,kind,e&&e.message);});}
  // camera moved: switch homes between near and far, load near models on demand
  // the place these homes stand in isn't drawn: their models leave memory; on his way back the far ones come first (owner, 2026-12-27: "Nothing should be in memeory unless im there")
  reload(){for(const [id,d] of Object.entries(this.byDesign)){const c=HOME_GLB[id];if(!c)continue;for(const k of ['near','far'])if(d[k]){this.free(d[k]);d[k]=null;d[k+'P']=null;unloadParts(k==='near'?c.url:simple(c));}if(!this.asleep)this.build(id,'far');}}
  rest(){const off=!isDrawn(this.area);if(off===!!this.asleep)return off;this.asleep=off;for(const [id,d] of Object.entries(this.byDesign)){const c=HOME_GLB[id];if(!c)continue;if(!off){this.build(id,'far');continue;}
      for(const k of ['near','far'])if(d[k]||d[k+'P']){if(d[k])this.free(d[k]);d[k]=null;d[k+'P']=null;unloadParts(k==='near'?c.url:simple(c));}}return off;}
  update(cx,cz){this.cam=[cx,cz];if(this.rest())return;let ch=false;const want=new Set();
    for(const it of this.items){const c=HOME_GLB[it.id],d=this.byDesign[it.id];if(!c||!d)continue;const nr=inside(it,c,cx,cz);if(nr!==it.near){it.near=nr;ch=true;}{const x=it.m.elements[12]-cx,z=it.m.elements[14]-cz,far=!FULL&&this.thin&&LITTLE.test(it.id)?SEEN:REACH?REACH+(this.thin?3:9):1e9,off=x*x+z*z>(it.off?far:far+4)**2;if(off!==!!it.off){it.off=off;ch=true;}}if(nr)want.add(it.id);waited(it,nr,!!d.near,'home',it.id);}
    for(const [id,d] of Object.entries(this.byDesign)){if(want.has(id)){stay(d);if(!d.near)this.build(id,'near');}else if(d.near)leave(d,()=>{if(this.byDesign[id]!==d||!d.near)return;this.free(d.near);d.near=null;d.nearP=null;unloadParts(HOME_GLB[id].url);this.layout(false);});}
    if(ch||this.again){this.again=false;this.layout(false);}
    else if(this.shadows&&(this.sunN!==sunStamp()||!this.at||Math.hypot(this.at[0]-cx,this.at[1]-cz)>8)){this.sunN=sunStamp();this.at=[cx,cz];const f=this.onChange;this.onChange=null;this.layout(false);this.onChange=f;}}   // which of them the sun's map holds
  layout(fresh=false){for(const [id,d] of Object.entries(this.byDesign)){const mine=this.items.filter(i=>i.id===id);
      const nearOk=!!d.near&&batchReady(d.near);if(d.near&&!nearOk)this.again=true;const near=nearOk?mine.filter(i=>i.near):[],far=mine.filter(i=>!i.off&&!(nearOk&&i.near));
      for(const [kind,list] of [['near',near],['far',far]]){const ms=d[kind];if(!ms)continue;if(this.shadows)sunFirst(list,HOME_GLB[id].size,ms);
        for(const m of ms){const key=m.userData.paint;m.count=list.length;m.visible=list.length>0;
          // the same homes in the same places and paint as last time: nothing is written or sent to the graphics chip again (2026-12-27, the lag)
          {const W=m.userData.was||(m.userData.was=[]);let same=W.length===list.length*3;list.forEach((it,i)=>{const p=key&&it.pal[key]||null;if(W[i*3]!==it||W[i*3+1]!==it.m||W[i*3+2]!==p){same=false;W[i*3]=it;W[i*3+1]=it.m;W[i*3+2]=p;}});W.length=list.length*3;if(same&&!fresh)continue;}
          const L=m.userData.local,T=new THREE.Matrix4();list.forEach((it,i)=>{m.setMatrixAt(i,L?T.multiplyMatrices(it.m,L):it.m);m.setColorAt(i,key&&it.pal[key]?it.pal[key]:WHITE);});
          m.instanceMatrix.needsUpdate=true;if(m.instanceColor)m.instanceColor.needsUpdate=true;m.computeBoundingSphere();m.visible=list.length>0;}}}
    if(this.onChange)this.onChange();}
  // promise: every design in use has its LOD model up (stills and tests wait on it)
  whenReady(){return Promise.all(Object.values(this.byDesign).map(d=>d.farP||Promise.resolve()));}
  stats(){const o={};for(const [id,d] of Object.entries(this.byDesign))o[id]={near:d.near?d.near[0]&&d.near[0].count:'-',far:d.far?d.far[0]&&d.far[0].count:'-'};return o;}
}
