// node house-views.mjs [prefix] -> out/houses/<prefix>-<n>.png: low-quality looks at the suburb homes, the camera on the street in
// front of a lot. ?q=low, 640x360, memory watchdog in lib.mjs (AGENTS.md: never full quality on this machine).
import {launch,pageUrl} from './lib.mjs';import fs from 'fs';
const pre=process.argv[2]||'h',N=+(process.env.N||6);fs.mkdirSync('out/houses',{recursive:true});
const b=await launch({w:640,h:360});
await b.open(pageUrl()+'?q=low&capture=1&stream=1&t=11&still=1');
const info=await b.ev(`(async()=>{const g=window.__game;g.travel('suburbs');for(let i=0;i<80&&g.busy;i++){g.step(.1);await new Promise(r=>setTimeout(r,60));}for(let i=0;i<20;i++)g.step(.1);g.pause(true);
  document.querySelectorAll('body > div').forEach(d=>{if(d.id!=='app')d.style.visibility='hidden'});const H=g.world.homes;return H.placed.map(p=>({d:p.design,l:p.lot}))})()`);
console.log(info.length,'homes',[...new Set(info.map(i=>i.d))].join(' '));
const pickd=process.env.LOTS?process.env.LOTS.split(',').map(Number):[...Array(N).keys()].map(i=>Math.floor(i*info.length/N));
for(const k of pickd){const {d,l}=info[k];const c=Math.cos(l.yaw),s=Math.sin(l.yaw),dist=l.d/2+14,side=5;
  const p=[l.cx+side*c+dist*s,4.2,l.cz-side*s+dist*c],t=[l.cx,3,l.cz];
  await b.ev(`(async()=>{const g=window.__game,c=g.camera;c.position.set(${p});c.lookAt(${t});c.fov=55;c.near=.3;c.updateProjectionMatrix();await new Promise(r=>setTimeout(r,1500));g.renderer.render(g.scene,c);return 1})()`);
  const f=`out/houses/${pre}-${k}-${d}.png`;await b.shot(f);console.log(f,b.errors.length?b.errors.slice(0,2):'ok');b.errors.length=0;}
b.close();process.exit(0);
