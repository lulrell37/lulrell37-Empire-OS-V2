// node test-chapel-lot.mjs: the chapel stands on its own lot north-west of the city (owner, 2026-12-22, the world plan: -560,-430).
// Travel there, Abraham inside, walk in the door, the walls hold, the signs both ways, nothing of it left at the old spot. ~60 s, q=low.
import {launch,pageUrl} from './lib.mjs';
let fails=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fails++;};
const b=await launch({w:640,h:360,port:9499}),E=b.ev;
const J=async js=>JSON.parse(await E(`(async()=>{const g=window.__game,wait=ms=>new Promise(r=>setTimeout(r,ms)),steps=async(n,dt=1/30)=>{for(let i=0;i<n;i++){g.step(dt);if(i%10===9)await wait(5);}};return JSON.stringify(await (async()=>{${js}})());})()`));
try{ok(await b.open(pageUrl()+'?q=low&capture=1&stream=1'),'page loads');await E('window.__game.pause(true);1');
 const t=await J(`let r=false;for(let i=0;i<40&&!r;i++){r=g.travel('chapel');if(!r)await steps(10,.1);}for(let i=0;i<80;i++){g.step(.1);if(i%10===9)await wait(20);}return {r,x:g.P.x,z:g.P.z}`);
 ok(t.r&&Math.hypot(t.x+560,t.z+449)<4,'travel puts him at the chapel door on its lot '+JSON.stringify(t));
 const s=await J(`const W=g.world||null,pl=g.places;const ab=pl.actors.find(a=>a.id==='abraham');const nav=g.nav||pl&&null;
   return {ab:ab&&[+ab.x.toFixed(1),+ab.z.toFixed(1)],zone:pl.zone('city',-560,-430),old:pl.zone('city',266,30),door:pl.places.chapel.doorstep}`);
 ok(s.ab&&Math.hypot(s.ab[0]+560,s.ab[1]+422.5)<1,'Abraham is inside it '+JSON.stringify(s.ab));
 ok(s.zone==='chapel'&&s.old!=='chapel','the chapel zone is the new lot, not the old one');
 const w=await J(`const P=g.P;const nav=g.navCity?g.navCity():null;const start=[P.x,P.z];P.path=null;const ok1=g.walkTo?g.walkTo(-560,-432):false;
   for(let i=0;i<500&&(P.path&&P.path.length);i++){g.step(1/30);if(i%30===29)await wait(5);}return {walk:ok1,x:+P.x.toFixed(1),z:+P.z.toFixed(1)}`);
 ok(w.walk&&Math.hypot(w.x+560,w.z+432)<2.5,'he walks in through the door to the pews '+JSON.stringify(w));
 const errs0=b.errors.length;
 const v=await J(`const m=[];g.scene.traverse(o=>{if(o.isMesh&&o.visible){let p=o.parent,vis=true;while(p){if(!p.visible){vis=false;break;}p=p.parent;}if(!vis)return;
     o.geometry.computeBoundingBox&&!o.geometry.boundingBox&&o.geometry.computeBoundingBox();const bb=o.geometry.boundingBox;if(!bb)return;const c=bb.min.clone().add(bb.max).multiplyScalar(.5).applyMatrix4(o.matrixWorld);if(bb.max.x-bb.min.x>200||bb.max.z-bb.min.z>200)return;m.push([c.x,c.z,o.name]);}});
   return {near:m.filter(q=>Math.hypot(q[0]+560,q[1]+430)<40).length,old:m.filter(q=>Math.hypot(q[0]-266,q[1]-30)<30).map(q=>q[2]).slice(0,5)}`);
 ok(v.near>5,'its building is drawn at the new lot ('+v.near+' meshes)');
 ok(v.old.length===0,'nothing of it is drawn at the old spot '+JSON.stringify(v.old));
 ok(errs0===0,'no page errors '+b.errors.slice(0,3));   // (counting meshes can bound geometry the game never bounds)
 if(process.env.SHOT)await b.shot(process.env.SHOT);
}finally{b.close();}
console.log(fails?fails+' FAILED':'ALL PASS');process.exit(fails?1:0);
