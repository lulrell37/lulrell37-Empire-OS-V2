// Empire International Airport (owner's build list, 2026-12-22: "its own area reached by travel, with a terminal (check-in, gates, waiting
// lounges), runways and taxiways, planes parked at gates and taking off / landing, a control tower, hangars, parking and a drop-off loop.
// Real modelled planes and buildings, no box stand-ins"). Right across the river from downtown, the runway along the water.
// This file is numbers only (tests, the map and the walking grid read it): where everything stands, and the two flights' timetable.
// North is -z: the runway by the river, then the taxiway, the apron with its gates, the terminal (its doors to the south), the drop-off
// loop, the car park. Models: tools/city/airport.py. airport.js draws the ground.
export const AIRPORT={box:[-780,104,-236,318],term:{x:-515,z:250},rwy:{x0:-772,x1:-262,z:128,hw:15},taxi:{z:162,hw:9},links:[-742,-590,-430,-282],apron:[-752,162,-402,239]};
const {term,rwy,taxi}=AIRPORT;
export const GATES=[-60,-20,20,60].map((dx,i)=>({n:'A'+(i+1),x:term.x+dx,z:208}));
export const KERB_Y=.15;
// the pavements he stands on a kerb above the road: along the terminal, the island in the loop
export const WALKS={front:[-598,261.6,-432,271],island:[-578,282.2,-452,285.8]};
const inR=(b,x,z)=>x>b[0]&&x<b[2]&&z>b[1]&&z<b[3];
export const airportY=(x,z)=>inR(WALKS.front,x,z)||inR(WALKS.island,x,z)?KERB_Y:0;
// car park: two rows either side of an aisle, nose in
export const LOT={x0:-588,x1:-442,z0:297.5,z1:314.5,stall:2.7};
export function stalls(){const o=[],n=Math.floor((LOT.x1-LOT.x0)/LOT.stall);for(let i=0;i<n;i++){const x=LOT.x0+(i+.5)*LOT.stall;if(i%14===13)continue;/* a planted island */o.push({x,z:LOT.z0+2.5,yaw:Math.PI,row:0},{x,z:LOT.z1-2.5,yaw:0,row:1});}return o;}

// ---- the flights: two aeroplanes, each: at its gate, pushed back, out along the taxiway, off to the west, away, in again from the east
// over the river, down, off at the far end, back along the taxiway to the same gate. Pure function of the clock.
const R=26,V={push:1.7,taxi:9,turn:4.6,vr:52,app:50};
const arc=(cx,cz,r,a0,a1,n=14)=>Array.from({length:n+1},(_,i)=>{const a=a0+(a1-a0)*i/n;return [cx+r*Math.cos(a),0,cz+r*Math.sin(a)];});
const line=(pts)=>{const o=[{x:pts[0][0],y:pts[0][1],z:pts[0][2],s:0}];for(let i=1;i<pts.length;i++){const p=pts[i],q=o[o.length-1],d=Math.hypot(p[0]-q.x,p[2]-q.z);if(d<1e-4)continue;o.push({x:p[0],y:p[1],z:p[2],s:q.s+d});}return o;};
function along(L,s){let i=1;while(i<L.length-1&&L[i].s<s)i++;const a=L[i-1],b=L[i],t=Math.max(0,Math.min(1,(s-a.s)/(b.s-a.s||1)));
  return {x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t,z:a.z+(b.z-a.z)*t,dx:b.x-a.x,dz:b.z-a.z,dy:b.y-a.y,ds:b.s-a.s};}
const PI=Math.PI,tz=taxi.z,rz=rwy.z,E=-282,W=-742,r=14;
function legs(g){const gx=g.x,gz=g.z,into=[...arc(gx-R,tz+R,R,-PI/2,0),[gx,0,gz]];   // east along the taxiway, round to the right, nose to the terminal
  const push=[...into].reverse().concat([[gx-R-10,0,tz]]);
  const out=[[gx-R-10,0,tz],[E-r,0,tz],...arc(E-r,tz-r,r,PI/2,0),[E,0,rz+r],...arc(E-r,rz+r,r,0,-PI/2)];
  const roll=[[E-r,0,rz],[-548,0,rz]],climb=[[-548,0,rz],[-600,2.5,rz],[-680,14,rz],[-800,38,rz],[-1000,80,rz],[-1500,185,rz]];
  const glide=[[760,64,rz],[-300,5.2,rz],[-332,1.4,rz],[-352,0,rz]],stop=[[-352,0,rz],[W+r,0,rz]],back=[[W+r,0,rz],...arc(W+r,rz+r,r,-PI/2,-PI),[W,0,tz-r],...arc(W+r,tz-r,r,PI,PI/2),[gx-R,0,tz]];
  return [['push',push,V.push,V.push,-1],['out',out,V.taxi,V.taxi],['line',null,5],['takeoff',roll,.5,V.vr],['climb',climb,V.vr,78],['away',null,38],['approach',glide,V.app,V.app],['rollout',stop,V.app,V.turn],['back',back,V.taxi,V.taxi],['gate',into,V.turn,.8]].map(([name,p,a,b,dir=1])=>{
    if(!p)return {name,T:a};const L=line(p),len=L[L.length-1].s;return {name,L,len,v0:a,v1:b,dir,T:2*len/(a+b)};});}
const PLANS=[{id:'airliner',gate:1},{id:'airliner_b',gate:3}].map(f=>{const S=legs(GATES[f.gate]);return {...f,S,busy:S.reduce((t,q)=>t+q.T,0)};});
const PARKED=62;export const CYCLE=Math.max(...PLANS.map(p=>p.busy))+PARKED;
export const OFFSET=.73;   // the second flight runs most of a round behind the first (test-airport.mjs: they never come within a wingspan of each other)
export function flightAt(i,clock,offset=OFFSET){const P=PLANS[i],g=GATES[P.gate];let t=(((clock+i*offset*CYCLE)%CYCLE)+CYCLE)%CYCLE;const stay=CYCLE-P.busy;
  if(t<stay)return {id:P.id,phase:'parked',x:g.x,y:0,z:g.z,yaw:0,pitch:0,roll:0,v:0,left:stay-t};t-=stay;
  for(const q of P.S){if(t>=q.T){t-=q.T;continue;}
    if(!q.L){if(q.name==='away')return {id:P.id,phase:'away',gone:true,x:0,y:0,z:0,yaw:0,pitch:0,roll:0,v:0};return {id:P.id,phase:q.name,x:E-r,y:0,z:rz,yaw:-PI/2,pitch:0,roll:0,v:0};}
    const a=(q.v1-q.v0)/q.T,s=Math.min(q.len,q.v0*t+.5*a*t*t),v=q.v0+a*t,p=along(q.L,s),h=Math.max(.05,Math.min(5,s,q.len-s)),b=along(q.L,Math.min(q.len,s+h)),c=along(q.L,Math.max(0,s-h));   // heading from up to 5 m either side, so a turn is smooth
    let dx=b.x-c.x,dz=b.z-c.z;let yaw=Math.atan2(dx*q.dir,dz*q.dir),pitch=0;
    if(q.name==='climb')pitch=Math.min(.21,.03+s/420);else if(q.name==='takeoff')pitch=Math.max(0,(s/q.len-.82)/.18)*.06;else if(q.name==='approach')pitch=s>q.len-52?.075*(1-Math.max(0,s-(q.len-20))/20*.5):.045;else if(q.name==='rollout')pitch=Math.max(0,.037*(1-s/45));
    return {id:P.id,phase:q.name,x:p.x,y:p.y,z:p.z,yaw,pitch,roll:0,v};}
  return {id:P.id,phase:'parked',x:g.x,y:0,z:g.z,yaw:0,pitch:0,roll:0,v:0,left:stay};}
export const FLIGHTS=PLANS.length;

// ---- what stands there: FrontsKit items {id,x,y,z,yaw,obb}
// the same aeroplanes as seen from inside, through the gates' glass (venues.js puts the inside at VN, a floor above the apron)
export function apronView(ox,oz){return [['airliner',-26.9],['airliner_b',18.1]].flatMap(([id,x])=>[{id,x:ox+x,y:-3.75,z:oz-50,yaw:0,area:'airport',view:true},{id:'jetbridge',x:ox+x+4.4,y:-3.75,z:oz-21.8,yaw:0,area:'airport',view:true}]).concat([{id:'bagtrain',x:ox-4,y:-3.75,z:oz-36,yaw:Math.PI/2,area:'airport',view:true},{id:'fueltruck',x:ox+39,y:-3.75,z:oz-46,yaw:.2,area:'airport',view:true}]);}
export function airportItems(){const o=[],put=(id,x,z,yaw=0,obb,y=0)=>o.push({id,x,y,z,yaw,...(obb?{obb}:{}),area:'airport'});
  put('terminal',term.x,term.z,0,[[0,0,34.2,12.2],[-54,-1.7,20.4,10.6],[54,-1.7,20.4,10.6],...[-31.5,-22.5,-13.5,-4.8,4.8,13.5,22.5,31.5].map(x=>[x,17.2,.55,.55])],KERB_Y);
  for(const g of GATES)put('jetbridge',g.x+4.4,236.2,0,[[0,-1.2,1.9,1.9],[0,-10.2,2.1,.6],[2.25,-10.2,.7,2.6]]);
  const plane=[[0,0,2,18.6]];
  put('airliner',GATES[0].x,GATES[0].z,0,plane);put('airliner_b',GATES[2].x,GATES[2].z,0,plane);
  for(let i=0;i<FLIGHTS;i++)o.push({id:PLANS[i].id,x:GATES[PLANS[i].gate].x,y:0,z:GATES[PLANS[i].gate].z,yaw:0,area:'airport',flight:i});
  put('fueltruck',GATES[0].x-9.5,212,PI,[[0,0,1.4,4.2]]);put('bagtrain',GATES[0].x+7.6,199,.12,[[0,0,.9,4.7]]);put('bagtrain',GATES[2].x-7.4,214,PI-.1,[[0,0,.9,4.7]]);put('fueltruck',-618,226,PI/2,[[0,0,1.4,4.2]]);put('bagtrain',-548,232.6,PI/2,[[0,0,.9,4.7]]);put('bagtrain',-470,232.8,-PI/2,[[0,0,.9,4.7]]);
  for(const x of [-628,-682])put('hangar',x,241,PI,[[-23,-20,.5,20.4],[23,-20,.5,20.4],[0,-40,23,.5],[-19,.5,3.8,1],[19,.5,3.8,1]]);
  put('bizjet',-628,263,PI,[[0,0,1.2,9.4]]);put('bizjet',-662,216,PI*.92,[[0,0,1.2,9.4]]);put('bizjet',-692,215,PI*.92,[[0,0,1.2,9.4]]);
  put('controltower',-392,246,0,[[0,-1,8.6,5.1]]);
  for(const x of [-600,-555,-475,-430])put('apronmast',x,x===-600||x===-430?234:236,0,[[0,0,.45,.45]]);put('apronmast',-742,232,0,[[0,0,.45,.45]]);
  put('windsock',-470,108.2);put('papi',-352,105.5,PI/2);
  put('roadsign',-330,277,PI/2,[[-8.2,0,.45,.45],[8.2,0,.45,.45]]);
  for(let x=rwy.x0;x<=rwy.x1+1;x+=30)for(const s of [-1,1])put('rwylight',x,rwy.z+s*(rwy.hw+1.6));
  for(let x=-752;x<=-270;x+=24){if(AIRPORT.links.some(l=>Math.abs(l-x)<13+9))continue;put('taxilight',x,taxi.z-taxi.hw-1.2);if(x>-400)put('taxilight',x,taxi.z+taxi.hw+1.2);}
  for(const l of AIRPORT.links)for(const s of [-1,1])put('taxilight',l+s*10.4,148);
  return o;}
export const airportLights=()=>[...GATES.map(g=>({x:g.x,y:.05,z:214,r:34,k:13})),...[-640,-690].map(x=>({x,y:.05,z:222,r:30,k:11})),...[-20,0,20].flatMap(d=>[{x:term.x+d,y:KERB_Y+.03,z:265,r:11,k:10}]),...[-1,1].flatMap(s=>[1,2].map(k=>({x:term.x+s*k*11+s*3,y:.05,z:275,r:16,k:9}))),...[-570,-540,-510,-480,-455].map(x=>({x,y:.05,z:306,r:17,k:9})),{x:-392,y:.05,z:254,r:10,k:5}];
// closed to walking: everything but this, then the runway, the river side and what stands there
export function airportNav(nav){const [x0,z0,x1,z1]=AIRPORT.box;nav.block(x0+4,152,x1-4,z1-4,1);
  for(const [a,b,c,d] of FENCES)nav.block(Math.min(a,c)-.3,Math.min(b,d)-.3,Math.max(a,c)+.3,Math.max(b,d)+.3,0);}
// chain-link: [x0,z0,x1,z1]. The one gap, 5 m wide between the hangar and the terminal, is the way out to the aeroplanes
export const FENCES=[[-778,106,-242,106],[-778,106,-778,251],[-778,251,-705.6,251],[-658.6,251,-651.6,251],[-604.4,251,-600.4,251],[-595.4,251,-589.4,251],[-440.6,251,-400.8,251],[-383.2,251,-246,251],[-246,251,-246,146]];
