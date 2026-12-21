// the queue and seats (src/doing.js), no browser
import {Doer,seatsOf,seatForTv,MAX} from './src/doing.js';
let fails=0;const ok=(c,m,x='')=>{console.log((c?'PASS ':'FAIL ')+m,x);if(!c)fails++;};
const log=[];let pos=[0,0],tgt=null;
const A={walk:(x,z)=>{tgt=[x,z];log.push('walk');return true;},arrived:()=>{if(tgt){pos=tgt;tgt=null;}return true;},face:()=>log.push('face'),sit:()=>log.push('sit'),stand:()=>log.push('stand'),lie:()=>log.push('lie'),
  act:k=>log.push('act:'+k),stopAct:()=>log.push('stop'),hold:k=>log.push('hold:'+k),drop:()=>log.push('drop'),fill:(r,h)=>{for(const k in r)need[k]=(need[k]||0)+r[k]*h;},say:t=>log.push('say:'+t),busy:()=>false};
const need={};const D=new Doer(A);const run=(s,dt=.1)=>{for(let i=0;i<s/dt;i++)D.tick(dt,dt/60);};
const tv={key:'tv',label:'Watch TV',endless:true,run:function*(J){yield {walk:[3,3]};try{yield {sit:{x:3,z:3,yaw:0}};yield {act:'remote',secs:.5};yield {fill:{fun:30}};yield {until:()=>J.more||J.stopping};}finally{yield {stop:true};yield {stand:true};log.push('tv off');}}};
D.push(tv);run(5);ok(D.cur&&D.cur.key==='tv','watching TV keeps going until something else is asked',log.join(','));ok(need.fun>1.5&&need.fun<3,'fun rose with the game time watched',need.fun.toFixed(2));
D.push({key:'eat',label:'Eat',run:function*(){yield {walk:[6,6]};yield {act:'eat',secs:1};log.push('ate');}});
run(4);ok(log.includes('tv off')&&log.indexOf('stand')<log.indexOf('ate'),'the next thing in the queue ends the TV properly (gets up first), then he eats');ok(!D.busy,'queue empty after');
log.length=0;const a=D.push(tv),b=D.push({key:'x',label:'X',run:function*(){log.push('x ran');}});run(1);D.cancel(a);run(3);ok(log.includes('tv off')&&log.includes('x ran'),'cancelling the running one stops it properly and the next runs');
log.length=0;const c=D.push(tv),d=D.push({key:'y',label:'Y',run:function*(){log.push('y ran');}});D.cancel(d);run(2);ok(!log.includes('y ran')&&D.cur&&D.cur.id===c,'cancelling a waiting one leaves the running one alone');D.clear();run(2);ok(!D.busy,'clear');
for(let i=0;i<MAX+3;i++)D.push({key:'z'+i,label:'Z',run:function*(){yield {wait:9};}});ok(D.list().length===MAX,'never more than '+MAX+' lined up');D.clear();run(1);
const fail=new Doer({...A,walk:()=>false});fail.push({key:'f',label:'The couch',run:function*(){yield {walk:[1,1]};log.push('should not');}});log.length=0;for(let i=0;i<5;i++)fail.tick(.1);ok(!log.includes('should not')&&!fail.busy,'no way there: the job ends and says so',log.join(','));
// seats
const couch={use:'nap',box:[-1.2,0,-.45,1.2,.9,.45],go:[0,1.4],floor:0};const S=seatsOf(couch);ok(S.length===3,'a 2.4 m couch has 3 seats',S.length);
ok(S.every(s=>Math.abs(s.yaw)<1e-6&&s.z>-.45&&s.z<.45),'they face out the front (toward go) and sit on the cushion',JSON.stringify(S.map(s=>[+s.x.toFixed(2),+s.z.toFixed(2)])));
const T={x:0,z:4,floor:0};const p=seatForTv(T,[couch,{use:'nap',box:[5,0,5,6,1,7],go:[4.2,6]}]);ok(p&&p.seat.i===1,'the TV picks the middle seat of the couch that faces it');
const q=seatForTv(T,[couch],s=>s.i===1);ok(q&&q.seat.i!==1,'a taken seat is skipped');ok(!seatForTv({x:0,z:-5,floor:0},[couch]),'a couch facing away from the TV is never used');
const side={use:'nap',box:[-.45,0,-1.2,.45,.9,1.2],go:[-1.4,0]};ok(seatsOf(side).every(s=>Math.abs(s.yaw+Math.PI/2)<1e-6),'a couch along a wall faces the room');
console.log(fails?'FAILED '+fails:'ALL PASS');process.exit(fails?1:0);
