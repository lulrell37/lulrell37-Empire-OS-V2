// Photo materials for the city and the estates (ambientCG, CC0; packed by pack-city.mjs into window.__PACK).
// Real building facades (day photo + its lit windows at night), asphalt, paving, grass, siding, shingles, and the estates'
// stone, slate and rock. Every texture repeats in metres: geometry gives world-scale UVs (u,v = metres / tile).
import * as THREE from 'three';
import {cutaway} from './textures.js';
const PK=(typeof window!=='undefined'&&window.__PACK)||{};
const loader=new THREE.TextureLoader();const pending=[];
if(typeof window!=='undefined')window.__pbrReady=()=>Promise.all(pending);
const cache={};
function tex(path,srgb){if(cache[path])return cache[path];const url=PK[path];if(!url)return null;
  let done;pending.push(new Promise(r=>{done=r;setTimeout(r,15000);}));   // the timeout keeps a still from hanging on a bad image
  const t=loader.load(url,()=>done(),undefined,()=>done());
  t.wrapS=t.wrapT=THREE.RepeatWrapping;t.anisotropy=8;if(srgb)t.colorSpace=THREE.SRGBColorSpace;return cache[path]=t;}
export const has=p=>!!PK[p];
// a surface material: name = assets/city/surf/<name>; o = extra MeshStandardMaterial params
export function surface(name,o={}){const d=`assets/city/surf/${name}`;const map=tex(`${d}/color.jpg`,true);
  const m=new THREE.MeshStandardMaterial({map,normalMap:tex(`${d}/normal.jpg`),roughnessMap:tex(`${d}/rough.jpg`),roughness:1,vertexColors:true,color:map?0xffffff:0x999999,...o});
  if(o.normalScale!=null)m.normalScale=new THREE.Vector2(o.normalScale,o.normalScale);return cutaway(m);}
// a facade material: the day photo, and its own lit windows as the emission map (night strength set by main.js through winMats)
// tile = metres one texture repeat covers (square); floors = storeys in one repeat (3.6 m each)
export const FACADE={'018':{floors:6,look:'mid'},'019':{floors:6,look:'mid'},'020':{floors:6,look:'mid'},'024':{floors:6,look:'mid'},
  '021':{floors:12,look:'tall'},'022':{floors:12,look:'tall'},'025':{floors:12,look:'tall'},'023':{floors:8,look:'tall'}};
for(const k in FACADE)FACADE[k].tile=FACADE[k].floors*3.6;
const FM={};
export function facade(id){if(id in FM)return FM[id];const d=`assets/city/facade/${id}`;const map=tex(`${d}/color.jpg`,true);if(!map)return FM[id]=null;
  const metal=tex(`${d}/metal.jpg`);
  const m=new THREE.MeshStandardMaterial({map,normalMap:tex(`${d}/normal.jpg`),roughnessMap:tex(`${d}/rough.jpg`),roughness:1,metalnessMap:metal,metalness:metal?1:0,
    emissiveMap:tex(`${d}/emission.jpg`,true),emissive:0xffffff,emissiveIntensity:.05,vertexColors:true,envMapIntensity:1});
  return FM[id]=cutaway(m);}
export const ready=()=>Promise.all(pending);
// let a still wait on other async loads too (the road's asphalt paint)
export function track(p){pending.push(p);return p;}
