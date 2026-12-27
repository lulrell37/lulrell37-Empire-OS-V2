// node test-crash.mjs : cars colliding and taking damage, the rules only (crashCore.js, traffic.js goRound), no browser. In the game: test-crash-game.mjs
import {Crash,overlap,lossAt,whiplash,wear,repairCost,hurtCar,fresh,sideOf,okDmg} from './src/crashCore.js';
let fails=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fails++;};
const B=(x,z,yaw)=>({x,z,yaw,hl:2.1,hw:.9});
ok(!overlap(B(0,0,0),B(2,0,0)),'side by side in their lanes: no contact');ok(overlap(B(0,0,0),B(0,4,0)),'nose into tail touches');ok(!overlap(B(0,0,0),B(0,4.3,0)),'bumper to bumper in a queue does not');
{const h=overlap(B(0,0,0),B(0,4,0));ok(h.n[1]>.99&&Math.abs(h.depth-.2)<1e-6&&Math.abs(h.x)<.01&&Math.abs(h.z-2)<.2,'it knows where and which way');}
ok(lossAt(1)===0&&lossAt(5)>2&&lossAt(20)>45&&lossAt(99)<=95,'damage grows with speed, a nudge costs nothing');ok(whiplash(5)===0&&whiplash(15)>15&&whiplash(60)===45,'he is hurt only by a real crash');
ok(wear(fresh())===1&&wear({hp:0,d:[1,1,1,1]})>.2,'a wreck still limps');ok(repairCost(fresh())===0&&repairCost({hp:50,d:[1,0,0,0]},38000)===4750&&repairCost({hp:50,d:[1,0,0,0]})===1750,'the bill follows damage and price');
ok(sideOf(0,0,1)===0&&sideOf(0,0,-1)===1&&sideOf(0,1,0)===2&&sideOf(0,-1,0)===3,'front, rear, left, right');ok(!okDmg({hp:'x'})&&hurtCar({hp:'x'},0,10).hp===90,'a broken save record starts fresh');
const world=(free=()=>true)=>{const c=new Crash({size:()=>({hl:2.2,hw:.9,m:1}),free});c.his=(o,driving=true)=>({o,hl:2.1,hw:.9,m:1,driving,move:(x,z,y)=>{if(!free(x,z))return false;o.x=x;o.z=z;o.yaw=y;return true;}});return c;};
const run=(c,his,cars,parked,s,drive=true)=>{for(let t=0;t<s;t+=1/60){const o=his.o;if(drive&&his.driving){o.x+=Math.sin(o.yaw)*o.v/60;o.z+=Math.cos(o.yaw)*o.v/60;}c.step(1/60,his,cars,parked);for(const q of cars)if(q.hitStop>0){q.hitStop-=1/60;q.v=Math.max(0,q.v-9/60);}}};
{const c=world(),o={x:0,z:0,yaw:0,v:15},t={id:1,x:0,z:12,yaw:0,v:0};run(c,c.his(o),[t],[],1.2);const e=c.events[0];
  ok(c.events.length===1&&e.his===o&&e.side===0,'rear-ending a stopped car is one crash, on his front');ok(o.v<8&&o.dmg.hp<85&&o.dmg.d[0]>.2&&t.dmg.d[1]>.2,`his front and its rear are dented (${o.dmg.hp.toFixed(0)}%, ${t.dmg.hp.toFixed(0)}%)`);
  ok(t.ko&&t.ko.z>.5&&t.hitStop>5,`it's shoved ${t.ko.z.toFixed(1)} m out of its place and stops`);ok(!overlap({...o,hl:2.1,hw:.9},{...t,hl:2.2,hw:.9}),'they end up apart, never inside each other');
  t.hitStop=0;t.v=4;o.x=50;o.v=0;for(let i=0;i<900;i++){const k={...(t.ko||{x:0,z:0})};c.step(1/60,c.his(o),[t],[]);}ok(!t.ko,'afterwards it drives back onto its line');}
{const c=world(),o={x:0,z:0,yaw:0,v:14},p={id:'p',x:.9,z:10,yaw:0,parked:true};run(c,c.his(o),[],[p],2);ok(p.dmg&&(Math.abs(p.yaw)>.01||p.z>10.2)&&isFinite(p.x+p.z+p.yaw),'a parked car is dented, shoved and turned when clipped off centre');}
{const c=world(),o={x:0,z:0,yaw:0,v:0},t={id:3,x:-6,z:0,yaw:Math.PI/2,v:12};for(let i=0;i<60;i++){t.x+=t.v/60;c.step(1/60,c.his(o),[t],[]);}ok(o.dmg&&o.dmg.d[3]>.1&&o.x>.2&&o.ko,'T-boned: hit on the side it came from, and pushed sideways');}
{const c=world(),o={x:0,z:0,yaw:0,parked:true},t={id:4,x:0,z:-8,yaw:0,v:10};for(let i=0;i<60;i++){t.z+=t.v/60;c.step(1/60,c.his(o,false),[t],[]);}ok(o.dmg&&o.dmg.d[1]>.1&&o.z>.1,'his parked car takes it too');}
{const c=world((x,z)=>z<14),o={x:0,z:0,yaw:0,v:18},t={id:5,x:0,z:11.5,yaw:0,v:0};run(c,c.his(o),[t],[],2);ok(o.z<12&&t.z<14.1&&!overlap({...o,hl:2.1,hw:.9},{...t,hl:2.2,hw:.9}),'against a wall: neither goes through it or stays inside the other');}
{const c=world(),o={x:500,z:0,yaw:0,v:0},a={id:6,x:0,z:0,yaw:0,v:5},b={id:7,x:0,z:5,yaw:0,v:0};for(let i=0;i<60;i++)c.step(1/60,c.his(o),[a,b],[]);ok(!a.dmg&&!b.dmg&&!c.count,'traffic left alone on its lanes never crashes by itself');}
{const c=world(),o={x:0,z:0,yaw:0,v:16},a={id:8,x:0,z:9,yaw:0,v:0},b={id:9,x:0,z:13.9,yaw:0,v:0};run(c,c.his(o),[a,b],[],2);ok(a.dmg&&b.dmg,'a car knocked into the next one: a pile-up');}
{const c=world(),o={x:0,z:0,yaw:0,v:16},a={id:10,x:.2,z:9,yaw:.1,v:0};run(c,c.his(o),[a],[],1);c.step(0,c.his(o),[a],[]);c.step(1/60,null,[],[]);ok(c.loose.size===0,'cars that are gone are forgotten');}
{const c=world(),o={x:0,z:0,yaw:0,v:14};c.wall({...c.his(o),o,x:0,z:0,yaw:0,his:true},14,0,1);const e=c.events.find(e=>e.kind==='wall');ok(!!e&&Array.isArray(e.n)&&e.n.length===2&&e.n.every(isFinite),'every crash says which way it went, a wall too (it stopped the game, 2026-12-27) '+JSON.stringify(e&&e.n));}
console.log(fails?fails+' FAILED':'ALL PASS');process.exit(fails?1:0);
