// Empire Hills' estates (the world plan: "gated estates on the slopes"; owner, 2026-12-22: "Dion's house should be huge and has a swimming
// pool surrounding the home"), numbers only: the map, the walking grid, the swimming and the tests read it. Models: tools/city/hills.py.
// hillsHomes.js draws the ground and the water, dionIn.js holds the inside.
import {addPad,LAKE,lakeIn,lakeEdge} from './hills.js';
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

// ---- what stands on the lot
let ITEMS=null;
export function hillsItems(){if(ITEMS)return ITEMS;const o=[],put=(id,lx,lz,yaw=0,obb,more)=>{const [x,z]=spin(D,lx,lz);o.push({id,x,y:0,z,yaw:D.yaw+yaw,...(obb?{obb}:{}),area:'empirewood',...more});};
  put('dion_house',0,0);put('dion_court',0,0);put('dion_terrace',0,0,0,[[-5.25,29.2,.7,2.2],[5.25,29.2,.7,2.2]]);
  put('dion_gate',0,D.gate,0,[[-3.6,0,.45,.45],[3.6,0,.45,.45],...[1,-1].flatMap(s=>[[s*5.2,.4,1,.5],[s*7,1.7,1,.9],[s*8.1,3.6,.6,1.4]])]);
  put('dion_garage',D.garage.lx,D.garage.lz,PI/2,[[0,0,13.7,4.6]]);
  put('dion_fountain',0,D.court.lz,0,[[0,0,6.2,4],[0,0,4,6.2]]);
  return ITEMS=o;}
// his own cars and his guests', nose to the lawn
export const dionStalls=()=>D.stalls.lz.map(lz=>{const [x,z]=spin(D,(D.stalls.lx0+D.stalls.lx1)/2+.2,lz);return {x,z,yaw:0};});
// ---- walking: cell by cell, by what the middle of the cell stands on
export function hillsNav(nav){const c=nav.cell,[lx0,lz0,lx1,lz1]=[-34,-34,34,32];
  const P=[[lx0,lz0],[lx1,lz1],[lx0,lz1],[lx1,lz0]].map(q=>spin(D,...q)),x0=Math.min(...P.map(p=>p[0])),x1=Math.max(...P.map(p=>p[0])),z0=Math.min(...P.map(p=>p[1])),z1=Math.max(...P.map(p=>p[1]));
  for(let j=nav.iz(z0);j<=nav.iz(z1);j++)for(let i=nav.ix(x0);i<=nav.ix(x1);i++){const x=nav.cx(i),z=nav.cz(j),v=dionWalk(...dionLocal(x,z));if(v!=null)nav.block(x-c*.1,z-c*.1,x+c*.1,z+c*.1,v);}
  // the lake: he wades to its edge, past that he swims (swim.js)
  for(let j=nav.iz(LAKE.z-44);j<=nav.iz(LAKE.z+44);j++)for(let i=nav.ix(LAKE.x-56);i<=nav.ix(LAKE.x+56);i++){const x=nav.cx(i),z=nav.cz(j);if(lakeIn(x,z)>.4)nav.block(x-c*.1,z-c*.1,x+c*.1,z+c*.1,0);}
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
  p(-5.5,15.6,D.T+.03,5,8);p(5.5,15.6,D.T+.03,5,8);p(0,29,.9,5,5);for(const s of [-1,1]){p(s*3.6,D.gate+1.4,.06,5,8);p(s*8,D.court.lz-12,.06,5,6);p(s*8,D.court.lz+12,.06,5,6);}for(const q of [-8.9,-2.9,2.9,8.9])p(-32,D.garage.lz+q,.06,5,7);p(21.5,-28,D.T+.03,6,7);return o;};
// ---- swimming (swim.js): where the water is, what he has to duck under, and a lap of it
export const SWIMS=[{id:'dion',area:'empirewood',name:"Dion's pool",water:D.water,floor:D.basin,box:(()=>{const [a,b]=spin(D,-28,-27),[c,d]=spin(D,28,22);return [Math.min(a,c),Math.min(b,d),Math.max(a,c),Math.max(b,d)];})(),
  wet:(x,z,m=0)=>{const [lx,lz]=dionLocal(x,z);return inPool(lx,lz,m);},under:(x,z)=>{const [lx,lz]=dionLocal(x,z);return onBridge(lx,lz,.9);},
  lap:[[0,19.2],[20,19.2],[24.8,14],[24.8,-17],[20,-21.7],[-20,-21.7],[-24.8,-17],[-24.8,14],[-20,19.2]].map(q=>spin(D,...q)),lapM:170,lapSay:'A lap round the house…',lapLabel:'🏊 Swim laps round the house'},
  {id:'lake',area:'empirewood',name:'Mirror Lake',water:LAKE.water,floor:LAKE.water-LAKE.deep,box:[LAKE.x-50,LAKE.z-40,LAKE.x+50,LAKE.z+40],
    wet:(x,z,m=0)=>lakeIn(x,z)>m+.5,lap:Array.from({length:14},(_,i)=>lakeEdge(i/14*2*PI,-7)),lapSay:'Once round the lake…',lapLabel:'🏊 Swim round the lake'}];
