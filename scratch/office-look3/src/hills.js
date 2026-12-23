// Empire Hills' ground (owner, 2026-12-21: "Empire Hills still needs work, I believe it's still just one road"): the estates sit on
// real hills. One height map for the whole area (2 m cells), made once from the road network:
//   - rolling hills north and south of the valley road, the tallest at the top of the estates (~30 m);
//   - flat where Wayne Manor, the mansion (and the lab under it) and each estate's house stand (PADS);
//   - every private road climbs with the hill but is level across its width, its grade smoothed and held under MAX_GRADE.
// groundY (world.js) reads hillY, so his feet, the crowd, cars, residents and markers all stand on it. Plain data, no three.js.
// Empire Hills moved to the hills north-west of the city (2026-12-22, the world plan: "the wealthy part: gated estates on the slopes").
// Everything here keeps its old numbers (L, the layout) and is moved by HILLS_SHIFT; roads.js and places_b.js use the same shift.
export const HILLS_SHIFT={dx:-1417,dz:-760};
const L={x0:300,z0:-430,x1:475,z1:330};
// the summit (owner, 2026-12-23: "hillside… on the hill and have a great view of the distance and see the city"): the top of Empire Hills, ~55 m, wider than the
// old hills so its sides are slopes, not cliffs. Jackie's house stands on its brow and looks south over everything
const TOP={x0:226,x1:506,z0:-508,h:33},topH=(x,z)=>TOP.h*sm(-196,-338,z)*sm(TOP.x0+4,332,x)*(1-sm(442,TOP.x1-4,x))*sm(TOP.z0+4,-452,z);   // high all the way back: past it the land falls open to the hills next door (hillsAround.js)
export const HILLS={x0:TOP.x0+HILLS_SHIFT.dx,z0:TOP.z0+HILLS_SHIFT.dz,x1:TOP.x1+HILLS_SHIFT.dx,z1:L.z1+HILLS_SHIFT.dz,cell:2};
const MAX_GRADE=.11;
// Empire Hills Drive climbs like a canyon road, so it is up on the summit and level before it passes Jackie's gate (owner, 2026-12-23: the gate "looks like it's floating").
// CLIMB: the heights its two bends are built at, in the old numbers
const CANYON=.137,gradeOf=e=>e.name==='Empire Hills Drive'?CANYON:MAX_GRADE,CLIMB=[[372,-166,11.4],[436,-262,30.6]];
const sm=(a,b,x)=>{const t=Math.max(0,Math.min(1,(x-a)/(b-a)));return t*t*(3-2*t);};

// flat ground: [x0,z0,x1,z1, blend metres]. Wayne Manor with its forecourt and gardens, the mansion with the lab under it.
// Estates add theirs (hillsLayout.js) before the map is made.
export const PADS=[[372,-6,486,86,8]].map(([a,b,c,d,e])=>[a+HILLS_SHIFT.dx,b+HILLS_SHIFT.dz,c+HILLS_SHIFT.dx,d+HILLS_SHIFT.dz,e]);   // Wayne Manor's pad went with it to Gotham Heights
// a lot that isn't flat (Jackie's, cut into the slope): f(x,z,height so far) → height
export function addShape(f){PADS.push(f);}
// …or worked on last, after the lake is dug and the roads are cut (the country club's greens on its shore); never within a few metres of a road
const LATE=[];export function addLate(f){LATE.push(f);}
export function addPad(x0,z0,x1,z1,blend=10){PADS.push([x0,z0,x1,z1,blend]);}

// ---- the lake (owner, 2026-12-22, S.T.E.P.H.A.N.I.E.'s house: "her house should be by some water"). Mirror Lake lies in the hollow behind her
// land, the golf course on its far shore: dug into the height map, so its bed is real ground under the water. One outline, no straight edge.
export const LAKE={x:437+HILLS_SHIFT.dx,z:141+HILLS_SHIFT.dz,rx:31.5,rz:32,water:-.32,deep:3.1,rim:9};
const lakeR=a=>1+.09*Math.sin(2*a+.6)+.07*Math.sin(3*a-1.1)+.035*Math.sin(5*a+2.2);
// the shoreline at angle a, pushed out by d metres
export function lakeEdge(a,d=0){const k=lakeR(a);return [LAKE.x+Math.cos(a)*(LAKE.rx*k+d),LAKE.z+Math.sin(a)*(LAKE.rz*k+d)];}
// metres in from the shoreline (negative = on land)
export function lakeIn(x,z){const dx=x-LAKE.x,dz=z-LAKE.z;if(Math.abs(dx)>LAKE.rx*1.3+30||Math.abs(dz)>LAKE.rz*1.3+30)return -30;
  const u=dx/LAKE.rx,v=dz/LAKE.rz,q=Math.hypot(u,v);if(q<1e-3)return LAKE.rz;const a=Math.atan2(v,u),[ex,ez]=lakeEdge(a);return Math.hypot(ex-LAKE.x,ez-LAKE.z)*(1-q/lakeR(a));}
function dug(x,z,h){const d=lakeIn(x,z);if(d<=-LAKE.rim-14)return h;const L=LAKE;
  if(d<0){h*=sm(-L.rim+4,-L.rim-14,d);return h+(L.water+.1-h)*sm(-2.2,0,d)*1;}        // a level margin, dipping to the water
  return L.water+.1-(L.deep-.0)*sm(0,17,d)-.42*sm(0,2.6,d);}

// the hills before roads and pads: a valley along the road at z≈0, rising north (estates) and more gently south (the golf course)
export function baseH(x,z){if(x<HILLS.x0||x>HILLS.x1||z<HILLS.z0||z>HILLS.z1)return 0;x-=HILLS_SHIFT.dx;z-=HILLS_SHIFT.dz;   // the shape in its old numbers
  const roll=6*Math.sin(x*.031+z*.017)+4*Math.sin(x*.057-z*.043+1.3)+2.2*Math.sin(-x*.11+z*.09+.7);
  const north=sm(-112,-330,z)*(22+roll)+sm(-300,-390,z)*6,south=sm(96,190,z)*(7+.55*roll);
  let h=Math.max(0,north+south);
  h*=sm(L.x0,L.x0+32,x)*sm(L.x1,L.x1-32,x)*sm(L.z0,L.z0+26,z)*sm(L.z1,L.z1-24,z);
  return h+topH(x,z);}
function padded(x,z){let h=baseH(x,z);
  for(const P of PADS){if(typeof P==='function'){h=P(x,z,h);continue;}const [x0,z0,x1,z1,b]=P,dx=Math.max(x0-x,0,x-x1),dz=Math.max(z0-z,0,z-z1),d=Math.hypot(dx,dz);if(d>=b)continue;
    const lv=baseH((x0+x1)/2,(z0+z1)/2);h=h+(lv-h)*(1-sm(0,b,d));}
  return dug(x,z,h);}

let HF=null,NX=0,NZ=0;
export const hillsReady=()=>!!HF;
// net: roads.js buildNet(). Each road through the hills gets a height profile, then the map blends every cell to its nearest road.
export function buildHills(net){const {x0,z0,x1,z1,cell}=HILLS;NX=Math.round((x1-x0)/cell)+1;NZ=Math.round((z1-z0)/cell)+1;
  const out=new Float32Array(NX*NZ);
  const mine=net.edges.filter(e=>e.line.p.some(q=>q[0]>x0-10&&q[0]<x1+10&&q[1]>z0-10&&q[1]<z1+10));
  // one height per junction / road end, shared by every road meeting there, then eased until no road between two of them is steeper
  // than MAX_GRADE overall (a junction on a steep hillside is cut in or built up a little)
  const key=q=>Math.round(q[0])+','+Math.round(q[1]),NH=new Map();
  for(const e of mine)for(const q of [e.line.p[0],e.line.p[e.line.p.length-1]])if(!NH.has(key(q))){const c=CLIMB.find(c=>Math.hypot(q[0]-c[0]-HILLS_SHIFT.dx,q[1]-c[1]-HILLS_SHIFT.dz)<6);NH.set(key(q),c?c[2]:padded(q[0],q[1]));}
  for(let it=0;it<200;it++){let moved=false;for(const e of mine){const ka=key(e.line.p[0]),kb=key(e.line.p[e.line.p.length-1]),a=NH.get(ka),b=NH.get(kb),lim=e.line.len*gradeOf(e)*(e.name==='Empire Hills Drive'?.98:.92);
      if(Math.abs(a-b)>lim){const over=(Math.abs(a-b)-lim)/2*Math.sign(a-b);NH.set(ka,a-over);NH.set(kb,b+over);moved=true;}}if(!moved)break;}
  const roads=[];for(const e of mine){const p=e.line.p;
    const L=e.line,n=Math.max(2,Math.ceil(L.len/2)),step=L.len/n,h=new Float32Array(n+1);
    for(let k=0;k<=n;k++){const q=L.at(k*step);h[k]=padded(q[0],q[1]);}
    const ha=NH.get(key(p[0])),hb=NH.get(key(p[p.length-1]));h[0]=ha;h[n]=hb;
    for(let pass=0;pass<3;pass++){const c=h.slice();for(let k=1;k<n;k++){let s=0,w=0;for(let j=-6;j<=6;j++){const i=k+j;if(i<0||i>n)continue;s+=c[i];w++;}h[k]=s/w;}h[0]=ha;h[n]=hb;}
    if(gradeOf(e)===CANYON&&Math.min(ha,hb)>5)for(let k=1;k<n;k++)h[k]=Math.max(h[k],ha+(hb-ha)*k/n);   // an even climb, no dip after a bend
    // every point inside both ends' reach, then neighbour to neighbour, the ends never moved
    const g=gradeOf(e)*step;for(let k=1;k<n;k++)h[k]=Math.max(ha-k*g,hb-(n-k)*g,Math.min(h[k],ha+k*g,hb+(n-k)*g));
    for(let k=1;k<n;k++)h[k]=Math.max(h[k-1]-g,Math.min(h[k],h[k-1]+g));
    for(let k=n-1;k>0;k--)h[k]=Math.max(h[k+1]-g,Math.min(h[k],h[k+1]+g));
    let bb=[1e9,1e9,-1e9,-1e9];for(const q of p){bb=[Math.min(bb[0],q[0]),Math.min(bb[1],q[1]),Math.max(bb[2],q[0]),Math.max(bb[3],q[1])];}
    const bulbA=net.nodes.find(k=>k.kind==='bulb'&&Math.hypot(k.c[0]-p[0][0],k.c[1]-p[0][1])<1),bulbB=net.nodes.find(k=>k.kind==='bulb'&&Math.hypot(k.c[0]-p[p.length-1][0],k.c[1]-p[p.length-1][1])<1);
    roads.push({e,L,h,step,n,bb,hw:e.hw+(e.t.shoulder||0),bulbA:bulbA&&bulbA.r,bulbB:bulbB&&bulbB.r});}
  const R=14;
  for(let j=0;j<NZ;j++)for(let i=0;i<NX;i++){const x=x0+i*cell,z=z0+j*cell;let h=padded(x,z),best=null,bd=1e9;
    for(const r of roads){if(x<r.bb[0]-R-14||x>r.bb[2]+R+14||z<r.bb[1]-R-14||z>r.bb[3]+R+14)continue;const [s,,d]=r.L.nearest(x,z);
      // the round turning place at a road's end is measured from its middle and takes the road's height beside it, so the ground meets it without a step
      let dd=d-r.hw-1.5;if(r.bulbA)dd=Math.min(dd,Math.hypot(x-r.e.line.p[0][0],z-r.e.line.p[0][1])-r.bulbA-2);if(r.bulbB){const q=r.e.line.p[r.e.line.p.length-1];dd=Math.min(dd,Math.hypot(x-q[0],z-q[1])-r.bulbB-2);}
      if(dd>=R||dd>=bd)continue;const k=Math.min(r.n,s/r.step),k0=Math.floor(k),f=k-k0;bd=dd;best=[r.h[k0]+(r.h[Math.min(r.n,k0+1)]-r.h[k0])*f,1-sm(0,R,dd)];}
    if(best)h=h+(best[0]-h)*best[1];const off=sm(1,7,bd);if(off>0)for(const f of LATE)h+=(f(x,z,h)-h)*off;out[j*NX+i]=h;}
  HF=out;return {cells:NX*NZ,roads:roads.length,max:Math.max(...out)};}

// the ground's height (0 outside the hills)
export function hillY(x,z){if(!HF)return 0;const {x0,z0,cell}=HILLS;const fx=(x-x0)/cell,fz=(z-z0)/cell;if(fx<0||fz<0||fx>NX-1||fz>NZ-1)return 0;
  const i=Math.min(NX-2,Math.floor(fx)),j=Math.min(NZ-2,Math.floor(fz)),u=fx-i,v=fz-j,a=HF[j*NX+i],b=HF[j*NX+i+1],c=HF[(j+1)*NX+i],d=HF[(j+1)*NX+i+1];
  return (a*(1-u)+b*u)*(1-v)+(c*(1-u)+d*u)*v;}
// the slope's normal [nx,ny,nz]
export function hillNormal(x,z,out=[0,1,0]){const e=1;const dx=(hillY(x+e,z)-hillY(x-e,z))/(2*e),dz=(hillY(x,z+e)-hillY(x,z-e))/(2*e),l=Math.hypot(dx,1,dz);
  out[0]=-dx/l;out[1]=1/l;out[2]=-dz/l;return out;}
export const LIFT_BOX=[-1200,-1300,-900,-400];   // the 100 m grass cells (roadmesh.js) touching the hills
export const inHills=(x,z)=>x>=HILLS.x0&&x<=HILLS.x1&&z>=HILLS.z0&&z<=HILLS.z1;

// lay flat ground geometry (util.js Batch: p, n, u, c, i) onto the hills: triangles in the hills are split until no edge is over
// maxEdge, then every vertex is lifted by the hill (plus lift) and its normal tilted to the slope. Everything else is untouched.
// fine = [x0,z0,x1,z1,edge]: a stretch where the ground has small shapes (bunkers, greens) and is split closer
export function drapeBatch(b,{maxEdge=3,lift=0,fine=null}={}){if(!HF||!b.p.length)return b;
  const P=b.p,N=b.n,U=b.u,C=b.c,I=b.i,np=[],nn=[],nu=[],nc=[],ni=[],map=new Map();
  const vert=k=>{if(map.has(k))return map.get(k);const id=np.length/3;np.push(P[k*3],P[k*3+1],P[k*3+2]);nn.push(N[k*3],N[k*3+1],N[k*3+2]);nu.push(U[k*2],U[k*2+1]);nc.push(C[k*3],C[k*3+1],C[k*3+2]);map.set(k,id);return id;};
  const mid=new Map();const half=(a,c)=>{const key=a<c?a+','+c:c+','+a;if(mid.has(key))return mid.get(key);const id=np.length/3;
    for(const [arr,src,w] of [[np,np,3],[nn,nn,3],[nc,nc,3]])for(let q=0;q<w;q++)arr.push((src[a*w+q]+src[c*w+q])/2);nu.push((nu[a*2]+nu[c*2])/2,(nu[a*2+1]+nu[c*2+1])/2);mid.set(key,id);return id;};
  const m2=maxEdge*maxEdge,f2=fine?(maxEdge/fine[4])**2:1,L2=(a,c)=>{const d=(np[a*3]-np[c*3])**2+(np[a*3+2]-np[c*3+2])**2;if(!fine)return d;const x=(np[a*3]+np[c*3])/2,z=(np[a*3+2]+np[c*3+2])/2;return x>fine[0]&&x<fine[2]&&z>fine[1]&&z<fine[3]?d*f2:d;};
  const split=(a,c,d,depth)=>{const ab=L2(a,c),bc=L2(c,d),ca=L2(d,a),m=Math.max(ab,bc,ca);if(m<=m2||depth>22){ni.push(a,c,d);return;}
    if(m===ab){const e=half(a,c);split(a,e,d,depth+1);split(e,c,d,depth+1);}else if(m===bc){const e=half(c,d);split(a,c,e,depth+1);split(a,e,d,depth+1);}
    else{const e=half(d,a);split(a,c,e,depth+1);split(e,c,d,depth+1);}};
  const pad=6;
  for(let t=0;t<I.length;t+=3){const a=vert(I[t]),c=vert(I[t+1]),d=vert(I[t+2]);
    const xs=[np[a*3],np[c*3],np[d*3]],zs=[np[a*3+2],np[c*3+2],np[d*3+2]];
    if(Math.max(...xs)<HILLS.x0-pad||Math.min(...xs)>HILLS.x1+pad||Math.max(...zs)<HILLS.z0-pad||Math.min(...zs)>HILLS.z1+pad){ni.push(a,c,d);continue;}
    split(a,c,d,0);}
  // LIFT_BOX: the grass cells left uncut (roadmesh.js grassGeometry, whole 100 m cells touching the hills); roads there sit `lift`
  // above the grass everywhere, the flat valley included, so the two never fight for the same depth
  const nm=[0,1,0];for(let v=0;v<np.length/3;v++){const x=np[v*3],z=np[v*3+2];if(x<LIFT_BOX[0]||x>LIFT_BOX[2]||z<LIFT_BOX[1]||z>LIFT_BOX[3])continue;
    np[v*3+1]+=hillY(x,z)+lift;if(inHills(x,z)&&nn[v*3+1]>.9){hillNormal(x,z,nm);nn[v*3]=nm[0];nn[v*3+1]=nm[1];nn[v*3+2]=nm[2];}}
  b.p=np;b.n=nn;b.u=nu;b.c=nc;b.i=ni;return b;}
