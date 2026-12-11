// node build.mjs  ->  dist/empire-look3.html (one self-contained file: opens by double-click, no server needed)
import {build} from 'esbuild';import fs from 'fs';
const r=await build({entryPoints:['src/main.js'],bundle:true,minify:true,format:'iife',write:false,target:'es2020'});
let html=fs.readFileSync('index.html','utf8').replace(/<script type="module" src=".\/src\/main.js"><\/script>/,()=>'<script>'+r.outputFiles[0].text.replace(/<\/script/g,'<\\/script')+'</script>');
fs.mkdirSync('dist',{recursive:true});fs.writeFileSync('dist/empire-look3.html',html);console.log('dist/empire-look3.html',(html.length/1024|0)+' KB');
