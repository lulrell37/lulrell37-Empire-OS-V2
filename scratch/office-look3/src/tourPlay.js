// Walking with Doom (owner, 2026-12-17: "tour of castle and town… Doombot border patrol with events"). No cut scene: Doom walks ahead at his own pace, waits when he
// falls behind, and says what he has to say when they are both there. In the castle it is Doom's own figure (places.js walks it); in the town, and on the rounds with
// the doombots, the bodies are the armoured ones of the fights (questPlay.js body). The choices on the rounds are in ROUNDS; test-tour-sim.mjs plays them.
import {LATV_SHIFT} from './latvShift.js';
const PI=Math.PI,hyp=Math.hypot,wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
// [x, z, floor, looks at (x,z), the place, what he says]; room numbers of castleIn.js
export const CASTLE_TOUR=[[-13.2,10.6,0,-13.2,7.4,'the war room','“Every road, every river, every man who crosses them. Nothing moves in Latveria that this table does not know.”'],[-12.2,-8.6,0,-13.6,-13,'the armoury','“My father’s people had one hammer between six families. I kept the hammer. The rest I built.”'],
  [9.9,11.6,0,12.6,8.6,'the banquet hall','“Kings have waited for a seat here. Yours is kept. Do not make a habit of being late.”'],[-9.2,8.4,1,-10.7,12.9,'the library','“Books men were burned for. I read them first and forgave the authors.”'],[-3.4,-5.4,1,-5.4,-8.6,'the laboratory','“Here I am asked if it can be done. I have never liked the question.”'],
  [2.4,0,1,2.4,3,'the long gallery','“That door is mine and that one is yours. There is no third man with a room in this house.”']];
// local numbers of latveriaTown.js
export const TOWN_TOUR=[[534.2,-57.6,538,-62,'the fountain','“When I was a boy a woman died carrying water up this hill. Now it climbs by itself.”'],[554.6,-68,564,-68,'the cathedral','“I do not kneel in it. I paid for the roof. God and I have an understanding.”'],
  [539.4,-21.2,535,-21.2,'the tavern','“They stop talking when I go in. So I do not go in. Let a man have one room that is his.”'],[540,.6,540,20,'the foot of the town','“No child here is hungry. Say what you like of me, Mr. Burrus, but say that first.”'],[540,70.4,540,84,'the Colossus','“They raised it while I was away. I had them make the nose honest and leave the rest. Go where you please. My gates know you.”']];
export const ROUND=[[528.6,-80.6,'the square'],[519.6,-52.6,'the arcades'],[540,-33,'the high street'],[540,.4,'the border road'],[574.6,-15,'the east lane'],[551.8,-60.4,'the market'],[540,-89.4,'the gate']];
// what they meet: the choice, and what comes of it (standing with Doom, crowns, metal)
export const ROUNDS=[
  {id:'cart',who:'A carter with no papers',text:'An old man, a mule, eleven sacks. The doombot has already said “Halt” three times, each at the same volume. “Turnips,” says the old man.',opts:[['Look in the sacks','Turnips. And under the eleventh, a bar of Marcher iron he has no right to. He pays the fine and looks relieved it was only you.',{like:1,crowns:25,ore:1}],['Wave him through','He touches his cap and is gone before you change your mind. The doombot turns its head to you for one second longer than it needs to.',{like:0}],['Write him a pass yourself','You sign it. The doombot reads your name and steps back. By tonight every carter on the road will know who signs passes now.',{like:2}]]},
  {id:'boy',who:'A boy on the wrong side of a wall',text:'He climbed up for a ball and now he will not climb down. The doombot is explaining the law to him.',opts:[['Lift him down','He weighs nothing. He takes the ball, looks up at the doombot, and salutes it. It salutes back.',{like:2}],['Tell him how to place his feet','Left, then right, then jump. He lands it, and he will tell people he did it alone.',{like:1}]]},
  {id:'crate',who:'A crate nobody owns',text:'It stands in a doorway. It is humming. Two men nearby are looking very hard at the sky.',opts:[['Open it','Star iron, still warm. The two men have never seen it before, they say, both at once. It goes up to the vaults. You keep a piece for your trouble.',{like:1,star:1}],['Have the doombot carry it to the castle','It lifts the crate as if it were bread. A note comes down later in green ink: “Sensible.”',{like:3}]]},
  {id:'quarrel',who:'Two bakers, one stall',text:'Both have a paper that says the corner is theirs. Both papers are signed by the same clerk.',opts:[['Split the day: morning and evening','They hate it equally. That is how you know it is fair.',{like:2}],['Buy a loaf from each and leave them to it','Good bread, both. They are arguing about which you liked better as you walk away.',{like:0,crowns:-6,food:1}]]},
  {id:'stranger',who:'A man counting windows',text:'Good boots, no dust on them. He is writing in a small book, and he shuts it when he sees you.',opts:[['Ask to see the book','The castle’s windows, floor by floor. The doombots walk him up the hill. He will be fed, asked once, and put on a train.',{like:3}],['Stand next to him and count out loud','You get to nine. He leaves by the border road at something just under a run.',{like:2}]]}];
export function settle(r,o){const e=o[2];r.crowns=Math.max(0,r.crowns+(e.crowns||0));for(const m of ['ore','star'])if(e[m])r.mats[m]=(r.mats[m]||0)+e[m];return e.like||0;}
// which of them he meets this time: two or three, none he met on the last round
export function pick(r,rnd=Math.random){const last=r.rounds||[],L=ROUNDS.filter(q=>!last.includes(q.id)).sort(()=>rnd()-.5).slice(0,2+(rnd()<.5?1:0));r.rounds=L.map(q=>q.id);return L;}
const L=(x,z)=>[x+LATV_SHIFT.dx,z+LATV_SHIFT.dz];
export class TourPlay{
  // h: {P,places,keep,rec(),like(n),save(),status,dialog,close,fill,talking(),nav,ground(x,z),sparrer(),later,day()}
  constructor(h){this.h=h;this.kind=null;this.men=[];}
  get on(){return !!this.kind;}
  get doom(){return this.h.places.byId('doom');}
  async start(kind){if(this.on)this.stop();const h=this.h;this.i=0;this.st='go';this.t=0;this.nag=0;this.wait=0;
    if(kind==='castle'){this.kind=kind;this.ask=0;return true;}
    const S=h.sparrer();await S.prepare();const P=h.P;this.kind=kind;const at=[[P.x+1.6,P.z+1.8],[P.x-1.6,P.z+1.8]];
    this.men=(kind==='town'?['doom']:['bot','bot']).map((k,i)=>{const a=S.body(k),q=h.nav.nearest(...at[i],8)||at[i];a.b.easy=true;a.w={x:q[0],z:q[1],yaw:0,vx:0,vz:0,walk:0,R:.36,scale:1,hp:1};a.off=i?1.1:0;return a;});
    if(kind==='patrol'){const E=pick(h.rec()),n=ROUND.length-1;this.ev={};E.forEach((e,i)=>this.ev[Math.min(n-1,Math.round((i+.5)*n/E.length))]=e);}
    return true;}
  // done or broken off: nobody is left standing about
  stop(){const S=this.men.length&&this.h.sparrer();for(const a of this.men){a.b.easy=false;a.b.free();S.store(a);}this.men=[];if(this.kind==='castle'&&this.doom)this.doom.go=null;this.kind=null;this.back=0;}
  stops(){return this.kind==='castle'?CASTLE_TOUR:this.kind==='town'?TOWN_TOUR:ROUND;}
  done(){const h=this.h,r=h.rec(),k=this.kind,T=r.tours||(r.tours={}),day=Math.floor(h.day());h.fill({social:18,fun:14});if(T[k]!==day)h.like(k==='patrol'?1:3);T[k]=day;h.save();if(k==='town'){this.st='home';this.leg=null;}else{this.stop();if(k==='patrol')h.status('The doombots take their posts again. “Round complete,” says one. The other says it too.',4600);}}
  step(dt){if(!this.kind)return;const P=this.h.P;this.t+=dt;if(this.kind==='castle')return this.inside(dt);if(P.mode!=='city'||this.h.away()){this.stop();return;}this.outside(dt);}
  inside(dt){const h=this.h,P=h.P,a=this.doom,H=h.keep;if(!a||P.mode!=='home'||P.home!=='keep'){this.stop();return;}
    const s=CASTLE_TOUR[this.i],F=H.floors[s[2]],x=H.ox+s[0],z=H.oz+s[1],look=Math.atan2(s[3]-s[0],s[4]-s[1]);
    if(this.st==='go'){a.hold=null;const q=F.nav.nearest(x,z,4)||[x,z];
      if(a.floor!==s[2]){   // the stair is his own to climb: Doom goes up, and is there when he arrives
        const g=H.floors[a.floor].nav.nearest(H.ox+9.2,H.oz-2.4,5);const up=()=>{h.places.put('doom',[q[0]-H.ox,q[1]-H.oz,s[2],look]);a.hold={sit:false};this.st='there';this.wait=0;};this.st='walk';if(!g||H.floor!==a.floor||!h.places.send('doom',g[0],g[1],PI,up))up();}
      else{this.st='walk';const got=()=>{a.hold={sit:false};a.yaw=look;this.st='there';this.wait=0;};if(!h.places.send('doom',q[0],q[1],look,got)){h.places.put('doom',[q[0]-H.ox,q[1]-H.oz,s[2],look]);got();}}
      h.status(`Doom goes ahead to ${s[5]}. Walk with him.`,3200);this.nag=0;}
    else if(this.st==='there'){const by=H.floor===a.floor&&hyp(P.x-a.x,P.z-a.z)<5;if(by&&!h.talking()){this.st='say';this.wait=0;h.status(s[6],7200);}else if((this.nag+=dt)>11){this.nag=0;h.status(`Doom is waiting in ${s[5]}${H.floor<s[2]?', up the great stair':''}.`,3200);}}
    else if(this.st==='say'&&(this.wait+=dt)>6.4){this.i++;this.st='go';if(this.i>=CASTLE_TOUR.length)this.done();}}
  outside(dt){const h=this.h,P=h.P,D=this.men[0],w=D.w,St=this.stops();
    if(this.st==='home'){if(!this.leg)this.leg=h.nav.path(w.x,w.z,...L(540,-89.6));const far=hyp(P.x-w.x,P.z-w.z)>42;if(far||!this.leg||!this.walk(D,this.leg,1.5,dt)){this.stop();return;}}
    else{const s=St[this.i],[x,z]=L(s[0],s[1]),near=hyp(P.x-w.x,P.z-w.z);
      if(this.st==='go'){const q=h.nav.nearest(x,z,6)||[x,z];this.leg=h.nav.path(w.x,w.z,q[0],q[1])||[q];this.st='walk';this.nag=0;}
      if(this.st==='walk'){if(near>9){this.turn(w,P,dt);this.rest(w,dt);if((this.nag+=dt)>7){this.nag=0;h.status(this.kind==='town'?'Doom stops, and waits for you.':'The doombots halt. They will not leave you behind.',2600);}}
        else if(!this.walk(D,this.leg,this.kind==='town'?1.55:1.7,dt)){this.st='there';this.wait=0;}}
      else if(this.st==='there'){this.rest(w,dt);if(this.kind==='town'){const [a,b]=L(s[2],s[3]);this.turn(w,near<5.5?P:{x:a,z:b},dt);if(near<5.5&&!h.talking()){this.st='say';this.wait=0;h.status(s[5],7200);}}
        else{const e=this.ev[this.i];if(!e){if((this.wait+=dt)>1.6)this.next();}else if(near<7&&!h.talking()){this.st='say';delete this.ev[this.i];this.meet(e);}}}
      else if(this.st==='say'){this.rest(w,dt);this.turn(w,P,dt);if(this.kind==='town'){if((this.wait+=dt)>6.4)this.next();}else if(!h.talking()&&(this.wait+=dt)>.8)this.next();}}
    // the second doombot keeps its place beside the first
    const B=this.men[1];if(B){const v=B.w,tx=w.x+Math.cos(w.yaw)*1.5-Math.sin(w.yaw)*.5,tz=w.z-Math.sin(w.yaw)*1.5-Math.cos(w.yaw)*.5,d=hyp(tx-v.x,tz-v.z);if(d>.35){const sp=Math.min(2.6,.6+d*1.4),u=(tx-v.x)/d,o=(tz-v.z)/d,nx=v.x+u*sp*dt,nz=v.z+o*sp*dt;if(h.free(nx,nz)){v.x=nx;v.z=nz;}else{v.x+=(w.x-v.x)*Math.min(1,dt);v.z+=(w.z-v.z)*Math.min(1,dt);}v.vx=u*sp;v.vz=o*sp;v.walk=sp;this.face(v,Math.atan2(u,o),dt);}else{this.rest(v,dt);this.face(v,w.yaw,dt);}}
    for(const a of this.men){const g=a.fig,b=g.userData.rigged,ok=b&&b.ready!==false&&a.dressed;g.position.set(a.w.x,ok?h.ground(a.w.x,a.w.z):-90,a.w.z);g.rotation.set(0,a.w.yaw,0);if(ok)a.b.pose(a.w,dt);}}
  after(dt){for(const a of this.men)if(a.dressed&&a.fig.position.y>-50)a.ha.after(dt,a.w.walk);}
  next(){this.i++;this.st='go';if(this.i>=this.stops().length)this.done();}
  face(w,a,dt){w.yaw+=wrap(a-w.yaw)*Math.min(1,dt*5);}
  turn(w,p,dt){this.face(w,Math.atan2(p.x-w.x,p.z-w.z),dt);}
  rest(w,dt){w.vx=w.vz=0;w.walk=Math.max(0,w.walk-dt*6);}
  // along the way; false when there is no more of it
  walk(a,path,sp,dt){const w=a.w;while(path.length&&hyp(path[0][0]-w.x,path[0][1]-w.z)<.25)path.shift();if(!path.length)return false;const d=hyp(path[0][0]-w.x,path[0][1]-w.z),u=(path[0][0]-w.x)/d,v=(path[0][1]-w.z)/d,s=Math.min(d,sp*dt);w.x+=u*s;w.z+=v*s;w.vx=u*sp;w.vz=v*sp;w.walk=Math.min(sp,w.walk+dt*5);this.face(w,Math.atan2(u,v),dt);return true;}
  meet(e){const h=this.h,r=h.rec();h.dialog({who:e.who,text:e.text,options:e.opts.map((o,i)=>({label:o[0],k:'r'+i}))},op=>{const o=e.opts[+String(op.k||'').slice(1)];if(!o)return {text:'',opts:[]};const n=settle(r,o);if(n)h.like(n);if(o[2].food)h.fill({hunger:20});h.save();return {text:o[1],opts:[{label:'Walk on',end:true}]};});}
}
