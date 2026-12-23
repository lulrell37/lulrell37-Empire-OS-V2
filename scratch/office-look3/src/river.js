// The river (stage 3, 2026-12-22; owner: "that river is too straight… I need realism"). In front of downtown it keeps its built-up reach
// (the beach, the marina, the two bridges: world.js RIVER, x -200..200); past that it follows the plan's bends (worldPlan.js WATER.river):
// down from the north-west, past the city, away to the south-east, widening as it goes. Its banks out there are natural: a pebble strand
// at the water, a worn grass lip of uneven height, boulders, reeds and shrubs, trees leaning over it. Nobody can walk there; it is what
// he sees from the bridges, the beach and the park, so the hills that ring an area open where the river passes (riverGap).
import * as THREE from 'three';
import {WATER} from './worldPlan.js';import {fall,RIVER_END,WATER_Y,riverCut} from './bayPlan.js';
import {surface} from './pbr.js';
import {col} from './util.js';
import {hash,plantFixed,have} from './trees.js';
export const REACH=200;   // the built-up part, dead straight at z 86, 16 m wide: as far as the city's paving and the suburb's lawn go
const MID=86;
// centre line: plan points outside the reach, joined to it, as a smooth curve; [x, z, half width] every ~7 m
function trace(P){const out=[];const n=P.length;const at=i=>P[Math.max(0,Math.min(n-1,i))];
  for(let i=0;i<n-1;i++){const a=at(i-1),b=at(i),c=at(i+1),d=at(i+2),L=Math.hypot(c[0]-b[0],c[1]-b[1]),k=Math.max(2,Math.round(L/7));
    for(let j=0;j<k;j++){const t=j/k,q=m=>.5*(2*b[m]+(c[m]-a[m])*t+(2*a[m]-5*b[m]+4*c[m]-d[m])*t*t+(3*b[m]-a[m]-3*c[m]+d[m])*t*t*t);out.push([q(0),q(1),b[2]+(c[2]-b[2])*t]);}}
  out.push(P[n-1].slice());return out;}
const plan=WATER.river.map((p,i)=>[p[0],p[1],(WATER.riverW[Math.min(i,WATER.riverW.length-1)])/2]);
const west=[...plan.filter(p=>p[0]<-300),[-262,70,11.5],[-228,82,9],[-REACH,MID,8],[-REACH+30,MID,8]];
const east=[[REACH-30,MID,8],[REACH,MID,8],[230,89,9],[268,99,11.4],...plan.filter(p=>p[0]>300)];
const cut=(L,f)=>L.filter(f);
export const RIVER_W=cut(trace(west),p=>p[0]<=-REACH+.5),RIVER_E=cut(trace(east),p=>p[0]>=REACH-.5&&p[0]<RIVER_END);   // it ends in the bay (bayPlan.js), 2.4 m lower
RIVER_W[RIVER_W.length-1]=[-REACH+4,MID,8];RIVER_E[0]=[REACH-4,MID,8];   // 4 m under the straight water, so no seam shows
const ALL=[...RIVER_W,...RIVER_E];
export const RIVER_DIG=riverCut(RIVER_E);   // cut out of the grass (world.js)
// metres from the water's edge (negative = in the river)
export function riverDist(x,z){if(Math.abs(x)<=REACH)return Math.abs(z-MID)-8;let b=1e9;for(const p of ALL){const d=Math.hypot(x-p[0],z-p[1])-p[2];if(d<b)b=d;}return b;}
// how much of a hill is left near the river: none on its banks, all of it 46 m away
export function riverGap(x,z){const d=riverDist(x,z);if(d>=46)return 1;const t=Math.max(0,(d-7)/39);return t*t*(3-2*t);}
const n1=(s,k)=>{const i=Math.floor(s),f=s-i,u=f*f*(3-2*f);return hash(i,k,3)*(1-u)+hash(i+1,k,3)*u;};
export function buildRiver(scene,waterTex,waterMat,avoid=()=>false){const out={meshes:[]};
  const wP=[],wU=[],wI=[],gP=[],gU=[],gC=[],gI=[],pP=[],pU=[],pC=[],pI=[];
  const lush=col('#d8e4c8'),dry=col('#e6d8a6'),wet=col('#5d574a'),peb=col('#b8b0a0'),T=new THREE.Color();
  const side=(L,k)=>{const n=L.length,a=L[Math.max(0,k-1)],b=L[Math.min(n-1,k+1)],l=Math.hypot(b[0]-a[0],b[1]-a[1])||1;return [-(b[1]-a[1])/l,(b[0]-a[0])/l];};
  for(const [which,L] of [[0,RIVER_W],[1,RIVER_E]]){let s=0;const base=wP.length/3,gb=[],pb=[];
    L.forEach((p,k)=>{if(k)s+=Math.hypot(p[0]-L[k-1][0],p[1]-L[k-1][1]);const [nx,nz]=side(L,k),fl=which?fall(p[0]):0,dy=(WATER_Y+.03)*fl;
      for(let j=0;j<=4;j++){const o=(j/2-1)*(p[2]+1.4);wP.push(p[0]+nx*o,-.024+dy,p[1]+nz*o);wU.push(s/18,o/3.2);}   // the texture's size on the ground matches the built-up reach
      if(k<L.length-1)for(let j=0;j<4;j++){const q=base+k*5+j;wI.push(q,q+1,q+5,q+1,q+6,q+5);}
      // near the built-up reach the bank starts level with its walls
      const start=Math.min(1,Math.abs(Math.abs(p[0])-REACH)/16);
      for(const sd of [-1,1]){const key=which*2+(sd>0?1:0),w=(1.6+2.6*n1(s/17,key+10))*(1-fl)+2.2*fl,hi=(.55+1.25*n1(s/23,key+20))*(.35+.65*start),far=9+9*n1(s/31,key+30);
        const at=o=>{const x=p[0]+nx*sd*(p[2]+o);return [which?Math.max(REACH,x):Math.min(-REACH,x),p[1]+nz*sd*(p[2]+o)];};   // never over the paving
        // strand: from under the water up to the grass lip
        const S=[[-1.2,-.34],[0,-.05],[w*.55,.10],[w,.24]],q=pb[key]||(pb[key]=[]);const st=pP.length/3;q.push(st);
        S.forEach(([o,y],i)=>{const [x,z]=at(o+(i>1?(hash(k,i,key)-.5)*.5:0));pP.push(x,y+dy,z);pU.push(s/2.4,o/2.4);T.copy(wet).lerp(peb,i<2?i*.25:.75+.25*hash(k,i,5));pC.push(T.r,T.g,T.b);});
        // the bank: a steep little scarp, the crest, then falling away to the meadow
        const G=[[w-.25,.16+dy],[w+.5+1.4*fl,hi*.72+dy*.45],[w+1.7+2.4*fl,hi],[w+Math.max(far*.45,fl*6),hi*.72],[w+far+fl*2,.02],[w+far+2.5+fl*2,-.12]],r=gb[key]||(gb[key]=[]);const gs=gP.length/3;r.push(gs);
        G.forEach(([o,y],i)=>{const [x,z]=at(o+(i>0&&i<4?(hash(k,i,key+7)-.5)*.7:0));gP.push(x,y+(i>1&&i<4?(hash(k,i,key+9)-.5)*.16:0),z);gU.push(x/4,-z/4);T.copy(lush).lerp(dry,i===0?.9:i===1?.5:.35*n1(s/12+i,key+40));gC.push(T.r,T.g,T.b);});}});
    for(const [arr,cnt,I] of [[pb,4,pI],[gb,6,gI]])for(const key in arr){const A=arr[key],flip=(key&1)===1;for(let k=0;k<A.length-1;k++)for(let j=0;j<cnt-1;j++){const a=A[k]+j,b=A[k+1]+j;if(flip)I.push(a,a+1,b,a+1,b+1,b);else I.push(a,b,a+1,a+1,b,b+1);}}}
  const mesh=(P,U,C,I,mat,name)=>{const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(U,2));if(C)g.setAttribute('color',new THREE.Float32BufferAttribute(C,3));for(let t=0;t<I.length;t+=3){const a=I[t]*3,b=I[t+1]*3,c=I[t+2]*3;if((P[b+2]-P[a+2])*(P[c]-P[a])-(P[b]-P[a])*(P[c+2]-P[a+2])<0){const q=I[t+1];I[t+1]=I[t+2];I[t+2]=q;}}   // every triangle faces up
    g.setIndex(I);g.computeVertexNormals();
    const m=new THREE.Mesh(g,mat);m.name=name;m.receiveShadow=true;m.userData.areaShared=true;scene.add(m);out.meshes.push(m);return m;};
  // the same water, but its picture counted in metres here (the plane in front of downtown repeats it by its own size)
  const wt=waterTex.clone();wt.wrapS=wt.wrapT=THREE.RepeatWrapping;wt.repeat.set(1,1);wt.needsUpdate=true;out.tex=wt;const wm=waterMat.clone();wm.map=wt;
  const w=mesh(wP,wU,null,wI,wm,'river-water');w.geometry.attributes.normal.array.forEach((_,i,a)=>{a[i]=i%3===1?1:0;});
  const gm=surface('grass'),pm=surface('gravel',{envMapIntensity:.35});mesh(gP,gU,gC,gI,gm,'river-bank');mesh(pP,pU,pC,pI,pm,'river-strand');
  // what grows along it: seen from the city's side of the hills and the suburbs' alike
  const TREES=[['oak_live',9,13],['tree_small_02',6,9.5],['oak_live',7,10],['pine_stone',10,14]],BUSH=['shrub_01','shrub_02','shrub_04'].filter(have);let trees=0,bushes=0;
  for(const L of [RIVER_W,RIVER_E])L.forEach((p,k)=>{const far=Math.hypot(p[0],p[1]-MID);if(far>900)return;const [nx,nz]=side(L,k);
    for(const sd of [-1,1]){const h=hash(k,sd+5,p[0]>0?81:82);
      const put=(name,o,ht)=>{const x=p[0]+nx*sd*(p[2]+o),z=p[1]+nz*sd*(p[2]+o);if(avoid(x,z)||Math.abs(x)<REACH+5||riverDist(x,z)<o*.7)return false;for(const a of ['city','suburbs'])plantFixed(a,name,x,z,ht,-.05);return true;};
      if(h<.42){const t=TREES[Math.floor(hash(k,sd,83)*TREES.length)];if(put(t[0],7+hash(k,sd,84)*16,t[1]+(t[2]-t[1])*hash(k,sd,85)))trees++;}
      if(BUSH.length&&far<520&&hash(k,sd,86)<.6){if(put(BUSH[Math.floor(hash(k,sd,87)*BUSH.length)],4+hash(k,sd,88)*4,1.1+hash(k,sd,89)*1.6))bushes++;}}});
  out.trees=trees;out.bushes=bushes;return out;}
// boulders at the water's edge, for fronts.js: the ones he can get near enough to see
export function riverRocks(){const out=[];for(const L of [RIVER_W,RIVER_E])for(let k=1;k<L.length-1;k++){const p=L[k];if(Math.abs(p[0])<REACH+6||Math.abs(p[0])>430)continue;
    const a=L[k-1],b=L[k+1],l=Math.hypot(b[0]-a[0],b[1]-a[1]),nx=-(b[1]-a[1])/l,nz=(b[0]-a[0])/l;
    for(const sd of [-1,1]){if(hash(k,sd,91)>.45)continue;const n=1+Math.floor(hash(k,sd,92)*3);for(let i=0;i<n;i++){const o=p[2]+(hash(k*7+i,sd,93)-.35)*3.4,s=.28+hash(k*7+i,sd,94)**2*.85;
        out.push({id:'lat_rock',x:p[0]+nx*sd*o+(hash(k+i,sd,95)-.5)*5,y:-.3*s-.1,z:p[1]+nz*sd*o+(hash(k+i,sd,96)-.5)*2,yaw:hash(k+i,sd,97)*6.28,s,always:true});}}}
  return out;}
