// what mud, rock and water do to a car (mudCore.js), and that the truck really gets round where a street car does not. node test-mud.mjs
import {hold,bogStep,coat,gradeOf,pullBack} from './src/mudCore.js';import {LOOP,PARTS,trailY,atS,under,off} from './src/trailPlan.js';import {CAR} from './src/driveCore.js';import {ok,done} from './test-trail-kit.mjs';
function lap(id,rocking=false,max=900){const g=gradeOf(id);let s=3,v=0,b=null,t=0,m=0,dir=1,wait=0,worst='';while(s<LOOP.len-3&&t<max){const dt=1/30,p=atS(s),u=under(p.x,p.z),h=hold(u,g)||{top:20,pull:1,drag:0},q=atS(s+1.4),r=atS(s-1.4),sl=(trailY(q.x,q.z)-trailY(r.x,r.z))/2.8;
    if(rocking&&b&&b.k>.55){wait-=dt;if(wait<0){dir=-dir;wait=.6;}}else dir=1;b=bogStep(b,u,g,v,dir,dt);const pw=b.k>=1?0:h.pull*(1-.8*b.k);v+=dir*CAR.acc*pw*dt;v+=pullBack(sl)*dt;const d=h.drag*dt;v=Math.abs(v)<d?0:v-Math.sign(v)*d;v=Math.max(-2.5,Math.min(h.top*(1-.7*b.k)+0,v));if(b.k>=1)v=0;s=Math.max(3,s+v*dt);t+=dt;m=coat(m,u,v,dt);worst=u?u.k:'';}return {s,t,m,worst};}
const T=lap('h_crawler');ok('the lifted truck goes all the way round',T.s>LOOP.len-4,`${T.t.toFixed(0)} s, mud ${T.m.toFixed(2)}`);ok('and comes back muddy',T.m>.5);
const S=lap('h_rosso',false,200);ok('a sports car is stuck in the bog',S.s<PARTS.mud.s1&&S.s>PARTS.mud.s0,`at ${S.s.toFixed(0)} m`);
const R=lap('h_rosso',true,900);ok('rocking it gets it out',R.s>PARTS.mud.s1,`at ${R.s.toFixed(0)} m after ${R.t.toFixed(0)} s`);
for(const id of ['h_homestead','h_bastion','h_moto','h_quad','h_tundra']){const q=lap(id);ok(id+' gets round too',q.s>LOOP.len-4,q.t.toFixed(0)+' s, '+q.s.toFixed(0)+' m');}
ok('the wash takes it all off',(()=>{let m=1;for(let i=0;i<300;i++)m=coat(m,{k:'gravel'},0,1/30,true);return m===0;})());ok('off the trail nothing changes',hold(null,0)===null&&coat(.4,null,9,1)===.4);
ok('the truck is the quickest over the rocks',hold({k:'rock'},2).top>hold({k:'rock'},1).top&&hold({k:'rock'},1).top>hold({k:'rock'},0).top);done();
