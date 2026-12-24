// node test-wayne-lot.mjs: Wayne Manor and the Batcave under it stand on the wooded hills above Gotham (owner, 2026-12-22, the world plan:
// 2260,-170; its own rooms since 2026-12-24). Travel there, the family at home, knock and in, the clock down to the cave and back, the garden. q=low.
import {launch,pageUrl} from './lib.mjs';
let fails=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fails++;};
const b=await launch({w:640,h:360,port:9503}),E=b.ev;
const J=async js=>JSON.parse(await E(`(async()=>{const g=window.__game,wait=ms=>new Promise(r=>setTimeout(r,ms)),steps=async(n,dt=1/30)=>{for(let i=0;i<n;i++){g.step(dt);if(i%10===9)await wait(5);}};return JSON.stringify(await (async()=>{${js}})());})()`));
const meshesNear=(x,z,r)=>`(()=>{const m=[];g.scene.traverse(o=>{if(!o.isMesh)return;let p=o,vis=true;while(p){if(!p.visible){vis=false;break;}p=p.parent;}if(!vis)return;
  const gb=o.geometry;if(!gb.boundingBox)gb.computeBoundingBox();const bb=gb.boundingBox;if(!bb||bb.max.x-bb.min.x>200||bb.max.z-bb.min.z>200)return;const c=bb.min.clone().add(bb.max).multiplyScalar(.5).applyMatrix4(o.matrixWorld);
  if(Math.hypot(c.x-(${x}),c.z-(${z}))<${r})m.push(o.name);});return m;})()`;
try{ok(await b.open(pageUrl()+'?q=low&capture=1&stream=1'),'page loads');await E('window.__game.pause(true);1');
 const t=await J(`let r=false;for(let i=0;i<40&&!r;i++){r=g.travel('wayne');if(!r)await steps(10,.1);}for(const t0=performance.now();performance.now()-t0<60000&&(g.busy||performance.now()-t0<1500);){g.step(1/30);await wait(12);}return {r:!!r,x:g.P.x,z:g.P.z,mode:g.P.mode}`);
 ok(t.r&&Math.hypot(t.x-2260,t.z+148)<5,'travel puts him at Wayne Manor above Gotham '+JSON.stringify(t));
 const s=await J(`const pl=g.places,f=id=>{const a=pl.actors.find(q=>q.id===id);return a&&{home:a.home,floor:a.floor,x:a.x,z:a.z,open:!!g.homes.wayne.floors[a.floor].nav.nearest(a.x,a.z,1.5)};};return {who:['batman','alfred','selina','damian','helena'].map(f),zone:pl.zone('city',2260,-170),cave:pl.actors.some(a=>a.id==='batman_cave')}`);
 ok(s.who.every(a=>a&&a.home==='wayne'&&a.open),'Batman, Alfred, Selina, Damian and Helena are at home '+JSON.stringify(s.who.map(a=>a&&a.floor)));ok(!s.zone&&s.cave,'no walk-through hall is left, and he has his other self in the cave');
 const errs0=b.errors.length;
 const fr=await J(`const F=g.fronts||null;let n=0;g.scene.traverse(o=>{if(/^front-wy_/.test(o.name)&&o.visible&&o.count)n++;});return n`);ok(fr>12,'the house, the forecourt and the gardens are drawn ('+fr+' parts)');
 const w=await J(`const P=g.P,d=g.interactables().find(i=>i.k==='wayne'&&!i.back);g.walkTo(d.go[0],d.go[1]);for(let i=0;i<900&&P.path&&P.path.length;i++){g.step(1/30);if(i%30===29)await wait(5);}g.act('wayne',d);await steps(5);
   const bt=[...document.querySelectorAll('#dlg button')].find(q=>/Knock/.test(q.textContent));if(bt)bt.click();for(const t0=performance.now();(P.mode!=='home'||g.busy)&&performance.now()-t0<40000;){g.step(1/30);await wait(12);}
   let hid=true;await steps(20);g.scene.traverse(o=>{if(/^front-wy_(west|east|porch)/.test(o.name)&&o.visible&&o.count)hid=false;});return {at:!!d,mode:P.mode,home:P.home,hid,where:document.getElementById('where').textContent}`);
 ok(w.mode==='home'&&w.home==='wayne','he knocks and Alfred lets him in '+JSON.stringify(w));ok(w.hid,'the outside steps aside while he is in');
 const k=await J(`const P=g.P,H=g.homes.wayne,n=H.floors[0].nav,u=g.interactables().find(i=>i.use==='wmclock'),pa=u&&n.path(P.x,P.z,u.go[0],u.go[1]);if(!u)return {};P.x=u.go[0];P.z=u.go[1];P.path=null;await steps(4);g.act('use',u);for(const t0=performance.now();(P.mode!=='cave'||g.busy)&&performance.now()-t0<40000;){g.step(1/30);await wait(12);}
   const nav=g.places.navFor('cave');return {walk:!!pa,mode:P.mode,x:P.x,z:P.z,ok:nav.at(P.x,P.z),pc:!!nav.path(P.x,P.z,2260,-187.3)}`);
 ok(k.walk&&k.mode==='cave'&&k.ok&&k.pc,'the study clock at 11:24, down into the cave, and on to the computer '+JSON.stringify(k));
 const up=await J(`const P=g.P;g.act('caveup',g.interactables().find(i=>i.k==='caveup'));for(const t0=performance.now();(P.mode!=='home'||g.busy)&&performance.now()-t0<40000;){g.step(1/30);await wait(12);}return {mode:P.mode,home:P.home,x:P.x,z:P.z,on:g.homes.wayne.floors[0].nav.at(P.x,P.z)}`);
 ok(up.home==='wayne'&&up.on,'back up behind the clock '+JSON.stringify(up));
 const ga=await J(`const P=g.P,u=g.interactables().find(i=>i.use==='dnback');P.x=u.go[0];P.z=u.go[1];P.path=null;await steps(4);g.act('use',u);for(const t0=performance.now();(P.mode!=='city'||g.busy)&&performance.now()-t0<40000;){g.step(1/30);await wait(12);}await steps(6);return {mode:P.mode,x:P.x,z:P.z,y:g.yFor('city',P.x,P.z),out:!!g.world.nav.path(P.x,P.z,2260,-148)}`);
 ok(ga.mode==='city'&&Math.abs(ga.y-.8)<.05&&ga.out,'out by the garden door onto the terrace, and round to the front '+JSON.stringify(ga));
 const old=await J(`let r=false;for(let i=0;i<40&&!r;i++){r=g.travel('empirewood');if(!r)await steps(10,.1);}for(const t0=performance.now();performance.now()-t0<60000&&(g.busy||performance.now()-t0<1500);){g.step(1/30);await wait(12);}return ${meshesNear(356,-74,25)}`);
 ok(old.length===0,'nothing of it is left in Empire Hills '+JSON.stringify(old.slice(0,5)));
 ok(errs0===0,'no page errors '+b.errors.slice(0,3));
 if(process.env.SHOT)await b.shot(process.env.SHOT);
}finally{b.close();}
console.log(fails?fails+' FAILED':'ALL PASS');process.exit(fails?1:0);
