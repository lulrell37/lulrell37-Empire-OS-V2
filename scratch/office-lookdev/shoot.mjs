import http from 'http'; import fs from 'fs'; import path from 'path'; import {spawn} from 'child_process'; import {createRequire} from 'module';
const require=createRequire(import.meta.url); const WS=require('ws');
const root=path.resolve('../..'); const outDir=path.resolve(process.argv[4]||'out'); fs.mkdirSync(outDir,{recursive:true});
const mime={'.html':'text/html','.js':'text/javascript','.json':'application/json','.png':'image/png','.jpg':'image/jpeg'};
http.createServer((req,res)=>{const p=path.join(root,decodeURIComponent(req.url.split('?')[0]));if(!p.startsWith(root)||!fs.existsSync(p)||fs.statSync(p).isDirectory()){res.statusCode=404;return res.end();}res.setHeader('content-type',mime[path.extname(p)]||'application/octet-stream');fs.createReadStream(p).pipe(res);}).listen(8766);
const shots=JSON.parse(fs.readFileSync(process.argv[2],'utf8')); const query=process.argv[3]||'';
const chrome=spawn('google-chrome',['--headless=new','--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--user-data-dir=/tmp/chr-prof2','--remote-debugging-port=9334','about:blank'],{stdio:'ignore'});
await new Promise(r=>setTimeout(r,5000));
const tab=(await (await fetch('http://127.0.0.1:9334/json')).json()).find(t=>t.type==='page');
const ws=new WS(tab.webSocketDebuggerUrl);await new Promise(r=>ws.on('open',r));let id=0;const pend={};
ws.on('message',m=>{const d=JSON.parse(m);if(d.id&&pend[d.id]){pend[d.id](d);delete pend[d.id];}else if(d.method==='Runtime.exceptionThrown')console.log('[page]',JSON.stringify(d.params).slice(0,300));});
const send=(method,params={})=>new Promise(r=>{const i=++id;pend[i]=r;ws.send(JSON.stringify({id:i,method,params}));});
await send('Page.enable');await send('Runtime.enable');await send('Emulation.setDeviceMetricsOverride',{width:1280,height:720,deviceScaleFactor:1,mobile:false});
await send('Page.navigate',{url:'http://127.0.0.1:8766/scratch/office-lookdev/index-office.html?'+query});
for(let k=0;k<120;k++){await new Promise(r=>setTimeout(r,1000));const r=await send('Runtime.evaluate',{expression:'window.__done?(window.__err||"ok"):""',returnByValue:true});const v=r.result.result.value;if(v){if(v!=='ok'){console.log('ERR',v.slice(0,500));process.exit(1);}break;}}
for(const s of shots){await send('Runtime.evaluate',{expression:`window.__cam(${s.cam.join(',')})`});const sh=await send('Page.captureScreenshot',{format:'png'});fs.writeFileSync(path.join(outDir,s.name+'.png'),Buffer.from(sh.result.data,'base64'));console.log('shot',s.name);}
const dd=await send('Runtime.evaluate',{expression:'JSON.stringify([window.__dbg,window.__tracks])',returnByValue:true});console.log(dd.result.result.value);chrome.kill();process.exit(0);
