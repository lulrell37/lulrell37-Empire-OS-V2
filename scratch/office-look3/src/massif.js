// Empire Hills' summit is a shoulder of the mountains (owner, 2026-12-23: "make the hill top like part of the mountains"), numbers only, no three.js:
//   MASSIF: the wall of rock behind Jackie's road, up to the snow, joined to the northern range; a lower arm comes down west of the hill. The city side stays open;
//   cragY: the mountain's stone breaking through the grass on the hill's own slopes and under her pool, clear of the roads and the lot.
import {hillY} from './hills.js';import {JACKIE as J,jackieLocal} from './hillsLayout.js';import {nearestEdge} from './roads.js';import {riverDist} from './river.js';import {wayDist} from './highways.js';
export const sm=(a,b,v)=>{const t=Math.max(0,Math.min(1,(v-a)/(b-a)));return t*t*(3-2*t);};
const hs=(i,j)=>{let h=Math.imul(i|0,374761393)^Math.imul(j|0,668265263);h=Math.imul(h^(h>>>13),1274126177);return ((h^(h>>>16))>>>0)/4294967296;};
export const noise=(x,z)=>{const i=Math.floor(x),j=Math.floor(z),u=sm(0,1,x-i),v=sm(0,1,z-j);return (hs(i,j)*(1-u)+hs(i+1,j)*u)*(1-v)+(hs(i,j+1)*(1-u)+hs(i+1,j+1)*u)*v;};
const near=(L,x,z)=>{let best=1e9;for(let i=1;i<L.length;i++){const [ax,az]=L[i-1],[bx,bz]=L[i],dx=bx-ax,dz=bz-az,t=Math.max(0,Math.min(1,((x-ax)*dx+(z-az)*dz)/(dx*dx+dz*dz)));best=Math.min(best,Math.hypot(x-ax-dx*t,z-az-dz*t));}return best;};
// the height of range r at a point: sharp crests (ridged noise in five sizes, each finer one stronger where the last stood high), sinking to its feet
export function peakY(r,x,z){const wx=x+70*(noise(x/210,z/210)-.5),wz=z+70*(noise(x/210+9,z/210+4)-.5),d=near(r.line,wx,wz),W=r.w*1.35;if(d>=W)return -3;
  let a=0,f=1/250,amp=.5,w=1;for(let k=0;k<5;k++){let n=1-Math.abs(2*noise(wx*f+k*17.3,wz*f-k*9.1)-1);n*=n*w;w=Math.min(1,n*1.9);a+=n*amp;amp*=.5;f*=2.07;}
  const body=Math.pow(1-d/W,1.15),open=sm(16,150,riverDist(x,z))*sm(10,58,wayDist(x,z));return -3+(body*(150+330*a)+a*34*sm(0,.25,body))*open*(r.h||1);}
export const MASSIF=[{line:[[-1390,-1600],[-1230,-1385],[-1090,-1335],[-965,-1345],[-840,-1440],[-690,-1640]],w:158},{line:[[-1030,-1350],[-1070,-1640],[-1130,-1930]],w:170,h:.9},
  {line:[[-1290,-1420],[-1300,-1200],[-1285,-1040]],w:76,h:.33}];
export const massifY=(x,z)=>Math.max(...MASSIF.map(r=>peakY(r,x,z)));
// how far the stone stands out of the hill at a point (negative: under the grass)
export function cragY(net,x,z){const y=hillY(x,z),up=sm(17,30,y);if(!up)return -1;const [lx,lz]=jackieLocal(x,z),ox=Math.max(-36-lx,lx-35,0),oz=Math.max(-27.5-lz,lz-36,0),lot=sm(1.2,8,Math.hypot(ox,oz));if(!lot)return -1;
  const e=nearestEdge(net,x,z,30),road=e?sm(5,12,e.d-e.e.hw-(e.e.t.shoulder||0)):1;if(!road)return -1;
  const s=Math.hypot(hillY(x+3,z)-hillY(x-3,z),hillY(x,z+3)-hillY(x,z-3))/6,q=noise(x/24+3,z/24)*.62+noise(x/9.5,z/9.5+8)*.38,m=sm(.60-.20*sm(.10,.45,s),.80-.16*sm(.10,.45,s),q)*up*lot*road;
  const r=1-Math.abs(2*noise(x/11+20,z/11)-1),r2=1-Math.abs(2*noise(x/4.1,z/4.1+31)-1);const f=1-Math.abs(2*noise(x/2.3+5,z/2.3+2)-1);let o=-1.4+m*(1.9+4.8*r*r+1.9*r2+.8*f);
  // broken in ledges: the face stands steep between beds of stone that lie nearly level, the beds tilted with the hill
  if(o>0){const T=2.3,b=(o+.22*x*.35+noise(x/7,z/7)*1.6)/T,k=Math.floor(b),q2=b-k;o+=(sm(.62,.9,q2)-q2)*T*.95*sm(0,1,o);}
  if(lz<0&&Math.abs(lx)<70)o=Math.min(o,J.T+J.bed+.4-y+.0*lz);return o;}   // never up into the view from the pool
