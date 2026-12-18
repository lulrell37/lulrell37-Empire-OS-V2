// node atlas-view.mjs [id]  ->  one persona as the game draws them at their desk and standing (q=low, full body copy): out/<id>-game-*.png
import {launch} from './lib.mjs';import fs from 'fs';
const id=process.argv[2]||'atlas',b=await launch({w:640,h:480});const E=b.ev;fs.mkdirSync('out',{recursive:true});
if(!await b.open('http://folder/?capture=1&still=1&t=11'))throw new Error('page did not load');
await E("(()=>{const g=window.__game;g.setMode('office');for(let i=0;i<40;i++)g.step(.05);g.pause(true);})()");
const look=`(async()=>{const g=window.__game,f=g.office.figs['${id}'],r=f.userData.rigged;if(!r)return 'no body';r.lod(2);for(let i=0;i<80&&!r.models.hi;i++)await new Promise(q=>setTimeout(q,250));r.lod(2);return JSON.stringify({hi:!!r.models.hi,key:r.activeKey,at:[f.position.x,f.position.y,f.position.z].map(v=>+v.toFixed(2)),yaw:+f.rotation.y.toFixed(2)});})()`;
console.log(await E(look));await E(`(()=>{const g=window.__game,f=g.office.figs['${id}'];for(let i=0;i<60;i++){f.userData.rigged.lod(2);g.step(.05);}document.querySelectorAll('body>*').forEach(e=>{if(!e.querySelector('canvas')&&e.tagName!=='CANVAS')e.style.visibility='hidden';});})()`);
const st=await E(`(()=>{const f=window.__game.office.figs['${id}'];return f.userData.rigged.state.phase;})()`);console.log('phase',st);
console.log('errors',b.errors.slice(0,4).join(' | ')||'none');
const shot=async(n,d,h,ly)=>{await E(`(()=>{const g=window.__game,f=g.office.figs['${id}'],a=f.rotation.y+.45;f.userData.rigged.lod(2);g.camera.position.set(f.position.x+Math.sin(a)*${d},f.position.y+${h},f.position.z+Math.cos(a)*${d});g.camera.lookAt(f.position.x,f.position.y+${ly},f.position.z);g.camera.fov=38;g.camera.updateProjectionMatrix();g.renderer.render(g.scene,g.camera);})()`);await b.shot(`out/${id}-game-${n}.png`);};
await shot('desk',2.1,1.75,.85);await shot('face',1.05,1.42,1.22);
await E(`(()=>{const g=window.__game;g.sendBreak(g.AI['${id}'],'coffee');for(let i=0;i<70;i++){g.office.figs['${id}'].userData.rigged.lod(2);g.step(.05);}})()`);await shot('walk',3.0,1.5,.9);
b.close();process.exit(0);
