// node test-sims-world.mjs : Create-A-Empire SIM in the real game (worker #468). Loads the built one-file city
// streamed city
// and checks through window.__game, no screenshots: phone app -> creator -> shape -> Save + place -> reload the page -> the
// sim comes back from the save, draws full detail up close and the light copy far away, and is gone in another area.
import {launch,pageUrl} from './lib.mjs';import path from 'path';import os from 'os';
let fails=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fails++;};
const dog=setInterval(()=>{if(os.freemem()<1.5e9){console.log('FAIL memory watchdog: under 1.5 GB free, stopping');try{b.close();}catch{}process.exit(2);}},1000);
const b=await launch({w:640,h:360,port:9485});const E=b.ev;
const J=async js=>JSON.parse(await E(`(async()=>JSON.stringify(await (async()=>{const g=window.__game;const wait=async(f,ms=60000)=>{const t=Date.now();while(!f()&&Date.now()-t<ms)await new Promise(r=>setTimeout(r,100));return f();};${js}})()))()`));
const page=pageUrl()+'?q=low&t=13&capture=1&stream=1&people=4';
try{
ok(await b.open(page),'page loads at ?q=low, no errors '+b.errors.join(' | '));
await J(`await wait(()=>g&&g.creator);g.pause(true);localStorage.clear();return 1`);
// ---- the phone's Create-A-Sim app opens the creator
let r=await J(`g.setMode('city');g.ui.openPhone('home');const home=document.querySelector('#phone .scr').textContent;g.ui.show('sims');
  document.querySelector('#simNew').click();await wait(()=>g.creator.open&&g.creator.body&&g.creator.body.ready);return {home:/Create-A-Sim/.test(home),open:g.creator.open,ready:!!(g.creator.body&&g.creator.body.ready)}`);
ok(r.home&&r.open&&r.ready,'the phone has Create-A-Sim and it opens the creator with a body to edit');
// ---- shape it: wide hips, a tall frame, a name; Place next to me (every control of the studio itself: test-studio.mjs)
r=await J(`const c=g.creator,$=q=>document.querySelector('#cs '+q);await wait(()=>c.h);if(c.spec.look.sex!=='f'){const o=c.h;$('[data-t=who]').click();$('[data-ch=sex] [data-v=f]').click();await wait(()=>c.h&&c.h!==o);}
  $('[data-t=body]').click();for(const k of ['overall','thighs']){const p=$('[data-part] [data-v="'+k+'"]');if(!p)continue;p.click();const i=$('[data-s]');i.onpointerdown();i.value=.7;i.oninput();}c.show();
  $('#csName').value='Tasha';$('#csName').oninput({target:$('#csName')});$('#csPlace').click();await wait(()=>!c.open,8000);
  const L=g.life.liveSims();return {open:c.open,n:L.length,s:L[0]||null}`);
const shape=JSON.stringify(r.s&&r.s.shape);ok(!r.open&&r.n===1&&r.s.name==='Tasha'&&Object.keys(r.s.shape).length>0&&r.s.placed,'the shaped sim is saved and placed ('+shape+')');
const id=r.s&&r.s.id;
// ---- reload the page: the sim comes back from the save
ok(await b.open(page),'page reloads, no errors '+b.errors.join(' | '));
r=await J(`await wait(()=>g&&g.simPeople);g.pause(true);await g.life.load();g.simPeople.sync(g.life.sims());const s=g.life.sims()['${id}'];return {s,inWorld:g.simPeople.list.has('${id}')}`);
ok(r.s&&r.s.name==='Tasha'&&JSON.stringify(r.s.shape)===shape&&r.inWorld,'after a reload the sim is in the save and in the world, shape kept');
// ---- close up: the full-detail copy, shaped; far: the light copy; another area: gone and freed
const near=async(d,area)=>J(`const e=g.simPeople.list.get('${id}');const p=e.spec.placed;const cam={position:new g.camera.position.constructor(p.x+${d},1.6,p.z)};
  const at={area:${area?`'${area}'`:"g.areaOfPos(p)"},mode:p.mode,home:p.home};for(let i=0;i<300;i++){g.simPeople.update(.05,cam,at);await new Promise(r=>setTimeout(r,20));
    if(${area?'!e.body&&!e.loading':`e.body&&e.body.activeKey===(${d}<9?'hi':'lod')`})break;}
  let own=0;if(e.body)e.body.group.traverse(o=>{if(o.isMesh)own++;});return {k:e.body&&e.body.activeKey,vis:e.fig.visible,body:!!e.body,own}`);
r=await near(2);ok(r.k==='hi'&&r.vis&&r.own>0,'2 m away: the full-detail copy, drawn ('+JSON.stringify(r)+')');
r=await near(60);ok(r.k==='lod'&&r.vis,'60 m away: the light copy ('+JSON.stringify(r)+')');
r=await near(400);ok(!r.body,'past the streaming range the body is thrown away ('+JSON.stringify(r)+')');
r=await near(2);ok(r.k==='hi','coming back builds it again ('+JSON.stringify(r)+')');
r=await near(2,'suburbs');ok(!r.vis&&!r.body,'in another area the sim is hidden and its body freed ('+JSON.stringify(r)+')');
// ---- tap to edit: the creator opens on the saved sim
r=await J(`g.openCreator(g.life.sims()['${id}']);await wait(()=>g.creator.body&&g.creator.body.ready);const o={open:g.creator.open,id:g.creator.spec.id,name:g.creator.spec.name};g.creator.close();return o`);
ok(r.open&&r.id===id&&r.name==='Tasha','editing opens the creator on the same sim');
}catch(e){ok(false,'threw: '+(e&&e.stack||e));}
clearInterval(dog);b.close();console.log(fails?fails+' failed':'all passed');process.exit(fails?1:0);
