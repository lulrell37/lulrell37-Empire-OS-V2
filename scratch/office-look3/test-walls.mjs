// node test-walls.mjs : the walls button works in every place, no button goes away by place, and other people's doors are knocked at.
import {wallsFor,inBox,ESTATES,MAX} from './src/wallsOff.js';import {launch} from './lib.mjs';
const PART=+process.argv[2]||0;if(!PART){const {spawnSync}=await import('child_process');let bad=0;for(const n of [1,2,3,4,5])bad|=spawnSync('node',['test-walls.mjs',n],{stdio:'inherit'}).status;process.exit(bad?1:0);}
let fails=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fails++;};
for(const [z,x0,z0] of [['mansion',426-1417,36-760],['wayne',356+1904,-70-96],['keep',940,-2636],['chapel',266-826,33-460]])for(const m of [1,2]){const w=wallsFor({place:'city',zone:z,x:x0,z:z0,mode:m}),E=ESTATES[z];
  const walls=w.boxes.filter(b=>!b.roof);ok(walls.length>=4&&[[E.x0,z0],[E.x1,z0],[x0,E.z0],[x0,E.z1]].every(([x,q])=>walls.some(b=>inBox(b,x,q)))&&!walls.some(b=>inBox(b,x0,z0))&&w.boxes.some(b=>b.roof&&b.h>=7),`${z}, mode ${m}: all four walls and the roof, never the middle of the room`);}
for(const p of ['cave','lab'])ok(wallsFor({place:p,mode:2,y:-60}).boxes.every(b=>Math.abs(b.h+59.65)<1e-6),p+': cut at its own floor, 60 m down');
const lots=Array.from({length:60},(_,i)=>({x0:i*12,x1:i*12+10,z0:5,z1:15,h:30}));
{const w=wallsFor({place:'city',x:5,z:0,mode:2,lots});ok(w.boxes.length&&w.boxes.length<=MAX&&inBox(w.boxes[0],5,10)&&w.dropped.length===w.boxes.length,'street, walls down: the buildings round him, nearest first');
 ok(!wallsFor({place:'city',x:5,z:0,mode:1,lots}).boxes.length,'street, cutaway: buildings stay solid');}
const b=await launch({w:900,h:520,port:9491});const E=b.ev;
ok(await b.open('http://folder/?t=12&q=low'),'page loads, no errors');
if(b.errors.length)console.log(String(b.errors.slice(0,3)).slice(0,900));
const J=async js=>JSON.parse(await E(`JSON.stringify((()=>{const g=window.__game;${js}})())`));
const adv=(n,dt=.1)=>E(`(()=>{for(let i=0;i<${n};i++)window.__game.step(${dt});window.__game.placeCam(.1,true);})()`);
await E('window.__game.pause(true);1');
const btns=`['bTime','bHome','bTower','bPlaces','bHelp','bBuild','bCar','zIn','zOut','rL','rR','rC','bWalls','levels','lvUp','lvDn','bJarvis'].filter(i=>{const e=document.getElementById(i);return !e||e.hidden||getComputedStyle(e).display==='none'})`;
const go=async id=>{await E(`document.getElementById('help').style.display='none';window.__game.travel('${id}');1`);for(let i=0;i<60;i++){await adv(4);await new Promise(r=>setTimeout(r,250));if(i>3&&!(await E('window.__game.busy'))&&await E(`document.getElementById('areaLoad').style.display!=='flex'`))break;}await adv(4);};
const SHOT=process.env.SHOTS;const shot=async n=>{if(!SHOT)return;await E('window.__game.render&&window.__game.render();1');await b.shot(SHOT+'/'+n+'.png');};
// node test-walls.mjs [1-5]: one part per browser (each visits only a place or two, so the 8 GB machine copes); no number = all of them
let s;if(PART===1){
// (Empire Hills moved north-west 2026-12-22: the mansion is at its old numbers + (-1417, -760))
// ---- the mansion: shut until he knocks
await go('mansion');
s=await J(`g.P.path=null;return {miss:${btns},z:g.P.z,area:g.areaAt(g.P.x,g.P.z)}`);ok(!s.miss.length,'outside the mansion: every button is there '+s.miss);
await J(`g.walkTo(426-1417,36-760);return 1`);await adv(60);
s=await J(`return {z:g.P.z,dlg:document.getElementById('dlg').innerText,vis:document.getElementById('dlg').style.display}`);
ok(s.z<19-760&&s.vis==='block'&&/Knock/.test(s.dlg),`walking in stops at the shut door and offers to knock (z ${(s.z+760).toFixed(1)})`);await shot('mansion-door');
await J(`g.P.z=15-760;g.knock().last={x:426-1417,z:15-760,mode:'city'};for(let i=0;i<40;i++){g.P.z+=.12;g.step(.03);}return 1`);ok(await E('window.__game.P.z<19-760'),'pushing against it with the stick doesn’t get in either');
await E(`[...document.querySelectorAll('#dlg button')].find(b=>/Knock/.test(b.textContent))?.click();1`);await adv(15);ok(await E('window.__game.P.z<19-760'),'still outside while they come to the door');await shot('mansion-knock');
await adv(160);s=await J(`const k=g.knock().state('mansion');return {z:g.P.z,in:k.in,host:g.places.byId('stephanie_home')}.z!=null?{z:g.P.z,in:k.in}:0`);ok(s.in&&s.z>21-760,`she opens and he goes on in (z ${(s.z+760).toFixed(1)})`);
for(const m of [0,1,2]){await J(`g.WALLS.set(${m},true);g.P.x=426-1417;g.P.z=33-760;g.P.path=null;g.snapCam();return 1`);await adv(5);s=await J(`return {w:g.walls(),miss:${btns}}`);ok(!s.miss.length&&(m?s.w.boxes.length>=5:!s.w.boxes.length),`inside her place, walls mode ${m}: button there and working ${s.miss}`);await shot('mansion-walls'+m);}
await J(`g.P.x=426-1417;g.P.z=24-760;g.P.path=null;g.walkTo(426-1417,10-760);return 1`);await adv(50);ok(await E('window.__game.P.z<14-760'),'walking out never asks');
await J(`g.walkTo(426-1417,30-760);return 1`);await adv(60);ok(await E('window.__game.P.z>24-760'),'stepping out for a moment: the door is still open to him');
await J(`g.P.x=426-1417;g.P.z=-5-760;g.P.path=null;return 1`);await adv(20);ok(!(await J(`return g.knock().state('mansion').in`)),'gone for good: shut again');
await J(`g.walkTo(426-1417,36-760);return 1`);await adv(90);ok(await E('window.__game.P.z<19-760'),'and he has to knock again');await E(`[...document.querySelectorAll('#dlg button')].find(b=>/Leave/.test(b.textContent))?.click();1`);
}
for(const id of {1:[],2:['wayne','cave'],3:['home','chapel','tower'],4:['lab'],5:['latveria']}[PART]){await go(id);await J(`g.WALLS.set(2,true);return 1`);await adv(6);s=await J(`return {miss:${btns},mode:g.P.mode,n:g.walls().boxes.length,w:g.CUT?g.CUT.uWall.value:null}`);ok(!s.miss.length,`${id} (${s.mode}): every button is there ${s.miss}`);if(id!=='latveria')ok(s.n>0,`${id}: walls drop (${s.n})`);await shot(id+'-down');}
if(PART===3){await J(`g.setMode('office');const e=g.office.elev.go;g.P.x=e[0]-2;g.P.z=e[1];g.P.path=null;g.snapCam();return 1`);await adv(8);s=await J(`return {miss:${btns},w:g.CUT.uWall.value,f:g.CUT.uFloor.value}`);ok(!s.miss.length&&s.w===2&&s.f>10,`the office: every button, its walls drop at its own floor (${s.f})`);await shot('office-down');}
console.log(fails?fails+' FAILED':'ALL PASS');await b.close();process.exit(fails?1:0);
