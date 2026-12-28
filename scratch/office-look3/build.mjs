// node build.mjs  ->  dist/city/ : index.html (page + asset manifest), a/<hash>.js (the game) and a/<content-hash>.<ext> (every
//   model, texture and sky, as plain files; hashed names never change, so they can be cached for good). The game streams them:
//   the start set near the spawn loads behind a progress bar, the rest as he gets close (src/stream.js). Serve it over http
//   (server/routes/city.js serves it at /city/; lib.mjs runs a local server for the Node scripts).
// SINGLE=1 node build.mjs  ->  dist/empire-look3.html, the old one self-contained file (every asset inlined as a data URI;
//   opens by double-click, no server needed). Both builds read the same manifest: window.__PACK maps each asset's path to its URL.
// Fetch the free model packs first: node fetch-office-assets.mjs && node fetch-city-assets.mjs
import {build} from 'esbuild';import {checkNames} from './check-names.mjs';import {createRequire} from 'module';import fs from 'fs';import crypto from 'crypto';import {packOffice} from './pack-office.mjs';import {packCity} from './pack-city.mjs';import {splitGlbs} from './split-glb.mjs';import {onDisk} from './pack-lazy.mjs';
if(checkNames()){console.error('NOT BUILT: a name nobody declared would stop the page while it loads');process.exit(1);}
const SINGLE=!!process.env.SINGLE;
// The one-file build holds every asset several times over in memory (buffers, base64, the page string; 174 MB on disk by
// 2026-12-13) and ran this 8 GB machine out of memory. Only on purpose, and only with room to spare.
if(SINGLE){const a=+/MemAvailable:\s+(\d+)/.exec(fs.readFileSync('/proc/meminfo','utf8'))[1]/1024|0;
  if(!process.env.SINGLE_OK){console.error('SINGLE=1 makes the 174 MB one-file build that crashes this machine. Use the streamed build (node build.mjs). To make it anyway: SINGLE=1 SINGLE_OK=1 node build.mjs');process.exit(1);}
  if(a<5000){console.error(`only ${a} MB available; the one-file build needs about 5 GB. Not building.`);process.exit(1);}}
// The relaxed stand is shared with the app (src/screens/command/relaxedStand.js): its bare `three` import must be this preview's
// copy, not the app's (a second, different three.js in the bundle). Only the bare name is pinned; `three/addons/...` resolve as before.
const THREE_MAIN=createRequire(import.meta.url).resolve('three');
const oneThree={name:'one-three',setup(b){b.onResolve({filter:/^three$/},()=>({path:THREE_MAIN}));}};
const hairW=(await build({entryPoints:['src/hairWorker.js'],bundle:true,minify:true,format:'iife',write:false,target:'es2022'})).outputFiles[0].text;   // hair grows on its own thread (hairFor.js)
const r=await build({define:{__HAIR_WORKER:JSON.stringify(hairW)},entryPoints:['src/main.js'],bundle:true,minify:!process.env.NOMIN,format:'esm',write:false,target:'es2022',plugins:[oneThree]});
const {pack:files,files:nOffice,bytes}=packOffice();const city=packCity();Object.assign(files,city.pack);console.log(`city materials: ${city.files} files, ${(city.bytes/1024|0)} KB`);
const code=r.outputFiles[0].text;const page=fs.readFileSync('index.html','utf8');const SRC=/<script type="module" src=".\/src\/main.js"><\/script>/;
const hash=b=>crypto.createHash('sha256').update(b).digest('hex').slice(0,16);
fs.mkdirSync('dist',{recursive:true});
const out='dist/city',A=out+'/a',was='dist/city.was';
  // the build before is kept beside it until this one is whole: a file with the same content is the same file (named by its hash), linked, not written again (the workspace has little room)
  if(!SINGLE&&fs.existsSync(out)){fs.rmSync(was,{recursive:true,force:true});fs.renameSync(out,was);}if(!SINGLE)fs.mkdirSync(A,{recursive:true});
  const same=(name,buf)=>{const o=was+'/a/'+name;try{if(fs.statSync(o).size!==buf.length||!fs.readFileSync(o).equals(buf))return false;fs.linkSync(o,A+'/'+name);return true;}catch{return false;}};
const put=(b,ext)=>{const name=hash(b)+ext,p=A+'/'+name;if(!fs.existsSync(p)&&!same(name,b))fs.writeFileSync(p,b);return name;};
// models are split one at a time and written at once: only one of them is in memory (all of them together no longer fit)
{const s=splitGlbs(files,SINGLE?undefined:(b,o)=>{const name=put(b,o.ext);return Object.assign(onDisk(A+'/'+name,o),{name});}),mb=b=>(b/1048576).toFixed(0);console.log(`model pictures: ${s.pictures} embedded in ${s.models} models -> ${s.unique} shared files; models ${mb(s.before)} -> ${mb(s.after)} MB`);}
if(SINGLE){const pack={};for(const [k,f] of Object.entries(files))pack[k]=`data:${f.mime};base64,${f.buf.toString('base64')}`;
  const html=page.replace(SRC,()=>'<script>window.__PACK='+JSON.stringify(pack)+';</script><script type="module">'+code.replace(/<\/script/g,'<\\/script')+'</script>');
  fs.writeFileSync('dist/empire-look3.html',html);console.log('dist/empire-look3.html',(html.length/1024|0)+' KB',`(office assets: ${nOffice} files, ${(bytes/1024|0)} KB before base64)`);}
else{
  // __PACK: path -> a/<hash>.<ext>; __PACKINFO: path -> [bytes, mean colour of a photo material] (progress + streamed stand-ins)
  const pack={},info={};let total=0;
  for(const [k,f] of Object.entries(files)){const b=f.name?null:f.buf,name=f.name||put(b,f.ext),size=b?b.length:f.size;pack[k]='a/'+name;info[k]=f.avg?[size,f.avg]:[size];total+=size;}
  const js='a/'+hash(code)+'.js';fs.writeFileSync(out+'/'+js,code);
  const html=page.replace(SRC,()=>'<script>window.__PACK='+JSON.stringify(pack)+';window.__PACKINFO='+JSON.stringify(info)+';</script><script type="module" src="'+js+'"></script>');
  fs.writeFileSync(out+'/index.html',html);
  console.log(`${out}/index.html ${(html.length/1024|0)} KB + ${js} ${(code.length/1024|0)} KB + ${Object.keys(pack).length} assets ${(total/1048576).toFixed(1)} MB in ${A}`);}
// the big photos in the graphics chip's own compressed form (ktx-pack.mjs): without them the city runs his device out of memory
if(!SINGLE&&!process.env.NOKTX){const {ktxPack}=await import('./ktx-pack.mjs');await ktxPack('dist/city');}
