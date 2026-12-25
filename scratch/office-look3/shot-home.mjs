// The whole of a place in pictures (owner, 2026-12-25: "i need to see entire plzce not just 1 room"): outside, every floor from above, every room.
// node shot-home.mjs apt_deandre  ->  out/homes/<id>/*.png, out/homes/<id>/<id>-sheet-<floor>.jpg (rooms with their names)
import {launch,pageUrl} from './lib.mjs';import {APTS} from './src/aptPlans.js';import fs from 'fs';import {execFileSync} from 'child_process';
const id=process.argv[2],A=APTS[id],DIR='out/homes/'+id;fs.rmSync(DIR,{recursive:true,force:true});fs.mkdirSync(DIR,{recursive:true});
const b=await launch({w:960,h:540,port:9551});if(!await b.open(pageUrl().replace(/\?.*$/,'')+'?q=low&t=14&capture=1&stream=1')){console.log('page failed',b.errors);process.exit(1);}
const J=async js=>JSON.parse(await b.ev(`(async()=>{const g=window.__game,P=g.P,wait=ms=>new Promise(r=>setTimeout(r,ms)),run=async(n,dt=.05)=>{for(let i=0;i<n;i++){g.step(dt);if(i%10===9)await wait(4);}},until=async(f,s=30,dt=.05)=>{for(let i=0;i<s/dt;i++){if(f())return true;g.step(dt);if(i%10===9)await wait(4);}return !!f();};
  const click=async t=>{const e=[...document.querySelectorAll('#dlg button')].find(q=>q.textContent.includes(t));if(!e)return false;e.click();await run(4);return true;};const out=await(async()=>{${js}})();return JSON.stringify(out===undefined?null:out);})()`));
await b.ev(`window.__game.pause(true);{const s=document.createElement('style');s.textContent='body>*:not(canvas):not(script){opacity:0!important}canvas{opacity:1!important}';document.head.append(s);}1`);
// open: which floor has its ceiling off for the picture
const shot=async(name,c,n=30,open=-1)=>{await J(`window.__shotCam=${JSON.stringify(c)};const H=g.homeById&&g.homeById('${id}'),off=()=>{if(H&&${open}>=0){const C=H.floors[${open}].ceil;if(C)C.visible=false;}};for(let i=0;i<${n};i++){g.step(.02);off();if(i%4===0)g.render(.02,true);await wait(50);}off();g.render(.02,true);return 1`);await b.shot(`${DIR}/${name}.png`);await J('window.__shotCam=null;return 1');};
await J(`for(let i=0;i<60;i++){if(g.travel('${id}'))break;await run(4,.1);}await until(()=>!g.busy&&g.area==='city',40,.1);await wait(1500);await run(20,.1);return 1`);
await shot('0-outside',[A.x+22,A.y*.55+6,A.z+44,A.x,A.y*.5,A.z],90);await shot('0-door',[A.x+A.door+7,2.4,A.z+24,A.x+A.door,3.2,A.z+11],60);await shot('0-roof',[A.x+24,A.y+13,A.z+34,A.x,A.y+3,A.z],60);
console.log('inside',await J(`const d=g.interactables().find(i=>i.k==='apt'&&i.id==='${id}');g.act('apt',d);await run(5);await click('Knock');return await until(()=>P.mode==='home'&&P.home==='${id}'&&!g.busy,25)`));
const info=await J(`const H=g.homeById('${id}');return {ox:H.ox,oz:H.oz,f:H.plan.floors.map(f=>({y:f.y,n:f.items.length,rooms:f.rooms.map(r=>[r.name,r.x0,r.z0,r.x1,r.z1,r.floor])}))}`);
for(const [i,f] of info.f.entries()){
  if(i)console.log('up',await J(`const H=g.homeById('${id}'),l=g.amen.spots.find(s=>s.area==='home:${id}'&&s.use==='aplift'&&s.floor===0);P.x=l.go[0];P.z=l.go[1];g.useFixture(l);return await until(()=>H.floor===1&&!g.busy,20)`));
  await J(`const s=g.homeById('${id}').floors[${i}];for(let k=0;k<50;k++){await run(3);await wait(120);if(s.furniture.children.length>=${f.n})break;}await wait(2500);await run(40);return 1`);
  const at=(x,y,z)=>[info.ox+x,f.y+.15+y,info.oz+z];
  await shot(`${i+1}-whole-floor`,[...at(0,25,12),...at(0,0,.6)],60,i);await shot(`${i+1}-whole-floor-b`,[...at(-19,17,18),...at(0,0,0)],40,i);
  const L=[],seen=new Set();let k=0;for(const [name,x0,z0,x1,z1,fl] of f.rooms){if(fl==='sealed'||(x1-x0)*(z1-z0)<9)continue;const w=x1-x0,d=z1-z0,s=Math.max(w*.62,d)*.95+2.4,cx=(x0+x1)/2,cz=(z0+z1)/2,n=`${i+1}r${String(++k).padStart(2,'0')}`;
    await shot(n,[...at(cx,s,cz+d*.42),...at(cx,.4,cz)],26,i);L.push('-label',name,`${DIR}/${n}.png`);}
  execFileSync('magick',['montage','-background','#14161a','-fill','white','-pointsize','26',...L,'-tile','2x','-geometry','800x450+8+8',`${DIR}/${id}-rooms-${i+1}.jpg`]);}
console.log('errors',b.errors.slice(0,3),DIR,fs.readdirSync(DIR).length);b.close();process.exit(0);
