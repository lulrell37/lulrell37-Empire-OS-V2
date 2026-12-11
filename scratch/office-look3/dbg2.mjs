import {launch} from './lib.mjs';import path from 'path';
const b=await launch({port:9491});await b.open('file://'+path.resolve('dist/empire-look3.html')+'?capture=1&still=1');await b.ev('window.__game.pause(true);1');
console.log(await b.ev(`(()=>{const g=window.__game;g.travel('lab');for(let i=0;i<30;i++)g.step(.1);const r=g.places.bots[1];const o=[g.P.mode,g.places.gLab.visible,r.x,r.z,r.wait,!!r.path];for(let i=0;i<200;i++)g.step(.1);return JSON.stringify([o,r.x,r.z,r.wait,r.path&&r.path.length])})()`));b.close();process.exit(0);
