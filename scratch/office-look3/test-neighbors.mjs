// node test-neighbors.mjs [house number…] : (no browser first) the household rules; then in the game: every house in the Suburbs has a knock, and
// the chosen houses are gone into: built, furnished, people home, stairs, things to use, out again, and nothing left behind. SHOTS=dir for pictures.
import {household,isHome} from './src/neighborFolk.js';import {launch} from './lib.mjs';
let bad=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)bad++;};
{let kids=0,n=0,dup=0,empty=0;for(let i=0;i<400;i++){const h=household('k'+i,2+i%4);n+=h.people.length;kids+=h.people.filter(p=>p.kid).length;if(!h.people.some(p=>!p.kid))empty++;if(new Set(h.people.map(p=>p.name)).size!==h.people.length)dup++;}
 ok(!empty,'every house has a grown-up living in it');ok(!dup,'no two people in a house share a name');ok(kids>80,`families with children (${kids} of ${n} people)`);
 ok(JSON.stringify(household('5_9',3))===JSON.stringify(household('5_9',3)),'the same people always live at the same address');
 const ps=household('a',4).people.concat(household('b',4).people,household('c',4).people);ok(ps.every(p=>isHome(p,22,2)&&isHome(p,3,2)),'everyone is home at night');ok(ps.filter(p=>p.kid).every(p=>!isHome(p,10,2)&&isHome(p,10,0)),'kids are at school on a weekday, home on Sunday');}
const pickN=process.argv.slice(2).map(Number),S=process.env.SHOTS;
const b=await launch({w:900,h:520,port:9493}),E=b.ev,J=async x=>JSON.parse(await E(`JSON.stringify((()=>{const g=__game;${x}})())`)),wait=ms=>new Promise(r=>setTimeout(r,ms));
const run=async(n,dt=.05,ms=0)=>{for(let i=0;i<n;i+=20){await E(`for(let i=0;i<${Math.min(20,n-i)};i++)__game.step(${dt});1`);if(ms)await wait(ms);}};
await b.open('http://folder/?t=19&q=low');await E('__game.pause(true);document.getElementById("help").style.display="none";1');await E("__game.travel('suburbs');1");await run(80,.05,60);
const H=await J("return g.neighbors.houses().map(h=>({key:h.key,design:h.design,name:h.name,go:h.go,n:h.H.people.length,d:Math.hypot(h.go[0]-h.x,h.go[1]-h.z)}))");
console.log(H.map((h,i)=>`${i} ${h.design} ${h.name} (${h.n})`).join(' | '));ok(H.length>=8,`${H.length} houses can be knocked at`);ok(H.every(h=>h.d<8),'there is somewhere to stand at every door '+H.map(h=>h.d.toFixed(1)).join(' '));
const z0=await E('__stream.zones');
for(const i of pickN.length?pickN:[0]){const h=H[i];if(!h)continue;const t0=Date.now();await E(`(()=>{const g=__game,it=g.neighbors.houses()[${i}];g.P.x=it.go[0];g.P.z=it.go[1];g.P.path=null;g.act('nb',it);return 1})()`);
  const d=await J("return {who:(document.querySelector('#dlg')||document.body).innerText.slice(0,200)}");ok(/shut/.test(d.who),`${i} ${h.design}: the door is shut, he can knock`);
  await E("[...document.querySelectorAll('button')].find(x=>/Knock/.test(x.textContent)).click();1");await run(110,.05,20);
  const a=await J("const n=g.neighbors.open;return {mode:g.P.mode,home:g.P.home,x:g.P.x,z:g.P.z,folk:n&&n.folk.map(f=>[f.name,f.role,f.stage,f.floor]),uses:n&&n.it.uses.length,floors:n&&n.home.floors.length}");
  ok(a.mode==='home'&&a.home==='nb',`${i} ${h.design}: let in (${a.floors} floors, ${a.uses} things to use, home: ${JSON.stringify(a.folk)})`);
  let st;for(let k=0;k<40;k++){await run(4,.05);await wait(300);st=await J("const n=g.neighbors.open;return {props:n.home.floors.reduce((s,f)=>s+f.furniture.children.length,0),want:n.plan.floors.reduce((s,f)=>s+f.items.length,0),bodies:n.folk.filter(f=>f.body).length,folk:n.folk.length,miss:n.folk.filter(f=>f.missing).map(f=>f.id)}");if(st.props>=st.want&&st.bodies>=st.folk)break;}
  ok(st.props>=st.want,`furnished: ${st.props} of ${st.want} pieces in ${((Date.now()-t0)/1000).toFixed(0)} s`);ok(st.bodies===st.folk&&!st.miss.length,`${st.bodies} of ${st.folk} people have their bodies`);
  const see=async n=>{if(S){await E("(()=>{const g=__game;g.cam.dist=15;g.cam.pitch=.95;g.placeCam(.1,true);g.render();g.render();return 1})()");await b.shot(`${S}/nb-${i}-${h.design}-${n}.png`);}};await run(20);await see('hall');
  await run(400,.05);const p1=await J("return g.neighbors.open.folk.map(f=>[f.busy?f.busy.u.label||f.busy.u.name:f.path?'walking':'standing',f.floor])");console.log('  20 s later:',JSON.stringify(p1));
  await E("(()=>{const g=__game,o=g.neighbors.open,r=o.plan.floors[0].rooms.find(r=>/great|living|parlour|family|lounge/.test(r.id))||o.plan.floors[0].rooms.slice().sort((a,b)=>(b.x1-b.x0)*(b.z1-b.z0)-(a.x1-a.x0)*(a.z1-a.z0))[0],n=o.home.floors[0].nav.nearest(2500+(r.x0+r.x1)/2,2000+(r.z0+r.z1)/2,30)||[o.home.spawn.x,o.home.spawn.z];g.P.x=n[0];g.P.z=n[1];g.snapCam();return 1})()");await run(6);await see('living');
  if(a.floors>1){await E("(()=>{const o=__game.neighbors.open.home,s=o.stairPoints().find(q=>q.floor===0);__game.P.x=s.go[0];__game.P.z=s.go[1];__game.act('stairs',s);return 1})()");await run(200,.05);const f=await E('__game.neighbors.open.home.floor');ok(f===1,'up the stairs to floor '+f);await see('up');
    await E("(()=>{const o=__game.neighbors.open.home,s=o.stairPoints().find(q=>q.floor===1&&q.to===0);__game.act('stairs',s);return 1})()");await run(200,.05);ok(await E('__game.neighbors.open.home.floor')===0,'and back down');}
  const lamps=await J("return {on:g.neighbors.lamps.filter(l=>l.parent).length}");ok(lamps.on===8,'the same 8 lamps in every house');
  await E('__game.leaveHome();1');await run(40,.05);const o=await J("return {mode:g.P.mode,d:Math.hypot(g.P.x-("+h.go[0]+"),g.P.z-("+h.go[1]+"))}");ok(o.mode==='city'&&o.d<2,'out the front door onto the step');await run(80,.05);
  const e=await J("return {open:!!g.neighbors.open,nb:!!g.homes&&!!g.homes.nb,uses:g.amen?g.amen.spots.filter(s=>s.area==='home:nb').length:0,z:__stream.zones}");ok(!e.open&&!e.nb&&!e.uses&&e.z<=z0+2,'the house is taken down, nothing left behind '+JSON.stringify([e,z0]));}
ok(!b.errors.length,'no errors '+String(b.errors.slice(0,2)).slice(0,300));console.log(bad?`${bad} FAILED`:'ALL PASS');await b.close();process.exit(bad?1:0);
