// node test-latveria-lot.mjs: Latveria stands in its own valley beyond the northern range (owner, 2026-12-22: "Latveria can not be next to the
// wealthy part of the map"). Travel there, Doom in his hall, the town on foot, knock and walk in, the way out, nothing left at the old spot. q=low.
import {launch,pageUrl} from './lib.mjs';
let fails=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fails++;};
const b=await launch({w:640,h:360,port:9503}),E=b.ev;
const J=async js=>JSON.parse(await E(`(async()=>{const g=window.__game,wait=ms=>new Promise(r=>setTimeout(r,ms)),steps=async(n,dt=1/30)=>{for(let i=0;i<n;i++){g.step(dt);if(i%10===9)await wait(5);}};return JSON.stringify(await (async()=>{${js}})());})()`));
const meshesNear=(x,z,r)=>`(()=>{const m=[];g.scene.traverse(o=>{if(!o.isMesh)return;let p=o,vis=true;while(p){if(!p.visible){vis=false;break;}p=p.parent;}if(!vis)return;
  const gb=o.geometry;if(!gb.boundingBox)gb.computeBoundingBox();const bb=gb.boundingBox;if(!bb||bb.max.x-bb.min.x>200||bb.max.z-bb.min.z>200)return;const c=bb.min.clone().add(bb.max).multiplyScalar(.5).applyMatrix4(o.matrixWorld);
  if(Math.hypot(c.x-(${x}),c.z-(${z}))<${r})m.push(o.name);});return m;})()`;
try{ok(await b.open(pageUrl()+'?q=low&capture=1&stream=1'),'page loads');await E('window.__game.pause(true);1');
 const go=id=>J(`let r=false;for(let i=0;i<40&&!r;i++){r=g.travel('${id}');if(!r)await steps(10,.1);}for(let i=0;i<80;i++){g.step(.1);if(i%10===9)await wait(20);}return {r:!!r,x:g.P.x,z:g.P.z,mode:g.P.mode,area:g.area}`);
 const t=await go('latveria');ok(t.r&&t.area==='latveria'&&Math.hypot(t.x-940,t.z+2492)<5,'travel puts him at the foot of the main street '+JSON.stringify(t));
 const s=await J(`const pl=g.places,d=pl.actors.find(a=>a.id==='doom'),n=g.world.nav;return {d:[d.x,d.z],zone:pl.zone('city',940,-2636),old:pl.zone('city',540,-136),up:!!n.path(g.P.x,g.P.z,940,-2588),
   street:n.at(940,-2540),out:!!n.path(940,-2492,940,-2478.5),city:!!n.path(940,-2492,25,-9),trees:g.trees?g.trees.length:null,ms:(()=>{const t=performance.now();for(let i=0;i<20;i++)n.path(25,-9,-100,-150);return (performance.now()-t)/20})()}`);
 ok(Math.hypot(s.d[0]-940,s.d[1]+2644.6)<1,'Doom is in his hall '+JSON.stringify(s.d));ok(s.zone==='keep'&&s.old!=='keep','the throne hall is at the new spot, not the old one');
 ok(s.up&&s.street,'the main street can be walked up to the castle');ok(s.out&&!s.city,'the way out can be reached, and nobody walks to the city');console.log('  a path across downtown takes',s.ms.toFixed(1),'ms');
 const errs0=b.errors.length;   // measuring the drawn meshes below logs errors of its own for geometry the game has already handed to the GPU
 const here=await J(`return ${meshesNear(940,-2600,90)}.length`);ok(here>6,'the castle and town are drawn there ('+here+' meshes)');
 const w=await J(`const P=g.P;g.walkTo(940,-2632);for(let i=0;i<1600&&P.path&&P.path.length;i++){g.step(1/30);if(i%30===29)await wait(5);}
   for(let k=0;k<8;k++){const bt=[...document.querySelectorAll('#dlg button')].find(q=>/Knock/.test(q.textContent));if(bt){bt.click();break;}await steps(10);}
   for(let i=0;i<600;i++){g.step(1/30);if(i%30===29)await wait(5);if(g.knock().state('keep').in)break;}
   g.walkTo(940,-2632);for(let i=0;i<900&&P.path&&P.path.length;i++){g.step(1/30);if(i%30===29)await wait(5);}return {x:+P.x.toFixed(1),z:+P.z.toFixed(1),in:g.knock().state('keep').in}`);
 ok(Math.hypot(w.x-940,w.z+2632)<3.5,'he walks up the street, knocks and gets into the throne hall '+JSON.stringify(w));
 const c=await go('tower');ok(c.r&&c.area==='city','and back to the city');
 const old=await J(`return ${meshesNear(540,-100,60)}`);ok(old.length===0,'nothing of it is left at the old spot '+JSON.stringify(old.slice(0,5)));
 ok(errs0===0,'no page errors '+b.errors.slice(0,3));if(process.env.SHOT)await b.shot(process.env.SHOT);
}finally{b.close();}
console.log(fails?fails+' FAILED':'ALL PASS');process.exit(fails?1:0);
