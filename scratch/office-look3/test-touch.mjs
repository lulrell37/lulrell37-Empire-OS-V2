// node test-touch.mjs : two people really touch (owner, 2026-12-17: "when characters do things like hug, they actually get close and
// touch to hug, not air hug. That goes for everything with animation, grabbing things shouldn't look like it's floating").
// A hug, a kiss and a high five with a person on the street: mid-scene the chests are close and his hands are ON their body
// (hug: both hands within a few cm of their back/torso). Using the fridge: his hand is on it, not in the air.
// ?q=low, 640x360, state through window.__game, memory watchdog (AGENTS.md rule 5). SHOTS=1 saves shots/touch-*.png.
import {launch,pageUrl} from './lib.mjs';import os from 'os';import fs from 'fs';
let fails=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fails++;};
const W=640,H=360;const b=await launch({w:W,h:H,port:9487});
const dog=setInterval(()=>{if(os.freemem()<1.2e9){console.log('FAIL memory watchdog: under 1.2 GB free, stopping');b.close();process.exit(2);}},1000);dog.unref();
const E=b.ev;const J=async js=>JSON.parse(await E(`JSON.stringify((()=>{const g=window.__game;${js}})())`));
const SHOTS=!!process.env.SHOTS;if(SHOTS)fs.mkdirSync('shots',{recursive:true});
ok(await b.open(pageUrl().replace(/\?.*$/,'')+'?q=low&t=12&capture=1'),'page loads (q=low, 640x360)'+(b.errors.length?': '+b.errors.join(' | '):''));
await E('window.__game.pause(true);localStorage.clear();1');
const dlgOpen=`(document.getElementById('dlg').style.display==='block')`;
const meet=`const n=g.crowd.list.find(p=>!p.stay&&g.crowd.inArea(p.x,p.z))||g.crowd.list[0];g.setMode('city');g.P.x=n.x+1.6;g.P.z=n.z;g.P.path=null;g.P.act=null;n.path=null;g.talkToNpc(n);for(let k=0;k<200&&!${dlgOpen};k++)g.step(.05);`;
await J(`${meet}return 1`);
for(const [key,want] of [['hug',{chest:.42,hand:.08,both:true}],['kiss',{chest:.42,hand:.1,both:true}],['highfive',{chest:1.0,hand:null}]]){
  const r=await J(`const n=g.stand&&g.stand.n;if(!n)return {err:'no stand-in'};if(g.pie.open){g.pie.onClose=null;g.pie.close();}if(${dlgOpen})document.querySelector('#dlg .opts button:last-child').click();
    g.P.x=n.x+1.6;g.P.z=n.z;const t={id:'npc:'+n.i,name:n.name,body:g.npcBody(n)};g.playSocial(t,'${key}',null,0);
    const me=g.figs[g.life.s.player],them=g.stand.fig;let best=null;
    // halfway through the scene: render frames (the touch runs after the clips pose the bodies, in render)
    for(let k=0;k<16;k++){g.step(.1);g.render(.1);}const rep=g.touchReport(me,them);return {rep,busy:!!g.socialBusy}`);
  if(r.err){ok(false,key+': '+r.err);continue;}
  if(SHOTS){await E('window.__game.render(0,true);1');await b.shot(`shots/touch-${key}.png`);}
  const R=r.rep;ok(r.busy&&R&&R.chest<=want.chest,`${key}: they stand close enough to touch (chests ${R&&R.chest.toFixed(2)} m apart, at most ${want.chest})`);
  if(key==='highfive')ok(R&&R.palms<=.16,`highfive: their right palms meet (${R&&(R.palms*100).toFixed(0)} cm apart)`);
  if(want.hand!=null)ok(R&&R.handR<=want.hand&&(!want.both||R.handL<=want.hand),`${key}: both his hands are on their body, not in the air (right ${R&&(R.handR*100).toFixed(0)} cm, left ${R&&(R.handL*100).toFixed(0)} cm off their torso)`);
  await J(`for(let k=0;k<200&&g.socialBusy;k++){g.step(.1);g.render(.1);}return 1`);}
// grabbing: the fridge — his hand goes on it, not into the air in front of it
{const r=await J(`if(g.pie.open){g.pie.onClose=null;g.pie.close();}if(${dlgOpen})document.querySelector('#dlg .opts button:last-child').click();
  g.P.home='tarell';const h=g.homes.tarell;h.setFloor(0);g.setMode('home');g.P.x=h.spawn.x;g.P.z=h.spawn.z;g.P.path=null;g.P.act=null;g.life.me.needs.hunger=10;
  const t=g.amen.here('home','tarell').find(s=>s.use==='fridge');g.hitThing(t);g.pie.pick('snack');let near=9,got=false;
  for(let k=0;k<300&&(g.P.path||g.P.act);k++){g.step(.1);g.render(.1);if(g.P.act&&g.P.reach&&g.P.reach.t>.6){const me=g.figs[g.life.s.player],H=g.handAt(me,'r');const B=t.box,fy=h.floorY;
      const cx=Math.max(Math.min(B[0],B[3]),Math.min(Math.max(B[0],B[3]),H[0])),cy=Math.max(fy+Math.min(B[1],B[4]),Math.min(fy+Math.max(B[1],B[4]),H[1])),cz=Math.max(Math.min(B[2],B[5]),Math.min(Math.max(B[2],B[5]),H[2]));
      near=Math.min(near,Math.hypot(H[0]-cx,H[1]-cy,H[2]-cz));got=true;}}
  return {near,got}`);
  ok(r.got&&r.near<=.06,`fridge: his hand is on it while he takes the snack (${(r.near*100).toFixed(0)} cm from its surface)`);}
console.log(fails?fails+' FAILED':'ALL PASS');await b.close();process.exit(fails?1:0);
