// node build.mjs  ->  dist/empire-look3.html (one self-contained file: opens by double-click, no server needed)
import {build} from 'esbuild';import fs from 'fs';
const r=await build({entryPoints:['src/main.js'],bundle:true,minify:true,format:'esm',write:false,target:'es2022',nodePaths:[process.cwd()+'/node_modules'],alias:{three:process.cwd()+'/node_modules/three'}});
let html=fs.readFileSync('index.html','utf8').replace(/<script type="module" src=".\/src\/main.js"><\/script>/,()=>'<script type="module">'+r.outputFiles[0].text.replace(/<\/script/g,'<\\/script')+'</script>');
fs.mkdirSync('dist',{recursive:true});fs.writeFileSync('dist/empire-look3.html',html);console.log('dist/empire-look3.html',(html.length/1024|0)+' KB');
