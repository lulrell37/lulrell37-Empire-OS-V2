// What stands in a yard (owner, 2026-12-25: "lets go all out all entire game"): until now a house stood alone on a flat lawn beside a box on a stick.
// yardPlan() picks the pieces (tools/homes/yards.py) for one lot by its seed: a mailbox at the kerb, planted beds along the front wall, the bins by the
// side, a hoop over some driveways, and behind the house, as far back as the ground is really free, a cedar fence with a gate gap, a patio, a swing set,
// a shed, vegetable beds or a birdbath. Everything in the house's own frame (+z the street, 0,0 its middle); houses.js turns it into the world.
import {OUTLINE} from './homeOutline.js';
const PI=Math.PI;
// half sizes on the ground: what each piece keeps clear, and whether he walks round it
const SIZE={yd_patio:[2.1,1.75],yd_swing:[2.75,1.6],yd_shed:[1.5,1.25],yd_veg:[1.25,1.35],yd_bath:[.85,.85]};
// o: {design, W, D, x0, x1 (lot sides), back (z of the last free ground behind), kerb, front (lot line), door {x,z}, garage, drive [x0,x1], R, own}
export function yardPlan(o){const {design,W,D,R}=o,out=[],solid=[],line=OUTLINE[design],N=24;
  const put=(id,x,z,yaw=0,sx=1,hx=0,hz=0)=>{out.push({id,x,z,yaw,sx});if(hx)solid.push([x-hx,z-hz,x+hx,z+hz]);};
  const face=(a,b)=>{if(!line)return D/2;let m=-1e9;for(let i=Math.max(0,Math.floor((a/W+.5)*N));i<=Math.min(N-1,Math.floor((b/W+.5)*N));i++)if(line.front[i]!=null)m=Math.max(m,line.front[i]);return m>-1e8?m:D/2;};
  // the mailbox: brick by the brick and stucco houses, timber by the others
  const mx=o.door.x+1.35,brick=/colonial|townhouse|mediterranean|ranch|deco/.test(design);put(brick?'yd_mail2':'yd_mail',mx,o.kerb-(brick?1.0:.85),0,1,brick?.28:.12,brick?.28:.12);
  // beds along the front, between the door, the garage and the drive
  const gaps=[[o.door.x-1.05,o.door.x+1.05]];if(o.garage)gaps.push([o.garage.x0-.3,o.garage.x1+.3]);if(o.drive)gaps.push([o.drive[0]-.15,o.drive[1]+.15]);
  let a=-W/2+.1;const runs=[];for(const [g0,g1] of gaps.sort((p,q)=>p[0]-q[0])){if(g0>a)runs.push([a,g0]);a=Math.max(a,g1);}if(a<W/2-.1)runs.push([a,W/2-.1]);
  let k=Math.floor(R()*2);for(const [r0,r1] of runs){let x=r0;while(r1-x>1.9){const id=k++%2?'yd_bed2':'yd_bed',L=id==='yd_bed'?3.52:2.72,left=r1-x,n=Math.max(1,Math.round(left/L)),w=Math.min(L*1.14,left/n);if(w<L*.7)break;const z=face(x+.1,x+w-.1);
      if(z+1.15<o.front)put(id,x+w/2,z+.55,0,w/L,w/2-.1,.42);x+=w;}}
  // behind the house
  const rear=(line?Math.min(...line.back.filter(v=>v!=null)):-D/2),bz=o.back,deep=rear-bz,x0=o.x0+.12,x1=o.x1-.12;
  if(deep>1.4){const gate=R()<.5?-1:1,zs=rear+1.6;   // the side runs start a little in front of the back wall
    const run=(ax,az,bx,bz2)=>{const L=Math.hypot(bx-ax,bz2-az);if(L<.5)return;const n=Math.max(1,Math.round(L/2.4)),yaw=-Math.atan2(bz2-az,bx-ax);for(let i=0;i<n;i++){const t=(i+.5)/n;out.push({id:'yd_fence',x:ax+(bx-ax)*t,z:az+(bz2-az)*t,yaw,sx:L/n/2.4});}solid.push([Math.min(ax,bx)-.06,Math.min(az,bz2)-.06,Math.max(ax,bx)+.06,Math.max(az,bz2)+.06]);};
    const inD=(x)=>o.drive&&x>o.drive[0]-.2&&x<o.drive[1]+.2;
    run(x0,zs,x0,bz);run(x0,bz,x1,bz);run(x1,bz,x1,zs);
    if(-W/2-x0>1.3&&!inD(x0+.5))run(x0,zs,-W/2-(gate<0?1.1:0),zs);if(x1-W/2>1.3&&!inD(x1-.5))run(W/2+(gate>0?1.1:0),zs,x1,zs);
    // what he finds there, biggest first, each on its own ground
    const taken=[],fits=(x,z,h)=>x-h[0]>x0+.25&&x+h[0]<x1-.25&&z-h[1]>bz+.25&&z+h[1]<rear-.25&&taken.every(t=>Math.abs(t[0]-x)>t[2]+h[0]+.3||Math.abs(t[1]-z)>t[3]+h[1]+.3);
    const place=(id,want)=>{const h=SIZE[id];for(const [fx,fz] of want){const x=x0+h[0]+.35+(x1-x0-2*h[0]-.7)*fx,z=bz+h[1]+.35+(rear-bz-2*h[1]-.7)*fz;if(fits(x,z,h)){taken.push([x,z,h[0],h[1]]);put(id,x,z,0,1,h[0]-.15,h[1]-.15);return true;}}return false;};
    const s=R()<.5?0:1,kids=R()<.55;place('yd_patio',[[.5,1],[s,1],[1-s,1],[.5,.7]]);if(kids||o.own)place('yd_swing',[[s,0],[1-s,0],[s,.4]]);place('yd_shed',[[1-s,0],[s,0],[1-s,.6]]);if(!kids||deep>8)place('yd_veg',[[s,.1],[.5,0],[s,.7]]);place('yd_bath',[[.5,.1],[.3,.5],[.7,.5],[s,.9]]);}
  // the bins round the side, and a hoop at the head of some driveways
  {const side=o.drive&&o.drive[0]>0?-1:1,x=side*(W/2+.72);if(Math.abs(x)+.9<(side>0?o.x1:-o.x0))put('yd_bins',x,rear+3.2,side*PI/2,1,.45,.9);}
  if(o.drive&&(o.own||R()<.4)){const w=o.drive[0]>0?o.drive[1]+.45:o.drive[0]-.45;if(w>o.x0+.3&&w<o.x1-.3&&o.front-D/2>2.6)put('yd_hoop',w,o.front-1.6,w>0?-PI/2:PI/2,1,.12,.12);}
  return {items:out,solid};}
