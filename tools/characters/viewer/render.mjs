// node render.mjs <spec.json>  — spec = [{id,out,opts}] ; builds the viewer, serves the repo, renders each via headless Chrome.
import http from 'http';import fs from 'fs';import path from 'path';import {fileURLToPath} from 'url';import {spawnSync} from 'child_process';
const HERE=path.dirname(fileURLToPath(import.meta.url)),REPO=path.resolve(HERE,'../../..'),L3=path.join(REPO,'scratch/office-look3');
const {launch}=await import(path.join(L3,'lib.mjs'));
const r=spawnSync(path.join(L3,'node_modules/.bin/esbuild'),[path.join(HERE,'viewer.src.js'),'--bundle','--outfile='+path.join(HERE,'dist/viewer.js'),'--format=iife'],{env:{...process.env,NODE_PATH:path.join(L3,'node_modules')},stdio:'inherit'});
if(r.status)process.exit(1);
fs.writeFileSync(path.join(HERE,'dist/index.html'),'<body style="margin:0"><script src="/viewer.js"></script></body>');
const root=process.env.ROOT||REPO;
const srv=http.createServer((q,s)=>{let p=decodeURIComponent(q.url.split('?')[0]);let f=p==='/'?path.join(HERE,'dist/index.html'):p==='/viewer.js'?path.join(HERE,'dist/viewer.js'):path.join(root,p);
  if(!fs.existsSync(f)||fs.statSync(f).isDirectory()){s.statusCode=404;return s.end();}
  s.setHeader('content-type',f.endsWith('.js')?'text/javascript':f.endsWith('.html')?'text/html':'application/octet-stream');fs.createReadStream(f).pipe(s);}).listen(8765);
const jobs=JSON.parse(fs.readFileSync(process.argv[2],'utf8'));
const b=await launch({w:900,h:1100,port:9455});
await b.open('http://127.0.0.1:8765/'+(process.env.NOAA?'?noaa':''));
for(const j of jobs){
  try{const o=JSON.parse(await b.ev(`show(${JSON.stringify(j.id)},${JSON.stringify(j.opts||{})}).then(r=>JSON.stringify(r))`));
    await b.shot(j.out);if(j.out.endsWith('F_dur.png')){console.log('DUR',o.dur);}console.log(j.out,JSON.stringify({prep:o.prep,aa:o.aaScale,aaOn:o.aaOn}),o.bad.length?'NONUNIFORM '+o.bad.slice(0,6).join(' '):'ok');}
  catch(e){console.log(j.out,'ERR',e.message.slice(0,200));}}
b.close();srv.close();process.exit(0);
