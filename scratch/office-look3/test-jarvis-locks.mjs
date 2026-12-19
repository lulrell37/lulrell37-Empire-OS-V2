// node test-jarvis-locks.mjs : J.A.R.V.I.S. is a button, not a person (owner 2026-12-17); the lab's hologram table; door locks.
// q=low, small window.
import {launch,pageUrl} from './lib.mjs';
let fails=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fails++;};
const b=await launch({w:640,h:360,port:9507});const E=b.ev;const J=async js=>JSON.parse(await E(`JSON.stringify((()=>{const g=window.__game;${js}})())`));
try{
await b.open(pageUrl().replace(/\?.*$/,'')+'?q=low&t=10&capture=1&stream=1');
await E('window.__game.pause(true);1');
const r=await J(`return {ai:Object.keys(g.AI),btn:!!document.getElementById('bJarvis'),office:g.office.rooms.map(r=>r.pid)}`);
ok(!r.ai.includes('jarvis'),'no J.A.R.V.I.S. body walking the office ('+r.ai.join(',')+')');
ok(r.btn,'the J.A.R.V.I.S. button is on screen');
ok(r.office.includes('jarvis'),'his room stays (the machine room)');
await E(`document.getElementById('bJarvis').click();1`);
const pj=await J(`return g.pie.labels()`);ok(pj[0]==='🗣 Speak'&&pj.some(x=>/talked about/.test(x))&&pj.some(x=>/Updates/.test(x)),'his button opens his menu: '+pj.join(', '));await E(`window.__game.pie.pick('speak');1`);
const t=await J(`const el=[...document.querySelectorAll('div')].find(d=>/J\\.A\\.R\\.V\\.I\\.S\\./.test(d.textContent)&&d.querySelector('textarea,input'));return {open:!!el}`);
ok(t.open,'tapping it opens his chat box');
await E(`document.getElementById('bJarvis').click();1`);
const h=await J(`const t=g.holoTable();return {has:!!t,lab:!!(t&&t.lab&&t.lab.ico)}`);
ok(h.has&&h.lab,'the lab has a hologram table with its old wireframe until a hologram exists');
// locks
const l=await J(`const s=g.lifeRef().s;g.Locks.setDoor(s,'dion',true);let went=0;g.doorIn('dion',()=>{went=1});const dlg=document.getElementById('dlg');
  return {went,dlg:dlg.style.display,txt:dlg.textContent}`);
ok(l.went===0&&l.dlg==='block'&&/locked/i.test(l.txt)&&/Knock/.test(l.txt),"someone else's locked door: shut, with Knock");
const m=await J(`const s=g.lifeRef().s;document.getElementById('dlg').style.display='none';g.Locks.setDoor(s,'tarell',true);let went=0;g.doorIn('tarell',()=>{went=1});return {went,lk:g.Locks.doorLocked(s,'tarell')}`);
ok(m.went===1&&!m.lk,'his own locked door: his key opens it');
}catch(e){console.log('FAIL error',e.message);fails++;}
await b.close();console.log(fails?`${fails} FAILED`:'ALL PASS');process.exit(fails?1:0);
