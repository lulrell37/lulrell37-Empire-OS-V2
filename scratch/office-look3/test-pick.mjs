// node test-pick.mjs : the hit-box maths in src/pick.js, no browser (owner, 2026-12-13: taps on the top of the bed, on people
// walking by, and the walk into a bathroom on a coarse grid).
import * as THREE from 'three';import {boxOf,pickByRay,pickPeople,personWins,reachNear,routeTo} from './src/pick.js';import {Nav} from './src/util.js';
let fails=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fails++;};
// a camera high up and behind, looking down at a point, like the game's
const rayTo=(x,y,z,from=[0,20,25])=>{const o=new THREE.Vector3(...from);return new THREE.Ray(o,new THREE.Vector3(x,y,z).sub(o).normalize());};
const bed={k:'bed',x:-5.6,z:-3.2,r:2.2,box:[-6.8,0,-4.8,-4.4,1,-1.6]},door={k:'hdoor',x:0,z:4.3,r:2.2,box:[-1.4,0,4.9,1.4,.5,5.5]};
// the bed: its top middle, its far (head) end on top, its side and its foot
for(const [n,p] of [['top middle',[-5.6,1,-3.2]],['head end on top',[-5.6,.95,-4.6]],['far side',[-6.8,.6,-3.2]],['foot',[-5.6,.5,-1.6]]])
  ok(pickByRay(rayTo(...p),[bed,door])===bed,'bed: a ray to its '+n+' picks the bed');
// the old point (past the foot corner) is gone: a tap on the top middle was 2.97 m from it, over its 2.6 m radius
ok(Math.hypot(-5.6-(-3.6),-3.2-(-1))>2.6,'(the old bed point really was out of reach of a tap on the top of the bed)');
// empty floor next to things picks nothing
ok(pickByRay(rayTo(1,0,2.5),[bed,door])===null,'a ray to empty floor between the bed and the door picks nothing');
ok(pickByRay(rayTo(-2.5,0,-3.2),[bed])===null,'a ray to the floor a metre beside the bed picks nothing');
// two in line: the nearer one wins, and res.t says how far
{const a={x:0,z:0,r:1,box:[-.5,0,-.5,.5,1,.5]},b={x:0,z:-3,r:1,box:[-.5,0,-3.5,.5,2,-2.5]},res={};const got=pickByRay(rayTo(0,.5,0,[0,1,10]),[b,a],()=>0,Infinity,res);
  ok(got===a&&res.t>8&&res.t<10,'two things on one line: the one in front wins ('+res.t.toFixed(2)+' m)');}
// a floor height is honoured (the office floor is high up)
{const it={x:0,z:0,r:1,box:[-.5,0,-.5,.5,1,.5]};ok(pickByRay(rayTo(0,60.5,0,[0,80,20]),[it],()=>60)===it&&pickByRay(rayTo(0,.5,0),[it],()=>60)===null,'boxes stand on their own floor (office at 60 m)');}
// no box of its own: a generous one from the radius, never smaller than 1 m across
{const b=boxOf({x:0,z:0,r:.2},0);ok(b.max.x-b.min.x>=1&&b.max.y>=2.5,'a thing with no box gets one from its radius (at least 1 m across, 2.8 m tall)');}
// people: a ray to the head or the chest picks the walker there; the nearest along the ray wins
{const L=[{id:'r1',x:0,z:0,y:0},{id:'r2',x:0,z:-1.5,y:0}];
  ok(pickPeople(rayTo(0,1.7,0),L).id==='r1','people: a ray to a head picks that person');ok(pickPeople(rayTo(0,1.1,-1.5,[0,1.2,30]),[L[1]]).id==='r2','people: a ray to a chest picks that person');
  ok(pickPeople(rayTo(3,0,0),L)===null,'people: a ray to the ground beside them picks nobody');
  ok(pickPeople(rayTo(0,1,-1.5,[0,1,30]),L).id==='r1','people: one in front of another gets the tap');
  ok(pickPeople(rayTo(0,1.7,0),[{...L[0],visible:false}])===null,'people: a hidden one is never picked');
  ok(pickPeople(rayTo(0,61.7,0,[0,80,20]),[{x:0,z:0,y:60}])!==null,'people stand at their own height (y)');}
// a club's doorway (its box reaches 1.7 m out over the pavement) and people round it: in front of the door they get the tap, behind it the door does, and a tap on the bare door is the door's
{const dr={k:'venue',x:0,z:0,r:3.4,box:[-1.7,0,-1.7,1.7,3.2,1.7]},win=(z,y=1.2)=>{const ray=rayTo(0,y,z,[0,3,9]),A={},B={};pickPeople(ray,[{x:0,z,y:0}],undefined,A);pickByRay(ray,[dr],()=>0,Infinity,B);return personWins(A,B);};
  ok(win(2.4)&&win(1.2)&&win(.6),'somebody standing in front of a club door gets the tap, inside its box too');ok(!win(-3.2,.4),'somebody on the far side of the door does not');
  {const booth={k:'use',x:0,z:0,r:2,box:[-1.6,0,-1.2,1.6,1.35,1.2]},ray=rayTo(0,.95,-.7,[0,2.6,6]),A={},B={};pickPeople(ray,[{x:0,z:-.7,y:0,h:1.4}],undefined,A);pickByRay(ray,[booth],()=>0,Infinity,B);ok(personWins(A,B),'somebody sitting in a booth gets the tap, not the table');}
  {const r=rayTo(-2.5,1.2,1,[.7,1.8,1]),A={},B={};pickPeople(r,[{x:-2.5,z:1,y:0}],undefined,A);pickByRay(r,[dr],()=>0,Infinity,B);ok(personWins(A,B),'the view inside the doorway box, looking along the line: the person gets the tap');}const B={},A={};const r=rayTo(0,1.2,0,[0,3,9]);pickPeople(r,[{x:3,z:1,y:0}],undefined,A);ok(pickByRay(r,[dr],()=>0,Infinity,B)===dr&&!personWins(A,B),'the door itself still opens with nobody in the way');}
// the walk to a fixture on a coarse grid: a 2 m grid with a sealed room still gets him there through its doorway
{const n=new Nav(-10,-10,10,10,2);n.block(0,0,10,.5,0);n.block(0,0,.5,10,0); // a room x 0..10, z 0..10 behind thin walls the 2 m cells make solid
  const spot={go:[3,3],via:[[1,-1],[1,1]]};ok(!n.path(-6,-6,3,3)||Math.hypot(n.path(-6,-6,3,3).slice(-1)[0][0]-3,n.path(-6,-6,3,3).slice(-1)[0][1]-3)>1,'(setup: the grid alone has no way into the room)');
  const r=routeTo(n,-6,-6,spot);ok(r&&r.slice(-3).map(p=>p.join(',')).join(' ')==='1,-1 1,1 3,3','routeTo: grid to the nearest reachable point, then the doorway outside, inside, and the spot');
  ok(routeTo(n,-6,-6,{go:[-4,-4]}).slice(-1)[0].join(',')!=='','routeTo: an open spot is a plain grid path');
  ok(routeTo(n,-6,-6,{go:[60,60]},{maxGap:7})===null,'routeTo: nothing within reach -> null (the game says so, never silence)');
  const rn=reachNear(n,-6,-6,3,3);ok(rn&&rn[2]<4.5&&(rn[0]<0||rn[1]<0),'reachNear finds the reachable cell nearest the target, outside the sealed room ('+(rn&&rn.map(v=>v.toFixed(1)).join(','))+')');}
console.log(fails?`${fails} FAILED`:'ALL PASS');process.exit(fails?1:0);
