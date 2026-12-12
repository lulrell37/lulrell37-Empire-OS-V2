// Fetches the CC0 model packs the office uses into ./assets (gitignored). Idempotent.  node fetch-assets.mjs
import fs from 'fs';import path from 'path';import {execSync} from 'child_process';import {CAT,PH_TEXTURES} from './src/catalog.mjs';
const A='assets',get=async u=>{for(let i=0;i<4;i++){try{const r=await fetch(u,{headers:{'user-agent':'empire-look'}});if(r.ok)return r;if(r.status<500&&r.status!==429)throw new Error(u+' '+r.status);}catch(e){if(i===3)throw e;}await new Promise(r=>setTimeout(r,1500*(i+1)));}throw new Error(u);};
const save=async(u,p)=>{fs.mkdirSync(path.dirname(p),{recursive:true});fs.writeFileSync(p,Buffer.from(await (await get(u)).arrayBuffer()));};
const need=Object.values(CAT);const miss=[];
// Kenney Furniture Kit (OpenGameArt, CC0)
if(need.some(m=>m.pack==='kenney')){const z='/tmp/kenney_furniturePack.zip';if(!fs.existsSync(A+'/kenney/desk.obj')){await save('https://opengameart.org/sites/default/files/kenney_furniturePack.zip',z);fs.mkdirSync(A+'/kenney',{recursive:true});execSync(`unzip -q -o ${z} 'Models/*' -d /tmp/kenney_x && cp /tmp/kenney_x/Models/*.obj /tmp/kenney_x/Models/*.mtl ${A}/kenney/ && (cp -r /tmp/kenney_x/Models/Materials ${A}/kenney/ 2>/dev/null || true)`);}}
// KayKit Furniture Bits (GitHub, CC0)
if(need.some(m=>m.pack==='kaykit')&&!fs.existsSync(A+'/kaykit/couch.gltf')){await save('https://github.com/KayKit-Game-Assets/KayKit-Furniture-Bits-1.0/archive/refs/heads/main.zip','/tmp/kay.zip');execSync(`unzip -q -o /tmp/kay.zip -d /tmp/kay_x && mkdir -p ${A}/kaykit && cp /tmp/kay_x/*/addons/kaykit_furniture_bits/Assets/gltf/* ${A}/kaykit/`);}
// Quaternius (CC0 GLBs; mirror of the packs at quaternius.com)
for(const m of need.filter(m=>m.pack==='quaternius')){const p=`${A}/quaternius/${m.dir}/${m.file}.glb`;if(fs.existsSync(p))continue;try{await save(`https://raw.githubusercontent.com/trebeljahr/quaternius-showcase/HEAD/public/glb/${m.dir}/${m.file}.glb`,p);}catch(e){miss.push(p+' '+e.message);}}
// Poly Haven (CC0): models via the public API, 1k
for(const m of need.filter(m=>m.pack==='ph')){const n=m.file;if(fs.existsSync(`${A}/ph/${n}/${n}.gltf`))continue;try{const f=await (await get(`https://api.polyhaven.com/files/${n}`)).json();const g=f.gltf['1k'].gltf;await save(g.url,`${A}/ph/${n}/${n}.gltf`);for(const [rel,v] of Object.entries(g.include||{}))await save(v.url,`${A}/ph/${n}/${rel}`);}catch(e){miss.push('ph '+n+' '+e.message);}}
for(const n of PH_TEXTURES){if(fs.existsSync(`${A}/ph/tex/${n}_Diffuse.jpg`))continue;try{const f=await (await get(`https://api.polyhaven.com/files/${n}`)).json();for(const [k,key] of [['Diffuse','Diffuse'],['nor_gl','nor_gl'],['Rough','Rough']])if(f[key])await save(f[key]['1k'].jpg.url,`${A}/ph/tex/${n}_${k}.jpg`);}catch(e){miss.push('tex '+n+' '+e.message);}}
// kaykit/kenney existence check
for(const m of need){const p=m.pack==='kenney'?`${A}/kenney/${m.file}.obj`:m.pack==='kaykit'?`${A}/kaykit/${m.file}.gltf`:m.pack==='quaternius'?`${A}/quaternius/${m.dir}/${m.file}.glb`:`${A}/ph/${m.file}/${m.file}.gltf`;if(!fs.existsSync(p))miss.push('MISSING '+p);}
console.log(miss.length?'missing:\n'+miss.join('\n'):'all '+need.length+' models present');process.exit(miss.length?1:0);
