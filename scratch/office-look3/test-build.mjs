// node test-build.mjs: the Suburbs' build mode (buildmode.js, houses.js). ?q=low, 640x360, memory watchdog (lib.mjs).
// Checks: every lot has a home and no two neighbours share a design; the Build button only in the Suburbs; tapping a lot opens the
// gallery with a picture of every design; placing a design, a new look, bulldozing and putting back the original change the lot,
// are saved in the sim (sim.s.lots) and free the nav grid on a bulldozed lot; no page errors.
import {launch,pageUrl} from './lib.mjs';import fs from 'fs';
const b=await launch({w:640,h:360});let fail=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fail++;};
await b.open(pageUrl()+'?q=low&capture=1&stream=1&t=11&still=1');
const go=a=>b.ev(`(async()=>{const g=window.__game;g.travel('${a}');for(let i=0;i<80&&g.busy;i++){g.step(.1);await new Promise(r=>setTimeout(r,60));}for(let i=0;i<12;i++)g.step(.1);return g.area})()`);
await go('city');
let r=await b.ev(`(()=>{const g=window.__game,B=g.build();for(let i=0;i<3;i++)g.step(.1);return {has:!!B,shown:B&&B.btn.style.display!=='none'}})()`);
ok(r.has,'build mode exists');ok(r.shown,'the Build button is there downtown too');
await go('suburbs');
r=await b.ev(`(()=>{const g=window.__game,B=g.build(),H=B.homes;for(let i=0;i<3;i++)g.step(.1);
  const mine=H.placed.filter(p=>!p.own&&!(p.l&&p.l.own)),ds=mine.map(p=>p.design);let same=0;for(let i=1;i<ds.length;i++)if(ds[i]===ds[i-1])same++;
  return {shown:B.btn.style.display!=='none',lots:H.lots.length,placed:mine.length,kinds:new Set(ds).size,same}})()`);
ok(r.shown,'Build button in the Suburbs');ok(r.lots>30&&r.placed===r.lots,`a home on every lot (${r.placed}/${r.lots})`);ok(r.kinds===9,`all 9 designs on the street (${r.kinds})`);ok(r.same===0,'no two neighbours in a row share a design');
// the modelled homes: every design with a Blender model draws its copies as instances (LOD far, full model near)
r=await b.ev(`(async()=>{const g=window.__game,H=g.build().homes;await H.glb.whenReady();for(let i=0;i<4;i++)g.step(.1);
  const want=H.placed.filter(p=>H.glb.items.some(i=>i.id===p.design)).length;let drawn=0;H.glb.group.traverse(o=>{if(o.isInstancedMesh&&o.visible&&o.count)drawn+=0;});
  const st=H.glb.stats();for(const v of Object.values(st))drawn+=(+v.near||0)+(+v.far||0);return {items:H.glb.items.length,want,drawn,st,meshes:H.glb.group.children.length}})()`);
console.log('  model stats',JSON.stringify(r.st));
ok(r.items>0&&r.items===r.want,`modelled homes placed as instances (${r.items})`);ok(r.drawn===r.items,`every modelled home drawn (${r.drawn}/${r.items})`);
r=await b.ev(`(async()=>{const g=window.__game,B=g.build(),H=B.homes;B.toggle(true);const l=H.lots[5];B.open(l);
  for(let i=0;i<60&&B._thumbing;i++)await new Promise(r=>setTimeout(r,100));
  const cards=B.sheet.querySelectorAll('.card'),imgs=B.sheet.querySelectorAll('.card img');return {open:B.sheet.style.display==='block',cards:cards.length,imgs:imgs.length,lines:!!B.lines}})()`);
ok(r.open&&r.cards===9,`tapping a lot opens the gallery (${r.cards} designs)`);ok(r.imgs===9,`every design has a picture (${r.imgs})`);ok(r.lines,'lot outlines drawn');
// the second pass of pictures (after the photo textures stream in) and the pictures saved for a look
const th=await b.ev(`(async()=>{const B=window.__game.build();await new Promise(r=>setTimeout(r,4500));for(let i=0;i<80&&(B._thumbing||!Object.keys(B.thumbs).length);i++)await new Promise(r=>setTimeout(r,100));return B.thumbs})()`);
fs.mkdirSync('out/houses',{recursive:true});for(const [id,u] of Object.entries(th))if(u.startsWith('data:'))fs.writeFileSync(`out/houses/thumb-${id}.jpg`,Buffer.from(u.split(',')[1],'base64'));
ok(Object.keys(th).length===9,'pictures drawn again once the textures are in');ok(Object.entries(th).filter(([id,u])=>!u.startsWith('data:')).length>=9,'the modelled designs use their Blender pictures (nothing loaded to draw them)');await b.shot('out/houses/gallery.png');
r=await b.ev(`(()=>{const g=window.__game,B=g.build(),H=B.homes,l=H.lots[5],k=l.cx.toFixed(0);const before=H.entry(l).design;const pick=before==='conch'?'colonial':'conch';
  B.pickId=pick;B.place();const after=H.entry(l).design,saved=g.lifeRef().s.sim.lots;const key=Object.keys(saved)[0];
  B.open(l);const seed0=H.entry(l).seed;[...B.sheet.querySelectorAll('[data-now] button')].find(x=>x.textContent==='New look').click();const seed1=H.entry(l).seed;
  B.open(l);[...B.sheet.querySelectorAll('[data-now] button')].find(x=>x.textContent==='Bulldoze').click();const empty=H.entry(l)===null,placed=H.placed.length;
  const free=g.world.nav.at(l.cx,l.cz);const savedNull=g.lifeRef().s.sim.lots[key]===null;
  B.open(l);[...B.sheet.querySelectorAll('[data-now] button')].find(x=>x.textContent==='Original').click();const back=H.entry(l).design===before;
  B.toggle(false);return {before,after,pick,key,seed0,seed1,empty,placed,lots:H.lots.length,free,savedNull,back,cleared:!B.lines}})()`);
ok(r.after===r.pick,`placing a design changes the lot (${r.before} -> ${r.after})`);ok(!!r.key,'saved in sim.s.lots');ok(r.seed0!==r.seed1,'New look gives the same design a new look');
ok(r.empty&&r.placed===r.lots-1,'bulldozing empties the lot');ok(r.savedNull,'the bulldozed lot is saved');ok(r.free,'a bulldozed lot can be walked on');ok(r.back,"Original puts the street's home back");ok(r.cleared,'leaving build mode clears the outlines');
ok(!b.errors.length,'no page errors'+(b.errors.length?': '+b.errors.slice(0,3).join(' | '):''));
console.log(fail?'FAILED '+fail:'ALL PASS');b.close();process.exit(fail?1:0);
