// The ball's sums (hoops.js): right timing goes in from everywhere on the court, bad timing mostly doesn't, the ball stays on the court and comes to rest.
import {Ball,aimShot,timing,SWEET,RIMY,G} from './src/hoops.js';
const court={x0:-7.9,x1:7.9,z0:-15.7,z1:15.7,y:0},hoops=[{x:0,z:12.425,dx:0,dz:1},{x:0,z:-12.425,dx:0,dz:-1}];let bad=0,n=0;
const shoot=(x,z,off,side=0)=>{const b=new Ball(court,hoops),q=hoops[0],dx=q.x-x,dz=q.z-z,d=Math.hypot(dx,dz),ux=dx/d,uz=dz/d,s=aimShot(d-.25,RIMY-2.45,off,side);b.throw([x+ux*.25,2.45,z+uz*.25],[ux*s.fwd+uz*s.side,s.up,uz*s.fwd-ux*s.side]);let made=false;for(let t=0;t<14;t+=1/60){for(const e of b.step(1/60))if(e[0]==='made')made=true;}return {made,b};};
let good=0,miss=0,tot=0;for(let x=-7;x<=7;x+=1)for(let z=-1;z<=11.4;z+=.8){const a=shoot(x,z,0);n++;if(!a.made){bad++;console.log('perfect timing missed from',x,z.toFixed(1));}for(const p of a.b.p)if(!Number.isFinite(p))bad++;if(Math.abs(a.b.p[0])>7.9||Math.abs(a.b.p[2])>15.7||a.b.p[1]<.1)bad++,console.log('ball left the court');if(Math.abs(a.b.v[1])>.5)bad++,console.log('never settled');
  for(const o of [-.6,-.35,.35,.6]){tot++;if(shoot(x,z,o,.02).made)good++;}}
if(good/tot>.35)bad++,console.log('bad timing goes in too often',good/tot);
if(timing(SWEET)!==0||timing(SWEET+.04)!==0||!(timing(.4)<0)||!(timing(1)>0))bad++,console.log('timing');
console.log(bad?bad+' problems':`ALL PASS (${n} spots; bad timing scored ${(100*good/tot).toFixed(0)}%)`);process.exit(bad?1:0);
