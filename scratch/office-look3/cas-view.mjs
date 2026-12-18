// node cas-view.mjs [w h]  ->  pictures of Create-A-Sim: the phone app, then each tab of the creator (out/cas-*.png). Small window, ?q=low.
import {launch} from './lib.mjs';import fs from 'fs';
const w=+process.argv[2]||1180,h=+process.argv[3]||740,tag=h>w?'tall-':'',b=await launch({w,h});fs.mkdirSync('out',{recursive:true});
if(!await b.open('http://folder/?q=low&t=11'))throw new Error('page did not load');
const J=async js=>JSON.parse(await b.ev(`(async()=>{const g=window.__game,wait=async(f,n=120)=>{for(let i=0;i<n;i++){if(f())return true;await new Promise(r=>setTimeout(r,250));}return false;};${js}})().then(x=>JSON.stringify(x??null))`));
await J(`await wait(()=>g&&g.creator);const x=document.querySelector('#hClose');if(x)x.click();g.pause(true);`);
console.log(await J(`g.ui.openPhone();g.ui.show('sims');await new Promise(r=>setTimeout(r,900));return document.querySelector('#simNew')?1:0`));await b.shot(`out/cas-${tag}phone.png`);
console.log(await J(`document.querySelector('#simNew').click();const ok=await wait(()=>g.creator.open&&g.creator.body&&g.creator.body.ready);await wait(()=>!g.creator.building);return [ok,g.creator.spec.base]`));
const look=async(n,js)=>{await J(js+`;await wait(()=>!g.creator.building,60);for(let i=0;i<12;i++)g.creator.frame(.05);await new Promise(r=>setTimeout(r,500));`);await b.shot(`out/cas-${tag}${n}.png`);};
await look('base','await wait(()=>!document.querySelector("#cas [data-pic]"),60)');const tabs=await J(`return [...document.querySelectorAll('#cas [data-tab]')].map(x=>x.dataset.tab)`);console.log(tabs.join(' '));
for(const t of tabs.slice(1))await look(t,`document.querySelector('#cas [data-view="${t==='face'||t==='skin'||t==='hair'?'face':'full'}"]').click();document.querySelector('#cas [data-tab="${t}"]').click()`);
console.log('errors',b.errors.slice(0,4).join(' | ')||'none');b.close();process.exit(0);
