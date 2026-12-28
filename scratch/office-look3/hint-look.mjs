// the Create a Sim hint in several window sizes: it touches no button and stays inside the window
import {smallPhotos,drawLater} from './small-photos.mjs';import {launch,pageUrl} from './lib.mjs';import fs from 'fs';
let fails=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fails++;},D='out/sim/hint';fs.mkdirSync(D,{recursive:true});
const b=await launch({w:960,h:580,port:9617});
try{await smallPhotos(b,128);await drawLater(b);ok(await b.open(pageUrl()+'?q=low&t=13&capture=1&stream=1&at=chapel&people=0'),'page loads');
await b.ev('window.__game.pause(true);window.__game.HIM.set(1e6,0,1e6);window.__draw=true;1');
ok(await b.ev(`(async()=>{const g=window.__game,w=ms=>new Promise(r=>setTimeout(r,ms));g.openCreator(null);for(let i=0;i<400&&!(g.creator.open&&g.creator.h);i++)await w(50);await w(500);document.querySelector('#cs [data-t=body]').click();await w(300);return !!g.creator.h})()`),'Create a Sim is open');
for(const [w,h] of [[960,580],[800,600],[1180,700],[1181,700],[1366,768],[1920,1080]]){await b.send('Emulation.setDeviceMetricsOverride',{width:w,height:h,deviceScaleFactor:1,mobile:false});
 const r=JSON.parse(await b.ev(`(async()=>{const w=ms=>new Promise(r=>setTimeout(r,ms));dispatchEvent(new Event('resize'));await w(700);const e=document.querySelector('#cs .hint'),R=e.getBoundingClientRect(),hit=[...document.querySelectorAll('#cs .act button,#cs .top,#cs .tool,#cs .pan,#cs .rail,#cs .fits')].filter(q=>{const B=q.getBoundingClientRect();return B.width&&R.left<B.right&&R.right>B.left&&R.top<B.bottom&&R.bottom>B.top;}).map(q=>q.id||q.className);return JSON.stringify({text:e.textContent,at:[R.left,R.top,R.right,R.bottom].map(Math.round),hit})})()`));
 ok(r.text&&!r.hit.length&&r.at[0]>=0&&r.at[2]<=w,w+'x'+h+' '+JSON.stringify(r));if(w<1200||w===1366)await b.shot(D+'/'+w+'.png');}
}catch(e){ok(false,String(e.stack||e).slice(0,400));}ok(!b.errors.length,'no page errors '+b.errors.slice(0,2).join(' | '));await b.close();console.log(fails?fails+' FAILED':'ALL PASS');process.exit(fails?1:0);
