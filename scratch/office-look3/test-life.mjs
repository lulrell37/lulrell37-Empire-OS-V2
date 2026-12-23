// node test-life.mjs : the life sim in the real game (owner, 2026-12-13): the Life panel and its tabs, the family tree with Dion's
// canon family, Elisa / Dina / DeAndre / Dino living in Dion's house on their photo-built bodies (scaled by stage), the social menu's
// relationship path, Batman patrol markers, the money rule. Light check only (AGENTS.md rule 5): ?q=low, 640x360, state through
// window.__game, memory watchdog. SHOTS=1 saves small screenshots to out/.
import {launch,pageUrl} from './lib.mjs';import fs from 'fs';import {execSync} from 'child_process';
let fails=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fails++;};
const PORT=9481,WATCH_MB=+process.env.WATCH_MB||3500,U=`[u]ser-data-dir=/tmp/chr-look3-${PORT}`;
const reap=()=>{try{execSync(`pkill -f '${U}' || true`);}catch{}};reap();process.on('exit',reap);
const b=await launch({w:640,h:360,port:PORT});
const dog=setInterval(()=>{try{const kb=execSync(`for p in $(pgrep -f ${U}); do awk '/^Pss:/{print $2}' /proc/$p/smaps_rollup 2>/dev/null; done | awk '{s+=$1} END {print s+0}'`).toString().trim()|0;
  if(kb/1024>WATCH_MB){console.log(`FAIL memory watchdog: ${kb/1024|0} MB`);b.close();process.exit(1);}}catch{}},1000);
const E=b.ev,J=async js=>JSON.parse(await E(`JSON.stringify((()=>{const g=window.__game;${js}})())`)),JA=async js=>JSON.parse(await E(`(async()=>{const g=window.__game;return JSON.stringify(await (async()=>{${js}})());})()`));
const adv=(n,dt=.1)=>E(`(()=>{for(let i=0;i<${n};i++)window.__game.step(${dt});})()`);
const shot=async n=>{if(!process.env.SHOTS)return;fs.mkdirSync('out',{recursive:true});await E('window.__game.render(.016,true);1');await b.shot(`out/life-${n}.png`);};
ok(await b.open(pageUrl()+'?q=low&capture=1&stream=1&t=12&still=1'),'page loads, no errors '+b.errors.slice(0,2).join(' | '));
await E('window.__game.pause(true);1');
const money0=await J('return g.life.s.money');
// ---- the panel
ok(await J(`return !!document.getElementById('bLife')`),'⭐ Life button in the top bar');
// the tree shows only the family of whoever is being played (owner, 2026-12-17): Mr. Burrus has none of Dion's family in his
await E(`document.getElementById('bLife').click();document.querySelector('#simP [data-t="family"]').click();1`);
const famMe=await J(`return [...document.querySelectorAll('#simP .pc')].map(e=>e.dataset.id)`);
ok(famMe.includes('tarell')&&!['dion','elisa','dina','dino'].some(id=>famMe.includes(id)),"playing Mr. Burrus, the tree has none of Dion's family: "+famMe.join(','));
await JA(`g.switchPlayer('dion');for(let i=0;i<60&&g.life.s.player!=='dion';i++){g.step(.1);await new Promise(r=>setTimeout(r,60));}return 1`);
await E(`document.getElementById('bLife').click();document.querySelector('#simP [data-t="family"]').click();1`);
let fam=await J(`return [...document.querySelectorAll('#simP .pc b')].map(e=>e.textContent)`);
ok(['Dion','Elisa','Dina','DeAndre','Dino','S.T.E.P.H.A.N.I.E.'].every(n=>fam.some(f=>f.includes(n))),'playing Dion, the tree shows Dion, Elisa, Dina, DeAndre, Dino, Stephanie: '+fam.join(', '));
ok(await J(`return document.querySelectorAll('#simP svg.lines path').length>=5&&document.querySelectorAll('#simP svg.lines line').length>=2`),'tree draws parent lines and marriage lines');
await shot('tree');
await E(`document.querySelector('#simP .pc[data-id="stephanie"]').click();1`);
const card=await J(`return document.querySelector('#simP .bd').textContent`);
ok(/Dion\s*stepdad/.test(card)&&/DeAndre\s*stepbrother/.test(card)&&/Elisa\s*mother/.test(card),'Stephanie\'s card: Dion stepdad, DeAndre stepbrother, Elisa mother');
for(const t of ['goals','job','street','hero','home','settings']){await E(`document.querySelector('#simP [data-t="${t}"]').click();1`);ok((await J(`return document.querySelector('#simP .bd').textContent.length`))>80,`${t} tab draws`);if(t==='settings'||t==='goals')await shot(t);}
await E(`document.querySelector('#simP [data-do="aging"][data-v="auto"]').click();1`);ok(await J('return g.sim.s.settings.aging')==='auto','aging switch: automatic');
await E(`document.querySelector('#simP [data-do="aging"][data-v="manual"]').click();1`);ok(await J('return g.sim.s.settings.aging')==='manual','aging switch: back to manual');
await E(`document.querySelector('#simP [data-x]').click();1`);
await JA(`g.switchPlayer('tarell');for(let i=0;i<60&&g.life.s.player!=='tarell';i++){g.step(.1);await new Promise(r=>setTimeout(r,60));}return 1`);
await E(`document.getElementById('bLife').click();1`);
await E(`document.querySelector('#simP [data-t="job"]').click();document.querySelector('#simP [data-do="apply"][data-v="office"]').click();1`);ok(await J('return g.sim.job()&&g.sim.job().career')==='office','apply for a job from the panel');
await E(`document.querySelector('#simP [data-x]').click();1`);
// ---- Dion's house: his family lives there on their own bodies
await JA(`g.travel('dion');for(let i=0;i<80&&g.busy;i++){g.step(.1);await new Promise(r=>setTimeout(r,60));}return 1`);
await JA(`g.enterHome('dion');for(let i=0;i<40&&g.busy;i++){g.step(.1);await new Promise(r=>setTimeout(r,60));}return 1`);
await JA(`for(let i=0;i<60;i++){g.step(.1);await new Promise(r=>setTimeout(r,50));}return 1`);
const mem=await J(`return g.play.members.map(m=>({id:m.id,vis:m.fig.visible,body:!!m.body,missing:!!m.missing,fl:m.fl||0,top:g.homeById('dion').viewFloor,scale:m.body?m.body.group.scale.x:0,inside:m.inside}))`);
console.log('  ',JSON.stringify(mem));
ok(await J('return g.P.mode')==='home'&&await J('return g.P.home')==='dion','inside Dion\'s house');
// canon 2 (owner, 2026-12-17): DeAndre is a young adult living in his own apartment with Kiara and their baby, so Dion's house is
// Elisa, Dina and Dino now (DeAndre's household is checked where the apartment is built)
ok(mem.length===3&&['elisa','dina','dino'].every(id=>mem.some(m=>m.id===id))&&mem.every(m=>m.body&&!m.missing),'Elisa, Dina, Dino live in Dion\'s house, all on photo-built bodies');
ok(!mem.some(m=>m.id==='deandre'),'DeAndre has moved out of Dion\'s house');
ok(mem.filter(m=>m.inside).every(m=>m.vis===(m.fl===m.top)),'everyone at home is drawn on their own floor');
const dino=mem.find(m=>m.id==='dino'),elisa=mem.find(m=>m.id==='elisa');
ok(dino.scale<elisa.scale,'sized by life stage (child < adult)');
ok(await J(`const f=g.homeById('dion').viewFloor;for(const m of g.play.members)if(m.home==='dion')m.fl=f;g.step(.05);const on=new Set(g.play.pickables().map(q=>q.p&&q.p.id));return ['elisa','dina','dino'].every(i=>on.has(i))`),'they can be tapped (all brought to the floor he is on)');
// the social menu on Elisa from Dion's own play: no romance with his stepdaughter's mother? she's his wife: social works
const opts=await J(`const m=g.play.members.find(x=>x.id==='elisa');g.talkToActor(m);for(let i=0;i<40;i++)g.step(.1);const d=document.getElementById('dlg');[...d.querySelectorAll('button')].find(b=>/Social/.test(b.textContent)).click();for(let i=0;i<3;i++)g.step(.1);if(!g.pie.open)return [...d.querySelectorAll('button')].map(b=>b.textContent);const groups=g.pie.labels();g.pie.pick('friendly');const L=groups.concat(g.pie.labels());g.pie.onClose=null;g.pie.close();return L`);   // the Social… button opens the people pie menu (job #446)
ok(opts.some(o=>/Chat/.test(o)),'tapping Elisa opens her social menu: '+opts.slice(0,6).join(' / '));
const kidOpts=await J(`const r=g.life.rel('dino');r.romance=90;r.friend=90;return g.play.socialExtra({id:'dino',name:'Dino'}).opts.map(o=>o.label)`);
ok(!kidOpts.some(o=>/date|Propose|intimate|baby/i.test(o)),'no romance options on a child, ever: '+kidOpts.join(', '));
ok(kidOpts.some(o=>/homework/i.test(o)),'raising options on a child (homework)');
await shot('dion-house');
await E(`document.getElementById('dlg').style.display='none';1`);
// ---- the car: parked in front of his penthouse tower (downtown) on open ground, drive it, park it (the spot is saved)
await JA(`g.travel('home');for(let i=0;i<80&&g.busy;i++){g.step(.1);await new Promise(r=>setTimeout(r,60));}return 1`);
const spot=await J(`const s=g.play.car.spot();return {...s,nav:g.world.nav.at(s.x,s.z),area:g.areaAt(s.x,s.z)}`);
ok(spot.nav&&spot.area==='city','car parked on open ground downtown in front of his tower '+JSON.stringify(spot));
// one car since 2026-12-18 (owner: "unify the cars"): the life sim's car is the one drive.js drives (g.drive)
const cr=await JA(`const ok=g.play.car.enter();for(let i=0;i<40&&!g.play.car.g.visible;i++){g.step(.05);await new Promise(r=>setTimeout(r,150));}
  for(let i=0;i<60;i++){let n=0;g.play.car.g.traverse(o=>{if(o.isMesh)n++;});if(n>20)break;g.step(.02);await new Promise(r=>setTimeout(r,150));}
  const a={x:g.P.x,z:g.P.z};g.drive.keys.w=true;for(let i=0;i<60;i++){g.step(.05);}g.drive.keys.w=false;
  const vis=g.play.car.g.visible,hid=!g.figs[g.life.s.player].visible,mesh=(()=>{let n=0;g.play.car.g.traverse(o=>{if(o.isMesh)n++;});return n;})();
  return {ok,driving:g.play.car.driving,same:g.drive.driving,moved:Math.hypot(g.P.x-a.x,g.P.z-a.z),vis,hid,mesh,onNav:g.world.nav.at(g.P.x,g.P.z),others:document.getElementById('lifeCarPad')}`);
console.log('  ',JSON.stringify(cr));
ok(cr.driving&&cr.same&&cr.vis&&cr.mesh>20,'in the car (one car: the life sim\'s car is drive.js\'s): the real model is drawn ('+cr.mesh+' meshes)');
ok(cr.hid,'his figure is hidden while he drives');
ok(cr.moved>3&&cr.onNav,'driving moves the car along open ground ('+cr.moved.toFixed(1)+' m)');
ok(cr.others===null,'no second car control pad (the old life-sim car is gone)');
await shot('driving');
const pk=await J(`g.play.car.park();g.step(.05);return {d:g.play.car.driving,p:g.sim.car().parked,shown:g.figs[g.life.s.player].visible}`);
ok(!pk.d&&pk.p&&pk.p.area==='city'&&pk.shown,'park: spot saved in the sim\'s car record, he steps out');
const wall=await JA(`g.play.car.enter();let off=0;g.drive.keys.w=true;for(let k=0;k<200;k++){g.step(.05);if(g.drive.car&&(!g.world.nav.at(g.drive.car.x,g.drive.car.z)||g.areaAt(g.drive.car.x,g.drive.car.z)!=='city'))off++;}g.drive.keys={};const r={off,stay:g.areaAt(g.P.x,g.P.z)};g.play.car.park();return r`);
ok(wall.off===0&&wall.stay==='city','driving flat out never leaves open ground or the area '+JSON.stringify(wall));
// typing in the phone while driving never steers the car
const typ=await JA(`g.play.car.enter();const i=document.createElement('input');document.body.appendChild(i);i.focus();i.dispatchEvent(new KeyboardEvent('keydown',{key:'ArrowUp',bubbles:true}));i.dispatchEvent(new KeyboardEvent('keydown',{key:'w',bubbles:true}));const k={...g.drive.keys};i.remove();window.dispatchEvent(new KeyboardEvent('keydown',{key:'ArrowUp'}));const k2=!!g.drive.keys.arrowup;window.dispatchEvent(new Event('blur'));return {typed:!!(k.arrowup||k.w),plain:k2,afterBlur:!!g.drive.keys.arrowup}`);
ok(!typ.typed&&typ.plain&&!typ.afterBlur,'keys typed into a text box don\'t steer; arrow keys do; leaving the window lets go '+JSON.stringify(typ));
// travelling while in the car: it stays parked where it stood, he is shown again where he went
const tv=await JA(`const c=g.drive;c.keys.w=true;for(let i=0;i<20;i++)g.step(.05);c.keys={};const at={x:c.car.x,z:c.car.z};g.travel('city');for(let i=0;i<500&&(g.busy||c.driving);i++){g.step(.1);await new Promise(r=>setTimeout(r,60));}for(let i=0;i<5;i++)g.step(.05);const p=g.sim.car().parked;return {driving:c.driving,p,d:p?Math.hypot(p.x-at.x,p.z-at.z):99,lane:!!(p&&c.h.inLane&&c.h.inLane(p.x,p.z)),was:!!(c.h.inLane&&c.h.inLane(at.x,at.z)),act:g.P.act,shown:g.figs[g.life.s.player].visible,pad:document.getElementById('drivePad').style.display,area:g.areaAt(g.P.x,g.P.z)}`);
ok(!tv.driving&&tv.p&&tv.p.area==='city'&&(!tv.lane&&tv.d<(tv.was?12.5:4)||tv.lane&&tv.was&&tv.d<.5)&&!tv.act&&tv.shown&&tv.pad==='none'&&tv.area==='city','travel while driving: car parked where it stood (or pulled in to the kerb beside it when it was in a driving lane), he is shown where he went '+JSON.stringify({...tv,p:undefined}));
await JA(`g.travel('suburbs');for(let i=0;i<120&&g.busy;i++){g.step(.1);await new Promise(r=>setTimeout(r,60));}return 1`);
// another device's save is joined in, not overwritten: a person made there is kept, this device's newer job stays
const mg=await J(`const o=JSON.parse(JSON.stringify(g.sim.s));o.lastTick=1;o.people['npc:Elsewhere']={id:'npc:Elsewhere',name:'Elsewhere',gender:'female',stage:'adult',born:1,parents:[]};delete o.jobs[g.life.s.player];g.life.joinOthers({sim:o});return {kept:!!g.sim.person('npc:Elsewhere'),job:!!g.sim.job(),same:g.sim.s===g.life.s.sim}`);
ok(mg.kept&&mg.job&&mg.same,'another device\'s life is joined in, not overwritten '+JSON.stringify(mg));
// ---- romance path from the social menu (a city person)
const rom=await J(`const L=g.life,r=L.rel('npc:Test');r.friend=40;r.romance=40;return g.play.socialExtra({id:'npc:Test',name:'Test',gender:'female'}).opts.map(o=>o.label)`);
ok(rom.some(o=>/date/i.test(o)),'romance step offered once there is a spark: '+rom.join(', '));
// ---- Batman patrol markers
await JA(`g.travel('city');for(let i=0;i<80&&g.busy;i++){g.step(.1);await new Promise(r=>setTimeout(r,60));}return 1`);
const pt=await J(`const r=g.sim.startPatrol(22);g.play.setPatrol(r.crimes);return {ok:r.ok,n:g.play.crimeMarks.length,inCity:g.play.crimeMarks.every(m=>g.areaAt(m.x,m.z)==='city'&&g.world.nav.at(m.x,m.z))}`);
ok(pt.ok&&pt.n>=2&&pt.inCity,'patrol: crime markers on walkable ground in the city ('+pt.n+')');
const st=await JA(`const m=g.play.crimeMarks[0];g.P.x=m.x;g.P.z=m.z;for(let i=0;i<40;i++){g.step(.1);await new Promise(r=>setTimeout(r,30));}return {left:g.play.crimeMarks.length,stops:g.sim.heroOf().stops+(g.sim.s.log.slice(-1)[0]||{}).text}`);
ok(st.left===pt.n-1,'walking up to a marker resolves the crime: '+st.stops);
await shot('patrol');
// ---- Batman walks with him on the patrol, keeps up when he moves, and goes home when it ends
const bm=await JA(`const P=g.P;for(let i=0;i<10;i++)g.step(.1);const b=g.play.bat;const d0=b?Math.hypot(b.x-P.x,b.z-P.z):99;
  const n=g.world.nav.nearest(P.x+12,P.z,6)||[P.x,P.z];g.walkTo(n[0],n[1],null,.5);for(let i=0;i<60;i++){g.step(.1);await new Promise(r=>setTimeout(r,20));}
  const d1=Math.hypot(b.x-P.x,b.z-P.z),onNav=g.world.nav.at(b.x,b.z),vis=b.fig.visible;let mesh=0;b.fig.traverse(o=>{if(o.isMesh)mesh++;});
  return {d0,d1,onNav,vis,mesh,label:b.fig.name}`);
console.log('  ',JSON.stringify(bm));
ok(bm.vis&&bm.d0<3&&bm.d1<4&&bm.onNav,'Batman walks beside him on patrol and keeps up');
ok(bm.mesh>10,'Batman is the Wayne Manor Batman (cowl, cape, bat) with '+bm.mesh+' meshes');
await shot('batman');
// ---- signs in the city: every workplace and street spot, on walkable ground in its own area
const sg=await J(`return g.play.spots.map(s=>({id:s.id,area:s.area,ok:g.world.nav.at(s.x,s.z)&&g.areaAt(s.x,s.z)===s.area,vis:s.g.visible,x:s.x,z:s.z}))`);
ok(sg.length===12&&sg.every(s=>s.ok),'12 signs (6 workplaces, 6 street spots) on walkable ground in their areas: '+sg.filter(s=>!s.ok).map(s=>s.id).join(','));
ok(sg.filter(s=>s.area==='city').every(s=>s.vis)&&sg.filter(s=>s.area!=='city').every(s=>!s.vis),'only the signs of the area he is in show');
{const fs=[];for(const a of sg)for(const b2 of sg)if(a!==b2&&Math.hypot(a.x-b2.x,a.z-b2.z)<6)fs.push(a.id+'~'+b2.id);ok(!fs.length,'signs are apart from each other '+fs.join(' '));}
// tap the coffee bar sign: walk there, apply, then (on shift) work the shift: game cash only
const ws=await JA(`let again=0;g.sim.endPatrol();g.sky.auto=false;g.sky.set(10);const sp=g.play.spots.find(s=>s.id==='work:barista');g.play.tap({k:'spot',p:sp});
  for(let i=0;i<900&&document.getElementById('dlg').style.display!=='block';i++){g.step(.1);if(i%80===79&&!(g.P.path&&g.P.path.length)){again++;g.play.tap({k:'spot',p:sp});}await new Promise(r=>setTimeout(r,15));}
  const d=document.getElementById('dlg'),btn=t=>[...d.querySelectorAll('button')].find(b=>t.test(b.textContent));const open=d.style.display==='block',who=d.querySelector('.who').textContent,near=Math.hypot(g.P.x-sp.x,g.P.z-sp.z);
  if(!btn(/Apply here/))return {stuck:true,open,who,near,text:d.innerText.slice(0,160),path:g.P.path&&g.P.path.length,mode:g.P.mode,x:g.P.x,z:g.P.z,act:g.P.act,busy:g.busy};
  btn(/Apply here/).click();const job=g.sim.job().career;const c0=g.sim.cash();const w=btn(/Start your shift/);if(w)w.click();for(let i=0;i<60;i++){g.step(.1);await new Promise(r=>setTimeout(r,20));}
  return {open,who,near,job,paid:g.sim.cash()-c0,closed:d.style.display!=='block'}`);
console.log('  ',JSON.stringify(ws));
ok(ws.open&&/Coffee/.test(ws.who)&&ws.near<4,'tapping the coffee bar sign walks there and opens its menu');
ok(ws.job==='barista'&&ws.paid>0&&ws.closed,'apply at the sign, then start the shift there: paid $'+ws.paid+' Empire City dollars');
// a street spot: the jobs that fit it (the busy sidewalk: pickpocketing), done from the sign
const ss=await JA(`const sp=g.play.spots.find(s=>s.id==='street:plaza');g.P.x=sp.x;g.P.z=sp.z+1;g.play.tap({k:'spot',p:sp});const d=document.getElementById('dlg');
  const labels=[...d.querySelectorAll('button')].map(b=>b.textContent);const s0=g.sim.street().jobs;[...d.querySelectorAll('button')].find(b=>/Steal/.test(b.textContent)).click();for(let i=0;i<40;i++){g.step(.1);await new Promise(r=>setTimeout(r,20));}
  return {labels,did:g.sim.street().jobs-s0}`);
ok(ss.labels.some(l=>/Steal/.test(l))&&!ss.labels.some(l=>/Sell|heist|Rob/i.test(l))&&ss.did===1,'the busy sidewalk offers only pickpocketing, and it runs from the sign: '+ss.labels.join(' / '));
await E(`document.getElementById('dlg').style.display='none';window.__game.sim.street().jailUntil=0;1`);
// a real tap on the sign (screen point) opens it too
const tp=await JA(`const sp=g.play.spots.find(s=>s.id==='street:corner');g.P.x=sp.x;g.P.z=sp.z+5;g.P.path=null;g.snapCam();for(let i=0;i<5;i++)g.step(.05);g.render(.016,true);const p=g.project(sp.x,2.2,sp.z);
  g.tap(p.x,p.y);for(let i=0;i<120&&document.getElementById('dlg').style.display!=='block';i++){g.step(.1);await new Promise(r=>setTimeout(r,15));}const d=document.getElementById('dlg');const r={open:d.style.display==='block',who:d.querySelector('.who')&&d.querySelector('.who').textContent};d.style.display='none';return r;`);
ok(tp.open&&/CORNER/.test(tp.who),'tapping a sign on screen opens it: '+tp.who);
// ---- a baby born at home: a bassinet in his house; aged up to a toddler: a rigged body with a child's bigger head
const kid=await JA(`const r=g.sim.newKid([g.life.s.player],'Ava','f','test');g.enterHome(g.life.s.player==='dion'?'dion':'tarell');for(let i=0;i<40&&g.busy;i++){g.step(.1);await new Promise(r=>setTimeout(r,60));}
  for(let i=0;i<20;i++)g.step(.1);const m=g.play.members.find(x=>x.id===r.id);let bass=false;m&&m.fig.traverse(o=>{if(o.name==='bassinet')bass=true;});
  const pk=g.play.pickables().some(p=>p.p===m);const raise=g.play.socialExtra({id:r.id,name:'Ava'}).opts.map(o=>o.label);return {id:r.id,kind:m&&m.kind,vis:m&&m.fig.visible,bass,pk,raise,home:g.P.home}`);
console.log('  ',JSON.stringify(kid));
ok(kid.kind==='baby'&&kid.vis&&kid.bass&&kid.pk,'a new baby shows in a bassinet at home and can be tapped');
ok(kid.raise.some(o=>/Feed/.test(o))&&kid.raise.some(o=>/Cuddle/.test(o)),'raising a baby from the social menu: '+kid.raise.join(', '));
await shot('baby');
const tod=await JA(`g.sim.ageUp('${kid.id}');for(let i=0;i<30;i++){g.step(.1);await new Promise(r=>setTimeout(r,80));}const m=g.play.members.find(x=>x.id==='${kid.id}');
  for(let i=0;i<100&&!(m&&m.body);i++){g.step(.1);await new Promise(r=>setTimeout(r,80));}g.step(.1);let head=null;m&&m.body&&m.body.active.root.traverse(o=>{if(o.isBone&&o.name==='Head')head=o.scale.x;});
  return {kind:m&&m.kind,body:!!(m&&m.body),scale:m&&m.body&&m.body.group.scale.x,head,stage:g.sim.person('${kid.id}').stage}`);
console.log('  ',JSON.stringify(tod));
ok(tod.stage==='toddler'&&tod.kind==='body'&&tod.body&&tod.scale<.6&&tod.head>1.2,'aged up: a toddler on a photo-built body, small, with a bigger head');
await shot('toddler');
// ---- pregnancy shows: Elisa expecting in Dion's house has a bump in her top's own material
const pg=await JA(`g.leaveHome&&g.leaveHome();g.sim.s.pregnancies.push({mother:'elisa',father:'dion',start:Date.now()-864e5,due:Date.now()+864e5,ready:false});g.travel('dion');for(let i=0;i<80&&g.busy;i++){g.step(.1);await new Promise(r=>setTimeout(r,60));}
  g.enterHome('dion');for(let i=0;i<40&&g.busy;i++){g.step(.1);await new Promise(r=>setTimeout(r,60));}const m=g.play.members.find(x=>x.id==='elisa');m.fl=g.homeById('dion').viewFloor;g.P.x=m.x;g.P.z=m.z+2;for(let i=0;i<20;i++){g.step(.1);await new Promise(r=>setTimeout(r,40));}
  let bump=null,hb=null;m.body.active.root.traverse(o=>{if(o.name==='pregnancy-bump')bump={vis:o.visible,r:o.scale.x,mat:o.material.name};});const dm=g.play.members.find(x=>x.id==='dina');dm.body.active.root.traverse(o=>{if(o.name==='pregnancy-bump'&&o.visible)hb=1;});
  return {bump,dinaBump:hb}`);
console.log('  ',JSON.stringify(pg));
ok(pg.bump&&pg.bump.vis&&pg.bump.r>.1,'a pregnancy shows as a bump on her body ('+(pg.bump&&pg.bump.mat)+')');
ok(!pg.dinaBump,'no bump on anyone not expecting');
await shot('pregnant');
// ---- money rule
ok(JSON.stringify(await J('return g.life.s.money'))===JSON.stringify(money0),'his real pocket and bank never moved');
ok(b.errors.length===0,'no page errors '+b.errors.slice(0,3).join(' | '));
clearInterval(dog);b.close();console.log(fails?`${fails} FAILED`:'all passed');process.exit(fails?1:0);
