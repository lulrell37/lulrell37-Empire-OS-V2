// node build.mjs  ->  dist/empire-look3.html (one self-contained file: opens by double-click, no server needed)
// The office's free model packs are inlined as data URIs (window.__PACK); fetch them first with `node fetch-office-assets.mjs`.
import {build} from 'esbuild';import fs from 'fs';import {packOffice} from './pack-office.mjs';
const r=await build({entryPoints:['src/main.js'],bundle:true,minify:true,format:'esm',write:false,target:'es2022'});
const {pack,files,bytes}=packOffice();
let html=fs.readFileSync('index.html','utf8').replace(/<script type="module" src=".\/src\/main.js"><\/script>/,()=>'<script>window.__PACK='+JSON.stringify(pack)+';</script><script type="module">'+r.outputFiles[0].text.replace(/<\/script/g,'<\\/script')+'</script>');
fs.mkdirSync('dist',{recursive:true});fs.writeFileSync('dist/empire-look3.html',html);console.log('dist/empire-look3.html',(html.length/1024|0)+' KB',`(office assets: ${files} files, ${(bytes/1024|0)} KB before base64)`);
