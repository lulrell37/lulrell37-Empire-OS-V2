// node test-cam.mjs : the outdoor camera never bounces while he turns it (camClear.js), no browser
import {CamClear,rayLot,allowed,TwoFingers} from './src/camClear.js';
let fails=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fails++;};
const box=(x0,z0,x1,z1,h)=>({x0,z0,x1,z1,h});
ok(Math.abs(rayLot(box(10,-5,20,5,30),0,1,0,1,0,0,40)-9.3)<1e-6,'a wall is found where it is');ok(rayLot(box(10,-5,20,5,30),0,1,0,-1,0,0,40)===Infinity,'nothing the other way');ok(rayLot(box(-5,-5,5,5,30),0,1,0,1,0,0,40)===Infinity,'a building he is looking at from inside does not count');
ok(rayLot(box(10,-5,20,5,4),0,1,0,.6,.8,0,40)===Infinity,'over a low roof is clear');
const turned={x0:5,z0:-15,x1:35,z1:15,h:30,obb:{cx:20,cz:0,w:4,d:38,yaw:Math.PI/4}};ok(rayLot(turned,0,1,0,Math.SQRT1_2,0,-Math.SQRT1_2,60)>0&&rayLot(turned,6,1,14,0,0,-1,5)===Infinity,'a turned building counts only where it stands, not its whole square');
// a street: towers with gaps on both sides, an alley, a corner
const lots=[];for(let i=-3;i<4;i++){lots.push(box(9,i*22,26,i*22+15,40+i*4));lots.push(box(-28,i*19,-8,i*19+13,18+i*3));}
const inside=(x,y,z)=>lots.some(l=>x>l.x0&&x<l.x1&&z>l.z0&&z<l.z1&&y<l.h);
const spin=(turns,rate,[x,z]=[0,3])=>{const c=new CamClear();let yaw=0,flips=0,dir=0,last=null,bad=0,jump=0,n=0,min=99;c.step(0,lots,x,1,z,yaw,.6,34,{snap:true});last=c.d;
  for(let t=0;t<turns*6.283/rate;t+=1/60){yaw+=rate/60;const r=c.step(1/60,lots,x,1,z,yaw,.6,34);const dd=r.dist-last;if(Math.abs(dd)>.01){const s=Math.sign(dd);if(dir&&s!==dir)flips++;dir=s;}jump=Math.max(jump,Math.abs(dd));last=r.dist;min=Math.min(min,r.dist);n++;
    const q=Math.cos(r.pitch)*r.dist;if(inside(x+Math.sin(yaw)*q,1+Math.sin(r.pitch)*r.dist,z+Math.cos(yaw)*q))bad++;}return {flips,jump,bad,n,min};};
for(const rate of[.5,1.5,3]){const r=spin(2,rate);ok(r.flips===0,`two full turns at ${rate} rad/s: in and out ${r.flips} times, biggest step ${r.jump.toFixed(2)} m a frame`);ok(r.bad/r.n<.02,`and it stays out of the walls (${r.bad}/${r.n} frames)`);ok(r.min>=23.5,'it keeps most of his 34 m ('+r.min.toFixed(1)+' m)');}
{const r=spin(1,1.5,[8.2,3]);ok(r.min>=23.5&&r.flips===0,'with his back to a wall too');}
{const c=new CamClear();c.step(0,lots,0,1,3,0,.6,34,{snap:true});for(let i=0;i<200;i++)c.step(1/60,lots,0,1,3,i*.03,.6,34);const d=c.d;for(let i=0;i<300;i++)c.step(1/60,lots,0,1,3,6,.6,34);ok(Math.abs(c.d-Math.min(d,c.d))<1e-6&&c.d<=d,'standing still afterwards it stays put');
  for(let i=0;i<600;i++)c.step(1/60,[],0,1,3,6,.6,34,{moving:true});ok(c.d>33,'walking into the open it eases back out');}
{const c=new CamClear();c.step(0,[],0,1,0,0,.6,34,{snap:true});let r;for(let i=0;i<30;i++)r=c.step(1/60,[],0,1,0,0,.6,34-i*.5);ok(Math.abs(r.dist-19.5)<1e-6,'zooming in the open is immediate');for(let i=0;i<30;i++)r=c.step(1/60,[],0,1,0,0,.6,20+i*.5);ok(Math.abs(r.dist-34.5)<1e-6,'and back out');}
{const t=performance.now();const many=[];for(let i=0;i<400;i++)many.push(box((i%20)*25-250,Math.floor(i/20)*25-250,(i%20)*25-234,Math.floor(i/20)*25-234,30));for(let i=0;i<600;i++)allowed(many,3,1,3,i*.1,.6,34);const ms=(performance.now()-t)/600;ok(ms<.5,`costs ${ms.toFixed(3)} ms a frame with 400 buildings`);}
{const g=f=>{const t=new TwoFingers();let z=1,turn=0,tilt=0;t.start(...f(0));for(let i=1;i<=60;i++){const r=t.move(...f(i/60));z*=r.zoom;turn+=r.turn;tilt+=r.tilt;}return {z,turn,tilt};};
  let r=g(u=>[200+18*Math.sin(u*9),u*1.5,300+8*Math.sin(u*7)]);ok(r.z===1&&r.tilt===0&&r.turn>1.3,'two fingers turning, gap wavering 9%: it turns, no zoom, no tilt');
  r=g(u=>[200+200*u,.1*Math.sin(u*5),300+6*u]);ok(r.z<.62&&r.turn===0&&r.tilt===0,'a pinch zooms and nothing else');r=g(u=>[200+6*Math.sin(u*8),.04*Math.sin(u*6),300+150*u]);ok(r.tilt>120&&r.z===1&&r.turn===0,'sliding both up or down tilts only');
  r=g(u=>[200+260*u,u*1.2,300]);ok(r.z<.7&&r.turn>.5,'a big pinch while turning still does both');}
console.log(fails?fails+' FAILED':'ALL PASS');process.exit(fails?1:0);
