// headless-Chrome driver over the DevTools protocol (swiftshader, no GPU needed)
import {spawn} from 'child_process';import fs from 'fs';import path from 'path';import http from 'http';import {createRequire} from 'module';
const require=createRequire(import.meta.url);const WS=require('ws');
// The streamed build (dist/city: index.html + a/<hash> files) has to be served over http (fetch() can't read file://), so a page
// opened as file://…/dist/empire-look3.html goes to a local static server for dist/city instead, when that build is the newer one
// (LOOK3_SINGLE=1 keeps the one-file build).
const MIME={'.html':'text/html','.js':'text/javascript','.json':'application/json','.gltf':'model/gltf+json','.glb':'model/gltf-binary','.bin':'application/octet-stream','.jpg':'image/jpeg','.png':'image/png','.hdr':'application/octet-stream','.obj':'text/plain','.mtl':'text/plain'};
const servers={};
// LOOK3_LIVE=https://…/city/ : a build with only the changed files (jarvis-game.mjs) takes every other file from the live game as it is asked for, and keeps it beside the build
const coming={};
function fromLive(p,dir){const store=dir.replace(/\/$/,'')+'-live',f=path.join(store,path.basename(p));if(fs.existsSync(f))return Promise.resolve(f);
  return coming[f]||(coming[f]=(async()=>{for(let i=0;i<3;i++)try{const r=await fetch(process.env.LOOK3_LIVE+'a/'+path.basename(p));if(r.status===404)return null;if(!r.ok)throw 0;const b=Buffer.from(await r.arrayBuffer());fs.mkdirSync(store,{recursive:true});fs.writeFileSync(f+'.tmp',b);fs.renameSync(f+'.tmp',f);return f;}catch(e){await new Promise(q=>setTimeout(q,800));}return null;})().finally(()=>{delete coming[f];}));}
export function serveDir(dir,port){if(servers[dir])return servers[dir];
  servers[dir]=new Promise(res=>{const s=http.createServer((q,r)=>{let p=decodeURIComponent(q.url.split('?')[0]).replace(/^\/city\/?/,'/');if(p==='/')p='/index.html';
    let f=path.join(dir,path.normalize(p));if(process.env.LOOK3_LIVE&&/^\/a\/[\w.-]+$/.test(p)&&!fs.existsSync(f))return fromLive(p,dir).then(g=>{if(!g){r.writeHead(404);return r.end();}r.writeHead(200,{'content-type':MIME[path.extname(g)]||'application/octet-stream','cache-control':'max-age=3600'});fs.createReadStream(g).pipe(r);});if(!f.startsWith(dir)||!fs.existsSync(f)||fs.statSync(f).isDirectory()){r.writeHead(404);return r.end();}
    r.writeHead(200,{'content-type':MIME[path.extname(f)]||'application/octet-stream','cache-control':'max-age=3600'});fs.createReadStream(f).pipe(r);});
    s.listen(port||0,'127.0.0.1',()=>{s.unref();res(`http://127.0.0.1:${s.address().port}/city/`);});});return servers[dir];}
const HERE=path.dirname(new URL(import.meta.url).pathname),ONE=path.join(HERE,'dist/empire-look3.html'),DIR=process.env.LOOK3_DIR||path.join(HERE,'dist/city');
// The streamed build is always used when it exists (2026-12-17: the 174 MB one-file build, decoded whole by Chrome, is what ran
// this 8 GB machine out of memory). LOOK3_SINGLE=1 still opens the one-file build on purpose.
export const folderBuild=()=>{if(process.env.LOOK3_SINGLE)return false;return fs.existsSync(path.join(DIR,'index.html'));};
// the page to open: the folder build over http when it's the newer build, else the one-file build
export function pageUrl(){return folderBuild()?'http://folder/':'file://'+ONE;}
async function resolvePage(url){const m=/^(?:file:\/\/.*\/dist\/empire-look3\.html|http:\/\/folder\/)(\?.*)?$/.exec(url);if(!m||(!folderBuild()&&url.startsWith('file:')))return url;
  return (await serveDir(DIR))+'index.html'+(m[1]||'');}

// ---- crash guards (2026-12-17). This machine has 8 GB and no swap: when it runs out, Replit restarts the whole machine and the
// Claude session dies with it. So every browser these scripts start:
//  - runs low quality (?q=low added unless the URL sets q, or LOOK3_FULL=1),
//  - runs in its own process group, and closing it kills the WHOLE group (chrome.kill() alone left its renderer and GPU processes
//    running, so every crashed or cut-off script leaked a browser),
//  - is killed with its script if the script exits, is interrupted or is killed,
//  - is killed by a watchdog when the machine's available memory drops under LOOK3_GUARD_MB (default 1500 MB),
//  - starts by clearing browsers an earlier script left behind (a look3 profile whose Node script is gone).
const GUARD_MB=+(process.env.LOOK3_GUARD_MB||1500);
export const availMB=()=>{try{return +/MemAvailable:\s+(\d+)/.exec(fs.readFileSync('/proc/meminfo','utf8'))[1]/1024|0;}catch{return Infinity;}};
const groups=new Set();
const killGroup=pid=>{try{process.kill(-pid,'SIGKILL');}catch{}try{process.kill(pid,'SIGKILL');}catch{}};
const killAll=()=>{for(const g of groups)killGroup(g);groups.clear();};
let hooked=false;
function hookExit(){if(hooked)return;hooked=true;process.on('exit',killAll);
  for(const sig of ['SIGINT','SIGTERM','SIGHUP'])process.on(sig,()=>{killAll();process.exit(130);});
  process.on('uncaughtException',e=>{killAll();console.error(e);process.exit(1);});
  process.on('unhandledRejection',e=>{killAll();console.error(e);process.exit(1);});}
export function killStale(){let n=0;
  for(const d of fs.readdirSync('/proc')){if(!/^\d+$/.test(d))continue;let args,ppid;
    try{args=fs.readFileSync(`/proc/${d}/cmdline`,'utf8');if(!args.includes('--user-data-dir=/tmp/chr-look3-')||args.includes('--type='))continue;
      ppid=+fs.readFileSync(`/proc/${d}/stat`,'utf8').split(') ')[1].split(' ')[1];}catch{continue;}
    let alive=false;try{alive=ppid>1&&/node/.test(fs.readFileSync(`/proc/${ppid}/cmdline`,'utf8'));}catch{}
    if(!alive){killGroup(+d);n++;}}
  if(n)console.log(`lib: cleared ${n} browser(s) an earlier script left running`);
  // their profile folders too: /tmp is RAM on this machine, and four old test profiles held 1.2 GB of it (2026-12-17), enough to
  // trip the memory guard on the next test. A folder whose browser is still running is left alone.
  const live=new Set();for(const d of fs.readdirSync('/proc')){if(!/^\d+$/.test(d))continue;try{const m=fs.readFileSync(`/proc/${d}/cmdline`,'utf8').match(/--user-data-dir=(\/tmp\/chr-look3-\d+)/);if(m)live.add(m[1]);}catch{}}
  for(const f of fs.readdirSync('/tmp')){const full='/tmp/'+f;if(/^chr-look3-\d+$/.test(f)&&!live.has(full))try{fs.rmSync(full,{recursive:true,force:true});}catch{}}
  return n;}
const lowQ=url=>{if(process.env.LOOK3_FULL||/[?&]q=/.test(url)||!/^https?:\/\/127\.0\.0\.1|^file:/.test(url))return url;return url+(url.includes('?')?'&':'?')+'q=low';};

export async function launch({w=1280,h=720,port=9441,mobile=false}={}){
  killStale();if(availMB()<GUARD_MB+1000)throw new Error(`lib: only ${availMB()} MB available, not starting a browser`);
  const chrome=spawn(process.env.CHROME||['google-chrome','/repl/tools/bin/chromium','chromium'].find(b=>{try{return b.includes('/')?fs.existsSync(b):!!require('child_process').execSync('command -v '+b,{stdio:'pipe'}).length;}catch{return false;}}),['--headless=new',...(process.env.CHR_ARGS||'').split(' ').filter(Boolean),'--disk-cache-size='+(process.env.CHR_CACHE||1000000),'--media-cache-size=1000000','--disable-gpu-shader-disk-cache','--no-sandbox','--js-flags=--max-old-space-size=2048'+(process.env.JS_FLAGS?' '+process.env.JS_FLAGS:''),'--renderer-process-limit=2','--disable-dev-shm-usage','--disable-extensions','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--user-data-dir=/tmp/chr-look3-'+port,'--remote-debugging-port='+port,'--hide-scrollbars','--disable-component-update','--disable-background-networking','--disk-cache-size=1048576','about:blank'],{stdio:'ignore',detached:true});
  hookExit();groups.add(chrome.pid);
  // the page keeps what it read while loading (half its memory, 2026-12-25) until the engine gets round to sweeping: swept as soon as room gets short
  let sweep=null,swept=0;const dog=setInterval(()=>{const a=availMB();if(sweep&&a<GUARD_MB+(process.env.NOSWEEP?350:1100)&&Date.now()-swept>9000){swept=Date.now();sweep();}if(a<GUARD_MB){console.log(`FAIL memory guard: only ${a} MB available (under ${GUARD_MB}), browser killed before it takes the machine down`);killAll();process.exit(3);}},1000);dog.unref();
  let tab;for(let i=0;i<40;i++){await new Promise(r=>setTimeout(r,500));try{tab=(await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find(t=>t.type==='page');if(tab)break;}catch{}}
  const ws=new WS(tab.webSocketDebuggerUrl);await new Promise(r=>ws.on('open',r));let id=0;const pend={};const errors=[];
  ws.on('message',m=>{const d=JSON.parse(m);if(d.id&&pend[d.id]){pend[d.id](d);delete pend[d.id];}else if(d.method==='Runtime.exceptionThrown')errors.push((d.params.exceptionDetails.exception?.description||JSON.stringify(d.params.exceptionDetails)).slice(0,600));else if(d.method==='Runtime.consoleAPICalled'&&d.params.type==='error')errors.push('console.error '+JSON.stringify(d.params.args.map(a=>a.value||a.description)).slice(0,400));});
  const send=(method,params={})=>new Promise(r=>{const i=++id;pend[i]=r;ws.send(JSON.stringify({id:i,method,params}));});
  await send('Page.enable');await send('Runtime.enable');sweep=()=>send('HeapProfiler.collectGarbage');
  await send('Emulation.setDeviceMetricsOverride',{width:w,height:h,deviceScaleFactor:1,mobile});
  const ev=async(expr)=>{const r=await send('Runtime.evaluate',{expression:expr,returnByValue:true,awaitPromise:true});if(r.result.exceptionDetails)throw new Error('eval: '+JSON.stringify(r.result.exceptionDetails).slice(0,500));return r.result.result.value;};
  const shot=async f=>{const s=await send('Page.captureScreenshot',{format:'png'});fs.writeFileSync(f,Buffer.from(s.result.data,'base64'));};
  return{send,ev,shot,errors,close:()=>{try{ws.close();}catch{}clearInterval(dog);killGroup(chrome.pid);groups.delete(chrome.pid);setTimeout(()=>{try{fs.rmSync('/tmp/chr-look3-'+port,{recursive:true,force:true});}catch{}},300).unref();},async open(url){
    // a test that takes no pictures gets small photos (2026-12-25: a page held nearly 1 GB of them, uncompressed here, and test after test died on
    // the memory guard): the chip is said to take nothing over TEXMAX pixels, so the engine scales each photo down on its way in. TEXMAX=0 = full size.
    const tm=+(process.env.TEXMAX??(/[?&]hitex/.test(url)?0:/[?&]post=1/.test(url)?1024:256));if(tm)await send('Page.addScriptToEvaluateOnNewDocument',{source:`for(const G of [self.WebGLRenderingContext,self.WebGL2RenderingContext])if(G){const f=G.prototype.getParameter;G.prototype.getParameter=function(k){return k===3379?${/[?&]shadows=1/.test(url)?Math.max(2048,tm):tm}:f.call(this,k);};}self.__texMax=${tm};
    {const mk=self.createImageBitmap.bind(self);self.createImageBitmap=async(...a)=>{const b=await mk(...a),m=Math.max(b.width,b.height);if(m<=${tm}||a.length>2)return b;const w=Math.max(1,Math.round(b.width*${tm}/m)),h=Math.max(1,Math.round(b.height*${tm}/m)),s=await mk(b,{resizeWidth:w,resizeHeight:h,resizeQuality:'medium',premultiplyAlpha:'none'});b.close();return s;};}`});
    url=lowQ(await resolvePage(url));await send('Page.navigate',{url});for(let i=0;i<120;i++){await new Promise(r=>setTimeout(r,500));if(await ev('!!window.__ready')){await sweep();return true;}if(errors.length)return false;}return false;}};}
