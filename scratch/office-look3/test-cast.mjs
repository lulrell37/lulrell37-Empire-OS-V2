// node test-cast.mjs : everyone in the game can be played (owner, 2026-12-24), in a list of their own next to the households and the people he has played
import {launch,pageUrl} from './lib.mjs';let bad=0;const ok=(c,m)=>{if(!c)bad++;console.log((c?'PASS ':'FAIL ')+m);};
const b=await launch({w:480,h:270,port:9486});if(!await b.open(pageUrl()+'?q=low&capture=1&t=12'))throw new Error(b.errors.join('|'));
const J=async s=>JSON.parse(await b.ev(`(async()=>{const g=window.__game;return JSON.stringify(await(async()=>{${s}})());})()`)),wait=ms=>new Promise(r=>setTimeout(r,ms));
await J(`g.pause(true);for(let i=0;i<5;i++)g.step(.1);return 1`);
const L=await J(`return g.cast.list().map(e=>[e.id,e.name,e.group,g.sim.canPlay(e.id)])`),by={};for(const e of L)by[e[2]]=(by[e[2]]||0)+1;
console.log('  ',L.length,'people:',JSON.stringify(Object.fromEntries(Object.entries(by).filter(([k])=>!/^The .* house$/.test(k)))),'and',Object.keys(by).filter(k=>/^The .* house$/.test(k)).length,"neighbours' houses");
ok(L.length>100&&L.every(e=>e[3]&&e[1]),'every one of them can be played and has a name');
for(const id of ['ara','atlas','talon','scout','batman','selina','damian','doom','alien','abraham','spock','malaysia','koby','resident1','npc:3'])if(!L.some(e=>e[0]===id))ok(false,id+' is missing');
const nb=(L.find(e=>/^nb_/.test(e[0]))||[])[0];await J(`g.life.save=()=>{};return 1`);
const PART={1:['ara','selina','batman','tarell'],2:['doom','alien','npc:3',nb,'amara','tarell']}[process.argv[2]||1];
for(const id of PART){const r=await J(`const t0=Date.now();g.switchPlayer(${JSON.stringify(id)});
  const has=f=>{let n=0;f.traverseVisible(o=>{if(o.isMesh)n+=o.geometry.attributes.position.count;});return n;};for(let i=0;i<150&&(g.life.s.player!==${JSON.stringify(id)}||g.busy||has(g.player)<500);i++){g.step(.1);await new Promise(r=>setTimeout(r,60));}for(let i=0;i<4;i++)g.step(.05);
  const e=g.cast.map.get(${JSON.stringify(id)}),P=g.P,p=g.player;return {who:g.life.s.player,body:has(p)>=500,verts:has(p),rig:!!p.userData.rigged,seen:p.visible,mode:P.mode,area:g.area,at:[Math.round(P.x),Math.round(P.z)],where:document.getElementById('where').textContent,away:!e||!e.figs||e.figs.every(f=>f.scale.x<.01),ms:Date.now()-t0}`).catch(e=>({err:e.message.slice(0,300)}));
  if(process.env.SHOTS){await J(`g.cam.dist=5;for(let i=0;i<25;i++)g.step(.1);g.render(.05,true);return 1`);await b.shot('out/cast-'+id.replace(':','_')+'.jpg');}
  ok(r.who===id&&r.body&&r.seen&&r.away&&(r.mode!=='home'||!/SUBURBS/.test(r.where)),'playing '+id+': '+JSON.stringify(r));}
ok(await J(`return g.cast.hidden.length===0&&g.cast.map.get('ara').figs.every(f=>f.scale.x>.5)`),'back to himself: everyone is in their place again');
const ui=await J(`document.getElementById('bSwap').click();await new Promise(r=>setTimeout(r,300));const p=document.getElementById('simP'),q=p.querySelector('#castQ');const o={h:[...p.querySelectorAll('h3')].map(x=>x.textContent),played:[...p.querySelectorAll('#hhPlayed b')].map(x=>x.textContent),groups:p.querySelectorAll('.castG').length};q.value='doom';q.oninput();o.found=[...p.querySelectorAll('.castG .mem')].filter(m=>m.style.display!=='none').map(m=>m.querySelector('b').textContent);return o`);
ok(ui.h.join('|').includes("Households|People you've played|Everyone in the game")&&ui.played.length>=3,'three parts in Households: '+JSON.stringify(ui));ok(ui.found.length>=1&&ui.found.every(n=>/doom/i.test(n)),'finding someone by name');
console.log(b.errors.length?'ERRORS '+b.errors.slice(0,4).join(' | ').slice(0,700):'no page errors');b.close();process.exit(bad?1:0);
