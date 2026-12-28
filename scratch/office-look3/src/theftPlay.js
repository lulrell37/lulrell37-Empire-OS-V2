// Taking a car on the street (owner, 2026-12-27; the rules are theft.js): tap a parked car, or one stopped at the lights, and he walks to its door.
// The phone says what it has; the window, the slim bar or the key copier open it; an older one is started by hand. With somebody at the wheel he
// opens their door. The car is then his to drive like any of his, hot until it has papers; the yard behind Warehouse 7 buys it, frees it or sprays it.
import {security,ways,entry,Slim,Dials,take,trackStep,offer,pullCost,papers,driver,wishes,worth,twin,TOOLS,RESPRAY,WISH} from './theft.js';
import {CARS} from './sim.js';import {fresh} from './crashCore.js';import {carClick,placeSound,honk,engineSound} from './horns.js';
import {streetRide,ownRide,onKeys,offKeys,tryKeys,smashKeys,slimKeys,wireKeys,sitKeys,inKeys,outKeys,haulKeys,hauledKeys} from './boarding.js';
const CSS=`#lift{position:fixed;left:50%;bottom:calc(96px + env(safe-area-inset-bottom));transform:translateX(-50%);z-index:33;display:none;flex-direction:column;align-items:center;gap:12px;padding:14px 18px 12px;border-radius:18px;background:rgba(9,11,16,.82);border:1px solid rgba(255,255,255,.14);color:#fff;font:600 13px system-ui,-apple-system,sans-serif;width:min(340px,calc(100vw - 28px));box-sizing:border-box;touch-action:none;user-select:none}
#lift canvas{width:300px;height:104px}#lift .b{display:flex;gap:8px;width:100%}#lift button{flex:1;border:1px solid rgba(255,255,255,.22);background:rgba(255,255,255,.08);color:#fff;font:600 13px system-ui,-apple-system,sans-serif;padding:12px 4px;border-radius:12px;touch-action:none}#lift button:active,#lift button.on{background:rgba(242,201,76,.85);color:#111}#lift .x{flex:0 0 44px}`;
const usd=n=>'$'+Math.round(n).toLocaleString('en-US'),TR={live:'Tracker: live, it calls the police',plain:'Tracker: fitted'};
export const YARDS=[{id:'port',area:'port',x:1046,z:205,name:'The yard behind Warehouse 7'},{id:'east',area:'eastside',x:301,z:-150,name:'The Eastside yard'}];
export class TheftPlay{
  // h: {P, cars(), drive(), sim(), bag(), who(), crowd, patrol(), nav, area(), player(), act, walkTo, dialog, close, later, status, runs(p), hurtMe(d,p), runner(p), day()}
  constructor(h){this.h=h;this.sec=new Map();this.game=null;this.alarms=[];this.keys={};this.say=0;const st=document.createElement('style');st.textContent=CSS;document.head.appendChild(st);
    const e=this.el=document.createElement('div');e.id='lift';e.innerHTML='<div class="t"></div><canvas width="600" height="208"></canvas><div class="b"></div>';document.body.appendChild(e);this.cv=e.querySelector('canvas').getContext('2d');
    const up=q=>{const k=q.target.dataset&&q.target.dataset.k;if(k)this.keys[k]=0;};e.addEventListener('pointerdown',q=>{q.stopPropagation();const k=q.target.dataset&&q.target.dataset.k;if(k==='x')return this.stop('left');if(k){this.keys[k]=1;q.target.setPointerCapture&&q.target.setPointerCapture(q.pointerId);}});for(const k of ['pointerup','pointercancel'])e.addEventListener(k,up);
    const map={KeyA:'a',KeyD:'d',ArrowLeft:'l',ArrowRight:'r',Space:'h'};for(const [n,v] of [['keydown',1],['keyup',0]])addEventListener(n,q=>{if(!this.game)return;if(q.code==='Escape'&&v){this.stop('left');}else{const k=map[q.code];if(!k)return;this.keys[k]=v;}q.preventDefault();q.stopImmediatePropagation();},true);}
  get yards(){return YARDS;}
  get rec(){const S=this.h.sim(),c=S&&S.car(this.h.who());return c&&c.hot||null;}
  secOf(c){let s=this.sec.get(c.id);if(!s){if(this.sec.size>300)this.sec.clear();const t=this.h.cars().all.find(t=>t.id===c.type);s=security({id:c.id,type:c.type,family:t&&t.family});this.sec.set(c.id,s);}return s;}
  nameOf(c){return (CARS[twin(c.type)]||CARS[c.type]||{}).name||'car';}
  colour(c){return '#'+this.h.cars().pal(c).body.getHexString();}
  tools(){const B=this.h.bag().of(this.h.who()).items,has=id=>B.some(e=>e.id===id);return {t_slim:has('t_slim'),t_cloner:has('t_cloner')};}
  adult(){const S=this.h.sim(),p=S&&S.person(S.me);return !!p&&['youngadult','adult','elder'].includes(p.stage);}
  // what a tap can land on: parked cars, and ones that have stopped
  pickables(){const {P}=this.h;if(P.mode!=='city'||this.h.drive().driving||!this.adult())return [];const L=[],C=this.h.cars();for(const c of C.sim.parked.concat(C.sim.cars)){if(c.type==='bus'||c.gone||!(CARS[twin(c.type)]||CARS[c.type]))continue;if(!c.parked&&c.v>2.5||Math.hypot(c.x-P.x,c.z-P.z)>45)continue;
      const s=C.size(c),f=Math.sin(c.yaw),g=Math.cos(c.yaw);for(const k of [-.5,.35])L.push({k:'scar',p:c,x:c.x+f*s.hl*k*1.1,z:c.z+g*s.hl*k*1.1,y:this.h.ground(c.x,c.z),r:s.hw,h:1.35});}return L;}
  door(c,side=1){const s=this.h.cars().size(c),r=s.hw+.55;return {x:c.x+Math.cos(c.yaw)*r*side+Math.sin(c.yaw)*.25,z:c.z-Math.sin(c.yaw)*r*side+Math.cos(c.yaw)*.25};}
  tap(c){const h=this.h,P=h.P;let d=this.door(c);const n=h.nav.at(d.x,d.z)?[d.x,d.z]:null;if(!n)d=this.door(c,-1);const go=()=>{const e=this.door(c,1),f=this.door(c,-1);if(Math.min(Math.hypot(e.x-P.x,e.z-P.z),Math.hypot(f.x-P.x,f.z-P.z))>2.8){h.status('It drove off.',1600);return;}P.yaw=Math.atan2(c.x-P.x,c.z-P.z);c.opens=true;this.brd.keep({c});this.menu(c);};
    if(Math.hypot(d.x-P.x,d.z-P.z)<1.3)return go();if(!h.walkTo(d.x,d.z,go,1.4))h.status("Can't get to its door from here.",1800);}
  menu(c,line=''){const h=this.h,s=this.secOf(c),W=ways(s,this.tools()),manned=!c.parked&&!c.empty,name=`${this.nameOf(c)}`,L=c.empty?[{label:'🚗 Get in',k:'in'}]:manned?[{label:'✊ Pull the driver out',k:'pull'}]:W.map(w=>({label:{door:'🚪 Try the door',window:'🔨 Smash the window',slim:'📏 Slim bar, quietly',cloner:'📡 Copy the key'}[w],k:w}));
    h.dialog({who:name,text:line||(manned?'Somebody is at the wheel.':'Parked. Nobody in it.'),options:[...L,{label:'📱 Look it over',k:'scan'},{label:'Leave it',end:true}]},op=>{
      if(op.k==='scan'){c.scanned=true;h.act('phone',1.4);const T=this.tools();return {text:[`Worth ${usd(worth(c.type))} new, condition ${s.cond}%.`,s.keyless?'Keyless.':'Turns with a key.',s.alarm?'Alarm fitted.':'No alarm.',TR[s.tracker]||'No tracker.',s.keyless&&!T.t_cloner?'A key copier would open and start it.':'',s.locked?'Locked.':'Not locked.'].filter(Boolean).join(' ')};}
      h.later(()=>{h.close();op.k==='in'?this.climb(c,()=>this.away(c,0,false),false):op.k==='pull'?this.pull(c):this.enter(c,op.k);},10);return {text:'',opts:[]};});}
  crime(o={}){const T=this.h.patrol();if(T)T.crime('cartheft',o);}
  // ---- all of it seen (boarding.js): R the car as a door to go through, s the side he is on
  get brd(){return this.h.drive().brd;}
  ride(c){const h=this.h,R=streetRide(c,h.cars(),(x,z)=>h.ground(x,z));R.gy=(x,z)=>h.ground(x,z);return R;}
  // he goes to its door, then fn(R, s, H); nobody to be seen or no way to the door: fn(null)
  at(c,fn){const h=this.h,D=h.drive(),B=this.brd;if(B.busy)return;if(!D.seen())return fn(null);const R=this.ride(c),P=h.P,like=R.local({x:P.x,y:0,z:P.z,clone(){return R.at(0,0,0).set(P.x,0,P.z);}}).x>=0?1:-1;if(!B.toDoor(R,like,s=>fn(R,s,B.tall(D.fig()))))fn(null);}
  here(c){const C=this.h.cars().sim;return C.parked.includes(c)||C.cars.includes(c);}
  // in through the door and into the seat, then fn(). shut = the door is already open
  climb(c,fn,open=true){this.at(c,(R,s,H)=>{if(!R)return fn();this.ready(c);this.brd.move(R,s,R.b?onKeys(R,R.b,s,H):inKeys(R,s,{H,open:R.door(s)?R.door(s).k<.5:open}),{then:()=>this.seated(c,R,fn)});});}
  // sat in it with his hands on the wheel, until the car that is about to be his is there to be drawn (a moment at most)
  seated(c,R,fn){const m=this.ready(c),t0=performance.now(),B=this.brd;let n=0;const done=()=>{const ok=fn();if(B.cur&&B.cur.R===R){if(ok===false)this.quit(R,B.side(R,1)||1,true);else B.end();}},go=()=>{if(m.userData.ready||performance.now()-t0>2500||++n>50)return done();this.h.later(()=>{if(B.cur&&B.cur.R===R)go();},60);};if(m.userData.ready)return done();B.move(R,1,this.wait(R),{chain:true,cut:()=>{}});go();}
  wait(R){if(R.b)return this.stay();const k=sitKeys(R);delete k.from;k.max=6;return k;}
  ready(c){return this.h.drive().fetch(CARS[twin(c.type)]?twin(c.type):c.type,this.colour(c));}
  // he gave it up, or was pulled away from it, with the door standing open or himself in the seat
  quit(R,s,inside){const B=this.brd;if(!R||!B.cur||B.cur.R!==R)return;if(inside)B.move(R,s,R.b?offKeys(R,R.b,s,.95):outKeys(R,s,{H:.95,close:false}));else B.end();}
  enter(c,way){const h=this.h,s=this.secOf(c),e=entry(way,s);if(!h.cars().sim.parked.includes(c))return;this.at(c,(R,sd,H)=>{if(!R)return this.enter0(c,way);const B=this.brd,ok=()=>h.cars().sim.parked.includes(c);this.ready(c);if(R.b){if(way==='slim')return this.enter0(c,way);if(e.loud){placeSound.glass();c.told=true;this.crime();}if(e.alarm)this.ring(c,true);return this.inside(c,e.hurt,e.starts,R,sd,H);}
      B.move(R,sd,tryKeys(R,sd,H),{then:()=>{if(!ok())return;
        if(way==='door')return this.inside(c,e.hurt,e.starts,R,sd,H);
        if(way==='window')return void B.move(R,sd,smashKeys(R,sd,Math.max(1.3,e.t),()=>{if(!ok())return;B.glass(R,sd);c.told=true;c.glass=sd;this.crime();if(e.alarm)this.ring(c,true);}),{chain:true,then:()=>{if(ok())this.inside(c,e.hurt,e.starts,R,sd,H);}});
        if(way==='cloner'){B.end();h.act('phone',e.t);h.status('Copying the key…',e.t*1000);h.P.act={use:'copy'};h.later(()=>{if(h.P.act&&h.P.act.use==='copy')h.P.act=null;else return;if(!ok()||Math.hypot(c.x-h.P.x,c.z-h.P.z)>4.5)return;carClick(1.1,.5);this.inside(c,e.hurt,e.starts,R,sd,H);},e.t*1000);return;}
        let t=0;B.move(R,sd,slimKeys(R,sd,()=>{const g=this.game&&this.game.g;return g&&g.bar!=null?(g.bar-.5)*2+Math.sin(performance.now()*.02)*.12:0;}),{chain:true,cut:()=>this.stop('left')});B.hold(R,sd,true);
        this.play(new Slim(s.hard),'Keep the bar on the catch',['a|◀','d|▶'],r=>{B.hold(null,0,false);if(r==='open'){carClick(1.2,.5);if(B.cur&&B.cur.R===R)this.inside(c,0,false,R,sd,H);}else{this.quit(R,sd,false);if(r==='caught'){this.ring(c,s.alarm);h.status(s.alarm?'It slipped. The alarm!':'It slipped. Somebody looked up.',2200);this.crime({alarm:false});}}});}});});}
  enter0(c,way){const h=this.h,s=this.secOf(c),e=entry(way,s);if(!h.cars().sim.parked.includes(c))return;h.P.yaw=Math.atan2(c.x-h.P.x,c.z-h.P.z);
    if(way==='slim')return this.play(new Slim(s.hard),'Keep the bar on the catch',['a|◀','d|▶'],r=>{if(r==='open'){carClick(1.2,.5);this.inside(c,0,false);}else if(r==='caught'){this.ring(c,s.alarm);h.status(s.alarm?'It slipped. The alarm!':'It slipped. Somebody looked up.',2200);this.crime({alarm:false});}});
    h.act(way==='window'?'jab':'use',way==='cloner'?e.t:.8);if(way==='cloner')h.status('Copying the key…',e.t*1000);
    h.later(()=>{if(!h.cars().sim.parked.includes(c)||Math.hypot(c.x-h.P.x,c.z-h.P.z)>4.5)return;if(e.loud){placeSound.glass();c.told=true;this.crime();}if(e.alarm)this.ring(c,true);if(way!=='window')carClick(1.1,.5);this.inside(c,e.hurt,e.starts);},e.t*1000);}
  ring(c,on){if(on)this.alarms.push({x:c.x,z:c.z,t:22,n:0,c});}
  // the door is open: a keyless one he has the key of runs, any other is started by hand
  inside(c,hurt,runs,R=null,sd=1,H=.95){const s=this.secOf(c),B=this.brd,dials=done=>this.play(new Dials(s.hard),'Turn both to where they glow, then hold',['a|◀','d|▶','h|Start','l|◀','r|▶'],done);
    if(!R){if(runs)return this.away(c,hurt);return dials(r=>{if(r==='runs')this.away(c,hurt);else this.h.status('You left it with the door open.',1800);});}
    B.move(R,sd,R.b?onKeys(R,R.b,sd,H):inKeys(R,sd,{H}),{chain:!!B.cur,then:()=>{if(!this.here(c))return;if(runs)return this.seated(c,R,()=>this.away(c,hurt));
      B.move(R,1,R.b?this.stay(0):wireKeys(R,()=>{const g=this.game&&this.game.g;return g&&g.at?Math.sin((g.at[0]||0)+(g.at[1]||0))+(g.got>0?Math.sin(performance.now()*.05)*.4:0):0;}),{chain:true,cut:()=>this.stop('left')});
      dials(r=>{if(r==='runs'){engineSound('start');this.seated(c,R,()=>this.away(c,hurt));}else{this.quit(R,B.side(R,1)||1,true);this.h.status('You left it with the door open.',1800);}});}});}
  away(c,hurt=0,seen=true){const h=this.h,C=h.cars().sim,S=h.sim(),me=h.who();if(!c.parked&&!C.cars.includes(c)||c.parked&&!C.parked.includes(c))return false;if(S.carsOf(me).length>=24){h.status('You have nowhere to keep another car.',2400);return false;}
    const s=this.secOf(c),old=S.car(me),color=this.colour(c),rec=take(c,s,S.now(),hurt);if(old&&!old.hot)S.carsOf(me).push(old);   // one he took before is simply left where it is
    S.s.cars[me]={model:CARS[twin(c.type)]?twin(c.type):c.type,color,parked:{x:c.x,z:c.z,yaw:c.yaw,area:h.area()},hot:rec};if(rec.cond<96)S.s.cars[me].dmg={...fresh(),hp:rec.cond};C.take(c);
    if(seen&&!c.told)this.crime();const st=S.street();st.rep=Math.min(100,(st.rep||0)+.4);S.skill(me,'street',.4);S.save();{const D=h.drive(),soft=!!this.brd.cur;D.getIn({x:c.x,z:c.z,yaw:c.yaw},false,soft);if(c.glass&&soft){D.place(0);const R=ownRide(D,D.who),d=R&&R.door(c.glass);if(d)d.smash();}}h.status(rec.tracker==='live'&&c.scanned?'It has a live tracker: keep it moving.':'It runs. Go.',2600);return true;}
  // somebody at the wheel
  pull(c){const h=this.h,C=h.cars().sim;if(!C.cars.includes(c)||c.v>3.5||Math.hypot(c.x-h.P.x,c.z-h.P.z)>4){h.status('It drove off.',1600);return;}const A=h.arms(),armed=!!(A&&A.g.visible&&A.held()&&A.held().id[0]==='g'),nerve=((String(c.id).length*37+Math.round(c.x*7))%80+100)%80/100;const r=c.family==='police'?'fights':driver(nerve,armed);c.hitStop=4;this.at(c,(R,sd,H)=>{if(!R||R.b)return this.pull0(c,r);const B=this.brd;
      if(r==='speeds off'||r==='drags him'){c.told=true;this.crime();return void B.move(R,sd,tryKeys(R,sd,H),{then:()=>{if(!C.cars.includes(c))return;c.hitStop=0;c.hazard=false;if(r==='drags him'){h.status('The driver took off with your hand on the door.',2200);B.end();h.hurtMe(7,null);}else{honk(4,{long:true});h.status('The driver put a foot down.',2000);}}});}
      // the driver is somebody of the street's own crowd: their body is fetched while he is at the handle, and shown when they come out
      this.ready(c);const p=this.out(c),bodies=h.patrol()&&h.patrol().h.bodies&&h.patrol().h.bodies();if(p){p.hidden=true;p.talking=9;p.x=c.x;p.z=c.z;if(bodies&&bodies.max>0&&!bodies.on.has(p))bodies.add(p);}
      const free=()=>{if(p){p.hidden=false;p.talking=0;p.wait=1;}},body=()=>!p||!bodies||!bodies.max||p.noRig||bodies.on.has(p)&&!!bodies.on.get(p).b;let n=0;c.told=true;this.crime();
      const haul=()=>{if(!C.cars.includes(c)){free();return B.end();}c.hitStop=Math.max(c.hitStop||0,6);let caught=null;const coll=()=>{const f=p&&bodies&&bodies.figOf(p),b=f&&f.userData.rigged.active&&f.userData.rigged.active.root.getObjectByName('spine_03');if(b){caught=b.getWorldPosition(R.at(0,0,0));return caught;}const S=R.D;return R.at(sd*(S.xb-.1),S.yb+.1,S.zb+.4);};
        const k=haulKeys(R,sd,H,coll);k.on=[...(k.on||[]),[.86,()=>{if(!p)return;p.hidden=false;p.talking=9;const fig=()=>bodies&&bodies.figOf(p);if(bodies)bodies.update(0,{x:h.P.x,z:h.P.z});
          const put=(x,z,yaw)=>{p.x=p.sx=x;p.z=p.sz=z;p.yaw=yaw;};if(!fig()||!B.other(R,sd,hauledKeys(R,sd),{fig,put,here:()=>[p.x,p.z,p.yaw],rate:1.25,then:free})){const d=this.door(c,sd);put(d.x,d.z,c.yaw);free();}}]];
        B.move(R,sd,k,{cut:free,then:()=>{c.empty=true;free();B.end();if(!p)return this.climb(c,()=>this.away(c,0,false),false);h.status(r==='fights'?`${p.name} comes out swinging.`:`${p.name} is out.`,1800);if(r==='fights'){c.hitStop=60;h.fight(p);}else{h.runs(p);c.hitStop=20;this.climb(c,()=>this.away(c,0,false),false);}}});};
      const wait=()=>{if(body()||++n>25)haul();else h.later(()=>{if(B.cur&&B.cur.R===R)wait();else free();},60);};
      B.move(R,sd,tryKeys(R,sd,H),{cut:free,then:()=>{const k=this.stay();B.move(R,sd,k,{chain:true,cut:free});wait();}});});}
  // stood at the door as he is
  stay(max=6){return {T:1e9,max};}
  pull0(c,r){const h=this.h,C=h.cars().sim;c.told=true;this.crime();h.act('use',1);
    h.later(()=>{if(!C.cars.includes(c))return;if(r==='speeds off'){c.hitStop=0;c.hazard=false;honk(4,{long:true});h.status('The driver put a foot down.',2000);return;}
      if(r==='drags him'){c.hitStop=0;c.hazard=false;h.status('The driver took off with your hand on the door.',2200);h.hurtMe(7,null);return;}
      const p=this.out(c);c.empty=true;if(!p){this.away(c,0,false);return;}h.status(r==='fights'?`${p.name} comes out swinging.`:`${p.name} is out.`,1800);if(r==='fights'){c.hitStop=60;h.fight(p);}else{h.runs(p);h.later(()=>this.climb(c,()=>this.away(c,0,false)),300);}},900);}
  out(c){const h=this.h,d=this.door(c,1),n=h.nav.at(d.x,d.z)?[d.x,d.z]:h.nav.nearest(d.x,d.z,6)||[d.x,d.z];return h.crowd.stepOut(n[0],n[1],c.yaw,h.P.x,h.P.z);}
  // ---- the two games on screen
  play(g,title,btn,done){this.game={g,done};this.keys={};this.el.style.display='flex';this.el.querySelector('.t').textContent=title;this.el.querySelector('.b').innerHTML=btn.map(b=>{const [k,t]=b.split('|');return `<button data-k="${k}">${t}</button>`;}).join('')+'<button class="x" data-k="x">✕</button>';this.h.P.path=null;}
  stop(why){const q=this.game;if(!q)return;this.game=null;this.el.style.display='none';q.done(why);}
  draw(g){const x=this.cv;x.clearRect(0,0,600,208);x.lineCap='round';
    if(g instanceof Slim){const X=v=>50+v*500;x.lineWidth=16;x.strokeStyle='rgba(255,255,255,.13)';x.beginPath();x.moveTo(50,104);x.lineTo(550,104);x.stroke();x.strokeStyle=g.on?'#7be08a':'#f2c94c';x.beginPath();x.moveTo(X(g.at-g.width),104);x.lineTo(X(g.at+g.width),104);x.stroke();x.lineWidth=8;x.strokeStyle='#fff';x.beginPath();x.moveTo(X(g.bar),58);x.lineTo(X(g.bar),150);x.stroke();}
    else for(const i of [0,1]){const cx=i?440:160,near=g.near(i);x.lineWidth=12;x.strokeStyle='rgba(255,255,255,.13)';x.beginPath();x.arc(cx,104,70,0,7);x.stroke();x.strokeStyle=`rgba(${Math.round(242-120*near)},${Math.round(150+80*near)},90,${.15+.85*near})`;x.beginPath();x.arc(cx,104,70,0,7);x.stroke();const a=g.at[i]-Math.PI/2;x.lineWidth=9;x.strokeStyle='#fff';x.beginPath();x.moveTo(cx,104);x.lineTo(cx+Math.cos(a)*52,104+Math.sin(a)*52);x.stroke();}
    x.lineWidth=7;x.strokeStyle='#7be08a';if(g.got>0){x.beginPath();x.moveTo(50,196);x.lineTo(50+500*Math.min(1,g.got),196);x.stroke();}}
  // ---- each frame
  update(dt){const h=this.h,P=h.P,D=h.drive();
    if(this.game){const g=this.game.g,k=this.keys;if(P.mode!=='city'||P.downT>0||P.ko||D.driving||P.moving)this.stop('left');else{const r=g instanceof Slim?g.step(dt,(k.d||k.r?1:0)-(k.a||k.l?1:0)):g.step(dt,[(k.d?1:0)-(k.a?1:0),(k.r?1:0)-(k.l?1:0)],!!k.h);this.draw(g);if(r)this.stop(r);}}
    for(const a of [...this.alarms]){a.t-=dt;a.n-=dt;const mine=D.driving&&D.car;if(mine&&Math.hypot(a.x-P.x,a.z-P.z)<14){a.x=P.x;a.z=P.z;if(a.t<16)a.t=0;}if(a.t<=0){this.alarms.splice(this.alarms.indexOf(a),1);continue;}if(a.n<=0){a.n=.62;honk(Math.hypot(a.x-P.x,a.z-P.z),{pitch:1.25});}}
    const R=this.rec;if(!R)return;if(D.driving&&D.car){if(trackStep(R,dt,D.car.v)){const T=h.patrol();if(T){const m=T.h.me();T.law.report('cartheft',m.x,m.z,{...m,face:false,gun:false},false);}h.status('📡 The tracker called it in. Keep it moving.',3000);}
      const y=this.yard(14);if(y&&!this.atYard){this.atYard=y;if(Math.abs(D.car.v)<2)this.yardMenu(y);else this.atYard=null;}else if(!y)this.atYard=null;}}
  yard(r=9){const {P}=this.h,a=this.h.area();return YARDS.find(y=>y.area===a&&Math.hypot(y.x-P.x,y.z-P.z)<r)||null;}
  items(){if(this.h.P.mode!=='city'||this.h.drive().driving||!this.adult())return [];const a=this.h.area();return YARDS.filter(y=>y.area===a).map(y=>({k:'yard',id:y.id,name:y.name,x:y.x,z:y.z,r:2.6,go:[y.x,y.z]}));}
  blips(){const a=this.h.area();return this.rec||this.known?YARDS.filter(y=>y.area===a).map(y=>({x:y.x,z:y.z,icon:'🔧',color:'#e07b39',rim:true})):[];}
  // back to the last car of his own; the other one is gone
  drop(){const S=this.h.sim(),me=this.h.who(),D=this.h.drive();if(!this.rec)return false;if(D.driving)D.getOut({quiet:true});const L=S.carsOf(me),i=L.map(q=>!!q.hot).lastIndexOf(false);if(i>=0)S.s.cars[me]=L.splice(i,1)[0];else S.s.cars[me]={model:'sedan',parked:null};S.save();return true;}
  dirty(n){const S=this.h.sim(),st=S.street();st.dirty=(st.dirty||0)+n;st.earned=(st.earned||0)+n;S.save();}
  pay(n){const S=this.h.sim(),st=S.street(),d=Math.min(st.dirty||0,n);if(S.cash(S.me)<n-d)return false;st.dirty=(st.dirty||0)-d;if(n>d)S.pay(S.me,-(n-d));S.save();return true;}
  yardMenu(y){const h=this.h,S=h.sim(),me=h.who();this.known=true;const types=h.cars().all.map(t=>t.id),wish=wishes(Math.floor(S.now()/864e5),types);
    const view=(line='')=>{const R=this.rec,o=[],T=this.tools();if(R){const q=offer(R,{x:h.P.x,z:h.P.z,now:S.now(),rep:(S.street().rep||0)}),hit=wish.includes(R.type);
        if(q.pay)o.push({label:`💵 Sell it, ${usd(q.pay*(hit?WISH:1))}${hit?' (on the list)':''}`,k:'sell',n:Math.round(q.pay*(hit?WISH:1))});else line=line||q.no;if(R.tracker)o.push({label:`📡 Take the tracker out, ${usd(pullCost(R))}`,k:'track'});o.push({label:`🎨 Respray, ${usd(RESPRAY)}`,k:'spray'});if(!R.tracker&&CARS[(S.car(me)||{}).model])o.push({label:`📄 Papers and plates, keep it, ${usd(papers(R))}`,k:'keep'});}
      for(const [id,t] of Object.entries(TOOLS))if(!T[id])o.push({label:`🧰 ${t.name}, ${usd(t.price)}`,k:'tool',id});
      return {text:line||`Wanted today: ${wish.map(t=>this.nameOf({type:t})).join(', ')}.`,opts:[...o,{label:'Later',end:true}]};};
    const v=view();h.dialog({who:y.name,text:v.text,options:v.opts},op=>{const R=this.rec;
      if(op.k==='sell'){const n=op.n,nm=(CARS[S.car(me).model]||{}).name;if(!R)return view();this.drop();this.dirty(n);S.skill(me,'street',.6);h.status(`+${usd(n)} dirty cash for the ${nm}`,3000);return view(`${usd(n)}, counted twice. The ${nm} was never here.`);}
      if(op.k==='track'){if(!R||!this.pay(pullCost(R)))return view("You're short.");R.tracker=null;S.save();return view('A black box the size of a matchbook. It goes in the river.');}
      if(op.k==='spray'){if(!R)return view();const P=['#101113','#dfe3e6','#7c1416','#1d3557','#2f4a3a','#8d9296','#b88a2a'],c=S.car(me);if(!this.pay(RESPRAY))return view("You're short.");c.color=P.filter(q=>q!==c.color)[Math.floor(Math.random()*(P.length-1))];const T=h.patrol();if(T&&T.law.mode!=='chase')delete T.law.known.car;S.save();return view('Another colour. Nobody is looking for this one.');}
      if(op.k==='keep'){if(!R||!this.pay(papers(R)))return view("You're short.");delete S.car(me).hot;S.save();return view('Stamped, plated, yours. It never belonged to anybody else.');}
      if(op.k==='tool'){const B=h.bag(),why=B.cant(me,{id:op.id,n:1});if(why)return view(why);if(!this.pay(TOOLS[op.id].price))return view("You're short.");B.give(me,{id:op.id,n:1});return view(`${TOOLS[op.id].name}: you did not get it here.`);}
      return view();});}
}
