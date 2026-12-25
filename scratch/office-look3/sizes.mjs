// node sizes.mjs [key…] : real size (w × h × d, after its fit) of the furniture in estateCatalog.js, read from the glTF bounds
import fs from 'fs';import path from 'path';import {ECAT} from './src/estateCatalog.js';
export function size(key){const d=ECAT[key];if(!d||d.type==='obj'||!fs.existsSync(d.url))return null;const b=fs.readFileSync(d.url);let j;
  if(d.url.endsWith('.glb')){const n=b.readUInt32LE(12);j=JSON.parse(b.subarray(20,20+n));}else j=JSON.parse(b);
  let mn=[1e9,1e9,1e9],mx=[-1e9,-1e9,-1e9];const nodes=j.nodes||[];
  const mul=(a,b)=>{const o=[];for(let c=0;c<4;c++)for(let r=0;r<4;r++){let s=0;for(let k=0;k<4;k++)s+=a[k*4+r]*b[c*4+k];o.push(s);}return o;};
  const mat=n=>{if(n.matrix)return n.matrix;const [x,y,z,w]=n.rotation||[0,0,0,1],[a,b,c]=n.scale||[1,1,1],[p,q,r]=n.translation||[0,0,0];
    return [(1-2*(y*y+z*z))*a,2*(x*y+z*w)*a,2*(x*z-y*w)*a,0,2*(x*y-z*w)*b,(1-2*(x*x+z*z))*b,2*(y*z+x*w)*b,0,2*(x*z+y*w)*c,2*(y*z-x*w)*c,(1-2*(x*x+y*y))*c,0,p,q,r,1];};
  const go=(i,M)=>{const n=nodes[i],T=mul(M,mat(n));if(n.mesh!=null)for(const p of j.meshes[n.mesh].primitives){const a=j.accessors[p.attributes.POSITION];const nz=a.normalized?({5122:32767,5120:127,5123:65535,5121:255}[a.componentType]||1):1;
      for(let k=0;k<8;k++){const v=[k&1?a.max[0]:a.min[0],k&2?a.max[1]:a.min[1],k&4?a.max[2]:a.min[2]].map(q=>q/nz);for(let r=0;r<3;r++){const q=T[r]*v[0]+T[4+r]*v[1]+T[8+r]*v[2]+T[12+r];mn[r]=Math.min(mn[r],q);mx[r]=Math.max(mx[r],q);}}}
    for(const c of n.children||[])go(c,T);};
  for(const r of j.scenes[j.scene||0].nodes)go(r,[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1]);
  const s=[0,1,2].map(i=>mx[i]-mn[i]),f=d.fit||{},k=f.h?f.h/s[1]:f.w?f.w/s[0]:f.d?f.d/s[2]:1;return s.map(v=>+(v*k).toFixed(2));}
// how sharp each photo of a furniture piece needs to be (pack-city.mjs, owner 2026-12-21: the lag). A 25 cm picture frame carried nine
// 1024 px photos (40 MB of graphics memory), more than the couch. One pixel per millimetre of the piece's longest side, rounded up to
// 256 / 512 / 1024, is still sharper than the screen can show with the camera right up on it. Photos shared by pieces take the largest.
export function photoCaps(){const out={};for(const k in ECAT){const d=ECAT[k];if(!d.url.endsWith('.gltf')||!fs.existsSync(d.url))continue;const s=size(k);if(!s)continue;
  const want=Math.max(...s)*1024,px=want<=256?256:want<=512?512:1024,j=JSON.parse(fs.readFileSync(d.url));
  for(const im of j.images||[]){if(!im.uri||im.uri.startsWith('data:'))continue;const f=path.join(path.dirname(d.url),decodeURI(im.uri));out[f]=Math.max(out[f]||0,px);}}return out;}
if(process.argv[1].endsWith('sizes.mjs')){const K=process.argv.slice(2);for(const k of K.length?K:Object.keys(ECAT)){const s=size(k);console.log(k,s?s.join(' x '):'-');}}
