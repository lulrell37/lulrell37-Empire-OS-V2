// node test-split-glb.mjs: the build's picture splitter (split-glb.mjs) on the real packed models, no browser. Every model must come out with
// exactly the same geometry, animation and picture bytes, a valid file, and each different picture stored once.
import fs from 'fs';import path from 'path';import crypto from 'crypto';import {splitGlbs} from './split-glb.mjs';
let fail=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fail++;};
const root='../../assets/models',list=[];const walk=d=>{for(const e of fs.readdirSync(d,{withFileTypes:true})){const p=path.join(d,e.name);if(e.isDirectory())walk(p);else if(p.endsWith('.glb')&&fs.statSync(p).size<12e6)list.push(p);}};walk(root);
const pick=list.filter((_,i)=>i%Math.ceil(list.length/120)===0);   // a spread of 120, one at a time (memory)
const sha=b=>crypto.createHash('sha256').update(b).digest('hex');
const read=b=>{const jl=b.readUInt32LE(12),j=JSON.parse(b.subarray(20,20+jl)),bin=b.subarray(28+jl);return{j,view:i=>{const v=j.bufferViews[i];return bin.subarray(v.byteOffset||0,(v.byteOffset||0)+v.byteLength);}};};
let bad=[],pics=0;const seen=new Set();
for(const p of pick){const src=fs.readFileSync(p),files={m:{buf:src,ext:'.glb'}};splitGlbs(files);const out=files.m.buf,a=read(src),b=read(out);
  if(out.readUInt32LE(8)!==out.length||out.length%4)bad.push(p+' length');
  (a.j.accessors||[]).forEach((x,i)=>{const y=b.j.accessors[i];if(x.bufferView!=null&&!a.view(x.bufferView).equals(b.view(y.bufferView)))bad.push(p+' accessor '+i);});
  (b.j.bufferViews||[]).forEach(v=>{if(v.byteOffset%4)bad.push(p+' alignment');});
  (a.j.images||[]).forEach((x,i)=>{if(x.bufferView==null)return;pics++;const y=b.j.images[i],f=files[y.uri];if(!f||sha(f.buf)!==sha(a.view(x.bufferView)))bad.push(p+' picture '+i);else seen.add(y.uri);});}
ok(pick.length>50&&!bad.length,`${pick.length} models split: same geometry and pictures, valid files ${bad.slice(0,4).join('; ')}`);
ok(seen.size<pics,`${pics} embedded pictures are ${seen.size} different ones`);
console.log(fail?'FAILED '+fail:'ALL PASS');process.exit(fail?1:0);
