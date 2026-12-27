// The modelled homes (tools/homes, Blender; owner 2026-12-18: "they look like they are in a roblox game… rule number one is the
// highest quality of detail"). Each design is one glTF with full detail (modelled tiles, trim, windows with frames and muntins,
// porches, railings) plus a lighter LOD copy. Every placed copy of a design is drawn by instancing: one InstancedMesh per material
// of the design, so a street of homes costs a few dozen draw calls. Within NEAR metres of the camera a home uses the full model,
// beyond it the LOD one; the full model is only downloaded once some home of that design comes near.
// Per-home colours: the design's paintable materials (paint_wall_*, paint_trim, paint_door, paint_shutter, paint_accent,
// tint_roof_*) carry near-white photo textures, and each copy multiplies them by its own palette through instanceColor.
import * as THREE from 'three';
import {batchReady} from './merge.js';
import {gltfLoader} from './gltf.js';
import {manager as mgr} from './stream.js';
import {HOME_GLB} from './homeCatalog.js';
import {share,shareTextures} from './matCache.js';
export {HOME_GLB};
export const NEAR=70;            // metres: full detail inside, LOD outside
const HYST=6;                    // a home switches back to LOD only past NEAR + HYST, so it never flickers at the edge
// material name -> palette key
export function paintKey(name){const n=(name||'').toLowerCase();
  if(n.startsWith('paint_wall'))return 'wall';if(n.startsWith('paint_trim'))return 'trim';if(n.startsWith('paint_door'))return 'door';
  if(n.startsWith('paint_shutter'))return 'shut';if(n.startsWith('paint_accent'))return 'acc';if(n.startsWith('paint_body'))return 'body';if(n.startsWith('tint_roof'))return 'roof';return null;}
const cache={};
// url -> Promise<[{geo, mat, key}]>: every primitive of the model, its transform baked in
// forget a model's file (traffic's rotating pool): its geometry leaves memory; shared materials and textures stay
export function unloadParts(url){const pr=cache[url];if(!pr)return;delete cache[url];pr.then(parts=>{for(const p of parts)p.geo.dispose();}).catch(()=>{});}
export function loadParts(url){if(cache[url])return cache[url];
  return cache[url]=gltfLoader(mgr).loadAsync(url).then(g=>{const parts=[];g.scene.updateMatrixWorld(true);shareTextures(g.scene);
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
export const TINY=95;            // past this a home is drawn from its lightest model (bake-tiny.mjs)
const WHITE=new THREE.Color(1,1,1);
// The instances of every design. homes: [{id, m: Matrix4 (world placement), pal: {wall, trim, …} colours, x, z}]
export class HomeInstances{
  constructor(parent,{shadows=true,area='suburbs',near=NEAR,cull=Infinity,name='homes-glb',thin=false}={}){this.nearM=near;this.cull=cull;this.thin=thin;this.area=area;this.group=new THREE.Group();this.group.name=name;this.group.userData.areaFixed=area;parent.add(this.group);
    this.shadows=shadows;this.items=[];this.byDesign={};this.ready={};this.cam=null;}
  set(items){this.items=items;for(const it of items)if(it.near===undefined)it.near=false;
    const ids=new Set(items.map(i=>i.id));
    for(const id of Object.keys(this.byDesign))if(!ids.has(id))this.drop(id);
    for(const id of ids){const d=this.byDesign[id]||(this.byDesign[id]={near:null,far:null,tiny:null,cap:0});const n=items.filter(i=>i.id===id).length;
      if(n>d.cap){const hadNear=!!(d.near||d.nearP);for(const k of ['near','far','tiny']){if(d[k])this.free(d[k]);d[k]=null;d[k+'P']=null;}d.cap=Math.max(n,Math.ceil(d.cap*1.5));if(hadNear)this.build(id,'near');}
      if(!d.far&&!d.farP)this.build(id,'far');}
    this.layout(true);}
  drop(id){const d=this.byDesign[id];if(!d)return;for(const k of ['near','far','tiny'])if(d[k])this.free(d[k]);delete this.byDesign[id];}
  free(meshes){if(Array.isArray(meshes))for(const m of meshes){m.removeFromParent();m.dispose();}}
  // make the InstancedMeshes of one design's near or far model once its file has loaded
  build(id,kind){const c=HOME_GLB[id],d=this.byDesign[id];if(!c||!d||d[kind+'P'])return;
    const cap=d.cap;d[kind+'P']=loadParts(kind==='near'?c.url:kind==='tiny'?c.tiny:c.lod).then(parts=>{const dd=this.byDesign[id];if(!dd||dd!==d||d.cap!==cap||d[kind])return;
      const ms=parts.map(p=>{const leafy=this.thin&&kind==='far'&&/leaf|blade|petal|flower/.test(p.mat.name);const m=new THREE.InstancedMesh(leafy?fewer(p.geo,6):p.geo,p.mat,d.cap);m.count=0;m.castShadow=this.shadows&&!leafy;m.receiveShadow=true;
        m.frustumCulled=true;m.userData.paint=p.key;m.userData.local=p.local;m.name=`home-${id}-${kind}-${p.mat.name}`;m.userData.areaFixed=this.area;
        m.instanceColor=new THREE.InstancedBufferAttribute(new Float32Array(d.cap*3).fill(1),3);this.group.add(m);return m;});
      d[kind]=ms;this.layout();}).catch(e=>{console.warn('home model',id,kind,e&&e.message);});}
  // camera moved: switch homes between near and far, load near models on demand
  update(cx,cz){this.cam=[cx,cz];let ch=false;
    for(const it of this.items){const dd=Math.hypot(it.x-cx,it.z-cz),nr=it.near?dd<this.nearM+HYST:dd<this.nearM,gone=dd>(it.cull||this.cull)+(it.gone?0:HYST),ty=!!HOME_GLB[it.id].tiny&&dd>TINY-(it.tiny?HYST:0);if(nr!==it.near||gone!==!!it.gone||ty!==!!it.tiny){it.near=nr;it.gone=gone;it.tiny=ty;ch=true;}
      if(nr){const d=this.byDesign[it.id];if(d&&!d.near&&!d.nearP)this.build(it.id,'near');}
      if(ty){const d=this.byDesign[it.id];if(d&&!d.tiny&&!d.tinyP)this.build(it.id,'tiny');}}
    if(ch||this.again){this.again=false;this.layout(false);}}
  layout(fresh=false){for(const [id,d] of Object.entries(this.byDesign)){const mine=this.items.filter(i=>i.id===id&&!i.gone);
      const nearOk=!!d.near&&batchReady(d.near);if(d.near&&!nearOk)this.again=true;const tinyOk=!!d.tiny&&batchReady(d.tiny);if(d.tiny&&!tinyOk)this.again=true;const near=nearOk?mine.filter(i=>i.near):[],tiny=tinyOk?mine.filter(i=>i.tiny&&!i.near):[],far=mine.filter(i=>!(nearOk&&i.near)&&!(tinyOk&&i.tiny&&!i.near));
      for(const [kind,list] of [['near',near],['far',far],['tiny',tiny]]){const ms=d[kind];if(!ms)continue;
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
