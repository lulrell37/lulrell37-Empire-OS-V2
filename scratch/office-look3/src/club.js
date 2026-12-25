// The country club's course on the ground (clubPlan.js has the numbers): mown fairways in two greens, fringes and greens rolled smooth, raked sand, teeing
// grounds with their markers, cups and flags, the path between the holes, the car park and the two tennis courts. hillsHomes.js builds it with the estates.
import * as THREE from 'three';
import {Site,round,smooth,strip,close} from './sitekit.js';
import {fillPolys} from './roadmesh.js';
import {polygonClipping} from './roads.js';
import {hash} from './trees.js';
import {Batch,col} from './util.js';
import {surface} from './pbr.js';
import {hillY,hillNormal,lakeIn,drapeBatch} from './hills.js';
import {CLUB,clubLocal,HOLES,RANGE,TEE_R,cupOf,lineGap,greenAt,sandAt,lieAt} from './clubPlan.js';
const PI=Math.PI,h=hash,AREA='empirewood';
const oval=(cx,cz,rx,rz,t=0,n=56,wob=0,seed=0)=>{const c=Math.cos(t),s=Math.sin(t);return close(Array.from({length:n},(_,i)=>{const a=i/n*2*PI,k=1+wob*(Math.sin(a*3+seed)+.6*Math.sin(a*5+seed*2)),u=Math.cos(a)*rx*k,v=Math.sin(a)*rz*k;return [cx+u*c-v*s,cz+u*s+v*c];}));};
// a fairway: along the line, a little in from the tee, its edges swelling and narrowing
export function fairwayRing(H){const P=smooth(H.line,2.5),L=[],R=[],n=P.length;P.forEach((p,i)=>{const a=P[Math.max(0,i-1)],b=P[Math.min(n-1,i+1)],l=Math.hypot(b[0]-a[0],b[1]-a[1])||1,nx=-(b[1]-a[1])/l,nz=(b[0]-a[0])/l,d=Math.hypot(p[0]-H.line[0][0],p[1]-H.line[0][1]);if(d<16)return;
    const k=Math.min(1,.45+(d-16)/14)*Math.min(1,.7+(n-1-i)*.06),w=s=>H.fw*k*(1+.13*Math.sin(i*.42+s*1.7+H.n*2));L.push([p[0]+nx*w(1),p[1]+nz*w(1)]);R.push([p[0]-nx*w(-1),p[1]-nz*w(-1)]);});return close([...L,...R.reverse()]);}
// the walk and cart path: from the clubhouse round the holes in order and home
export const PATH=[[-1061,-558.7],[-1072,-555.6],[-1086,-554.6],[-1112,-545],[-1112,-500],[-1108,-452],[-1096,-438],[-1060,-436],[-1010,-438],[-985,-440],[-950,-440],[-914,-444],[-911,-470],[-909,-530],[-912,-585],[-916,-603]];
export const PATH2=[[-1061,-558.7],[-1048,-555.8],[-1034,-557.5],[-1020,-564],[-1002,-572]];
// from the drive down to the courts, and from the car park round the road's end to the front door
export const PATH3=[[-1073,-600.6],[-1082,-606],[-1091,-611.5],[-1098.5,-620],[-1101.4,-633]],PATH4=[[-1037.6,-643.5],[-1034.8,-638],[-1033.8,-628],[-1034.4,-614],[-1038.4,-605.4],[-1044,-600],[-1047.4,-598.4]];
export const CLUB_WET=.35;                                  // the course keeps this far off the lake's edge
export function buildClub(scene){const S=new Site(scene,AREA,.14),B={fair:new Batch(),fair2:new Batch(),fringe:new Batch(),green:new Batch(),tee:new Batch(),sand:new Batch(),lip:new Batch(),path:new Batch(),court:new Batch(),line:new Batch()},w=col('#ffffff');
  const greens=e=>HOLES.map(H=>{const g=H.line.at(-1),k=1+e/Math.min(H.green[0],H.green[1]);return [oval(g[0],g[1],H.green[0]*k,H.green[1]*k,H.green[2])];}),
    sand=e=>HOLES.flatMap(H=>H.sand.map((q,i)=>[oval(q[0],q[1],q[2]+e,q[3]+e,q[4],48,.055,H.n*3+i)])),tees=HOLES.map(H=>{const [a,b]=H.line,t=Math.atan2(b[1]-a[1],b[0]-a[0]);return [oval(a[0],a[1],TEE_R[0],TEE_R[1],t,40)];});
  const G=greens(0),F=greens(1.6),K=sand(0),D=polygonClipping.difference;
  for(const H of HOLES){if(H.over)continue;const ring=[[fairwayRing(H)]],a=H.line[0],b=H.line.at(-1),l=Math.hypot(b[0]-a[0],b[1]-a[1]),ux=(b[0]-a[0])/l,uz=(b[1]-a[1])/l,body=D(ring,...F,...sand(.35),...tees);
    // mown up and back: bands across the line, light and dark
    const bands=[];for(let s=10;s<l+20;s+=11){const c=[a[0]+ux*(s+2.75),a[1]+uz*(s+2.75)],q=(u,v)=>[c[0]+ux*u-uz*v,c[1]+uz*u+ux*v];bands.push([close([q(-2.75,-30),q(2.75,-30),q(2.75,30),q(-2.75,30)])]);}
    fillPolys(B.fair,D(body,...bands),.05,2.2,w);fillPolys(B.fair2,polygonClipping.intersection(body,bands),.05,2.2,w);}
  fillPolys(B.fringe,D(polygonClipping.union(...F),...G,...K),.055,1.8,w);fillPolys(B.green,polygonClipping.union(...G),.06,1.1,w);fillPolys(B.tee,polygonClipping.union(...tees),.06,1.5,w);
  fillPolys(B.sand,polygonClipping.union(...K),.05,1.6,w);fillPolys(B.lip,D(polygonClipping.union(...sand(.34)),...K),.052,1.4,w);
  // the driving range: a mown strip, mats at the tee, the distances cut across it
  {const [a,z]=RANGE.tee,[c,d]=RANGE.to,ring=strip([[a,z],[c,d]],RANGE.w*.86);fillPolys(B.fair2,D([[ring]],...HOLES.filter(H=>!H.over).map(H=>[fairwayRing(H)]),...F,...sand(.35)),.047,2.2,w);}
  const pth=p=>strip(smooth(p,1.6),2.1);fillPolys(B.path,D(polygonClipping.union([pth(PATH)],[pth(PATH2)],[pth(PATH3)],[pth(PATH4)]),[strip(smooth(CLUB.loop,1),5.2)],[close([[-1081,-566],[-1041,-566],[-1041,-559.02],[-1081,-559.02]])]),.045,2,w);
  for(const k of ['fair','fair2','fringe','green','tee','sand','lip','path'])drapeBatch(B[k],{maxEdge:k==='sand'||k==='lip'?.9:1.8});
  // ---- tennis: blue inside green, regulation lines
  const bx=(x0,z0,x1,z1)=>round(x0,z0,x1,z1,.02,2);
  {const [p,q]=CLUB.tennis,[RW,RL]=CLUB.run,e=9.55+.02;void RW;fillPolys(B.court,D([[bx(p.x-e-.05,p.z-RL/2,q.x+e+.05,p.z+RL/2)]],CLUB.tennis.map(c=>[bx(c.x-RW/2,c.z-RL/2,c.x+RW/2,c.z+RL/2)])),.05,2,col('#5b9470'));}   // the strip between them and the rim by the fence, the same surface
  for(const c of CLUB.tennis){const [W,L]=CLUB.court,[RW,RL]=CLUB.run,X=W/2,Z=L/2,s=X-1.37;fillPolys(B.court,D([[bx(c.x-RW/2,c.z-RL/2,c.x+RW/2,c.z+RL/2)]],[[bx(c.x-X,c.z-Z,c.x+X,c.z+Z)]]),.05,2,col('#5b9470'));fillPolys(B.court,[[bx(c.x-X,c.z-Z,c.x+X,c.z+Z)]],.05,2,col('#4f86bd'));
    const ln=(x0,z0,x1,z1,t=.05)=>fillPolys(B.line,[[bx(c.x+Math.min(x0,x1)-(x0===x1?t/2:0),c.z+Math.min(z0,z1)-(z0===z1?t/2:0),c.x+Math.max(x0,x1)+(x0===x1?t/2:0),c.z+Math.max(z0,z1)+(z0===z1?t/2:0))]],.056,1,col('#dcdcd4'));
    for(const q of [-1,1]){ln(q*X,-Z,q*X,Z);ln(q*s,-Z,q*s,Z);ln(-X,q*Z,X,q*Z,.1);ln(-s,q*6.4,s,q*6.4);ln(0,q*Z,0,q*(Z-.3));}ln(0,-6.4,0,6.4);}
  drapeBatch(B.court,{maxEdge:4});drapeBatch(B.line,{maxEdge:4});
  const off=(m,k)=>{m.polygonOffset=true;m.polygonOffsetFactor=m.polygonOffsetUnits=-k;return m;},mat={fair:off(surface('lawn',{color:0xb9d98a}),1),fair2:off(surface('lawn',{color:0x96c06c}),1),fringe:off(surface('lawn',{color:0xa3cc78}),2),green:off(surface('lawn',{color:0xc6eb94}),3),tee:off(surface('lawn',{color:0xc6eb94}),3),
    sand:off(surface('sand',{color:0xfff3da}),2),lip:off(surface('lawn',{color:0x7da355}),3),path:off(surface('concrete',{envMapIntensity:.3,color:0xe6ddcb}),2),court:off(surface('concrete',{envMapIntensity:.25}),2),line:off(new THREE.MeshStandardMaterial({vertexColors:true,roughness:.8}),4)};
  for(const k of ['fair','fair2','fringe','green','tee'])mat[k].userData.turf=false;   // mown short: no blades stand on the course
  for(const k in B){if(B[k].empty||!B[k].p.length)continue;const m=new THREE.Mesh(B[k].geo(),mat[k]);m.receiveShadow=true;S.add(m,'club-'+k);}
  clubFront(S);
  // ---- trees frame each hole, never on it
  const free=(x,z,m)=>lakeIn(x,z)<-3&&sandAt(x,z)>1.5&&HOLES.every(H=>greenAt(H,x,z)>1.7&&lineGap(H,x,z)>H.fw+m&&Math.hypot(x-H.line[0][0],z-H.line[0][1])>6)&&clubFree(x,z,m);
  for(let i=0;i<360;i++){const x=-1118+h(i,1,91)*214,z=-620+h(i,2,91)*188;if(!free(x,z,3.5)||[...S.trees||(S.trees=[])].some(q=>Math.hypot(q[0]-x,q[1]-z)<7.5))continue;S.trees.push([x,z]);const t=h(i,3,91),k=t<.36?'pine_stone':t<.62?'oak_live':t<.8?'jacaranda_tree':'palm_royal';S.plant(k,x,z,k==='palm_royal'?10:k==='jacaranda_tree'?6.6:8.5+h(i,4,91)*3,hillY(x,z)-.08);
    if(h(i,5,91)<.5)S.plant('shrub_02',x+1.7,z+.8,.9+h(i,6,91)*.5,hillY(x+1.7,z+.8)-.06);}
  S.golf=new Course(scene);return S;}
// the front of the club: the drive under the porch round its bed of flowers, the car park, the planting against the walls
function clubFront(S){const L=CLUB.lot,C=CLUB.house,U=polygonClipping.union,D=polygonClipping.difference,A=(lx,lz)=>[C.x-lx,C.z-lz],w=col('#ffffff'),[bx,bz,br]=CLUB.bed;
  const drv=smooth(CLUB.loop,1),lane=[strip(drv,4.6)],edge=[strip(drv,5.2)];
  const B0=CLUB.bulb,off=[oval(B0[0],B0[1],B0[2],B0[2],0,72)];
  fillPolys(S.b('stone'),D(edge,lane,off),.055,1.5,col('#d8ccb4'));fillPolys(S.b('sett'),D(lane,off),.05,1.9,col('#d9c3a4'));
  // the car park: asphalt, a kerb round it with planted ends, bays, an accessible pair nearest the walk
  const [a,b,n]=L.stalls,W=(b-a)/n,mouth=close([[-1066.6,L.way-6.2],[-1063.4,L.way-3.9],[-1059,L.way-3.3],[L.x0+1,L.way-3.3],[L.x0+1,L.way+3.3],[-1059,L.way+3.3],[-1063.4,L.way+3.9],[-1066.6,L.way+6.2]]);
  fillPolys(S.b('asph'),U([round(L.x0,L.z0,L.x1,L.z1,1.2)],[mouth]),.045,6,col('#c2c3c4'));
  const pad=(x0,z0,x1,z1,r=.8)=>S.pad(x0,z0,x1,z1,r,{top:'soil',y:.19});
  for(const [z0,z1] of [[L.z0,L.z0+5.3],[L.z1-5.3,L.z1]]){pad(L.x0,z0,a-.1,z1);pad(b+.1,z0,L.x1,z1);}pad(a-.1,L.z0-1.1,b+.1,L.z0,.3);pad(a-.1,L.z1,-1039.2,L.z1+1.1,.3);pad(-1035.8,L.z1,b+.1,L.z1+1.1,.3);
  for(const [z0,z1] of [[L.z0+.1,L.z0+5.3],[L.z1-5.3,L.z1-.1]])S.bays(a,b,z0,z1,n);
  // everything above was laid at height nought: onto the ground
  for(const k in S.B){if(!S.B[k].p.length)continue;drapeBatch(S.B[k],{maxEdge:k==='kerb'?3:2});}
  {const m=new THREE.Mesh(S.B.sett.geo(),surface('setts',{envMapIntensity:.35}));m.receiveShadow=true;S.add(m,'drive');}
  S.finish(clubStalls());for(const i of [4,5]){S.access(a+(i+.5)*W,L.z1-1.6,PI);const m=S.scene.children.at(-1);m.position.y+=L.y+.02;}
  const P=(k,x,z,t,sink=.05)=>S.plant(k,x,z,t,hillY(x,z)-sink);
  for(const x of [(L.x0+a)/2,(b+L.x1)/2])for(const z of [L.z0+2.6,L.z1-2.6]){P('jacaranda_tree',x,z,5.8+h(x,z,2),-.1);for(let i=0;i<7;i++)P(i%2?'shrub_04':'shrub_02',x+(h(i,z,3)-.5)*1.5,z-2+i*.66,.55+h(i,x,4)*.3,-.12);}
  for(let x=a+.3;x<b;x+=.95){P('shrub_02',x,L.z0-.55,.95+h(x,1,5)*.2,-.1);if(Math.abs(x+1037.5)>2.1)P('shrub_02',x,L.z1+.55,.95+h(x,2,5)*.2,-.1);}
  // the bed the drive goes round: colour in rings, a palm each side of the view to the door
  for(const [r,kinds,t] of [[br,['shrub_02'],.6],[br*.68,['shrub_04','shrub_01'],.65],[br*.34,['shrub_01'],.8]]){const m=Math.round(r*2*PI/.72);for(let i=0;i<m;i++){const q=i/m*2*PI;P(kinds[i%kinds.length],bx+Math.cos(q)*r,bz+Math.sin(q)*r,t+h(i,r,6)*.15);}}
  for(const s of [-1,1]){P('palm_royal',s<0?-1078.6:-1042.6,-596.4,9.6+h(s,1,7));P('palm_royal',C.x+s*17.4,-588.4,10.4+h(s,2,7));P('palm_royal',C.x+s*24.4,-586.5,11+h(s,3,7));P('cypress_italian',C.x+s*7.4,-590.6,s<0?5.4:5.8);
    P('cypress_italian',C.x+s*21.7,-586,6.2);P('cypress_italian',C.x+s*21.7,-579,6.6);P('cypress_italian',C.x+s*21.7,-571.5,6);
    for(let i=0;i<13;i++){const lx=12.6+i*.62;P(i%3===0?'shrub_01':i%2?'shrub_04':'shrub_02',C.x+s*lx,-586.1-h(i,s,8)*.3,.8+h(i,s,9)*.45);}
    for(let i=0;i<20;i++)P(i%4===1?'shrub_01':i%2?'shrub_02':'shrub_04',C.x+s*20.75,-584.4+i*.84,.75+h(i,s,10)*.4);
    for(let i=0;i<22;i++)P(i%3?'shrub_02':'shrub_04',C.x+s*(4.3+i*.74),-558.5,.55+h(i,s,11)*.2);}}
export const clubStalls=()=>{const L=CLUB.lot,[a,b,n]=L.stalls,w=(b-a)/n;return [0,1].flatMap(r=>Array.from({length:n},(_,i)=>({x:a+(i+.5)*w,z:r?L.z1-2.7:L.z0+2.7,yaw:r?PI:0,r,i}))).filter(s=>!(s.r&&(s.i===4||s.i===5)));};
// off the range, the path, the courts and the clubhouse
export function clubFree(x,z,m=0){const C=CLUB.house,seg=(a,b)=>{const dx=b[0]-a[0],dz=b[1]-a[1],t=Math.max(0,Math.min(1,((x-a[0])*dx+(z-a[1])*dz)/(dx*dx+dz*dz)));return Math.hypot(x-a[0]-dx*t,z-a[1]-dz*t);};
  if(Math.abs(x-C.x)<C.w/2+6+m&&Math.abs(z-C.z)<C.d/2+8+m)return false;const L=CLUB.lot;if(x>-1068-m&&x<L.x1+2+m&&z>L.z0-2-m&&z<L.z1+2+m)return false;
  if(x>-1078-m&&x<-1044+m&&z>-613&&z<-588)return false;if(Math.abs(x+1057)<26+m&&z>-566&&z<-496)return false;   // the drive; the view from the terraceif(seg(RANGE.tee,RANGE.to)<RANGE.w/2+m)return false;for(const P of [PATH,PATH2,PATH3,PATH4])for(let i=1;i<P.length;i++)if(seg(P[i-1],P[i])<1.6+m*.5)return false;
  return CLUB.tennis.every(c=>Math.abs(x-c.x)>CLUB.run[0]/2+1+m||Math.abs(z-c.z)>CLUB.run[1]/2+1+m);}
// ---- what stands on the course: each hole's cup, flag and tee markers. The flags blow; the cup moves with the day of the week
class Course{constructor(scene){this.day=0;const g=this.group=new THREE.Group();g.name='empirewood-club-flags';g.userData.areaFixed=AREA;g.userData.noMerge=true;this.flags=[];
    const pole=new THREE.CylinderGeometry(.011,.014,2.2,10).translate(0,1.1,0),pm=new THREE.MeshStandardMaterial({color:0xf3efe2,roughness:.35}),fm=new THREE.MeshStandardMaterial({color:0xc2182b,roughness:.8,side:THREE.DoubleSide}),cg=new THREE.CircleGeometry(.054,28).rotateX(-PI/2),cm=new THREE.MeshBasicMaterial({color:0x070806,polygonOffset:true,polygonOffsetFactor:-8,polygonOffsetUnits:-8}),rg=new THREE.RingGeometry(.054,.062,28).rotateX(-PI/2),rm=new THREE.MeshStandardMaterial({color:0xffffff,polygonOffset:true,polygonOffsetFactor:-8,polygonOffsetUnits:-8});
    const prof=[];for(let i=0;i<=8;i++){const a=i/8*PI/2;prof.push(new THREE.Vector2(.075*Math.cos(a),.02+.075*Math.sin(a)));}prof.unshift(new THREE.Vector2(.02,-.1),new THREE.Vector2(.02,.0),new THREE.Vector2(.07,.012));const mk=new THREE.LatheGeometry(prof,20);
    for(const H of HOLES){const f=new THREE.Group(),cloth=new THREE.PlaneGeometry(.5,.34,14,4).translate(.262,0,0),c=new THREE.Mesh(cloth,fm);c.position.y=2;c.userData.p=cloth.attributes.position.array.slice();const p=new THREE.Mesh(pole,pm);p.castShadow=c.castShadow=true;const hole=new THREE.Mesh(cg,cm),lip=new THREE.Mesh(rg,rm);hole.position.y=lip.position.y=.066;f.add(p,c,hole,lip);f.userData={H,c,p};g.add(f);this.flags.push(f);
      const [a,b]=H.line,l=Math.hypot(b[0]-a[0],b[1]-a[1]),ux=(b[0]-a[0])/l,uz=(b[1]-a[1])/l;for(const s of [-1,1]){const m=new THREE.Mesh(mk,fm),x=a[0]+ux*.9-uz*s*1.9,z=a[1]+uz*.9+ux*s*1.9;m.position.set(x,hillY(x,z)+.06,z);m.castShadow=true;g.add(m);}}
    scene.add(g);this.setDay(0);}
  setDay(d){this.day=d;const n=[0,1,0];for(const f of this.flags){const [x,z]=cupOf(f.userData.H,d);f.position.set(x,hillY(x,z),z);}}
  cup(n){return cupOf(HOLES[n-1],this.day);}
  // the pin comes out for a putt
  pin(n,out){const u=this.flags[n-1].userData;u.p.visible=u.c.visible=!out;}
  tick(t,cx,cz){this.group.visible=Math.hypot(cx+1015,cz+525)<420;if(!this.group.visible)return;for(const f of this.flags){if(Math.hypot(f.position.x-cx,f.position.z-cz)>90)continue;const c=f.userData.c,A=c.geometry.attributes.position,p=c.userData.p;for(let i=0;i<A.count;i++){const x=p[i*3];A.array[i*3+2]=Math.sin(x*11-t*6+f.position.x)*.055*x*2;A.array[i*3+1]=p[i*3+1]-x*x*.16;}A.needsUpdate=true;c.geometry.computeVertexNormals();}}}
