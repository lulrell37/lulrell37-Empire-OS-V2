// the camera's rules (photoMode.js): it stays near him and over the ground, and each shape keeps the right part of the frame
import {hold,crop,LOOKS,POSES,SHAPES} from './src/photoMode.js';import {GESTURES} from './src/gestures.js';
let n=0,bad=0;const ok=(c,m)=>{n++;if(!c){bad++;console.log('FAIL',m);}};
for(let i=0;i<3000;i++){const at={x:Math.random()*900-450,y:Math.random()*20,z:Math.random()*900-450},g=at.y+Math.random()*2-1,c=hold({x:at.x+(Math.random()-.5)*90,y:at.y+(Math.random()-.5)*90,z:at.z+(Math.random()-.5)*90,pitch:Math.random()*9-4,fov:Math.random()*200-20,roll:Math.random()*400-200,yaw:0},at,g);
  ok(Math.hypot(c.x-at.x,c.z-at.z)<=14.001,'too far');ok(c.y>=g+.179,'under the ground');ok(Math.abs(c.pitch)<1.46&&c.fov>=14&&c.fov<=85&&Math.abs(c.roll)<=45,'lens');}
for(const s of Object.keys(SHAPES))for(const [w,h] of [[1080,2340],[2340,1080],[800,800],[1920,1080]]){const r=crop(w,h,s),a=SHAPES[s][1];ok(r.x>=0&&r.y>=0&&r.x+r.w<=w+1&&r.y+r.h<=h+1,'inside '+s);ok(!a||Math.abs(r.w/r.h-a)<.01,'ratio '+s);ok(r.w>=w-1||r.h>=h-1,'as big as it can be '+s);}
for(const [k,g] of POSES)ok(!g||GESTURES[g],'pose '+k);ok(Object.keys(LOOKS).length===8,'looks');
console.log(bad?`${bad} of ${n} FAILED`:`ALL PASS (${n} checks)`);process.exit(bad?1:0);
