// headless-Chrome driver over the DevTools protocol (swiftshader, no GPU needed)
import {spawn} from 'child_process';import fs from 'fs';import path from 'path';import http from 'http';import {createRequire} from 'module';
const require=createRequire(import.meta.url);const WS=require('ws');
// The streamed build (dist/city: index.html + a/<hash> files) has to be served over http (fetch() can't read file://), so a page
// opened as file://…/dist/empire-look3.html goes to a local static server for dist/city instead, when that build is the newer one
// (LOOK3_SINGLE=1 keeps the one-file build).
const MIME={'.html':'text/html','.js':'text/javascript','.json':'application/json','.gltf':'model/gltf+json','.glb':'model/gltf-binary','.bin':'application/octet-stream','.jpg':'image/jpeg','.png':'image/png','.hdr':'application/octet-stream','.obj':'text/plain','.mtl':'text/plain'};
const servers={};
export function serveDir(dir,port){if(servers[dir])return servers[dir];
  servers[dir]=new Promise(res=>{const s=http.createServer((q,r)=>{let p=decodeURIComponent(q.url.split('?')[0]).replace(/^\/city\/?/,'/');if(p==='/')p='/index.html';
    const f=path.join(dir,path.normalize(p));if(!f.startsWith(dir)||!fs.existsSync(f)||fs.statSync(f).isDirectory()){r.writeHead(404);return r.end();}
    r.writeHead(200,{'content-type':MIME[path.extname(f)]||'application/octet-stream','cache-control':'max-age=3600'});fs.createReadStream(f).pipe(r);});
    s.listen(port||0,'127.0.0.1',()=>{s.unref();res(`http://127.0.0.1:${s.address().port}/city/`);});});return servers[dir];}
const HERE=path.dirname(new URL(import.meta.url).pathname),ONE=path.join(HERE,'dist/empire-look3.html'),DIR=path.join(HERE,'dist/city');
export const folderBuild=()=>{if(process.env.LOOK3_SINGLE)return false;const i=path.join(DIR,'index.html');if(!fs.existsSync(i))return false;return !fs.existsSync(ONE)||fs.statSync(i).mtimeMs>=fs.statSync(ONE).mtimeMs;};
// the page to open: the folder build over http when it's the newer build, else the one-file build
export function pageUrl(){return folderBuild()?'http://folder/':'file://'+ONE;}
async function resolvePage(url){const m=/^(?:file:\/\/.*\/dist\/empire-look3\.html|http:\/\/folder\/)(\?.*)?$/.exec(url);if(!m||(!folderBuild()&&url.startsWith('file:')))return url;
  return (await serveDir(DIR))+'index.html'+(m[1]||'');}
export async function launch({w=1280,h=720,port=9441,mobile=false}={}){
  const chrome=spawn(process.env.CHROME||['google-chrome','/repl/tools/bin/chromium','chromium'].find(b=>{try{return b.includes('/')?fs.existsSync(b):!!require('child_process').execSync('command -v '+b,{stdio:'pipe'}).length;}catch{return false;}}),['--headless=new','--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--user-data-dir=/tmp/chr-look3-'+port,'--remote-debugging-port='+port,'--hide-scrollbars','about:blank'],{stdio:'ignore'});
  let tab;for(let i=0;i<40;i++){await new Promise(r=>setTimeout(r,500));try{tab=(await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find(t=>t.type==='page');if(tab)break;}catch{}}
  const ws=new WS(tab.webSocketDebuggerUrl);await new Promise(r=>ws.on('open',r));let id=0;const pend={};const errors=[];
  ws.on('message',m=>{const d=JSON.parse(m);if(d.id&&pend[d.id]){pend[d.id](d);delete pend[d.id];}else if(d.method==='Runtime.exceptionThrown')errors.push((d.params.exceptionDetails.exception?.description||JSON.stringify(d.params.exceptionDetails)).slice(0,600));else if(d.method==='Runtime.consoleAPICalled'&&d.params.type==='error')errors.push('console.error '+JSON.stringify(d.params.args.map(a=>a.value||a.description)).slice(0,400));});
  const send=(method,params={})=>new Promise(r=>{const i=++id;pend[i]=r;ws.send(JSON.stringify({id:i,method,params}));});
  await send('Page.enable');await send('Runtime.enable');
  await send('Emulation.setDeviceMetricsOverride',{width:w,height:h,deviceScaleFactor:1,mobile});
  const ev=async(expr)=>{const r=await send('Runtime.evaluate',{expression:expr,returnByValue:true,awaitPromise:true});if(r.result.exceptionDetails)throw new Error('eval: '+JSON.stringify(r.result.exceptionDetails).slice(0,500));return r.result.result.value;};
  const shot=async f=>{const s=await send('Page.captureScreenshot',{format:'png'});fs.writeFileSync(f,Buffer.from(s.result.data,'base64'));};
  return{send,ev,shot,errors,close:()=>{try{ws.close();}catch{}chrome.kill();},async open(url){url=await resolvePage(url);await send('Page.navigate',{url});for(let i=0;i<120;i++){await new Promise(r=>setTimeout(r,500));if(await ev('!!window.__ready'))return true;if(errors.length)return false;}return false;}};}
