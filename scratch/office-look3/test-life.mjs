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
await E(`document.getElementById('bLife').click();1`);
let fam=await J(`return [...document.querySelectorAll('#simP .pc b')].map(e=>e.textContent)`);
ok(['Dion','Elisa','Dina','DeAndre','Dino','S.T.E.P.H.A.N.I.E.'].every(n=>fam.some(f=>f.includes(n))),'family tree shows Dion, Elisa, Dina, DeAndre, Dino, Stephanie: '+fam.join(', '));
ok(await J(`return document.querySelectorAll('#simP svg.lines path').length>=5&&document.querySelectorAll('#simP svg.lines line').length>=2`),'tree draws parent lines and marriage lines');
await shot('tree');
await E(`document.querySelector('#simP .pc[data-id="stephanie"]').click();1`);
const card=await J(`return document.querySelector('#simP .bd').textContent`);
ok(/Dion\s*stepdad/.test(card)&&/DeAndre\s*stepbrother/.test(card)&&/Elisa\s*mother/.test(card),'Stephanie\'s card: Dion stepdad, DeAndre stepbrother, Elisa mother');
for(const t of ['goals','job','street','hero','home','settings']){await E(`document.querySelector('#simP [data-t="${t}"]').click();1`);ok((await J(`return document.querySelector('#simP .bd').textContent.length`))>80,`${t} tab draws`);if(t==='settings'||t==='goals')await shot(t);}
await E(`document.querySelector('#simP [data-do="aging"][data-v="auto"]').click();1`);ok(await J('return g.sim.s.settings.aging')==='auto','aging switch: automatic');
await E(`document.querySelector('#simP [data-do="aging"][data-v="manual"]').click();1`);ok(await J('return g.sim.s.settings.aging')==='manual','aging switch: back to manual');
await E(`document.querySelector('#simP [data-t="job"]').click();document.querySelector('#simP [data-do="apply"][data-v="office"]').click();1`);ok(await J('return g.sim.job()&&g.sim.job().career')==='office','apply for a job from the panel');
await E(`document.querySelector('#simP [data-x]').click();1`);
// ---- Dion's house: his family lives there on their own bodies
await JA(`g.travel('dion');for(let i=0;i<80&&g.busy;i++){g.step(.1);await new Promise(r=>setTimeout(r,60));}return 1`);
await JA(`g.enterHome('dion');for(let i=0;i<40&&g.busy;i++){g.step(.1);await new Promise(r=>setTimeout(r,60));}return 1`);
await JA(`for(let i=0;i<60;i++){g.step(.1);await new Promise(r=>setTimeout(r,50));}return 1`);
const mem=await J(`return g.play.members.map(m=>({id:m.id,vis:m.fig.visible,body:!!m.body,missing:!!m.missing,scale:m.body?m.body.group.scale.x:0,inside:m.inside}))`);
console.log('  ',JSON.stringify(mem));
ok(await J('return g.P.mode')==='home'&&await J('return g.P.home')==='dion','inside Dion\'s house');
ok(mem.length===4&&mem.every(m=>m.body&&!m.missing),'Elisa, Dina, DeAndre, Dino all have photo-built bodies');
ok(mem.filter(m=>m.inside).every(m=>m.vis),'everyone at home is drawn');
const dino=mem.find(m=>m.id==='dino'),deandre=mem.find(m=>m.id==='deandre'),elisa=mem.find(m=>m.id==='elisa');
ok(dino.scale<deandre.scale&&deandre.scale<elisa.scale,'sized by life stage (child < teen < adult)');
ok(await J(`return g.play.pickables().length>=2`),'they can be tapped');
// the social menu on Elisa from Dion's own play: no romance with his stepdaughter's mother? she's his wife: social works
const opts=await J(`const m=g.play.members.find(x=>x.id==='elisa');g.talkToActor(m);for(let i=0;i<40;i++)g.step(.1);const d=document.getElementById('dlg');[...d.querySelectorAll('button')].find(b=>/Social/.test(b.textContent)).click();return [...d.querySelectorAll('button')].map(b=>b.textContent)`);
ok(opts.some(o=>/Chat/.test(o)),'tapping Elisa opens her social menu: '+opts.slice(0,6).join(' / '));
const kidOpts=await J(`const r=g.life.rel('dino');r.romance=90;r.friend=90;return g.play.socialExtra({id:'dino',name:'Dino'}).opts.map(o=>o.label)`);
ok(!kidOpts.some(o=>/date|Propose|intimate|baby/i.test(o)),'no romance options on a child, ever: '+kidOpts.join(', '));
ok(kidOpts.some(o=>/homework/i.test(o)),'raising options on a child (homework)');
await shot('dion-house');
await E(`document.getElementById('dlg').style.display='none';1`);
// ---- the car: parked in front of his house on open ground, drive it, park it (the spot is saved)
await JA(`g.travel('home');for(let i=0;i<80&&g.busy;i++){g.step(.1);await new Promise(r=>setTimeout(r,60));}return 1`);
const spot=await J(`const s=g.play.car.spot();return {...s,nav:g.world.nav.at(s.x,s.z),area:g.areaAt(s.x,s.z)}`);
ok(spot.nav&&spot.area==='suburbs','car parked on open ground in the suburbs '+JSON.stringify(spot));
const cr=await JA(`await g.play.car.enter();for(let i=0;i<10;i++)g.step(.05);const a={x:g.P.x,z:g.P.z};g.play.car.keys.arrowup=true;for(let i=0;i<60;i++){g.step(.05);}g.play.car.keys.arrowup=false;
  const vis=g.play.car.g.visible,hid=!g.figs[g.life.s.player].visible,mesh=(()=>{let n=0;g.play.car.g.traverse(o=>{if(o.isMesh)n++;});return n;})();return {driving:g.play.car.driving,moved:Math.hypot(g.P.x-a.x,g.P.z-a.z),vis,hid,mesh,onNav:g.world.nav.at(g.P.x,g.P.z)}`);
console.log('  ',JSON.stringify(cr));
ok(cr.driving&&cr.vis&&cr.mesh>20,'in the car: the real model is drawn ('+cr.mesh+' meshes)');
ok(cr.hid,'his figure is hidden while he drives');
ok(cr.moved>3&&cr.onNav,'driving moves the car along open ground ('+cr.moved.toFixed(1)+' m)');
await shot('driving');
const pk=await J(`g.play.car.park();g.step(.05);return {d:g.play.car.driving,p:g.sim.car().parked,shown:g.figs[g.life.s.player].visible}`);
ok(!pk.d&&pk.p&&pk.p.area==='suburbs'&&pk.shown,'park: spot saved, he steps out');
const wall=await J(`const c=g.play.car;c.driving=true;c.driveArea=c.area();c.x=g.P.x;c.z=g.P.z;let blocked=0;for(let k=0;k<200;k++){c.keys.arrowup=true;c.update(.05);if(c.speed===0)blocked++;}c.keys={};const r={stay:g.areaAt(c.x,c.z),nav:g.world.nav.at(c.x,c.z)};c.park();return r`);
ok(wall.stay==='suburbs'&&wall.nav,'driving flat out never leaves open ground or the area');
// typing in the phone while driving never steers the car
const typ=await JA(`await g.play.car.enter();const i=document.createElement('input');document.body.appendChild(i);i.focus();i.dispatchEvent(new KeyboardEvent('keydown',{key:'ArrowUp',bubbles:true}));i.dispatchEvent(new KeyboardEvent('keydown',{key:'w',bubbles:true}));const k={...g.play.car.keys};i.remove();window.dispatchEvent(new KeyboardEvent('keydown',{key:'ArrowUp'}));const k2=!!g.play.car.keys.arrowup;window.dispatchEvent(new Event('blur'));return {typed:!!(k.arrowup||k.w),plain:k2,afterBlur:!!g.play.car.keys.arrowup}`);
ok(!typ.typed&&typ.plain&&!typ.afterBlur,'keys typed into a text box don\'t steer; arrow keys do; leaving the window lets go '+JSON.stringify(typ));
// travelling while in the car: it stays parked where it stood, he is shown again where he went
const tv=await JA(`const c=g.play.car;c.keys.arrowup=true;for(let i=0;i<20;i++)g.step(.05);c.keys={};const at={x:c.x,z:c.z};g.travel('city');for(let i=0;i<120&&g.busy;i++){g.step(.1);await new Promise(r=>setTimeout(r,60));}for(let i=0;i<5;i++)g.step(.05);const p=g.sim.car().parked;return {driving:c.driving,p,d:p?Math.hypot(p.x-at.x,p.z-at.z):99,act:g.P.act,shown:g.figs[g.life.s.player].visible,pad:document.getElementById('drivePad').style.display,area:g.areaAt(g.P.x,g.P.z)}`);
ok(!tv.driving&&tv.p&&tv.p.area==='suburbs'&&tv.d<.5&&!tv.act&&tv.shown&&tv.pad==='none'&&tv.area==='city','travel while driving: car parked where it stood in the suburbs, he is shown in the city '+JSON.stringify({...tv,p:undefined}));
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
// ---- money rule
ok(JSON.stringify(await J('return g.life.s.money'))===JSON.stringify(money0),'his real pocket and bank never moved');
ok(b.errors.length===0,'no page errors '+b.errors.slice(0,3).join(' | '));
clearInterval(dog);b.close();console.log(fails?`${fails} FAILED`:'all passed');process.exit(fails?1:0);
