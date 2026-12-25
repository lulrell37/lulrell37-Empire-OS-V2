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

const WHITE=new THREE.Color(1,1,1);
// The instances of every design. homes: [{id, m: Matrix4 (world placement), pal: {wall, trim, …} colours, x, z}]
export class HomeInstances{
  constructor(parent,{shadows=true,area='suburbs',near=NEAR,cull=Infinity,name='homes-glb'}={}){this.nearM=near;this.cull=cull;this.area=area;this.group=new THREE.Group();this.group.name=name;this.group.userData.areaFixed=area;parent.add(this.group);
    this.shadows=shadows;this.items=[];this.byDesign={};this.ready={};this.cam=null;}
  set(items){this.items=items;for(const it of items)if(it.near===undefined)it.near=false;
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
    const cap=d.cap;d[kind+'P']=loadParts(kind==='near'?c.url:c.lod).then(parts=>{const dd=this.byDesign[id];if(!dd||dd!==d||d.cap!==cap||d[kind])return;
      const ms=parts.map(p=>{const m=new THREE.InstancedMesh(p.geo,p.mat,d.cap);m.count=0;m.castShadow=this.shadows;m.receiveShadow=true;
        m.frustumCulled=true;m.userData.paint=p.key;m.userData.local=p.local;m.name=`home-${id}-${kind}-${p.mat.name}`;m.userData.areaFixed=this.area;
        m.instanceColor=new THREE.InstancedBufferAttribute(new Float32Array(d.cap*3).fill(1),3);this.group.add(m);return m;});
      d[kind]=ms;this.layout(true);}).catch(e=>{console.warn('home model',id,kind,e&&e.message);});}
  // camera moved: switch homes between near and far, load near models on demand
  update(cx,cz){this.cam=[cx,cz];let ch=false;
    for(const it of this.items){const dd=Math.hypot(it.x-cx,it.z-cz),nr=it.near?dd<this.nearM+HYST:dd<this.nearM,gone=dd>this.cull+(it.gone?0:HYST);if(nr!==it.near||gone!==!!it.gone){it.near=nr;it.gone=gone;ch=true;}
      if(nr){const d=this.byDesign[it.id];if(d&&!d.near&&!d.nearP)this.build(it.id,'near');}}
    if(ch||this.again){this.again=false;this.layout(false);}}
  layout(){for(const [id,d] of Object.entries(this.byDesign)){const mine=this.items.filter(i=>i.id===id&&!i.gone);
      const nearOk=!!d.near&&batchReady(d.near);if(d.near&&!nearOk)this.again=true;const near=nearOk?mine.filter(i=>i.near):[],far=nearOk?mine.filter(i=>!i.near):mine;
      for(const [kind,list] of [['near',near],['far',far]]){const ms=d[kind];if(!ms)continue;
        for(const m of ms){const key=m.userData.paint;m.count=list.length;
          const L=m.userData.local,T=new THREE.Matrix4();list.forEach((it,i)=>{m.setMatrixAt(i,L?T.multiplyMatrices(it.m,L):it.m);m.setColorAt(i,key&&it.pal[key]?it.pal[key]:WHITE);});
          m.instanceMatrix.needsUpdate=true;if(m.instanceColor)m.instanceColor.needsUpdate=true;m.computeBoundingSphere();m.visible=list.length>0;}}}
    if(this.onChange)this.onChange();}
  // promise: every design in use has its LOD model up (stills and tests wait on it)
  whenReady(){return Promise.all(Object.values(this.byDesign).map(d=>d.farP||Promise.resolve()));}
  stats(){const o={};for(const [id,d] of Object.entries(this.byDesign))o[id]={near:d.near?d.near[0]&&d.near[0].count:'-',far:d.far?d.far[0]&&d.far[0].count:'-'};return o;}
}
