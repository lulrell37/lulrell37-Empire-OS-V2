// What stands on the roofs downtown (tools/city/rooftops.py, Blender; owner, 2026-12-25: "the objects as well … go all out"). world.js hands over every
// building near him; each roof gets a stair house, the machines its size needs, a cedar tank on the old brick ones and a mast on the tall ones, laid out
// from the building's own place, so a roof is the same every visit. They used to be plain boxes and sticks.
// id: [half length, half depth] of the ground it covers, turned 0
const FOOT={rt_tower:[3.9,2.9],rt_ahu:[5.3,2.6],rt_tank:[2.3,2.3],rt_stair:[2.8,2.3],rt_vents:[3.6,2.4],rt_mast:[3.9,3.9]};
const rnd=s=>{let a=s>>>0;return ()=>{a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return ((t^t>>>14)>>>0)/4294967296;};};
let jobs=[];export function setRoofs(L){jobs=L;}
// the pieces one roof w x d (metres, inside the parapet) takes, biggest first, none over another: [id, x, z, turn]
export function roofPlan(w,d,h,style,seed){const R=rnd(seed),want=[],A=w*d,out=[];
  if(h>50&&R()<.75)want.push('rt_mast');if(style==='brick'?R()<.8:style==='deco'&&R()<.35)want.push('rt_tank');
  if(h>26||A>420)want.push('rt_tower');want.push('rt_stair','rt_ahu','rt_vents');if(A>330)want.push('rt_ahu');if(A>500)want.push('rt_vents','rt_ahu');
  for(const id of want)for(let k=0;k<26;k++){const q=Math.floor(R()*2)*(id==='rt_mast'?0:1)+(R()<.5?2:0),[a,b]=FOOT[id],hw=q%2?b:a,hd=q%2?a:b,rx=w/2-hw-.5,rz=d/2-hd-.5;if(rx<0||rz<0)continue;
    const x=(R()*2-1)*rx,z=(R()*2-1)*rz;if(out.some(o=>Math.abs(o[1]-x)<o[4]+hw+.5&&Math.abs(o[2]-z)<o[5]+hd+.5))continue;out.push([id,x,z,q*Math.PI/2,hw,hd]);break;}
  return out;}
export function roofItems(){const out=[];
  for(const j of jobs){if(j.noTop||j.noRoof)continue;const [ox,oz]=j.xf(0,0),[ux,uz]=j.xf(1,0),yaw=Math.atan2(-(uz-oz),ux-ox),n=j.tiers.length;
    j.tiers.forEach(([a0,b0,a1,b1,h],i)=>{const up=j.tiers[i+1];if(up&&up[0]>=a0&&up[1]>=b0&&up[2]<=a1&&up[3]<=b1)return;   // the tier above stands on it
      const cx=(a0+a1)/2,cz=(b0+b1)/2,seed=Math.imul(Math.round(ox*7+cx*3),73856093)^Math.imul(Math.round(oz*7+cz*3),19349663)^i;
      for(const [id,x,z,q] of roofPlan(a1-a0-.6,b1-b0-.6,h,j.style,seed)){const [wx,wz]=j.xf(cx+x,cz+z);out.push({id,x:wx,y:h+.02,z:wz,yaw:yaw+q});}});}
  return out;}
