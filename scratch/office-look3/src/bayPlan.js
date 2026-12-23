// Empire Bay by the port (worldPlan.js WATER.bay), numbers only: the shoreline, the river's last stretch falling to it, what is dug out of the
// land for both. The water lies 2.4 m below the quay. bay.js draws it; river.js and roadmesh.js's grass read this. North is -z.
export const WATER_Y=-2.4;
// the quay's straight front, then round the bay clockwise as seen from above (east, south, west), back up to the river's mouth
export const QUAY={x0:904,x1:1150,z:400};
const NAT=[[1150,400],[1172,398],[1200,380],[1238,344],[1300,322],[1380,330],[1470,352],[1560,356],[1680,346],[1790,352]],GQ=[[1790,352],[1790,786],[2076,786]],NAT2=[[2076,786],[2086,822],[2070,880],[2006,926],[1880,962],[1760,990],[1650,1024],[1560,1120],[1430,1206],[1280,1240],[1120,1214],[980,1140],[880,1030],[826,900],[806,780],[812,660],[808,560],[784,492],[772,462]];
const MOUTH=[[846,416],[870,409],[904,404]];                  // the river's east bank to the quay's corner
const curve=P=>{const o=[],n=P.length,at=i=>P[Math.max(0,Math.min(n-1,i))];for(let i=0;i<n-1;i++){const a=at(i-1),b=at(i),c=at(i+1),d=at(i+2),k=Math.max(1,Math.round(Math.hypot(c[0]-b[0],c[1]-b[1])/(i<5?5:14)));for(let j=0;j<k;j++){const t=j/k,q=m=>.5*(2*b[m]+(c[m]-a[m])*t+(2*a[m]-5*b[m]+4*c[m]-d[m])*t*t+(3*b[m]-a[m]-3*c[m]+d[m])*t*t*t);o.push([q(0),q(1)]);}}o.push(P[n-1]);return o;};
// a little unevenness, so no shore is a drawn curve
const rough=(P,k)=>P.map(([x,z],i)=>i===0||i===P.length-1?[x,z]:[x+Math.sin(i*1.9+k)*1.1+Math.sin(i*.7+k)*1.6,z+Math.cos(i*2.3+k)*1.1+Math.sin(i*.9+k*2)*1.6]);
// NAT ends at Gotham's quay (GQ: straight stone, gotham.js draws its wall) and the natural shore goes on from the pier's far side
export const SHORES=[rough(curve(NAT),1),rough(curve(MOUTH),4),rough(curve(NAT2),2)];
export const BAY=[[QUAY.x0,QUAY.z],[QUAY.x1,QUAY.z],...SHORES[0].slice(1),...GQ.slice(1,-1),...SHORES[2],...SHORES[1]];
{const f=BAY[0],l=BAY[BAY.length-1];if(f[0]!==l[0]||f[1]!==l[1])BAY.push([f[0],f[1]]);}
export function inBay(x,z){let c=false;for(let i=0,j=BAY.length-1;i<BAY.length;j=i++){const a=BAY[i],b=BAY[j];if((a[1]>z)!==(b[1]>z)&&x<(b[0]-a[0])*(z-a[1])/(b[1]-a[1])+a[0])c=!c;}return c;}
export function bayDist(x,z){let d=1e9;for(let i=1;i<BAY.length;i++){const a=BAY[i-1],b=BAY[i],l=(b[0]-a[0])**2+(b[1]-a[1])**2||1,t=Math.max(0,Math.min(1,((x-a[0])*(b[0]-a[0])+(z-a[1])*(b[1]-a[1]))/l));d=Math.min(d,Math.hypot(x-a[0]-(b[0]-a[0])*t,z-a[1]-(b[1]-a[1])*t));}return inBay(x,z)?-d:d;}
// how far the river has fallen at this point of its way (0..1): level under the Beltway, down at the bay by its mouth
export const fall=x=>{const t=Math.max(0,Math.min(1,(x-774)/42));return t*t*(3-2*t);};
export const RIVER_END=836;
// the strip dug out of the grass for the falling stretch: L = the river's centre line [x,z,half width]
export function riverCut(L){const A=[],B=[];L.forEach((p,i)=>{if(p[0]<771||p[0]>RIVER_END)return;const a=L[Math.max(0,i-1)],b=L[Math.min(L.length-1,i+1)],l=Math.hypot(b[0]-a[0],b[1]-a[1])||1,nx=-(b[1]-a[1])/l,nz=(b[0]-a[0])/l,w=p[2]+3.4+2.6*fall(p[0]);A.push([p[0]+nx*w,p[1]+nz*w]);B.push([p[0]-nx*w,p[1]-nz*w]);});return [...A,...B.reverse(),A[0]];}
