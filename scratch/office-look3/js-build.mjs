// node js-build.mjs <dir>  ->  rebuilds only the game's code (src/) and the page (index.html) into an existing streamed build <dir>
// (dist/city, or an unpacked empire-city.tar.gz from the release), keeping its asset manifest. For checking code changes on a machine
// without the model packs: gh release download empire-city -p empire-city.tar.gz && tar -xzf … -C <dir>. Never publish from this.
import {build} from 'esbuild';import {checkNames} from './check-names.mjs';import {createRequire} from 'module';import fs from 'fs';import crypto from 'crypto';import path from 'path';
const dir=process.argv[2];if(!dir||!fs.existsSync(path.join(dir,'index.html'))){console.error('usage: node js-build.mjs <dir with index.html + a/>');process.exit(1);}
if(checkNames()){console.error('NOT BUILT: a name nobody declared would stop the page while it loads');process.exit(1);}
const THREE_MAIN=createRequire(import.meta.url).resolve('three');
const hairW=(await build({entryPoints:['src/hairWorker.js'],bundle:true,minify:true,format:'iife',write:false,target:'es2022'})).outputFiles[0].text;   // hair grows on its own thread (hairFor.js)
const r=await build({define:{__HAIR_WORKER:JSON.stringify(hairW)},entryPoints:['src/main.js'],bundle:true,minify:!process.env.NOMIN,format:'esm',write:false,target:'es2022',plugins:[{name:'one-three',setup(b){b.onResolve({filter:/^three$/},()=>({path:THREE_MAIN}));}}]});
const code=r.outputFiles[0].text,js='a/'+crypto.createHash('sha256').update(code).digest('hex').slice(0,16)+'.js';fs.writeFileSync(path.join(dir,js),code);
const old=fs.readFileSync(path.join(dir,'index.html'),'utf8'),man=/<script>window\.__PACK=[^]*?<\/script>/.exec(old);if(!man){console.error('no manifest in '+dir);process.exit(1);}
// files added since the full build (a new picture sheet, the Create-A-Sim shapes) go into the manifest too, so a quick build never misses them
{const m=/window\.__PACK=(\{[^]*?\});/.exec(man[0]),pack=JSON.parse(m[1]);let n=0;for(const d of ['assets/city/shop','assets/sim','assets/sim/wear','assets/sim/thumbs'])if(fs.existsSync(d))for(const f of fs.readdirSync(d)){if(fs.statSync(d+'/'+f).isDirectory())continue;const k=d+'/'+f,b=fs.readFileSync(k),u='a/'+crypto.createHash('sha256').update(b).digest('hex').slice(0,16)+path.extname(f);if(pack[k]===u)continue;delete pack[k+'@ktx'];delete pack[k+'@small'];/* its packed copy is of the old picture: node ktx-pack.mjs makes it again */fs.writeFileSync(path.join(dir,u),b);pack[k]=u;n++;}if(n){man[0]=man[0].replace(m[0],()=>'window.__PACK='+JSON.stringify(pack)+';');console.log(n+' new files packed');}}
const page=fs.readFileSync('index.html','utf8').replace(/<script type="module" src=".\/src\/main.js"><\/script>/,()=>man[0]+'<script type="module" src="'+js+'"></script>');
fs.writeFileSync(path.join(dir,'index.html'),page);console.log(dir+'/index.html + '+js+' '+(code.length/1024|0)+' KB');
