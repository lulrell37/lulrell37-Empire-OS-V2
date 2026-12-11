import {launch} from './lib.mjs';import path from 'path';
const b=await launch({port:9492});await b.open('file://'+path.resolve('dist/empire-look3.html')+'?capture=1&still=1');await b.ev('window.__game.pause(true);1');
console.log(await b.ev(`(()=>{const g=window.__game;const o=[];for(const id of ['chapel','wayne','mansion','latveria','cave','lab']){g.travel(id);for(let i=0;i<60;i++)g.step(.1);o.push(g.P.mode)}
const B=g.places.bots;const pr=B.map(r=>[r.x,r.z,r.wait,!!r.path]);for(let i=0;i<600;i++)g.step(.1);return JSON.stringify([o,g.places.gLab.visible,pr,B.map(r=>[r.x,r.z,r.wait,!!r.path])])})()`));b.close();process.exit(0);
