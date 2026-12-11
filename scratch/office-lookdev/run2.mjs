// node run2.mjs '[{"name":"city","shot":"city","time":"day"}]'   |  node run2.mjs video   (frames -> out2/frames, then ffmpeg)
import http from 'http'; import fs from 'fs'; import path from 'path'; import {spawn,execSync} from 'child_process'; import {createRequire} from 'module';
const require=createRequire(import.meta.url); const WS=require('ws'); const root=path.resolve('.');
const mime={'.html':'text/html','.js':'text/javascript','.json':'application/json','.png':'image/png','.jpg':'image/jpeg','.gltf':'model/gltf+json','.glb':'model/gltf-binary','.bin':'application/octet-stream','.obj':'text/plain','.mtl':'text/plain','.hdr':'application/octet-stream'};
const srv=http.createServer((req,res)=>{const p=path.join(root,decodeURIComponent(req.url.split('?')[0])); if(!p.startsWith(root)||!fs.existsSync(p)||fs.statSync(p).isDirectory()){res.statusCode=404;return res.end();} res.setHeader('content-type',mime[path.extname(p)]||'application/octet-stream'); fs.createReadStream(p).pipe(res);}).listen(8766);
const arg=process.argv[2]; const VIDEO=arg==='video'; const jobs=VIDEO?[{name:'video',shot:'push',time:'day'}]:JSON.parse(arg); fs.mkdirSync('out2',{recursive:true});
const chrome=spawn('google-chrome',['--headless=new','--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--user-data-dir=/tmp/chr-prof2','--remote-debugging-port=9334','about:blank'],{stdio:'ignore'});
await new Promise(r=>setTimeout(r,5000));
const tab=(await (await fetch('http://127.0.0.1:9334/json')).json()).find(t=>t.type==='page'); const ws=new WS(tab.webSocketDebuggerUrl); await new Promise(r=>ws.on('open',r)); let id=0; const pend={};
ws.on('message',m=>{const d=JSON.parse(m); if(d.id&&pend[d.id]){pend[d.id](d); delete pend[d.id];} else if(d.method==='Runtime.exceptionThrown') console.log('  [page]',JSON.stringify(d.params).slice(0,300));});
const send=(method,params={})=>new Promise(r=>{const i=++id;pend[i]=r;ws.send(JSON.stringify({id:i,method,params}));});
await send('Page.enable'); await send('Runtime.enable'); await send('Emulation.setDeviceMetricsOverride',{width:1280,height:720,deviceScaleFactor:1,mobile:false});
const all=[]; const shotPng=async f=>{const sh=await send('Page.captureScreenshot',{format:'png'}); fs.writeFileSync(f,Buffer.from(sh.result.data,'base64'));};
for(const j of jobs){ const url=`http://127.0.0.1:8766/index2.html?shot=${j.shot}&time=${j.time||'day'}&t=${j.t||0}${j.extra||''}`; await send('Page.navigate',{url}); let ok=false;
  for(let k=0;k<240;k++){await new Promise(r=>setTimeout(r,1000)); const r=await send('Runtime.evaluate',{expression:'window.__done?JSON.stringify({s:window.__stats,e:window.__err}):""',returnByValue:true}); const val=r.result.result.value; if(val){const v=JSON.parse(val); if(v.e){console.log(j.name,'ERR',v.e.slice(0,500));} else {
      if(VIDEO){ const S0=+process.argv[4]||0; if(!S0){fs.rmSync('out2/frames',{recursive:true,force:true});} fs.mkdirSync('out2/frames',{recursive:true}); const N=+process.argv[3]||144; for(let i=S0;i<N;i++){await send('Runtime.evaluate',{expression:`window.renderPush(${i/(N-1)})`}); await shotPng(`out2/frames/${String(i).padStart(4,'0')}.png`);} console.log('frames',N);}
      else { all.push({name:j.name,...v.s}); await shotPng(`out2/${j.name}.png`); console.log(j.name,JSON.stringify(v.s)); } ok=true;} break;}}
  if(!ok) console.log(j.name,'FAILED/timeout'); }
if(!VIDEO) fs.writeFileSync('out2/stats-'+Date.now()+'.json',JSON.stringify(all,null,1)); chrome.kill(); srv.close(); process.exit(0);
