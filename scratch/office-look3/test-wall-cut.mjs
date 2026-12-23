// node test-wall-cut.mjs : cutaway walls (wallCut.js): every wall with a room behind it drops whole, the far walls of the house stand.
import {wallMap,isDown} from './src/wallCut.js';import {stephPlan} from './src/stephIn.js';import * as HP from './src/homePlans.js';
let fails=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fails++;};
const plans=[stephPlan(),...Object.values(HP).filter(p=>p&&p.floors)];
for(const p of plans)p.floors.forEach((f,fi)=>{const W=(f.walls||[]).filter(w=>!w.rail&&Math.hypot(w.a[0]-w.b[0],w.a[1]-w.b[1])>1.2);if(!W.length)return;const m=wallMap(f.rooms,f.walls);let far=0,bad=0,half=0,n=0;
  const In=(x,z)=>f.rooms.some(r=>!r.deck&&x>=r.x0&&x<=r.x1&&z>=r.z0&&z<=r.z1);
  for(let a=0;a<12;a++){const c=[60*Math.sin(a*.5236+.13),60*Math.cos(a*.5236+.13)];for(const w of W){const dx=w.b[0]-w.a[0],dz=w.b[1]-w.a[1],L=Math.hypot(dx,dz),nx=-dz/L,nz=dx/L,x=(w.a[0]+w.b[0])/2,z=(w.a[1]+w.b[1])/2,s=Math.sign(nx*c[0]+nz*c[1]);
      const behind=In(x-nx*s*.35,z-nz*s*.35),d=isDown(m,x+nx*.03,z+nz*.03,c[0],c[1]);n++;if(d!==behind)bad++;if(!d)far++;
      // both ends agree with the middle when the same rooms are there: a wall is never cut half way along
      for(const t of[.25,.75]){const q=[w.a[0]+dx*t,w.a[1]+dz*t];if(In(q[0]-nx*s*.35,q[1]-nz*s*.35)===behind&&isDown(m,...q,c[0],c[1])!==d)half++;}}}
  ok(bad<=n*.01&&half<=n*.02&&far>0&&far<n,`${p.name} floor ${fi}: ${n} looks, ${n-far} down, ${far} standing, ${bad} wrong, ${half} cut half way (${m.w}x${m.h})`);});
console.log(fails?fails+' FAILED':'ALL PASS');process.exit(fails?1:0);
