// Lakeside (owner's map: worldPlan.js; "I do like the idea of Lakeside"): upper-middle homes round Lake Serene, numbers only: the ground, the map, the
// walking grid and the tests read it. North is -z. The road comes in from the Beltway on the north and meets Lakeshore Drive, one loop round the lake. Across
// it the shore is everyone's: the Boathouse and its dock, the green with the bandstand, the swimming beach. The rest of the shore is ten houses with their own
// lawns and docks; across the drive from them, the second row. Heron Island is out in the water. Models: tools/city/lakeside.py. lakeside.js draws the ground.
import {hash} from './trees.js';
const PI=Math.PI,TAU=PI*2,cl=(v,a,b)=>Math.max(a,Math.min(b,v)),sm=t=>t*t*(3-2*t);
export const LK={box:[-890,474,-506,756],c:[-698,615],water:-1.2,lip:15,bed:-3.9,hw:3.9,walk:[5.1,6.7],kerb:.1,walkY:.06};
const [CX,CZ]=LK.c,ell=(a,A,B)=>1/Math.sqrt((Math.cos(a)/A)**2+(Math.sin(a)/B)**2);
// the shoreline: how far out it is at each bearing (0 east, PI/2 south). Coves and points, no two alike
export const shoreR=a=>ell(a,93,51)*(1+.055*Math.sin(2*a+.9)+.05*Math.sin(3*a+2.1)+.032*Math.sin(5*a+.4)+.012*Math.sin(9*a));
const slope=[];for(let i=0;i<720;i++){const a=i/720*TAU,r=shoreR(a),d=(shoreR(a+.004)-shoreR(a-.004))/.008;slope.push(r/Math.hypot(r,d));}
const K=a=>{const t=((a%TAU+TAU)%TAU)/TAU*720,i=Math.floor(t),f=t-i;return slope[i%720]*(1-f)+slope[(i+1)%720]*f;};
export const shoreAt=(a,d=0)=>{const r=shoreR(a)+d/K(a);return [CX+Math.cos(a)*r,CZ+Math.sin(a)*r];};
// metres from the waterline: land +, water -
export function shoreD(x,z){const a=Math.atan2(z-CZ,x-CX);return (Math.hypot(x-CX,z-CZ)-shoreR(a))*K(a);}
// ---- Heron Island
export const ISLE={x:-722,z:606,r:10.5,top:1.05};
const isleR=a=>ISLE.r*(1+.13*Math.sin(2*a+1)+.09*Math.sin(3*a+.3)+.04*Math.sin(7*a));
export const isleAt=(a,k=1)=>[ISLE.x+Math.cos(a)*isleR(a)*k,ISLE.z+Math.sin(a)*isleR(a)*k];
export const isleD=(x,z)=>Math.hypot(x-ISLE.x,z-ISLE.z)-isleR(Math.atan2(z-ISLE.z,x-ISLE.x));
// the swimming beach: how much of the shore at this bearing is sand
export const BEACH={a0:-1.30,a1:-.86};
export const sandy=a=>{const w=.07;return sm(cl((a-BEACH.a0+w)/w,0,1))*sm(cl((BEACH.a1+w-a)/w,0,1));};
// ---- the ground: level, then a lawn falling to the water, the bed below it
export function bedY(x,z){const d=shoreD(x,z);if(d>=LK.lip)return 0;if(d>=0)return LK.water*(1-sm(d/LK.lip));let y=Math.max(LK.bed,LK.water+d*.27);
  const e=isleD(x,z);if(e<12){const i=e<=0?LK.water+ISLE.top*sm(cl(-e/6,0,1)):LK.water-e*.24;y=Math.max(y,i);}return y;}
// ---- Lakeshore Drive: a point every two metres, with its bearing's normal (pointing away from the lake)
const roadR=a=>ell(a,143,101)*(1+.022*Math.sin(2*a+.9)+.02*Math.sin(3*a+2.1));
export const LOOP=(()=>{const D=[];for(let i=0;i<=2880;i++){const a=-PI/2+i/2880*TAU,r=roadR(a);D.push([CX+Math.cos(a)*r,CZ+Math.sin(a)*r]);}
  let L=0;const S=[0];for(let i=1;i<D.length;i++)S.push(L+=Math.hypot(D[i][0]-D[i-1][0],D[i][1]-D[i-1][1]));const n=Math.round(L/2),P=[];let k=0;
  for(let i=0;i<n;i++){const s=i*L/n;while(S[k+1]<s)k++;const t=(s-S[k])/(S[k+1]-S[k]);P.push({x:D[k][0]+(D[k+1][0]-D[k][0])*t,z:D[k][1]+(D[k+1][1]-D[k][1])*t,s});}
  P.forEach((p,i)=>{const a=P[(i+n-1)%n],b=P[(i+1)%n],l=Math.hypot(b.x-a.x,b.z-a.z);p.tx=(b.x-a.x)/l;p.tz=(b.z-a.z)/l;p.nx=p.tz;p.nz=-p.tx;});P.len=L;return P;})();
export const roadAt=s=>{const n=LOOP.length,t=((s/LOOP.len*n)%n+n)%n,i=Math.floor(t),f=t-i,a=LOOP[i],b=LOOP[(i+1)%n],m=k=>a[k]+(b[k]-a[k])*f,l=Math.hypot(m('nx'),m('nz'));return {x:m('x'),z:m('z'),nx:m('nx')/l,nz:m('nz')/l,tx:m('tx')/l,tz:m('tz')/l,s};};
export function roadD(x,z){let b=1e9,k=0;for(let i=0;i<LOOP.length;i+=4){const p=LOOP[i],d=(x-p.x)**2+(z-p.z)**2;if(d<b){b=d;k=i;}}b=1e9;for(let i=k-5;i<=k+5;i++){const p=LOOP[(i+LOOP.length)%LOOP.length],d=Math.hypot(x-p.x,z-p.z);if(d<b){b=d;k=i;}}
  const p=LOOP[(k+LOOP.length)%LOOP.length];return {d:Math.abs((x-p.x)*p.nx+(z-p.z)*p.nz),side:Math.sign((x-p.x)*p.nx+(z-p.z)*p.nz),s:p.s};}
// the road in: from the Beltway (highways.js) straight down to the drive
export const IN={x:LOOP[0].x,z0:474,z1:LOOP[0].z,hw:3.9};
// ---- lots. Lakefront: the garage and the door face the drive, the big windows face the water
const place=(s,side,off)=>{const p=roadAt(s);return {x:p.x+p.nx*side*off,z:p.z+p.nz*side*off,yaw:Math.atan2(-p.nx*side,-p.nz*side),s};};
export const DOORS={lk_shingle:[.4,6.4],lk_lodge:[1,7.4],lk_glass:[-.5,7]};   // where each model's front door is, in its own frame
export const SIZE={lk_shingle:[17.2,13],lk_lodge:[16.4,13.6],lk_glass:[17.6,12]};
const KINDS=['lk_shingle','lk_glass','lk_lodge','lk_shingle','lk_lodge','lk_glass','lk_shingle','lk_lodge','lk_glass','lk_shingle','lk_lodge','lk_glass'];
const LFOFF=21.2,L=LOOP.len;
// s runs clockwise from the junction: the first and last 78 m are the public shore
export const FRONT=(()=>{const o=[],a=92,b=L-92,n=11;for(let i=0;i<n;i++){const s=a+(b-a)*i/(n-1),q=place(s,-1,LFOFF);o.push({...q,id:KINDS[i],k:'lf'+i,tint:i});}return o;})();
export const SECOND=(()=>{const o=[],skip=33;const n=Math.floor((L-2*skip)/28.5);for(let i=0;i<=n;i++){const s=skip+4+(L-2*skip-8)*i/n,q=place(s,1,3.9+8+7);const m=[q.x-LK.box[0],LK.box[2]-q.x,q.z-LK.box[1],LK.box[3]-q.z];if(Math.min(...m)<14)continue;o.push({cx:q.x,cz:q.z,w:20,d:14,yaw:q.yaw,s});}return o;})();
const spin=(o,lx,lz)=>{const c=Math.cos(o.yaw),s=Math.sin(o.yaw);return [o.x+lx*c+lz*s,o.z-lx*s+lz*c];};
export {spin as lakeSpin};
// each lakefront house's own dock: its deck leaves the lawn where the lawn has fallen to a step under it, and runs out over the water
export const DECK=-.6,DOCK={in:6.2,len:18.9,hw:.9,head:[4.4,2.6]};
const BOATS=['lk_rowboat','bowrider','lk_canoe','lk_rowboat',null,'bowrider','lk_kayak','lk_rowboat','lk_canoe',null,'lk_rowboat'];
export const DOCKS=FRONT.map((f,i)=>{const a=Math.atan2(f.z-CZ,f.x-CX),[x,z]=shoreAt(a,DOCK.in),[u,w]=shoreAt(a,-6),yaw=Math.atan2(u-x,w-z);return {x,z,yaw,len:DOCK.len,house:i,boat:BOATS[i]};});
// ---- the public shore
const bear=(x,z)=>Math.atan2(z-CZ,x-CX);
export const HOUSE_A=-2.02;                                    // the Boathouse's bearing
export const BOATHOUSE=(()=>{const [x,z]=shoreAt(HOUSE_A,8.6);let g=0,h=0;for(const r of [4,9]){g+=shoreD(x+r,z)-shoreD(x-r,z);h+=shoreD(x,z+r)-shoreD(x,z-r);}return {x,z,yaw:PI};})();   // the shore here runs within a degree of east-west; square to it, so the inside can stand in the real one (venues.js buildLive)   // square to the shore: its front to the land on level ground, its back on piles over the water
export const PIER=(()=>{const a=HOUSE_A+.33,[x,z]=shoreAt(a,6.6),[u,w]=shoreAt(a,-6);return {x,z,yaw:Math.atan2(u-x,w-z),len:28,hw:1.3,head:[9,4.4]};})();
export const GREEN={x:CX+3,z:0};GREEN.z=(LOOP[0].z+shoreAt(bear(GREEN.x,560))[1])/2-1;
export const FIRE=(()=>{const [x,z]=shoreAt(-.78,19);return {x,z,r:3.2};})();
// parking for the shore, off the drive on the lake side by the Boathouse: bays square to the road
export const PARK={s0:LOOP.len-62,s1:LOOP.len-24,in:3.9,out:9.6,n:14};
export const lakeStalls=()=>{const o=[];for(let i=0;i<PARK.n;i++){const p=roadAt(PARK.s0+(i+.5)*(PARK.s1-PARK.s0)/PARK.n);o.push({x:p.x-p.nx*6.9,z:p.z-p.nz*6.9,yaw:Math.atan2(-p.nx,-p.nz)});}
  for(const f of FRONT){const d=GARAGES[f.id],[x,z]=spin(f,d,FACE[f.id]+5.9);o.push({x,z,yaw:f.yaw+PI,home:1});}return o;};
export const GARAGES={lk_shingle:-5.6,lk_lodge:-6.45,lk_glass:-6.45},FACE={lk_shingle:6.4,lk_lodge:4.8,lk_glass:3.7};
// ---- what stands under a foot
const local=(o,x,z)=>{const c=Math.cos(o.yaw),s=Math.sin(o.yaw),dx=x-o.x,dz=z-o.z;return [dx*c-dz*s,dx*s+dz*c];};
export {local as lakeLocal};
const onPier=(d,x,z,hw,len,head,p=0)=>{const [a,b]=local(d,x,z);return b>-p&&b<len+p&&(Math.abs(a)<hw+p||(b>len-head[1]-p&&Math.abs(a)<head[0]/2+p));};
export const onDock=(x,z,p=0)=>onPier(PIER,x,z,PIER.hw,PIER.len,PIER.head,p)||DOCKS.some(d=>onPier(d,x,z,DOCK.hw,DOCK.len,DOCK.head,p));
// the Boathouse's own boards: the way round its side and down the ramp to the low launching dock, the stairs up to the back deck. [a0,b0,a1,b1] in its frame
export const LAUNCH=[[7.65,-11.05,9.05,5.2],[-7.85,-11.05,9.05,-8],[-7.45,-7.1,7.45,-5.6],...[-4.7,0,4.7].map(a=>[a-2.15,-8.1,a+2.15,-7])];
const inLaunch=(a,b,p=0)=>LAUNCH.some(r=>a>r[0]-p&&a<r[2]+p&&b>r[1]-p&&b<r[3]+p);
export const onLaunch=(x,z,p=0)=>inLaunch(...local(BOATHOUSE,x,z),p);
const launchY=(a,b)=>a>7.55?(b>-1.5?.04:b<-8?DECK:.04+(DECK-.04)*(-1.5-b)/6.5):b<=-8?DECK:b>=-7.1?.16:.16-.19*Math.ceil((-7.1-b)/.32);
export function lakesideY(x,z){if(onDock(x,z,.05))return DECK;{const q=local(BOATHOUSE,x,z);if(inLaunch(q[0],q[1],.05))return launchY(...q);}const d=shoreD(x,z);if(d<LK.lip)return bedY(x,z);if(d>30){const r=roadD(x,z);if(r.d>LK.walk[0]-.1&&r.d<LK.walk[1])return LK.walkY;}return 0;}
// swimming: the water off the beach and everywhere deeper than a paddle
export const wetAt=(x,z)=>shoreD(x,z)<-1.2&&isleD(x,z)>.6;
// ---- the walking grid (cells of 2 m, opened by hand): the land, the docks; houses, the Boathouse and the water stay shut
export function lakeNav(nav){const c=nav.cell,[x0,z0,x1,z1]=LK.box,o=(x,z,v)=>nav.block(x-.01,z-.01,x+.01,z+.01,v);
  const house=(x,z)=>FRONT.some(f=>{const [a,b]=local(f,x,z),[w,d]=SIZE[f.id];return Math.abs(a)<w/2+.3&&b>-d/2-1.9&&b<FACE[f.id]+.5;});
  for(let z=z0+7;z<=z1-7;z+=c)for(let x=x0+7;x<=x1-7;x+=c){const cx=(Math.floor((x-nav.x0)/c)+.5)*c+nav.x0,cz=(Math.floor((z-nav.z0)/c)+.5)*c+nav.z0;if(onDock(cx,cz,.05)){o(cx,cz,1);continue;}const d=shoreD(cx,cz);if(d<1.4){if(isleD(cx,cz)<-1.6)o(cx,cz,1);continue;}if(d>8&&house(cx,cz))continue;
    {const [a,b]=local(BOATHOUSE,cx,cz);if(a>-8.4&&a<9.4&&b>-12&&b<6.6)continue;}o(cx,cz,1);}
  for(const [a0,b0,a1,b1] of LAUNCH)for(let a=a0+.35;a<=a1-.3;a+=.45)for(let b=b0+.35;b<=b1-.2;b+=.45){const [x,z]=spin(BOATHOUSE,a,b);o(x,z,1);}
  for(let a=7.9;a<9;a+=.4)for(let b=5;b<8;b+=.5){const [x,z]=spin(BOATHOUSE,a,b);o(x,z,1);}
  // the docks are narrower than a cell can be sure of: a line of open cells down the middle of each
  for(const [d,len] of [[PIER,PIER.len],...DOCKS.map(q=>[q,DOCK.len])])for(let t=-1.6;t<len-.7;t+=c/4)for(const u of [-.55,0,.55]){const [x,z]=spin(d,u,t);o(x,z,1);}}
// the grid's squares are wider than a dock: hold a walker's feet to its boards (main.js, each step). p {x,z}
export function holdDock(p,m=.28){{const [a,b]=local(BOATHOUSE,p.x,p.z);if(a>-9.5&&a<11&&b<5&&b>-13){if(inLaunch(a,b,-m))return false;let k=null,D=2.4;for(const r of LAUNCH){const u=cl(a,r[0]+m,r[2]-m),v=cl(b,r[1]+m,r[3]-m),d=Math.hypot(u-a,v-b);if(d<D){D=d;k=[u,v];}}if(k){[p.x,p.z]=spin(BOATHOUSE,...k);return true;}}}
  if(shoreD(p.x,p.z)>4.6||onDock(p.x,p.z,-m))return false;for(const d of [PIER,...DOCKS]){const pub=d===PIER,hw=pub?PIER.hw:DOCK.hw,len=d.len,hd=pub?PIER.head:DOCK.head,[a,b]=local(d,p.x,p.z);if(b<.3||b>len+2||Math.abs(a)>hd[0]/2+2)continue;
    const nb=Math.min(b,len-m),w=nb>len-hd[1]+m?hd[0]/2-m:hw-m,na=cl(a,-w,w),[x,z]=spin(d,na,nb);if(Math.hypot(x-p.x,z-p.z)>2.2)continue;p.x=x;p.z=z;return true;}return false;}
export const LAMPS=[];for(let i=0;i<Math.round(L/34);i++){const s=(i+.5)*L/Math.round(L/34),side=i%2?1:-1,p=roadAt(s);if(s<9||s>L-9)continue;LAMPS.push([p.x+p.nx*side*4.6,p.z+p.nz*side*4.6,Math.atan2(-p.nx*side,-p.nz*side)]);}
// the shoreline as a ring, for the hole in the land's grass (world.js) and the lawn's outer edge: the same points, so the two sheets meet
export const RING_N=288;
export const lakeRing=(d=LK.lip+.5)=>{const o=[];for(let i=0;i<=RING_N;i++)o.push(shoreAt((i%RING_N)/RING_N*TAU,d));return o;};
// the shore path: from the car park past the Boathouse, the pier and the green to the fire ring and the beach
export const PATH=(()=>{const o=[];for(let i=0;i<=46;i++){const a=-2.27+i/46*(2.27-.80);o.push(shoreAt(a,17.6+.5*Math.sin(a*9)));}return o;})();
// the boats for hire, tied up along the launching deck; what each is, and where he steps in from
export const HIRE=[['row0','lk_rowboat',-5.6],['canoe0','lk_canoe',-1.6],['row1','lk_rowboat',2.4],['kayak0','lk_kayak',5.8]].map(([id,model,a])=>{const [x,z]=spin(BOATHOUSE,a,-12.25),[u,w]=spin(BOATHOUSE,a,-10.4);return {id,model,x,z,yaw:BOATHOUSE.yaw+PI/2,step:[u,w]};});
export const BENCH=[-1.79,-1.5,-1.12].map(a=>{const [x,z]=shoreAt(a,15.6);return {x,z,yaw:Math.atan2(CX-x,CZ-z)};});
// what lies in a boat nobody is using: [model, x, y over the waterline, z, turned] in the boat's frame
export const SHIP={lk_rowboat:[['lk_oar',-.24,.27,.12,.04],['lk_oar',.24,.27,.02,-.05]],lk_canoe:[['lk_paddle',.12,.29,-.35,.1]],lk_kayak:[['lk_paddle2',0,.36,.42,1.5]]};
export const shipAt=(b,[,x,y,z,t],base=LK.water)=>{const c=Math.cos(b.yaw),s=Math.sin(b.yaw);return {x:b.x+x*c+z*s,y:base+y,z:b.z-x*s+z*c,yaw:b.yaw+t};};
export function lakeItems(){const o=[],put=(id,x,z,yaw=0,obb,y=0,m={})=>o.push({id,x,y,z,yaw,...(obb?{obb}:{}),...m,area:'lakeside'}),h=hash;
  put('lk_boatdeck',BOATHOUSE.x,BOATHOUSE.z,BOATHOUSE.yaw);put('lk_boathouse',BOATHOUSE.x,BOATHOUSE.z,BOATHOUSE.yaw,[[0,-.2,7.6,5.3],...[-7.2,-4.4,-1.6,1.6,4.4,7.2].map(x=>[x,6.95,.2,.2])]);
  put('lk_pier',PIER.x,PIER.z,PIER.yaw,null,DECK);
  DOCKS.forEach((d,i)=>{put('lk_dock',d.x,d.z,d.yaw,null,DECK);if(!d.boat)return;const big=d.boat==='bowrider',[x,z]=spin(d,(i%2?1:-1)*(big?3.75:3.05),d.len-(big?3.4:2.1));put(big?'lk_bowrider':d.boat,x,z,d.yaw+(i%3?PI:0),null,LK.water,{moor:i});});
  for(const b of HIRE)put(b.model,b.x,b.z,b.yaw,null,LK.water,{mv:b.id});
  for(const [b,k] of [...HIRE.map(b=>[b,b.id]),...o.filter(i=>i.moor!=null).map(b=>[{...b,model:b.id},null])])(SHIP[b.model]||[]).forEach((s,i)=>{const q=shipAt(b,s);put(s[0],q.x,q.z,q.yaw,null,q.y,k?{mv:`ship-${k}-${i}`}:{});});
  for(const [m,k] of [['lk_oar','oarL'],['lk_oar','oarR'],['lk_paddle','paddle'],['lk_paddle2','paddle2'],['lk_rod','rod'],['lk_fork','fork']])put(m,BOATHOUSE.x,BOATHOUSE.z,0,null,0,{mv:k,hidden:true});
  put('lk_bandstand',GREEN.x,GREEN.z,PI,[[0,0,3.5,3.5]]);
  put('lk_fire',FIRE.x,FIRE.z,0,[[0,0,1.2,1.2],[2.1,0,.4,.8]]);for(const a of CHAIRS){const [x,z,y]=a;put('lk_chair',x,z,y,[[0,.1,.4,.45]],bedY(x,z));}
  for(const b of BENCH)put('pz_bench',b.x,b.z,b.yaw,[[0,0,1,.45]]);
  {const [x,z]=spin(BOATHOUSE,10.8,.5);put('lk_rack',x,z,BOATHOUSE.yaw,[[0,0,.9,2.4]],bedY(x,z));}{const [x,z]=spin(BOATHOUSE,5.4,8.6);put('pz_bin',x,z,BOATHOUSE.yaw,[[0,0,.7,.35]]);}
  put('lk_sign',IN.x+9.4,488,PI,[[0,0,2.7,.5]]);
  // the beach: umbrellas and loungers on the sand, a lifeguard's chair
  for(const [a,d,y] of [[-1.22,7.4,.3],[-1.10,8.2,-.2],[-.98,7.2,.1]]){const [x,z]=shoreAt(a,d);put('beach_umbrella',x,z,y,[[0,0,.2,.2]],bedY(x,z));const [u,w]=shoreAt(a+.022,d-.4);put('beach_lounger',u,w,Math.atan2(CX-u,CZ-w),[[0,0,.45,1]],bedY(u,w));}
  // boulders where the shore is wild and round the island
  for(let i=0;i<64;i++){const a=h(i,1,81)*TAU;const b=a>PI?a-TAU:a;if(b>-2.35&&b<-.75)continue;const s=.28+h(i,2,81)**2*.9,[x,z]=shoreAt(a,(h(i,3,81)-.45)*3.2);if(onDock(x,z,1))continue;put('lat_rock',x,z,h(i,4,81)*6.28,null,bedY(x,z)-.3*s,{s});}
  for(let i=0;i<16;i++){const s=.4+h(i,2,82)*.9,[x,z]=isleAt(i/16*TAU+h(i,1,82)*.3,1+h(i,3,82)*.1);put('lat_rock',x,z,h(i,4,82)*6.28,null,bedY(x,z)-.32*s,{s});}
  return o;}
export const CHAIRS=[.4,1.35,2.2,3.1,4.0].map(t=>{const x=FIRE.x+Math.cos(t)*2.7,z=FIRE.z+Math.sin(t)*2.7;return [x,z,Math.atan2(FIRE.x-x,FIRE.z-z)];}).filter(([x,z])=>Math.hypot(x-FIRE.x-2.1,z-FIRE.z)>1.3);
export const lakeLights=()=>[...LAMPS.map(([x,z,y])=>({x:x+Math.sin(y)*1.4,y:.05,z:z+Math.cos(y)*1.4,r:9,k:5})),...[-6,-14,-22.5].map((b,i)=>{const [x,z]=spin(PIER,0,-b);return {x,y:DECK+.03,z,r:4.4,k:4};}),{...(([x,z])=>({x,z}))(spin(BOATHOUSE,0,7.4)),y:.2,r:9,k:6},{x:GREEN.x,y:.8,z:GREEN.z,r:6.5,k:6}];
// the swim site (swim.js): deep enough water anywhere off the shore; a lap goes along the beach's float line
export const lakeSwim=()=>({id:'lake',area:'lakeside',name:'Lake Serene',water:LK.water,floor:LK.bed,box:[LK.c[0]-104,LK.c[1]-62,LK.c[0]+104,LK.c[1]+62],wet:(x,z,m=0)=>shoreD(x,z)<-2.1-m&&isleD(x,z)>2+m&&!onDock(x,z,.35+m)&&!(([a,b])=>Math.abs(a)<8.2+m&&b<5-m*0&&b>-13.4-m)(local(BOATHOUSE,x,z)),
  lap:[-1.28,-1.02,-.8,-1.02].map((a,i)=>shoreAt(a,i%2?-13:-9)),lapSay:'Out along the float line and back…',lapLabel:'🏊 Swim the float line'});
// the lakefront homes for houses.js Neighborhood: each its own paint
const PALS={lk_shingle:[{wall:'#8d958f',trim:'#f3f1ea',door:'#21384e',shut:'#ece9df',roof:'#5e5b57'},{wall:'#a08e78',trim:'#f1ece0',door:'#5a1f1c',shut:'#f1ece0',roof:'#4d4a47'},{wall:'#6c7f8c',trim:'#f5f4ef',door:'#d0a23a',shut:'#f5f4ef',roof:'#55565a'},{wall:'#c3bba9',trim:'#fbfaf5',door:'#2e4a3a',shut:'#5b6d5c',roof:'#6a6259'}],
  lk_lodge:[{wall:'#7a5a3c',trim:'#5c4029',door:'#5a2c1a',shut:'#8a5a34',roof:'#46504a'},{wall:'#5d4b3b',trim:'#46362a',door:'#23402f',shut:'#a5774b',roof:'#4b4642'},{wall:'#8b6b49',trim:'#55402c',door:'#6b1f17',shut:'#7b4e2b',roof:'#3f4a43'},{wall:'#6a5846',trim:'#6a4a30',door:'#2c3d52',shut:'#9a6a40',roof:'#50504c'}],
  lk_glass:[{wall:'#ece9e1',trim:'#4a3a29',door:'#2a2a2a'},{wall:'#d9d3c6',trim:'#3a3a3c',door:'#2a2a2a'},{wall:'#c9cbc8',trim:'#5a4632',door:'#2a2a2a'}]};
export const lakeHomes=()=>{const n={};return FRONT.map(f=>{const k=n[f.id]=(n[f.id]||0)+1,P=PALS[f.id];return {id:f.id,x:f.x,z:f.z,yaw:f.yaw,size:SIZE[f.id],door:DOORS[f.id],pal:P[(k-1)%P.length]};});};
