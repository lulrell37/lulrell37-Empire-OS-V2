// node shots-households.mjs : pictures of the households piece for him (out/drive/). q=low, small window (AGENTS.md rule 5).
import {launch,pageUrl} from './lib.mjs';
const b=await launch({w:900,h:600,port:9489});const E=b.ev,J=async js=>JSON.parse(await E(`JSON.stringify((()=>{const g=window.__game;${js}})())`));
const adv=n=>E(`(()=>{for(let i=0;i<${n};i++)window.__game.step(.1);})()`),wait=ms=>new Promise(r=>setTimeout(r,ms));
const shot=async n=>{await E('window.__game.render(.016,true);1');await b.shot(`out/drive/${n}.png`);console.log('saved',n);};
try{
await b.open(pageUrl()+'?q=low&capture=1&stream=1&t=12&still=1');await E('window.__game.pause(true);1');
await E(`[...document.querySelectorAll('#top button')].find(x=>/Households/.test(x.textContent)).click();1`);await wait(300);await shot('1-households-panel');
await E(`document.querySelector('#simP [data-t=family]').click();1`);await wait(300);await shot('2-family-tree-as-mr-burrus');
await E(`document.querySelector('#simP [data-x]').click();1`);
await E(`window.__game.switchPlayer('dion');1`);for(let i=0;i<40&&await J('return g.life.s.player')!=='dion';i++){await adv(2);await wait(100);}
await E(`document.getElementById('bLife').click();document.querySelector('#simP [data-t=family]').click();1`);await wait(500);await shot('3-family-tree-as-dion');
await E(`const p=document.getElementById('simP');p.querySelector('[data-t=house]').click();1`);
await E(`{const p=document.getElementById('simP');p.querySelector('#cc_n').value='Marcus Reed';p.querySelector('#cc_g').value='m';p.querySelector('#cc_s').value='adult';p.querySelector('#cc_hn').value='The Reed household';p.querySelector('[data-do=create]').click();}1`);
await wait(300);await shot('4-character-created');
const id=await J(`return Object.values(g.sim.s.people).find(x=>x.name==='Marcus Reed').id`);
await E(`document.querySelector('#simP [data-x]').click();window.__game.switchPlayer('${id}');1`);
for(let i=0;i<160;i++){await adv(1);await wait(150);if(await J(`const f=g.figs['${id}'];return g.life.s.player==='${id}'&&!g.busy&&!!(f&&f.userData.rigged)`))break;}
console.log('errors',b.errors.slice(0,3));console.log(await J(`return {cp:g.sim.canPlay('${id}'),id:'${id}',pl:g.life.s.player,fig:!!g.figs['${id}'],body:!!(g.figs['${id}']&&g.figs['${id}'].userData.rigged),busy:g.busy,area:g.area}`));
await adv(20);await wait(600);
await E(`(()=>{const g=window.__game,f=g.figs['${id}'];g.cam.dist=5;g.cam.pitch=.25;for(let i=0;i<30;i++)g.step(.05);})();1`);await wait(800);await shot('5-playing-created-character');
}catch(e){console.log('ERR',e.message);}
b.close();process.exit(0);
