// node test-wayne-lot.mjs: Wayne Manor and the Batcave under it stand on the wooded hills above Gotham (owner, 2026-12-22, the world plan:
// 2260,-170). Travel there, Batman inside, knock / walk in, the clock down to the Batcave and back up, nothing left in Empire Hills. q=low.
import {launch,pageUrl} from './lib.mjs';
let fails=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fails++;};
const b=await launch({w:640,h:360,port:9503}),E=b.ev;
const J=async js=>JSON.parse(await E(`(async()=>{const g=window.__game,wait=ms=>new Promise(r=>setTimeout(r,ms)),steps=async(n,dt=1/30)=>{for(let i=0;i<n;i++){g.step(dt);if(i%10===9)await wait(5);}};return JSON.stringify(await (async()=>{${js}})());})()`));
const meshesNear=(x,z,r)=>`(()=>{const m=[];g.scene.traverse(o=>{if(!o.isMesh)return;let p=o,vis=true;while(p){if(!p.visible){vis=false;break;}p=p.parent;}if(!vis)return;
  const gb=o.geometry;if(!gb.boundingBox)gb.computeBoundingBox();const bb=gb.boundingBox;if(!bb||bb.max.x-bb.min.x>200||bb.max.z-bb.min.z>200)return;const c=bb.min.clone().add(bb.max).multiplyScalar(.5).applyMatrix4(o.matrixWorld);
  if(Math.hypot(c.x-(${x}),c.z-(${z}))<${r})m.push(o.name);});return m;})()`;
try{ok(await b.open(pageUrl()+'?q=low&capture=1&stream=1'),'page loads');await E('window.__game.pause(true);1');
 const t=await J(`let r=false;for(let i=0;i<40&&!r;i++){r=g.travel('wayne');if(!r)await steps(10,.1);}for(let i=0;i<80;i++){g.step(.1);if(i%10===9)await wait(20);}return {r:!!r,x:g.P.x,z:g.P.z,mode:g.P.mode}`);
 ok(t.r&&Math.hypot(t.x-2260,t.z+148)<5,'travel puts him at Wayne Manor above Gotham '+JSON.stringify(t));
 const s=await J(`const pl=g.places;const bm=pl.actors.find(a=>a.id==='batman'),bc=pl.actors.find(a=>a.id==='batman_cave');
   return {bm:bm&&[bm.x,bm.z],bc:bc&&[bc.x,bc.z],zone:pl.zone('city',2260,-170),old:pl.zone('city',356,-74)}`);
 ok(s.bm&&Math.hypot(s.bm[0]-2268,s.bm[1]+170)<1,'Batman is in the hall '+JSON.stringify(s.bm));
 ok(s.zone==='wayne'&&s.old!=='wayne','the manor zone is the new spot, not the old one');
 const errs0=b.errors.length;
 const here=await J(`return ${meshesNear(2260,-170,45)}.length`);ok(here>10,'the manor is drawn at the new spot ('+here+' meshes)');
 // in through the front door: he knocks (the Knock button), Batman opens, he goes on in to the hall
 const w=await J(`const P=g.P;g.walkTo(2260,-166);for(let i=0;i<900&&P.path&&P.path.length;i++){g.step(1/30);if(i%30===29)await wait(5);}
   for(let k=0;k<8;k++){const bt=[...document.querySelectorAll('#dlg button')].find(q=>/Knock/.test(q.textContent));if(bt){bt.click();break;}await steps(10);}
   for(let i=0;i<600;i++){g.step(1/30);if(i%30===29)await wait(5);if(g.knock().state('wayne').in)break;}
   g.walkTo(2260,-166);for(let i=0;i<900&&P.path&&P.path.length;i++){g.step(1/30);if(i%30===29)await wait(5);}
   return {x:+P.x.toFixed(1),z:+P.z.toFixed(1),in:g.knock().state('wayne').in}`);
 ok(Math.hypot(w.x-2260,w.z+166)<3.5,'he gets into the hall '+JSON.stringify(w));
 const c=await J(`const cl=g.places.places.wayne.clock;g.P.x=cl.x-1.5;g.P.z=cl.z+2.4;let r=false;for(let i=0;i<40&&!r;i++){r=g.travel('cave');if(!r)await steps(10,.1);}for(let i=0;i<60;i++){g.step(.1);if(i%10===9)await wait(20);}
   const nav=g.places.navFor('cave');return {clock:[cl.x,cl.z],mode:g.P.mode,x:g.P.x,z:g.P.z,walk:nav.at(g.P.x,g.P.z),pc:!!nav.path(g.P.x,g.P.z,2260,-193)}`);
 ok(c.mode==='cave'&&Math.hypot(c.x-2238,c.z+157)<4&&c.walk,'down in the Batcave under it '+JSON.stringify(c));
 ok(c.pc,'he can walk to the Batcomputer');
 const near=await J(`return ${meshesNear(2260,-170,50)}.length`);ok(near>10,'the Batcave is drawn ('+near+' meshes)');
 const up=await J(`let r=false;for(let i=0;i<40&&!r;i++){r=g.travel('wayne');if(!r)await steps(10,.1);}for(let i=0;i<60;i++){g.step(.1);if(i%10===9)await wait(20);}return {mode:g.P.mode,x:g.P.x,z:g.P.z}`);
 ok(up.mode==='city'&&Math.hypot(up.x-2260,up.z+148)<5,'back up at the manor '+JSON.stringify(up));
 const old=await J(`let r=false;for(let i=0;i<40&&!r;i++){r=g.travel('empirewood');if(!r)await steps(10,.1);}for(let i=0;i<80;i++){g.step(.1);if(i%10===9)await wait(20);}return ${meshesNear(356,-74,25)}`);
 ok(old.length===0,'nothing of it is left in Empire Hills '+JSON.stringify(old.slice(0,5)));
 ok(errs0===0,'no page errors '+b.errors.slice(0,3));
 if(process.env.SHOT)await b.shot(process.env.SHOT);
}finally{b.close();}
console.log(fails?fails+' FAILED':'ALL PASS');process.exit(fails?1:0);
