// Tennis, the game itself: the ball (gravity, air, topspin, the bounce), the shots, the other player and the score. No pictures: tennisPlay.js draws it and
// test-tennis.mjs plays thousands of points. The court's own metres: the net is z = 0, he plays from +z, the other from -z; x across. y = height over the court.
export const COURT={W:8.23,L:23.77,box:6.40,net:p=>.914+.156*Math.min(1,Math.abs(p)/5.03)},BR=.034,HW=COURT.W/2,HL=COURT.L/2;
const G=9.81,DRAG=.0185,cl=(v,a,b)=>Math.max(a,Math.min(b,v)),hyp=Math.hypot;
// one moment of flight. b: {p,v,s} s = topspin (0 flat, 1 heavy, negative = slice). Returns 'bounce' | 'net' | null
export function fly(b,dt){const [x0,y0,z0]=b.p,V=b.v,sp=hyp(...V)||1e-6,h=hyp(V[0],V[2])||1e-6,k=DRAG*sp,m=.55*b.s*Math.min(1.4,h/18);
  V[0]-=V[0]*k*dt;V[2]-=V[2]*k*dt;V[1]-=(G*(1+m)+V[1]*k)*dt;b.p[0]+=V[0]*dt;b.p[1]+=V[1]*dt;b.p[2]+=V[2]*dt;let e=null;
  if((z0>0)!==(b.p[2]>0)){const f=z0/(z0-b.p[2]),y=y0+(b.p[1]-y0)*f,x=x0+(b.p[0]-x0)*f;if(Math.abs(x)<6.4&&y<COURT.net(x)+BR){const cord=y>COURT.net(x)-.05&&V[1]>-6;
      if(cord){b.p[1]=COURT.net(x)+BR+.02;V[1]=Math.abs(V[1])*.3+.9;V[2]*=.42;V[0]*=.6;b.cord=true;e='cord';}else{b.p[2]=z0>0?.06:-.06;V[2]*=-.12;V[0]*=.2;V[1]*=.2;b.dead=true;e='net';}}}
  if(b.p[1]<BR&&V[1]<0){b.p[1]=BR;const fast=cl(h/22,.2,1);V[1]=-V[1]*(.76-.06*fast+.05*b.s);const f=b.dead?.5:.70+.12*b.s;V[0]*=f;V[2]*=f;b.s*=.4;e='bounce';}
  return e;}
export const copy=b=>({p:[...b.p],v:[...b.v],s:b.s});
// where a struck ball first comes down
export function lands(b){const q=copy(b);for(let t=0;t<5;t+=1/90){const e=fly(q,1/90);if(e==='bounce')return {x:q.p[0],z:q.p[2],t,net:!!q.dead};if(e==='net')return {x:q.p[0],z:q.p[2],t,net:true};}return {x:q.p[0],z:q.p[2],t:5};}
// the launch that brings a ball from p down on (x,z) after about T seconds: aimed, flown, corrected
export function launch(p,x,z,T,s){const b={p:[...p],v:[(x-p[0])/T,(G*T/2*(1+.4*s))-p[1]/T,(z-p[2])/T],s};
  for(let i=0;i<9;i++){const q={p:[...b.p],v:[...b.v],s};let t=0,down=false;for(;t<5;t+=1/120){const h=hyp(q.v[0],q.v[2]),k=DRAG*hyp(...q.v),m=.55*s*Math.min(1.4,h/18);q.v[0]-=q.v[0]*k/120;q.v[2]-=q.v[2]*k/120;q.v[1]-=(G*(1+m)+q.v[1]*k)/120;for(let j=0;j<3;j++)q.p[j]+=q.v[j]/120;if(q.p[1]<BR&&q.v[1]<0){down=true;break;}}
    if(!down)break;const g=1.02;b.v[0]+=(x-q.p[0])/Math.max(.25,t)*g;b.v[2]+=(z-q.p[2])/Math.max(.25,t)*g;b.v[1]+=(T-t)*G*.5;}
  return b;}
// how high it passes the net (over the tape; negative = into it)
export function clears(b){const q={p:[...b.p],v:[...b.v],s:b.s};for(let t=0;t<4;t+=1/120){const z0=q.p[2],y0=q.p[1],h=hyp(q.v[0],q.v[2]),k=DRAG*hyp(...q.v),m=.55*q.s*Math.min(1.4,h/18);q.v[0]-=q.v[0]*k/120;q.v[2]-=q.v[2]*k/120;q.v[1]-=(G*(1+m)+q.v[1]*k)/120;for(let j=0;j<3;j++)q.p[j]+=q.v[j]/120;if((z0>0)!==(q.p[2]>0)){void y0;return q.p[1]-COURT.net(q.p[0])-BR;}if(q.p[1]<-1)break;}return -1;}
// the fastest shot that still clears the tape by `over`
export function shot(p,x,z,T,s,over=.18){let b=launch(p,x,z,T,s);for(let i=0;i<14&&clears(b)<over;i++){T+=.07;b=launch(p,x,z,T,s);}b.T=T;return b;}
// where a player on `side` can meet it: after the bounce at a comfortable height (or out of the air near the net). {t,x,z,y}
export function meet(b,side,bounced,want=1.0,hint=null){const q=copy(b);q.dead=b.dead;let n=bounced?1:0,best=null;for(let t=0;t<4;t+=1/60){const e=fly(q,1/60);if(e==='net')return best;if(e==='bounce'){n++;if(n>1)break;}if(q.p[2]*side<.5)continue;if(n===1){const c=Math.abs(q.p[1]-want)+(q.v[1]>0?.12:0)+Math.max(0,Math.abs(q.p[2])-HL-1.6)*.22+(hint==null?0:Math.abs(t-hint)*1.5);if(!best||c<best.c)best={c,t,x:q.p[0],y:q.p[1],z:q.p[2]};}}
  return best;}
const NAMES=['love','fifteen','thirty','forty'];
export class Score{constructor(games=3){this.need=games;this.pt=[0,0];this.gm=[0,0];this.server=0;this.over=null;this.played=0;}
  point(w){const l=1-w,p=this.pt;p[w]++;if(p[w]>=4&&p[w]-p[l]>=2){this.gm[w]++;this.pt=[0,0];this.played++;this.server=1-this.server;if(this.gm[w]>=this.need&&this.gm[w]-this.gm[l]>=(this.gm[w]>this.need?1:this.gm[l]>=this.need-1?2:1)||this.gm[w]>this.need)this.over=w;return this.over!=null?'match':'game';}return 'point';}
  get deuce(){return (this.pt[0]+this.pt[1])%2===0;}   // served from the right
  call(){const s=this.server,a=this.pt[s],b=this.pt[1-s];if(a>=3&&b>=3)return a===b?'Deuce':a>b?'Advantage, server':'Advantage, receiver';return a===b?NAMES[a][0].toUpperCase()+NAMES[a].slice(1)+' all':NAMES[a][0].toUpperCase()+NAMES[a].slice(1)+', '+NAMES[b];}}
// a match (or a hit: `rally` = no score, the pro just keeps feeding). me = 0 at +z. Events come out of step(): ['hit',who,power] ['bounce',x,z,in] ['net'] ['cord'] ['toss'] ['fault',n] ['call',text] ['point',winner,why] ['match',winner]
export class Match{
  constructor({rally=false,games=3,level=.5,skill=0,rng=Math.random}={}){this.rally=rally;this.sc=new Score(games);this.level=level;this.skill=skill;this.rng=rng;this.b={p:[0,1,HL],v:[0,0,0],s:0};this.pl=[{x:1.4,z:HL+.4,vx:0,vz:0,sw:null},{x:-1.4,z:-HL-.4,vx:0,vz:0,sw:null}];this.aim=0;this.lob=false;this.move=null;this.best=0;this.run=0;this.setup();}
  speed(i){return i?3.0+this.level*1.9:4.9+this.skill*.14;}
  wait(i){return i?.46-this.level*.22:.16;}   // how long before he reads the shot and moves
  setup(){const s=this.rally?1:this.sc.server,q=this.sc.deuce?1:-1;this.srv=s;this.state='ready';this.t=0;this.faults=this.faults||0;this.last=null;this.bounces=0;this.toss=null;this.go=[null,null];
    const side=i=>i?-1:1;for(const i of [0,1]){const p=this.pl[i];p.sw=null;p.next=null;p.goal=i===s?{x:side(i)*q*(this.rally?0:1.1),z:side(i)*(HL+.35)}:{x:side(i)*q*(this.rally?0:2.9),z:side(i)*(HL+1.5)};}
    this.hold(s);}
  hold(i){const p=this.pl[i],s=i?-1:1;this.b.p=[p.x-s*.35,1.0,p.z-s*.35];this.b.v=[0,0,0];this.b.s=0;this.b.dead=this.b.cord=false;}
  // ---- him
  press(){if(this.state==='ready'&&this.srv===0&&this.near(0)){this.toss={t:0};this.state='toss';this.ev.push(['toss',0]);return true;}
    if(this.state==='toss'&&this.srv===0){this.serve(0,this.toss.t-.62);return true;}
    if(this.state==='play'&&!this.pl[0].sw&&this.last!==0){this.pl[0].sw={t:0,try:true};return true;}return false;}
  near(i){const p=this.pl[i];return !p.goal||hyp(p.goal.x-p.x,p.goal.z-p.z)<.25;}
  // err: seconds off the top of the toss
  serve(i,err){const s=i?-1:1,q=this.sc.deuce?1:-1,p=this.pl[i],b=this.b,e=Math.abs(err),R=this.rng,g=i?.35+this.level*.5+R()*.2:cl(1-e/.26,0,1),sec=this.faults>0;
    b.p=[p.x-s*.1,2.72,p.z-s*.55];b.dead=b.cord=false;const wide=i?(R()-.5)*1.7:this.aim;let x=-s*q*(HW/2)+wide*(HW/2-.45)*(i?.9:1)*s,z=-s*(COURT.box-.75-(1-g)*1.4);
    const wild=i?(R()<(sec?.04:.30-.12*this.level)?1.6:0):cl((e-.13)*9,0,2.4)*(sec?.7:1);x+=(R()-.5)*wild*1.6;z-=s*wild*(.4+R()*.7)*(i?1:err<0?1:-.3);
    const T=(sec?.86:.70)-g*(i?.08+this.level*.06:.13+this.skill*.005);const v=shot(b.p,x,z,T,.55,wild>1.2?-.2:.1);b.v=v.v;b.s=v.s;this.state='play';this.serving=true;this.last=i;this.bounces=0;p.sw={t:.22,hit:true,serve:true};this.toss=null;this.ev.push(['hit',i,.6+g*.4]);this.plan();}
  // the ball is on its way: where each of them wants to be
  plan(keep){const w=1-this.last,m=meet(this.b,w?-1:1,this.bounces>0,1.0,keep&&this.m?this.m.t-this.T:null);this.m=m?{...m,t:this.T+m.t}:null;if(keep||!m)this.pl[w].goal=m?this.stand(w,m):null;else{this.pl[w].next=this.stand(w,m);this.pl[w].read=this.T+this.wait(w)*(this.serving?.3:1);}const l=this.pl[this.last];l.goal={x:cl(-(this.b.v[0])*.02,-.6,.6),z:(this.last?-1:1)*(HL+.7)};}
  // beside the ball, on the side he is already nearer (forehand if it's close)
  stand(i,m){const s=i?-1:1,p=this.pl[i],fh=m.x-s*.78,bh=m.x+s*.72,d=q=>Math.abs(q-p.x),fore=d(fh)<d(bh)+.55;return {x:fore?fh:bh,z:m.z+s*.22,fore};}
  strike(i,err,far){const s=i?-1:1,b=this.b,p=this.pl[i],R=this.rng,m=this.m;let x,z,T,sp=.6,g;
    if(i){const str=cl(far/1.5,0,1),pace=cl(hyp(...b.v)/26,0,1),L=this.level,wob=(1-L)*.9+str*1.1+pace*.5;g=.4+L*.5-str*.3;const o=this.pl[0],open=o.x>0?-1:1;x=(this.rally?(R()-.5)*3:(R()<.35+L*.45?open:-open)*(HW-.75-R()*1.1))+(R()-.5)*wob*1.5;z=HL-1.6-R()*3.2+(R()-.5)*wob*1.8;T=1.16-g*.40-(this.rally?-.30:0);if(!this.rally&&R()<.022+(1-L)*.04+str*.09+pace*.05*(1.5-L)){z=HL+.4+R()*1.6;}if(!this.rally&&R()<.008+(1-L)*.025+str*.06)b.netted=1;}
    else{g=cl(1-Math.abs(err)/.24,0,1);const pull=cl(-err*9,-1,1)*(p.fore===false?-1:1)*-1;const slip=cl(far-1.15,0,.8),risk=(1-this.skill*.05);x=cl(this.aim*(HW-.75)+pull*(1-g)*2.6,-HW-1.2,HW+1.2)+(R()-.5)*((1-g)*1.6+(.55+slip*2.2)*risk+Math.abs(this.aim)*.5*risk);z=-(HL-1.0-(1-g)*3.6)-(g<.35?(R()-.35)*3.2:0)+(R()-.35)*(1.5+slip*2.4)*risk*-1;if(!this.lob&&R()<(.035+slip*.10+(1-g)*.13)*risk)b.netted=1;T=(this.lob?1.95:1.16-g*(.34+this.skill*.012)+cl(far-1,0,1)*.15);sp=this.lob?.2:.65;}
    const v=shot(b.p,x,z,T,sp,this.lob&&!i?2.2:.2);if(b.netted||(!i&&g<.06&&!this.lob))for(let k=0;k<20&&clears(v)>-.12;k++)v.v[1]-=.35;b.netted=0;b.v=v.v;b.s=v.s;b.dead=b.cord=false;this.last=i;this.bounces=0;this.serving=false;this.run++;this.best=Math.max(this.best,this.run);this.ev.push(['hit',i,.35+g*.6,g]);this.plan();}
  end(w,why){if(this.state==='done')return;this.state='done';this.t=0;this.run=0;if(this.rally){this.ev.push(['point',w,why]);return;}const r=this.sc.point(w);this.faults=0;this.ev.push(['point',w,why,r]);if(r==='match')this.ev.push(['match',w]);}
  step(dt){this.ev=[];this.T=(this.T||0)+dt;this.t+=dt;const b=this.b;
    for(const i of [0,1]){const p=this.pl[i],s=i?-1:1,V=this.speed(i)*(this.run<1&&this.state==='play'&&i!==this.srv?1.45:1);if(p.next&&this.T>=p.read){p.goal=p.next;p.next=null;}let tx=0,tz=0,k=1;if(i===0&&this.move&&hyp(...this.move)>.15&&this.state==='play'){[tx,tz]=this.move;const l=Math.max(1,hyp(tx,tz));tx/=l;tz/=l;}
      else if(p.goal){const dx=p.goal.x-p.x,dz=p.goal.z-p.z,d=hyp(dx,dz);if(d>.04){k=Math.min(1,d/.45);tx=dx/d;tz=dz/d;}}
      const ax=tx*V*k*(i===0&&this.state!=='play'?.55:1),az=tz*V*k*(i===0&&this.state!=='play'?.55:1),r=1-Math.exp(-9*dt);p.vx+=(ax-p.vx)*r;p.vz+=(az-p.vz)*r;p.x=cl(p.x+p.vx*dt,-8.2,8.2);p.z=s*cl(s*(p.z+p.vz*dt),.9,17.4);
      if(p.sw){p.sw.t+=dt;if(p.sw.t>.62)p.sw=null;}}
    if(this.state==='ready'){this.hold(this.srv);if(this.srv===1&&this.t>1.1&&this.near(0)&&this.near(1)){if(this.rally){this.b.p=[this.pl[1].x+.5,1,this.pl[1].z+.4];this.last=0;this.m=null;this.state='play';this.strike(1,0,.3);this.pl[1].sw={t:.2,hit:true};}else{this.state='toss';this.toss={t:0};this.ev.push(['toss',1]);}}return this.ev;}
    if(this.state==='toss'){const q=this.toss,p=this.pl[this.srv],s=this.srv?-1:1;q.t+=dt;b.p=[p.x-s*.12,1.5+5.35*q.t-4.3*q.t*q.t,p.z-s*.5];if(this.srv===1&&q.t>=.62)this.serve(1,0);else if(q.t>1.15){this.state='ready';this.t=.4;this.toss=null;}return this.ev;}
    if(this.state==='done'){if(!b.stop){for(let k=0;k<2;k++){const e=fly(b,dt/2);if(e==='bounce'&&hyp(...b.v)<1.2)b.stop=true;if(Math.abs(b.p[2])>18){b.v[2]*=-.2;b.p[2]=Math.sign(b.p[2])*18;}}}if(this.t>1.9&&this.sc.over==null){b.stop=false;this.setup();}return this.ev;}
    // ---- the ball is live
    const n=Math.max(1,Math.ceil(dt*240));for(let k=0;k<n;k++){const e=fly(b,dt/n);if(e==='cord'){this.ev.push(['cord']);this.let_=this.serving;this.plan();}else if(e==='net'){this.ev.push(['net']);if(this.serving)return this.fault();this.end(1-this.last,'net');return this.ev;}
      else if(e==='bounce'){const [x,,z]=b.p,far=this.last?z>0:z<0;this.bounces++;const s=this.last?1:-1;
        if(this.bounces===1){const q=this.sc.deuce?1:-1;let ok=far&&Math.abs(x)<=HW+BR&&Math.abs(z)<=HL+BR;if(this.serving)ok=far&&Math.abs(z)<=COURT.box+BR&&Math.abs(x)<=HW+BR&&x*q*s>-BR;this.ev.push(['bounce',x,z,ok]);
          if(this.serving&&ok&&this.let_){this.let_=false;this.ev.push(['call','Let. Take it again.']);this.state='done';this.t=.9;return this.ev;}this.let_=false;
          if(!ok){if(this.serving)return this.fault();this.end(1-this.last,'out');return this.ev;}this.serving=false;this.plan(true);}
        else{this.ev.push(['bounce',x,z,true]);this.end(this.last,this.run<=1&&!this.rally?'ace':'winner');return this.ev;}}}
    const w=1-this.last,p=this.pl[w],m=this.m;if(!m||this.serving)return this.ev;const lag=this.T-m.t,d=hyp(b.p[0]-p.x,b.p[2]-p.z);p.fore=(b.p[0]-p.x)*(w?-1:1)>0;
    if(w===1){if(lag>=-dt/2){if(d<1.75&&b.p[1]<2.6){p.sw={t:.2,hit:true};this.strike(1,0,Math.max(0,d-.8));}else this.m=null;}else if(!p.sw&&lag>-.2)p.sw={t:0};}
    else{const S=p.sw;if(S&&S.try&&S.t>=.13){const err=lag-.02;if(Math.abs(err)<.30&&d<1.95&&b.p[1]<2.7&&b.p[2]>.2){S.hit=true;S.try=false;this.strike(0,err,d);}else{S.try=false;S.miss=true;this.ev.push(['whiff',err<0?'early':'late']);}}}
    return this.ev;}
  fault(){this.faults++;const s=this.last;if(this.faults>=2){this.faults=0;this.ev.push(['fault',2]);this.end(1-s,'double fault');return this.ev;}this.ev.push(['fault',1]);this.state='done';this.t=.7;return this.ev;}
}
