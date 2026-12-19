// node test-call.mjs : Call on the phone is a real, hands-free voice call (owner, 2026-12-19), for a persona and for someone he met;
// and reactions in the phone's Telegram. ?q=low, small window, a stand-in for the Empire OS app (mic + voices) and for his server.
// SHOTS=<dir> also saves the call screens at a phone's size.
import {launch,pageUrl} from './lib.mjs';import fs from 'fs';import os from 'os';import path from 'path';import {createRequire} from 'module';
const express=createRequire(path.resolve('../../server/scripts/x.js'))('express');
let fails=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fails++;};const S=process.env.SHOTS;if(S)fs.mkdirSync(S,{recursive:true});
const hits=[];let rx=[{emoji:'🔥',count:2,mine:false}];
const app=express();app.use((q,r,n)=>{r.set('access-control-allow-origin','*');r.set('access-control-allow-headers','authorization,content-type');r.set('access-control-allow-methods','GET,POST,PUT');if(q.method==='OPTIONS')return r.end();n();});app.use(express.json());
app.post('/game/talk/:p',(q,r)=>{hits.push(['talk',q.params.p,q.body]);setTimeout(()=>r.json({reply:q.params.p==='ara'?'[laughs] Dinner at seven is on your calendar, and Dion confirmed.':'On it, sir.'}),700);});
app.post('/game/npc/:id',(q,r)=>{hits.push(['npc',q.params.id,q.body]);r.json({reply:"I'm free tonight, come through.",tone:'warm',delta:{friend:2,romance:0},messages:[]});});
app.get('/game/tg/status',(q,r)=>r.json({status:'connected'}));app.get('/game/tg/dialogs',(q,r)=>r.json({dialogs:[{peerId:'55',title:'Dion',last:{text:'You coming?',t:Date.now()}}]}));
app.get('/game/tg/messages/:id',(q,r)=>r.json({messages:[{id:1,out:false,from:'Dion',text:'You coming through tonight?',t:Date.now()-9e4,reactions:rx},{id:2,out:true,from:'You',text:'Yeah, 8 o\'clock.',t:Date.now()-6e4,reactions:[]}]}));
app.post('/game/tg/react',(q,r)=>{hits.push(['react',q.body]);if(q.body.emoji==='👎')return r.status(500).json({error:"this chat doesn't allow that reaction"});rx=[{emoji:'🔥',count:2,mine:false},...(q.body.emoji?[{emoji:q.body.emoji,count:1,mine:true}]:[])];r.json({ok:true,reactions:q.body.msgId===1?rx:[]});});
app.use((q,r)=>r.status(404).json({error:'not here'}));
const srv=app.listen(0),SERVER=`http://127.0.0.1:${srv.address().port}`;
const dog=setInterval(()=>{if(os.freemem()<6e8){console.log('FAIL memory watchdog');try{b.close();}catch{}process.exit(2);}},1000);
const b=await launch(S?{w:412,h:820,port:9533}:{w:640,h:360,port:9533});
const J=async js=>JSON.parse(await b.ev(`(async()=>{const g=window.__game,wait=ms=>new Promise(r=>setTimeout(r,ms)),until=async(f,ms=9000)=>{const t=Date.now();while(Date.now()-t<ms){if(f())return true;await wait(40);}return false;},$=s=>document.querySelector(s),st=()=>$('#callS').className;return JSON.stringify((await(async()=>{${js}})())??null)})()`));
ok(await b.open(pageUrl()+'?q=low&stream=1&t=14'),'page loads');
await J(`const got=[...document.querySelectorAll('button')].find(x=>/^Got it/.test(x.textContent.trim()));if(got)got.click();g.pause(true);g.api.setLink('${SERVER}','k');g.ui.call.ringMs=${S?4000:500};
  window.__said=[];window.__posts=[];window.__caps=true;window.__speakMs=600;
  window.ReactNativeWebView={postMessage:s=>{const m=JSON.parse(s),re=x=>window.__fromApp({id:m.id,...x});window.__posts.push(m);
    if(m.type==='voiceCaps'&&window.__caps)re({call:1,people:1,live:!!window.__live});
    if(m.type==='listen'){window.__mic=m.id;}if(m.type==='listenStop'&&window.__mic){const id=window.__mic;window.__mic=0;window.__fromApp({id,text:''});}
    if(m.type==='speak'){window.__said.push(m);window.__spk=setTimeout(()=>re({ok:true}),window.__speakMs);}if(m.type==='hush'){}}};
  window.__talk=t=>{const id=window.__mic;window.__mic=0;window.__fromApp({id,text:t});};
  g.life.meet({id:'npc:1',name:'Dee',gender:'female',age:30,job:'jogger',role:'',look:'',met:{where:'the city',at:Date.now()},backstory:''});return 1`);
const shot=async n=>{if(!S)return;await b.ev('window.__game.render(.016,true);1');await b.shot(path.join(S,n+'.png'));};
// ---- A.R.A.
let r=await J(`g.ui.openPhone('contacts');g.ui.contactCard('persona:ara');$('#cCall').click();await wait(150);return {on:g.ui.call.on,cls:st(),stt:$('#callS .stt').textContent,chat:window.__posts.some(m=>m.type==='chat'),open:g.ui.phoneOpen(),shown:getComputedStyle($('#callS')).display}`);
ok(r.on&&/calling/.test(r.cls)&&r.shown==='flex'&&r.open&&!r.chat,'Call rings on the phone; no chat log opens '+JSON.stringify(r));await shot('1-calling');await J(`g.ui.call.ringMs=500;return 1`);
r=await J(`const a=await until(()=>window.__said.length===1);const b=await until(()=>window.__mic);return {a,b,hello:window.__said[0],cls:st(),tm:$('#callS .tm').textContent,listen:window.__posts.filter(m=>m.type==='listen')}`);
ok(r.a&&r.hello.persona==='ara'&&r.hello.raw&&/Burrus/.test(r.hello.text),'they pick up and say hello out loud: '+r.hello.text);ok(r.b&&r.listen.length===1&&r.listen[0].call===true&&/listening/.test(r.cls)&&/^0:/.test(r.tm),'then the mic opens by itself, with a running call timer');await shot('2-listening');
r=await J(`window.__speakMs=2500;window.__talk('What do I have tonight?');await wait(120);const t=st();const a=await until(()=>window.__said.length===2);await wait(200);return {t,a,s:window.__said[1],cls:st(),cap:$('#callS .cap').textContent}`);
ok(/thinking/.test(r.t)&&r.a&&/talking/.test(r.cls)&&/Dinner at seven/.test(r.s.text)&&r.s.userText==='What do I have tonight?','what he says goes to her and she answers out loud');ok(!/\[laughs\]/.test(r.cap)&&/Dinner at seven/.test(r.cap),'the words on screen are clean');
ok(JSON.stringify(hits.filter(h=>h[0]==='talk'))===JSON.stringify([['talk','ara',{text:'What do I have tonight?',call:true,later:true}]]),'it is her real turn on his server, marked as a call');await shot('3-talking');
r=await J(`$('#callS .pic').click();const a=await until(()=>window.__mic,1500);const h=window.__posts.some(m=>m.type==='hush');$('[data-c="mute"]').click();await wait(400);const mu={cls:st(),mic:!!window.__mic};await wait(700);const still=!!window.__mic;$('[data-c="mute"]').click();const back=await until(()=>window.__mic,2000);return {a,h,mu,still,back}`);
ok(r.a&&r.h,'a tap on the picture cuts her off and the mic opens');ok(/muted/.test(r.mu.cls)&&!r.mu.mic&&!r.still&&r.back,'Mute closes the mic and keeps it closed; Unmute opens it');
r=await J(`g.ui.closePhone();await wait(700);const p=$('#callPill'),s=getComputedStyle(p).display,t=p.textContent,on=g.ui.call.on;p.click();await wait(50);return {s,t,on,open:g.ui.phoneOpen(),d:getComputedStyle($('#callS')).display}`);
ok(r.s==='block'&&/A\.R\.A\./.test(r.t)&&r.on&&r.open&&r.d==='flex','put the phone away: the call goes on, the green pill brings it back');
r=await J(`window.__fromApp({id:window.__mic,text:'Thank you.'});window.__mic=0;await until(()=>window.__mic,2000);const n=window.__said.length;window.__speakMs=200;$('[data-c="end"]').click();await wait(900);return {n,on:g.ui.call.on,mic:!!window.__mic,d:getComputedStyle($('#callS')).display,pill:getComputedStyle($('#callPill')).display}`);
ok(r.n===2&&hits.length===1,'silence that comes back as "Thank you." is not sent to her');ok(!r.on&&!r.mic&&r.d==='none'&&r.pill==='none','End hangs up: mic closed, screen gone');
// ---- someone he met
const f0=await J(`return g.life.rel('npc:Dee').friend||0`);
r=await J(`window.__said.length=0;g.ui.contactCard('npc:1');const b=$('#cCall');const dis=b.disabled;b.click();await until(()=>window.__mic);window.__talk('You around tonight?');await until(()=>window.__said.length===2);await wait(60);return {dis,s:window.__said,f:g.life.rel('npc:Dee').friend}`);
ok(!r.dis&&r.s.length===2&&r.s.every(m=>!m.persona&&m.who&&m.who.name==='Dee'&&m.who.gender==='female')&&/free tonight/.test(r.s[1].text),'people he met can be called too, in a woman\'s voice for Dee');
ok(hits.some(h=>h[0]==='npc'&&h[1]==='npc:1'&&h[2].call===true&&h[2].contact.name==='Dee')&&r.f>f0,'she answers as herself and the talk moves the friendship');await shot('4-someone-he-met');
r=await J(`await until(()=>window.__mic);window.__appEvent({type:'left'});await wait(100);return g.ui.call.on`);ok(r===false,'leaving the game for another app screen ends the call');
r=await J(`const before=window.__posts.length;g.ui.openPhone('contacts');g.ui.contactCard('persona:jarvis');$('#cCall').click();await until(()=>window.__mic);window.__fromApp({id:window.__mic,error:'mic off'});window.__mic=0;await until(()=>window.__mic,3000);window.__fromApp({id:window.__mic,error:'mic off'});window.__mic=0;await until(()=>window.__mic,3000);window.__fromApp({id:window.__mic,error:'Microphone access is off'});window.__mic=0;await wait(100);const t=$('#callS .stt').textContent;g.ui.call.end();return t`);ok(/Microphone access is off/.test(r),'a mic that will not open says why on the call screen');
// ---- the live line (a new app with a Grok key)
r=await J(`window.__posts.length=0;window.__live=true;const C=()=>window.__posts.find(m=>m.type==='callStart');const ev=x=>window.__appEvent({type:'call',call:C().call,...x});
  g.ui.contactCard('persona:ara');$('#cCall').click();await until(C);const c=C();const ring=st();ev({state:'connecting'});ev({state:'up'});ev({state:'speaking'});ev({them:c.hello,final:true});const t1=st();ev({state:'listening'});const t2=st();
  ev({you:'What do',final:false});ev({you:'What do I have tonight?',final:true});ev({state:'thinking'});const t3=st();ev({them:'Dinner',final:false});ev({state:'speaking'});ev({them:'Dinner at seven.',final:true});const cap=$('#callS .cap').textContent;
  $('#callS .pic').click();$('[data-c="mute"]').click();ev({state:'listening'});const mu=st();$('[data-c="mute"]').click();const types=window.__posts.map(m=>m.type+(m.on===undefined?'':':'+m.on));
  ev({you:'Okay, bye.',final:true});ev({them:'Bye.',final:true});ev({state:'speaking'});ev({state:'listening'});await wait(50);return {c,ring,t1,t2,t3,cap,mu,types,on:g.ui.call.on,last:window.__posts.map(m=>m.type),listens:window.__posts.filter(m=>m.type==='listen').length}`);
ok(r.c.persona==='ara'&&r.c.hello&&/calling/.test(r.ring)&&/talking/.test(r.t1)&&/listening/.test(r.t2)&&/thinking/.test(r.t3),'new app: the call runs on the live line, the screen follows it');
ok(/You: What do I have tonight\?/.test(r.cap)&&/Dinner at seven\./.test(r.cap)&&!/What doYou/.test(r.cap)&&r.listens===0,'live captions replace themselves; the slow turn-by-turn mic is never used');
ok(r.types.includes('callCut:false')&&r.types.includes('callMute:true')&&r.types.includes('callMute:false')&&/muted/.test(r.mu),'cut in and Mute reach the live line');ok(!r.on&&r.last.includes('callEnd'),'"Okay, bye." hangs up after they answer');
r=await J(`window.__posts.length=0;window.__said.length=0;window.__speakMs=200;g.ui.contactCard('npc:1');$('#cCall').click();const C=()=>window.__posts.find(m=>m.type==='callStart');await until(C);const c=C();window.__appEvent({type:'call',call:c.call,failed:'connection failed',started:false});const back=await until(()=>window.__mic,6000);g.ui.call.end();window.__live=false;return {c,back,said:window.__said.length}`);
ok(r.c.contact&&r.c.contact.id==='npc:1'&&r.c.contact.name==='Dee'&&r.c.rel,'someone he met: the live line gets who they are');ok(r.back&&r.said===1,'a live line that will not open falls back to the turn-by-turn call');
// ---- they call him with the answer he walked away from; and a live line with words but no voice goes on turn by turn
r=await J(`window.__posts.length=0;window.__said.length=0;const was=g.ui.notes.length;if(g.ui.phoneOpen())g.ui.closePhone?g.ui.closePhone():0;
  const c=g.ui.personaContacts().find(x=>x.persona==='ara');g.ui.call.incoming(c,'**Dion** confirmed for seven.');const up=$('#callIn')&&$('#callIn').textContent;g.ui.call.incoming(c,'second');const one=document.querySelectorAll('#callIn').length;
  $('#callIn [data-a="yes"]').click();await until(()=>window.__said.length>=1,5000);const s=window.__said[0];await until(()=>window.__mic,5000);const on=g.ui.call.on,mic=!!window.__mic;g.ui.call.end();
  g.ui.call.incoming(c,'The second thing.');$('#callIn [data-a="no"]').click();const gone=!$('#callIn'),note=g.ui.notes.some(n=>/The second thing/.test(n.text));return {up,one,s,on,mic,gone,note}`);
ok(/A\.R\.A\./.test(r.up)&&/calling you/.test(r.up)&&r.one===1,'she rings him: one call on the screen');ok(r.s.persona==='ara'&&r.s.text==='Dion confirmed for seven.'&&r.on&&r.mic,'Answer: she says the answer, then the call goes on');ok(r.gone&&r.note,'Decline: it is a message instead');
r=await J(`window.__posts.length=0;window.__said.length=0;window.__speakMs=300;window.__live=true;g.ui.call.silentMs=400;const C=()=>window.__posts.find(m=>m.type==='callStart');const ev=x=>window.__appEvent({type:'call',call:C().call,...x});
  g.ui.contactCard('persona:ara');$('#cCall').click();await until(C);ev({state:'up'});ev({state:'speaking'});ev({state:'listening'});ev({you:'Any news?',final:true});ev({them:'Dion said yes.',final:true});
  await until(()=>window.__said.length,5000);const s=window.__said[0],ended=window.__posts.some(m=>m.type==='callEnd');await until(()=>window.__mic,4000);const on=g.ui.call.on,mic=!!window.__mic;g.ui.call.end();
  window.__posts.length=0;g.ui.contactCard('persona:ara');$('#cCall').click();await until(()=>window.__mic,6000);const again=window.__posts.some(m=>m.type==='callStart');g.ui.call.end();window.__live=false;return {s,ended,on,mic,again}`);
ok(r.s&&r.s.text==='Dion said yes.'&&r.ended&&r.on&&r.mic,'text with no voice: she says it the other way and the call goes on');ok(!r.again,'and the silent line is not used again');
// ---- an older app: no "finished talking" signal, no voices for people he met
r=await J(`window.__caps=false;window.__said.length=0;g.ui.contactCard('persona:ara');$('#cCall').click();const a=await until(()=>window.__said.length===1,4000);const early=!!window.__mic;const b=await until(()=>window.__mic,15000);g.ui.call.end();g.ui.contactCard('npc:1');$('#cCall').click();await wait(2300);const t=$('#callS .stt').textContent;g.ui.call.end();return {a,early,b,t}`);
ok(r.a&&!r.early&&r.b,'on the app he has now a persona call still works (the mic waits out the reply)');ok(/new Empire OS app/.test(r.t),'and a person he met says it needs the new app');
// ---- Telegram reactions
r=await J(`window.__caps=true;g.ui.openPhone('tg');await wait(300);await g.ui.tgChat('55','Dion');const m=()=>$('[data-mid="1"]');const had=m().querySelector('.rx').textContent;m().click();const bar=$('.rxbar');return {had,n:bar&&bar.children.length}`);
ok(/🔥 2/.test(r.had)&&r.n>=10,'a message shows its reactions, and a tap opens the emoji bar');await shot('5-telegram-react');
r=await J(`$('.rxbar [data-e="❤"]').click();const now=$('[data-mid="1"] .rx .mine');const t0=now&&now.textContent;await wait(400);const t1=$('[data-mid="1"] .rx .mine').textContent;return {t0,t1,bar:!!$('.rxbar')}`);
ok(r.t0==='❤'&&r.t1==='❤'&&!r.bar&&JSON.stringify(hits.filter(h=>h[0]==='react').pop()[1])===JSON.stringify({peerId:'55',msgId:1,emoji:'❤'}),'his reaction shows at once and goes to Telegram');await shot('6-telegram-reacted');
r=await J(`$('[data-mid="1"] .rx .mine').click();await wait(400);const off=!$('[data-mid="1"] .rx .mine');$('[data-mid="1"]').click();$('.rxbar [data-e="👎"]').click();await wait(500);return {off,kept:$('[data-mid="1"] .rx').textContent}`);
ok(r.off&&/🔥 2/.test(r.kept)&&!/👎/.test(r.kept),'the same one again takes it off; one the chat refuses is put back');
ok(!b.errors.length,'no page errors '+b.errors.slice(0,2).join(' | '));
clearInterval(dog);b.close();srv.close();console.log(fails?fails+' FAILED':'ALL PASS');process.exit(fails?1:0);
