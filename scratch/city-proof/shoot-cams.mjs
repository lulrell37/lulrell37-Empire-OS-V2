// Renders the office page from a list of cameras: node shoot-cams.mjs '[{"n":"a","c":[x,y,z,tx,ty,tz]}]' outDir
import http from 'http'; import fs from 'fs'; import path from 'path'; import {spawn} from 'child_process'; import {createRequire} from 'module';
const require=createRequire(import.meta.url); const WS=require('../office-lookdev/node_modules/ws');
const root=path.resolve('.'), repo=path.resolve('../..');
const mime={'.html':'text/html','.js':'text/javascript','.glb':'model/gltf-binary','.png':'image/png','.json':'application/json'};
const srv=http.createServer((req,res)=>{const u=decodeURIComponent(req.url.split('?')[0]);const p=u.startsWith('/assets/')?path.join(repo,u):path.join(root,u);if(!fs.existsSync(p)||fs.statSync(p).isDirectory()){res.statusCode=404;return res.end();}res.setHeader('content-type',mime[path.extname(p)]||'application/octet-stream');fs.createReadStream(p).pipe(res);}).listen(8773);
const jobs=process.argv[2].startsWith('@')?JSON.parse(fs.readFileSync(process.argv[2].slice(1),'utf8')):JSON.parse(process.argv[2]);const out=process.argv[3]||'out';fs.mkdirSync(out,{recursive:true});
const chrome=spawn('google-chrome',['--headless=new','--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--user-data-dir=/tmp/chr-prof-sc','--remote-debugging-port=9343','about:blank'],{stdio:'ignore'});
let tabs;for(let i=0;i<40;i++){await new Promise(r=>setTimeout(r,1000));try{tabs=await (await fetch('http://127.0.0.1:9343/json')).json();break;}catch(e){}}const tab=tabs.find(t=>t.type==='page');
const ws=new WS(tab.webSocketDebuggerUrl);await new Promise(r=>ws.on('open',r));let id=0;const pend={};
ws.on('message',m=>{const d=JSON.parse(m);if(d.id&&pend[d.id]){pend[d.id](d);delete pend[d.id];}else if(d.method==='Runtime.exceptionThrown')console.log('[page]',JSON.stringify(d.params).slice(0,300));});
const send=(method,params={})=>new Promise(r=>{const i=++id;pend[i]=r;ws.send(JSON.stringify({id:i,method,params}));});
const ev=async e=>(await send('Runtime.evaluate',{expression:e,returnByValue:true})).result.result.value;
await send('Page.enable');await send('Runtime.enable');await send('Emulation.setDeviceMetricsOverride',{width:1280,height:720,deviceScaleFactor:1,mobile:false});
await send('Page.navigate',{url:`http://127.0.0.1:8773/${process.env.PAGE||'office'}.html?${process.env.QS||'time=day'}`});
for(let k=0;k<240;k++){await new Promise(r=>setTimeout(r,1000));const v=await ev('window.__done?(window.__err||"ok"):""');if(v){console.log('load',v.slice(0,500));break;}}
for(const j of jobs){await ev(`window.__cam(${j.c.join(',')})`);const sh=await send('Page.captureScreenshot',{format:'png'});fs.writeFileSync(`${out}/${j.n}.png`,Buffer.from(sh.result.data,'base64'));console.log('shot',j.n);}
chrome.kill();srv.close();process.exit(0);
