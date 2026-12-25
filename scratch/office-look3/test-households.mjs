// node test-households.mjs : households like The Sims (owner, 2026-12-17). The top bar's 🏠 Households button (it replaced "🔄 Play
// Dion") opens the Life panel on the Households tab: his household, Dion's (Dion, Joanne, Dina, Dino) and DeAndre's apartment
// (DeAndre, his girlfriend Payton, their baby Kasey); anyone old enough plays with ▶ Play; babies and toddlers can't be played;
// creating a character puts them in a household (a new one of their own, or an existing one). The family tree shows only the
// family of whoever is being played. Light check only (AGENTS.md rule 5): ?q=low, 640x360, state through window.__game, watchdog.
import {launch,pageUrl} from './lib.mjs';import {execSync} from 'child_process';
let fails=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fails++;};
const PORT=9483,WATCH_MB=+process.env.WATCH_MB||3500,U=`[u]ser-data-dir=/tmp/chr-look3-${PORT}`;
const reap=()=>{try{execSync(`pkill -f '${U}' || true`);}catch{}};reap();process.on('exit',reap);
const b=await launch({w:640,h:360,port:PORT});
const dog=setInterval(()=>{try{const kb=execSync(`for p in $(pgrep -f ${U}); do awk '/^Pss:/{print $2}' /proc/$p/smaps_rollup 2>/dev/null; done | awk '{s+=$1} END {print s+0}'`).toString().trim()|0;
  if(kb/1024>WATCH_MB){console.log(`FAIL memory watchdog: ${kb/1024|0} MB`);b.close();process.exit(1);}}catch{}},1000);
const E=b.ev,J=async js=>JSON.parse(await E(`JSON.stringify((()=>{const g=window.__game;${js}})())`));
const JA_=async js=>JSON.parse(await E(`(async()=>{const g=window.__game;return JSON.stringify(await (async()=>{${js}})());})()`));
const adv=(n,dt=.1)=>E(`(()=>{for(let i=0;i<${n};i++)window.__game.step(${dt});})()`);
const wait=ms=>new Promise(r=>setTimeout(r,ms));
try{
ok(await b.open(pageUrl()+'?q=low&capture=1&stream=1&t=12&still=1'),'page loads, no errors '+b.errors.slice(0,2).join(' | '));
await E('window.__game.pause(true);1');
// ---- the sim's households
const hs=await J(`return g.sim.households().map(h=>({id:h.id,name:h.name,m:h.members}))`);
console.log('  ',JSON.stringify(hs));
const H=id=>hs.find(h=>h.id===id)||{m:[]};
ok(['dion','elisa','dina','dino'].every(id=>H('dion').m.includes(id))&&!H('dion').m.includes('deandre'),"Dion's household: Dion, Joanne, Dina, Dino");
ok(['deandre','kiara','amara'].every(id=>H('apt_deandre').m.includes(id)),"DeAndre's household: DeAndre, Payton, baby Kasey");
ok(await J(`const s=g.sim;return s.person('deandre').stage==='youngadult'&&s.person('amara').stage==='baby'&&s.bondLabel('deandre','kiara')!==''`),'DeAndre is a young adult with a girlfriend; Kasey is a baby');
ok(await J(`const s=g.sim;return s.canPlay('elisa')&&s.canPlay('deandre')&&s.canPlay('amara')&&s.canPlay('stephanie')`),'everyone plays, whatever their age (2026-12-24)');
// ---- the button
const btn=await J(`return document.getElementById('bSwap')?document.getElementById('bSwap').textContent:([...document.querySelectorAll('#top button')].find(x=>/Households/.test(x.textContent))||{}).textContent||''`);
ok(/Households/.test(btn)&&!/Play Dion/.test(btn),'top bar says 🏠 Households, not "Play Dion": '+btn);
await E(`[...document.querySelectorAll('#top button')].find(x=>/Households/.test(x.textContent)).click();1`);
const tab=await J(`const p=document.getElementById('simP');return {open:p.style.display==='flex',on:(p.querySelector('[data-t].on')||{}).dataset.t,txt:p.querySelector('.bd').textContent}`);
ok(tab.open&&tab.on==='house','it opens the Life panel on Households');
ok(/The Burrus household/.test(tab.txt)&&/Dion's household/.test(tab.txt)&&/DeAndre's household/.test(tab.txt),'his, Dion\'s and DeAndre\'s households are listed');
ok(await J(`return !!document.querySelector('#simP [data-do=playas][data-v=amara]')&&!!document.querySelector('#simP [data-do=playas][data-v=elisa]')`),'▶ Play on Joanne and on baby Kasey');
// every member shows a picture of their own body (Sims-style household cards), built off screen as the panel opens
{let n=0;for(let k=0;k<90;k++){await E(`(async()=>{for(let i=0;i<3;i++){window.__game.step(.05);}await new Promise(r=>setTimeout(r,300));})()`);n=await J(`return document.querySelectorAll('#simP .por img').length`);if(n>=8)break;}
 const tot=await J(`return document.querySelectorAll('#simP .por').length`);
 ok(n>=tot-1&&n>=8,`household cards show each member's portrait (${n} of ${tot})`);
 if(process.env.SHOTS){await E(`document.getElementById('simP').scrollTop=0;1`);await b.shot('out/households-panel.png');}}
// ---- family tree of whoever is played: Mr. Burrus's tree has none of Dion's family
await E(`document.querySelector('#simP [data-t=family]').click();1`);
let tree=await J(`return [...document.querySelectorAll('#simP .pc')].map(e=>e.dataset.id)`);
console.log('   tree as Mr. Burrus:',tree.join(','));
ok(tree.includes('tarell')&&!['elisa','dina','dino','deandre'].some(id=>tree.includes(id)),"playing Mr. Burrus, the tree has none of Dion's family");
// ---- play as Joanne
await E(`document.querySelector('#simP [data-t=house]').click();document.querySelector('#simP [data-do=playas][data-v=elisa]').click();1`);
for(let i=0;i<40&&await J('return g.life.s.player')!=='elisa';i++){await adv(2);await wait(100);}
await adv(10);await wait(400);
const st=await J(`return {player:g.life.s.player,name:g.life.who.name,fig:!!g.figs.elisa,vis:g.figs.elisa&&g.figs.elisa.visible,npc:g.sim.household().includes('elisa'),needs:!!g.life.me.needs}`);
console.log('  ',JSON.stringify(st));
ok(st.player==='elisa'&&/Joanne/.test(st.name),'now playing Joanne');
ok(st.fig&&st.needs,'Joanne has her own body and needs while played');
ok(!st.npc,'the life sim no longer draws Joanne as a household extra while she is played');
await E(`document.getElementById('bLife').click();document.querySelector('#simP [data-t=family]').click();1`);
tree=await J(`return [...document.querySelectorAll('#simP .pc')].map(e=>e.dataset.id)`);
console.log('   tree as Joanne:',tree.join(','));
ok(['elisa','dion','dino'].every(id=>tree.includes(id))&&!tree.includes('tarell'),"playing Joanne, the tree is Dion's family, without Mr. Burrus");
// ---- create a character in a new household
await E(`{const p=document.getElementById('simP');p.querySelector('[data-t=house]').click();}1`);
await E(`{const p=document.getElementById('simP');p.querySelector('#cc_n').value='Marcus Reed';p.querySelector('#cc_g').value='m';p.querySelector('#cc_s').value='adult';p.querySelector('#cc_h').value='new';p.querySelector('#cc_hn').value='The Reed household';p.querySelector('[data-do=create]').click();}1`);
const made=await J(`const s=g.sim,p=Object.values(s.s.people).find(x=>x.name==='Marcus Reed');return p?{id:p.id,home:p.home,hh:s.householdName(p.home),play:s.canPlay(p.id)}:null`);
console.log('  ',JSON.stringify(made));
ok(made&&made.hh==='The Reed household'&&made.play,'a created character gets his own household and can be played');
ok(await J(`return /The Reed household/.test(document.querySelector('#simP .bd').textContent)`),'the new household shows in the list');
// ---- playing the created man: a real man's body (Create-A-SIM on DeAndre's photo body), never a block figure
await E(`window.__game.switchPlayer('${made&&made.id}');1`);
let body=null;for(let i=0;i<120;i++){await adv(1);await wait(150);body=await J(`const f=g.figs['${made&&made.id}'];if(!f)return null;const b=f.userData.rigged;let mesh=0,block=0;f.traverse(o=>{if(o.isSkinnedMesh)mesh++;else if(o.isMesh&&o.visible&&!o.isSprite)block++;});return b?{base:b.spec&&b.spec.base,mesh,block,player:g.life.s.player}:null`);if(body)break;}
console.log('  ',JSON.stringify(body));
ok(body&&body.player===(made&&made.id),'now playing the created character');
ok(body&&body.base==='deandre'&&body.mesh>0,"he has a real body built on a man's photo body");
ok(body&&body.block===0,'no block or cylinder pieces on him');
ok(await J(`const k=g.sim.person('kiara');return !!k&&!k.body`),'Payton has no photo body (she gets a Create-A-SIM one: sim.js lookSpec)');
// ---- back to Mr. Burrus
await E(`window.__game.switchPlayer('tarell');1`);
for(let i=0;i<250&&await J("return g.life.s.player!=='tarell'||g.busy");i++){await adv(2);await wait(100);}
await adv(10);await wait(300);
console.log('  ',JSON.stringify(await J(`return {pl:g.life.s.player,vis:g.figs.elisa.visible,hh:g.sim.household(),me:g.sim.me}`)));
ok(await J(`return g.life.s.player==='tarell'&&!g.figs.elisa.visible&&g.sim.household().includes('elisa')`),'back as Mr. Burrus; Joanne is the household\'s again');
// ---- the Home button at home walks him to the front door (a comment once swallowed this line)
await JA_(`g.enterHome('tarell');for(let i=0;i<300&&(g.P.mode!=='home'||g.busy);i++){g.step(.1);await new Promise(r=>setTimeout(r,60));}return 1`);
const atHome=await J(`return g.P.mode`);
await E(`document.getElementById('bHome').click();1`);
const walk=await J(`return {mode:g.P.mode,path:!!(g.P.path&&g.P.path.length),arrive:!!g.P.onArrive}`);
ok(atHome==='home'&&walk.path&&walk.arrive,'at home, 🏠 Home walks to the front door '+JSON.stringify(walk));
ok(b.errors.length===0,'no page errors '+b.errors.slice(0,3).join(' | '));
}catch(e){ok(false,'test crashed: '+(e&&e.stack||e));}
clearInterval(dog);b.close();console.log(fails?`${fails} FAILED`:'ALL PASS');process.exit(fails?1:0);
