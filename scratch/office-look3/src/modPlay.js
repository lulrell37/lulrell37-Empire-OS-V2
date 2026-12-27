// Inside a mod shop (owner, 2026-12-27: "add the mod shops around the map. once you do remove the self repair feature"). He drives at the open bay and is waved in on to the lift; the panel shows
// what can be done, each choice is on the car at once to look at, and is paid for when it is fitted. The numbers are mods.js, where the shops stand modPlan.js, how the car wears it drive.js trim().
import {SHOPS,BAY,spot,local} from './modPlan.js';import {UP,COLORS,FINISH,RIMS,GLOW,TINT,HORN,BIKE_NO,clean,price} from './mods.js';import {repairCost} from './crashCore.js';import {CARS} from './sim.js';import {ctxOf,honk,carClick} from './horns.js';
const usd=n=>'$'+Math.round(n).toLocaleString('en-US'),wrap=a=>Math.atan2(Math.sin(a),Math.cos(a)),ease=t=>t*t*(3-2*t);
const CSS=`#mod{position:fixed;left:50%;bottom:calc(14px + env(safe-area-inset-bottom));transform:translateX(-50%);z-index:34;display:none;flex-direction:column;gap:10px;width:min(620px,calc(100vw - 20px));box-sizing:border-box;padding:12px 14px;border-radius:18px;background:rgba(9,11,16,.86);border:1px solid rgba(255,255,255,.14);color:#fff;font:600 13px system-ui,-apple-system,sans-serif;touch-action:manipulation;user-select:none}
#mod .h{display:flex;justify-content:space-between;gap:12px;align-items:baseline}#mod .h b{font-size:15px}#mod .h span{color:#b9c3d0;text-align:right}#mod .r{display:flex;gap:7px;overflow-x:auto;padding-bottom:3px;scrollbar-width:none}#mod .r::-webkit-scrollbar{display:none}
#mod button{flex:none;border:1px solid rgba(255,255,255,.2);background:rgba(255,255,255,.07);color:#fff;font:600 13px system-ui,-apple-system,sans-serif;padding:10px 12px;border-radius:12px;min-height:42px}#mod button.on{border-color:#f2c94c;background:rgba(242,201,76,.18)}#mod button small{display:block;font-weight:600;font-size:11px;color:#aeb8c6}#mod button.s{padding:0;width:42px}#mod button.s i{display:block;width:28px;height:28px;border-radius:50%;margin:auto;border:1px solid rgba(255,255,255,.3)}
#mod button.go{background:#f2c94c;border-color:#f2c94c;color:#111;margin-left:auto}#mod button.go small{color:#4c3d05}#mod button:disabled{opacity:.45}#mod .f{display:flex;gap:8px;align-items:center}#mod .n{color:#d5dbe3;font-weight:500;flex:1}
@media (min-aspect-ratio:5/4){#mod{left:auto;right:calc(12px + env(safe-area-inset-right));bottom:12px;transform:none;width:min(360px,44vw);max-height:calc(100vh - 24px);overflow-y:auto;gap:8px;padding:10px 12px}#mod .r:not(.c){flex-wrap:wrap}}
body.modding :is(#drivePad,#hhbar,#queue,#hint,#levels){display:none!important}`;
const CATS=[['fix','🔧','Repair'],['paint','🎨','Paint'],['rims','⭕','Wheels'],['tint','🕶️','Windows'],['glow','💡','Underglow'],...Object.entries(UP).map(([k,u])=>[k,u.icon,u.name]),['horn','📯','Horn']];
export class ModPlay{
  // h: {P, cam, drive(), sim(), who(), area(), patrol(), status, burst(x,y,z,v), act, hour()}
  constructor(h){this.h=h;this.s=null;this.t=0;this.away=null;const st=document.createElement('style');st.textContent=CSS;document.head.appendChild(st);const e=this.el=document.createElement('div');e.id='mod';document.body.appendChild(e);
    for(const k of ['pointerdown','mousedown','touchstart','wheel'])e.addEventListener(k,q=>q.stopPropagation(),{passive:true});e.addEventListener('click',q=>{q.stopPropagation();const b=q.target.closest('button');if(b&&!b.disabled)this.tap(b.dataset.k,b.dataset.v);});
    addEventListener('keydown',q=>{if(!this.s)return;if(q.code==='Escape')this.leave();if(/^(Key[WASDE]|Arrow|Space|Escape)/.test(q.code)){q.preventDefault();q.stopImmediatePropagation();}},true);}
  get plan(){return {SHOPS,BAY,spot};}
  get on(){return !!this.s;}
  rec(){const D=this.h.drive(),S=this.h.sim();return S&&S.car(D.owner||D.who)||null;}
  priceOf(){return (CARS[(this.rec()||{}).model]||{}).price||14000;}
  name(){return (CARS[(this.rec()||{}).model]||{}).name||'Your car';}
  // waved in: a slow car at the end of the apron with its nose at the bay
  update(dt){const h=this.h,D=h.drive();if(this.s)return this.run(dt);if(!D||!D.driving||!D.car||h.P.mode!=='city'||D.crossing){return;}
    const c=D.car,a=h.area();for(const s of SHOPS){if(s.area!==a)continue;const [x,z]=local(s,c.x,c.z);if(this.away===s.id){if(Math.hypot(x-BAY.x,z-BAY.front)>12.5)this.away=null;continue;}
      if(z>BAY.lift+1&&z<BAY.apron&&Math.abs(x-BAY.x)<2.1&&Math.abs(c.v)<9&&Math.cos(wrap(c.yaw-s.yaw-Math.PI))>.8){this.start(s);return;}}}
  start(s){const D=this.h.drive(),c=D.car;D.path=null;D.keys={};D.pad={throttle:0,steer:0};this.s=s;this.mode='in';this.t=0;const [x,z]=local(s,c.x,c.z);this.from=[x,z,c.yaw];this.len=Math.max(1.6,Math.abs(z-BAY.lift)/3.4);this.cat=null;this.try=null;document.body.classList.add('modding');this.camWas=[this.h.cam.dist,this.h.cam.pitch];this.h.status(`${s.name}. “${s.hi}”`,3200);
    const p=this.h.patrol&&this.h.patrol();this.hunted=!!(p&&p.law&&p.law.stars);}
  at(x,z,yaw){const D=this.h.drive(),P=this.h.P,[X,Z]=spot(this.s,x,z);Object.assign(D.car,{x:X,z:Z,yaw:wrap(yaw),v:0});P.x=X;P.z=Z;P.yaw=D.car.yaw;P.path=null;}
  run(dt){const D=this.h.drive();if(!D.driving||!D.car)return this.close();this.t+=dt;const s=this.s,[x,z,y]=this.from,front=s.yaw+Math.PI,cam=this.h.cam;
    if(this.mode==='in'||this.mode==='out'){const u=ease(Math.min(1,this.t/this.len)),k=this.mode==='in'?BAY.lift:BAY.out;this.at(x+(BAY.x-x)*Math.min(1,u*1.6),z+(k-z)*u,y+wrap(front-y)*Math.min(1,u*2));D.car.v=0;if(D.ctl)D.ctl.brake=u>.8?1:0;
      if(this.t>=this.len){if(this.mode==='out')return this.close();this.mode='shop';this.view(1);this.draw();}}
    else this.at(BAY.x,BAY.lift,front);
    if(this.work){this.work.t-=dt;this.work.n-=dt;if(this.work.n<=0){this.work.n=.16+Math.random()*.22;const a=Math.random()<.5?-1:1,[X,Z]=spot(s,BAY.x+a*1.05,BAY.lift+(Math.random()-.5)*3.4);if(this.work.sparks)this.h.burst(X,s.y+.5+Math.random()*.4,Z,3);this.noise(this.work.sparks);}if(this.work.t<=0){const f=this.work.f;this.work=null;f();this.draw();}}
    if(this.turn&&!(D.held>0)){const g=wrap(this.turn[0]-cam.yaw);cam.yaw+=g*Math.min(1,dt*3);cam.pitch+=(this.turn[1]-cam.pitch)*Math.min(1,dt*3);cam.dist+=(this.turn[2]-cam.dist)*Math.min(1,dt*3);if(Math.abs(g)<.01&&Math.abs(cam.dist-this.turn[2])<.03)this.turn=null;}}
  // where he looks from: the open side of the bay, three-quarters on; the wheels lower, the back for the glow
  view(k){const y=this.s.yaw;this.turn=[[y+.62,.2,5.6],[y+.62,.24,6.2],[y+.34,.09,5.2]][k]||null;}
  noise(metal){const c=ctxOf();if(!c||c.state!=='running')return;const t=c.currentTime,g=c.createGain(),o=c.createOscillator();g.connect(c.destination);
    if(metal){o.type='square';o.frequency.setValueAtTime(1500+Math.random()*900,t);o.frequency.exponentialRampToValueAtTime(420,t+.07);g.gain.setValueAtTime(.05,t);g.gain.exponentialRampToValueAtTime(.0006,t+.1);o.connect(g);o.start(t);o.stop(t+.11);}
    else{const n=c.sampleRate*.16|0,b=c.createBuffer(1,n,c.sampleRate),d=b.getChannelData(0);for(let i=0;i<n;i++)d[i]=(Math.random()*2-1)*Math.sin(i/n*Math.PI);const q=c.createBufferSource(),f=c.createBiquadFilter();f.type='highpass';f.frequency.value=3200;q.buffer=b;q.connect(f);f.connect(g);g.gain.value=.05;q.start(t);}}
  dmg(){const D=this.h.drive();return D.damage(D.owner||D.who);}
  bill(k,v){if(k==='fix')return repairCost(this.dmg(),this.priceOf());const r=this.rec(),m=clean(r&&r.mods);if(k==='paint'){const q=this.try||{};return (q.color&&q.color!==r.color)||(q.finish&&q.finish!==(m.finish||'gloss'))?price('paint',q.finish||m.finish,this.priceOf()):0;}
    const cur=m[k]??(UP[k]||k==='tint'||k==='horn'?0:null);return String(v)===String(cur??'')||v==null&&cur==null?0:price(k,v,this.priceOf());}
  // the car as it would be, drawn at once; nothing is saved until it is paid for
  show(){const D=this.h.drive(),r=this.rec();if(!r)return;const q=this.try||{},m={...clean(r.mods),...(q.mods||{})};if(q.finish)m.finish=q.finish;D.preview(q.color||q.mods||q.finish?{color:q.color||r.color,mods:clean(m)}:null);}
  tap(k,v){if(!this.s||this.mode!=='shop'||this.work)return;if(k==='leave')return this.leave();if(k==='cat'){this.cat=v;this.try=null;this.note='';this.show();this.view(v==='rims'||v==='ride'?2:v==='paint'||v==='glow'?1:0);return this.draw();}
    if(k==='buy')return this.buy();if(k==='color'||k==='finish'){this.try={...(this.try||{}),[k]:v};}else{const val=UP[k]||k==='tint'||k==='horn'?+v:v||null;this.try={mods:{[k]:val},k,v:val};if(k==='horn')honk(0,{long:true,pitch:HORN[val][1]});}
    carClick&&carClick();this.note='';this.show();this.draw();}
  cost(){return this.cat==='fix'?this.bill('fix'):this.cat==='paint'?this.bill('paint'):this.try&&this.try.k?this.bill(this.try.k,this.try.v):0;}
  buy(){const S=this.h.sim(),D=this.h.drive(),who=D.owner||D.who,n=this.cost(),r=this.rec();if(!n||!r)return;const how=S.charge(who,n,this.cat==='fix'?'car repair':'car parts');if(!how){this.note=`That is ${usd(n)}. You have ${usd(Math.max(0,S.cash(who)))} and no room on the card.`;return this.draw();}
    const card=how==='card'?' The rest went on your card.':'',fix=this.cat==='fix',paint=this.cat==='paint',q=this.try||{};this.note='';
    this.work={t:fix?3.2:paint?2.4:1.6,n:0,sparks:!paint&&this.cat!=='tint',f:()=>{if(fix){D.setDamage(null,who);this.note='Straight as the day it was built.'+card;}
      else{const m={...clean(r.mods),...(q.mods||{})};if(q.finish)m.finish=q.finish;if(q.color)r.color=q.color;r.mods=clean(m);D.spec=null;this.note=(paint?'Fresh paint.':'Fitted.')+card;if(paint)this.shake();}this.try=null;this.show();S.save();}};
    S.save();this.draw();}
  // another colour: what they were told to look for is gone, unless they are sat on his bumper
  shake(){const p=this.h.patrol&&this.h.patrol();if(!p||!p.law)return;const L=p.law;if(L.known)delete L.known.car;const r=this.rec();if(r&&r.hot&&r.hot.tracker!=='live'&&L.stars||!(r&&r.hot)&&L.stars){if(L.mode==='chase'){this.note+=' They saw you pull in, though.';return;}L.lose();if(p.clear)p.clear();this.note+=' Nobody is looking for this car now.';}}
  draw(){const e=this.el;if(!this.s||this.mode!=='shop'){e.style.display='none';this.slide(false);return;}const r=this.rec()||{},m=clean(r.mods),bike=!!this.h.drive().bikeNow(),d=this.dmg(),fix=repairCost(d,this.priceOf()),S=this.h.sim(),D=this.h.drive();if(!this.cat)this.cat=fix?'fix':'paint';
    const cats=CATS.filter(([k])=>!(bike&&BIKE_NO.has(k))),q=this.try||{},b=(k,v,label,on,small='')=>`<button data-k="${k}" data-v="${v??''}" class="${on?'on':''}">${label}${small?`<small>${small}</small>`:''}</button>`,sw=(k,v,c,name,on)=>`<button class="s ${on?'on':''}" data-k="${k}" data-v="${v??''}" title="${name}" aria-label="${name}"><i style="background:${c||'linear-gradient(135deg,#777 45%,#222 55%)'}"></i></button>`;
    const c=this.cat,have=k=>q.k===k?q.v:m[k]??(UP[k]||k==='tint'||k==='horn'?0:null);let rows='';
    if(c==='fix')rows=`<div class="n">${fix?`Condition ${Math.round(d.hp)}%. Panels, lights, engine, all of it.`:'Nothing wrong with it.'}</div>`;
    else if(c==='paint')rows=`<div class="r">${COLORS.map(([n,h])=>sw('color',h,h,n,(q.color||r.color)===h)).join('')}</div><div class="r">${Object.entries(FINISH).map(([k,[n]])=>b('finish',k,n,(q.finish||m.finish||'gloss')===k)).join('')}</div>`;
    else if(c==='rims'||c==='glow')rows=`<div class="r">${(c==='rims'?RIMS:GLOW).map(([n,h])=>sw(c,h,h,n,have(c)===h)).join('')}</div>`;
    else if(c==='tint'||c==='horn')rows=`<div class="r">${(c==='tint'?TINT:HORN.map(h=>h[0])).map((n,i)=>b(c,i,n,have(c)===i,this.bill(c,i)?usd(price(c,i,this.priceOf())):'')).join('')}</div>`;
    else rows=`<div class="r">${UP[c].steps.map((n,i)=>b(c,i,n,have(c)===i,i===(m[c]||0)?'on it now':usd(price(c,i,this.priceOf())||0))).join('')}</div><div class="n">${UP[c].name}: ${UP[c].say}.</div>`;
    const n=this.cost();e.innerHTML=`<div class="h"><b>${this.s.name}</b><span>${this.name()} · ${usd(Math.max(0,S.cash(D.owner||D.who)))}</span></div><div class="r c">${cats.map(([k,i,n])=>b('cat',k,`${i} ${n}`,c===k,k==='fix'&&fix?usd(fix):'')).join('')}</div>${rows}<div class="f"><button data-k="leave">Drive out</button><div class="n">${this.work?'Working on it…':this.note||''}</div><button class="go" data-k="buy" ${n&&!this.work?'':'disabled'}>${c==='fix'?'Repair it':c==='paint'?'Paint it':'Fit it'}<small>${n?usd(n):'\u00a0'}</small></button></div>`;
    e.style.display='flex';const on=e.querySelector('.c .on');if(on&&on.scrollIntoView)on.scrollIntoView({block:'nearest',inline:'center'});this.slide(true);}
  // the picture slides over so the car stands clear of the panel: to its left on a wide screen, above it on a tall one
  slide(on){const c=this.h.camera&&this.h.camera();if(!c||!c.setViewOffset)return;const w=innerWidth,h=innerHeight,r=on?this.el.getBoundingClientRect():null,k=!r||!r.width?'':w/h>=1.25?`${Math.round((w-r.left)/2)},0`:`0,${Math.round((h-r.top)/2)}`;if(k===this.slid)return;this.slid=k;if(!k)c.clearViewOffset();else{const [x,y]=k.split(',').map(Number);c.setViewOffset(w,h,x,y,w,h);}}
  leave(){if(!this.s||this.mode!=='shop'||this.work)return;this.try=null;this.show();const c=this.h.drive().car,[x,z]=local(this.s,c.x,c.z);this.from=[x,z,c.yaw];this.mode='out';this.t=0;this.len=4;this.turn=null;this.draw();}
  close(){if(!this.s)return;this.away=this.s.id;const D=this.h.drive();if(D.preview)D.preview(null);this.s=null;this.work=null;this.turn=null;this.try=null;this.el.style.display='none';this.slide(false);document.body.classList.remove('modding');if(D.driving){D.spec=null;D.save&&D.save();D.seat&&D.seat();}}
  blips(){const a=this.h.area();return SHOPS.filter(s=>s.area===a).map(s=>{const [x,z]=spot(s,BAY.x,BAY.apron);return {x,z,icon:'🔧',color:'#f2c94c'};});}
}
