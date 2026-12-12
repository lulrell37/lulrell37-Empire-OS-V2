import http from 'http'; import fs from 'fs'; import path from 'path'; import {spawn} from 'child_process'; import {createRequire} from 'module';
const require=createRequire(import.meta.url); const WS=require('../office-lookdev/node_modules/ws');
const root=path.resolve('.'), repo=path.resolve('../..');
const mime={'.html':'text/html','.js':'text/javascript','.glb':'model/gltf-binary','.png':'image/png','.json':'application/json'};
const srv=http.createServer((req,res)=>{const u=decodeURIComponent(req.url.split('?')[0]);const p=u.startsWith('/assets/')?path.join(repo,u):path.join(root,u);if(!fs.existsSync(p)||fs.statSync(p).isDirectory()){res.statusCode=404;return res.end();}res.setHeader('content-type',mime[path.extname(p)]||'application/octet-stream');fs.createReadStream(p).pipe(res);}).listen(8772);
const N=Number(process.argv[2]||150);const time=process.argv[3]||'day';fs.mkdirSync('frames',{recursive:true});
const chrome=spawn('google-chrome',['--headless=new','--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--user-data-dir=/tmp/chr-prof-cl','--remote-debugging-port=9342','about:blank'],{stdio:'ignore'});
await new Promise(r=>setTimeout(r,5000));
const tabs=await (await fetch('http://127.0.0.1:9342/json')).json();const tab=tabs.find(t=>t.type==='page');
const ws=new WS(tab.webSocketDebuggerUrl);await new Promise(r=>ws.on('open',r));let id=0;const pend={};
ws.on('message',m=>{const d=JSON.parse(m);if(d.id&&pend[d.id]){pend[d.id](d);delete pend[d.id];}else if(d.method==='Runtime.exceptionThrown')console.log('[page]',JSON.stringify(d.params).slice(0,300));});
const send=(method,params={})=>new Promise(r=>{const i=++id;pend[i]=r;ws.send(JSON.stringify({id:i,method,params}));});
const ev=async e=>(await send('Runtime.evaluate',{expression:e,returnByValue:true})).result.result.value;
await send('Page.enable');await send('Runtime.enable');await send('Emulation.setDeviceMetricsOverride',{width:1280,height:720,deviceScaleFactor:1,mobile:false});
await send('Page.navigate',{url:`http://127.0.0.1:8772/office.html?time=${time}`});
for(let k=0;k<240;k++){await new Promise(r=>setTimeout(r,1000));const v=await ev('window.__done?(window.__err||"ok"):""');if(v){console.log('load',v.slice(0,500));break;}}
const shot=async(name)=>{const sh=await send('Page.captureScreenshot',{format:'png'});fs.writeFileSync(name,Buffer.from(sh.result.data,'base64'));};
const stills={'zoom_mid':[0.55],'zoom_glass':[0.8],'zoom_end':[1]};
for(let i=0;i<N;i++){await ev(`window.__zoom(${i},${N})`);await shot(`frames/f${String(i).padStart(4,'0')}.png`);}
fs.mkdirSync('out',{recursive:true});
for(const[n,[t]]of Object.entries(stills)){await ev(`window.__zoom(${Math.round(t*(N-1))},${N})`);await shot(`out/${time}_${n}.png`);}
await ev('window.__cam(0,3.2,7,0,1.4,-3)');await shot(`out/${time}_office_overview.png`);
await ev('window.__cam(-9,9,4,3,1,-3)');await shot(`out/${time}_office_corner.png`);
const ms=await ev('window.__fps(60)');const st=await ev('JSON.stringify(window.__tris())');console.log('fps',JSON.stringify({swiftshaderMsPerFrame:ms,...JSON.parse(st)}));fs.writeFileSync(`out/${time}_fps.json`,JSON.stringify({swiftshaderMsPerFrame:ms,...JSON.parse(st)}));
chrome.kill();srv.close();process.exit(0);
