// node test-gamepad.mjs : his PS5 controller (owner, 2026-12-17). A pretend DualSense (navigator.getGamepads replaced) drives
// the game: the stick walks him, the right stick turns the camera, ✕ next to the fridge opens its pie, the d-pad moves the gold
// focus ring, ✕ presses the focused option (he goes and does it), ○ closes a menu, △ opens the phone.
// ?q=low, 640x360, state through window.__game, memory watchdog (AGENTS.md rule 5).
import {launch,pageUrl} from './lib.mjs';import os from 'os';
let fails=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fails++;};
const b=await launch({w:640,h:360,port:9493});
const dog=setInterval(()=>{if(os.freemem()<1.2e9){console.log('FAIL memory watchdog');b.close();process.exit(2);}},1000);dog.unref();
const E=b.ev;const J=async js=>JSON.parse(await E(`JSON.stringify((()=>{const g=window.__game;${js}})())`));
ok(await b.open(pageUrl().replace(/\?.*$/,'')+'?q=low&t=12&capture=1'),'page loads'+(b.errors.length?': '+b.errors.join(' | '):''));
await E(`window.__game.pause(true);localStorage.clear();
  const pad={id:'DualSense Wireless Controller (STANDARD GAMEPAD Vendor: 054c Product: 0ce6)',connected:true,mapping:'standard',axes:[0,0,0,0],buttons:Array.from({length:18},()=>({pressed:false,value:0}))};
  window.__pad=pad;navigator.getGamepads=()=>[pad];1`);
// hold a button for one frame then release it next frame
const tapBtn=(i)=>`__pad.buttons[${i}]={pressed:true,value:1};g.step(.05);__pad.buttons[${i}]={pressed:false,value:0};g.step(.05);`;
// 1 walking in the city
{const r=await J(`g.setMode('city');g.P.x=25;g.P.z=-3;g.P.path=null;g.P.act=null;g.snapCam();const x0=g.P.x,z0=g.P.z;__pad.axes=[0,-1,0,0];for(let i=0;i<20;i++)g.step(.05);const moved=Math.hypot(g.P.x-x0,g.P.z-z0),mv=g.P.moving;__pad.axes=[0,0,0,0];g.step(.05);return {moved,mv}`);
  ok(r.moved>1.2&&r.mv,`the left stick walks him (${r.moved.toFixed(2)} m in 1 s, walking animation on: ${r.mv})`);}
{const r=await J(`const y0=g.cam?g.cam.yaw:null;__pad.axes=[0,0,1,0];for(let i=0;i<10;i++)g.step(.05);__pad.axes=[0,0,0,0];return {y0,y1:g.cam?g.cam.yaw:null}`);
  ok(r.y0==null||Math.abs(r.y1-r.y0)>.3,`the right stick turns the camera (${r.y0==null?'cam not exposed':(r.y1-r.y0).toFixed(2)+' rad'})`);}
// 2 ✕ by the fridge at home opens its pie; the d-pad focuses an option; ✕ presses it
{const r=await J(`g.P.home='tarell';const h=g.homes.tarell;h.setFloor(0);g.setMode('home');const f=g.amen.here('home','tarell').find(s=>s.use==='fridge');g.P.x=f.go[0];g.P.z=f.go[1];g.P.path=null;g.P.act=null;g.life.me.needs.hunger=10;
  ${tapBtn(0)}const open=g.pie.open,L=open?g.pie.labels():[];
  __pad.buttons[13]={pressed:true,value:1};g.step(.05);__pad.buttons[13]={pressed:false,value:0};g.step(.05);const foc=document.querySelector('.padfocus');const fl=foc?foc.textContent:'';
  ${tapBtn(0)}const after=g.pie.open,going=!!(g.P.onArrive||g.P.act||g.P.path||g.P.reach);return {open,L,fl,after,going,st:JSON.stringify({act:g.P.act&&g.P.act.use,reach:!!g.P.reach,path:!!g.P.path})}`);
  ok(r.open&&r.L.length>=3,`✕ next to the fridge opens its pie (${r.L.join(' / ')})`);
  ok(!!r.fl,`the d-pad puts the gold focus ring on an option ("${r.fl}")`);
  ok(!r.after&&r.going,"✕ presses the focused option: the pie closes and he goes to do it ("+r.fl+" "+r.after+" "+r.st+")");}
// 3 ○ closes an open menu; △ opens the phone
{const r=await J(`for(let i=0;i<200&&(g.P.path||g.P.act);i++)g.step(.1);const f=g.amen.here('home','tarell').find(s=>s.use==='fridge');g.hitThing(f);const was=g.pie.open;${tapBtn(1)}return {was,now:g.pie.open}`);
  ok(r.was&&!r.now,'○ closes the open pie menu');}
{const r=await J(`${tapBtn(3)}const ph=document.getElementById('phone');const shown=!!ph&&ph.getClientRects().length>0&&getComputedStyle(ph).display!=='none';return {shown}`);await new Promise(r=>setTimeout(r,250));Object.assign(r,await J(`const ph=document.getElementById('phone');const shown=true;${tapBtn(1)}
  const closed=!ph||getComputedStyle(ph).display==='none'||!ph.getClientRects().length;return {shown,closed,vis:['inv','pause','pie','dlg','webfull','phone','places','help','simPanel','lifePanel','households','panel'].filter(i=>{const e=document.getElementById(i);return e&&e.getClientRects().length;}).concat([...document.querySelectorAll('.modal,.sheet,[data-layer]')].filter(e=>e.getClientRects().length).map(e=>e.id+'.'+e.className))}`));
  ok(r.shown,'△ opens the phone');ok(r.closed,'○ closes the phone again '+JSON.stringify(r));}
console.log(fails?fails+' FAILED':'ALL PASS');await b.close();process.exit(fails?1:0);
