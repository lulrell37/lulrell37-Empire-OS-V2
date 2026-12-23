// node venue-views.mjs <views.json> <out.jpg>: a contact sheet of a venue, inside and out, the safe way (?q=low, 640x360 window, guards in lib.mjs).
// views.json: {"travel":"mall","enter":"mall","views":[{"n":"court","floor":0,"from":[x,y,z],"to":[x,y,z],"at":[x,z],"fov":60}]}. Inside a venue the
// coordinates are the plan's own (the 2700,2000 spot and the floor's height are added here); without "enter" they are the world's.
// Outdoors give each view "at":[x,z] inside the area: he is moved to the camera otherwise, and off the walkable ground the game takes him back downtown.
// The pictures are drawn with no time passing, and merge.js only gathers new pieces as time passes: a few timed gatherings come first, or whole buildings are missing.
// "js": code run once he is in place and before the picture (g = window.__game, run(n, dt) = let n frames pass), e.g. to have him swim.
// N=2 (default) draws every picture in 2x2 pieces -> 1120x560; T=hour; PORT when two run side by side.
import {launch,pageUrl} from './lib.mjs';import fs from 'fs';import {execFileSync} from 'child_process';
const spec=JSON.parse(fs.readFileSync(process.argv[2])),out=process.argv[3],N=+(process.env.N||2),PAD=40,W=640,H=360,iw=W-2*PAD,ih=H-2*PAD,FW=iw*N,FH=ih*N;
const b=await launch({w:W,h:H,port:+(process.env.PORT||9561)});
if(!await b.open(pageUrl()+`?q=low&capture=1&stream=1&still=1&shadows=1&post=1&wx=${process.env.WX||'clear'}&t=${process.env.T||12}`)){console.log('did not open',b.errors.slice(0,2));b.close();process.exit(1);}
const J=js=>b.ev(`(async()=>{const g=window.__game,wait=ms=>new Promise(r=>setTimeout(r,ms)),run=async(n,dt=.05,w=40)=>{for(let i=0;i<n;i++){g.step(dt);await wait(w);}};${js}})()`);
await J(`for(const el of document.querySelectorAll('body *'))if(el.tagName!=='CANVAS'&&!el.querySelector('canvas'))el.style.visibility='hidden';g.pause(true);g.scene.traverse(o=>{if(o.isSprite)o.layers.set(9);if(o.name==="played-tarell")o.traverse(q=>q.layers.set(9));});
  if(${JSON.stringify(spec.travel||'')}){let r=false;for(let i=0;i<40&&!r;i++){r=g.travel(${JSON.stringify(spec.travel||'')});if(!r)await run(4,.1);}await run(60,.1);}${spec.pre||''};${spec.enter?`g.enterVenue(${JSON.stringify(spec.enter)});await run(60,.1);`:''}${spec.home?`g.enterHome(${JSON.stringify(spec.home)});await run(80,.1);`:''}return 1`);
const files=[];let k=0;
for(const v of spec.views){const inn=!!(spec.enter||spec.home),f=v.floor||0,hh=spec.home?`g.homeById(${JSON.stringify(spec.home)})`:'g.venues.open.home';
  if(spec.home==='dion'){const T=q=>q&&(q.length===3?[-q[2],q[1],q[0]]:[-q[1],q[0]]);v.from=T(v.from);v.to=T(v.to);v.at=T(v.at);}   // the plan as drawn (front = +z), turned as the house is
  if(spec.home==='jackie'||spec.enter==='club'){const T=q=>q&&(q.length===3?[-q[0],q[1],-q[2]]:[-q[0],-q[1]]);v.from=T(v.from);v.to=T(v.to);v.at=T(v.at);}
  await J(`const off=${inn}?[${hh}.ox,${hh}.floors[${f}].y||0,${hh}.oz]:[0,0,0],P=g.P;if(${inn}){P.floor=${f};${hh}.setFloor(${f});}
    const p=${JSON.stringify(v.from)}.map((q,i)=>q+off[i]),l=${JSON.stringify(v.to)}.map((q,i)=>q+off[i]),at=${JSON.stringify(v.at||null)};g.camera.clearViewOffset();P.path=null;P.x=at?at[0]+off[0]:p[0];P.z=at?at[1]+off[2]:p[2];if(P.group)P.group.visible=${!!v.him};
    window.__shotCam=[...p,...l];g.camera.fov=${v.fov||60};if(${inn})${hh}.view(p[1]);g.camera.updateProjectionMatrix();await run(30);if(window.__pbrReady)await Promise.race([window.__pbrReady(),wait(9000)]);{const f=g.figs&&g.figs.tarell;if(f)f.traverse(o=>o.layers.set(o.isSprite?9:${v.him?0:9}));}${v.js||''};await wait(${v.wait||(k===0?(spec.enter?2500:spec.home?16000:14000):spec.enter?900:3000)});await run(4,.03);g.scene.traverse(o=>{if(o.renderOrder===-10&&o.material&&o.material.isShaderMaterial)o.position.set(p[0],p[1],p[2]);});for(let i=0;i<10;i++){g.merge().tick(.3,g.camera);g.fronts().update();await wait(120);}if(${inn})${hh}.view(p[1]);if(g.cars)g.cars.paused=true;return 1`);
  const args=['-size',`${FW}x${FH}`,'xc:black'],tmp=[];
  for(let r=0;r<N;r++)for(let c=0;c<N;c++){const x=c*iw-PAD,y=r*ih-PAD,t=`/tmp/vv-${process.pid}-${r}-${c}.png`;
    await J(`g.camera.setViewOffset(${FW},${FH},${x},${y},${W},${H});const po=g.postFx&&g.postFx();if(po&&po.grade)po.grade.uniforms.tile.value.set(${x/FW},${1-(y+H)/FH},${W/FW},${H/FH});g.render(0,true);return 1`);
    await b.shot(t);tmp.push(t);args.push('(',t,'-crop',`${iw}x${ih}+${PAD}+${PAD}`,'+repage',')','-geometry',`+${c*iw}+${r*ih}`,'-composite');}
  const o=`/tmp/vv-${process.pid}-v${k++}.jpg`;execFileSync('magick',[...args,'-quality','90',o]);files.push(o);if(process.env.EACH){fs.copyFileSync(o,out.replace(/\.jpg$/,`-${v.n||k}.jpg`));console.log(v.n,Math.round(process.uptime())+'s');}for(const t of tmp)fs.rmSync(t,{force:true});await J('g.camera.clearViewOffset();if(g.cars)g.cars.paused=false;return 1');}
execFileSync('magick',['montage',...files,'-tile',`${spec.cols||2}x`,'-geometry','+4+4','-background','#222',out]);
for(const f of files)fs.rmSync(f,{force:true});
console.log(out,spec.views.map(v=>v.n).join(' · '),b.errors.length?b.errors.slice(0,3):'ok');b.close();process.exit(0);
