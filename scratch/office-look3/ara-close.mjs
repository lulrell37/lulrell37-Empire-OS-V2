// node ara-close.mjs [id]  ->  close pictures of one persona in the game, walking, sitting and talking distance: out/<id>-close-*.png
import {launch} from './lib.mjs';import fs from 'fs';
const id=process.argv[2]||'ara',b=await launch({w:720,h:900});const E=b.ev;fs.mkdirSync('out',{recursive:true});
if(!await b.open('http://folder/?capture=1&still=1&t=11'))throw new Error('page did not load');
await E("(()=>{const g=window.__game;g.setMode('office');for(let i=0;i<40;i++)g.step(.05);g.pause(true);})()");
await E(`(async()=>{const r=window.__game.office.figs['${id}'].userData.rigged;r.lod(2);for(let i=0;i<80&&!r.models.hi;i++)await new Promise(q=>setTimeout(q,250));r.lod(2);})()`);
await E(`(()=>{const g=window.__game,f=g.office.figs['${id}'];for(let i=0;i<60;i++){f.userData.rigged.lod(2);g.step(.05);}document.querySelectorAll('body>*').forEach(e=>{if(!e.querySelector('canvas')&&e.tagName!=='CANVAS')e.style.visibility='hidden';});})()`);
const shot=async(n,turn,d,h,ly,fov=30)=>{await E(`(()=>{const g=window.__game,f=g.office.figs['${id}'],a=f.rotation.y+${turn};f.userData.rigged.lod(2);g.scene.traverse(o=>{if(o.isSprite)o.visible=false;});for(const o in g.office.figs)if(o!=='${id}'){const q=g.office.figs[o];q.visible=false;q.scale.setScalar(1e-4);}g.camera.position.set(f.position.x+Math.sin(a)*${d},f.position.y+${h},f.position.z+Math.cos(a)*${d});g.camera.lookAt(f.position.x,f.position.y+${ly},f.position.z);g.camera.fov=${fov};g.camera.updateProjectionMatrix();g.renderer.render(g.scene,g.camera);})()`);await b.shot('out/'+id+'-close-'+n+'.png');};
await shot('sit',.5,1.9,1.5,.75);await shot('sitface',.25,1.1,1.3,1.28,26);
await E(`(()=>{const g=window.__game;g.sendBreak(g.AI['${id}'],'coffee');for(let i=0;i<70;i++){g.office.figs['${id}'].userData.rigged.lod(2);g.step(.05);}})()`);
await shot('front',.1,3.6,1.1,.9);await shot('side',1.57,3.6,1.1,.9);await shot('back',3.14,3.6,1.1,.9);await shot('face',.2,1.3,1.6,1.52,24);await shot('skirt',.3,1.7,1.0,.78,28);await shot('feet',.9,1.5,.5,.12,28);
console.log('errors',b.errors.slice(0,4).join(' | ')||'none');b.close();process.exit(0);
