// Latveria, the whole of it (owner, 2026-12-23: "latveria needs to be much bigger than it is now", "his statue is wayy too small"). Numbers only: where the city
// wall runs, the streets and the houses along them, King's Square and the Colossus, the river and the country beyond it, and the shape of the ground. Read by
// latveriaTown.js (what stands and what blocks), latveria.js (the ground), world.js (heights), landscape.js (woods) and the tests. Local numbers like the old town:
// the castle gate is at (540, -95), south is +z; add LATV_SHIFT for the world.
import {hash} from './trees.js';import {LATV_SHIFT as S} from './latvShift.js';
const PI=Math.PI,TAU=PI*2,cl=(v,a,b)=>v<a?a:v>b?b:v,sm=t=>{t=cl(t,0,1);return t*t*(3-2*t);},hyp=Math.hypot;
export const LB=[300,-240,780,350];                                         // the country's edges
export const LWORLD=[LB[0]+S.dx,LB[1]+S.dz,LB[2]+S.dx,LB[3]+S.dz];
export const ENTRY={x:540,z:322},OUT={x:540,z:338};                          // the border post on the south road
// ---- the city wall: corners in order from the castle's west side round to its east side; gates are openings in it
export const WALL=[[486,-128],[438,-138],[384,-122],[356,-70],[348,0],[350,84],[356,150],[392,186],[460,196],[540,198],[620,196],[688,186],[724,150],[730,84],[732,0],[724,-70],[696,-122],[642,-138],[594,-128]];
export const GATES=[{x:540,z:198,yaw:0,name:'The River Gate'},{x:350,z:84,yaw:-PI/2,name:'The Forest Gate'},{x:730,z:84,yaw:PI/2,name:'The Field Gate'}];
const segD=(x,z,a,b)=>{const u=b[0]-a[0],v=b[1]-a[1],t=cl(((x-a[0])*u+(z-a[1])*v)/(u*u+v*v),0,1);return hyp(x-a[0]-u*t,z-a[1]-v*t);};
export const lineD=(x,z,P)=>{let m=1e9;for(let i=1;i<P.length;i++)m=Math.min(m,segD(x,z,P[i-1],P[i]));return m;};
export function inCity(x,z){let c=false;for(let i=0,j=WALL.length-1;i<WALL.length;j=i++){const [a,b]=WALL[i],[d,e]=WALL[j];if((b>z)!==(e>z)&&x<(d-a)*(z-b)/(e-b)+a)c=!c;}return c;}
export const wallD=(x,z)=>lineD(x,z,WALL);
// ---- the river Klyn: out of a gorge in the west, under the bridge, away into the eastern hills
export const RIVER=[[270,262],[330,254],[392,238],[450,230],[506,227],[540,227],[590,229],[650,238],[706,240],[760,226],[812,206]];
const smooth=(P,n=6)=>{const o=[],at=i=>P[cl(i,0,P.length-1)];for(let i=0;i<P.length-1;i++)for(let j=0;j<n;j++){const t=j/n,q=m=>{const a=at(i-1)[m],b=at(i)[m],c=at(i+1)[m],d=at(i+2)[m];return .5*(2*b+(c-a)*t+(2*a-5*b+4*c-d)*t*t+(3*b-a-3*c+d)*t*t*t);};o.push([q(0),q(1)]);}o.push(P[P.length-1]);return o;};
export const RLINE=smooth(RIVER);export const RW=9,WATER=-1.15,BED=-2.7;export const BRIDGE={x:540,z0:209,z1:245,hw:4.6,top:.0};   // half its width of water; the banks slope up from there
export const riverD=(x,z)=>z<190?1e3:lineD(x,z,RLINE);
// ---- King's Square, where he is seen from every gate
export const SQUARE={x:540,z:84,hx:46,hz:37};export const COLOSSUS={x:540,z:84,r:9.2,h:36};
export const PARADE={x:414,z:-92,hx:24,hz:15};                               // the doombots drill here
export const PARK={x:668,z:-86,hx:26,hz:20};                                // the Queen's Garden, for his mother
export const MARKET={x:676,z:22,hx:13,hz:15};export const WELLSQ={x:404,z:28,hx:12,hz:13};
// ---- streets: a line and its width. The first is the way in
export const STREETS=[
  {n:'King\'s Way',w:15,p:[[540,196],[540,121]]},{n:'King\'s Way',w:12,p:[[540,47],[540,6]]},
  {n:'Forest Street',w:10,p:[[352,84],[494,84]]},{n:'Field Street',w:10,p:[[586,84],[728,84]]},
  {n:'Tanner Lane',w:6.4,p:smooth([[504.6,6],[503,48],[489,66],[489,102],[499,124],[498,158],[506,178]],4)},{n:'Bell Lane',w:6.4,p:smooth([[575.4,6],[577,48],[591,66],[591,102],[581,124],[582,158],[574,178]],4)},
  {n:'Cooper Street',w:7,p:smooth([[446,-112],[452,-70],[447,-20],[450,30],[446,84],[449,130],[444,174]],4)},{n:'Smith Street',w:7,p:smooth([[634,-112],[628,-70],[633,-20],[630,30],[634,84],[631,130],[636,174]],4)},
  {n:'Wolf Lane',w:6,p:smooth([[398,-68],[394,-20],[399,28],[393,84],[398,128],[408,164]],4)},{n:'Fountain Lane',w:6,p:smooth([[684,-60],[687,-20],[682,28],[688,84],[683,128],[672,164]],4)},
  {n:'Old Cross Lane',w:7,p:smooth([[400,8],[446,2],[500,6]],5)},{n:'Old Cross Lane',w:7,p:smooth([[580,6],[634,2],[682,8]],5)},
  {n:'Kiln Lane',w:6,p:smooth([[396,-50],[446,-55],[509,-49.5]],5)},{n:'Abbey Lane',w:6,p:smooth([[606,-52],[634,-55],[686,-48]],5)},
  {n:'Wall Street',w:6,p:smooth([[398,130],[446,135],[498,139]],5)},{n:'Wall Street',w:6,p:smooth([[582,139],[634,135],[682,130]],5)},
  {n:'South Wall Lane',w:6,p:smooth([[408,164],[444,175],[506,179],[540,180],[574,179],[636,175],[672,164]],5)},
  {n:'Castle Lane',w:7,p:smooth([[438,-96],[446,-104],[484,-106]],4)},{n:'Castle Lane',w:7,p:smooth([[596,-106],[634,-104],[642,-96]],4)}];
// ---- roads outside: the king's road south from the bridge, tracks to the mill, the farms, the chapel on its hill
export const ROADS=[{w:9,p:[[540,201],[540,212]]},{w:7,p:smooth([[540,240],[540,268],[541,300],[540,350]],5)},{w:3.6,p:smooth([[540,262],[492,266],[446,259],[421,254]],5)},{w:3.6,p:smooth([[541,282],[598,288],[640,279],[676,286],[700,299]],5)},{w:3.6,p:smooth([[540,300],[470,306],[418,296],[372,306]],5)},
  {w:4.5,p:smooth([[348,84],[326,88],[300,76]],5)},{w:4.5,p:smooth([[732,84],[748,86],[766,112],[752,146]],5)}];
export const roadD=(x,z)=>{let m=1e9;for(const r of ROADS)m=Math.min(m,lineD(x,z,r.p)-r.w/2);return m;};
// ---- places outside the wall
export const MILL={x:415,z:248.3,yaw:-PI/2},CHAPEL={x:705,z:304,yaw:-PI/2,y:8.5};
export const FARMS=[{x:372,z:316,yaw:.3},{x:640,z:296,yaw:2.9},{x:752,z:160,yaw:-1.2},{x:470,z:318,yaw:.1}];
export const FIELDS=[{x:420,z:322,w:52,d:22,yaw:.08,k:'wheat'},{x:596,z:314,w:58,d:28,yaw:-.05,k:'vine'},{x:756,z:120,w:26,d:40,yaw:.1,k:'vine'},{x:326,z:308,w:30,d:44,yaw:-.1,k:'cabbage'},{x:592,z:266,w:44,d:16,yaw:.12,k:'wheat'},{x:658,z:326,w:30,d:26,yaw:.05,k:'wheat'},{x:482,z:284,w:58,d:18,yaw:.05,k:'cabbage'}];
export const WINDMILL={x:664,z:262,yaw:.6,y:0};
// ---- the ground. Flat inside the wall; rolling country outside, the river cut into it
const n2=(x,z,k)=>{const i=Math.floor(x),j=Math.floor(z),u=sm(x-i),v=sm(z-j);return (hash(i,j,k)*(1-u)+hash(i+1,j,k)*u)*(1-v)+(hash(i,j+1,k)*(1-u)+hash(i+1,j+1,k)*u)*v;};
// deck: false = the ground itself, under the bridge too
export function landY(x,z,deck=true){if(x<LB[0]||x>LB[2]||z<LB[1]||z>LB[3])return 0;const rd=riverD(x,z);
  if(rd<RW+9){if(deck&&Math.abs(x-BRIDGE.x)<BRIDGE.hw&&z>BRIDGE.z0&&z<BRIDGE.z1)return deckY(z);if(rd<RW+7)return rd<RW-3?BED:BED+(0-BED)*sm((rd-RW+3)/10);}
  if(inCity(x,z))return 0;const wd=wallD(x,z);if(wd<14)return 0;
  let h=(.62*n2(x/52,z/52,91)+.38*n2(x/19,z/19,92)-.22)*7.5;h=Math.max(0,h)*sm((wd-14)/36)*sm((rd-RW-7)/26);
  const c=hyp(x-CHAPEL.x,z-CHAPEL.z);if(c<62)h=h+(CHAPEL.y-h)*sm(1-(c-19)/43);
  {const d=hyp(x-(MILL.x-3),z-(MILL.z+3));if(d<15)h=.06+(h-.06)*sm((d-7.5)/7.5);}
  const r=roadD(x,z);if(r<13){const flat=c<62?h:h*.45;h=flat+(h-flat)*sm((r-1)/12);}
  if(z>-95&&z<-20&&x>470&&x<610)h=0;for(const F of [...FARMS,WINDMILL]){const d=hyp(x-F.x,z-F.z);if(d<26){const y=farmY(F);h=y+(h-y)*sm((d-13)/13);}}
  return h;}
const FY=new Map();const farmY=F=>{if(!FY.has(F)){FY.set(F,0);const o=.62*n2(F.x/52,F.z/52,91)+.38*n2(F.x/19,F.z/19,92)-.22;FY.set(F,Math.max(0,o*3.4)*sm((wallD(F.x,F.z)-14)/36));}return FY.get(F);};
// the bridge climbs a little to its middle
export const deckY=z=>.02+1.25*sm(1-Math.abs(z-(BRIDGE.z0+BRIDGE.z1)/2)/((BRIDGE.z1-BRIDGE.z0)/2));
export const latvY=(x,z)=>landY(x-S.dx,z-S.dz);
// how open the ridges are for the river (landscape.js), 0 in its bed to 1
export const riverPass=(x,z)=>sm((lineD(x-S.dx,z-S.dz,RLINE)-RW-3)/26);
// ---- houses. [half width, depth] of each model, front wall at its origin
export const SIZE={lat_timber:[3.9,10.7,14.2],lat_baroque:[4.3,11.1,17],lat_arcade:[5.2,11.1,15.9],lat_tavern:[5.3,9.7,12],lat_oriel:[4.1,10.7,15.5]};
const obb=(x,z,yaw,hw,near,far)=>{const s=Math.sin(yaw),c=Math.cos(yaw),m=(near-far)/2,h=(near+far)/2;return {x:x+m*s,z:z+m*c,ux:c,uz:-s,vx:s,vz:c,hw,hd:h};};   // near metres in front of the wall, far behind it
export const boxOf=obb;
export function hit(a,b,pad=0){const dx=b.x-a.x,dz=b.z-a.z;for(const [nx,nz] of [[a.ux,a.uz],[a.vx,a.vz],[b.ux,b.uz],[b.vx,b.vz]]){const r=q=>q.hw*Math.abs(q.ux*nx+q.uz*nz)+q.hd*Math.abs(q.vx*nx+q.vz*nz);if(Math.abs(dx*nx+dz*nz)>r(a)+r(b)+pad)return false;}return true;}
const corners=b=>[[-1,-1],[1,-1],[1,1],[-1,1]].map(([i,j])=>[b.x+b.ux*b.hw*i+b.vx*b.hd*j,b.z+b.uz*b.hw*i+b.vz*b.hd*j]);
const TINT={lat_timber:['#fff6e2','#c9dcf0','#ffe0cc','#dcefd8','#e6dcf2',null,null],lat_baroque:['#dcefd8','#ffe0cc','#e6dcf2','#c9dcf0',null,'#fff0b8'],lat_arcade:['#fff0b8',null,'#ffe0cc'],lat_tavern:[null],lat_oriel:['#fff0b8',null,'#ffe0cc','#dcefd8','#c9dcf0']};
// what no new house may touch: the old town, the castle, squares, and whatever is set down below
function taken(old){const T=old.map(([id,x,z,yaw,,s=1])=>obb(x,z,yaw,SIZE[id][0]*s,.4,SIZE[id][1]*s));const sq=(q,m=0)=>({x:q.x,z:q.z,ux:1,uz:0,vx:0,vz:1,hw:q.hx+m,hd:q.hz+m});
  T.push(sq({x:540,z:-130,hx:58,hz:40}),sq({x:537,z:-71,hx:27,hz:25}),sq({x:584,z:-68,hx:24,hz:28}),sq({x:540,z:-20,hx:41,hz:27}),sq(SQUARE,.3),sq(PARADE,1.5),sq(PARK,1),sq(MARKET),sq(WELLSQ));return T;}
export function newHouses(old){const T=taken(old),out=[],ids=['lat_timber','lat_oriel','lat_baroque','lat_timber','lat_oriel','lat_arcade','lat_baroque','lat_tavern'];let k=0;
  const clearOf=(b,own)=>{for(const p of corners(b)){if(!inCity(p[0],p[1])||wallD(p[0],p[1])<4.6)return false;}for(const s of STREETS)for(let i=1;i<s.p.length;i++){const a=s.p[i-1],c=s.p[i],l=hyp(c[0]-a[0],c[1]-a[1]),q={x:(a[0]+c[0])/2,z:(a[1]+c[1])/2,ux:(c[1]-a[1])/l,uz:-(c[0]-a[0])/l,vx:(c[0]-a[0])/l,vz:(c[1]-a[1])/l,hw:s.w/2-.35,hd:l/2};if(hit(b,q))return false;}return !T.some(t=>hit(b,t,-.02));};
  // the kind of house for the next plot: a different one each time, whatever still fits. at(o) = the wall's middle o metres on, and the way it looks
  const put=at=>{const n=ids.length,k0=Math.floor(hash(k,7,31)*n);for(let t=0;t<n;t++){const id=ids[(k0+t)%n],s=.95+hash(k,8,31)*.1,[hw,d]=SIZE[id],[x,z,yaw]=at(hw*s);if(id==='lat_tavern'&&out.some(h=>h[0]===id&&hyp(h[1]-x,h[2]-z)<70))continue;if(out.length&&out.at(-1)[0]===id&&hyp(out.at(-1)[1]-x,out.at(-1)[2]-z)<12&&t<n-1)continue;const b=obb(x,z,yaw,hw*s,.1,d*s);if(!clearOf(b))continue;T.push(b);const L=TINT[id];out.push([id,x,z,yaw,L[Math.floor(hash(k,9,31)*L.length)],s]);k++;return hw*s;}return 0;};
  // round King's Square first, then street by street, both sides, each house set against the last
  const Q=SQUARE;const row=(x0,z0,x1,z1,yaw)=>{const l=hyp(x1-x0,z1-z0),ux=(x1-x0)/l,uz=(z1-z0)/l;for(let s=0;s<l;){const w=put(o=>[x0+ux*(s+o),z0+uz*(s+o),yaw]);s+=w?w*2+.05:1;}};
  row(Q.x-Q.hx-.6,Q.z-Q.hz+1,Q.x-Q.hx-.6,Q.z+Q.hz-1,PI/2);row(Q.x+Q.hx+.6,Q.z-Q.hz+1,Q.x+Q.hx+.6,Q.z+Q.hz-1,-PI/2);row(Q.x-Q.hx+3,Q.z-Q.hz-.6,Q.x+Q.hx-3,Q.z-Q.hz-.6,0);row(Q.x-Q.hx+3,Q.z+Q.hz+.6,Q.x+Q.hx-3,Q.z+Q.hz+.6,PI);
  for(const st of STREETS)for(const side of [1,-1]){const P=st.p,L=[0];for(let i=1;i<P.length;i++)L.push(L[i-1]+hyp(P[i][0]-P[i-1][0],P[i][1]-P[i-1][1]));const at=s=>{let i=1;while(i<P.length-1&&L[i]<s)i++;const t=(s-L[i-1])/(L[i]-L[i-1]);return [P[i-1][0]+(P[i][0]-P[i-1][0])*t,P[i-1][1]+(P[i][1]-P[i-1][1])*t];};
    for(let s=1;s<L.at(-1)-3;){const off=st.w/2+.1+(hash(k,3,33)<.25?.5:0),w=put(o=>{const c=s+o,a=at(Math.max(0,c-3.5)),b=at(Math.min(L.at(-1),c+3.5)),m=at(Math.min(L.at(-1),c)),l=hyp(b[0]-a[0],b[1]-a[1]),tx=(b[0]-a[0])/l,tz=(b[1]-a[1])/l,nx=-tz*side,nz=tx*side;return [m[0]+nx*off,m[1]+nz*off,Math.atan2(-nx,-nz)];});s+=w?w*2+.06:1;}}
  return out;}
