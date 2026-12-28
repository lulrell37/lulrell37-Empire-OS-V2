// Taxis and rides (owner, 2026-12-22: "you should be able to take a taxi or uber places"). He hails a yellow cab, or orders a Glide on his phone; it is
// a real car of the street traffic that drives to him, he gets in, it takes him there by the streets and he pays from his game money. A place outside
// this part of town: it drives off with him and the loading screen takes over, like driving there himself.
const PAY={taxi:{base:3.5,m:.02,name:'Taxi'},glide:{base:5,m:.026,name:'Glide'}};
import {streetRide,inKeys,outKeys} from './boarding.js';
export const fare=(kind,m)=>Math.max(kind==='glide'?8:6,Math.round(PAY[kind].base+PAY[kind].m*m));
export class Rides{
  // h: {P, cam, cars(), sim(), area(), areaOf(x,z), goArea(t), places():[{name,icon,x,z,yaw}], toast, status, fade(text,ms,fn), nav, figure(), act, later, busy()}
  constructor(h){this.h=h;this.r=null;const st=document.createElement('style');st.textContent='#ridebar{position:fixed;left:50%;top:max(12px,var(--sat,0px));transform:translateX(-50%);z-index:7;display:none;align-items:center;gap:8px;padding:8px 10px 8px 14px;border-radius:16px;background:linear-gradient(180deg,rgba(20,25,37,.94),rgba(9,12,19,.96));border:1px solid rgba(242,201,76,.45);color:#eef2f8;font:600 13px system-ui;box-shadow:0 8px 24px rgba(0,0,0,.45)}#ridebar.on{display:flex}#ridebar button{border:0;border-radius:11px;padding:9px 12px;font:700 12.5px system-ui;background:rgba(255,255,255,.13);color:#fff;white-space:nowrap}#ridebar button.go{background:#f2c94c;color:#1a1200}';document.head.appendChild(st);
    this.el=document.createElement('div');this.el.id='ridebar';document.body.appendChild(this.el);this.sig='';}
  get on(){return !!this.r&&this.r.st==='ride';}
  bar(text,btns=[]){const s=text+btns.map(b=>b[0]).join();if(s===this.sig)return;this.sig=s;this.el.classList.toggle('on',!!text);this.el.innerHTML='';const t=document.createElement('span');t.textContent=text;this.el.appendChild(t);for(const [l,fn,go] of btns){const b=document.createElement('button');b.textContent=l;if(go)b.className='go';b.onclick=e=>{e.stopPropagation();fn();};this.el.appendChild(b);}}
  // the nearest driving spot to a place: where the car really stops
  road(x,z){return this.h.cars().sim.nearestRoad(x,z,160);}
  call(kind,dest=null){const {P,status}=this.h;if(this.r)return 'You already have a ride.';if(P.mode!=='city')return 'Step outside first.';if(this.h.wanted())return 'Nobody stops with the police after you.';if(dest&&this.h.sim().cash(this.h.sim().me)<fare(kind,this.dist(dest)))return 'Not enough money for that ride.';
    const C=this.h.cars(),at=this.road(P.x,P.z);if(!at)return 'No street close enough. Walk to a road.';
    // a cab already coming his way (one going the other way would have to drive round the block), or one from round the corner
    let c=null;if(kind==='taxi'){let bd=75;for(const q of C.sim.cars)if(q.kind==='taxi'&&!q.goal&&!q.path){const d=Math.hypot(q.x-P.x,q.z-P.z);if(d>12&&d<bd&&(at.x-q.x)*Math.sin(q.yaw)+(at.z-q.z)*Math.cos(q.yaw)>d*.7){bd=d;c=q;}}}
    if(c)c.goal={...at};else c=C.callIn(at.x,at.z,{min:45,max:220,ride:true},kind==='taxi'?'taxi':['midsize','crossover','fullsize','suv']);if(!c)return 'No car free right now. Try again in a moment.';
    c.siren=false;c.f=1.1;c.keep=true;this.r={kind,dest,c,st:'come',t:0,from:null};if(kind==='taxi')this.h.act('wave',1.4);status(kind==='taxi'?'🚕 A cab is pulling over.':`🚙 Your Glide is on the way: ${this.look(c)}.`,3000);return '';}
  look(c){const n=(c.type||'car').replace(/^[a-z]_|_\d+$/g,'').replace(/_/g,' ');return `a ${n==='taxi'?'yellow cab':n}`;}
  dist(d){const P=this.h.P;return Math.hypot(d.x-P.x,d.z-P.z)*1.25;}
  end(say){const r=this.r;if(!r)return;const c=r.c;this.r=null;this.bar('');if(c){c.goal=null;c.there=false;c.siren=false;c.keep=false;c.f=1;}if(say)this.h.status(say,2600);}
  // held up at the lights or in a queue: another one that is closer takes it over, so a ride always comes (2026-12-26: a cab sat at a red light until it gave up)
  another(){const r=this.r,{P}=this.h,C=this.h.cars(),at=this.road(P.x,P.z);r.again=(r.again||0)+1;const c=at&&C.callIn(at.x,at.z,{min:40,max:110+r.again*30,ride:true},r.kind==='taxi'?'taxi':['midsize','crossover','fullsize','suv']);if(!c)return;const o=r.c;o.goal=null;o.there=false;o.keep=false;o.f=1;c.siren=false;c.f=1.1;c.keep=true;r.c=c;}
  cancel(){if(this.r&&this.r.st==='come')this.end('Ride cancelled.');}
  getIn(){const r=this.r,{P}=this.h;if(!r||r.st!=='wait')return;if(!r.dest)return this.ask();this.aboard(()=>this.seat());}
  // the back door on the pavement side, opened and shut behind him (boarding.js)
  back(c){const g=(x,z)=>this.h.ground(x,z),R=streetRide(c,this.h.cars(),g,true);R.gy=g;return R;}
  aboard(fn){const D=this.h.drive&&this.h.drive(),r=this.r,c=r.c;if(!D||!D.seen())return fn();const B=D.brd;if(B.busy)return;const R=this.back(c);c.hitStop=9;r.t=0;if(!B.toDoor(R,-1,s=>{if(this.r===r)B.move(R,s,inKeys(R,s,{H:B.tall(D.fig()),wheel:false}),{then:()=>{c.hazard=false;if(this.r===r){c.hitStop=0;return fn();}c.hitStop=4;B.move(R,s,outKeys(R,s,{wheel:false}),{then:()=>{c.hitStop=.6;}});}});}))fn();}   // called off while he was getting in: out again
  seat(){const r=this.r,{P}=this.h;if(!r||r.st!=='wait')return;r.st='ride';r.t=0;r.from=[P.x,P.z];r.paid=fare(r.kind,this.dist(r.dest));P.path=null;P.onArrive=null;P.act={hide:true,ride:true};
    r.far=this.h.areaOf(r.dest.x,r.dest.z)!==this.h.area();const g=r.far?null:this.road(r.dest.x,r.dest.z);if(!r.far&&!g)r.far=true;r.c.there=false;r.c.goalD=1e9;r.c.goal=g?{...g}:null;r.c.keep=true;this.h.status(`On the way to ${r.dest.name}.`,2400);}
  ask(){const r=this.r,L=this.h.places();this.h.dialog({who:'🚕 The driver',text:'Where to?',options:this.page(L,0)},op=>{if(op.p!=null)return {text:'Where to?',opts:this.page(L,op.p)};if(op.d){const d=op.d,n=fare(r.kind,this.dist(d)),S=this.h.sim();if(S.cash(S.me)<n)return {text:`That is $${n}. You do not have it on you.`,opts:this.page(L,0)};if(this.r===r){r.dest=d;this.h.later(()=>{this.h.close();this.getIn();},30);}}return {text:'Buckle up.',opts:[]};});}
  page(L,p){const N=6;return [...L.slice(p*N,p*N+N).map(d=>({label:`${d.icon||'📍'} ${d.name}, $${fare(this.r?this.r.kind:'taxi',this.dist(d))}`,d})),...(L.length>N?[{label:'More places',p:(p+1)*N<L.length?p+1:0}]:[]),{label:'Never mind',end:true}];}
  // out at the kerb; tip or skip, the fare is the same
  getOut(x,z,yaw,say,seen=false){const r=this.r,{P,nav}=this.h,S=this.h.sim();if(!r)return;S.pay(S.me,-r.paid);S.save();const n=nav().nearest(x,z,30)||[x,z];if(P.act&&P.act.ride)P.act=null;P.x=n[0];P.z=n[1];P.yaw=yaw??P.yaw;this.end(`${say||r.dest.name}. $${r.paid} paid.`);if(!seen)this.h.act('use',.8);}
  // set down where it stopped: he gets out of it and it waits for the door to shut
  setDown(x,z,yaw){const D=this.h.drive&&this.h.drive(),c=this.r.c,{P}=this.h;if(!D||!D.seen())return this.getOut(x,z,yaw);const B=D.brd,R=this.back(c),s=B.side(R,-1);if(!s)return this.getOut(x,z,yaw);this.getOut(x,z,yaw,'',true);P.x=c.x;P.z=c.z;P.yaw=c.yaw;c.hitStop=4.5;B.move(R,s,outKeys(R,s,{wheel:false}),{then:()=>{c.hitStop=.6;}});}
  stopHere(){const r=this.r;if(!this.on)return;r.paid=fare(r.kind,Math.hypot(this.h.P.x-r.from[0],this.h.P.z-r.from[1])*1.25);r.dest={...r.dest,name:'Dropped off'};r.c.goal={x:r.c.x,z:r.c.z};r.stop=true;}
  skip(){const r=this.r;if(!this.on||r.skip)return;r.skip=true;const d=r.dest;if(this.h.areaOf(d.x,d.z)!==this.h.area()){r.c.goal=null;const P=this.h.P;const pay=()=>{if(this.r===r)this.getOut(d.x,d.z,d.yaw);};
      Promise.resolve(this.h.goArea({mode:'city',x:d.x,z:d.z,yaw:d.yaw||0,label:d.name})).then(ok=>{if(P.act&&P.act.ride)P.act=null;if(ok===false){r.paid=0;const c=r.c;return this.r===r&&this.getOut(c.x,c.z,c.yaw,'The driver could not get through');}pay();},()=>{r.paid=0;this.r===r&&this.getOut(P.x,P.z,P.yaw,'The driver could not get through');});return;}
    this.h.fade(`🚕 ${d.name}`,1100,()=>{if(this.r===r)this.getOut(d.x,d.z,d.yaw);});}
  // before the camera, after the cars have moved
  update(dt){const r=this.r;if(!r)return;const {P,cars}=this.h,c=r.c;r.t+=dt;if(!cars().sim.cars.includes(c)&&!r.skip){if(r.st==='ride')return this.skip();return this.end('The car could not make it. Try again.');}
    if(r.st!=='ride'&&(P.mode!=='city'||this.h.wanted()))return this.end(this.h.wanted()?'The driver saw the police and left.':'');
    const d=Math.hypot(c.x-P.x,c.z-P.z);
    if(r.st==='come'){const near=c.v<.6&&(c.there||d<16);if(near){r.st='wait';r.t=0;c.goal={x:c.x,z:c.z};this.h.toast(r.kind==='taxi'?'The cab is here.':'Your Glide is here.',2000);}else if(r.t>(r.again||0)*28+28&&(r.again||0)<4&&d>30)this.another();else if(r.t>150)return this.end('The car got stuck in traffic. Try again.');this.bar(`${r.kind==='taxi'?'🚕 Cab':'🚙 Glide'} ${Math.round(d)} m away`,[['Cancel',()=>this.cancel()]]);return;}
    if(r.st==='wait'){if(r.t>60||d>45)return this.end('The driver could not wait any longer.');this.bar(d<14?'Your ride is here':'Your ride is waiting',[['Get in',()=>this.walkIn(),true],['Send it off',()=>this.end('')]]);return;}
    if(r.skip)return;P.x=c.x;P.z=c.z;P.yaw=c.yaw;P.path=null;if(!P.act||!P.act.ride)P.act={hide:true,ride:true};
    const L=Math.hypot(r.dest.x-c.x,r.dest.z-c.z);this.bar(`${r.dest.name} · ${Math.round(L)} m · $${r.paid}`,[['Skip ahead',()=>this.skip(),true],...(r.stop?[]:[['Stop here',()=>this.stopHere()]])]);
    if(r.far){if(r.t>14)this.skip();return;}
    if((c.there||r.stop)&&c.v<.5&&r.t>1.5){const a=c.yaw-Math.PI/2;return this.setDown(c.x+Math.sin(a)*3.2,c.z+Math.cos(a)*3.2,c.yaw);}
    if(r.t>240||(r.slow=c.v<.4?(r.slow||0)+dt:0)>50)this.skip();}
  walkIn(){const {P}=this.h,c=this.r&&this.r.c;if(!c)return;const go=()=>{if(this.r&&this.r.c===c&&this.r.st==='wait')this.getIn();};if(Math.hypot(P.x-c.x,P.z-c.z)<4||this.r.dest)return go();const a=c.yaw-Math.PI/2,x=c.x+Math.sin(a)*2,z=c.z+Math.cos(a)*2;if(!this.h.walkTo(x,z,go))go();}
  // the phone's page: what it costs to each place, nearest first
  phone(scr,head,close){const S=this.h.sim(),L=this.h.places(),e=v=>String(v).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));const draw=(msg='')=>{scr.innerHTML=head+(msg?`<div class="li"><b>${e(msg)}</b></div>`:'')+(this.r?`<div class="li"><b>${this.on?'You are on your way.':'Your car is coming.'}</b></div>`:`<div class="note">A car comes to where you stand. You have $${Math.round(S.cash(S.me)).toLocaleString()}.</div>`+L.map((d,i)=>`<div class="li" style="display:flex;align-items:center;gap:8px"><span style="flex:1"><b>${e((d.icon||'📍')+' '+d.name)}</b><small>${Math.round(this.dist(d))} m</small></span><button data-r="${i}">$${fare('glide',this.dist(d))}</button></div>`).join(''));
      scr.querySelectorAll('[data-r]').forEach(b=>b.onclick=()=>{const why=this.call('glide',L[+b.dataset.r]);if(why)draw(why);else close();});};draw();}
}
