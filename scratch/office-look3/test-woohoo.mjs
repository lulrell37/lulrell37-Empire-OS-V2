// node test-woohoo.mjs : getting intimate plays in the bed, base-Sims style (owner 2026-12-17: no fade to black). In his
// penthouse with Dion's figure as the partner: both lie in the bed, a duvet appears and moves, hearts float up, the screen
// never goes dark, and afterwards both are up and the game is free again. q=low, small window, memory watchdog (lib.mjs).
import {launch,pageUrl} from './lib.mjs';
let fails=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fails++;};
const b=await launch({w:640,h:360,port:9505});const E=b.ev;
try{
await b.open(pageUrl().replace(/\?.*$/,'')+'?q=low&t=21&capture=1&stream=1');
await E(`(()=>{const g=window.__game;g.pause(true);g.P.home='tarell';const h=g.homes.tarell;h.setFloor(1);g.setMode('home');
  const bed=g.interactables().find(it=>it.use==='sleep'||it.k==='bed');window.__bed=bed;if(bed){g.P.x=bed.go?bed.go[0]:bed.x+1.5;g.P.z=bed.go?bed.go[1]:bed.z;}
  for(let i=0;i<6;i++){g.step(.1);g.render(.1);}return 1})()`);
const bed=JSON.parse(await E(`JSON.stringify(window.__bed||null)`));ok(!!bed,'his bedroom has a bed to use');
await E(`(()=>{window.__game.woohooWith('dion');return 1})()`);
const s=[];for(let i=0;i<60;i++){s.push(JSON.parse(await E(`(()=>{const g=window.__game;g.step(.1);g.render(.1);const o=g.woo.on;
  const f=document.getElementById('fade');
  return JSON.stringify({on:!!o,blanket:!!(o&&o.blanket),y:o&&o.blanket?o.blanket.geometry.attributes.position.array[1+3*400]:null,hearts:o?o.hearts.length:0,
    fade:+getComputedStyle(f).opacity,lift:g.P.lift,act:g.P.act&&g.P.act.use,busy:g.busy,px:g.P.x,pz:g.P.z})})()`)));}
const mid=s.filter(x=>x.on);
ok(mid.length>20,'the scene runs ('+mid.length+' frames)');
ok(mid.some(x=>x.blanket),'a duvet comes up over them');
const ys=mid.filter(x=>x.y!=null).map(x=>x.y);ok(ys.length>4&&Math.max(...ys)-Math.min(...ys)>.005,'the duvet moves (wiggles)');
ok(Math.max(...mid.map(x=>x.hearts))>0,'hearts float up');
ok(s.every(x=>x.fade<.05),'the screen never fades to black (max '+Math.max(...s.map(x=>x.fade))+')');
ok(mid.some(x=>x.act==='woohoo'&&x.lift>.3),'he lies in the bed');
const end=s[s.length-1];ok(!end.on&&!end.busy&&!end.act&&!end.lift,'afterwards both are up and the game is free');
ok(b.errors.length===0,'no page errors '+b.errors.slice(0,2).join(' | ').slice(0,300));
}finally{await b.close();}
console.log(fails?fails+' FAILED':'ALL PASS');process.exit(fails?1:0);
