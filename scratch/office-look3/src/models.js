// Real model files from the approved CC0 packs (see catalog.mjs). Loads once, clones per placement.
import * as THREE from 'three';
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js';
import {OBJLoader} from 'three/examples/jsm/loaders/OBJLoader.js';
import {MTLLoader} from 'three/examples/jsm/loaders/MTLLoader.js';
import {CAT} from './catalog.mjs';

const cache=new Map(),ready=new Map();
export const used=[]; // every placement: {key,pack,file,room,x,z}
export const failed=[];
let BASE='../assets/';
export const setBase=b=>{BASE=b.endsWith('/')?b:b+'/';};
function urlOf(m){return m.pack==='kenney'?`${BASE}kenney/${m.file}.obj`:m.pack==='kaykit'?`${BASE}kaykit/${m.file}.gltf`:m.pack==='quaternius'?`${BASE}quaternius/${m.dir}/${m.file}.glb`:`${BASE}ph/${m.file}/${m.file}.gltf`;}
function normalize(root,fit){
  const g=new THREE.Group();g.add(root);root.updateMatrixWorld(true);const b=new THREE.Box3().setFromObject(root),s=b.getSize(new THREE.Vector3()),c=b.getCenter(new THREE.Vector3());
  let k=1;if(fit){if(fit.h)k=fit.h/(s.y||1);else if(fit.w)k=fit.w/(s.x||1);else if(fit.d)k=fit.d/(s.z||1);}
  root.position.set(-c.x,-b.min.y,-c.z);const w=new THREE.Group();w.add(g);g.scale.setScalar(k);
  // keep pivot at base centre; remember size (scaled) for placement maths
  w.userData.size=s.clone().multiplyScalar(k);root.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true;const ms=Array.isArray(o.material)?o.material:[o.material];ms.forEach(m=>{if(m&&m.map)m.map.anisotropy=4;});}});
  return w;}
async function loadProto(key){
  const m=CAT[key];if(!m)throw new Error('no model '+key);const url=urlOf(m);
  let root;
  if(m.pack==='kenney'){const mats=await new Promise((res,rej)=>new MTLLoader().load(url.replace('.obj','.mtl'),res,undefined,rej));mats.preload();const ol=new OBJLoader();ol.setMaterials(mats);root=await new Promise((res,rej)=>ol.load(url,res,undefined,rej));
    root.traverse(o=>{if(o.isMesh){const ms=Array.isArray(o.material)?o.material:[o.material];ms.forEach(x=>{x.side=THREE.DoubleSide;});}});}
  else{const gl=await new Promise((res,rej)=>new GLTFLoader().load(url,res,undefined,rej));root=gl.scene;}
  return normalize(root,m.fit);}
export function proto(key){if(!cache.has(key))cache.set(key,loadProto(key).then(p=>{ready.set(key,p);return p;}).catch(e=>{failed.push(key+': '+(e.message||e));return null;}));return cache.get(key);}
export async function preload(keys){await Promise.all([...new Set(keys)].map(proto));}
const TINT=/fabric|cloth|seat|cushion|leather|colou?r|plastic|main|body|paint|sofa|couch/i;
// clone a loaded model; opts: fit override, tint (hex), emissive (hex)
export function place(key,{tint,emissive,fit,room}={}){const p=ready.get(key);if(!p)return null;
  const o=p.clone(true);o.userData.size=p.userData.size;
  if(fit){const s=p.userData.size,k=fit.h?fit.h/s.y:fit.w?fit.w/s.x:fit.d?fit.d/s.z:1;o.scale.setScalar(k);o.userData.size=s.clone().multiplyScalar(k);}
  if(tint||emissive){const cmap=new Map();o.traverse(m=>{if(!m.isMesh)return;const arr=Array.isArray(m.material)?m.material:[m.material];const out=arr.map(x=>{if(!cmap.has(x)){const c=x.clone();if(tint&&(TINT.test(x.name||'')||arr.length===1||!TINT.test(arr.map(a=>a.name).join(' ')))&&x.color){c.color=x.color.clone().lerp(new THREE.Color(tint),.7);}if(emissive){c.emissive=new THREE.Color(emissive);c.emissiveIntensity=.9;}cmap.set(x,c);}return cmap.get(x);});m.material=Array.isArray(m.material)?out:out[0];});}
  const m=CAT[key];used.push({key,pack:m.pack,file:m.file+(m.pack==='kenney'?'.obj':m.pack==='quaternius'?'.glb':'.gltf'),dir:m.dir||'',room:room||''});return o;}
