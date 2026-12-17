// node test-contacts.mjs : the phone's Contacts and Messages for people he meets (owner, 2026-12-13). Loads the built city at
// ?q=low in a small window (AGENTS.md rule 5), with a memory watchdog, against a local copy of the server's real /game routes
// (server/routes/game.js + server/cityTexts.js, in-memory database, fake Grok). Checks through window.__game, no screenshots.
import {launch} from './lib.mjs';import path from 'path';import fs from 'fs';import os from 'os';import {createRequire} from 'module';
const sreq=createRequire(path.resolve('../../server/scripts/x.js'));
let fails=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fails++;};
// ---- the mock server: the real routes, fake storage
const express=sreq('express');const game=sreq('../routes/game');const texts=sreq('../cityTexts');const cg=sreq('../cityGame');
const people=new Map(),msgs=[];let seq=0,saved=null;const hits=[];const grokCalls=[];
const query=async(sql,p)=>{
  if(/^SELECT data FROM city_npc_people/.test(sql))return{rows:people.has(p[0])?[{data:people.get(p[0])}]:[]};
  if(/^INSERT INTO city_npc_people/.test(sql)){if(!people.has(p[0]))people.set(p[0],JSON.parse(p[1]));return{rows:[]};}
  if(/FROM city_npc_msgs WHERE thread/.test(sql))return{rows:msgs.filter(m=>m.thread===p[0]).sort((a,b)=>b.ts-a.ts||b.id-a.id).slice(0,p[1])};
  if(/^INSERT INTO city_npc_msgs/.test(sql)){msgs.push({id:++seq,thread:p[0],role:p[1],content:p[2],ts:p[3]});return{rows:[]};}
  return{rows:[]};};
texts._setDeps({query,roster:()=>({ara:{name:'A.R.A.'},batman:{name:'BATMAN'},stephanie:{name:'S.T.E.P.H.A.N.I.E.'}}),waitMs:5000,grok:async m=>{grokCalls.push(m);return `hey Mr. Burrus, ${m[0].content.match(/You are ([^,]+),/)[1]} here (${m.length-1})`;}});
cg._setDeps({query:async()=>(saved?{rows:[{data:saved,updated_at:1}]}:{rows:[]}),upsert:async(t,id,data)=>{saved=data;}});
game._setDeps({roster:()=>({ara:{name:'A.R.A.'}}),game:()=>cg,texts:()=>texts,query,tgUser:()=>({feed:async()=>[]}),sentinel:async()=>[],
  runTurn:async(p,t)=>({text:`${p} heard ${t}`,footer:'',confirms:[]}),serialize:(p,fn)=>fn(),tg:()=>({OWNER_ID:0,botFor:()=>null})});
const app=express();app.use((q,r,n)=>{r.set('access-control-allow-origin','*');r.set('access-control-allow-headers','authorization,content-type');r.set('access-control-allow-methods','GET,POST,PUT');if(q.method==='OPTIONS')return r.end();hits.push(q.method+' '+q.path);n();});
app.use(express.json());app.use('/game',game);app.use((q,r)=>r.status(404).json({error:'not here'}));
const srv=app.listen(0);const SERVER=`http://127.0.0.1:${srv.address().port}`;
// ---- memory watchdog: stop before the machine runs short
const dog=setInterval(()=>{if(os.freemem()<1.5e9){console.log('FAIL memory watchdog: under 1.5 GB free, stopping');try{b.close();}catch{}process.exit(2);}},1000);
const b=await launch({w:640,h:360,port:9481});const E=b.ev;
const J=async js=>JSON.parse(await E(`(async()=>JSON.stringify(await (async()=>{const g=window.__game;${js}})()))()`));
const page='file://'+path.resolve('dist/empire-look3.html')+'?q=low&capture=1';
ok(await b.open(page),'page loads at ?q=low, no errors '+b.errors.join(' | '));
await J(`g.pause(true);g.api.setLink('${SERVER}','test-token');await g.life.load();return 1`);
// ---- meet someone: walk over, talk, they're in Contacts with a fixed identity
const meet=async i=>J(`const n=g.crowd.list[${i}];g.setMode('city');g.P.x=n.x+1.2;g.P.z=n.z;g.P.path=null;n.path=null;g.talkToNpc(n);for(let k=0;k<200&&!g.dlg;k++)g.step(.05);g.ui.closePhone();return {dlg:g.dlg,name:n.name,job:n.kind.job,c:g.life.contacts()['npc:${i}']||null}`);
let r=await meet(3);
ok(r.dlg&&r.c&&r.c.name==='Tomás'&&r.c.gender==='male'&&r.c.job===r.job&&r.c.age>0,`talking to ${r.name} adds him to Contacts with name, gender, age, job (${JSON.stringify(r.c&&{n:r.c.name,g:r.c.gender,a:r.c.age,j:r.c.job,w:r.c.met&&r.c.met.where})})`);
const firstAt=r.c&&r.c.met.at;
await J(`g.step(.1);return 1`);r=await meet(3);
ok(r.c&&r.c.met.at===firstAt,'meeting again changes nothing (same identity, same first meeting)');
r=await meet(1);ok(r.c&&r.c.name==='Dee'&&r.c.gender==='female','Dee is a woman');
// ---- the phone: Contacts lists people met + the office personas; NPC calls are off, persona calls on
r=await J(`g.ui.openPhone('home');const home=document.querySelector('#phone .scr').textContent;g.ui.show('contacts');const t=document.querySelector('#phone .scr').textContent;
  g.ui.contactCard('npc:3');const nb=document.querySelector('#cCall');const npc={dis:nb.disabled,txt:nb.textContent,card:document.querySelector('#phone .scr').textContent};
  g.ui.contactCard('persona:ara');const pb=document.querySelector('#cCall');return {home,t,npc,persona:{dis:pb.disabled,txt:pb.textContent}}`);
ok(/Contacts/.test(r.home),'Contacts app is on the phone');
ok(/Tomás/.test(r.t)&&/Dee/.test(r.t)&&/A\.R\.A\./.test(r.t),'Contacts lists Tomás, Dee and the office personas');
ok(r.npc.dis&&/No voice yet/.test(r.npc.txt)&&/Man, \d+/.test(r.npc.card),'NPC card: gender/age shown, call button off ("No voice yet")');
ok(!r.persona.dis&&/Call/.test(r.persona.txt),'persona card: call button on');
// ---- texting: one Grok reply per text, in character, kept on the server
const before=grokCalls.length;
r=await J(`await g.ui.npcChat('npc:3');await g.ui.sendNpc('npc:3','Yo Tomás, what are you up to tonight?');return [...document.querySelectorAll('#phone .mg')].map(e=>[e.className,e.firstChild.textContent])`);
ok(grokCalls.length===before+1&&r.length===2&&/me/.test(r[0][0])&&/hey Mr\. Burrus, Tomás here/.test(r[1][1]),'his text gets one in-character reply in the thread '+JSON.stringify(r));
ok(/You are Tomás, a \d+-year-old man/.test(grokCalls[grokCalls.length-1][0].content),'Grok is told who he is (name, age, man)');
r=await J(`return [...document.querySelectorAll('#phone .scr .li')].length`);
r=await J(`g.ui.show('msgs');return document.querySelector('#phone .scr').textContent`);
ok(/People you met/.test(r)&&/Tomás/.test(r)&&/texted/.test(r),'Messages shows the thread with Tomás');
// ---- personas keep their real turn: the Messages entry opens their chat, never /game/npc
const nb=hits.filter(h=>/\/npc\//.test(h)).length;
await J(`g.ui.chat('ara');return 1`);
ok(hits.filter(h=>/\/npc\//.test(h)).length===nb,'a persona never goes through the NPC (Grok) route');
// ---- nothing texts first and nothing runs in the background
const gc=grokCalls.length;await J(`for(let k=0;k<100;k++)g.step(.1);return 1`);await new Promise(r=>setTimeout(r,1500));
ok(grokCalls.length===gc,'no Grok call without his text');
// ---- residents go in Contacts too (only the first person was being added: residents had no gender, worker #444)
r=await J(`const a=g.residents.list[0];g.setMode('city');g.P.x=a.x+1.5;g.P.z=a.z;g.P.path=null;a.path=null;g.talkToActor(a);for(let k=0;k<200&&!g.dlg;k++)g.step(.05);const c=g.life.contacts()['actor:'+a.id]||null;const bye=[...document.querySelectorAll('#dlg button')].find(x=>/Goodbye/.test(x.textContent));if(bye)bye.click();return {dlg:g.dlg,c}`);
ok(r.c&&r.c.gender==='female','talking to a resident adds her to Contacts too '+JSON.stringify(r.c&&{n:r.c.name,g:r.c.gender}));
// ---- the person he talks to stays in front of him for the whole talk, then goes back to their walk
r=await J(`const n=g.crowd.list[5];g.P.x=n.x+1.2;g.P.z=n.z;g.P.path=null;g.talkToNpc(n);for(let k=0;k<200&&!g.dlg;k++)g.step(.05);const x0=n.x,z0=n.z;for(let k=0;k<400;k++)g.step(.1);
  const stay={dlg:g.dlg,held:g.talkHold.active,moved:Math.hypot(n.x-x0,n.z-z0),gap:Math.hypot(n.x-g.P.x,n.z-g.P.z)};const bye=[...document.querySelectorAll('#dlg button')].find(x=>/Goodbye/.test(x.textContent));if(bye)bye.click();for(let k=0;k<10;k++)g.step(.1);return {stay,after:g.talkHold.active}`);
ok(r.stay.dlg&&r.stay.held&&r.stay.moved<0.01&&r.stay.gap<3,'40 s into a talk the person is still in front of him '+JSON.stringify(r.stay));
ok(r.after===false,'Goodbye lets them go back to their walk');
// ---- relationships: a People-list tap erases nothing; family keeps romance; a save from a copy with nobody keeps them all
r=await J(`const R=g.life.rel('npc:3');Object.assign(R,{friend:40,romance:30,last:Date.now(),t:Date.now(),name:'Tomás'});const R2=g.life.rel('npc:1');Object.assign(R2,{friend:20,last:Date.now(),t:Date.now(),name:'Dee'});await g.life.save(true);
  g.ui.openPhone('people');const row=document.querySelector('#phone .scr [data-id="npc:3"]');row.click();const mid=JSON.stringify(g.life.s.rel);const fam=document.querySelector('#phone .scr [data-fam="npc:3"]');fam.click();
  return {afterTap:JSON.parse(mid)['tarell:npc:3'],fam:g.life.s.rel['tarell:npc:3'],n:Object.keys(g.life.s.rel).length}`);
ok(r.afterTap.romance===30&&!r.afterTap.family&&r.fam.family===true&&r.fam.romance===30&&r.n>=2,'a tap only opens the choice; Mark as family keeps romance '+JSON.stringify(r));
r=await J(`const keep=g.life.s.rel;g.life.s.rel={};g.life.dirty=true;await g.api.put('/game/state',{state:{...g.life.s,rel:{},savedAt:Date.now()}});const st=(await g.api.get('/game/state')).state;g.life.s.rel=keep;return Object.keys(st.rel||{})`);
ok(r.includes('tarell:npc:3')&&r.includes('tarell:npc:1'),'a save carrying no relationships keeps every one on the server '+JSON.stringify(r));
// ---- reload, local save wiped: contacts come back from the server save, the thread from the server
await J(`await g.life.save(true);localStorage.removeItem('empire-city-life');return 1`);
ok(await b.open(page),'reload ok');
r=await J(`g.pause(true);await g.life.load();const c=g.life.contacts();await g.ui.npcChat('npc:3');return {ids:Object.keys(c).sort(),msgs:[...document.querySelectorAll('#phone .mg')].map(e=>e.firstChild.textContent)}`);
ok(r.ids.includes('npc:3')&&r.ids.includes('npc:1'),'after a reload with no local save, Contacts come back from the server '+JSON.stringify(r.ids));
ok(r.msgs.length===2&&/what are you up to/.test(r.msgs[0]),'the thread with Tomás is still there after the reload');
r=await J(`await g.ui.sendNpc('npc:3','Still on for tonight?');return 1`);
ok(grokCalls[grokCalls.length-1].length===4,'the next reply remembers the thread (history sent to Grok)');
// ---- not connected: the phone says so, no crash
r=await J(`g.api.setLink('','');await g.ui.npcChat('npc:3');return document.querySelector('#phone .scr').textContent`);
ok(/Connect your Empire server/.test(r),'not connected: the thread says connect first');
ok(!b.errors.length,'no page errors '+b.errors.join(' | '));
clearInterval(dog);b.close();srv.close();console.log(fails?`${fails} FAILED`:'ALL PASS');process.exit(fails?1:0);
