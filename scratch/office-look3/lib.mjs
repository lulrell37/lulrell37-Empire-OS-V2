// headless-Chrome driver over the DevTools protocol (swiftshader, no GPU needed)
import {spawn} from 'child_process';import fs from 'fs';import {createRequire} from 'module';
const require=createRequire(import.meta.url);const WS=require('ws');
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
  return{send,ev,shot,errors,close:()=>{try{ws.close();}catch{}chrome.kill();},async open(url){await send('Page.navigate',{url});for(let i=0;i<120;i++){await new Promise(r=>setTimeout(r,500));if(await ev('!!window.__ready'))return true;if(errors.length)return false;}return false;}};}
