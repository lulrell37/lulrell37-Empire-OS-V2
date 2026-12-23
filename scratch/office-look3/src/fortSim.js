// Fort Empire's rules, numbers only (fortPlay.js plays them, test-fort-sim.mjs proves them). The obstacle course is run by foot: LEFT, RIGHT, LEFT…
// drives him (a tap is a stride, a tyre, a pull on the rope, a rung), JUMP is everything he leaves the ground for. Sizes are tools/city/fortgear.py's.
import {COURSE,RANGE,laneZ} from './fortPlan.js';
const cl=(v,a,b)=>Math.max(a,Math.min(b,v)),ease=t=>t*t*(3-2*t),at=id=>COURSE.at.find(s=>s.id===id).x;
export const HURDLE=[-3,0,3].map((d,k)=>({x:at('hurdles')+d,h:.62+.08*k}));
export const TIRE=Array.from({length:10},(_,k)=>({x:at('tires')-3.6+.8*k,z:k%2?.42:-.42,s:k%2?'R':'L'}));   // running east his left is north (-z)
export const WALL={x:at('wall'),z:-.9,top:2.47},BEAM={x:at('beam'),top:.62,half:4.4,foot:5.5},WIRE={x:at('wire'),half:6.1},BARS={x:at('bars'),n:17,step:.4,r0:-3.2,y:2.5,stand:.47,off:3.75},NET={x:at('net'),foot:1.92,top:3.72},PIT={x:at('pit'),half:1.62},ROPE={x:at('rope'),top:2.62,bell:4.62};
export const G=9.8,HOP=3.8,NAMES={hurdles:'Hurdles',tires:'Tires',wall:'The wall',beam:'The beam',wire:'The crawl',bars:'Monkey bars',net:'The net',pit:'The ditch',rope:'The rope',home:'Sprint home'};
export const TIP={hurdles:'JUMP over each log',tires:'LEFT, RIGHT: a foot in every tire',wall:'JUMP for the rope, then hand over hand',beam:'He tips: tap the other side to stay up',wire:'LEFT, RIGHT, steady. Too fast and the wire has you',bars:'JUMP up, then hand over hand',net:'Hand over hand, up and over',pit:'Run at it and JUMP',rope:'JUMP on, climb, hit the bell',home:'LEFT RIGHT LEFT RIGHT. Everything you have left'};
const ORDER=['hurdles','tires','wall','beam','wire','bars','net','pit','rope','home'];
export const MEDAL=[[82,'gold','🥇 Honor time'],[105,'silver','🥈 First class'],[140,'bronze','🥉 Passed'],[1e9,'none','Finished']];
export class Course{
  constructor({fit=0,rng=Math.random}={}){this.rng=rng;this.fit=cl(fit,0,10);this.x=COURSE.start;this.z=COURSE.z;this.y=0;this.dir=1;this.v=0;this.vy=0;this.mode='ready';this.t=0;this.pace=0;this.breath=1;this.grip=1;this.last=null;this.lastT=9;this.air=false;this.k=0;this.m=0;this.stride=0;this.falls=0;this.split={};this.tilt=0;this.w=0;this.lift=0;this.hurt=0;this.i=0;this.ev=[];}
  get station(){return ORDER[this.i];}
  say(e){this.ev.push(e);}
  go(){if(this.mode==='ready'){this.mode='run';this.say('go');}}
  next(){this.split[this.station]=this.t;this.i=Math.min(ORDER.length-1,this.i+1);this.say('station');}
  set(mode,o){this.mode=mode;this.k=0;this.m=0;this.last=null;this.vy=0;Object.assign(this,o||{});}
  trip(T,why){this.hurt=T;this.v*=.15;this.pace=0;this.falls++;this.say(why);}
  // a move being made: from here to there over T seconds, then f
  hop(to,T,arc,f,look){this.mv={x0:this.x,y0:this.y,z0:this.z,x1:to[0],y1:to[1],z1:to[2],T,arc,t:0,f,look};}
  tap(s){if(this.mode==='ready'||this.mode==='done'||this.hurt>0)return;const alt=s!==this.last,gap=this.lastT;
    if(this.mode==='run'||this.mode==='home'){if(this.air)return;this.last=s;this.lastT=0;if(alt)this.pace=Math.min(1,this.pace+.17);return;}
    if(this.mode==='beam'){this.w+=(s==='L'?-1:1)*(.62+.02*this.fit);this.last=s;return;}
    if(this.mv){if(this.mode==='wire'&&this.mv.T<.3)this.lift=Math.min(1.2,this.lift+.24);if(s!==this.last)this.buf=s;return;}   // hurrying lifts him into the wire
    if(this.mode==='tires'){const T=TIRE[this.m];if(!T)return;if(s!==T.s){this.trip(.7,'tire');return;}this.last=s;this.hop([T.x,.1,COURSE.z+T.z*.55],.17,.2,()=>{this.m++;this.say('step');if(this.m>=TIRE.length)this.hop([this.x+1,0,COURSE.z],.24,.16,()=>{this.next();this.mode='run';this.v=3.4;});});return;}
    if(!alt)return;this.last=s;this.lastT=0;
    if(this.mode==='wall'){this.pull=s;this.hop([this.x,Math.min(1.62,this.y+.27),this.z],.26,0,()=>{this.say('pull');if(this.y>1.6)this.hop([WALL.x-.06,WALL.top+.02,this.z],.75,.12,()=>this.hop([WALL.x+1.15,0,this.z],.62,.12,()=>{this.say('land');this.hurt=.3;this.next();this.mode='run';this.v=2;},'drop'),'over');});return;}
    if(this.mode==='wire'){this.lift=Math.min(1.4,this.lift+cl(.36-gap,0,.36)*2.6);if(this.lift>1){this.lift=.2;this.trip(1,'wire');return;}this.hop([this.x+.44,.12,this.z],.24,0,()=>{this.m++;this.say('drag');if(this.x>WIRE.x+WIRE.half+.3){this.next();this.hurt=.35;this.mode='run';this.v=1;this.y=0;}});return;}
    if(this.mode==='bars'){if(!this.on)return;this.hop([this.x+BARS.step,this.y,this.z],.3-.004*this.fit,.05,()=>{this.m++;this.grip-=.028-.0012*this.fit;this.say('rung');if(this.m>=BARS.n-1){this.on=false;this.hop([BARS.x+BARS.off,BARS.stand,this.z],.4,.08,()=>this.hop([BARS.x+BARS.off+.9,0,this.z],.3,.15,()=>{this.say('land');this.next();this.mode='run';this.v=2.6;}));}});return;}
    if(this.mode==='net'){const up=!this.down,d=up?.36:.5,u=cl(this.u+(up?d:-d)/3.99,0,1);this.pull=s;const x=q=>NET.x+(up?-1:1)*(NET.foot-1.82*q)-(up?.16:-.16)*(1-q*.2);this.hop([x(u),.02+(NET.top-.6)*u,this.z],.26,0,()=>{this.u=u;this.say('pull');if(up&&u>=1)this.hop([NET.x,NET.top+.1,this.z],.45,.05,()=>this.hop([NET.x+.28,NET.top-.62,this.z],.45,.05,()=>{this.down=true;this.u=1;this.last=null;},'over'),'over');else if(!up&&u<=.02)this.hop([NET.x+NET.foot+.7,0,this.z],.25,.05,()=>{this.next();this.mode='run';this.v=2.6;});});return;}
    if(this.mode==='rope'){if(!this.on)return;this.pull=s;this.grip-=.032-.0014*this.fit;this.hop([this.x,Math.min(ROPE.top,this.y+.29),this.z],.3-.004*this.fit,0,()=>{this.say('pull');if(this.y>=ROPE.top-.01){this.say('bell');this.on=false;this.hop([this.x,0,this.z],1.05,0,()=>{this.say('land');this.next();this.set('turn');this.q=0;},'slide');}});}
  }
  jump(){if(this.mode==='ready'||this.mode==='done'||this.hurt>0||this.mv||this.air)return;
    if(this.mode==='run'||this.mode==='home'){if(this.breath<.04)return;this.air=true;this.vy=HOP+.02*this.fit;this.say('jump');return;}
    if(this.mode==='wall'&&this.y<.05){this.hop([this.x,.55,this.z],.3,.1,()=>{this.say('grab');});return;}
    if(this.mode==='wire'){this.lift=0;this.trip(1,'wire');return;}
    if(this.mode==='bars'&&!this.on){this.hop([BARS.x+BARS.r0,BARS.y-2.02,this.z],.32,.12,()=>{this.on=true;this.m=0;this.say('grab');});return;}
    if(this.mode==='net'&&this.down&&this.u<.42){this.hop([NET.x+NET.foot+.9,0,this.z],.45,.1,()=>{this.say('land');this.hurt=.25;this.next();this.mode='run';this.v=2.4;},'drop');return;}
    if(this.mode==='rope'&&!this.on){this.hop([this.x,.42,this.z],.28,.14,()=>{this.on=true;this.say('grab');});}}
  // hanging on: the grip goes; at nothing he drops and starts that one again
  hang(dt){this.grip-=dt*(.05-.0025*this.fit);if(this.grip>0)return;this.mv=null;this.on=false;this.grip=.75;this.falls++;this.say('fall');const T=Math.sqrt(2*Math.max(.1,this.y)/G);
    if(this.mode==='bars')this.hop([this.x,0,this.z],T,0,()=>{this.hurt=.8;this.hop([BARS.x-BARS.off,BARS.stand,this.z],1.4,0,()=>{},'back');},'drop');else this.hop([this.x,0,this.z],T,0,()=>{this.hurt=.8;},'drop');}
  step(dt){this.ev.length=0;if(this.mode==='ready'||this.mode==='done')return this.ev;this.t+=dt;this.lastT+=dt;this.lift=Math.max(0,this.lift-dt*.9);this.pace=Math.max(0,this.pace-dt*.62);const hard=this.pace>.45;this.breath=cl(this.breath+dt*(hard?-(.036-.0016*this.fit):.03),0,1);
    if(this.mode!=='bars'&&this.mode!=='rope')this.grip=Math.min(1,this.grip+dt*.05);
    if(this.hurt>0){this.hurt-=dt;if(!this.air)return this.ev;}
    if(this.mv){const M=this.mv;M.t+=dt;const u=cl(M.t/M.T,0,1),k=M.look==='drop'?u:ease(u),ky=M.look==='drop'?u*u:M.look==='slide'?u:k;this.x=M.x0+(M.x1-M.x0)*k;this.z=M.z0+(M.z1-M.z0)*k;this.y=M.y0+(M.y1-M.y0)*ky+Math.sin(Math.PI*u)*M.arc;if((this.mode==='bars'||this.mode==='rope')&&this.on)this.hang(dt);if(this.mv===M&&u>=1){this.mv=null;M.f();const b=this.buf;this.buf=null;if(b&&!this.mv&&this.hurt<=0)this.tap(b);}return this.ev;}
    if(this.mode==='run'||this.mode==='home')this.run(dt);
    else if(this.mode==='bars'||this.mode==='rope'){if(this.on)this.hang(dt);}
    else if(this.mode==='beam')this.beam(dt);
    else if(this.mode==='turn'){this.q=Math.min(1,this.q+dt/1.25);const a=this.q*Math.PI,r=(COURSE.back-COURSE.z)/2,x0=ROPE.x-.45,u=ease(this.q);this.x=x0+Math.sin(a)*3.4;this.z=COURSE.z+r-Math.cos(a)*r;this.stride+=dt*3.6;this.yaw=Math.atan2(Math.cos(a)*3.4,Math.sin(a)*r);if(this.q>=1){this.mode='home';this.dir=-1;this.v=3.6;this.z=COURSE.back;this.yaw=null;}}
    return this.ev;}
  run(dt){const D=this.dir,want=(3.7+.05*this.fit)+2.9*this.pace*(this.breath>.02?1:.3);if(!this.air)this.v+=(want-this.v)*Math.min(1,dt*3.2);const x0=this.x;this.x+=D*this.v*dt;this.stride+=this.v*dt;
    if(this.air){this.vy-=G*dt;this.y+=this.vy*dt;if(this.y<=0){this.y=0;this.air=false;this.say('land');if(this.i===7&&Math.abs(this.x-PIT.x)<PIT.half-.1)this.splash();}}
    if(D<0){if(this.x<=COURSE.start){this.x=COURSE.start;this.mode='done';this.split.home=this.t;this.say('done');}return;}
    if(this.mode==='wade')return;if(this.i===0){for(const h of HURDLE)if(x0<h.x&&this.x>=h.x){if(this.y+.36<h.h+.1){this.trip(.95,'hurdle');this.y=0;this.air=false;}else this.say('over');}if(this.x>HURDLE[2].x+1.6&&!this.air)this.next();}
    else if(this.i===7&&!this.air&&this.x>PIT.x-PIT.half&&this.x<PIT.x+PIT.half-.3)this.splash();
    else if(this.i===7&&!this.air&&this.x>=PIT.x+PIT.half-.3)this.next();
    if(this.air)return;const reach=(id,x,o,f)=>{if(ORDER[this.i]===id&&this.x>=x){this.x=x;this.v=0;this.pace=0;this.set(id,o);if(f)f();}};
    reach('tires',TIRE[0].x-.75);reach('wall',WALL.x-.62,{},()=>this.hop([this.x,0,COURSE.z+WALL.z],.3,0,()=>{}));reach('beam',BEAM.x-BEAM.foot,{tilt:0,w:0});reach('wire',WIRE.x-WIRE.half-.6,{lift:0},()=>this.hop([this.x+.3,.12,this.z],.45,0,()=>{}));
    reach('bars',BARS.x-BARS.off-.9,{on:false},()=>this.hop([BARS.x-BARS.off,BARS.stand,this.z],.4,.15,()=>{}));reach('net',NET.x-NET.foot-.34,{u:0,down:false},()=>this.hop([this.x+.18,.02,this.z],.2,0,()=>{}));reach('rope',ROPE.x-.34,{on:false},()=>this.hop([ROPE.x-.27,0,this.z],.2,0,()=>{}));}
  splash(){if(this.mode==='wade')return;this.falls++;this.say('splash');this.y=-.25;this.set('wade');this.hop([PIT.x+PIT.half+.2,0,this.z],1.9*Math.max(.25,(PIT.x+PIT.half-this.x)/3.2)+.4,0,()=>{this.next();this.mode='run';this.v=1.6;},'wade');}
  beam(dt){const u=this.x-BEAM.x;this.y=u<-BEAM.half?BEAM.top*cl((u+BEAM.foot)/(BEAM.foot-BEAM.half),0,1):BEAM.top;const v=u<-BEAM.half?1.5:1.75+.03*this.fit;this.x+=v*dt;this.stride+=v*dt;
    if(u>-BEAM.half){if(Math.abs(this.tilt)<.03&&Math.abs(this.w)<.03)this.w=(this.rng()<.5?-1:1)*.1;this.w+=(this.tilt*(3.6-.12*this.fit)+(this.rng()-.5)*3.4)*dt;this.w*=1-dt*.9;this.tilt+=this.w*dt;}
    if(Math.abs(this.tilt)>1){const s=Math.sign(this.tilt);this.falls++;this.say('fall');this.w=this.tilt=0;this.hop([this.x+.2,0,COURSE.z+s*.75],.38,0,()=>{this.hurt=.25;this.hop([BEAM.x-BEAM.foot-.1,0,COURSE.z],Math.max(.6,(this.x-BEAM.x+BEAM.foot)/3.4),0,()=>{},'back');},'drop');return;}
    if(u>BEAM.half-.1){this.hop([BEAM.x+BEAM.half+.9,0,COURSE.z],.36,.12,()=>{this.say('land');this.next();this.mode='run';this.v=2.6;});}}
  medal(){return MEDAL.find(m=>this.t<=m[0]);}
}
// somebody (or the test) who knows how: what to press now. k = how good, 0..1; beat = seconds between taps
export class Runner{
  constructor(c,k=.8,rng=Math.random){this.c=c;this.k=k;this.rng=rng;this.w=0;this.s='L';}
  step(dt){const c=this.c;this.w-=dt;if(c.mode==='ready')return c.go();if(c.hurt>0||c.mv)return;const beat=(a,b)=>{if(this.w>0)return false;this.w=a+(b-a)*(1-this.k)*(.6+this.rng()*.8);return true;},alt=()=>{this.s=c.last==='L'?'R':'L';c.tap(this.s);};
    if(c.mode==='run'||c.mode==='home'){if(!c.air){const go=x=>c.x>x-c.v*(.34+(this.rng()-.5)*.1*(1-this.k))&&c.x<x;if(c.i===0&&HURDLE.some(h=>go(h.x)))return c.jump();if(c.i===7&&c.x>PIT.x-PIT.half-.45&&c.x<PIT.x-PIT.half)return c.jump();}
      if((c.i===7||c.mode==='home'||c.breath>.55)&&beat(.2,.32))alt();return;}
    if(c.mode==='tires'){if(beat(.03,.2))c.tap(this.rng()<.012*(1-this.k)?'L':TIRE[Math.min(9,c.m)].s);return;}
    if(c.mode==='beam'){const p=c.tilt+c.w*.45;if(Math.abs(p)>.16&&beat(.16,.3))c.tap(p>0?'L':'R');return;}
    if(c.mode==='wire'){if(beat(.34,.6))alt();return;}
    if((c.mode==='wall'&&c.y<.05)||((c.mode==='bars'||c.mode==='rope')&&!c.on)||(c.mode==='net'&&c.down&&c.u<.4)){if(beat(.15,.5))c.jump();return;}
    if(beat(.03,.25))alt();}
}
// ---- the range: silhouettes stand up at 25, 50 and 100 m for a few seconds; forty rounds. Aim in radians off the lane's centre line
export const RIFLE={eye:1.5,prone:.47,drop:.0,n:20,rounds:24};
export class Range{
  constructor({skill=0,rng=Math.random,prone=true,dz=0}={}){this.dz=dz;this.rng=rng;this.skill=cl(skill,0,10);this.prone=prone;this.ax=0;this.ay=prone?.004:-.006;this.t=0;this.wait=2.6;this.shown=null;this.up=0;this.n=0;this.hits=0;this.rounds=RIFLE.rounds;this.kick=0;this.hold=0;this.lung=1;this.mode='on';this.log=[];this.ev=[];this.p=[this.rng()*9,this.rng()*9];}
  get eye(){return this.prone?RIFLE.prone:RIFLE.eye;}
  // where the muzzle really points: his aim, his breathing, his heart, the last kick
  get at(){const w=(this.prone?.0011:.0032)*(1-.05*this.skill)*(this.held?.22:1),t=this.t;return [this.ax+w*(Math.sin(t*1.3+this.p[0])+.4*Math.sin(t*5.1)),this.ay+w*(1.5*Math.sin(t*1.05+this.p[1])+.3*Math.sin(t*6.3))+this.kick];}
  aim(dx,dy){this.ax=cl(this.ax+dx,-.24,.24);this.ay=cl(this.ay+dy,-.09,.12);}
  breath(on){this.want=on;}
  target(k){const d=RANGE.dist[k];return {k,d,z:(k-1)*1.1+this.dz,y0:.3,y1:1.38,w:.25};}
  fire(){if(this.mode!=='on'||this.rounds<=0||this.cool>0)return null;this.rounds--;this.cool=.85;const [a,b]=this.at;this.kick+=.012*(1-.04*this.skill);this.ay+=.0012;let hit=null;if(this.shown!=null&&this.up>.6){const T=this.target(this.shown),z=Math.tan(a)*T.d,y=this.eye+Math.tan(b)*T.d;const head=y>1.1&&y<=T.y1&&Math.abs(z-T.z)<.12,body=y>=T.y0&&y<=1.1&&Math.abs(z-T.z)<T.w;if(head||body)hit={k:T.k,d:T.d,y,z:z-T.z,head};}
    if(hit){this.hits++;this.down=true;this.log.push(hit);}this.ev.push(hit?'hit':'miss');if(!this.rounds&&!hit)this.last=true;return {a,b,hit};}
  step(dt){const E=this.ev;this.ev=[];if(this.mode!=='on')return E;this.t+=dt;this.cool=Math.max(0,(this.cool||0)-dt);this.kick*=Math.exp(-dt*7);this.held=this.want&&this.lung>0;this.lung=cl(this.lung+dt*(this.held?-.2:.35),0,1);if(this.lung<=0)this.want=false;
    if(this.shown==null){this.wait-=dt;if(this.wait<=0){if(this.n>=RIFLE.n||this.rounds<=0){this.mode='done';E.push('done');return E;}let k;do k=Math.floor(this.rng()*3);while(k===this.prev&&this.rng()<.6);this.prev=k;this.shown=k;this.down=false;this.stay=[3.4,4.6,6.4][k];this.n++;E.push('up');}}
    else{this.stay-=dt;const goal=this.down||this.stay<=0?0:1;this.up=cl(this.up+Math.sign(goal-this.up)*dt*4.5,0,1);if(!goal&&this.up<=0){this.shown=null;this.wait=.7+this.rng()*1.3;}}
    return E;}
  grade(){const h=this.hits;return h>=18?['expert','🥇 Expert']:h>=15?['sharp','🥈 Sharpshooter']:h>=11?['marks','🥉 Marksman']:['none','Not qualified: 11 of 20 passes'];}
}
// ---- drill: the sergeant's calls to the beat; he does each on time
export const CALLS=[{id:'left',say:'Left… FACE!',turn:1},{id:'right',say:'Right… FACE!',turn:-1},{id:'about',say:'About… FACE!',turn:2},{id:'salute',say:'Present… ARMS!',turn:0}];
export class Drill{
  constructor({rng=Math.random,n=10}={}){this.rng=rng;this.N=n;this.i=0;this.good=0;this.t=0;this.st='wait';this.w=1.8;this.log=[];}
  step(dt){this.t+=dt;this.w-=dt;if(this.st==='done')return null;
    if(this.st==='wait'&&this.w<=0){if(this.i>=this.N){this.st='done';return 'done';}let c;do c=CALLS[Math.floor(this.rng()*CALLS.length)];while(c===this.call);this.call=c;this.st='call';this.w=1.15;return 'call';}
    if(this.st==='call'&&this.w<=0){this.st='go';this.w=Math.max(.75,1.25-this.i*.05);return 'now';}
    if(this.st==='go'&&this.w<=0){this.mark('late');return 'late';}return null;}
  mark(r){this.log.push(r);this.i++;this.st='wait';this.w=1.2;if(r==='good')this.good++;return r;}
  press(id){if(this.st==='call')return this.mark(id===this.call.id?'early':'wrong');if(this.st!=='go')return null;return this.mark(id===this.call.id?'good':'wrong');}
}
