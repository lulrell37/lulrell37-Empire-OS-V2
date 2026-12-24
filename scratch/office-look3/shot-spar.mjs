// node shot-spar.mjs : pictures of the bout with Doom and of the cross engraved on the armour (OUT, default out/spar-pics). q=low.
import {launch,pageUrl} from './lib.mjs';import fs from 'fs';const D=process.env.OUT||'out/spar-pics';fs.mkdirSync(D,{recursive:true});
const b=await launch({w:1100,h:620,port:9589}),E=b.ev;
const J=async js=>JSON.parse(await E(`(async()=>{const g=window.__game,P=g.P,S=g.sparrer(),wait=ms=>new Promise(r=>setTimeout(r,ms)),run=async(n,dt=.04)=>{for(let i=0;i<n;i++){g.step(dt);S.after(dt);if(i%5===4)await wait(12);}},look=(x,y,z,tx,ty,tz)=>{window.__shotCam=[x,y,z,tx,ty,tz];g.render(.016,true);};return JSON.stringify(await(async()=>{${js}})()??null);})()`));
const snap=async n=>{await b.shot(`${D}/${n}.png`);console.log('saved',n);};
try{await b.open(pageUrl()+'?q=low&t=12&capture=1&stream=1&at=latveria');await E('window.__game.pause(true);1');
const bout=async set=>J(`if(S.on)S.end();const r=g.doomer().rec();r.engraved=1;for(const p in r.armour)if(r.armour[p])r.armour[p]=['${set}',r.armour[p][1]||0];const p=g.toSpar('steel');for(let i=0;i<200&&!S.on;i++){g.step(.05);await wait(60);}await p;for(let i=0;i<80&&!(S.him.dressed&&S.him.fig.userData.rigged&&S.him.fig.userData.rigged.ready!==false);i++){g.step(.01);await wait(80);}await run(30);return [S.on,S.me.x,S.me.z,S.gy(S.me.x,S.me.z)]`);
console.log(await bout('iron'));await E(`{const s=document.createElement('style');s.textContent='body *{visibility:hidden!important}canvas#'+(document.querySelector('canvas').id||'c')+'{visibility:visible!important}';document.head.append(s);}1`);
const near=async(n,d,h,ty,side)=>{await J(`const m=S.me,a=m.yaw+${side},y=S.gy(m.x,m.z);look(m.x+Math.sin(a)*${d},y+${h},m.z+Math.cos(a)*${d},m.x,y+${ty},m.z);`);await snap(n);};
await near('1-chest-cross',1.5,1.45,1.35,.35);await near('2-shoulder-cross',1.5,1.6,1.4,1.3);
await J(`const m=S.me,q=S.him.f,x=(m.x+q.x)/2,z=(m.z+q.z)/2,y=S.gy(x,z);look(x+1.5,y+1.7,z+6,x,y+1.1,z);`);await snap('3-the-ring');
await J(`S.brk=0;S.him.f.hold=0;const q=S.him.f;for(let i=0;i<400;i++){g.step(.04);S.after(.04);if(q.m&&q.t>.35&&S.F.dist(q,S.me)<3)break;if(i%8===0)await wait(8);}const m=S.me,x=(m.x+q.x)/2,z=(m.z+q.z)/2,y=S.gy(x,z);look(x-1.2,y+1.6,z+4.4,x,y+1.15,z);`);await snap('4-his-blow');
console.log(await bout('cross'));await near('5-the-cross-set',2.6,1.4,1.1,.5);
console.log('errors',b.errors.slice(0,3));}catch(e){console.log('FAIL',String(e).slice(0,400));}finally{b.close();}
