// node test-phone.mjs : the in-game phone (owner, 2026-12-13, 7:40 / 7:43 PM ET). Back / Home in every app, a real phone
// home screen with his real apps (YouTube, CapCut, Photos, Email), the task list as a phone widget (never on the game
// screen), every alert on the phone (buzz, glow, unread count, the Alerts list; nothing in the middle of the screen),
// and contacts he has a relationship with texting him first, with his texts moving the relationship.
// Loads the built city at ?q=low in a small window (AGENTS.md rule 5) with a memory watchdog, against the server's real
// /game routes (server/routes/game.js + server/cityTexts.js, in-memory database, fake Grok). State through window.__game.
import {launch} from './lib.mjs';import path from 'path';import os from 'os';import {createRequire} from 'module';
const sreq=createRequire(path.resolve('../../server/scripts/x.js'));
let fails=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fails++;};
// noon ET, three days out (December: ET = UTC-5), so quiet hours never get in the way whenever this runs
const NOON=(()=>{const d=new Date(Date.now()+3*864e5);return Date.UTC(d.getUTCFullYear(),d.getUTCMonth(),d.getUTCDate(),17,0);})();
const express=sreq('express');const game=sreq('../routes/game');const texts=sreq('../cityTexts');const cg=sreq('../cityGame');
const people=new Map(),msgs=[];let seq=0,saved=null;const hits=[];const grokCalls=[];let serverNow=null;
const query=async(sql,p)=>{
  if(/COUNT\(\*\)::int AS n FROM city_npc_msgs/.test(sql))return{rows:[{n:msgs.filter(m=>m.thread.startsWith(p[0].replace('%',''))&&m.role==='first'&&m.ts>p[1]).length}]};
  if(/^SELECT data FROM city_npc_people/.test(sql))return{rows:people.has(p[0])?[{data:people.get(p[0])}]:[]};
  if(/^INSERT INTO city_npc_people/.test(sql)){if(!people.has(p[0]))people.set(p[0],JSON.parse(p[1]));return{rows:[]};}
  if(/FROM city_npc_msgs WHERE thread/.test(sql))return{rows:msgs.filter(m=>m.thread===p[0]).sort((a,b)=>b.ts-a.ts||b.id-a.id).slice(0,p[1])};
  if(/^INSERT INTO city_npc_msgs/.test(sql)){msgs.push({id:++seq,thread:p[0],role:p[1],content:p[2],ts:p[3]});return{rows:[]};}
  return{rows:[]};};
let grokImpl=async m=>/text him first/.test(m.map(x=>x.content).join('\n'))?'hey you, still thinking about that coffee\nMOOD: warm':'haha ok, see you then\nMOOD: flirty';
texts._setDeps({query,roster:()=>({ara:{name:'A.R.A.'}}),waitMs:5000,now:()=>serverNow||Date.now(),grok:async m=>{grokCalls.push(m);return grokImpl(m);}});
cg._setDeps({query:async()=>(saved?{rows:[{data:saved,updated_at:1}]}:{rows:[]}),upsert:async(t,id,data)=>{saved=data;}});
let feed=[];
game._setDeps({roster:()=>({ara:{name:'A.R.A.'}}),game:()=>cg,texts:()=>texts,query,tgUser:()=>({feed:async()=>[],status:async()=>({status:'needs_login'})}),sentinel:async()=>[],
  runTurn:async(p,t)=>({text:`${p} heard ${t}`,footer:'',confirms:[]}),serialize:(p,fn)=>fn(),tg:()=>({OWNER_ID:0,botFor:()=>null})});
const app=express();app.use((q,r,n)=>{r.set('access-control-allow-origin','*');r.set('access-control-allow-headers','authorization,content-type');r.set('access-control-allow-methods','GET,POST,PUT');if(q.method==='OPTIONS')return r.end();hits.push(q.method+' '+q.path);n();});
app.use(express.json());
app.get('/game/feed',(q,r)=>r.json({items:feed,serverTime:Date.now()}));
app.get('/sync/pull',(q,r)=>r.json({changes:{tasks:[{sync_id:'t1',title:'Call the bank',completed:0,updated_at:1},{sync_id:'t2',title:'Gym at 6',completed:0,updated_at:1}]},rows:{tasks:[]}}));
app.use('/game',game);app.use((q,r)=>r.status(404).json({error:'not here'}));
const srv=app.listen(0);const SERVER=`http://127.0.0.1:${srv.address().port}`;
const dog=setInterval(()=>{if(os.freemem()<1.5e9){console.log('FAIL memory watchdog: under 1.5 GB free, stopping');try{b.close();}catch{}process.exit(2);}},1000);
const b=await launch({w:640,h:360,port:9483});const E=b.ev;
const J=async js=>JSON.parse(await E(`(async()=>JSON.stringify(await (async()=>{const g=window.__game;${js}})()))()`));
const page='file://'+path.resolve('dist/empire-look3.html')+'?q=low&capture=1';
ok(await b.open(page),'page loads at ?q=low, no errors '+b.errors.join(' | '));
await J(`g.pause(true);localStorage.removeItem('empire-notes');localStorage.removeItem('empire-first-next');g.ui.notes=[];g.ui.firstNext={};g.ui.renderBadge();g.api.setLink('${SERVER}','test-token');await g.life.load();return 1`);
const scr=`document.querySelector('#phone .scr')`;

// ---- 3: the task list is gone from the game screen; it's a widget on the phone's home screen
let r=await J(`g.ui.tasks=[{sync_id:'t1',title:'Call the bank'},{sync_id:'t2',title:'Gym at 6'}];g.ui.tasksLoaded=true;g.ui.renderTasks();g.ui.loadTasks&&0;
  return {w:!!document.getElementById('tasksW'),b:!!document.getElementById('banners')}`);
ok(!r.w,'no task list on the game screen (no #tasksW anywhere)');
ok(!r.b,'no notification banners in the middle of the screen (no #banners)');
r=await J(`g.ui.openPhone('home');const s=${scr};const w=s.querySelector('#wTasks');const first=s.firstElementChild;return {w:!!w,top:first&&first.id,txt:w&&w.textContent}`);
ok(r.w&&r.top==='wTasks'&&/Call the bank/.test(r.txt)&&/Gym at 6/.test(r.txt)&&/2 open/.test(r.txt),'the tasks widget is the first thing on the phone\'s home screen: '+(r.txt||''));
r=await J(`${scr}.querySelector('[data-wopen="tasks"]').click();return {app:g.ui.app,txt:${scr}.textContent}`);
ok(r.app==='tasks'&&!/widget on screen/.test(r.txt),'the widget\'s ＋ opens the Tasks app (its old "show the widget on screen" switch is gone)');

// ---- 2: a real phone home screen: grid of icons, a dock, his real apps
r=await J(`g.ui.show('home');const s=${scr};return {grid:[...s.querySelectorAll('.home .app')].map(a=>a.dataset.app),dock:[...s.querySelectorAll('.dock .app')].map(a=>a.dataset.app),ic:s.querySelectorAll('.app .ic').length}`);
ok(['youtube','capcut','photos','email'].every(k=>r.grid.includes(k)),'YouTube, CapCut, Photos and Email are on the home screen: '+r.grid.join(','));
ok(['msgs','tg'].every(k=>r.dock.includes(k))&&r.ic===r.grid.length+r.dock.length,'a dock with Messages and Telegram; every app has an icon');
r=await J(`const opened=[];const wo=window.open;window.open=(u)=>{opened.push(['tab',u]);return null;};
  for(const k of ['youtube','capcut','photos','email'])${scr}.querySelector('[data-app="'+k+'"]').click();
  window.ReactNativeWebView={postMessage:m=>opened.push(['app',JSON.parse(m)])};${scr}.querySelector('[data-app="youtube"]').click();${scr}.querySelector('[data-app="email"]').click();delete window.ReactNativeWebView;window.open=wo;
  return {opened,app:g.ui.app,open:g.ui.phoneOpen()}`);
ok(r.opened.length===6&&/youtube\.com/.test(r.opened[0][1])&&/capcut\.com/.test(r.opened[1][1])&&/photos\.google\.com/.test(r.opened[2][1])&&/mail\.google\.com/.test(r.opened[3][1]),'in a browser each opens its site in a new tab '+JSON.stringify(r.opened.slice(0,4)));
ok(r.opened[4][0]==='app'&&r.opened[4][1].type==='openUrl'&&/youtube\.com/.test(r.opened[4][1].url)&&r.opened[5][1].type==='openUrl'&&/mail\.google/.test(r.opened[5][1].url),'inside the app they go the same way the computer\'s YouTube did ({type:"openUrl"}: the phone hands it to the installed app)');
ok(r.app==='home'&&r.open,'the game\'s phone stays on its home screen');

// ---- 1: Back and Home in every app
r=await J(`const s=()=>${scr};const nav=[...document.querySelectorAll('#phone .nav button')].map(b=>b.dataset.nav);const out=[];
  const apps=[...s().querySelectorAll('.app')].map(a=>a.dataset.app).filter(k=>!['youtube','capcut','photos','email','web','site','logins','hud'].includes(k));
  for(const k of apps){g.ui.show('home');s().querySelector('[data-app="'+k+'"]').click();await new Promise(r=>setTimeout(r,60));const at=g.ui.app;const hasNav=!!document.querySelector('#phone .nav [data-nav="back"]');
    document.querySelector('#phone [data-nav="back"]').click();const back=g.ui.app;s();g.ui.show(k);await new Promise(r=>setTimeout(r,60));document.querySelector('#phone [data-nav="home"]').click();out.push({k,at,hasNav,back,home:g.ui.app});}
  return {nav,out}`);
ok(r.nav.join()==='back,home,close','the phone\'s own bar: ◀ Back, ● Home, ✕ put away');
const bad=r.out.filter(x=>x.back!=='home'||x.home!=='home'||!x.hasNav);
ok(!bad.length&&r.out.length>=9,`Back and Home work in every app (${r.out.map(x=>x.k).join(', ')})${bad.length?' — failed: '+JSON.stringify(bad):''}`);
// deeper: Contacts > a card > Back > Back > Back puts the phone away; Home from inside a thread
await J(`g.meetPerson||0;const c=g.crowd.list[1];g.life.meet({id:'npc:1',name:c.name,gender:'female',age:30,job:'jogger',role:'',look:'',met:{where:'the city'},backstory:''});return 1`);
r=await J(`g.ui.show('home');g.ui.show('contacts');g.ui.contactCard('npc:1');const a=g.ui.app;g.ui.back();const b1=g.ui.app;g.ui.back();const b2=g.ui.app;g.ui.back();const b3=g.ui.phoneOpen();
  g.ui.openPhone('home');g.ui.show('msgs');await g.ui.npcChat('npc:1','msgs');const t=g.ui.app;const comp=!!document.querySelector('#phone .comp');document.querySelector('#phone [data-nav="back"]').click();const t2=g.ui.app;const comp2=!!document.querySelector('#phone .comp');
  await g.ui.npcChat('npc:1');document.querySelector('#phone [data-nav="home"]').click();const h=g.ui.app;
  g.ui.show('notes');const hd=document.querySelector('#phone .hd [data-back]');hd.click();const hb=g.ui.app;
  g.ui.show('settings');document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape'}));window.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape'}));const esc=g.ui.app;
  return {a,b1,b2,b3,t,comp,t2,comp2,h,hb,esc}`);
ok(r.a==='contact:npc:1'&&r.b1==='contacts'&&r.b2==='home'&&r.b3===false,'Contacts › card › Back › Back › Back: back to Contacts, then home, then the phone is put away '+JSON.stringify(r));
ok(r.t==='npc:npc:1'&&r.comp&&r.t2==='msgs'&&!r.comp2,'Back from a text thread goes to Messages and takes the compose box away');
ok(r.h==='home'&&r.hb==='home','Home from inside a thread, and the ‹ in a header, both work');
ok(r.esc==='home','Escape is Back too');
// the browser: ✕ goes back to the phone
r=await J(`g.ui.openPhone('home');g.ui.show('web');const full=document.getElementById('webfull').style.display;const open1=g.ui.phoneOpen();document.querySelector('#webfull #wX').click();return {full,open1,open2:g.ui.phoneOpen(),app:g.ui.app,web:document.getElementById('webfull').style.display}`);
ok(r.full==='flex'&&!r.open1&&r.open2&&r.app==='home'&&r.web==='none','the full-screen browser opened from the phone: ✕ goes back to the phone '+JSON.stringify(r));
r=await J(`g.ui.closePhone();g.ui.openBrowser('Computer');document.querySelector('#webfull #wX').click();return g.ui.phoneOpen()`);
ok(r===false,'the browser opened from the computer closes back to the game, not the phone');

// ---- 4: alerts go to the phone
r=await J(`g.ui.closePhone();g.ui.notes=[];g.ui.renderBadge();g.toast('Hunger: you need to eat.',3000);const t=document.getElementById('toast');const btn=document.getElementById('bPhone');
  return {op:getComputedStyle(t).opacity,txt:t.textContent,n:g.ui.notes.length,badge:btn.querySelector('.pbd')&&btn.querySelector('.pbd').textContent,buzz:btn.classList.contains('buzz'),glow:btn.classList.contains('glow')}`);
ok(r.n===1&&r.badge==='1','an alert lands on the phone with an unread count on the 📱 button');
ok(r.buzz&&r.glow,'the 📱 button buzzes and glows');
ok(!/Hunger/.test(r.txt),'nothing of the alert shows on the game screen');
r=await J(`g.status('Walking over to Dee…');const t=document.getElementById('toast');const rc=t.getBoundingClientRect();return {txt:t.textContent,op:t.style.opacity,left:rc.left,bottom:innerHeight-rc.bottom,cx:rc.left+rc.width/2,w:innerWidth,n:g.ui.notes.length,mm:document.querySelector('#mm .mr').getBoundingClientRect().right,hh:innerHeight-document.querySelector('#hhbar').getBoundingClientRect().top}`);
ok(r.txt==='Walking over to Dee…'&&r.op==='1'&&r.left>=r.mm-1&&r.left<r.mm+30&&r.bottom<=r.hh+16&&r.cx<r.w*.5&&r.n===1,'an action in progress is a short line low on the left, beside the mini map and just over his household (not the middle, not a phone alert) '+JSON.stringify(r));
// the server feed (desks, Telegram, his phone) goes to the phone too
await J(`localStorage.setItem('empire-feed-since','0');g.ui.feedSince=0;return 1`);
feed=[{id:'f1',t:Date.now(),source:'telegram',title:'Mom',text:'call me'},{id:'f2',t:Date.now(),source:'sentinel',title:'Sentinel',text:'ElevenLabs low'}];
r=await J(`await g.ui.poll();await g.ui.poll();return {n:g.ui.notes.length,badge:document.querySelector('#bPhone .pbd').textContent}`);
ok(r.n===3&&r.badge==='3','the Empire feed lands on the phone (once each, never twice) '+JSON.stringify(r));
r=await J(`g.ui.openPhone('home');const s=${scr};const a=s.querySelector('[data-app="alerts"] .bd'),tg=s.querySelector('[data-app="tg"] .bd');return {a:a&&a.textContent,tg:tg&&tg.textContent,buzz:document.getElementById('bPhone').classList.contains('buzz')}`);
ok(r.a==='3'&&r.tg==='1','the home screen shows the unread counts on Alerts and Telegram');
r=await J(`g.ui.show('alerts');const t=${scr}.textContent;return {t,badge:!!document.querySelector('#bPhone .pbd'),glow:document.getElementById('bPhone').classList.contains('glow')}`);
ok(/Hunger/.test(r.t)&&/call me/.test(r.t)&&/ElevenLabs/.test(r.t),'the Alerts app lists every notification');
ok(!r.badge&&!r.glow,'seeing them clears the count and the glow');
r=await J(`g.ui.show('notes');g.toast('Note saved.');const pb=document.querySelector('#phone .pban');return {pb:pb&&pb.textContent,inPhone:!!(pb&&pb.closest('#phone'))}`);
ok(r.pb&&/Note saved/.test(r.pb)&&r.inPhone,'with the phone open, a new alert drops down inside the phone');
feed=[];

// ---- 5: contacts text first; acquaintances never; the rules hold; texts move the relationship
await J(`g.ui.closePhone();const c=g.life.contacts()['npc:1'];c.met.at=${NOON}-30*864e5;c.last=0;c.lastIn=0;const r=g.ui.relFor(c);r.friend=0;r.romance=0;r.family=false;return 1`);
serverNow=NOON;
let gc=grokCalls.length;
r=await J(`g.ui._firstAsked=0;await g.ui.firstTick(${NOON});return 1`);
ok(grokCalls.length===gc&&!hits.some(h=>/\/first$/.test(h)),'an acquaintance never texts first (no ask, no Grok)');
r=await J(`const c=g.life.contacts()['npc:1'];const rl=g.ui.relFor(c);rl.friend=30;rl.romance=20;g.ui._firstAsked=0;g.ui.notes=[];g.ui.renderBadge();
  const j=await g.ui.firstTick(${NOON});return {j,notes:g.ui.notes,badge:document.querySelector('#bPhone .pbd')&&document.querySelector('#bPhone .pbd').textContent,buzz:document.getElementById('bPhone').classList.contains('buzz')}`);
ok(r.j&&r.j.text==='hey you, still thinking about that coffee'&&grokCalls.length===gc+1,'a crush texts him first: one Grok call, her own words, no MOOD line '+JSON.stringify(r.j&&r.j.text));
ok(r.notes.length===1&&r.notes[0].npc==='npc:1'&&r.notes[0].source==='npc'&&r.badge==='1'&&r.buzz,'it arrives as a phone notification (buzz, count)');
ok(/crush on him/.test(grokCalls[grokCalls.length-1].map(m=>m.content).join(' ')),'Grok is told how close they are');
r=await J(`await g.ui.firstTick(${NOON}+60e3);g.ui._firstAsked=0;await g.ui.firstTick(${NOON}+3600e3);g.ui._firstAsked=0;g.ui.firstNext={};await g.ui.firstTick(${NOON}+30*3600e3);return 1`);
ok(grokCalls.length===gc+1,'no second text while hers is unanswered, and asks are spaced out (no extra Grok calls)');
r=await J(`g.ui.openPhone('home');g.ui.show('msgs');const t=${scr}.innerHTML;g.ui.closePhone();return {dot:/data-n="npc:1"[^]*?class="dot"/.test(t),crush:/Crush/.test(t)}`);
ok(r.dot&&r.crush,'Messages shows her with an unread dot and how close they are');
r=await J(`const c=g.life.contacts()['npc:1'];const before={...g.ui.relFor(c)};g.ui.openPhone('home');await g.ui.npcChat('npc:1');const read=g.ui.unread(n=>n.npc==='npc:1');await g.ui.sendNpc('npc:1','Saturday?');
  const after=g.ui.relFor(c);return {before:[before.friend,before.romance],after:[after.friend,after.romance],read,thread:[...document.querySelectorAll('#phone .mg')].map(e=>e.firstChild.textContent)}`);
ok(r.read===0,'opening her thread marks her text as seen');
ok(r.after[0]===r.before[0]+1&&r.after[1]===r.before[1]+2,'his text and her flirty reply move the relationship (friend +1, romance +2) '+JSON.stringify(r));
ok(r.thread.length===3&&/coffee/.test(r.thread[0])&&!r.thread.some(t=>/MOOD/.test(t)),'the thread: her first text, his, her reply; no MOOD line ever shown');
// family stays family: romance never moves
r=await J(`const c=g.life.contacts()['npc:1'];const rl=g.ui.relFor(c);rl.family=true;rl.romance=0;g.ui.applyDelta(c,{friend:1,romance:2});return [rl.friend,rl.romance]`);
ok(r[1]===0,'family: romance never moves');
// quiet hours: nothing asked at 2 AM ET
gc=grokCalls.length;const nFirst=hits.filter(h=>/\/first$/.test(h)).length;
await J(`g.ui._firstAsked=0;g.ui.firstNext={};await g.ui.firstTick(${NOON}+14*3600e3);return 1`);
ok(hits.filter(h=>/\/first$/.test(h)).length===nFirst&&grokCalls.length===gc,'quiet hours (2 AM ET): the game doesn\'t even ask');
// Dion's phone is Dion's: Tarell's contacts never text Dion
r=await J(`g.life.s.player='dion';g.ui._firstAsked=0;g.ui.firstNext={};const j=await g.ui.firstTick(${NOON}+24*3600e3);g.life.s.player='tarell';return j`);
ok(r===null&&grokCalls.length===gc,'Dion\'s phone only hears from Dion\'s contacts');
ok(!b.errors.length,'no page errors '+b.errors.join(' | '));
clearInterval(dog);b.close();srv.close();console.log(fails?`${fails} FAILED`:'ALL PASS');process.exit(fails?1:0);
