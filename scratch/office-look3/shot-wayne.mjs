// node shot-wayne.mjs : pictures of Wayne Manor and the Batcave for him (out/wayne/). q=low, small window.
import {launch,pageUrl} from './lib.mjs';
const T=process.env.T||'16.5',only=process.env.ONLY;const b=await launch({w:1100,h:620,port:9509}),E=b.ev;
const go=id=>E(`(async()=>{const g=window.__game,w=ms=>new Promise(r=>setTimeout(r,ms));let r=false;for(let i=0;i<40&&!r;i++){r=g.travel('${id}');if(!r)for(let k=0;k<10;k++)g.step(.1);await w(20);}for(let i=0;i<120;i++){g.step(.1);if(i%6===5)await w(40);}return JSON.stringify([g.P.mode,g.P.x,g.P.y,g.P.z,g.busy]);})()`);
const shot=async(n,c)=>{if(only&&!n.includes(only))return;await E(`(async()=>{const g=window.__game;window.__shotCam=${JSON.stringify(c)};for(let i=0;i<14;i++){g.step(.05);await new Promise(r=>setTimeout(r,60));}g.render(.016,true);})()`);await b.shot(`out/wayne/${n}.png`);console.log('saved',n);};
try{await b.open(pageUrl()+`?q=low&capture=1&stream=1&t=${T}`);await E('window.__game.pause(true);1');
await E(`{const s=document.createElement('style');s.textContent='body *{visibility:hidden!important}canvas#'+(document.querySelector('canvas').id||'c')+'{visibility:visible!important}';document.head.append(s);}1`);
console.log(await go('wayne'));const X=2260,Z=-155;
await shot('manor-1-front',[X-24,8,Z+42,X,7,Z-8]);await shot('manor-2-above',[X+48,34,Z+40,X,3,Z-14]);await shot('manor-3-door',[X-7,2.6,Z+15,X,4.5,Z]);
await E(`(()=>{const g=window.__game;g.P.x=2260;g.P.z=-164;g.P.path=null;for(let i=0;i<30;i++)g.step(.05);})()`);
await shot('manor-4-hall',[X,3.2,Z-2,X,2.6,Z-24]);await shot('manor-5-hall-side',[X+20,3.6,Z-5,X-12,1.2,Z-18]);
const c=JSON.parse(await go('cave'));console.log(c);const y=c[2];
await shot('cave-1-computer',[X+6,y+3.6,-176,X,y+2.6,-196]);await shot('cave-2-wide',[2228,y+9,-146,2266,y+1,-182]);await shot('cave-3-other-way',[2290,y+7,-196,2250,y+1,-165]);
console.log('errors',b.errors.slice(0,3));}finally{b.close();}
