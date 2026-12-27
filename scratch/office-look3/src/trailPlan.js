// Backbone Ridge Trail Park (owner, 2026-12-27, the car plan part 5: "an offroad lifted truck with visible suspension + mud/rock trail"), numbers only: the ground, the map,
// the walking grid, the truck's suspension and the tests read it. North is -z. In the foothills under the Hills Parkway: a gravel yard with the trailhead shop, the air
// station and the wash rack, then one loop. In order: whoops, the bog, the log ladder, the twist-up mounds, the climb, the overlook, the Vertebrae (a staircase of rock
// down the back), the ford, home. What a wheel stands on is this height, so every rock and log drawn is really driven over. trail.js draws it, trailPlay.js plays it.
export const TR={box:[-1292,-308,-1132,-158],name:'Backbone Ridge',hw:2.7};
const PI=Math.PI,hyp=Math.hypot,cl=(v,a,b)=>v<a?a:v>b?b:v,sm=t=>{t=cl(t,0,1);return t*t*(3-2*t);},mix=(a,b,t)=>a+(b-a)*t;
export const hash=(x,z,k=0)=>{const v=Math.sin(x*12.9898+z*78.233+k*37.719)*43758.5453;return v-Math.floor(v);};
export const noise=(x,z,k=0)=>{const i=Math.floor(x),j=Math.floor(z),u=sm(x-i),v=sm(z-j);return mix(mix(hash(i,j,k),hash(i+1,j,k),u),mix(hash(i,j+1,k),hash(i+1,j+1,k),u),v);};
export const fbm=(x,z,k=0)=>noise(x,z,k)*.55+noise(x*2.1+7,z*2.1+3,k)*.29+noise(x*4.3+1,z*4.3+9,k)*.16;
export const YARD={x0:-1181,z0:-300,x1:-1139,z1:-264,y:.42};          // the staging yard: flat gravel
export const LANE={x:-1136,z:-299.5,hw:3.4};                            // where the lane from the parkway comes in
// ---- the loop: [x, z, height of the way there]
const KEY=[[-1178,-277,.42],[-1191,-281,.9],[-1208,-288,1.5],[-1230,-292,1.7],[-1254,-287,1.7],[-1271,-272,1.7],[-1276,-252,1.6],[-1271,-233,1.7],[-1263,-215,1.8],[-1266,-196,1.8],[-1257,-179,1.8],[-1236,-174,1.9],[-1212,-175,2],
  [-1195,-184,2.1],[-1191,-198,2.3],[-1198,-212,7.0],[-1207,-224,9.8],[-1214,-233,9.9],[-1223,-241,9.0],[-1229,-251,6.0],[-1230,-262,2.9],[-1223,-271,1.9],[-1210,-270,1.7],[-1199,-260,1.5],[-1189,-248,1.35],[-1176,-239,1.5],[-1161,-238,1.4],[-1153,-247,1.1],[-1155,-259,.6],[-1160,-268,.42]];
export const LOOP=(()=>{const P=[],at=i=>KEY[cl(i,0,KEY.length-1)];let s=0;for(let i=0;i<KEY.length-1;i++){const a=at(i-1),b=at(i),c=at(i+1),d=at(i+2),n=Math.round(hyp(c[0]-b[0],c[1]-b[1])/.5);
    for(let j=0;j<n;j++){const t=j/n,q=m=>.5*(2*b[m]+(c[m]-a[m])*t+(2*a[m]-5*b[m]+4*c[m]-d[m])*t*t+(3*b[m]-a[m]-3*c[m]+d[m])*t*t*t);P.push({x:q(0),z:q(1),h:q(2)});}}const e=KEY[KEY.length-1];P.push({x:e[0],z:e[1],h:e[2]});
  P.forEach((p,i)=>{if(i)s+=hyp(p.x-P[i-1].x,p.z-P[i-1].z);p.s=s;const a=P[Math.max(0,i-1)],b=P[Math.min(P.length-1,i+1)],l=hyp(b.x-a.x,b.z-a.z)||1;p.tx=(b.x-a.x)/l;p.tz=(b.z-a.z)/l;});P.len=s;return P;})();
const CELL=6,GRID=new Map(),key=(x,z)=>Math.floor(x/CELL)*8192+Math.floor(z/CELL);
LOOP.forEach((p,i)=>{for(let a=-2;a<=2;a++)for(let b=-2;b<=2;b++){const k=key(p.x+a*CELL,p.z+b*CELL),L=GRID.get(k)||GRID.set(k,[]).get(k);if(L[L.length-1]!==i)L.push(i);}});
// where a point is on the loop: s along it, t metres off its middle (+ = the right hand going round), d = |t|; null when it is far off
export function onLoop(x,z){const L=GRID.get(key(x,z));if(!L)return null;let b=1e9,k=0;for(const i of L){const p=LOOP[i],d=(p.x-x)**2+(p.z-z)**2;if(d<b){b=d;k=i;}}if(b>144)return null;const p=LOOP[k],u=(x-p.x)*p.tx+(z-p.z)*p.tz,t=(x-p.x)*-p.tz+(z-p.z)*p.tx,n=LOOP[cl(k+(u>0?1:-1),0,LOOP.length-1)],l=Math.abs(n.s-p.s)||1;
  return {s:p.s+u,t,d:Math.sqrt(b),h:mix(p.h,n.h,cl(Math.abs(u)/l,0,1)),i:k};}
export const atS=s=>{s=cl(s,0,LOOP.len);let a=0,b=LOOP.length-1;while(b-a>1){const m=(a+b)>>1;LOOP[m].s<=s?a=m:b=m;}const p=LOOP[a],q=LOOP[b],t=(s-p.s)/(q.s-p.s||1);return {x:mix(p.x,q.x,t),z:mix(p.z,q.z,t),h:mix(p.h,q.h,t),tx:p.tx,tz:p.tz,yaw:Math.atan2(p.tx,p.tz),s};};
export const off=(s,t)=>{const p=atS(s);return [p.x-p.tz*t,p.z+p.tx*t];};
const sOf=(x,z)=>onLoop(x,z).s;
// ---- what is on it. s0..s1 along the loop
const S=(x,z)=>sOf(x,z);
export const PARTS=(()=>{const mud=S(-1276,-251),log=S(-1264,-218),mog=S(-1238,-174),up=S(-1195,-206),top=S(-1214,-233),bone=S(-1228,-249),ford=S(-1190,-249),who=S(-1230,-292);return {
  whoops:{s0:who-13,s1:who+13,name:'Whoop-de-doos',rate:'green'},mud:{s0:mud-9,s1:mud+9,name:'The Bog',rate:'blue'},logs:{s0:log-6.5,s1:log+6.5,name:'Log Ladder',rate:'blue'},mounds:{s0:mog-12,s1:mog+12,name:'The Twist-Up',rate:'green'},
  climb:{s0:up-13,s1:up+12,name:'Backbone Climb',rate:'blue'},top:{s0:top-5,s1:top+4,name:'The Overlook',rate:'green'},rocks:{s0:bone-12,s1:bone+15,name:'The Vertebrae',rate:'black'},ford:{s0:ford-4,s1:ford+4,name:'Kettle Ford',rate:'green'}};})();
export const LOGS=Array.from({length:7},(_,i)=>({s:PARTS.logs.s0+1.2+i*1.75,r:.15+.05*hash(i,3),skew:(hash(i,5)-.5)*.22,len:5.6+hash(i,6)*.9}));
// the rocks of the staircase: [s, t, radius, height, a turn, a tilt]; big slabs first, the small ones wedged between them
export const ROCKS=(()=>{const o=[],R=PARTS.rocks;for(let i=0;i<900&&o.length<150;i++){const big=o.length<34,s=mix(R.s0,R.s1,hash(i,1,11)),t=(hash(i,2,11)-.5)*7.4,r=big?.62+hash(i,3,11)*.5:.24+hash(i,3,11)*.3;if(o.some(q=>hyp(q[0]-s,q[1]-t)<(q[2]+r)*(big?.86:.72)))continue;o.push([s,t,r,r*(big?.42:.55)*(.7+.5*hash(i,4,11))*(Math.abs(t)>2.6?1.6:1),hash(i,5,11)*PI,(hash(i,6,11)-.5)*.5]);}return o;})();
const STEPS=[.2,.42,.62,.8].map((k,i)=>({s:mix(PARTS.rocks.s0,PARTS.rocks.s1,k),h:[.34,.42,.38,.32][i]}));      // ledges: the way drops all at once
const rockAt=(s,t)=>{let y=0,w=0;for(const [a,b,r,h,q,k] of ROCKS){const u=s-a,v=t-b;if(u*u+v*v>r*r*1.5)continue;const c=Math.cos(q),n=Math.sin(q),e=u*c+v*n,f=-u*n+v*c,d=Math.max(Math.abs(e)*.98,Math.abs(f)*1.12,Math.abs(e*.7+f*.72)*1.02,Math.abs(e*.72-f*.7)*1.08)/r;if(d>=1)continue;
    const z=h*(1-sm((d-.62)/.38))*(1+k*e/r)+h*.12*(noise(u*5+a,v*5+b,4)-.5);if(z>y)y=z;w=Math.max(w,1-sm((d-.86)/.14));}return [y,w];};
export const CREEK={p:[[-1206,-241],[-1198,-244.5],[-1189.5,-248.5],[-1182,-253],[-1175,-254]],w:1.25,y:.82,pond:{x:-1171,z:-253.4,r:4.6}};
export function creekAt(x,z){let d=1e9;const P=CREEK.p;for(let i=0;i<P.length-1;i++){const a=P[i],b=P[i+1],dx=b[0]-a[0],dz=b[1]-a[1],t=cl(((x-a[0])*dx+(z-a[1])*dz)/(dx*dx+dz*dz),0,1),q=hyp(x-a[0]-dx*t,z-a[1]-dz*t);if(q<d)d=q;}return Math.min(d-CREEK.w,hyp(x-CREEK.pond.x,z-CREEK.pond.z)-CREEK.pond.r*(1+.12*Math.sin(3*Math.atan2(z-CREEK.pond.z,x-CREEK.pond.x))));}
const wide=(t,a,b)=>1-sm((Math.abs(t)-a)/(b-a));
// what the obstacles add to the way there
function shape(s,t){let y=0;const P=PARTS,inn=(q,e=2)=>sm((s-q.s0)/e)*sm((q.s1-s)/e);
  if(s>P.whoops.s0&&s<P.whoops.s1)y+=.42*inn(P.whoops)*(.5-.5*Math.cos((s-P.whoops.s0)*2*PI/5.2))*wide(t,2.6,4.6);
  if(s>P.mud.s0&&s<P.mud.s1){const k=inn(P.mud,4.5);y-=k*wide(t,2.4,4.6)*(.80+.10*Math.sin(s*1.3)*Math.sin(t*1.7+s*.4));y-=k*.16*(Math.exp(-(((t-.86)/.2)**2))+Math.exp(-(((t+.86)/.2)**2)));y+=k*.07*(noise(s*3,t*3,8)-.5);}
  if(s>P.logs.s0-1&&s<P.logs.s1+1)for(const l of LOGS){const u=s-l.s-l.skew*t;if(Math.abs(u)<l.r&&Math.abs(t)<l.len/2)y=Math.max(y,Math.sqrt(l.r*l.r-u*u)*1.25-.02);}
  if(s>P.mounds.s0&&s<P.mounds.s1)y+=.40*inn(P.mounds)*(.5+.5*Math.sin((s-P.mounds.s0)*2*PI/5.6)*Math.tanh(t*2.4))*wide(t,2.3,4.4);
  return y;}
const steps=s=>{let y=0;for(const q of STEPS)y+=q.h*(.5-sm((s-q.s+.08)/.16))*Math.exp(-(((s-q.s)/2.6)**2));return y;};
// ---- the land round it: a bony ridge down the middle, knolls, everything falling to the plain at the edge of the park
const edge=(x,z)=>{const [a,b,c,d]=TR.box;return Math.min(x-a,c-x,z-b,d-z);};
function wild(x,z){const g=(cx,cz,a,b,q)=>{const c=Math.cos(q),s=Math.sin(q),u=(x-cx)*c+(z-cz)*s,v=-(x-cx)*s+(z-cz)*c;return Math.exp(-(u*u/(a*a)+v*v/(b*b)));},n=fbm(x/19,z/19,3),m=fbm(x/6,z/6,5);
  const r=g(-1215,-226,31,15,.86);return 1.5+(n-.42)*2.6+(m-.5)*.7+r*(8.4+3.2*(fbm(x/7,z/7,9)-.4))+g(-1243,-222,12,17,.1)*4.6+g(-1168,-196,20,15,-.4)*5.2+g(-1246,-262,11,9,.5)*2.4;}
const inYard=(x,z)=>Math.max(YARD.x0-x,x-YARD.x1,YARD.z0-z,z-YARD.z1);   // metres outside it, negative within
export function trailY(x,z){let y=wild(x,z);const q=onLoop(x,z);
  if(q){const k=wide(q.d,TR.hw,TR.hw+4.6);if(k>0){let h=q.h+shape(q.s,q.t);const R=PARTS.rocks;if(q.s>R.s0-1&&q.s<R.s1+1&&q.d<5){const [a]=rockAt(q.s,q.t);h+=steps(q.s+.35*(noise(q.t*.9,q.s*.2,6)-.5))+a;}else h+=.05*(noise(x*1.3,z*1.3,12)-.5)-.045*(Math.exp(-(((q.t-.84)/.22)**2))+Math.exp(-(((q.t+.84)/.22)**2)));y=mix(y,h,k);}}
  const c=creekAt(x,z);if(c<2.6)y=Math.min(y,mix(CREEK.y-.42-.2*sm(-c/2),y,sm((c+.7)/3.3)))+(c<.6?.10*Math.max(0,noise(x*2.6,z*2.6,14)-.45):0);
  const g=inYard(x,z);if(g<7)y=mix(YARD.y,y,sm(g/7));
  const l=Math.max(Math.abs(z-LANE.z)-LANE.hw,LANE.x-1-x),e=edge(x,z);if(e<15){const to=mix(.17,-.10,sm(l/2.5));y=mix(to,y,sm((e-(l<0?.2:.8))/14));}return y;}
export const slopeAt=(x,z,e=.7)=>hyp(trailY(x+e,z)-trailY(x-e,z),trailY(x,z+e)-trailY(x,z-e))/(2*e);
export const inTrail=(x,z)=>x>TR.box[0]&&x<TR.box[2]&&z>TR.box[1]&&z<TR.box[3];
export const MUDY=(()=>{const p=atS((PARTS.mud.s0+PARTS.mud.s1)/2);return p.h-.34;})();                         // where the water stands in the bog
export const FORDY=CREEK.y;
// what is under a wheel: {k, deep}: 'mud' (how deep), 'water', 'rock', 'log', 'dirt', 'gravel', 'grass'
export function under(x,z){if(!inTrail(x,z))return null;if(inYard(x,z)<.5)return {k:'gravel',deep:0};const c=creekAt(x,z);if(c<.1)return {k:'water',deep:Math.max(0,FORDY-trailY(x,z))};const q=onLoop(x,z);if(!q||q.d>TR.hw+1.2)return {k:'grass',deep:0,s:q&&q.s};const P=PARTS;
  if(q.s>P.mud.s0+1.6&&q.s<P.mud.s1-1.6)return {k:'mud',deep:Math.max(.05,MUDY-trailY(x,z)+.12),s:q.s};if(q.s>P.rocks.s0&&q.s<P.rocks.s1)return {k:'rock',deep:0,s:q.s};if(q.s>P.logs.s0&&q.s<P.logs.s1)return {k:'log',deep:0,s:q.s};return {k:'dirt',deep:0,s:q.s};}
// [dirt, gravel, mud, rock] 0..1, the rest is grass
export function soils(x,z){const q=onLoop(x,z),n=noise(x*.7,z*.7,21)-.5,c=creekAt(x,z),g=inYard(x,z),l=Math.max(Math.abs(z-LANE.z)-LANE.hw,YARD.x1-x);let d=0,m=0,r=0,v=Math.max(sm((.9-g+n)/1.2),sm((.5-l+n*.6)/.9));
  if(q){d=sm((TR.hw+.5+n*1.6-q.d)/1.3);const P=PARTS;m=Math.max(m,sm((q.s-P.mud.s0+2+n)/2.4)*sm((P.mud.s1+2+n-q.s)/2.4)*sm((4.2+n*1.6-q.d)/1.4));if(q.s>P.rocks.s0-1&&q.s<P.rocks.s1+1&&q.d<5)r=Math.max(r,rockAt(q.s,q.t)[1]);const st=STEPS.some(a=>Math.abs(a.s-q.s)<.3);if(st&&q.d<4)r=Math.max(r,.9);}
  v=Math.max(v,sm((1.1+n*1.2-c)/1));const s=slopeAt(x,z);r=Math.max(r,sm((s-.72+n*.3)/.25)*(q&&q.d<TR.hw?0:1));d=Math.max(d,sm((s-.42+n*.3)/.3)*.7);return [d,v,m,r];}
// ---- what stands there
export const SHOP={x:-1171,z:-295.2,yaw:0},AIR={x:-1160.5,z:-297.4,yaw:0},WASH={x:-1145.4,z:-270.6,yaw:PI},BOARD={x:-1180.2,z:-270.6,yaw:PI/2},FIRE={x:-1165,z:-259.6};
export const STALLS=Array.from({length:7},(_,i)=>({x:-1158+i*0,z:0})).map((_,i)=>({x:-1169.5+i*3.5,z:-268.4,yaw:PI}));
export const LOOKOUT={x:-1217.4,z:-228.4};
export const DAY=8,RIGHT=1;
export function trailItems(){const o=[],put=(id,x,z,yaw=0,obb,m={})=>o.push({id,x,y:trailY(x,z),z,yaw,...(obb?{obb}:{}),...m,area:'trail'}),h=hash;
  put('tr_shop',SHOP.x,SHOP.z,SHOP.yaw,[[0,-.6,4.1,3.2],[-3.6,3.6,.2,.2],[3.6,3.6,.2,.2]]);put('tr_air',AIR.x,AIR.z,AIR.yaw,[[0,0,.7,.4]]);put('tr_wash',WASH.x,WASH.z,WASH.yaw,[[0,-2.5,2.6,.25]]);put('tr_board',BOARD.x,BOARD.z,BOARD.yaw,[[0,0,1.6,.35]]);
  put('tr_arch',LANE.x+.6,LANE.z,PI/2,[[-4.3,0,.3,.3],[4.3,0,.3,.3]]);
  // a post at the start of each obstacle: its mark (green circle, blue square, black diamond), its name
  for(const k in PARTS){const p=PARTS[k],[x,z]=off(p.s0-2.2,3.9),q=atS(p.s0-2.2);put('tr_post_'+k,x,z,q.yaw+PI,[[0,0,.12,.12]]);}
  put('lk_fire',FIRE.x,FIRE.z,0,[[0,0,1.2,1.2]]);for(const [x,z,a] of [[-1174.6,-260,.2],[-1156.4,-260.4,-.15]])put('pz_bench',x,z,a,[[0,0,1,.45]]);put('tr_table',-1163.6,-292.6,.1,[[0,0,.95,.8]]);put('tr_table',-1163.2,-287.6,-.12,[[0,0,.95,.8]]);put('pz_bin',-1166.2,-291,0,[[0,0,.7,.35]]);
  put('tr_loo',-1149.6,-297.6,0,[[0,0,.6,.6]]);put('tr_loo',-1147.9,-297.6,0,[[0,0,.6,.6]]);put('tr_trailer',-1144.6,-288.4,PI/2,[[0,0,1.3,3.1]]);
  put('tr_seat',LOOKOUT.x,LOOKOUT.z,-2.4,[[0,0,.95,.3]]);put('tr_flag',LOOKOUT.x-1.8,LOOKOUT.z+1.2,0,[[0,0,.1,.1]]);
  // the logs of the ladder lie where the wheels meet them; more of them by the way
  for(const l of LOGS){const [x,z]=off(l.s,0),q=atS(l.s);o.push({id:'tr_log',x,y:q.h-.02,z,yaw:q.yaw+Math.atan(l.skew),s:l.r/.17,area:'trail'});}
  // boulders shoulder the staircase, crop out on the ridge and lie about below it
  for(let i=0;i<34;i++){const s=mix(PARTS.rocks.s0-3,PARTS.rocks.s1+3,(i+h(i,1,31)*.8)/34),e=i%2?1:-1,k=.55+h(i,2,31)**2*1.1,[x,z]=off(s,e*(4.1+k*.7+h(i,3,31)*1.4));put(i%3?'mr_boulder':'mr_boulder_b',x,z,h(i,4,31)*6.28,[[0,0,k*.8,k*.8]],{s:k,sink:.3*k});}
  for(let i=0,n=0;i<900&&n<70;i++){const x=mix(TR.box[0]+9,TR.box[2]-9,h(i,1,33)),z=mix(TR.box[1]+9,TR.box[3]-9,h(i,2,33)),q=onLoop(x,z),y=trailY(x,z);if(q&&q.d<5.4||inYard(x,z)<4||creekAt(x,z)<1.4||h(i,3,33)>(y>4?.9:.22)||o.some(a=>hyp(a.x-x,a.z-z)<2.6))continue;const k=.35+h(i,4,33)**2*(y>4?1.7:1);put(i%2?'mr_boulder':'mr_boulder_b',x,z,h(i,5,33)*6.28,[[0,0,k*.8,k*.8]],{s:k,sink:.32*k});n++;}
  for(let i=0;i<46;i++){const p=CREEK.p[Math.floor(h(i,1,35)*4)],k=.16+h(i,2,35)**2*.4,a=h(i,3,35)*6.28,x=p[0]+(h(i,4,35)-.1)*8,z=p[1]-(h(i,4,35)-.1)*4+Math.sin(a)*2,c=creekAt(x,z),q=onLoop(x,z);if(c<-.6||c>1.3||q&&q.d<2.6)continue;put('lat_rock',x,z,a,null,{s:k,sink:.2*k});}
  for(const i of o)if(i.sink){i.y-=i.sink;delete i.sink;}return o;}
// the walking map: all of it is ground; the obstacles' own pieces are taken off by fronts.js. The deep end of the pond stays shut
export function trailNav(nav){const [a,b,c,d]=TR.box;for(let j=nav.iz(b+.5);j<=nav.iz(d-.5);j++)for(let i=nav.ix(a+.5);i<=nav.ix(c-.5);i++){const x=nav.cx(i),z=nav.cz(j),p=CREEK.pond;nav.walk[j*nav.w+i]=hyp(x-p.x,z-p.z)<p.r-1?0:1;}}
export const trailLights=()=>[{x:SHOP.x,y:trailY(SHOP.x,SHOP.z+4)+.05,z:SHOP.z+4.4,r:9,k:6},{x:AIR.x,y:YARD.y+.05,z:AIR.z+1.6,r:5,k:4},{x:WASH.x,y:YARD.y+.05,z:WASH.z-1,r:7,k:5},{x:FIRE.x,y:1,z:FIRE.z,r:6,k:5}];
