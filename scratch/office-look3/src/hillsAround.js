// The land round Empire Hills (owner, 2026-12-23: "right there should be open… more of a hollywood rich beverly hills vibe. This is empire hills not the actual mountains"),
// numbers only, no three.js: soft green and gold hills, lower than Jackie's summit, an estate on each; farther off the low hazy line of hills (peakY, worldPlan.js RIDGES).
import {riverDist} from './river.js';import {wayDist} from './highways.js';
export const sm=(a,b,v)=>{const t=Math.max(0,Math.min(1,(v-a)/(b-a)));return t*t*(3-2*t);};
const hs=(i,j)=>{let h=Math.imul(i|0,374761393)^Math.imul(j|0,668265263);h=Math.imul(h^(h>>>13),1274126177);return ((h^(h>>>16))>>>0)/4294967296;};
export const noise=(x,z)=>{const i=Math.floor(x),j=Math.floor(z),u=sm(0,1,x-i),v=sm(0,1,z-j);return (hs(i,j)*(1-u)+hs(i+1,j)*u)*(1-v)+(hs(i,j+1)*(1-u)+hs(i+1,j+1)*u)*v;};
const near=(L,x,z)=>{let best=1e9;for(let i=1;i<L.length;i++){const [ax,az]=L[i-1],[bx,bz]=L[i],dx=bx-ax,dz=bz-az,t=Math.max(0,Math.min(1,((x-ax)*dx+(z-az)*dz)/(dx*dx+dz*dz)));best=Math.min(best,Math.hypot(x-ax-dx*t,z-az-dz*t));}return best;};
const open=(x,z)=>sm(16,150,riverDist(x,z))*sm(10,58,wayDist(x,z));
// the far line of hills: long folded ridges, no peaks, no snow
export function peakY(r,x,z){const wx=x+70*(noise(x/210,z/210)-.5),wz=z+70*(noise(x/210+9,z/210+4)-.5),d=near(r.line,wx,wz),W=r.w*1.35;if(d>=W)return -3;
  let a=0,f=1/270,amp=.5,w=1;for(let k=0;k<4;k++){let n=1-Math.abs(2*noise(wx*f+k*17.3,wz*f-k*9.1)-1);n*=w;w=Math.min(1,n*1.5);a+=n*amp;amp*=.42;f*=2.07;}
  return -3+Math.pow(1-d/W,.9)*(46+86*a)*open(x,z)*(r.h||1);}
// the hills next door. BOX: the land; the middle is Empire Hills itself (hills.js), which this never touches
export const AROUND=[-1700,-1760,-560,-1010];
const roll=(x,z)=>{const e=Math.max(-1200-x,x+902,-1276-z);if(e<=0)return -3;const [a,b,c,d]=AROUND,rim=Math.min(x-a,c-x,z-b)/110,s=sm(d,d-90,z);if(rim<=0||!s)return -3;
  const n=noise(x/150+4,z/150)*.62+noise(x/66,z/66+7)*.27+noise(x/27+2,z/27)*.11;return -3+(9+50*sm(.18,.86,n))*sm(0,95,e)*sm(0,1,rim)*s*open(x,z);};
// the estates on them: [x, z, model, which way its view looks]. Each stands on its own level lot
const LOTS=[[-1112,-1420,'hh_villa',2.75],[-985,-1455,'hh_glass',.35],[-850,-1395,'hh_georgian',-2.6],[-1255,-1370,'steph',-.7],[-1330,-1215,'hh_glass',1.9],[-1345,-1085,'hh_villa',1.35],[-780,-1235,'hh_glass',-1.2],[-800,-1105,'hh_villa',-2.0],[-1180,-1585,'hh_georgian',.15],[-930,-1610,'jackie',2.95],[-690,-1390,'steph',-.8],[-1470,-1330,'hh_georgian',2.2]];   // hh_*: tools/city/hillhomes.py
export const ESTATES=LOTS.map(([x,z,k,yaw])=>({x,z,k,yaw,y:Math.max(6,roll(x,z)+2)})).filter(e=>roll(e.x,e.z)>4);
// height with the lots levelled, before the lanes are cut
const lotY=(x,z)=>{let h=roll(x,z);if(h<=-3)return h;for(const e of ESTATES){const d=Math.hypot(x-e.x,z-e.z);if(d<62)h+=(e.y-h)*(1-sm(27,62,d));}return h;};
// where the Canyon Bridge comes down
export const LAND_AT=[-975,45.5,-1338];
// the lanes that wind from drive to drive (the shortest set that joins them all): [[x, y, z], ...] every four metres. Each leaves a house straight ahead and goes round the others
const GX={hh_villa:-1.2,hh_glass:9},LANE=2.4,out=(e,d)=>{const c=Math.cos(e.yaw),s=Math.sin(e.yaw),g=GX[e.k]||0;return [e.x+g*c+d*s,e.z-g*s+d*c];};
export const LANES=(()=>{const n=ESTATES.length,got=new Set([0]),L=[],G=ESTATES.map(e=>out(e,46));
  while(got.size<n){let b=null;for(const i of got)for(let j=0;j<n;j++)if(!got.has(j)){const d=Math.hypot(G[i][0]-G[j][0],G[i][1]-G[j][1]);if(!b||d<b[0])b=[d,i,j];}got.add(b[2]);
    const A=ESTATES[b[1]],B=ESTATES[b[2]],K=[out(A,27),out(A,36),G[b[1]],G[b[2]],out(B,36),out(B,27)],P=[],D=Math.max(1,b[0]);
    for(let k=0;k<K.length-1;k++){const m=k===2?Math.max(2,Math.round(D/4)):3;for(let q=0;q<m;q++){const t=q/m,w=k===2?Math.sin(t*Math.PI)*Math.sin(t*Math.PI*2.2+b[1])*Math.min(16,D*.1):0,dx=(K[k+1][0]-K[k][0])/D,dz=(K[k+1][1]-K[k][1])/D;P.push([K[k][0]+(K[k+1][0]-K[k][0])*t-dz*w*(k===2),K[k][1]+(K[k+1][1]-K[k][1])*t+dx*w*(k===2)]);}}P.push(K[5]);
    const e=6;for(let r=0;r<60;r++){for(let k=e;k<P.length-e;k++){for(const q of ESTATES){const dx=P[k][0]-q.x,dz=P[k][1]-q.z,d=Math.hypot(dx,dz)||1;if(d<43){P[k][0]+=dx/d*(43-d);P[k][1]+=dz/d*(43-d);}}}
      const C=P.map(p=>[...p]);for(let k=3;k<P.length-3;k++)for(const a of [0,1])P[k][a]=(C[k-1][a]+C[k][a]*2+C[k+1][a])/4;}
    const F=[P[0]];let r=0;for(let k=1;k<P.length;k++){const [ax,az]=P[k-1],l=Math.hypot(P[k][0]-ax,P[k][1]-az);for(let u=4-r;u<=l;u+=4)F.push([ax+(P[k][0]-ax)*u/l,az+(P[k][1]-az)*u/l]);r=(r+l)%4;}{const z=P[P.length-1],y=F[F.length-1];if(Math.hypot(z[0]-y[0],z[1]-y[1])<3)F.pop();F.push(z);}
    let Y=F.map(p=>Math.max(1,lotY(...p)));for(let q=0;q<400;q++)Y=Y.map((y,k)=>k<1||k>Y.length-2?y:(Y[k-1]+y*2+Y[k+1])/4);L.push(F.map((p,k)=>[p[0],Y[k],p[1]]));}
  // from the Canyon Bridge's landing (highways.js) to the nearest of them, so every house up here is on a road from Empire Hills (owner, 2026-12-24: "No barriers at all there is
  // no reason why i cant drive to the other houses in the hill")
  {let b=null;for(const l of L)for(const p of l){const d=Math.hypot(p[0]-LAND_AT[0],p[2]-LAND_AT[2]);if(!b||d<b[0])b=[d,p];}const [X,Y0,Z]=LAND_AT,[x,y,z]=b[1],n=Math.max(2,Math.round(b[0]/4)),o=[];for(let i=0;i<=n;i++){const t=i/n;o.push([X+(x-X)*t,Y0+(y-Y0)*sm(0,1,t),Z+(z-Z)*t]);}L.push(o);}
  return L;})();
export const LANE_W=LANE,boxes=LANES.map(l=>[Math.min(...l.map(p=>p[0]))-26,Math.min(...l.map(p=>p[2]))-26,Math.max(...l.map(p=>p[0]))+26,Math.max(...l.map(p=>p[2]))+26]);
export function laneAt(x,z){let d=1e9,y=0;LANES.forEach((l,i)=>{const b=boxes[i];if(x<b[0]||z<b[1]||x>b[2]||z>b[3])return;for(let k=1;k<l.length;k++){const [ax,ay,az]=l[k-1],[bx,by,bz]=l[k],dx=bx-ax,dz=bz-az,t=Math.max(0,Math.min(1,((x-ax)*dx+(z-az)*dz)/(dx*dx+dz*dz||1))),q=Math.hypot(x-ax-dx*t,z-az-dz*t);if(q<d){d=q;y=ay+(by-ay)*t;}}});return [d,y];}
export function aroundY(x,z){let h=lotY(x,z);if(h<=-3)return h;const [d,y]=laneAt(x,z);if(d<25)h+=(y-.12-h)*(1-sm(8,25,d));return h;}
// what stands there (fronts.js): the hills' own house models, drawn light from this far
export function aroundItems(){return ESTATES.flatMap(e=>(e.k.startsWith('hh_')?[e.k,e.k+'_garden']:e.k==='jackie'?['jackie_house','jackie_deck1','jackie_deck2','jackie_terrace','jackie_garage']:['steph_house','steph_deck1','steph_deck2']).map(id=>{
  const c=Math.cos(e.yaw),s=Math.sin(e.yaw),[lx,lz]=id==='jackie_garage'?[-20.6,7]:[0,0];return {id,x:e.x+lx*c+lz*s,y:e.y+(e.k==='jackie'?3.5:0),z:e.z-lx*s+lz*c,yaw:e.yaw,area:'empirewood'};}));}
