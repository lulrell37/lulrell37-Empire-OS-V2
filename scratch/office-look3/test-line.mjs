// LOOK3_DIR=… node test-line.mjs : the one circle's edge (owner, 2026-12-27: "There is one vircle. if its in the circle it loads if it isnt it doesnt"; 44 m for now). What stands inside is in full, what
// stands outside is its simpler version and the full one leaves memory; standing on the line or stepping over it and back never makes a thing flicker; over a border on foot there is no screen.
import {launch,pageUrl} from './lib.mjs';let bad=0;const ok=(c,m)=>{if(!c)bad++;console.log((c?'PASS ':'FAIL ')+m);};
const b=await launch({w:480,h:270,port:9628});if(!await b.open(pageUrl()+'?q=low&stream=1&t=13&people=0&pic=128'))throw new Error(b.errors.join('|'));await b.ev('__game.pause(true);1');
const J=async js=>JSON.parse(await b.ev(`(async()=>{const g=__game,W=ms=>new Promise(r=>setTimeout(r,ms));let cover=0,n=0,every=4;
 const tick=async(dt=.05)=>{g.step(dt);if(++n%every===0)g.render(dt,true);const e=document.getElementById('areaLoad');if(e&&getComputedStyle(e).display!=='none')cover++;await W(8);};
 const calm=async()=>{let k=0;for(let i=0;i<900&&k<12;i++){await tick();k=!g.queued()&&!g.fronts().busy()?k+1:0;}};
 const at=(x,z)=>{g.P.x=x;g.P.z=z;g.P.path=null;},homes=()=>g.world.homes.glb.items.map(i=>i.near?1:0).join('');${js}})().then(JSON.stringify)`));
const PART=process.env.PART||'';let r;   // PART=walk | border runs that half (this machine draws slowly)
if(PART!=='border'){
// one home of the suburbs, walked up to from outside, straight on
r=await J(`const H=g.world.homes.glb.items[0];let on=null,off=null;for(let m=80;m>20;m-=.5){at(H.x,H.z-m);await tick();if(H.near&&on===null)on=m;}await calm();const loaded=!!g.world.homes.glb.byDesign[H.id].near;for(let m=20;m<80;m+=.5){at(H.x,H.z-m);await tick();if(!H.near&&off===null)off=m;}return {id:H.id,on,off,loaded}`);
ok(r.on&&r.off&&r.off>=r.on&&r.off-r.on<=2.5&&r.loaded,'walking up to a home and away: full from the circle in, simpler from just past it '+JSON.stringify(r));
r=await J(`const H=g.world.homes.glb.items[0],m=${r.on||50};at(H.x,H.z-m-.2);await calm();let flips=0,was=homes();for(let i=0;i<200;i++){at(H.x,H.z-m-.2+Math.sin(i)*.6);await tick();const s=homes();if(s!==was){flips++;was=s;}}return {flips}`);ok(r.flips<=2,'standing on the line, shifting about: nothing comes and goes '+JSON.stringify(r));
r=await J(`at(60,6);await calm();await W(3500);await calm();const h=g.world.homes.glb;return {suburbsFull:Object.values(h.byDesign).filter(d=>d.near).length,lakeFull:Object.values(g.world.lakeHomes?g.world.lakeHomes.glb.byDesign:{}).filter(d=>d.near).length,simpler:Object.values(h.byDesign).filter(d=>d.far).length,drawn:g.DRAWN.size}`);
ok(r.suburbsFull===0&&r.lakeFull===0&&r.simpler>0,'downtown: no home of the suburbs in full in memory, the simpler ones there '+JSON.stringify(r));
}if(PART!=='walk'){r=await J(`const A=g.AREAS.suburbs.box,k=[];cover=0;every=30;for(let d=60;d>-60;d-=.6){at(0,A[1]-d);await tick(1/30);if(k[k.length-1]!==g.area)k.push(g.area);}for(let d=-60;d<60;d+=.6){at(0,A[1]-d);await tick(1/30);if(k[k.length-1]!==g.area)k.push(g.area);}return {k,cover}`);
ok(r.k.join()==='city,suburbs,city'&&!r.cover,'over the border and back: no screen '+JSON.stringify(r));}
ok(!b.errors.length,'no page errors '+b.errors.slice(0,3).join(' | '));await b.close();console.log(bad?bad+' FAILED':'ALL PASS');process.exit(bad?1:0);
