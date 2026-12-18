// node test-sims.mjs : Create-A-Empire SIM (owner, 2026-12-14 / 12-16). The real SimBody / SimPeople / Life code on the real
// character files in headless Chrome (small 480x480 canvas, memory watchdog, AGENTS.md rule 5): a sim is created, saved, reloaded
// and rendered at full detail up close and as the light copy far away. SHOTS=1 writes PNGs to out/sims/.
import {build} from 'esbuild';import {createRequire} from 'module';import http from 'http';import fs from 'fs';import path from 'path';import os from 'os';
import {launch} from './lib.mjs';
const ROOT=path.resolve('../..');const req=createRequire(import.meta.url);const THREE_MAIN=req.resolve('three');
const oneThree={name:'one-three',setup(b){b.onResolve({filter:/^three$/},()=>({path:THREE_MAIN}));}};
const r=await build({entryPoints:['test/sim-harness.js'],bundle:true,format:'esm',write:false,target:'es2022',plugins:[oneThree]});
const JS=r.outputFiles[0].text;const HTML='<!doctype html><body style="margin:0;background:#000"><script type="module" src="sim-harness.js"></script></body>';
const MIME={'.glb':'model/gltf-binary','.js':'text/javascript','.html':'text/html'};
const srv=http.createServer((q,res)=>{const p=decodeURIComponent(q.url.split('?')[0]);
  if(p==='/scratch/office-look3/sim-harness.html'){res.writeHead(200,{'content-type':'text/html'});return res.end(HTML);}
  if(p==='/scratch/office-look3/sim-harness.js'){res.writeHead(200,{'content-type':'text/javascript'});return res.end(JS);}
  const f=path.join(ROOT,path.normalize(p));if(!f.startsWith(ROOT+path.sep)||!fs.existsSync(f)||fs.statSync(f).isDirectory()){res.writeHead(404);return res.end();}
  res.writeHead(200,{'content-type':MIME[path.extname(f)]||'application/octet-stream'});fs.createReadStream(f).pipe(res);});
await new Promise(r=>srv.listen(0,'127.0.0.1',r));const BASE=`http://127.0.0.1:${srv.address().port}`;
let fails=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fails++;};
const b=await launch({w:520,h:520,port:9483});
const dog=setInterval(()=>{if(os.freemem()<1.2e9){console.log('FAIL memory watchdog: under 1.2 GB free, stopping');try{b.close();}catch{}process.exit(2);}},1000);
const E=b.ev;const J=async js=>JSON.parse(await E(`(async()=>JSON.stringify(await (async()=>{const h=window.__h,THREE=h.THREE;${js}})()))()`));
await b.send('Page.navigate',{url:BASE+'/scratch/office-look3/sim-harness.html'});
let up=false;for(let i=0;i<120;i++){await new Promise(r=>setTimeout(r,500));if(await E('!!window.__ready').catch(()=>false)){up=true;break;}if(b.errors.length)break;}
up=up&&!b.errors.length;ok(up,'harness loads the animation library '+b.errors.join(' | '));if(!up){b.close();process.exit(1);}
const SHOTS=!!process.env.SHOTS;if(SHOTS)fs.mkdirSync('out/sims',{recursive:true});
const shot=async(name)=>{if(!SHOTS)return;const d=await E('window.__h.shot()');fs.writeFileSync(`out/sims/${name}.png`,Buffer.from(d.split(',')[1],'base64'));};
export {J,ok,shot,b,srv,dog,E};
// ONLY=run7,run9 runs just those cases
const only=(process.env.ONLY||'').split(',').filter(Boolean);
const suite=await import(process.env.CASES||'./test/sims-cases.mjs');for(const k of Object.keys(suite).filter(k=>/^run/.test(k)&&(!only.length||only.includes(k))).sort())await suite[k]({J,ok,shot,E});
clearInterval(dog);b.close();srv.close();
console.log(fails?`${fails} FAILED`:'all passed');process.exit(fails?1:0);
