// TV and couch jobs (doing.js, tv.js): in his penthouse he watches TV on the couch that faces it (not the coffee table), the TV
// really turns on with channels, changing channel happens at once, a queued thing ends the TV properly, a tap cancels.
// ?q=low, small window, memory guard (lib.mjs). SHOTS=dir saves pictures.
import {launch} from './lib.mjs';
const SH=process.env.SHOTS;let fails=0;const ok=(c,m,x='')=>{console.log((c?'PASS ':'FAIL ')+m,x);if(!c)fails++;};
const b=await launch({w:700,h:420,port:9496}),E=b.ev,w=ms=>new Promise(r=>setTimeout(r,ms));
const run=async(s)=>{for(let i=0;i<s*4;i++){await E('for(let i=0;i<5;i++)__game.step(.05);1');await w(60);}};
await b.open('http://folder/?t=20&q=low');await E('__game.pause(true);document.getElementById("help").style.display="none";1');
await E("__game.enterHome('tarell');1");await run(4);
const tvs=JSON.parse(await E("JSON.stringify(__game.interactables().filter(i=>i.k==='use'&&i.use==='tv').map(i=>({x:i.x,z:i.z,go:i.go,fl:i.floor??i.fl})))"));
ok(tvs.length>0,'his home has a TV here',JSON.stringify(tvs));
const seat=JSON.parse(await E("(()=>{const g=__game,t=g.interactables().find(i=>i.k==='use'&&i.use==='tv');const p=g.seatFor(t);return JSON.stringify(p&&{s:p.seat,c:p.couch.name,box:p.couch.box})})()"));
ok(seat&&seat.s,'a couch faces the TV',JSON.stringify(seat));
await E("(()=>{const g=__game,t=g.interactables().find(i=>i.k==='use'&&i.use==='tv');g.goUse(t,'tv');return 1})()");
let st;for(let k=0;k<12;k++){await run(1.5);st=JSON.parse(await E("JSON.stringify({q:__game.doer.list(),sit:!!(__game.P.act&&__game.P.act.sit),x:__game.P.x,z:__game.P.z,on:__game.tvs.on.size})"));if(st.sit&&st.on)break;}
ok(st.sit,'he walked over and sat down',JSON.stringify(st));
ok(seat&&Math.hypot(st.x-seat.s.x,st.z-seat.s.z)<.05,'on the couch seat, not the coffee table',`${st.x.toFixed(2)},${st.z.toFixed(2)} vs ${seat&&seat.s.x.toFixed(2)},${seat&&seat.s.z.toFixed(2)}`);
ok(st.on===1,'the TV is on');
await run(1.2);const pic=JSON.parse(await E("(()=>{const o=[...__game.tvs.on.values()][0];const d=o.ctx.getImageData(0,0,320,180).data;let s=0,n=0;for(let i=0;i<d.length;i+=4*97){s+=d[i]+d[i+1]+d[i+2];n++;}return JSON.stringify({lum:s/n/3,ch:o.ch,vis:o.plane.visible,w:o.plane.geometry.parameters.width,h:o.plane.geometry.parameters.height})})()"));
ok(pic.lum>20&&pic.w>.8&&pic.h>.4,'a picture is on the glass (size of the screen)',JSON.stringify(pic));
if(SH){await E("(()=>{const g=__game,o=[...g.tvs.on.values()][0];g.cam.yaw=Math.atan2(g.P.x-o.plane.position.x,g.P.z-o.plane.position.z);g.cam.dist=4.2;g.cam.pitch=.25;g.snapCam();g.placeCam(.1,true);g.render();g.render();return 1})()");await w(300);await b.shot(SH+'/tv-watch.png');await E("(()=>{const g=__game;g.cam.yaw+=Math.PI/2;g.cam.dist=3;g.cam.pitch=.12;g.snapCam();g.placeCam(.1,true);g.render();g.render();return 1})()");await b.shot(SH+'/tv-side.png');}
await E("(()=>{const t=__game.interactables().find(i=>i.k==='use'&&i.use==='tv');__game.tvs.setChannel(t,'sports');return 1})()");await run(.6);
const ch=await E("[...__game.tvs.on.values()][0].ch");ok(ch==='sports','changing the channel happens at once, he keeps watching',ch);
if(SH){await E("__game.render();__game.render();1");await b.shot(SH+'/tv-sports.png');}
await run(4);const still=JSON.parse(await E("JSON.stringify({n:__game.doer.list().length,sit:!!(__game.P.act&&__game.P.act.sit)})"));ok(still.n===1&&still.sit,'he keeps watching until told otherwise',JSON.stringify(still));
// queue the fridge: the TV wraps up (stands, TV off) and he goes
await E("(()=>{const g=__game,f=g.interactables().find(i=>i.k==='use'&&i.use==='fridge')||g.interactables().find(i=>i.k==='use'&&/sink|stove/.test(i.use));g.goUse(f,f.use);return f.use})()");
await run(1);let q=JSON.parse(await E("JSON.stringify(__game.doer.list())"));ok(q.length>=1,'the new pick lines up behind the TV, nothing thrown away',JSON.stringify(q.map(j=>j.label)));
await run(4);const after=JSON.parse(await E("JSON.stringify({on:__game.tvs.on.size,sit:!!(__game.P.act&&__game.P.act.sit),q:__game.doer.list().map(j=>j.label)})"));
ok(after.on===0&&!after.sit,'the TV turned off and he got up to go',JSON.stringify(after));
await run(12);ok(!JSON.parse(await E("__game.doer.busy")),'and did the next thing, queue empty');
// games, then cancel by tapping the icon
await E("(()=>{const t=__game.interactables().find(i=>i.k==='use'&&i.use==='tv');__game.goUse(t,'tvgames');return 1})()");await run(8);
const gm=JSON.parse(await E("JSON.stringify({ch:([...__game.tvs.on.values()][0]||{}).ch,game:!!(__game.P.act&&__game.P.act.game)})"));ok(gm.ch==='game'&&gm.game,'video games: the console is on the screen and his hands are on it',JSON.stringify(gm));
if(SH){await E("(()=>{const g=__game,o=[...g.tvs.on.values()][0];g.cam.dist=4.2;g.snapCam();g.placeCam(.1,true);g.render();g.render();return 1})()");await b.shot(SH+'/tv-game.png');}
await E("document.querySelector('#queue .q').dispatchEvent(new PointerEvent('pointerdown',{bubbles:true}));1");await run(3);
const off=JSON.parse(await E("JSON.stringify({busy:__game.doer.busy,on:__game.tvs.on.size})"));ok(!off.busy&&off.on===0,'tapping the icon stops it: up off the couch, TV off',JSON.stringify(off));
// the couch alone
await E("(()=>{const c=__game.couchSpots()[0];__game.goUse(c,'relax');return 1})()");await run(6);
const cs=JSON.parse(await E("JSON.stringify({sit:!!(__game.P.act&&__game.P.act.sit),q:__game.doer.list().map(j=>j.label)})"));ok(cs.sit,'sit on the couch: he sits until stopped',JSON.stringify(cs));
ok(!b.errors.length,"no errors",b.errors.slice(0,3).join(" / "));
await b.close();console.log(fails?'FAILED '+fails:'ALL PASS');process.exit(fails?1:0);
