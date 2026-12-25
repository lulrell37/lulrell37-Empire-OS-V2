// node test-cake.mjs : aging is manual, like The Sims (owner, 2026-12-17: "im 25 a young adult, turn auto aging off, make it
// manually like sims when you make a cake and put candles on it you can age up"). He is a 25-year-old young adult; aging is
// manual; at Dion's stove "Bake a birthday cake" puts a modelled cake on the counter; its pie menu lights the candles, then a
// birthday for anyone in the household ages them up one stage; slices after. Light check: ?q=low, 640x360, watchdog.
import {launch,pageUrl} from './lib.mjs';import {execSync} from 'child_process';
let fails=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fails++;};
const PORT=9489,WATCH_MB=+process.env.WATCH_MB||3500,U=`[u]ser-data-dir=/tmp/chr-look3-${PORT}`;
const reap=()=>{try{execSync(`pkill -f '${U}' || true`);}catch{}};reap();process.on('exit',reap);
const b=await launch({w:640,h:360,port:PORT});
const dog=setInterval(()=>{try{const kb=execSync(`for p in $(pgrep -f ${U}); do awk '/^Pss:/{print $2}' /proc/$p/smaps_rollup 2>/dev/null; done | awk '{s+=$1} END {print s+0}'`).toString().trim()|0;
  if(kb/1024>WATCH_MB){console.log(`FAIL memory watchdog: ${kb/1024|0} MB`);b.close();process.exit(1);}}catch{}},1000);
const E=b.ev,J=async js=>JSON.parse(await E(`JSON.stringify((()=>{const g=window.__game;${js}})())`));
const JA=async js=>JSON.parse(await E(`(async()=>{const g=window.__game;return JSON.stringify(await (async()=>{${js}})());})()`));
const run=n=>`for(let i=0;i<${n};i++){g.step(.1);await new Promise(r=>setTimeout(r,15));}`;
try{
ok(await b.open(pageUrl()+'?q=low&capture=1&stream=1&t=12&still=1'),'page loads, no errors '+b.errors.slice(0,2).join(' | '));
await E('window.__game.pause(true);1');
const me=await J(`const s=g.sim;return {stage:s.person('tarell').stage,years:s.years('tarell'),aging:s.s.settings.aging}`);
ok(me.stage==='youngadult'&&me.years===25,'Mr. Burrus is a 25-year-old young adult '+JSON.stringify(me));
ok(me.aging==='manual','aging is manual (no clock aging)');
// play as Dion, at his house, bake the cake at the stove
await JA(`g.switchPlayer&&g.switchPlayer('dion');${run(40)}for(let k=0;k<600&&g.busy;k++){${run(1)}await new Promise(r=>setTimeout(r,120));}g.enterHome('dion');for(let k=0;k<200&&!(g.P.mode==='home'&&g.P.home==='dion');k++){${run(1)}}for(let k=0;k<60&&!g.interactables().some(i=>i.use==='stove');k++){${run(10)}}return 1`);
const st=await J(`const s=g.interactables().find(i=>i.use==='stove');return s?{x:s.x,z:s.z}:null`);
ok(!!st,"Dion's kitchen has a stove");
const acts=await J(`return g.amen&&true`);
await JA(`const s=g.interactables().find(i=>i.use==='stove');g.useFixture(s,'bakecake');${run(80)}return 1`);
const ck=await J(`const c=g.interactables().find(i=>i.k==='cake');return c?{x:c.x,z:c.z,box:c.box}:null`);
ok(!!ck,'baking leaves a cake on the counter you can tap '+JSON.stringify(ck));
const pieL=await JA(`g.hitThing(g.interactables().find(i=>i.k==='cake'),300,180);const L=g.pie.open?g.pie.labels():[];g.pie.close&&g.pie.close();return L`);
ok(pieL.some(l=>/Light the candles/.test(l)),'its pie menu: light the candles '+pieL.join(' / '));
await JA(`g.cakeDo('light');${run(20)}return 1`);
const pie2=await JA(`g.hitThing(g.interactables().find(i=>i.k==='cake'),300,180);const L=g.pie.open?g.pie.labels():[];g.pie.close&&g.pie.close();return L`);
ok(pie2.some(l=>/Dino's birthday/.test(l))&&pie2.some(l=>/your birthday/.test(l)),'lit: a birthday for Dion and each one in the household '+pie2.join(' / '));
const before=await J(`return g.sim.person('dino').stage`);
await JA(`g.cakeDo('bday:dino');${run(40)}return 1`);
const after=await J(`return {st:g.sim.person('dino').stage,lit:g.cake().c.lit,blown:g.cake().c.blown}`);
ok(before==='child'&&after.st==='teen'&&!after.lit&&after.blown,'Dino blows out the candles and ages up child → teen '+JSON.stringify(after));
await JA(`for(let k=0;k<6;k++){g.cakeDo('slice');${run(40)}}return 1`);
ok(await J(`return !g.cake()`),'six slices and the cake is gone');
ok(b.errors.length===0,'no page errors '+b.errors.slice(0,2).join(' | '));
}catch(e){ok(false,'test threw '+e.message);}
finally{clearInterval(dog);b.close();}
console.log(fails?fails+' FAILED':'ALL PASS');process.exit(fails?1:0);
