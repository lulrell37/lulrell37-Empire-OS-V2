// node test-open.mjs [road]: the open country (owner, 2026-12-24: "No barriers at all"; "i should be able to drive on the highway. no cutscenes"). The real car is driven by its
// own wheel and pedals along every road between the places, and off the road up to the houses in the hills: no loading screen, no jump, nothing in the way
import {launch,pageUrl} from './lib.mjs';const only=process.argv[2];let bad=0;const ok=(c,m)=>{if(!c)bad++;console.log((c?'PASS ':'FAIL ')+m);};
const b=await launch({w:400,h:224,port:+(process.argv[3]||9484)});if(!await b.open(pageUrl()+'?q=low&capture=1&t=12'))throw new Error(b.errors.join('|'));
const J=async s=>JSON.parse(await b.ev(`(async()=>{const g=window.__game,d=g.drive,P=g.P;return JSON.stringify(await(async()=>{${s}})());})()`));
await J(`g.pause(true);for(let i=0;i<10;i++){g.step(.1);}window.__load=0;const el=document.getElementById('areaLoad');new MutationObserver(()=>{if(el.style.display==='flex')window.__load++;}).observe(el,{attributes:true});
 // drive(points): follow them with the wheel and the pedal; returns what happened
 window.__go=async(L,name,max=600)=>{if(d.driving)d.getOut({quiet:true});d.coming=null;const [x,z]=L[0],yaw=Math.atan2(L[1][0]-x,L[1][1]-z);P.mode='city';P.x=x;P.z=z;g.sim.s.cars[g.life.s.player]=g.sim.s.cars[g.life.s.player]||{model:'sedan'};g.step(.05);
  const c={x,z,yaw,area:g.area};d.put(g.life.s.player,c,false);if(!d.getIn(c))return {name,why:'no car'};const areas=[g.area];let i=1,t=0,still=0,jump=0,dy=0,ly=null,lx=x,lz=z,why='',maxDrawn=0;const load=window.__load;
  while(i<L.length&&t<max){const q=d.car;if(!q){why='out of the car';break;}const [tx,tz]=L[i];if(Math.hypot(tx-q.x,tz-q.z)<7){i++;continue;}let a=Math.atan2(tx-q.x,tz-q.z)-q.yaw;a=Math.atan2(Math.sin(a),Math.cos(a));
   d.pad={throttle:Math.abs(a)>.5&&q.v>8?-.5:1,steer:Math.max(-1,Math.min(1,-a*2.2))};if(window.__sg)d.pad.steer*=-1;g.step(.08);t+=.08;const m=Math.hypot(d.car.x-lx,d.car.z-lz);if(m>5)jump++;lx=d.car.x;lz=d.car.z;const y=g.groundY(lx,lz);if(ly!=null)dy=Math.max(dy,Math.abs(y-ly)/Math.max(.3,m));ly=y;
   if(m<.02)still+=.08;else still=0;if(still>2.5){why='stuck';break;}if(areas[areas.length-1]!==g.area)areas.push(g.area);maxDrawn=Math.max(maxDrawn,g.DRAWN.size);if(Math.round(t*12.5)%30===0)await new Promise(r=>setTimeout(r,0));}
  d.pad={throttle:0,steer:0};return {name,done:i>=L.length,at:[Math.round(lx),Math.round(lz),+(ly||0).toFixed(1)],left:L.length-i,why,t:Math.round(t),areas,jump,load:window.__load-load,steep:+dy.toFixed(2),maxDrawn};};return 1;`);
const s0=await J(`const r=await __go([[92,-470].slice(),[100,-520]],'x',3);d.pad={throttle:1,steer:.5};const y=d.car.yaw;for(let i=0;i<10;i++)g.step(.05);const w=d.car.yaw-y;return {r,w};`);await J(`window.__sg=${s0.w>0};return 1`);
const roads=await J(`return g.WAYS.map((w,i)=>w.area||w.kind==='path'?null:[i,w.name,Math.round(w.len)]).filter(Boolean)`);
for(const [i,n,len] of roads){if(only&&!only.toLowerCase().split(',').some(o=>n.toLowerCase().includes(o)))continue;for(const back of [0,1]){
  const r=await J(`const w=g.WAYS[${i}],o=w.kind==='highway'?5:w.kind==='ave'?3:1.6,L=w.pts.filter((p,k)=>k%2===0||k===w.pts.length-1).map(p=>[p.x+p.nx*o*${back?-1:1},p.z+p.nz*o*${back?-1:1}]);${back?'L.reverse();':''}return __go(L,w.name,+${process.argv[4]||400})`).catch(e=>({why:e.message}));
  ok(r.done&&!r.jump&&!r.load,`${n} ${back?'back':'out'} (${len} m): ${r.t} s, ${JSON.stringify(r.areas)}, steepest ${r.steep}, most places drawn ${r.maxDrawn}${r.done?'':' STOPPED at '+r.at+' '+r.why+' '+r.left+' points left'}${r.jump?' JUMPS '+r.jump:''}${r.load?' LOADING SCREENS '+r.load:''}`);}}
if(!only||only.includes('estates')){const E=await J(`return {E:g.ESTATES.map(e=>[e.k,e.x,e.z]),L:g.LANES.map(l=>l.map(p=>[p[0],p[2]]))}`);
 // over the canyon and along the lanes, one after another
 const B=await J(`return __go([...g.WAYS.find(w=>w.air).pts.filter((p,k)=>k%2===0).map(p=>[p.x,p.z]),...g.LANES[g.LANES.length-1].map(p=>[p[0],p[2]])],'bridge',90)`);ok(B.done&&!B.load&&!B.jump,'from the summit over the Canyon Bridge to the first lane: '+JSON.stringify(B));
 if(!process.argv[5])for(let i=0;i<E.L.length-1;i++){const r=await J(`return __go(${JSON.stringify(E.L[i].filter((p,k,a)=>k%2===0||k===a.length-1))},'lane',120)`);ok(r.done&&!r.load&&!r.jump,'lane '+(i+1)+' of '+(E.L.length-1)+': '+JSON.stringify(r));}
 const far=E.E.filter(([k,x,z])=>!E.L.some(l=>l.some(p=>Math.hypot(p[0]-x,p[1]-z)<40)));ok(!far.length,'every one of the '+E.E.length+' houses has a lane to its door'+(far.length?' '+JSON.stringify(far):''));}
console.log(b.errors.length?'ERRORS '+b.errors.slice(0,4).join(' | ').slice(0,600):'no page errors');b.close();process.exit(bad?1:0);
