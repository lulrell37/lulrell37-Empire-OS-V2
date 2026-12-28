// The pictures people wear (assets/sim: skin, relief, clothes), packed for the graphics chip like the city's (ktx.js; made by ktx-pack.mjs): one person's skin was some
// 385 MB there as plain pictures, about a quarter of that packed, with no second copy held by the page. The code reads a colour picture back to tint skin and cloth, which a
// packed one can't do, so each of those has a small plain copy beside it (`<path>@small`): readable(t) is what to read. ?q=low and a chip that reads none keep the plain ones.
import * as THREE from 'three';
import {url} from './stream.js';
import {near,SMALL} from './nearPics.js';
import {hasKtx,loadKtx,wear,photo,putUp,back,onChip} from './ktx.js';
const plain=u=>new Promise((res,rej)=>new THREE.TextureLoader().load(u,res,undefined,()=>rej(new Error('no picture '+u))));
export const readable=t=>t.userData.small||t.image;
export async function simTex(k,srgb,flip=true){let t=null;
  if(hasKtx(k)&&(!srgb||url(k+'@small'))){const [d,s]=await Promise.all([loadKtx(k,SMALL),srgb?plain(url(k+'@small')).catch(()=>null):null]);if(d&&(s||!srgb)){t=wear(new THREE.Texture(photo(d)),d);if(s)t.userData.small=s.image;t.needsUpdate=true;near(t,d);}}
  if(!t){t=await plain(url(k)||k);t.flipY=flip;}
  t.colorSpace=srgb?THREE.SRGBColorSpace:THREE.NoColorSpace;t.wrapS=t.wrapT=THREE.RepeatWrapping;t.anisotropy=8;return t;}
// what this body wears, on the chip before it is shown (only that: the cache holds other people's too)
export async function ready(root){const S=new Set();root.traverse(o=>{for(const m of [].concat(o.material||[]))for(const k in m){const t=m[k];if(t&&t.isTexture&&t.photo&&!onChip(t))S.add(t);}});
  await Promise.all([...S].map(t=>back(t.photo)));for(const t of S)putUp(t);return S.size;}
