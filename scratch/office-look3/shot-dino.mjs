// KIND=rex node shot-dino.mjs : one Savage Land animal in the real game, framed on its own body: whole, face, roaring (out/savage-pics/). q=low.
import {launch,pageUrl} from './lib.mjs';import fs from 'fs';fs.mkdirSync('out/savage-pics',{recursive:true});
const K=process.env.KIND||'rex',b=await launch({w:1100,h:620,port:9572}),E=b.ev;
const J=async js=>JSON.parse(await E(`(async()=>{const g=window.__game,Q=g.savager(),plan=g.savagePlan,wait=ms=>new Promise(r=>setTimeout(r,ms));return JSON.stringify(await(async()=>{${js}})()??null);})()`));
try{await b.open(pageUrl()+'?q=low&t=10&capture=1&stream=1&at=chapel');await E('window.__game.pause(true);1');
console.log(await J(`g.travel('savage');for(let i=0;i<900&&!Q.on;i++){g.step(.05);if(i%5===4)await wait(20);}for(let i=0;i<40;i++){g.step(.04);Q.after(.04);if(i%4===3)await wait(60);}
 const c=Q.isle.c.filter(f=>f.kind==='${K}'&&f.hp>0).sort((a,b)=>{const s=q=>Math.abs(plan.savageY(q.x+9,q.z)-plan.savageY(q.x-9,q.z))+Math.abs(plan.savageY(q.x,q.z+9)-plan.savageY(q.x,q.z-9));return s(a)-s(b);})[0];window.__c=c;
 Q.reset({x:c.x+10,z:c.z+2,yaw:0});if(!Q.herd.some(q=>q.f===c))Q.dress(c);const d0=[Q.on,Q.herd.length,Q.isle.c.includes(c)];for(let i=0;i<300&&!Q.herd.some(q=>q.f===c&&q.b);i++)await wait(100);const d1=[Q.on,Q.herd.length,Q.herd.map(q=>q.f.kind+!!q.b).join(),!!Q.herd.find(q=>q.f===c)?.b];for(let i=0;i<4;i++){g.step(.02);Q.after(.02);}await wait(1500);g.player.visible=false;return [d0,d1,Q.on,Q.isle.c.includes(c),Q.me&&[Q.me.x|0,Q.me.z|0],[c.x|0,c.z|0,c.dead,c.taken,c.hp],Q.herd.map(q=>q.f.kind).join(),!!Q.herd.find(q=>q.f===c&&q.b),c.x|0,c.z|0];`));
await E(`{const s=document.createElement('style');s.textContent='body *{visibility:hidden!important}canvas#'+(document.querySelector('canvas').id||'c')+'{visibility:visible!important}';document.head.append(s);}1`);
// az: degrees round it from its nose; d and up in hip heights; aim: bone looked at
for(const [n,az,d,up,aim,jaw,lift] of [['whole',52,3.9,1.15,'chest',0,-.15],['face',38,1.25,1.42,'head',0,0],['roar',30,2.1,.95,'head',.8,-.1]]){
 console.log(n,await J(`const h=Q.herd.find(q=>q.f===window.__c),D=h.b,B=D.B,V=g.camera.position.constructor,H=D.S.hip,p=new V(),r=new V(),a=new V();D.fig.updateMatrixWorld(true);B.head.getWorldPosition(p);B.hips.getWorldPosition(r);const yaw=Math.atan2(p.x-r.x,p.z-r.z)+${az}*Math.PI/180;B.${aim}.getWorldPosition(a);
 ${jaw?`B.jaw.rotation.x+=${jaw};D.fig.updateMatrixWorld(true);`:''}const x=a.x+Math.sin(yaw)*${d}*H,z=a.z+Math.cos(yaw)*${d}*H,G=plan.savageY(r.x,r.z);D.lod(1);window.__shotCam=[x,Math.max(G+${up}*H,plan.savageY(x,z)+.6),z,a.x,a.y+${lift}*H,a.z];g.render(.016,true);return [H,+(a.y-G).toFixed(2)];`));
 await b.shot(`out/savage-pics/${K}-${n}.png`);}
console.log('errors',b.errors.slice(0,3));}finally{b.close();}
