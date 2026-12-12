import http from 'http'; import fs from 'fs'; import path from 'path'; import {spawn} from 'child_process'; import {createRequire} from 'module';
const require=createRequire(import.meta.url); const WS=require('ws');
const root=path.resolve('.');const outDir=path.resolve(process.argv[2]||'out-walk');fs.mkdirSync(outDir,{recursive:true});
const srv=http.createServer((req,res)=>{const p=path.join(root,decodeURIComponent(req.url.split('?')[0]));if(!fs.existsSync(p)||fs.statSync(p).isDirectory()){res.statusCode=404;return res.end();}res.setHeader('content-type',p.endsWith('.html')?'text/html':'text/javascript');fs.createReadStream(p).pipe(res);}).listen(8767);
const chrome=spawn('google-chrome',['--headless=new','--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--user-data-dir=/tmp/chr-prof3','--remote-debugging-port=9335','about:blank'],{stdio:'ignore'});
await new Promise(r=>setTimeout(r,5000));
const tab=(await (await fetch('http://127.0.0.1:9335/json')).json()).find(t=>t.type==='page');
const ws=new WS(tab.webSocketDebuggerUrl);await new Promise(r=>ws.on('open',r));let id=0;const pend={};
ws.on('message',m=>{const d=JSON.parse(m);if(d.id&&pend[d.id]){pend[d.id](d);delete pend[d.id];}else if(d.method==='Runtime.exceptionThrown')console.log('[page]',JSON.stringify(d.params).slice(0,300));});
const send=(method,params={})=>new Promise(r=>{const i=++id;pend[i]=r;ws.send(JSON.stringify({id:i,method,params}));});
await send('Page.enable');await send('Runtime.enable');await send('Emulation.setDeviceMetricsOverride',{width:1280,height:720,deviceScaleFactor:1,mobile:false});
await send('Page.navigate',{url:'http://127.0.0.1:8767/index-walk.html'});
for(let k=0;k<90;k++){await new Promise(r=>setTimeout(r,1000));const r=await send('Runtime.evaluate',{expression:'window.__done?(window.__err||"ok"):""',returnByValue:true});const v=r.result.result.value;if(v){if(v!=='ok'){console.log('ERR',v.slice(0,600));chrome.kill();process.exit(1);}break;}}
const ev=async e=>{const r=await send('Runtime.evaluate',{expression:e,returnByValue:true});if(r.result.exceptionDetails)console.log('EXC',e.slice(0,80),JSON.stringify(r.result.exceptionDetails).slice(0,200));return r.result.result&&r.result.result.value;};
const steps=JSON.parse(fs.readFileSync(process.argv[3],'utf8'));let n=0;
for(const s of steps){for(const e of s.js)await ev(e);const frames=s.frames||1;for(let f=0;f<frames;f++){if(s.each)for(const e of s.each)await ev(e.replace(/\$f/g,f));await ev('window.__render()');const sh=await send('Page.captureScreenshot',{format:'png'});fs.writeFileSync(path.join(outDir,`${String(n++).padStart(4,'0')}_${s.name}.png`),Buffer.from(sh.result.data,'base64'));}console.log(s.name);}
chrome.kill();srv.close();process.exit(0);
