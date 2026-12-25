// node test-social.mjs : objects used straight away or through a pie menu, and the people pie menu playing real clips on both
// people (owner, 2026-12-13: "I was pressing flirt, hug, kiss. They didn't do any of it. They were just standing there.").
// Checked the safe way (AGENTS.md rule 5): ?q=low, a small window, state through window.__game, a memory watchdog.
// SHOTS=1 saves pictures of the scenes into shots/social-*.png.
import {launch,pageUrl} from './lib.mjs';import os from 'os';import fs from 'fs';
let fails=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fails++;};
const W=480,H=270;const b=await launch({w:W,h:H,port:9483});
const dog=setInterval(()=>{if(os.freemem()<1.2e9){console.log('FAIL memory watchdog: under 1.2 GB free, stopping');b.close();process.exit(2);}},1000);dog.unref();
const E=b.ev;const J=async js=>JSON.parse(await E(`JSON.stringify((()=>{const g=window.__game;${js}})())`));
ok(await b.open(pageUrl().replace(/\?.*$/,'')+'?q=low&t=10&capture=1&stream=1'),'page loads (q=low, 480x270), no errors'+(b.errors.length?': '+b.errors.join(' | '):''));
await E('window.__game.pause(true);localStorage.clear();1');
const SHOTS=!!process.env.SHOTS;if(SHOTS)fs.mkdirSync('shots',{recursive:true});
const shot=async name=>{if(!SHOTS)return;await E('window.__game.render(0,true);1');await b.shot(`shots/social-${name}.png`);};
// his home is the two-floor penthouse (2026-12-17): goHome on the main floor, goUp on the bedroom floor (by the stairs)
const goTo=f=>`if(g.pie.open)g.pie.close();g.P.home='tarell';const h=g.homes.tarell;h.setFloor(${f});g.setMode('home');const st=h.stairPoints().find(s=>s.floor===${f});const at=${f}===0?[h.spawn.x,h.spawn.z]:st.go;g.P.x=at[0];g.P.z=at[1];g.P.path=null;g.P.act=null;g.snapCam();`;
const goHome=goTo(0),goUp=goTo(1);
const dlgOpen=`(document.getElementById('dlg').style.display==='block')`;
// the act each body is playing right now (procedural figure: userData.act; rigged: the act its mixer is on)
const actOf=`const actOf=f=>{if(!f)return null;const a=f.userData.act;const r=f.userData.rigged;const m=r&&r.active;return {act:a&&a.until>g.P.t0?a.key:(a?a.key:null),rig:m?m.actKey||null:null,puppet:!!f.userData.puppeted};};`;

// ---- 1 one thing to do = used straight away: the toilet
{const r=await J(`${goHome}g.life.me.needs.bladder=10;const t=g.amen.here('home','tarell').find(s=>s.use==='toilet');g.hitThing(t);const pie=g.pie.open,dl=${dlgOpen};
  for(let i=0;i<400&&(g.P.path||g.P.act);i++)g.step(.1);return {pie,dl,b:g.life.me.needs.bladder}`);
  ok(!r.pie&&!r.dl&&r.b>=90,`the toilet is used straight away, no menu (bladder ${Math.round(r.b)})`);}
// ---- 2 several things = a pie menu, and each choice does its own thing to his needs: the fridge
{const r=await J(`${goHome}g.life.me.needs.hunger=10;const t=g.amen.here('home','tarell').find(s=>s.use==='fridge'||g.amen.constructor&&s.k==='fridge')||g.interactables().find(i=>i.k==='fridge');if(!t)return {none:true};
  g.hitThing(t);const L=g.pie.open?g.pie.labels():[];const picked=g.pie.pick('snack');for(let i=0;i<400&&(g.P.path||g.P.act);i++)g.step(.1);return {L,picked,h:g.life.me.needs.hunger}`);
  ok(!r.none&&r.L.length>=3&&r.picked&&r.h>25,`the fridge opens a pie menu (${(r.L||[]).join(' / ')}) and a snack feeds him (hunger ${Math.round(r.h)})`);}
{const r=await J(`${goUp}const t=g.interactables().find(i=>i.k==='bed');g.hitThing(t);const L=g.pie.labels();g.pie.close();return {L,open:g.pie.open,dl:${dlgOpen}}`);
  ok(r.L.length===3&&!r.open&&!r.dl,'the bed pie (Sleep / Nap / Relax) closes with nothing else left open: '+r.L.join(' / '));}
// lying down: the nap lifts him onto the bed and puts him back down afterwards
{const r=await J(`${goUp}const t=g.interactables().find(i=>i.k==='bed');g.hitThing(t);g.pie.pick('bednap');let lift=0,lie=false;for(let i=0;i<900&&(g.P.path||g.P.act);i++){g.step(.1);lift=Math.max(lift,g.P.lift||0);const a=g.figs[g.life.s.player].userData.act;if(a&&a.key==='lie')lie=true;}return {lift,lie,after:g.P.lift||0,act:!!g.P.act}`);
  ok(r.lie&&r.lift>.3&&r.after===0&&!r.act,`a nap lies him on the bed (lifted ${r.lift.toFixed(2)} m, the lie clip played) and stands him back up`);}

// ---- 3 a person in the street: the people pie, grouped like the Sims, and a hug played on both of them
const meet=`const n=g.crowd.list.find(p=>!p.stay&&g.crowd.inArea(p.x,p.z))||g.crowd.list[0];g.setMode('city');g.P.x=n.x+1.4;g.P.z=n.z;g.P.path=null;g.P.act=null;n.path=null;g.talkToNpc(n);for(let k=0;k<200&&!${dlgOpen};k++)g.step(.05);`;
{const r=await J(`${meet}for(let k=0;k<3;k++)g.step(.05);
  const groups=g.pie.open?g.pie.labels():[];g.pie.pick('friendly');const friendly=g.pie.labels();g.pie.pick('‹ Friendly');
  return {extra:groups.some(l=>/^💬 Social|Play as/.test(l)),groups,friendly,stand:!!g.stand,hidden:n.hidden}`);
  ok(r.groups&&!r.extra&&['Friendly','Romance','Mean','Other'].every(x=>r.groups.some(l=>l.includes(x))),'tapping someone opens the real choices at once, no Social step first: '+(r.groups||[r.err]).join(' / '));
  ok(r.friendly&&['chat','joke','compliment','hug','high five'].every(x=>r.friendly.some(l=>l.toLowerCase().includes(x))),'Friendly holds chat, joke, compliment, hug, high five: '+(r.friendly||[]).join(' / '));
  const h=await E(`(async()=>{const g=window.__game;for(let i=0;i<500;i++){g.step(.02);if(g.stand&&g.stand.n.hidden)return !!g.stand.fig.userData.rigged;await new Promise(r=>setTimeout(r,100));}return g.stand?'no body after 50 s':'nobody';})()`);   // their real body is there before the crowd stops drawing them
  ok(r.stand&&h===true,'the crowd person stepped out of the crowd as a figure of their own (so their body can move) '+h);}
for(const key of ['hug','kiss','highfive','fight','propose','insult']){
  const r=await J(`${actOf}g.P.t0=0;const n=g.stand&&g.stand.n;if(!n)return {err:'no stand-in'};if(g.pie.open){g.pie.onClose=null;g.pie.close();}if(${dlgOpen})document.querySelector('#dlg .opts button:last-child').click();
    const t={id:'npc:'+n.i,name:n.name,body:g.npcBody(n)};g.playSocial(t,'${key}',null,0);const busy=!!g.socialBusy;
    for(let k=0;k<6;k++)g.step(.1);const me=g.figs[g.life.s.player],them=g.stand.fig;const a=actOf(me),bb=actOf(them);
    const d=Math.hypot(g.P.x-n.x,g.P.z-n.z);const face=(yaw,fx,fz,tx,tz)=>{const want=Math.atan2(tx-fx,tz-fz);return Math.abs(Math.atan2(Math.sin(yaw-want),Math.cos(yaw-want)));};
    let q=false;if(me.userData.puppeted||a.rig)me.traverse(o=>{if(o!==me&&o.quaternion&&Math.abs(o.quaternion.w)<.999)q=true;});
    return {busy,a,b:bb,d,meFace:face(g.P.yaw,g.P.x,g.P.z,n.x,n.z),themFace:face(n.yaw,n.x,n.z,g.P.x,g.P.z),q}`);
  if(r.err){ok(false,key+': '+r.err);continue;}
  await shot(key);
  ok(r.busy&&r.a.act&&(r.a.puppet||r.a.rig===r.a.act)&&r.q&&r.a.act==={hug:'hug',kiss:'kiss',highfive:'highfive',fight:'punch',propose:'kneel',insult:'angry'}[key]||r.busy&&(r.a.puppet||r.a.rig)&&r.q&&key==='propose',`${key}: Mr. Burrus plays "${r.a.act}" (a real clip driving his figure's joints)`);
  ok(!!r.b.act,`${key}: the person plays "${r.b.act}" at the same time`);
  ok(r.meFace<.35&&r.themFace<.35&&r.d>.3&&r.d<2.2,`${key}: they face each other ${r.d.toFixed(2)} m apart`);
  const e=await J(`for(let k=0;k<200&&g.socialBusy;k++)g.step(.1);const me=g.figs[g.life.s.player];return {busy:!!g.socialBusy,dl:${dlgOpen},text:document.querySelector('#dlg .txt')?document.querySelector('#dlg .txt').textContent.slice(0,90):'',act:!!me.userData.act&&me.userData.act.until>9e9}`);
  ok(!e.busy&&e.dl&&!e.act,`${key}: ends with the outcome and the meters (${e.text.replace(/\s+/g,' ')}…)`);}
// friendship moved after the friendly ones
{const r=await J(`const n=g.stand.n;const rel=g.life.rel?g.life.rel('npc:'+n.i):(g.life.s.rel||{})['npc:'+n.i];return {rel}`);
  ok(r.rel&&typeof r.rel.friend==='number','the relationship with that person was recorded: '+JSON.stringify(r.rel));}
// leaving ends everything: no pie, no scene, the stand-in goes back into the crowd
{const r=await J(`const n=g.stand.n;const t={id:'npc:'+n.i,name:n.name,body:g.npcBody(n)};g.socialPie(t,null);const pie=g.pie.open;g.setMode('home');const dl=${dlgOpen};g.setMode('city');return {pie,after:g.pie.open,busy:!!g.socialBusy,stand:!!g.stand,hidden:n.hidden,dl}`);
  ok(r.pie&&!r.after&&!r.busy&&!r.stand&&!r.hidden&&!r.dl,'going indoors closes the people pie, leaves nothing locked and puts the person back in the crowd');}
// a scene that's cut off by leaving never pops its outcome up somewhere else, and taps work again
{const r=await J(`${meet}if(${dlgOpen})document.querySelector('#dlg .opts button:last-child').click();const t={id:'npc:'+n.i,name:n.name,body:g.npcBody(n)};g.playSocial(t,'chat',null);const busy=!!g.socialBusy;g.setMode('home');for(let k=0;k<120;k++)g.step(.1);return {busy,after:!!g.socialBusy,dl:${dlgOpen}}`);
  ok(r.busy&&!r.after&&!r.dl,'a scene cut off by leaving clears itself and its outcome never pops up indoors');}

// ---- 4 a persona in the office (a full rigged body): her own clip, on her own skeleton
{const r=await J(`${actOf}g.setMode('office');const id=g.ORDER.find(i=>g.figs&&true&&g.AI[i]&&g.office.figs[i]&&g.office.figs[i].userData.rigged);if(!id)return {err:'no rigged persona (q=low)'};const a=g.AI[id];
  g.P.x=a.x+1.2;g.P.z=a.z;g.P.path=null;const f=g.office.figs[id];
  const t={id,name:id,real:true,persona:id,body:{fig:f,x:()=>a.x,z:()=>a.z,face:y=>{a.yaw=y;},hold:s=>{a.state='idle';a.wait=Math.max(a.wait||0,s);}}};
  g.playSocial(t,'highfive',null);let rig=null;for(let k=0;k<60;k++){g.step(.1);const r=f.userData.rigged.active;if(r&&r.actKey)rig=r.actKey;}
  for(let k=0;k<200&&g.socialBusy;k++)g.step(.1);return {id,rig,me:g.figs[g.life.s.player].userData.puppeted}`);
  if(r.err)console.log('SKIP '+r.err);else ok(r.rig==='highfive'||r.rig==='listen'||r.rig==='foldarms'   /* she turned it down: social.js highfive `no` */
    ,`${r.id} (a rigged body, seated at her desk) stands and plays the clip on her own skeleton (${r.rig})`);}


// ---- kept from job #441's test when #441 and #446 were combined: the conversation partner stays put, facing him
await J(`g.closeDialogue&&g.closeDialogue();if(g.pie.open)g.pie.close();return 1`);
// ---- (job #441) whoever he talks to stays with him: the crowd: he taps one, they stop, face him and stay put for the whole conversation (a minute and more)
{const r=await J(`g.setMode('city');g.P.x=25;g.P.z=-3;g.P.path=null;g.P.act=null;g.snapCam();const n=g.crowd.list.find(n=>!n.stay);n.x=g.P.x+3;n.z=g.P.z;n.path=null;n.wait=0;
    g.talkToNpc(n);for(let i=0;i<120&&!g.dlg;i++)g.step(.1);const x0=n.x,z0=n.z;let maxMove=0,worstFace=0;
    for(let i=0;i<900;i++){g.step(.1);maxMove=Math.max(maxMove,Math.hypot(n.x-x0,n.z-z0));if(i>20){const want=Math.atan2(g.P.x-n.x,g.P.z-n.z);let df=Math.abs(((want-n.yaw+Math.PI)%(Math.PI*2)+Math.PI*2)%(Math.PI*2)-Math.PI);worstFace=Math.max(worstFace,df);}}
    const still=g.dlg;g.closeDialogue();let moved=false;for(let i=0;i<300;i++){g.step(.1);if(Math.hypot(n.x-x0,n.z-z0)>.5){moved=true;break;}}
    return {still,maxMove,worstFace,moved,convo:!!g.convo}`);
  ok(r.still&&r.maxMove<.05,'a crowd person stays put for 90 s of conversation (moved '+r.maxMove.toFixed(2)+' m)');
  ok(r.worstFace<.25,'…and keeps facing him the whole time (worst '+r.worstFace.toFixed(2)+' rad off)');
  ok(r.moved&&!r.convo,'after Goodbye they go back to walking about');}

// ---- 2 a photo resident: same
{const r=await J(`g.setMode('city');const p=g.residents.list[0];g.P.x=p.x+2;g.P.z=p.z+2;g.P.path=null;g.snapCam();g.talkToActor(p);for(let i=0;i<120&&!g.dlg;i++)g.step(.1);
    const x0=p.x,z0=p.z;let maxMove=0;for(let i=0;i<700;i++){g.step(.1);maxMove=Math.max(maxMove,Math.hypot(p.x-x0,p.z-z0));}const want=Math.atan2(g.P.x-p.x,g.P.z-p.z);
    const face=Math.abs(((want-p.yaw+Math.PI)%(Math.PI*2)+Math.PI*2)%(Math.PI*2)-Math.PI);const v={dlg:g.dlg,maxMove,face};g.closeDialogue();return v`);
  ok(r.dlg&&r.maxMove<.05&&r.face<.25,`a resident stays in front of him facing him for 70 s of conversation (moved ${r.maxMove.toFixed(2)} m, ${r.face.toFixed(2)} rad off)`);}

// ---- 3 a persona in the office (she used to go back to her desk after 45 s while still "talking")
await J(`g.setMode('office');if(g.sky)g.sky.hour=11;for(let i=0;i<100;i++)g.step(.1);const a=g.AI.selene,q=g.navFor().nearest(a.x+1.6,a.z+1.6,8)||[a.x,a.z];g.P.x=q[0];g.P.z=q[1];g.P.path=null;g.snapCam();return 1`);
{const r=await J(`const a=g.AI.selene;g.talkToPersona('selene');for(let i=0;i<400&&!g.dlg;i++)g.step(.1);const opened=!!g.dlg,x0=a.x,z0=a.z,from=[g.P.x,g.P.z,a.x,a.z];let closed=-1,maxMove=0,st=new Set();
    for(let i=0;i<900;i++){g.step(.1);maxMove=Math.max(maxMove,Math.hypot(a.x-x0,a.z-z0));st.add(a.state);if(opened&&closed<0&&!g.dlg)closed=i;}const v={opened,closed,from,mode:g.P.mode,hour:g.sky&&g.sky.hour,dlg:g.dlg,maxMove,st:[...st],sit:a.sit,hp:g.P.hp,down:g.P.downT,ko:g.P.ko};return v`);
  ok(r.dlg&&r.maxMove<.05&&!r.st.includes('go'),`S.E.L.E.N.E. stays with him for 90 s of conversation, standing (moved ${r.maxMove.toFixed(2)} m, states ${r.st.join(',')}, seated ${r.sit}, ${JSON.stringify(r)})`);}

ok(!b.errors.length,'no page errors'+(b.errors.length?': '+b.errors.slice(0,3).join(' | '):''));
await b.close();console.log(fails?fails+' FAILED':'ALL PASS');process.exit(fails?1:0);
