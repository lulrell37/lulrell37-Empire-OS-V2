import {launch,pageUrl} from './lib.mjs';
const b=await launch({w:480,h:270,port:9547});console.log('load',await b.open(pageUrl().replace(/\?.*$/,'')+'?q=low&t=14&capture=1&stream=1'),b.errors.join('|'));
const J=js=>b.ev(`(async()=>{const g=window.__game,P=g.P,wait=ms=>new Promise(r=>setTimeout(r,ms));${js}})()`);
const st='JSON.stringify({m:P.mode,h:P.home,busy:!!g.busy,area:g.area&&(g.area.id||g.area),x:+P.x.toFixed(1),z:+P.z.toFixed(1)})';
console.log('start',await J(`return ${st}`));
console.log('travel',await J(`const r=g.travel('dion');return String(r)+' '+${st}`));
for(let k=0;k<30;k++){console.log(k*4,await J(`for(let i=0;i<20;i++){g.step(.1);await wait(200);}return ${st}`));const q=await J(`return P.mode+P.home`);if(q==='homedion')break;}
console.log('enter',await J(`const r=g.enterHome('dion');return String(r)+' '+${st}`));
for(let k=0;k<12;k++)console.log(k*4,await J(`for(let i=0;i<20;i++){g.step(.1);await wait(200);}return ${st}+' stove '+g.interactables().some(i=>i.use==='stove')`));
console.log(b.errors.join('\n').slice(0,900));b.close();process.exit(0);
