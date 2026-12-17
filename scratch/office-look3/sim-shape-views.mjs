// node sim-shape-views.mjs out/dir 'label=JSON body' ... : renders each sim body (base resident2, or BASE=) side, back and 3/4 at the
// hips, in the real SimBody code (test/sim-harness.js), headless Chrome, small canvas, memory watchdog. For looking, not a test.
import {build} from 'esbuild';import {createRequire} from 'module';import http from 'http';import fs from 'fs';import path from 'path';import os from 'os';
import {launch} from './lib.mjs';
const [outDir,...items]=process.argv.slice(2);const BASE_ID=process.env.BASE||'resident2';
const ROOT=path.resolve('../..');const req=createRequire(import.meta.url);const THREE_MAIN=req.resolve('three');
const r=await build({entryPoints:['test/sim-harness.js'],bundle:true,format:'esm',write:false,target:'es2022',plugins:[{name:'t',setup(b){b.onResolve({filter:/^three$/},()=>({path:THREE_MAIN}));}}]});
const JS=r.outputFiles[0].text;const HTML='<!doctype html><body style="margin:0;background:#000"><script type="module" src="sim-harness.js"></script></body>';
const srv=http.createServer((q,res)=>{const p=decodeURIComponent(q.url.split('?')[0]);
  if(p.endsWith('/sim-harness.html')){res.writeHead(200,{'content-type':'text/html'});return res.end(HTML);}
  if(p.endsWith('/sim-harness.js')){res.writeHead(200,{'content-type':'text/javascript'});return res.end(JS);}
  const f=path.join(ROOT,path.normalize(p));if(!f.startsWith(ROOT+path.sep)||!fs.existsSync(f)){res.writeHead(404);return res.end();}
  res.writeHead(200);fs.createReadStream(f).pipe(res);});
await new Promise(r=>srv.listen(0,'127.0.0.1',r));
const b=await launch({w:520,h:520,port:9487});
const dog=setInterval(()=>{if(os.freemem()<1.2e9){console.log('memory watchdog');b.close();process.exit(2);}},1000);
await b.send('Page.navigate',{url:`http://127.0.0.1:${srv.address().port}/scratch/office-look3/sim-harness.html`});
for(let i=0;i<120&&!(await b.ev('!!window.__ready').catch(()=>false));i++)await new Promise(r=>setTimeout(r,500));
fs.mkdirSync(outDir,{recursive:true});
for(const it of items){const i=it.indexOf('=');const label=it.slice(0,i),body=it.slice(i+1);
  await b.ev(`(async()=>{const h=window.__h;if(window.__cur)window.__cur.dispose();const s=await new h.SimBody(h.normalizeSpec({...h.blankSpec(${JSON.stringify(BASE_ID)},'V'),body:${body}}),h.anims).init();h.scene.add(s.group);await h.settle(s,2);for(let k=0;k<5;k++)s.setPose({moving:false},.05);window.__cur=s;return 1})()`);
  // VIEWS=front,fullside,... adds whole-body views (camera further out, centred higher)
  const ALL={side:[2.3,0,.05,-.05],back:[0,-2.3,.05,-.05],q34:[1.65,-1.65,.05,-.05],front:[0,4.2,.05,.05],fullside:[4.2,0,.05,.05],fullback:[0,-4.2,.05,.05]};
  for(const v of (process.env.VIEWS||'side,q34,back').split(',')){const [x,z,ch,lh]=ALL[v];
    const d=await b.ev(`(()=>{const h=window.__h,T=h.THREE;const s=window.__cur;const p=new T.Vector3();s.group.getObjectByName('pelvis').getWorldPosition(p);h.camera.position.set(p.x+${x},p.y+${ch},p.z+${z});h.camera.lookAt(p.x,p.y+${lh},p.z);return h.shot();})()`);
    fs.writeFileSync(`${outDir}/${label}-${v}.png`,Buffer.from(d.split(',')[1],'base64'));}
  console.log('rendered',label);}
clearInterval(dog);b.close();srv.close();process.exit(0);
