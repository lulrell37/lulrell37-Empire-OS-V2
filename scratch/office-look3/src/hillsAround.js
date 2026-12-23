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
const LOTS=[[-1112,-1420,'jackie',2.75],[-985,-1455,'steph',.35],[-850,-1395,'jackie',-2.6],[-1255,-1370,'steph',-.7],[-1330,-1215,'jackie',1.9],[-1345,-1085,'steph',1.35],[-780,-1235,'steph',-1.2],[-800,-1105,'jackie',-2.0],[-1180,-1585,'steph',.15],[-930,-1610,'jackie',2.95],[-690,-1390,'steph',-.8],[-1470,-1330,'jackie',2.2]];
export const ESTATES=LOTS.map(([x,z,k,yaw])=>({x,z,k,yaw,y:Math.max(6,roll(x,z)+2)})).filter(e=>roll(e.x,e.z)>4);
export function aroundY(x,z){let h=roll(x,z);if(h<=-3)return h;for(const e of ESTATES){const d=Math.hypot(x-e.x,z-e.z);if(d<62)h+=(e.y-h)*(1-sm(27,62,d));}return h;}
// what stands there (fronts.js): the hills' own house models, drawn light from this far
export function aroundItems(){return ESTATES.flatMap(e=>(e.k==='jackie'?['jackie_house','jackie_deck1','jackie_deck2','jackie_terrace','jackie_garage']:['steph_house','steph_deck1','steph_deck2']).map(id=>{
  const c=Math.cos(e.yaw),s=Math.sin(e.yaw),[lx,lz]=id==='jackie_garage'?[-20.6,7]:[0,0];return {id,x:e.x+lx*c+lz*s,y:e.y+(e.k==='jackie'?3.5:0),z:e.z-lx*s+lz*c,yaw:e.yaw,area:'empirewood'};}));}
