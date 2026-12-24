// The open land between the places (owner, 2026-12-24: "no barriers on the grass i should be able to go wherever i want"; "No barriers at all there is no
// reason why i cant drive to the other houses in the hill or anywhere"; "i should be able to drive on the highway. no cutscenes").
// Everything is ground he can walk and drive on. What stops him is water and what really stands there.
//   landY(x,z)   the height of the ground outside the districts: the hills as they are drawn (each mesh hands over its own heights), the banks and decks of the
//                highways (highways.js), the lanes of the houses in the hills. HERE.y is how high he is: under a bridge the ground is below, on it the deck
//   wall(x,z)    what a flat map can't know: a bridge's parapets when he is up on it, the river under a bridge when he is below
//   waterNav     shuts the river, the bay and the ocean on the walking map, and opens the decks that cross them
import {hillY} from './hills.js';import {WAYS} from './highways.js';import {riverDist,RIVER_W,RIVER_E,REACH} from './river.js';import {BAY,inBay} from './bayPlan.js';import {shoreZ} from './oceanSim.js';import {laneAt,LANE_W,AROUND} from './hillsAround.js';
export const HERE={y:0};
// ---- height meshes: {x0,z0,cx,cz,nx,nz,Y,diag}. diag 'alt' = the split turns from square to square (horizon.js), else always the same way (landscape.js)
const FIELDS=[];
export const addField=f=>{f.x1=f.x0+f.nx*f.cx;f.z1=f.z0+f.nz*f.cz;FIELDS.push(f);};
function at(f,x,z){const fx=(x-f.x0)/f.cx,fz=(z-f.z0)/f.cz,i=Math.min(f.nx-1,Math.floor(fx)),j=Math.min(f.nz-1,Math.floor(fz)),u=fx-i,v=fz-j,q=j*(f.nx+1)+i,Y=f.Y,a=Y[q],b=Y[q+1],c=Y[q+f.nx+1],d=Y[q+f.nx+2];
  if(f.alt&&(i+j)%2===0)return u>v?a+(b-a)*u+(d-b)*v:a+(d-c)*u+(c-a)*v;           // split a-d
  return u+v<=1?a+(b-a)*u+(c-a)*v:d+(c-d)*(1-u)+(b-d)*(1-v);}                      // split b-c
export function fieldY(x,z){let y=0;for(const f of FIELDS)if(x>=f.x0&&x<f.x1&&z>=f.z0&&z<f.z1){const h=at(f,x,z);if(h>y)y=h;}return y;}
// ---- the roads: which stretches pass near a point
const CELL=24,GRID=new Map(),key=(x,z)=>Math.floor(x/CELL)*4096+Math.floor(z/CELL);
WAYS.forEach((w,n)=>{if(w.area)return;for(let i=0;i<w.pts.length-1;i++){const a=w.pts[i],b=w.pts[i+1],r=w.k.hw+w.k.sh+4+Math.max(a.h,b.h)*1.7,seen=new Set();
    for(let x=Math.min(a.x,b.x)-r;x<=Math.max(a.x,b.x)+r+CELL;x+=CELL)for(let z=Math.min(a.z,b.z)-r;z<=Math.max(a.z,b.z)+r+CELL;z+=CELL){const k=key(x,z);if(seen.has(k))continue;seen.add(k);(GRID.get(k)||GRID.set(k,[]).get(k)).push(w,i);}}});
// the nearest stretch of each road near (x,z): fn(way, metres from its middle, height of its top, open = up on a bridge)
function roads(x,z,fn){const L=GRID.get(key(x,z));if(!L)return;let w=null,D=1e9,Y=0,H=0,O=false,E=false;const done=()=>{if(w)fn(w,D,Y,H,O,E);};
  for(let q=0;q<L.length;q+=2){if(L[q]!==w){done();w=L[q];D=1e9;}const a=w.pts[L[q+1]],b=w.pts[L[q+1]+1],dx=b.x-a.x,dz=b.z-a.z,u=((x-a.x)*dx+(z-a.z)*dz)/(dx*dx+dz*dz||1),t=Math.max(0,Math.min(1,u)),d=Math.hypot(x-a.x-dx*t,z-a.z-dz*t);
    if(d<D){D=d;H=a.h+(b.h-a.h)*t;O=a.open&&b.open;E=u<0&&L[q+1]===0||u>1&&L[q+1]===w.pts.length-2;   /* E: past the road's own end */Y=hillY(a.x+dx*t,a.z+dz*t)+.16+H;}}done();}
const UNDER=2.2;   // a deck this far over his head is something he walks under
export function landY(x,z){let y=Math.max(hillY(x,z),fieldY(x,z));const g=y;
  roads(x,z,(w,d,top,h,open)=>{const e=w.k.hw+w.k.sh;if(open&&h>UNDER&&HERE.y<top-UNDER)return;
    if(d<=e+(open?.4:0)){if(top>y)y=top;}else if(!open){const a=e+1+h*.8,b=e+3.2+h*1.7;if(d<b){const q=d<=a?top-.05:top-.05+(g-top)*(d-a)/(b-a);if(q>y)y=q;}}});
  if(x>AROUND[0]&&x<AROUND[2]&&z>AROUND[1]&&z<AROUND[3]){const [d,l]=laneAt(x,z);if(d<LANE_W+.4)y=Math.max(y,l+.19);}return y;}
export function wall(x,z){let hit=false,deck=false;roads(x,z,(w,d,top,h,open,end)=>{if(!open||end)return;const e=w.k.hw,on=HERE.y>top-UNDER||h<=UNDER;if(on&&d<e+.6)deck=true;if(on&&d>e+.25&&d<e+.95)hit=true;else if(on&&w.k.med&&d<.32)hit=true;});
  return hit||!deck&&Math.abs(x)>REACH&&riverDist(x,z)<.3;}
// ---- the walking map's water
export function waterNav(nav){const c=nav.cell,W=nav.walk,set=(i,j,v)=>{if(i>=0&&j>=0&&i<nav.w&&j<nav.h)W[j*nav.w+i]=v;};
  const disc=(x,z,r,v)=>{for(let j=nav.iz(z-r);j<=nav.iz(z+r);j++)for(let i=nav.ix(x-r);i<=nav.ix(x+r);i++)if(Math.hypot(nav.cx(i)-x,nav.cz(j)-z)<r)set(i,j,v);};
  for(const L of [RIVER_W,RIVER_E])for(let k=1;k<L.length;k++){const a=L[k-1],b=L[k],n=Math.max(1,Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/2));for(let q=0;q<=n;q++){const t=q/n;disc(a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,a[2]+(b[2]-a[2])*t+.6,0);}}
  {let z0=1e9,z1=-1e9;for(const p of BAY){z0=Math.min(z0,p[1]);z1=Math.max(z1,p[1]);}for(let j=nav.iz(z0);j<=nav.iz(z1);j++){const z=nav.cz(j),X=[];for(let i=1;i<BAY.length;i++){const a=BAY[i-1],b=BAY[i];if((a[1]>z)!==(b[1]>z))X.push(a[0]+(b[0]-a[0])*(z-a[1])/(b[1]-a[1]));}X.sort((p,q)=>p-q);
    for(let k=0;k+1<X.length;k+=2)for(let i=nav.ix(X[k]-.5);i<=nav.ix(X[k+1]+.5);i++)set(i,j,0);}}
  for(let i=0;i<nav.w;i++)for(let j=Math.max(0,nav.iz(shoreZ(nav.cx(i))+12.5));j<nav.h;j++)set(i,j,0);
  for(const w of WAYS)if(!w.area)for(const p of w.pts)if(p.open)disc(p.x,p.z,w.k.hw+1.2,1);}
export const wet=(x,z)=>riverDist(x,z)<0||inBay(x,z)||z>shoreZ(x)+12.5;
