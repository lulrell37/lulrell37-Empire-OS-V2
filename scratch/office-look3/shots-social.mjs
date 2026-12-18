// node shots-social.mjs : close-up pictures of the pie menus and the social scenes (q=low, small window, memory watchdog),
// saved to shots/ for a person to look at. Not a test: it only takes pictures.
import {launch,pageUrl} from './lib.mjs';import os from 'os';import fs from 'fs';
const W=960,H=540;const b=await launch({w:W,h:H,port:9485});
const dog=setInterval(()=>{if(os.freemem()<1.2e9){console.log('memory watchdog: under 1.2 GB free, stopping');b.close();process.exit(2);}},1000);dog.unref();
const J=async js=>JSON.parse(await b.ev(`JSON.stringify((()=>{const g=window.__game;${js}})())`)||'null');
await b.open(pageUrl().replace(/\?.*$/,'')+'?q=low&t=13&capture=1');await b.ev('window.__game.pause(true);localStorage.clear();1');
fs.mkdirSync('shots',{recursive:true});
const close=`g.cam.dist=3.6;g.cam.pitch=.28;g.snapCam&&0;`;
const snap=async(name,extra='')=>{await J(`${extra}g.render(.016,true);return 1`);await b.shot(`shots/${name}.png`);console.log('shots/'+name+'.png');};
// the bed's pie
await J(`g.P.home='tarell';g.setMode('home');const h=g.home;g.P.x=h.spawn.x;g.P.z=h.spawn.z;g.snapCam();g.hitThing(g.interactables().find(i=>i.k==='bed'));return 1`);await snap('pie-bed');
await J(`g.pie.close();g.hitThing(g.interactables().find(i=>i.k==='pc')||g.interactables().find(i=>i.k==='computer'));return 1`);await snap('pie-computer');
await J(`g.pie.close();g.life.me.needs.energy=20;g.hitThing(g.interactables().find(i=>i.k==='bed'));g.pie.pick('bednap');for(let i=0;i<120&&g.P.path;i++)g.step(.1);for(let i=0;i<15;i++)g.step(.1);g.cam.min=2;g.cam.dist=5;g.cam.pitch=.6;g.cam.yaw=g.P.yaw+1.2;return 1`);await snap('nap-on-bed');
// a person in the street
await J(`for(let i=0;i<400&&g.P.act;i++)g.step(.1);const n=g.crowd.list.find(p=>!p.stay&&g.crowd.inArea(p.x,p.z));g.setMode('city');g.P.x=n.x+1.4;g.P.z=n.z;n.path=null;g.talkToNpc(n);for(let k=0;k<200&&document.getElementById('dlg').style.display!=='block';k++)g.step(.05);
  [...document.querySelectorAll('#dlg .opts button')].find(x=>/Social/.test(x.textContent)).click();for(let k=0;k<3;k++)g.step(.05);window.__n=n;return 1`);
await snap('pie-people');
await J(`g.pie.pick('romance');return 1`);await snap('pie-people-romance');
for(const [key,at] of [['hug',1.2],['kiss',1.4],['highfive',1.0],['fight',.9],['propose',1.5],['compliment',1.0],['joke',1.2],['argue',1.2]]){
  await J(`if(g.pie.open){g.pie.onClose=null;g.pie.close();}const d=document.getElementById('dlg');if(d.style.display==='block')d.querySelector('.opts button:last-child').click();
    const n=window.__n;const rel=g.life.rel('npc:'+n.i);rel.friend=80;rel.romance=${key==='propose'?85:70};${key==='propose'?"rel.dating=true;rel.partner=true;":''}rel.recent=[];
    const t={id:'npc:'+n.i,name:n.name,body:g.npcBody(n)};g.playSocial(t,"${key}",null,0);for(let k=0;k<${Math.round(at*10)};k++)g.step(.1);
    g.cam.min=2;g.cam.yaw=g.P.yaw+Math.PI/2;g.cam.dist=3.4;g.cam.pitch=.22;return 1`);
  await snap('social-'+key);
  await J(`for(let k=0;k<200&&g.socialBusy;k++)g.step(.1);return 1`);}
await snap('social-outcome');
b.close();process.exit(0);
