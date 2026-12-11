import http from 'http'; import fs from 'fs'; import path from 'path'; import {spawn} from 'child_process'; import {createRequire} from 'module';
const require=createRequire(import.meta.url); const WS=require('ws');
const root=path.resolve('.'); const mime={'.html':'text/html','.js':'text/javascript','.json':'application/json','.png':'image/png','.jpg':'image/jpeg','.gltf':'model/gltf+json','.bin':'application/octet-stream','.obj':'text/plain','.mtl':'text/plain','.hdr':'application/octet-stream'};
const srv=http.createServer((req,res)=>{const p=path.join(root,decodeURIComponent(req.url.split('?')[0])); if(!p.startsWith(root)||!fs.existsSync(p)||fs.statSync(p).isDirectory()){res.statusCode=404;return res.end();} res.setHeader('content-type',mime[path.extname(p)]||'application/octet-stream'); fs.createReadStream(p).pipe(res);}).listen(8765);
const jobs=JSON.parse(process.argv[2]); fs.mkdirSync('out',{recursive:true});
const chrome=spawn('google-chrome',['--headless=new','--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--user-data-dir=/tmp/chr-prof','--remote-debugging-port=9333','about:blank'],{stdio:'ignore'});
await new Promise(r=>setTimeout(r,6000));
const tabs=await (await fetch('http://127.0.0.1:9333/json')).json(); const tab=tabs.find(t=>t.type==='page');
const ws=new WS(tab.webSocketDebuggerUrl); await new Promise(r=>ws.on('open',r)); let id=0; const pend={};
ws.on('message',m=>{const d=JSON.parse(m); if(d.id&&pend[d.id]){pend[d.id](d); delete pend[d.id];} else if(d.method==='Runtime.exceptionThrown'||d.method==='Log.entryAdded') console.log('  [page]',JSON.stringify(d.params).slice(0,300));});
const send=(method,params={})=>new Promise(r=>{const i=++id;pend[i]=r;ws.send(JSON.stringify({id:i,method,params}));});
await send('Page.enable'); await send('Runtime.enable'); await send('Emulation.setDeviceMetricsOverride',{width:1280,height:720,deviceScaleFactor:1,mobile:false});
const all=[];
for(const j of jobs){ const name=`${j.opt}_${j.shot}${j.time==='night'?'_night':j.time==='day'&&j.tag?'_day':''}`; const url=`http://127.0.0.1:8765/index.html?opt=${j.opt}&shot=${j.shot}&time=${j.time||'day'}`;
  await send('Page.navigate',{url}); let ok=false; for(let k=0;k<120;k++){await new Promise(r=>setTimeout(r,1000)); const r=await send('Runtime.evaluate',{expression:'window.__done?JSON.stringify({s:window.__stats,e:window.__err}):""',returnByValue:true}); if(r.result.result.value){const v=JSON.parse(r.result.result.value); if(v.e){console.log(name,'ERR',v.e.slice(0,400));} else {all.push(v.s); const sh=await send('Page.captureScreenshot',{format:'png'}); fs.writeFileSync(`out/${name}.png`,Buffer.from(sh.result.data,'base64')); console.log(name,JSON.stringify(v.s)); ok=true;} break;}}
  if(!ok) console.log(name,'FAILED/timeout'); }
fs.writeFileSync('out/stats.json',JSON.stringify(all,null,1)); chrome.kill(); srv.close(); process.exit(0);
