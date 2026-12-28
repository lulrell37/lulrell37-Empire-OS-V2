// node add-models.mjs <dir> : puts the vehicles, bikes and arms made since the last full build into a test build's list (js-build.mjs keeps the old list, so a new
// car would be missing there: 404, and only its simple stand-in seen). The same splitting as build.mjs; no chip-packed pictures. For checking only, never to publish.
// LINK=<other build>/a : a file that build already has is linked, not written again.
import fs from 'fs';import path from 'path';import crypto from 'crypto';import {splitGlb} from './split-glb.mjs';
import {VEH_GLB} from './src/vehicleCatalog.js';import {HERO_GLB} from './src/heroCatalog.js';import {ARMS_GLB} from './src/armsCatalog.js';
const dir=process.argv[2],idx=path.join(dir,'index.html');let page=fs.readFileSync(idx,'utf8');const get=n=>{const a=page.indexOf('window.'+n+'={');if(a<0)return null;const s=a+n.length+8;
  const end=(()=>{let q=false,d=0;for(let i=s;i<page.length;i++){const c=page[i];if(q){if(c==='\\')i++;else if(c==='"')q=false;}else if(c==='"')q=true;else if(c==='{'||c==='[')d++;else if((c==='}'||c===']')&&!--d)return i+1;}})();return {s,end,o:JSON.parse(page.slice(s,end))};};
const h=b=>crypto.createHash('sha256').update(b).digest('hex').slice(0,16);const P=get('__PACK'),I=get('__PACKINFO');let n=0,mb=0,wrote=0;
const add=(k,b)=>{const u='a/'+h(b)+path.extname(k);if(P.o[k]===u)return;const f=path.join(dir,u);if(!fs.existsSync(f)){const l=process.env.LINK&&path.join(process.env.LINK,u);if(l&&fs.existsSync(l)&&fs.statSync(l).size===b.length)fs.linkSync(l,f);else{fs.writeFileSync(f+'.tmp',b);fs.renameSync(f+'.tmp',f);wrote+=b.length/1e6;}}P.o[k]=u;delete P.o[k+'@ktx'];delete P.o[k+'@small'];if(I)I.o[k]=[b.length];n++;mb+=b.length/1e6;};
for(const d of [...Object.values(VEH_GLB),...Object.values(HERO_GLB),...Object.values(ARMS_GLB)])for(const f of [d.url,d.lod,d.lod&&d.lod.replace(/_lod\.glb$/,'_tiny.glb')]){if(!f||!fs.existsSync(f))continue;const b=fs.readFileSync(f);
  const s=splitGlb(b,(q,ext)=>{const k='assets/tex/'+h(q)+ext;if(!P.o[k])add(k,q);return k;});add(f,s||b);}
{const js=(q,v)=>JSON.stringify(v);const parts=[[P,js('p',P.o)]];if(I)parts.push([I,js('i',I.o)]);parts.sort((a,b)=>b[0].s-a[0].s);for(const [q,t] of parts)page=page.slice(0,q.s)+t+page.slice(q.end);}
fs.writeFileSync(idx+'.tmp',page);fs.renameSync(idx+'.tmp',idx);console.log(`${dir}: ${n} files added, ${mb|0} MB (${wrote|0} MB written)`);
