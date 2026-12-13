// node build.mjs  ->  dist/empire-look3.html (one self-contained file: opens by double-click, no server needed)
// The office's free model packs are inlined as data URIs (window.__PACK); fetch them first with `node fetch-office-assets.mjs`.
import {build} from 'esbuild';import {createRequire} from 'module';import fs from 'fs';import {packOffice} from './pack-office.mjs';import {packCity} from './pack-city.mjs';
// The relaxed stand is shared with the app (src/screens/command/relaxedStand.js): its bare `three` import must be this preview's
// copy, not the app's (a second, different three.js in the bundle). Only the bare name is pinned; `three/addons/...` resolve as before.
const THREE_MAIN=createRequire(import.meta.url).resolve('three');
const oneThree={name:'one-three',setup(b){b.onResolve({filter:/^three$/},()=>({path:THREE_MAIN}));}};
const r=await build({entryPoints:['src/main.js'],bundle:true,minify:!process.env.NOMIN,format:'esm',write:false,target:'es2022',plugins:[oneThree]});
const {pack,files,bytes}=packOffice();const city=packCity();Object.assign(pack,city.pack);console.log(`city materials: ${city.files} files, ${(city.bytes/1024|0)} KB`);
let html=fs.readFileSync('index.html','utf8').replace(/<script type="module" src=".\/src\/main.js"><\/script>/,()=>'<script>window.__PACK='+JSON.stringify(pack)+';</script><script type="module">'+r.outputFiles[0].text.replace(/<\/script/g,'<\\/script')+'</script>');
fs.mkdirSync('dist',{recursive:true});fs.writeFileSync('dist/empire-look3.html',html);console.log('dist/empire-look3.html',(html.length/1024|0)+' KB',`(office assets: ${files} files, ${(bytes/1024|0)} KB before base64)`);
