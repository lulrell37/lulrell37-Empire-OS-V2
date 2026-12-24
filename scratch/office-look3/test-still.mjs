// node test-still.mjs : every object that is shown stands exactly where three.js would put it, and what leaving the still ones alone saves
import {launch,pageUrl} from './lib.mjs';const b=await launch({w:240,h:136,port:9490});if(!await b.open(pageUrl()+'?q=low&capture=1&t=12'))throw new Error(b.errors.join('|'));let bad=0;const ok=(c,m)=>{if(!c)bad++;console.log((c?'PASS ':'FAIL ')+m);};
const J=async s=>JSON.parse(await b.ev(`(async()=>{const g=window.__game,P=g.P;return JSON.stringify(await(async()=>{${s}})());})()`));await J('g.pause(true);return 1');
for(const [n,x,z] of [['downtown',25,-9],['edge of the city',-190,60],['beltway',300,480],['back downtown',25,-9]]){
 const r=await J(`P.mode='city';P.x=${x};P.z=${z};P.path=null;for(let i=0;i<30;i++){g.step(.1);if(i%5===0){g.render(.1,true);await new Promise(r=>setTimeout(r,40));}}g.step(.05);g.render(.05,true);const S=g.scene;S.updateMatrixWorld();
  const A=[];const walk=o=>{if(!o.visible&&/^(area|interior):/.test(o.name))return;A.push([o,o.matrixWorld.elements.slice()]);o.children.forEach(walk);};walk(S);const k={...g.still};S.updateMatrixWorld(true);
  let off=0;const who=[];for(const [o,m] of A){const e=o.matrixWorld.elements;let d=0;for(let i=0;i<16;i++)d=Math.max(d,Math.abs(e[i]-m[i]));if(d>1e-4){off++;if(who.length<6)who.push((o.name||o.type)+' < '+(o.parent&&(o.parent.name||o.parent.type))+' '+d.toFixed(3));}}
  const T=on=>{g.still.on=on;S.updateMatrixWorld();const t=performance.now();for(let i=0;i<20;i++)S.updateMatrixWorld();return +((performance.now()-t)/20).toFixed(2);};const slow=T(false),fast=T(true);return {n:A.length,off,who,k,slow,fast};`);
 ok(r.off===0,`${n}: ${r.n} objects in the right place (${r.off} off ${r.who.join('; ')}); ${r.slow} ms a picture before, ${r.fast} now, ${JSON.stringify(r.k)}`);}
console.log(b.errors.length?'ERRORS '+b.errors.slice(0,3).join(' | ').slice(0,500):'no page errors');b.close();process.exit(bad?1:0);
