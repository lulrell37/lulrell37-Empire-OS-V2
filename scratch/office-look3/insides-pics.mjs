// the tower and the penthouse as the street sees them, day and night: LOOK3_DIR=… node insides-pics.mjs <tag>   -> out/insides/<tag>-<view>.png
import {launch,pageUrl} from './lib.mjs';const W=ms=>new Promise(r=>setTimeout(r,ms)),tag=process.argv[2]||'now';
const VIEWS={street:[25,2,40,25,60,-26],level:[25,76,24,25,71,-26],corner:[75,82,14,25,70,-26],above:[25,104,-8,25,70,-26],pent:[108,126,-30,75,121,-75],pentfront:[75,123,-34,75,120,-75]};
const b=await launch({w:640,h:400,port:9623});if(!await b.open(pageUrl()+'?q=low&stream=1&t=13'))throw new Error(b.errors.join('|'));await b.ev('__game.pause(true);1');await W(3000);
for(const [t,hr] of [['day',13],['night',22]]){await b.ev(`__game.sky.hour=${hr};for(let i=0;i<6;i++)__game.step(.1);1`);await W(1500);
  for(const [n,v] of Object.entries(VIEWS)){await b.ev(`(()=>{const g=__game,c=g.camera,r=g.renderer;window.__v=()=>{c.position.set(${v.slice(0,3)});c.lookAt(${v.slice(3)});c.updateMatrixWorld();g.merge&&g.merge.tick&&g.merge.tick(1);r.render(g.scene,c);};__v();__v();document.querySelectorAll('body>*').forEach(e=>{if(!e.querySelector('canvas')&&e.tagName!=='CANVAS')e.style.visibility='hidden';});return 1})()`);await W(300);await b.ev('__v();1');await b.shot(`out/insides/${tag}-${t}-${n}.png`);}}
console.log(b.errors.join('\n')||'no page errors');await b.close();process.exit(0);
