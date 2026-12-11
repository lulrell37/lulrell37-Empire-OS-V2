import http from 'http'; import fs from 'fs'; import path from 'path'; import {spawn} from 'child_process'; import {createRequire} from 'module';
const require=createRequire(import.meta.url); const WS=require('ws');
const root=path.resolve('.'), repo=path.resolve('../..');
const mime={'.html':'text/html','.js':'text/javascript','.glb':'model/gltf-binary','.png':'image/png'};
const srv=http.createServer((req,res)=>{const u=decodeURIComponent(req.url.split('?')[0]);const p=u.startsWith('/assets/')?path.join(repo,u):path.join(root,u);if(!fs.existsSync(p)||fs.statSync(p).isDirectory()){res.statusCode=404;return res.end();}res.setHeader('content-type',mime[path.extname(p)]||'application/octet-stream');fs.createReadStream(p).pipe(res);}).listen(8766);
const jobs=JSON.parse(process.argv[2]);const outDir=process.argv[3]||'out-city';fs.mkdirSync(outDir,{recursive:true});
const chrome=spawn('google-chrome',['--headless=new','--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--user-data-dir=/tmp/chr-prof2','--remote-debugging-port=9334','about:blank'],{stdio:'ignore'});
await new Promise(r=>setTimeout(r,5000));
const tabs=await (await fetch('http://127.0.0.1:9334/json')).json();const tab=tabs.find(t=>t.type==='page');
const ws=new WS(tab.webSocketDebuggerUrl);await new Promise(r=>ws.on('open',r));let id=0;const pend={};
ws.on('message',m=>{const d=JSON.parse(m);if(d.id&&pend[d.id]){pend[d.id](d);delete pend[d.id];}else if(d.method==='Runtime.exceptionThrown')console.log('[page]',JSON.stringify(d.params).slice(0,300));});
const send=(method,params={})=>new Promise(r=>{const i=++id;pend[i]=r;ws.send(JSON.stringify({id:i,method,params}));});
await send('Page.enable');await send('Runtime.enable');await send('Emulation.setDeviceMetricsOverride',{width:1280,height:720,deviceScaleFactor:1,mobile:false});
const all=[];
for(const j of jobs){const name=j.name||`${j.real===0?'holo':'real'}_${j.shot}`;await send('Page.navigate',{url:`http://127.0.0.1:8766/${j.page||'index-city.html'}?shot=${j.shot}&real=${j.real===0?0:1}&ids=${j.ids||''}&cam=${j.cam||''}`});
 let ok=false;for(let k=0;k<180;k++){await new Promise(r=>setTimeout(r,1000));const r=await send('Runtime.evaluate',{expression:'window.__done?JSON.stringify({s:window.__stats,e:window.__err}):""',returnByValue:true});const v=r.result.result.value;if(v){const o=JSON.parse(v);if(o.e)console.log(name,'ERR',o.e.slice(0,500));else{all.push(o.s);const sh=await send('Page.captureScreenshot',{format:'png'});fs.writeFileSync(`${outDir}/${name}.png`,Buffer.from(sh.result.data,'base64'));console.log(name,JSON.stringify(o.s));ok=true;}break;}}
 if(!ok)console.log(name,'FAILED');}
fs.writeFileSync(`${outDir}/stats.json`,JSON.stringify(all,null,1));chrome.kill();srv.close();process.exit(0);
