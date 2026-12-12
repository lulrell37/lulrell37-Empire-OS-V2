import http from 'http'; import fs from 'fs'; import path from 'path'; import {spawn} from 'child_process'; import {createRequire} from 'module';
const require=createRequire(import.meta.url); const WS=require('../office-lookdev/node_modules/ws');
const root=path.resolve('.'), repo=path.resolve('../..');
const mime={'.html':'text/html','.js':'text/javascript','.glb':'model/gltf-binary','.png':'image/png'};
const srv=http.createServer((req,res)=>{const u=decodeURIComponent(req.url.split('?')[0]);const p=u.startsWith('/assets/')?path.join(repo,u):path.join(root,u);if(!fs.existsSync(p)||fs.statSync(p).isDirectory()){res.statusCode=404;return res.end();}res.setHeader('content-type',mime[path.extname(p)]||'application/octet-stream');fs.createReadStream(p).pipe(res);}).listen(8771);
const jobs=JSON.parse(process.argv[2]);const outDir=process.argv[3]||'out';fs.mkdirSync(outDir,{recursive:true});
const chrome=spawn('google-chrome',['--headless=new','--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--user-data-dir=/tmp/chr-prof-cp','--remote-debugging-port=9341','about:blank'],{stdio:'ignore'});
await new Promise(r=>setTimeout(r,5000));
const tabs=await (await fetch('http://127.0.0.1:9341/json')).json();const tab=tabs.find(t=>t.type==='page');
const ws=new WS(tab.webSocketDebuggerUrl);await new Promise(r=>ws.on('open',r));let id=0;const pend={};
ws.on('message',m=>{const d=JSON.parse(m);if(d.id&&pend[d.id]){pend[d.id](d);delete pend[d.id];}else if(d.method==='Runtime.exceptionThrown')console.log('[page]',JSON.stringify(d.params).slice(0,300));else if(d.method==='Runtime.consoleAPICalled')console.log('[console]',d.params.args.map(a=>a.value).join(' ').slice(0,200));});
const send=(method,params={})=>new Promise(r=>{const i=++id;pend[i]=r;ws.send(JSON.stringify({id:i,method,params}));});
await send('Page.enable');await send('Runtime.enable');await send('Emulation.setDeviceMetricsOverride',{width:1280,height:720,deviceScaleFactor:1,mobile:false});
const all=[];
for(const j of jobs){const name=`${j.page||'city'}_${j.shot}_${j.time||'day'}`;await send('Page.navigate',{url:`http://127.0.0.1:8771/${j.page==='office'?'office':'index'}.html?shot=${j.shot}&time=${j.time||'day'}`});
 let ok=false;for(let k=0;k<240;k++){await new Promise(r=>setTimeout(r,1000));const r=await send('Runtime.evaluate',{expression:'window.__done?JSON.stringify({s:window.__stats,e:window.__err}):""',returnByValue:true});const v=r.result.result.value;if(v){const o=JSON.parse(v);if(o.e)console.log(name,'ERR',o.e.slice(0,600));else{all.push({name,...o.s});const sh=await send('Page.captureScreenshot',{format:'png'});fs.writeFileSync(`${outDir}/${name}.png`,Buffer.from(sh.result.data,'base64'));console.log(name,JSON.stringify(o.s));ok=true;}break;}}
 if(!ok)console.log(name,'FAILED');}
fs.writeFileSync(`${outDir}/stats.json`,JSON.stringify(all,null,1));chrome.kill();srv.close();process.exit(0);
