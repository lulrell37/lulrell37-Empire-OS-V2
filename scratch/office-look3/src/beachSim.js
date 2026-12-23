// Empire Beach's activities, the rules only (no three.js; test-beach-sim.mjs plays them): a wave surfed, two against two on the sand, the jet ski
// round its buoys, the sandcastle, the big wheel, the sun. beachPlay.js puts his body, the board and the ball where these say.
import {SEA,SW,shoreZ,seaU,oceanY} from './oceanSim.js';
import {EB,BUOYS,SKIS,onPier} from './beachPlan.js';
const PI=Math.PI,cl=(v,a,b)=>Math.max(a,Math.min(b,v)),sm=(a,b,x)=>{const t=cl((x-a)/(b-a),0,1);return t*t*(3-2*t);},wrap=a=>((a+PI)%(2*PI)+2*PI)%(2*PI)-PI;
// ---------------------------------------------------------------- the surf
// A wave stands up out at LINEUP and runs for the sand at C. It breaks from the west (smaller x) and the white water chases him east along it.
// states: paddle (going out, sitting on the line-up), chase (a wave is on its way: paddle hard), pop (now stand up), ride, down (under), done
export const SURF={lineup:64,start:92,end:15,C:3.5,face:3.1,mid:[198,214],max:3};
export class Surf{
  constructor({skill=0,x=206,seed=1}={}){Object.assign(this,{skill,x,u:SURF.lineup-46,st:'out',t:0,wait:0,wave:{u:0,H:0,x:206,brk:-999},n:0,score:0,best:0,lean:0,v:0,h:.5,stroke:0,arm:0,balance:0,moves:0,air:0});this.r=seed*9301+49297;this.dir=0;}
  rnd(){this.r=(this.r*9301+49297)%233280;return this.r/233280;}
  // one paddle stroke, hand over hand: 'L' then 'R'; the same hand twice is worth little
  tap(s){if(this.st==='ride'||this.st==='down')return;const ok=s!==this.last;this.last=s;this.arm++;this.stroke=Math.min(1.25,this.stroke+(ok?.30:.08)*(1+this.skill*.03));}
  steer(k){this.lean=cl(k,-1,1);}      // riding: -1 down the face, +1 up it
  stand(){if(this.st==='pop'){this.st='ride';this.t=0;const late=this.popT/this.popW;this.v=5.6;this.h=.62-.3*late;this.vh=-.35;this.balance=.12+late*.35;this.from=this.x;this.pts=0;this.top=false;return true;}if(this.st==='chase'||this.st==='wait'){this.early=.9;return false;}return false;}
  // where his board is over the sea bed: metres seaward
  get rideU(){return this.wave.u-SURF.face*(1-this.h)-.15;}
  send(){const big=.95+.75*this.rnd();Object.assign(this.wave,{u:SURF.start,H:.1,want:big,x:this.x+12,brk:this.x-10});this.n++;this.st='chase';this.caught=0;}
  step(dt){const ev=[],w=this.wave;this.t+=dt;this.early=Math.max(0,(this.early||0)-dt);this.stroke=Math.max(0,this.stroke-dt*.62);
    if(this.st==='out'){this.u+=dt*(.9+2.3*this.stroke);if(this.u>=SURF.lineup){this.u=SURF.lineup;this.st='wait';this.wait=2.2+this.rnd()*2.5;ev.push('lineup');}}
    else if(this.st==='wait'){this.x+=dt*this.lean*1.1;if((this.wait-=dt)<=0){this.send();ev.push('set');}}
    else if(this.st==='down'){if(this.t>1.7){w.H=0;this.st='out';this.t=0;ev.push('up');if(this.n>=SURF.max){this.st='done';ev.push('done');}}}
    if(w.H>0){w.u-=SURF.C*dt;w.H=w.want*(1-sm(SURF.lineup+1,SURF.start,w.u))*sm(6,24,w.u);w.brk+=dt*(this.st==='ride'?4.75+.15*this.n+.5*Math.sin(this.t*.9):0);}
    if(this.st==='chase'){const d=w.u-this.u;if(d<9)this.caught+=dt*this.stroke;if(d<2.2){if(this.stroke>.55&&this.caught>.55){this.st='pop';this.popT=0;this.popW=1.15+.05*this.skill;ev.push('pop');}else if(d<-1.5){this.st='wait';this.wait=5.5;ev.push('missed');if(this.n>=SURF.max){this.st='done';ev.push('done');}}}}
    if(this.st==='pop'){this.popT+=dt;this.u=w.u-1.1;if(this.popT>this.popW)this.wipe(ev,'late');}
    if(this.st==='ride'){
      // down the face gives speed, up it costs speed; near the lip he can hit it, at the flat bottom he bogs down
      const a=this.lean*2.3-this.vh*1.5;this.vh+=a*dt;this.h+=this.vh*dt*.62;this.v+=((this.vh<0?-this.vh*3.3:-this.vh*1.7)-.34*(this.v-3.7)-(this.h<.12?1.8:0))*dt;this.v=cl(this.v,1.6,9.5);
      if(this.h<0){this.h=0;this.vh=Math.max(0,this.vh);}this.x+=this.v*dt;const ahead=this.x-w.brk;this.pts+=dt*(ahead<4.5?30:ahead<10?18:7)*cl((this.v-3.5)/1.6,.1,1.4);
      if(this.h>.93){if(!this.top&&this.v>4){this.top=true;this.moves++;this.pts+=35+this.v*4;this.vh=-1.15;this.h=.93;ev.push('snap');}else if(this.h>1.04||this.v<=4){this.wipe(ev,'lip');return ev;}}if(this.h<.6)this.top=false;
      this.balance=cl(this.balance+dt*(Math.abs(this.vh)*.16+(ahead<2.4?.35:0)-.17-.012*this.skill),0,1.2);this.u=this.rideU;
      if(ahead<.6)this.wipe(ev,'caught');else if(this.balance>1)this.wipe(ev,'balance');else if(w.u<SURF.end||this.x>EB.surfX[1]+90){const p=this.finish();ev.push('in');this.u=Math.max(16,w.u-3);w.H=0;this.st=this.n>=SURF.max?'done':'out';this.t=0;ev.push(p);if(this.st==='done')ev.push('done');}}
    return ev;}
  finish(){const p=Math.round(this.pts+(this.x-this.from)*1.2);this.last_=p;this.lastM=Math.round(this.x-this.from);this.score+=p;this.best=Math.max(this.best,p);return 'ride';}
  wipe(ev,why){if(this.st==='ride')this.finish();else this.last_=0;this.why=why;this.st='down';this.t=0;this.u=Math.max(14,this.u);ev.push('wipe');}
  grade(){return this.best>=330?['gold','Firing']:this.best>=210?['silver','Clean']:this.best>=100?['bronze','On your feet']:['none','A swim, mostly'];}
}
// ---------------------------------------------------------------- volleyball: two a side, to eleven, win by two; every point starts with a serve
// court frame: a along the court (net at a=0, his side a<0), b across, y up. 16 x 8 metres, the net's top at 2.43
export const COURT={L:8,W:4,net:2.43},G=9.8;
export function shot(p,to,peak){const h=Math.max(peak,p.y+.3,to.y+.3),up=Math.sqrt(2*G*(h-p.y)),t=up/G+Math.sqrt(2*(h-to.y)/G);return {va:(to.a-p.a)/t,vb:(to.b-p.b)/t,vy:up,T:t};}
export class Volley{
  constructor({skill=0,seed=7,to=11}={}){this.skill=skill;this.to=to;this.r=seed;this.s=[0,0];this.p=[{side:0,a:-5.6,b:1.6,me:true},{side:0,a:-3,b:-1.8},{side:1,a:3,b:1.8},{side:1,a:5.6,b:-1.6}];for(const q of this.p)q.y=q.va=q.vb=0;this.turn=0;this.serverOf=[0,2];this.t=0;this.rally=0;this.mv=[0,0];this.newPoint();}
  rnd(){this.r=(this.r*9301+49297)%233280;return this.r/233280;}
  newPoint(){this.st='serve';this.wait=1.1;this.touch=0;this.last=null;this.dead=false;this.home();const s=this.p[this.serverOf[this.turn]];s.a=this.turn?8.4:-8.4;s.b=0;this.b={a:s.a+(this.turn?-.3:.3),b:.1,y:1.2,va:0,vb:0,vy:0};this.server=s;this.pw=null;}
  home(){const H=[[-5.6,1.6],[-3.4,-1.8],[3.4,1.8],[5.6,-1.6]];this.p.forEach((q,i)=>{q.ha=H[i][0];q.hb=H[i][1];q.busy=0;});}
  me(){return this.p[0];}
  move(a,b){this.mv=[a,b];}
  // the button. serving: hold for power, let go. in play: whatever the ball lets him do from where he stands
  press(){if(this.st==='serve'&&this.server===this.me()&&this.wait<=0){this.pw={k:0,up:1};return 'hold';}if(this.st==='play'){this.want=.42;return 'ready';}return null;}
  release(){if(!this.pw)return null;const k=this.pw.k;this.pw=null;this.serve(k);return k;}
  serve(k){const s=this.server,e=s.side?-1:1,over=(k-.62)*11,b=s===this.me()?cl(this.mv[1]*3+(this.rnd()-.5)*1.2,-4.4,4.4):(this.rnd()-.5)*5,to={a:e*(5.2+over),b,y:.1};this.b.y=2.5;Object.assign(this.b,{a:s.a+.3*e});const v=shot(this.b,to,3.5+.6*(1-k));Object.assign(this.b,v);this.st='play';this.touch=0;this.last=s;this.side=s.side;this.ev.push('serve');this.plan();}
  ev=[];
  // where it will be at height y on the way down
  at(y){const b=this.b,d=b.vy*b.vy+2*G*(b.y-y);if(d<0)return null;const t=(b.vy+Math.sqrt(d))/G;return {t,a:b.a+b.va*t,b:b.b+b.vb*t,y};}
  land(){return this.at(.11);}
  // who goes for it: the nearer of the two who didn't touch it last
  plan(){const L=this.at(1),sd=L&&L.a>0?1:0;this.sideTo=sd;if(!L)return;const T=this.p.filter(q=>q.side===sd&&q!==this.last);let best=null,D=1e9;for(const q of T){const d=Math.hypot(q.a-L.a,q.b-L.b)-(q.me?.4:0);if(d<D){D=d;best=q;}}this.go=best;this.tgt=L;const miss=best&&!best.me&&this.rnd()<(best.side?.03+.01*this.skill+Math.min(.10,this.rally*.008):.07);this.whiff=miss;}
  hit(q,kind){const b=this.b,e=q.side?-1:1,own=this.touch;const near=q.me?1:0,err=(q.me?.5-.03*this.skill:.55)*(kind==='spike'?1.1:1);let to,peak;
    if(kind==='bump'){to={a:-e*(1.9+this.rnd()*.8),b:this.p.find(p=>p.side===q.side&&p!==q).b*.5+(this.rnd()-.5)*err*2,y:1.1};peak=4.6;}
    else if(kind==='set'){const m=this.p.find(p=>p.side===q.side&&p!==q);to={a:-e*1.3,b:cl(m.b*.8+(this.rnd()-.5)*err,-3.4,3.4),y:1.1};peak=5.3;}
    else if(kind==='over'){to={a:e*(4+this.rnd()*2.6),b:near?cl(this.mv[1]*3.2+(this.rnd()-.5)*err*2,-4.2,4.2):(this.rnd()-.5)*6,y:.1};peak=4.3;}
    else{to={a:e*(4.6+this.rnd()*2.7+(near?-this.mv[0]*1.4:0)),b:near?cl(this.mv[1]*3.6+(this.rnd()-.5)*err*2.2,-4.6,4.6):cl((this.rnd()-.5)*7.4,-4.3,4.3),y:.1};
      // hit down over the tape as hard as the net lets it
      const T0=Math.max(.42,Math.hypot(to.a-b.a,to.b-b.b)/(near?10.2+this.skill*.45:12.2));for(let T=T0;T<1.6;T+=.03){const va=(to.a-b.a)/T,vb=(to.b-b.b)/T,vy=(to.y-b.y+.5*G*T*T)/T,tn=Math.abs(b.a/va),yn=b.y+vy*tn-.5*G*tn*tn;if(yn>COURT.net+.16){Object.assign(b,{va,vb,vy});peak=null;break;}if(T>1.55)peak=4;}}
    if(peak!=null){const v=shot(b,to,peak);b.va=v.va;b.vb=v.vb;b.vy=v.vy;}
    this.touch=own+1;this.last=q;q.act={kind,t:.55};this.side=q.side;this.rally++;this.ev.push(kind,q.me?'mine':'theirs');this.plan();}
  kindFor(q){const b=this.b,n=this.touch;return n>=2?(b.y>2.05&&Math.abs(b.a)<3.4?'spike':'over'):n===1?(q.me||true)&&b.y>1.4?'set':'bump':'bump';}
  point(sd){if(this.dead)return;this.dead=true;this.st='dead';this.wait=1.7;this.s[sd]++;this.won=sd;if(this.turn!==sd){this.turn=sd;this.serverOf[sd]=this.serverOf[sd]===sd*2?sd*2+1:sd*2;}this.rally=0;this.ev.push(sd?'lost':'point');if(this.over())this.st='over',this.ev.push('done');}
  over(){const [a,b]=this.s;return Math.max(a,b)>=this.to&&Math.abs(a-b)>=2;}
  run(q,a,b,v,dt){const dx=a-q.a,dz=b-q.b,d=Math.hypot(dx,dz),s=Math.min(d,v*dt);if(d>.03){q.a+=dx/d*s;q.b+=dz/d*s;}q.mv=d>.06?v:0;q.dir=d>.06?[dx/d,dz/d]:q.dir;}
  step(dt){this.ev=[];this.t+=dt;const b=this.b,me=this.me();if(this.st==='over')return this.ev;this.want=Math.max(0,(this.want||0)-dt);
    for(const q of this.p){if(q.act&&(q.act.t-=dt)<=0)q.act=null;if(q.y>0||q.vy>0){q.vy-=G*dt;q.y=Math.max(0,q.y+q.vy*dt);}}
    // him: the stick
    {const l=Math.hypot(...this.mv);if(l>.08&&!(this.st==='serve'&&this.server===me)){const v=(5.1+.09*this.skill)*Math.min(1,l);this.run(me,cl(me.a+this.mv[0]/l,-9.5,-.35),cl(me.b+this.mv[1]/l,-5.6,5.6),v,dt);}else me.mv=0;}
    if(this.st==='serve'){this.wait-=dt;if(this.pw){this.pw.k+=dt*.85*this.pw.up;if(this.pw.k>1){this.pw.k=1;this.pw.up=-1;}if(this.pw.k<0){this.pw.k=0;this.pw.up=1;}}for(const q of this.p)if(!q.me&&q!==this.server)this.run(q,q.ha,q.hb,3.6,dt);if(this.server!==me&&this.wait<-.5)this.serve(.5+this.rnd()*.24);return this.ev;}
    if(this.st==='dead'){this.wait-=dt;b.vy-=G*dt;b.y+=b.vy*dt;if(b.y<.11){b.y=.11;b.vy=Math.abs(b.vy)>1?-b.vy*.25:0;b.va*=.4;b.vb*=.4;}b.a+=b.va*dt;b.b+=b.vb*dt;if(this.wait<=0)this.newPoint();return this.ev;}
    const a0=b.a;b.vy-=G*dt;b.a+=b.va*dt;b.b+=b.vb*dt;b.y+=b.vy*dt;
    if(a0*b.a<0||a0===0){if(b.y<COURT.net&&Math.abs(b.b)<COURT.W+.3){b.a=a0>0?.12:-.12;b.va*=-.12;b.vb*=.3;b.vy=Math.min(0,b.vy)*.3;this.ev.push('net');this.netted=true;}else{this.touch=0;this.side=b.a>0?1:0;}}
    // the others
    for(const q of this.p){if(q.me)continue;const mine=this.go===q&&this.sideTo===q.side;if(mine){const jump=this.touch>=2,T=this.at(jump?2.7:1.05)||this.tgt;if(T){const v=q.side?5.7:5;this.run(q,cl(T.a+(q.side?.35:-.35),q.side?.4:-9.4,q.side?9.4:-.4),T.b,v,dt);if(jump&&T.t<.36&&T.t>.2&&q.y<=0&&Math.abs(T.a)<3.4&&Math.hypot(q.a-T.a,q.b-T.b)<1){q.vy=3.1;q.y=.01;}}}else this.run(q,q.ha,q.hb,3.1,dt);}
    for(const q of this.p){if(q===this.last&&this.touch>0)continue;const sd=b.a>0?1:0;if(q.side!==sd||this.touch>=3)continue;const d=Math.hypot(q.a-b.a,q.b-b.b),top=q.y+2.75;if(q.me){if(this.want>0&&d<1.35&&b.y<top&&b.y>.25&&b.vy<3){const k=this.kindFor(q);if(k==='spike'&&q.y<=0){q.vy=3.1;q.y=.01;}this.want=0;this.hit(q,k);break;}}else if(this.go===q&&!this.whiff&&d<1.15&&b.vy<0&&b.y<(this.touch>=2&&q.y>0?top:this.touch===1?2.2:1.15)&&b.y>.2){this.hit(q,this.touch>=2?(b.y>2.05&&q.y>0?'spike':'over'):this.touch===1?'set':'bump');break;}}
    // he can jump for one that is up at the tape: the button does it when the ball is about to be there
    if(b.y<=.11){b.y=.11;const inn=Math.abs(b.a)<=COURT.L+.1&&Math.abs(b.b)<=COURT.W+.1,sd=b.a>0?1:0;this.ev.push('sand');const by=this.last?this.last.side:sd;this.out=!inn;this.point(this.netted?1-by:inn?1-sd:1-by);this.netted=false;b.vy=1.2;}
    else if(this.touch>3)this.point(1-this.side);
    return this.ev;}
}
// ---------------------------------------------------------------- a jet ski: throttle and bars; it only turns under power, and the sea throws it about
export const SKI={max:15.5,cost:45};
export const wetFor=(x,z,m=1.6)=>{const u=seaU(x,z);return u>11&&u<205&&x>EB.x0-6&&x<EB.x1+6&&!onPier(x,z,m);};
export class Ski{
  constructor(at){this.x=at.x;this.z=at.z;this.yaw=at.yaw||0;this.v=0;this.w=0;this.y=0;this.vy=0;this.roll=this.pitch=0;this.t=0;this.next=-1;this.time=0;this.m=0;this.air=0;}
  start(){this.next=0;this.time=0;}
  step(dt,{go=0,turn=0,brake=0},sea){const ev=[];this.t+=dt;const S=SKI;
    this.v+=(go*7.6-(.42+.02*Math.abs(this.v))*this.v-(brake?6*Math.sign(this.v):0))*dt;this.v=cl(this.v,-2.2,S.max);
    const grip=.18+.82*go,tw=-turn*(.35+1.35*sm(0,5,Math.abs(this.v))*(1-.35*sm(8,15,this.v)))*grip;this.w+=(tw-this.w)*(1-Math.exp(-dt*3.2));this.yaw=wrap(this.yaw+this.w*dt);
    const nx=this.x+Math.sin(this.yaw)*this.v*dt,nz=this.z+Math.cos(this.yaw)*this.v*dt;if(wetFor(nx,nz)){this.m+=Math.hypot(nx-this.x,nz-this.z);this.x=nx;this.z=nz;}else{if(this.v>3)ev.push('bump');this.v*=-.25;const q=[[.6,0],[-.6,0],[0,.6],[0,-.6]].find(([a,b])=>wetFor(this.x+a,this.z+b));if(q){this.x+=q[0]*dt*2;this.z+=q[1]*dt*2;}}
    // the hull rides on the sea under it, and leaves it off the back of a wave
    const f=(d,s)=>sea(this.x+Math.sin(this.yaw)*d+Math.cos(this.yaw)*s,this.z+Math.cos(this.yaw)*d-Math.sin(this.yaw)*s),h=(f(1.1,0)+f(-1.1,0)+f(0,0))/3+.05*sm(3,11,this.v);
    if(!this.init){this.y=h;this.init=true;}const was=this.air;this.vy-=9.8*dt;this.y+=this.vy*dt;if(this.y<=h){const up=(h-this.y)/dt;if(was>.22)ev.push('slap');this.y=h;this.vy=Math.min(5.5,Math.max(this.vy,up*.55));if(this.vy<.7)this.vy=0;this.air=0;}else this.air+=dt;
    const k=1-Math.exp(-dt*(this.air?1.6:6.5)),p=this.air?this.pitch-.12*dt:-Math.atan2(f(1.4,0)-f(-1.4,0),2.8)*.9-.10*sm(1,6,this.v)*go,r=this.w*.34*sm(1,9,this.v)*-1;this.pitch+=(p-this.pitch)*k;this.roll+=(r-this.roll)*k;
    if(this.next>=0){this.time+=dt;const B=BUOYS[this.next];if(Math.hypot(this.x-B.x,this.z-B.z)<8.5){this.next++;ev.push('buoy');if(this.next>=BUOYS.length){this.next=-1;ev.push('done');}}}
    return ev;}
  grade(t=this.time){return t<=48?['gold','Gold']:t<=60?['silver','Silver']:t<=80?['bronze','Bronze']:['none','Round the course']; }
}
// ---------------------------------------------------------------- the sandcastle: five stages, each a pail of wet sand. Fill it (stop near the line), pack it (three even pats), turn it out (straight up, not fast)
export const CASTLE={stages:['the mound','the first tower','the four towers','the walls and the gate','the keep, and a flag'],life:14};
export class Castle{
  constructor(){this.stage=0;this.st='fill';this.k=0;this.pats=[];this.q=[];this.t=0;}
  step(dt){this.t+=dt;if(this.st==='fill'&&this.hold){this.k+=dt*.62;if(this.k>1.12){this.hold=false;return this.judge('spill');}}else if(this.st==='lift'&&this.hold){this.k+=dt*this.rate;this.rate+=dt*.9;if(this.k>=1){this.hold=false;return this.judge('lift');}}return null;}
  press(){if(this.st==='fill'){this.hold=true;return 'dig';}if(this.st==='pat'){this.pats.push(this.t);if(this.pats.length===4)return this.judge('pat');return 'pat';}if(this.st==='lift'){this.hold=true;this.rate=this.rate||.35;return 'lift';}}
  release(){if(this.st==='fill'&&this.hold){this.hold=false;return this.k>.2?this.judge('fill'):null;}if(this.st==='lift'&&this.hold){this.hold=false;this.rate=.35;}return null;}
  judge(w){if(w==='spill'){this.k=0;return 'spill';}if(w==='fill'){this.q.push(1-Math.min(1,Math.abs(this.k-.86)*2.6));this.st='pat';this.pats=[];return 'filled';}
    if(w==='pat'){const d=[1,2,3].map(i=>this.pats[i]-this.pats[i-1]),m=(d[0]+d[1]+d[2])/3,e=Math.max(...d.map(v=>Math.abs(v-m)))/m;this.q.push(1-Math.min(1,e*1.5));this.st='lift';this.k=0;this.rate=.35;return 'packed';}
    // lifted in one go it tears; eased up in two or three, it stands
    const g=this.rate>1.15?.25:1-.4*Math.max(0,this.rate-.8);this.q.push(g);const Q=(this.q[0]+this.q[1]+this.q[2])/3;this.q=[];this.k=0;this.st='fill';if(Q<.42)return 'slump';this.sum=(this.sum||0)+Q;this.stage++;return this.stage>=5?'done':'stage';}
}
// ---------------------------------------------------------------- the big wheel: always turning, stops to let people on
export const WHEEL={T:86,turns:2,cost:12};
export class Wheel{constructor(){this.a=0;this.v=1;this.hold=0;this.to=null;this.docked=false;}
  // how far gondola i still has to go round to the platform; which one can be stopped there next
  togo(i){return ((-(this.a+i/EB.wheel.n*2*PI))%(2*PI)+2*PI)%(2*PI);}
  next(min=.36){let b=0,D=9;for(let i=0;i<EB.wheel.n;i++){const d=this.togo(i);if(d>=min&&d<D){D=d;b=i;}}return b;}
  // bring gondola i round and stop with it exactly at the step; go() lets it run on
  bring(i){this.to=i;this.docked=false;}go(){this.to=null;this.docked=false;this.hold=0;}
  step(dt){this.hold=Math.max(0,this.hold-dt);if(this.to!=null){if(this.docked)return this.a;const d=this.togo(this.to),w=d<.35?Math.max(.05,Math.sqrt(d/.35)):1;this.v+=(w-this.v)*(1-Math.exp(-dt*(d<.35?9:1.1)));const da=dt*this.v/WHEEL.T*2*PI;if(da>=d||d<.0015||d>2*PI-.0015){this.a=(this.a+(d<PI?d:0))%(2*PI);this.v=0;this.docked=true;}else this.a=(this.a+da)%(2*PI);return this.a;}
    const want=this.hold>0?0:1;this.v+=(want-this.v)*(1-Math.exp(-dt*1.1));if(want===0&&this.v<.03)this.v=0;this.a=(this.a+dt*this.v/WHEEL.T*2*PI)%(2*PI);return this.a;}
  // gondola i: the angle from the bottom, going round; x across, y up from the hub
  at(i){const a=this.a+i/EB.wheel.n*2*PI;return {a,x:Math.sin(a)*EB.wheel.r,y:-Math.cos(a)*EB.wheel.r};}
  low(){let b=0,D=9;for(let i=0;i<EB.wheel.n;i++){const d=Math.abs(wrap(this.a+i/EB.wheel.n*2*PI));if(d<D){D=d;b=i;}}return [b,D];}
}
// ---------------------------------------------------------------- the ring toss: five rings for five dollars. Aim along the rows, hold for distance, let go.
// The bottles stand in three rows of seventeen (tools/city/beach.py in_games), numbers in the booth's own frame: x along the counter, d = metres past it
export const TOSS={cost:5,rings:5,step:.287,x0:-2.3,rows:[{d:1.70,y:1.17,p:1},{d:2.12,y:1.42,p:2},{d:2.54,y:1.67,p:3}],prize:6};
export class Toss{
  constructor({skill=0,seed=3}={}){this.skill=skill;this.r=seed*7919+11;this.x=0;this.n=0;this.score=0;this.st='aim';this.k=0;this.on=[];this.t=0;}
  rnd(){this.r=(this.r*9301+49297)%233280;return this.r/233280;}
  aim(d){if(this.st!=='fly')this.x=cl(this.x+d,-2.35,2.35);}
  press(){if(this.st!=='aim'||this.n>=TOSS.rings)return false;this.st='hold';this.k=0;this.up=1;return true;}
  release(){if(this.st!=='hold')return null;const w=(1-.05*this.skill)*.15,d=1.45+this.k*1.35+(this.rnd()-.5)*w,x=this.x+(this.rnd()-.5)*w;this.st='fly';this.t=0;this.n++;
    // the ring drops over the bottle it comes down on, or glances off and is gone
    let hit=null,D=.075;for(const [r,R] of TOSS.rows.entries()){const i=Math.round((x-TOSS.x0)/TOSS.step);if(i<0||i>16)continue;const e=Math.hypot(x-(TOSS.x0+i*TOSS.step),d-R.d);if(e<D){D=e;hit={r,i,p:R.p};}}
    this.fly={x0:this.x,x:hit?TOSS.x0+hit.i*TOSS.step:x,d:hit?TOSS.rows[hit.r].d:d,y:hit?TOSS.rows[hit.r].y:.95+.6*this.k,T:.62,hit};return this.fly;}
  step(dt){this.t+=dt;if(this.st==='hold'){this.k+=dt*.8*this.up;if(this.k>1){this.k=1;this.up=-1;}if(this.k<0){this.k=0;this.up=1;}}
    if(this.st==='fly'&&this.t>this.fly.T+(this.fly.hit?.25:.5)){const F=this.fly;this.st=this.n>=TOSS.rings?'done':'aim';if(F.hit){this.score+=F.hit.p;this.on.push(F.hit);return this.st==='done'?['ring','done']:['ring'];}return this.st==='done'?['miss','done']:['miss'];}return [];}
}
// ---------------------------------------------------------------- the sun: how it does him good, and when it stops
export function sunFor(hour,cloud=0){return Math.max(0,Math.sin((hour-6.5)/12.5*PI))*(1-.7*cloud);}
export const burnt=(mins,sun,cream)=>mins*sun>(cream?150:48);
export {SEA,SW,oceanY,SKIS,BUOYS};
