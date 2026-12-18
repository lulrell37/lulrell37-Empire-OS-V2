// Pictures of one interior on its own (no city, so it is light on memory): node preview-interior.mjs [plan] [outdir]
// Views: VIEWS below ([camera xyz, target xyz, floor]). Writes out/<plan>-<n>.png.
import {launch,serveDir} from './lib.mjs';import {execFileSync} from 'child_process';import fs from 'fs';import path from 'path';
const HERE=path.dirname(new URL(import.meta.url).pathname);const plan=process.argv[2]||'penthouse',out=process.argv[3]||path.join(HERE,'out/interiors');
fs.mkdirSync(out,{recursive:true});
execFileSync('npx',['esbuild','src/previewInterior.js','--bundle','--format=esm','--outfile=preview/interior.js','--log-level=error'],{cwd:HERE,stdio:'inherit'});
const VIEWS=JSON.parse(process.env.VIEWS||'null')||{
  penthouse:[[[-24,30,26],[0,0,0],0],[[24,30,26],[0,0,0],1],[[-6,1.7,-2],[-12,1.2,-9],0],[[6,1.7,-4],[12,1.1,-9],0],[[-3,1.65,8],[3,1.2,3],0],[[5,5.6,-.5],[5.5,1,8],1],[[-3,5.4,-2],[-9,4.5,-8],1]]}[plan];
const base=(await serveDir(HERE)).replace(/city\/$/,'');
const b=await launch({w:+(process.env.W||960),h:+(process.env.H||600)});
try{await b.send('Page.navigate',{url:base+'preview/interior.html?plan='+plan});
  for(let i=0;i<120&&!(await b.ev('!!window.__ready'));i++){await new Promise(r=>setTimeout(r,500));if(b.errors.length)break;}
  if(process.env.OPEN)await b.ev('window.__open=true');
  if(b.errors.length){console.log('FAIL page errors',b.errors.slice(0,3));process.exitCode=1;}
  else VIEWS.forEach(()=>0);
  let n=0;for(const [p,t,f] of VIEWS){await b.ev(`window.__view(${p},${t},${f})`);await new Promise(r=>setTimeout(r,300));const f2=path.join(out,`${plan}-${++n}.png`);await b.shot(f2);console.log('wrote',f2);}
  console.log('errors',b.errors.length);
}finally{b.close();}
