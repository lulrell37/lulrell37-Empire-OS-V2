// node build.mjs  ->  dist/empire-look3.html (one self-contained file: opens by double-click, no server needed)
import {build} from 'esbuild';import fs from 'fs';
// the photo-built characters (+ the shared animation library) are inlined as data URIs so the preview stays one file; LEAN=1 skips the full-detail copies
const CH=['haven','ara','selene','stephanie','aisha'],pack={};
for(const f of ['../../assets/models/officeWorker.glb',...CH.map(c=>`../../assets/models/characters/${c}_lod.glb`),...(process.env.LEAN?[]:CH.map(c=>`../../assets/models/characters/${c}.glb`))])pack[f]='data:model/gltf-binary;base64,'+fs.readFileSync(f).toString('base64');
const r=await build({entryPoints:['src/main.js'],bundle:true,minify:true,format:'iife',write:false,target:'es2020'});
let html=fs.readFileSync('index.html','utf8').replace(/<script type="module" src=".\/src\/main.js"><\/script>/,()=>'<script>window.__PACK='+JSON.stringify(pack)+';</script><script>'+r.outputFiles[0].text.replace(/<\/script/g,'<\\/script')+'</script>');
fs.mkdirSync('dist',{recursive:true});fs.writeFileSync('dist/empire-look3.html',html);console.log('dist/empire-look3.html',(html.length/1024|0)+' KB');
