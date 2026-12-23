// Empire Hills' estates (the world plan: "gated estates on the slopes"; owner, 2026-12-22: "Dion's house should be huge and has a swimming
// pool surrounding the home"), numbers only: the map, the walking grid, the swimming and the tests read it. Models: tools/city/hills.py.
// hillsHomes.js draws the ground and the water, dionIn.js holds the inside.
import {addPad,addShape,LAKE,lakeIn,lakeEdge} from './hills.js';
const PI=Math.PI;
export const spin=(o,lx,lz)=>[o.x+lx*Math.cos(o.yaw)+lz*Math.sin(o.yaw),o.z-lx*Math.sin(o.yaw)+lz*Math.cos(o.yaw)];
export const unspin=(o,x,z)=>{const dx=x-o.x,dz=z-o.z,c=Math.cos(o.yaw),s=Math.sin(o.yaw);return [dx*c-dz*s,dx*s+dz*c];};
// how far inside a rounded rectangle a point is (negative = outside); r = [front-left, front-right, back-right, back-left] or one number
export function inset(lx,lz,[x0,z0,x1,z1],r){const cx=(x0+x1)/2,cz=(z0+z1)/2,a=Math.abs(lx-cx)-(x1-x0)/2+r,b=Math.abs(lz-cz)-(z1-z0)/2+r;return -(Math.hypot(Math.max(a,0),Math.max(b,0))+Math.min(Math.max(a,b),0)-r);}

// ---- Dion's mansion. Its front looks west, down the drive to Empire Hills Drive. Local metres: x to its right hand as you leave by the front
// door is -x; z out of the front door; the lawn is 0.
export const DION={x:-1006,z:-836,yaw:-PI/2,T:1.5,floor:1.65,water:1.41,basin:.06,
  terrace:[-32,-32,32,27],terraceR:5,pool:[-28,-27,28,22],poolR:6,island:[-21.5,-16.5,21.5,16.5],islandR:4,house:[-18,-13,18,13],
  bridges:[[-2.6,16.5,2.6,22],[9.4,-27,13,-16.5]],steps:[-4.5,27,4.5,31.4],
  court:{lz:54,rx:22,rz:17},gate:92,road:98.4,drive:6.2,garage:{lx:-38,lz:54},stalls:{lx0:22.5,lx1:30,lz:[44.4,49.2,54,58.8,63.6]},lot:[-55,-56,55,93]};
export const dionLocal=(x,z)=>unspin(DION,x,z);
const D=DION;
// his front door, where he stands to use it, and the terrace doors at the back
export const DION_DOOR={at:spin(D,0,13.2),go:spin(D,0,15),back:spin(D,-4,-15),yaw:D.yaw};
export const inPool=(lx,lz,m=0)=>inset(lx,lz,D.pool,D.poolR)>m&&-inset(lx,lz,D.island,D.islandR)>m;
export const onBridge=(lx,lz,m=0)=>D.bridges.some(([a,b,c,d])=>lx>a-m&&lx<c+m&&lz>b-m&&lz<d+m);
// the ground under his feet; null off the terrace
export function dionY(x,z){const [lx,lz]=dionLocal(x,z);if(Math.abs(lx)>33||lz>32||lz<-33)return null;
  if(lz>=27&&Math.abs(lx)<4.7)return Math.max(0,D.T*(1-(lz-27)/4.2));
  return inset(lx,lz,D.terrace,D.terraceR)>0?D.T:null;}
// flat ground under the whole lot, before the height map is made (hills.js buildHills)
{const [a,b]=spin(D,D.lot[0]+3,D.lot[3]-4),[c,d]=spin(D,D.lot[2]-3,D.lot[1]);addPad(Math.min(a,c),Math.min(b,d),Math.max(a,c),Math.max(b,d),14);}

// ---- S.T.E.P.H.A.N.I.E.'s house (owner, 2026-12-22: "big big modern house with a lot of tech… a garden in the back that is growing money trees…
// her house should be by some water"). It faces the valley road (north); behind it the money-tree garden runs down to Mirror Lake and her jetty.
// Models: tools/city/steph.py. stephIn.js holds the inside, labIn.js the lab under it. Local metres as for Dion's: z out of the front door.
export const STEPH={x:-991,z:-714,yaw:PI,floor:.45,levels:[.45,4.85,9.05],house:[-21,-12,21,12],base:[-22.7,-13.8,22.7,13.6],gate:33,road:42,drive:6.2,
  court:{lz:23.5,rx:15,rz:7.2},stalls:[[22.4,20.6],[22.4,25.4]],jetty:{lx:-8,lz:-62.4,len:19},kennel:[14,-21],lot:[-36,-62,46,33],
  trees:[-1,1].flatMap(s=>[0,1,2].flatMap(j=>[0,1,2].map(i=>[-8+s*(6.4+i*5.6),-27.5-j*7.4])))};
const H=STEPH;
export const stephLocal=(x,z)=>unspin(H,x,z);
export const STEPH_DOOR={at:spin(H,0,12.2),go:spin(H,0,14.6),back:spin(H,0,-15),yaw:H.yaw};
const onJetty=(lx,lz,m=0)=>{const a=Math.abs(lx-H.jetty.lx),d=H.jetty.lz-lz;return (d>-.6-m&&d<14.2&&a<1.3+m)||(d>=13.8-m&&d<H.jetty.len+m&&a<5+m);};
// the ground under his feet there; null on the lawn
export function stephY(x,z){const [lx,lz]=stephLocal(x,z);if(Math.abs(lx)>30||lz>18||lz<-84)return null;
  if(onJetty(lx,lz)){const d=H.jetty.lz-lz;return d<.6?.42*Math.max(0,(d+.6)/1.2):.42;}
  if(lz>=13.6&&lz<16.3&&Math.abs(lx)<5.4)return H.floor*(1-(lz-13.6)/2.7);
  if(lz<=-13.6&&lz>-16&&Math.abs(lx)<5.4)return H.floor*(1-(-13.6-lz)/2.4);
  return inset(lx,lz,H.base,5)>0?H.floor:null;}
// 1 = he can stand there, 0 = not, null = as the lawn is
export function stephWalk(lx,lz){const a=Math.abs(lx);if(onJetty(lx,lz,.2))return 1;
  if(a<5&&((lz>12.4&&lz<17)||(lz<-12.4&&lz>-17)))return 1;           // the steps and the landings, front and back
  if(inset(lx,lz,H.base,5)>-.6)return 0;
  if(H.trees.some(([x,z])=>Math.hypot(lx-x,lz-z)<1.5))return 0;
  return null;}

// ---- Jackie's hillside house (REQUESTS 0c2; owner, 2026-12-22: "modern, not a box, give it some shape… the pool and the view"). On the west slope off
// Summit Lane: the front (east) is level with the road, the floor under it walks out to a pool terrace held up over the drop, the hills falling away behind it.
// Models: tools/city/jackie.py; jackieIn.js holds the inside. Local metres as for the others: z out of the front door, y from the front court.
export const JACKIE={x:-1029,z:-1116,yaw:PI,T:52,floor:.3,levels:[-3.4,.3,4.2],low:-3.45,bed:-5.2,house:[-13,-8,14.4,9.2],
  terrace:[-15.5,-26,19.2,-7.6],pool:[-10,-23.4,6,-15],poolR:.5,water:-3.6,basin:-5.0,spa:[10.6,-19.6,2],steps:[16.4,-8.4,18.8,7.4],porch:[-4,5.6,3,8.6],
  gate:29,road:33.2,drive:5.6,garage:{lx:-20.6,lz:7},pond:[10.5,17.5],lot:[-30,-30,27,31]};
const J=JACKIE;
export const jackieLocal=(x,z)=>unspin(J,x,z);
export const JACKIE_DOOR={at:spin(J,0,5.8),go:spin(J,0,7.4),pool:spin(J,-1,-8.3),poolGo:spin(J,-1,-9.8),yaw:J.yaw};
export const inJPool=(lx,lz,m=0)=>inset(lx,lz,J.pool,J.poolR)>m||J.spa[2]-Math.hypot(lx-J.spa[0],lz-J.spa[1])>m;
{const sm=(a,b,v)=>{const t=Math.max(0,Math.min(1,(v-a)/(b-a)));return t*t*(3-2*t);},out=(v,a,b,p,q)=>v<a?(a-v)/p:v>b?(v-b)/q:0;
  addShape((x,z,h)=>{const [lx,lz]=jackieLocal(x,z);
    // across the road from her gate the land lies open and drops away: nothing there stands above the road (owner, 2026-12-23: "right there should be open")
    if(lz>34&&lz<150&&Math.abs(lx)<150){const c=J.T+.4-.16*Math.max(0,lz-40),k=sm(34,42,lz)*(1-sm(100,150,Math.abs(lx)));if(h>c)h+=(c-h)*k;}
    if(Math.abs(lx)>90||lz>48||lz<-110)return h;
    // the brow: past the pool the hill falls away, so the decks look out over everything (owner, 2026-12-23)
    const side=(1-sm(52,88,Math.abs(lx)))*sm(-4,-24,lz)*(1-sm(-80,-108,lz));if(side>0){const cap=J.T+J.bed-.5-.36*Math.max(0,-26-lz)-.05*Math.max(0,Math.abs(lx)-18);if(h>cap)h+=(cap-h)*side;}
    {const c=J.T+.6-.10*Math.max(0,Math.abs(lx)-32),k=(1-sm(64,90,Math.abs(lx)))*sm(-30,-14,lz);if(h>c)h+=(c-h)*k;}   // …and nothing beside it stands higher
    if(Math.abs(lx)>48||lz<-48)return h;
    h+=(J.T-h)*(1-sm(0,1,Math.hypot(out(lx,-29,24,14,14),out(lz,-4,28,22,10))));                    // the front, level with the road
    return h+(J.T+J.bed-h)*(1-sm(0,1,Math.max(out(lx,-14.6,19.4,3.4,7),out(lz,-25.6,4.9,9,1.9))));});}   // the cut the lower floor and the terrace stand in
const jStep=lz=>J.low*Math.max(0,Math.min(1,(J.steps[3]-lz)/(J.steps[3]-J.steps[1])));
// the ground under his feet there (the pool terrace, the outside steps, the porch); null on the lawn
export function jackieY(x,z){const [lx,lz]=jackieLocal(x,z);const [a,b,c,d]=J.terrace,S=J.steps,Q=J.porch;
  if(lx>S[0]-.2&&lx<S[2]+.2&&lz>=S[1]&&lz<S[3]+.3)return J.T+jStep(lz);
  if(lx>=a&&lx<=c&&lz>=b&&lz<=d)return J.T+J.low;
  if(lx>Q[0]&&lx<Q[2]&&lz>=Q[1]-1&&lz<Q[3]+.9)return J.T+J.floor*Math.max(0,Math.min(1,(Q[3]+.8-lz)/.8));
  return null;}
// 1 = he can stand there, 0 = not, null = as the lawn is
export function jackieWalk(lx,lz){const [a,b,c,d]=J.terrace,S=J.steps,Q=J.porch,G=J.garage;
  if(lx>S[0]&&lx<S[2]&&lz>-9.4&&lz<S[3]+1)return 1;
  if(lx>14&&lx<S[2]+.9&&lz>-8.4&&lz<S[3]+.2)return 0;                       // the steps' own walls
  if(lz<=-8.3&&lx>a-.6&&lx<c+.6&&lz>b-.6){if(inset(lx,lz,J.terrace,.3)<.7)return 0;if(inJPool(lx,lz,-.15))return 0;return JFURN.some(([p,q,u,v])=>lx>p&&lx<u&&lz>q&&lz<v)?0:1;}
  if(lx>Q[0]+.4&&lx<Q[2]-.2&&lz>6&&lz<Q[3]+1.4)return 1;
  if(lx>-15.4&&lx<16.4&&lz>-8.4&&lz<(lx>3?10.8:9))return 0;
  if(lx>2.7&&lx<4.1&&lz>5&&lz<10.6)return 0;                               // the long wall
  if(lx<-14&&lx>-27.2&&lz>3&&lz<11.4)return 0;                             // the garage
  if(Math.hypot((lx-J.pond[0])/4.4,(lz-J.pond[1])/3.1)<1)return 0;
  return null;}
const JFURN=[[-9.4,-13.6,-2.4,-11.2],[9.6,-13.4,14.4,-9.4]];                // the loungers, the fire table

// ---- what stands on the lot
let ITEMS=null;
export function hillsItems(){if(ITEMS)return ITEMS;const o=[],put=(id,lx,lz,yaw=0,obb,more)=>{const [x,z]=spin(D,lx,lz);o.push({id,x,y:0,z,yaw:D.yaw+yaw,...(obb?{obb}:{}),area:'empirewood',...more});};
  put('dion_house',0,0);put('dion_court',0,0);put('dion_terrace',0,0,0,[[-5.25,29.2,.7,2.2],[5.25,29.2,.7,2.2]]);
  put('dion_gate',0,D.gate,0,[[-3.6,0,.45,.45],[3.6,0,.45,.45],...[1,-1].flatMap(s=>[[s*5.2,.4,1,.5],[s*7,1.7,1,.9],[s*8.1,3.6,.6,1.4]])]);
  put('dion_garage',D.garage.lx,D.garage.lz,PI/2,[[0,0,13.7,4.6]]);
  put('dion_fountain',0,D.court.lz,0,[[0,0,6.2,4],[0,0,4,6.2]]);
  // the balcony decks sit 2.5 cm under the floors indoors, whose tops they shared exactly (the two flickered through each other)
  const pH=(id,lx,lz,yaw=0,obb)=>{const [x,z]=spin(H,lx,lz);o.push({id,x,y:/_deck\d/.test(id)?-.025:0,z,yaw:H.yaw+yaw,...(obb?{obb}:{}),area:'empirewood'});};
  pH('steph_house',0,0);pH('steph_deck1',0,0);pH('steph_deck2',0,0);pH('steph_jetty',H.jetty.lx,H.jetty.lz);
  pH('steph_gate',0,H.gate,0,[[-3.75,0,.5,.5],[3.75,0,.5,.5],...[1,-1].flatMap(s=>[[s*5.6,.4,1.2,.6],[s*8,1.6,1.4,1]])]);
  pH('steph_kennel',H.kennel[0],H.kennel[1],0,[[0,0,.95,.8]]);
  H.trees.forEach(([x,z],i)=>pH('money_tree',x,z,i*2.4));
  const pJ=(id,lx,lz,yaw=0,obb)=>{const [x,z]=spin(J,lx,lz);o.push({id,x,y:(J.T)-(/_deck\d/.test(id)?.025:0),z,yaw:J.yaw+yaw,...(obb?{obb}:{}),area:'empirewood'});};
  pJ('jackie_house',0,0);pJ('jackie_deck1',0,0);pJ('jackie_deck2',0,0);pJ('jackie_terrace',0,0);
  pJ('jackie_garage',J.garage.lx,J.garage.lz);pJ('jackie_pond',J.pond[0],J.pond[1]);pJ('jackie_gate',0,J.gate,0,[[-3.4,0,.5,.5],[3.4,0,.5,.5],[-6.6,0,2.8,.3],[6.6,0,2.8,.3]]);
  o[o.length-1].y+=.3;   // the gate stands on the road's verge
  for(const [lx,lz] of [[4.9,9.9],[7.4,9.9],[9.9,9.9],[12.4,9.9],[-5.4,7.4],[-7.6,7.4]])pJ('jackie_planter',lx,lz,0,[[0,0,.45,.45]]);
  // the country club (clubPlan.js): the clubhouse, its covered drive, the terrace with its tables, the tennis courts' nets and fences
  {const C=CLUB.house,pC=(id,lx,lz,yaw=0,obb)=>{const [x,z]=clubAt(lx,lz);o.push({id,x,y:C.y+(id==='club_table'?CLUB.floor:0),z,yaw:C.yaw+yaw,...(obb?{obb}:{}),area:'empirewood'});};
    pC('club_house',0,0,0,CLUB_BLOCKS);pC('club_porch',0,0);pC('club_loggia',0,0);pC('club_terrace',0,0,0,RAIL_BLOCKS);{const [p,q]=CLUB.tennis;o.push({id:'club_tennis',x:(p.x+q.x)/2,y:.05,z:p.z,yaw:0,obb:TENNIS_BLOCKS,area:'empirewood'});}CLUB_TABLES.forEach(([lx,lz],i)=>pC('club_table',lx,lz,i*.7,[[0,0,.8,.8]]));}
  for(const [x,z] of CLUB_LAMPS)o.push({id:'uni_lamp',x,y:hillY(x,z),z,yaw:0,obb:[[0,0,.2,.2]],area:'empirewood'});
  return ITEMS=o;}
// his own cars and his guests', nose to the lawn
export const dionStalls=()=>D.stalls.lz.map(lz=>{const [x,z]=spin(D,(D.stalls.lx0+D.stalls.lx1)/2+.2,lz);return {x,z,yaw:0};});
export const jackieStalls=()=>[[-23,14.2],[-18.3,14.2]].map(([lx,lz])=>{const [x,z]=spin(J,lx,lz);return {x,z,yaw:J.yaw};});
export const stephStalls=()=>H.stalls.map(([lx,lz])=>{const [x,z]=spin(H,lx-2.2,lz);return {x,z,yaw:PI/2};});
// ---- walking: cell by cell, by what the middle of the cell stands on
export function hillsNav(nav){const c=nav.cell,[lx0,lz0,lx1,lz1]=[-34,-34,34,32];
  const P=[[lx0,lz0],[lx1,lz1],[lx0,lz1],[lx1,lz0]].map(q=>spin(D,...q)),x0=Math.min(...P.map(p=>p[0])),x1=Math.max(...P.map(p=>p[0])),z0=Math.min(...P.map(p=>p[1])),z1=Math.max(...P.map(p=>p[1]));
  for(let j=nav.iz(z0);j<=nav.iz(z1);j++)for(let i=nav.ix(x0);i<=nav.ix(x1);i++){const x=nav.cx(i),z=nav.cz(j),v=dionWalk(...dionLocal(x,z));if(v!=null)nav.block(x-c*.1,z-c*.1,x+c*.1,z+c*.1,v);}
  // the lake: he wades to its edge, past that he swims (swim.js)
  for(let j=nav.iz(LAKE.z-44);j<=nav.iz(LAKE.z+44);j++)for(let i=nav.ix(LAKE.x-56);i<=nav.ix(LAKE.x+56);i++){const x=nav.cx(i),z=nav.cz(j);if(lakeIn(x,z)>.4)nav.block(x-c*.1,z-c*.1,x+c*.1,z+c*.1,0);}
  // S.T.E.P.H.A.N.I.E.'s: the house, the steps, the trees, the jetty out over the water
  {const [ax,az]=spin(H,30,18),[bx,bz]=spin(H,-30,-84);for(let j=nav.iz(az);j<=nav.iz(bz);j++)for(let i=nav.ix(ax);i<=nav.ix(bx);i++){const x=nav.cx(i),z=nav.cz(j),v=stephWalk(...stephLocal(x,z));if(v!=null)nav.block(x-c*.1,z-c*.1,x+c*.1,z+c*.1,v);}
    for(const s of [-1,1]){const [p,q]=spin(H,s*10.5,H.gate+2),[u,w]=spin(H,s*34,H.gate+2);nav.block(Math.min(p,u),q-.6,Math.max(p,u),w+.6,0);}}
  // Jackie's: the house, the steps down its side, the terrace round the pool, the garage
  {const [ax,az]=spin(J,20,-28),[bx,bz]=spin(J,-28,13);for(let j=nav.iz(Math.min(az,bz));j<=nav.iz(Math.max(az,bz));j++)for(let i=nav.ix(Math.min(ax,bx));i<=nav.ix(Math.max(ax,bx));i++){const x=nav.cx(i),z=nav.cz(j),v=jackieWalk(...jackieLocal(x,z));if(v!=null)nav.block(x-c*.1,z-c*.1,x+c*.1,z+c*.1,v);}}
  // the hedge along the road, either side of the gate
  for(const s of [-1,1]){const [ax,az]=spin(D,s*9.5,D.gate-1),[bx,bz]=spin(D,s*(D.lot[2]-1),D.gate-1);nav.block(Math.min(ax,bx)-.5,Math.min(az,bz)-.3,Math.max(ax,bx)+.5,Math.max(az,bz)+.3,0);}}
// 1 = he can stand there, 0 = not, null = leave it as the lawn is
export function dionWalk(lx,lz){const a=Math.abs(lx);if(lz>26&&lz<32)return a<4?1:a<6?0:lz<28?0:null;
  if(inset(lx,lz,D.terrace,D.terraceR)<-.4)return null;
  if(onBridge(lx,lz,-.4)||(lx>10&&lx<12&&lz<-16&&lz>-28))return 1;
  if(a<20&&Math.abs(lz)<16)return a<18&&Math.abs(lz)<14?0:1;       // the walk round the house
  if(inPool(lx,lz)||inset(lx,lz,D.island,D.islandR)>0)return 0;
  if(inset(lx,lz,D.terrace,D.terraceR)<.8)return 0;                // the glass rail
  if(lz<-27){if(lz>-30&&FURN.some(([x0,x1])=>lx>x0&&lx<x1))return 0;return lx>18.4&&lx<24.6?0:1;}
  return 1;}
const FURN=[[-25.6,-21.2],[-7.5,2.1]];   // loungers on the back deck; the fire pit is the 18.4..24.6 above
export const hillsLights=()=>{const o=[],p=(lx,lz,y=.05,r=6,k=8)=>{const [x,z]=spin(D,lx,lz);o.push({x,y,z,r,k});};
  p(-5.5,15.6,D.T+.03,5,8);p(5.5,15.6,D.T+.03,5,8);p(0,29,.9,5,5);for(const s of [-1,1]){p(s*3.6,D.gate+1.4,.06,5,8);p(s*8,D.court.lz-12,.06,5,6);p(s*8,D.court.lz+12,.06,5,6);}for(const q of [-8.9,-2.9,2.9,8.9])p(-32,D.garage.lz+q,.06,5,7);p(21.5,-28,D.T+.03,6,7);
  const q=(lx,lz,y=.05,r=6,k=8)=>{const [x,z]=spin(H,lx,lz);o.push({x,y,z,r,k});};
  q(0,14.8,.5,6,8);q(0,-14.8,.5,6,8);for(const s of [-1,1]){q(s*3.8,H.gate+1.2,.06,5,8);q(s*17,H.court.lz,.06,6,6);for(const j of [0,1,2])q(-8+s*1.9,-27.5-j*7.4,.06,4.5,6);}q(-8,H.jetty.lz-16.5,.46,6,7);q(H.kennel[0],H.kennel[1]+2,.05,3.5,5);
  const w=(lx,lz,y=.05,r=6,k=8)=>{const [x,z]=spin(J,lx,lz);o.push({x,y:J.T+y,z,r,k});};w(0,7.8,.33,4.5,8);for(const s of [-1,1])w(s*3.4,J.gate+1,.05,4.5,7);w(-20.6,12.6,.05,6,7);w(8,11.4,.05,5,6);for(const x of [-12,-2,12])w(x,-9.6,J.low+.03,5,7);w(12,-11.4,J.low+.03,4.5,9);w(17.6,6.8,0,3.5,6);
  const g=(lx,lz,y=.18,r=6,k=8)=>{const [x,z]=clubAt(lx,lz);o.push({x,y:CLUB.house.y+y,z,r,k});};for(const q of [-1,1]){g(q*3.2,15,.05,5,9);g(q*3.1,-9.6,.18,5,8);g(q*12.2,-12.6,.18,5,7);g(q*15.8,-12.6,.18,5,7);}for(const c of CLUB.tennis)for(const a of [-9.5,0,9.5])for(const b of [-5,5])o.push({x:c.x+b,y:.08,z:c.z+a,r:9,k:12});for(const [x,z] of CLUB_LAMPS)o.push({x,y:hillY(x,z)+.05,z,r:8,k:10});return o;};
// ---- swimming (swim.js): where the water is, what he has to duck under, and a lap of it
export const SWIMS=[{id:'dion',area:'empirewood',name:"Dion's pool",water:D.water,floor:D.basin,box:(()=>{const [a,b]=spin(D,-28,-27),[c,d]=spin(D,28,22);return [Math.min(a,c),Math.min(b,d),Math.max(a,c),Math.max(b,d)];})(),
  wet:(x,z,m=0)=>{const [lx,lz]=dionLocal(x,z);return inPool(lx,lz,m);},under:(x,z)=>{const [lx,lz]=dionLocal(x,z);return onBridge(lx,lz,.9);},
  lap:[[0,19.2],[20,19.2],[24.8,14],[24.8,-17],[20,-21.7],[-20,-21.7],[-24.8,-17],[-24.8,14],[-20,19.2]].map(q=>spin(D,...q)),lapM:170,lapSay:'A lap round the house…',lapLabel:'🏊 Swim laps round the house'},
  {id:'lake',area:'empirewood',name:'Mirror Lake',water:LAKE.water,floor:LAKE.water-LAKE.deep,box:[LAKE.x-50,LAKE.z-40,LAKE.x+50,LAKE.z+40],
    wet:(x,z,m=0)=>lakeIn(x,z)>m+.5,lap:Array.from({length:14},(_,i)=>lakeEdge(i/14*2*PI,-7)),lapSay:'Once round the lake…',lapLabel:'🏊 Swim round the lake'},
  {id:'jackie',area:'empirewood',name:"Jackie's pool",water:J.T+J.water,floor:J.T+J.basin,box:(()=>{const [a,b]=spin(J,-10.5,-24),[c,d]=spin(J,13,-14.5);return [Math.min(a,c),Math.min(b,d),Math.max(a,c),Math.max(b,d)];})(),
    wet:(x,z,m=0)=>inJPool(...jackieLocal(x,z),m),lap:[[-8.8,-16.4],[4.8,-16.4],[4.8,-22],[-8.8,-22]].map(q=>spin(J,...q)),lapM:38,lapSay:'Up and down the pool, the hills under him…',lapLabel:"🏊 Swim laps in Jackie's pool"}];

// ---- the country club at the end of Clubhouse Road: its levels, greens and sand are cut into the same height map (clubPlan.js)
import {shapeClub,CLUB,clubAt,CLUB_BLOCKS,RAIL_BLOCKS,CLUB_TABLES,TENNIS_BLOCKS,CLUB_LAMPS} from './clubPlan.js';import {baseH,hillY} from './hills.js';
shapeClub(baseH);
