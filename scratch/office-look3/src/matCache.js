import * as THREE from 'three';
import {cutaway} from './textures.js';
// One copy of each Blender material (owner's tablet memory): the house designs (homeModels.js) and the downtown facade kit
// (facadeKit.js) are separate glTF files that each embed the same photo materials (paint_trim, glass, brick, the roof tiles…).
// share(m) returns the first material loaded under that name and frees the duplicate's textures, so a texture is in memory once.
// Both lists only remember what somebody still uses (weak), so a place he left can really go (owner, 2026-12-27: "Nothing should be in memeory unless im there").
const weak=typeof WeakRef==='function'?o=>new WeakRef(o):o=>({deref:()=>o}),MATS=new Map();
function freeMaps(m){for(const k of Object.keys(m)){const v=m[k];if(v&&v.isTexture){v.dispose();if(v.image&&v.image.close&&!v.source.shared)try{v.image.close();}catch{}}}m.dispose();}
export function share(m){if(!m||!m.name)return m;const have=(MATS.get(m.name)||{deref(){}}).deref();if(have&&have!==m){freeMaps(m);return have;}if(!have)MATS.set(m.name,weak(m));if(!m.userData.cutaway)cutaway(m,{lot:true});return m;}   // the kit's and the houses' walls drop with the walls button
export function shareAll(mat){return Array.isArray(mat)?mat.map(share):share(mat);}
export const materialCount=()=>MATS.size;
// A quantized glTF (KHR_mesh_quantization: 16-bit normalized positions, 10-bit normals) keeps its scale on the node. Baking the
// node's matrix into such a geometry writes values past ±1 into a normalized integer array, where they are clipped, so every
// piece comes out squashed into a 2 m box. Turn the attributes into plain floats before baking anything into them.
export function floatGeo(geo){
  for(const [k,a] of Object.entries(geo.attributes)){
    if(a.array instanceof Float32Array&&!a.isInterleavedBufferAttribute&&!a.normalized)continue;
    const n=a.count,s=a.itemSize,out=new Float32Array(n*s),get=[a.getX,a.getY,a.getZ,a.getW];
    for(let i=0;i<n;i++)for(let c=0;c<s;c++)out[i*s+c]=get[c].call(a,i);   // getX… undo the normalization
    geo.setAttribute(k,new THREE.BufferAttribute(out,s));}
  return geo;}
// One copy of each named texture (owner's tablet memory): the interior fixtures, houses, props and characters are separate glTF
// files that embed the same photo textures (Wood051, Marble021, Plaster003, the character eyelashes…); the penthouse alone held
// Wood051 fourteen times. shareTextures(root) swaps every named texture for the first one loaded with the same name, size and
// settings and frees the duplicate (2.3 GB of city textures came down by ~1.5 GB). Unnamed textures are left alone.
const TEX=new Map();let texSaved=0;
const texKey=t=>{const im=t.image;if(!t.name||!im||!im.width)return null;return [t.name,im.width,im.height,t.colorSpace,t.flipY,t.wrapS,t.wrapT,t.channel||0].join('|');};
// Two pictures are the same one only when they LOOK the same: names clash (all twelve street bodies call their sheet "people", so every person in
// the crowd wore the first one's skin and clothes until 2026-12-25). A photo with a file of its own is known by its address (reading its spots back cost 40 of the 110 seconds a check of the city took to open, 2026-12-28), anything else by 8 x 8 spots of it.
let spotC=null;const SPOTS=new WeakMap();
function spots(t){const im=t.image,S=t.source;if(S.at)return 'at:'+S.at;if(t.photo)return 'at:'+t.photo.u;if(SPOTS.has(S))return SPOTS.get(S);if(im.ask||t.isCompressedTexture)return null;let d=null;
  try{if(!spotC){const c=document.createElement('canvas');c.width=c.height=8;spotC=c.getContext('2d',{willReadFrequently:true});}spotC.clearRect(0,0,8,8);spotC.drawImage(im,0,0,8,8);d=spotC.getImageData(0,0,8,8).data;}catch(e){}
  SPOTS.set(S,d);return d;}
function alike(a,b){const x=spots(a),y=spots(b);if(typeof x==='string'||typeof y==='string')return x===y;if(!x||!y)return a.source===b.source;for(let i=0;i<256;i++)if(Math.abs(x[i]-y[i])>9)return false;return true;}
export function shareTex(t){const k=texKey(t);if(!k)return t;let L=TEX.get(k);if(!L)TEX.set(k,L=[]);const live=[];for(let i=L.length;i--;){const h=L[i].deref();if(h)live.unshift(h);else L.splice(i,1);}if(live.includes(t))return t;const have=live.find(h=>alike(h,t));
  // the duplicate's image is not closed: another texture of the same file may share it; once nothing refers to it the browser frees it
  if(have){texSaved+=t.image.width*t.image.height*4;t.dispose();return have;}
  L.push(weak(t));return t;}
// ?q=low (weak devices, the 8 GB build machine's checks): model textures at most 512 px, as the old exports were (owner, 2026-12-18:
// houses now export at full 1024 for "make everything look 4k"). Done once per image, before it reaches the GPU.
const HIRS=typeof location!=='undefined'&&new URLSearchParams(location.search).get('hitex')==='rs';
const LOW=typeof location!=='undefined'&&new URLSearchParams(location.search).get('q')==='low'&&new URLSearchParams(location.search).get('hitex')!=='1',SHRUNK=new WeakSet();
// ?q=low&pic=128: the loading tests hold every shape but only small pictures, so they fit beside everything else on the build machine
const PIC=LOW&&+new URLSearchParams(location.search).get('pic')||512;
function lowCap(t){const im=t.image;if(!LOW||t.isCompressedTexture||!im||SHRUNK.has(t.source)||!(im.width>PIC)||typeof document==='undefined')return;
  const k=PIC/Math.max(im.width,im.height),c=document.createElement('canvas');c.width=Math.round(im.width*k);c.height=Math.round(im.height*k);
  try{c.getContext('2d').drawImage(im,0,0,c.width,c.height);if(im.close)im.close();t.image=c;SHRUNK.add(t.source);t.needsUpdate=true;}catch(e){}}
export const picCap=t=>{if(PIC<512)lowCap(t);return t;};   // the same for a picture that isn't in a model file (the trees': 18 of them, 2048 each)
export function shareTextures(root){if(!root)return root;
  const fix=m=>{for(const k of Object.keys(m)){const v=m[k];if(v&&v.isTexture&&!(HIRS&&/^rs_/.test(m.name)))lowCap(v);if(v&&v.isTexture){const s=shareTex(v);if(s!==v){
      // a shared texture may carry another file's offset/repeat; keep this material's own transform by cloning only when it differs
      if(!s.offset.equals(v.offset)||!s.repeat.equals(v.repeat)||s.rotation!==v.rotation){const c=s.clone();c.offset.copy(v.offset);c.repeat.copy(v.repeat);c.rotation=v.rotation;c.source=s.source;m[k]=c;}
      else m[k]=s;m.needsUpdate=true;}}}};
  root.traverse(o=>{if(o.material)for(const m of [].concat(o.material))fix(m);});return root;}
export const textureStats=()=>({shared:[...TEX.values()].reduce((n,l)=>n+l.filter(r=>r.deref()).length,0),savedMB:Math.round(texSaved/1e6)});
