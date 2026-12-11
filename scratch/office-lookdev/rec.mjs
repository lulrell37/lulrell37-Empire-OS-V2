import http from 'http'; import fs from 'fs'; import path from 'path'; import {spawn} from 'child_process'; import {createRequire} from 'module';
const require=createRequire(import.meta.url); const WS=require('ws');
const root=path.resolve('.'), repo=path.resolve('../..'), repoRoot=repo;
const srv=http.createServer((req,res)=>{const u=decodeURIComponent(req.url.split('?')[0]);let p=u.startsWith('/assets/')?path.join(repo,u):u.startsWith('/scratch/office-lookdev/')?path.join(root,u.slice(23)):path.join(root,u);if(!fs.existsSync(p)||fs.statSync(p).isDirectory()){res.statusCode=404;return res.end();}res.setHeader('content-type',p.endsWith('.js')?'text/javascript':p.endsWith('.html')?'text/html':p.endsWith('.json')?'application/json':'application/octet-stream');res.end(fs.readFileSync(p));}).listen(8768);
const chrome=spawn('google-chrome',['--headless=new','--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--user-data-dir=/tmp/chr-rec','--remote-debugging-port=9336','about:blank'],{stdio:'ignore'});
await new Promise(r=>setTimeout(r,5000));
const tab=(await (await fetch('http://127.0.0.1:9336/json')).json()).find(t=>t.type==='page');
const ws=new WS(tab.webSocketDebuggerUrl);await new Promise(r=>ws.on('open',r));let id=0;const pend={};
ws.on('message',m=>{const d=JSON.parse(m);if(d.id&&pend[d.id]){pend[d.id](d);delete pend[d.id];}});
const send=(method,params={})=>new Promise(r=>{const i=++id;pend[i]=r;ws.send(JSON.stringify({id:i,method,params}));});
const ev=async e=>(await send('Runtime.evaluate',{expression:e,returnByValue:true})).result.result.value;
await send('Page.enable');await send('Runtime.enable');await send('Emulation.setDeviceMetricsOverride',{width:1280,height:720,deviceScaleFactor:1,mobile:false});
await send('Page.navigate',{url:'http://127.0.0.1:8768/index-office.html'});
for(let k=0;k<180;k++){await new Promise(r=>setTimeout(r,1000));if(await ev('window.__done?1:0'))break;}
console.log('err',await ev('window.__err||""'));
console.log(await ev('JSON.stringify(window.__desks.map(d=>({id:d.id,x:d.x,z:d.z,f:d.facing})))'));
const plan=JSON.parse(fs.readFileSync(process.argv[2],'utf8'));const out=process.argv[3];fs.mkdirSync(out,{recursive:true});
for(const st of plan.stills){await ev(`window.__cam(${st.c.join(',')})`);const sh=await send('Page.captureScreenshot',{format:'png'});fs.writeFileSync(`${out}/${st.n}.png`,Buffer.from(sh.result.data,'base64'));}
for(const v of plan.videos){fs.mkdirSync(`${out}/${v.n}`,{recursive:true});const N=v.keys.length-1,F=v.frames;for(let f=0;f<F;f++){const t=f/(F-1)*N,k=Math.min(N-1,Math.floor(t)),u=t-k;const s=u*u*(3-2*u);const c=v.keys[k].map((a,j)=>a+(v.keys[k+1][j]-a)*s);await ev(`window.__cam(${c.join(',')})`);const sh=await send('Page.captureScreenshot',{format:'jpeg',quality:90});fs.writeFileSync(`${out}/${v.n}/f${String(f).padStart(4,'0')}.jpg`,Buffer.from(sh.result.data,'base64'));}}
chrome.kill();srv.close();process.exit(0);
