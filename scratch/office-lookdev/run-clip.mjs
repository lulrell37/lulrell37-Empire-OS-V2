import http from 'http'; import fs from 'fs'; import path from 'path'; import {spawn} from 'child_process'; import {createRequire} from 'module';
const require=createRequire(import.meta.url); const WS=require('ws');
const root=path.resolve('.'), repo=path.resolve('../..');
const srv=http.createServer((req,res)=>{const u=decodeURIComponent(req.url.split('?')[0]);const p=u.startsWith('/assets/')?path.join(repo,u):path.join(root,u);if(!fs.existsSync(p)||fs.statSync(p).isDirectory()){res.statusCode=404;return res.end();}res.setHeader('content-type',p.endsWith('.js')?'text/javascript':p.endsWith('.html')?'text/html':'application/octet-stream');res.end(fs.readFileSync(p));}).listen(8767);
const out=process.argv[2];fs.mkdirSync(out,{recursive:true});const N=+process.argv[3]||96;
const chrome=spawn('google-chrome',['--headless=new','--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--user-data-dir=/tmp/chr-prof3','--remote-debugging-port=9335','about:blank'],{stdio:'ignore'});
await new Promise(r=>setTimeout(r,5000));
const tab=(await (await fetch('http://127.0.0.1:9335/json')).json()).find(t=>t.type==='page');
const ws=new WS(tab.webSocketDebuggerUrl);await new Promise(r=>ws.on('open',r));let id=0;const pend={};
ws.on('message',m=>{const d=JSON.parse(m);if(d.id&&pend[d.id]){pend[d.id](d);delete pend[d.id];}});
const send=(method,params={})=>new Promise(r=>{const i=++id;pend[i]=r;ws.send(JSON.stringify({id:i,method,params}));});
const ev=async e=>(await send('Runtime.evaluate',{expression:e,returnByValue:true})).result.result.value;
await send('Page.enable');await send('Runtime.enable');await send('Emulation.setDeviceMetricsOverride',{width:1280,height:720,deviceScaleFactor:1,mobile:false});
await send('Page.navigate',{url:'http://127.0.0.1:8767/index-city.html?shot=overview'});
for(let k=0;k<120;k++){await new Promise(r=>setTimeout(r,1000));if(await ev('window.__done?1:0'))break;}
const stats=await ev('JSON.stringify(window.__stats)');console.log(stats);
const ms=await ev('window.__fps(200)');console.log('mean render ms/frame (software GL):',ms);
for(let i=0;i<N;i++){await ev(`window.__frame(${i},${N})`);const sh=await send('Page.captureScreenshot',{format:'jpeg',quality:85});fs.writeFileSync(`${out}/f${String(i).padStart(3,'0')}.jpg`,Buffer.from(sh.result.data,'base64'));}
chrome.kill();srv.close();process.exit(0);
