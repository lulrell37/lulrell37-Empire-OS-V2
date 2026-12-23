// A shift at the port, worked for real (owner: "I want to actually go and do the activities. That's how all activities should work"): he clocks in at the
// time clock, is told the next job, walks to it and does it with his own hands, six jobs to a shift, then clocks out and is paid for what he did.
// The work is one of three things: stop the needle in the green (welding, the hoist, the forks, the crane), pick what the sheet asks for (parts, orders),
// or find the one that is wrong (inspection, the cold boxes). The rules are up here and pure; Shift is the player. Darts at The Anchor use the same needle.
const cl=(v,a,b)=>Math.max(a,Math.min(b,v));
export const STEPS=6,OUT={// the docks' places are out on the terminal: where he stands
  tally:{name:'The gate lane',at:[991.4,297]},lash:{name:'The stacks',at:[1003.6,331.4]},crane:{name:'Under crane 2',at:[1023.6,386]},reefer:{name:'The cold boxes',at:[1100.6,346]},moor:{name:'The bow line',at:[966,395.6]}};
export const SHIFTS={
  plant:{venue:'works',tasks:['weld','engine','parts','press','fit','inspect']},
  ware:{venue:'ware7',tasks:['pick','pack','fork','rack','load']},
  docks:{venue:'dockhall',out:true,tasks:['tally','lash','crane','reefer','moor']}};
// what each job is. at = the fixture's use (or OUT place). needle: speed (sweeps a second), width of the green, how many times
export const JOBS={
  weld:{at:'pwweld',icon:'⚡',do:'Run the weld cell',how:'Close the tips on the seam. Stop the needle in the green.',kind:'needle',v:.62,w:.17,n:3,act:'use',hit:['Clean spot weld.','Good fusion, right through.','That one will outlive the car.'],miss:['Cold weld. The robot goes back over it.','Too hot, it spat.']},
  engine:{at:'pwengine',icon:'🏗️',do:'Lower the engine in',how:'Ease it down onto the mounts. Stop the needle in the green.',kind:'needle',v:.5,w:.13,n:3,act:'use',hit:['Down a hand. Steady.','Lined up on the mounts.','Bolts are in. Lovely.'],miss:['It swung. Bring it back up.','Caught the wing. Easy.']},
  parts:{at:'pwbins',icon:'🔩',do:'Pull the parts for the next car',how:'Take exactly what the build sheet says.',kind:'pick',of:['M8 bolts','Door clips','Fuel lines','Wiper arms','Hose clamps','Brake pads','Fuses','Rubber grommets','Hinge pins'],n:4,act:'use'},
  press:{at:'pwpress',icon:'🗜️',do:'Stamp a door skin',how:'Both hands on the buttons. Drop it when the needle is in the green.',kind:'needle',v:.75,w:.18,n:2,act:'use',hit:['BOOM. A perfect door skin.','Crisp edges, no splits.'],miss:['It split at the corner. Scrap bin.','Double hit. That one is wavy.']},
  fit:{at:'pwbench',icon:'🔧',do:'Dress an engine at the bench',how:'Torque each bolt. Stop at the click, in the green.',kind:'needle',v:.68,w:.14,n:4,act:'scrub',hit:['Click.','Click. Spot on.','Click.','Click. Done up right.'],miss:['Under. Give it another pull.','Over. Back it off.']},
  inspect:{at:'pwinspect',icon:'🔍',do:'Inspect a finished car',how:'One of these is out. Tap it.',kind:'spot',n:2,act:'lookaround',rows:[['Door gap',3.5,4.5,'mm',5.9],['Paint depth',100,130,'µm',72],['Wheel torque',108,112,'Nm',86],['Headlamp drop',1,1.4,'%',2.6],['Brake travel',38,44,'mm',61],['Bonnet gap',3.4,4.4,'mm',6.2]]},
  pick:{at:'pwpick',icon:'🛒',do:'Pick an order',how:'Take exactly what is on the list.',kind:'pick',of:['Desk lamp','Trainers, 10','Coffee, 1 kg','Phone case','Rain jacket','Bike light','Dog bed','Frying pan','Headphones'],n:4,act:'use'},
  pack:{at:'pwpack',icon:'📦',do:'Pack it and tape it',how:'Run the tape. Stop the needle in the green.',kind:'needle',v:.7,w:.18,n:3,act:'use',hit:['Sealed.','Tight as a drum.','Label on. Next.'],miss:['The tape tore.','A flap is sticking up. Again.']},
  fork:{at:'pwfork',icon:'🚜',do:'Lift a pallet with the forklift',how:'Raise the forks to the rack. Stop them in the green.',kind:'needle',v:.46,w:.12,n:3,act:'use',hit:['Forks level.','In, and off the floor.','Set down without a sound.'],miss:['Too low. You nudged the beam.','Too high. Bring it down.']},
  rack:{at:'pwrack',icon:'📋',do:'Check the racking',how:'One bay is wrong. Tap it.',kind:'spot',n:2,act:'lookaround',rows:[['Bay A4 load',600,950,'kg',1480],['Bay B2 load',600,950,'kg',1610],['Aisle 3 gap',2.9,3.2,'m',1.7],['Bay C7 load',600,950,'kg',1390],['Beam level',0,3,'mm',14],['Pallet overhang',20,60,'mm',180]]},
  load:{at:'pwload',icon:'🚛',do:'Load the truck at the dock',how:'Set each pallet down gently, in the green.',kind:'needle',v:.55,w:.14,n:3,act:'use',hit:['First one on.','Snug against the wall.','Doors shut. Off it goes.'],miss:['It is crooked. Pull it back.','Bumped the wall.']},
  tally:{at:'tally',icon:'📋',do:'Check a truck in at the gate',how:'One line on the paperwork is wrong. Tap it.',kind:'spot',n:2,act:'lookaround',rows:[['Box weight',12,24,'t',38],['Seal number digits',7,7,'',5],['Axle load',6,9,'t',13.4],['Box height',2.6,2.9,'m',3.8],['Reefer set point',-20,-18,'°C',4],['Tyre pressure',7.5,8.5,'bar',4.1]]},
  lash:{at:'lash',icon:'🔗',do:'Lash a stack down',how:'Tighten the turnbuckle. Stop in the green.',kind:'needle',v:.66,w:.15,n:4,act:'scrub',hit:['Tight.','That is not moving.','Rod is in.','All four corners.'],miss:['Slack. Another turn.','Too tight, it is singing. Ease off.']},
  crane:{at:'crane',icon:'🏗️',do:'Guide a box down off the ship',how:'Hand signals to the cab. Land it in the green.',kind:'needle',v:.44,w:.11,n:3,act:'wave',hit:['Coming down nicely.','Cones are lined up.','Landed. Not a scratch.'],miss:['The wind took it. Hold.','Too fast. Up a metre.']},
  reefer:{at:'reefer',icon:'❄️',do:'Read the cold boxes',how:'One box is losing its cold. Tap it.',kind:'spot',n:2,act:'lookaround',rows:[['Fish, -20',-21,-19,'°C',-9],['Ice cream, -25',-26,-24,'°C',-15],['Bananas, 13',12.5,13.5,'°C',21],['Beef, -18',-19,-17,'°C',-6],['Flowers, 2',1.5,2.5,'°C',11],['Vaccines, 5',4.5,5.5,'°C',12]]},
  moor:{at:'moor',icon:'⚓',do:'Take up the bow line',how:'Haul with the swell. Stop in the green.',kind:'needle',v:.58,w:.15,n:3,act:'scrub',hit:['Slack is out.','Round the bollard.','Made fast.'],miss:['The swell pulled it back.','Rope burn. Get your gloves on it.']}};
// where the needle is at t: up and back, 0..1
export const needleAt=(t,v)=>{const u=(t*v)%2;return u<1?u:2-u;};
// how close a stop at n is to the green (centre c, width w): 1 dead centre, 0 outside
export const grade=(n,c,w)=>{const d=Math.abs(n-c);return d>w/2?0:1-.4*d/(w/2);};
const pickN=(a,n,rnd)=>{const p=[...a],o=[];while(o.length<n&&p.length)o.push(p.splice(Math.floor(rnd()*p.length),1)[0]);return o;};
// one job made up: what the panel shows
export function makeJob(id,rnd=Math.random){const J=JOBS[id];if(J.kind==='needle')return {id,kind:'needle',left:J.n,n:J.n,got:[],c:.25+rnd()*.5};
  if(J.kind==='pick'){const want=pickN(J.of,J.n,rnd);return {id,kind:'pick',want,all:pickN(J.of,J.of.length,rnd),took:[],wrong:0};}
  const round=()=>{const r=pickN(J.rows,4,rnd),bad=Math.floor(rnd()*4);return {bad,rows:r.map((q,i)=>{const dp=Number.isInteger(q[1])&&Number.isInteger(q[2])&&q[2]-q[1]!==1?0:q[1]===q[2]?0:1,v=i===bad?q[4]:q[1]+(q[2]-q[1])*rnd();return {name:q[0],val:(+v).toFixed(dp)+(q[3]?' '+q[3]:''),ok:q[1]===q[2]?String(q[1]):`${q[1]} to ${q[2]}`};})};};
  return {id,kind:'spot',left:J.n,n:J.n,got:[],rounds:Array.from({length:J.n},round)};}
// a shift's jobs: every kind once in a random order, then again until there are STEPS, never the same twice running
export function rota(career,rnd=Math.random){const T=SHIFTS[career].tasks,o=[];while(o.length<STEPS){const b=pickN(T,T.length,rnd);if(o.length&&b[0]===o[o.length-1])b.push(b.shift());o.push(...b);}return o.slice(0,STEPS);}
export const jobScore=j=>j.kind==='pick'?cl(1-j.wrong*.25,0,1):j.got.reduce((a,v)=>a+v,0)/Math.max(1,j.n);
export const verdict=s=>s>.85?'Perfect work.':s>.6?'Good work.':s>.35?'It will do.':'The foreman had to do that one again.';
// darts: how far out the needle was, twice over (across, then up and down)
export const dart=(dx,dy)=>{const r=Math.hypot(dx,dy)*2.1;return r<.05?50:r<.12?25:r<.95?Math.max(1,Math.round(20-r*17))*(r>.52&&r<.6?3:1):0;};

const CSS=`#shift{position:fixed;left:0;right:0;bottom:calc(92px + env(safe-area-inset-bottom));display:none;flex-direction:column;align-items:center;gap:8px;z-index:31;pointer-events:none;font:600 14px system-ui,sans-serif;color:#fff}
#shift .p{pointer-events:auto;background:rgba(12,18,26,.86);border-radius:16px;padding:12px 14px;width:min(380px,88vw);box-sizing:border-box;user-select:none;-webkit-user-select:none}#shift b{font-size:16px}#shift .h{opacity:.85;font-weight:500;margin:3px 0 9px}#shift .m{min-height:19px;margin-top:8px;color:#ffe08a}
#shift .bar{position:relative;height:26px;border-radius:13px;background:linear-gradient(90deg,#6d2a24,#7a5a20 30%,#7a5a20 70%,#6d2a24);overflow:hidden}#shift .bar u{position:absolute;top:0;bottom:0;background:#28b463}#shift .bar u:nth-child(2){background:#7bed9f}#shift .bar s{position:absolute;top:-2px;bottom:-2px;width:5px;margin-left:-2px;background:#fff;border-radius:3px;box-shadow:0 0 6px #000}
#shift button{border:0;border-radius:12px;background:#2a3848;color:#fff;font:650 14px system-ui;padding:11px 10px;touch-action:manipulation}#shift .go{background:#1f8f4a;width:100%;font-size:17px;margin-top:10px;padding:14px;touch-action:none}#shift .g{display:grid;grid-template-columns:1fr 1fr 1fr;gap:6px}#shift .r{display:grid;gap:6px}#shift .r button{display:flex;justify-content:space-between;text-align:left}#shift .r i{font-style:normal;opacity:.65;font-weight:500}#shift .on{background:#1f8f4a}#shift .bad{background:#a03326}#shift .x{float:right;padding:4px 9px;background:none;opacity:.7}
#shiftbar{position:fixed;left:50%;transform:translateX(-50%);top:calc(58px + env(safe-area-inset-top));z-index:24;display:none;gap:6px;align-items:center;background:rgba(12,18,26,.8);color:#fff;border-radius:14px;padding:6px 8px 6px 13px;font:600 13px system-ui,sans-serif;max-width:92vw;white-space:nowrap}#shiftbar span{overflow:hidden;text-overflow:ellipsis}#shiftbar button{border:0;border-radius:10px;background:#1f8f4a;color:#fff;font:700 13px system-ui;padding:8px 11px}`;
// h: {P, act(name,s), walk(x,z,f), status, toast, sim(), life, addHours(h), venue() -> {id,uses}|null, useOf(key) -> the nearest fixture, area(), fade(text,ms,then), sound(kind), leave()}
export class Shift{
  constructor(h){this.h=h;this.on=false;this.job=null;this.t=0;}
  ui(){if(this.el)return;const st=document.createElement('style');st.textContent=CSS;document.head.appendChild(st);this.el=document.createElement('div');this.el.id='shift';this.top=document.createElement('div');this.top.id='shiftbar';document.body.append(this.el,this.top);
    this.key=ev=>{if(!this.job||/INPUT|TEXTAREA/.test((ev.target||{}).tagName||''))return;if(ev.code==='Space'||ev.code==='Enter'){if(!ev.repeat)this.press();}else if(ev.code==='Escape')this.shut();else return;ev.preventDefault();ev.stopPropagation();};addEventListener('keydown',this.key,true);}
  get next(){return this.on?this.list[this.i]:null;}
  get left(){return this.on?this.list.length-this.i:0;}
  // the clock: may he start? (sim.js decides: hours, once a day, jail, mood)
  start(career){const S=this.h.sim(),c=S.canWork(this.h.hour());if(!c.ok)return c;this.ui();this.on=true;this.career=career;this.who=S.me;this.list=rota(career);this.i=0;this.score=[];this.bar();return {ok:true,text:`You're on the clock. First job: ${this.say()}`};}
  say(){const J=JOBS[this.next];return `${J.do.toLowerCase()}${OUT[J.at]?` (${OUT[J.at].name.toLowerCase()}, out on the terminal)`:''}.`;}
  bar(){if(!this.top)return;if(!this.on){this.top.style.display='none';return;}const J=this.next&&JOBS[this.next];this.top.style.display=this.job?'none':'flex';this.top.innerHTML=`<span>${J?`${J.icon} ${this.i+1}/${this.list.length} · ${J.do}`:'🕐 All done. Clock out.'}</span><button>${J?'Go there':'Go to the clock'}</button>`;this.top.querySelector('button').onclick=ev=>{ev.stopPropagation();this.go();};}
  // is this fixture (or place outside) the one the next job is at?
  wants(key){return !!this.next&&JOBS[this.next].at===key;}
  // walk him to it; from the wrong side of a door, take him through it first
  go(){const J=this.next&&JOBS[this.next],h=this.h,home=SHIFTS[this.career].venue,out=J&&OUT[J.at];if(h.busy())return;
    if(out){if(h.venue())return h.leave(()=>this.go());return void(h.walk(out.at[0],out.at[1],()=>this.open())||h.status('No way there from here.'));}
    if(!h.venue()||h.venue().id!==home)return h.enter(home,()=>this.go());const u=h.useOf(J?J.at:'pwclock');if(!u)return;h.walk(u.go[0],u.go[1],()=>J?this.open(u):h.clock(u));}
  open(u){if(!this.next||this.job)return;const J=JOBS[this.next],h=this.h;if(u)h.P.yaw=Math.atan2(u.x-h.P.x,u.z-h.P.z);this.job=makeJob(this.next);this.t=0;this.msg='';this.wait=0;h.act(J.act,1.6);this.bar();this.draw();}
  darts(done){this.ui();this.job={kind:'darts',n:3,left:3,got:[],pts:[],x:null,c:.5};this.dartsDone=done;this.t=0;this.msg='';this.wait=0;this.draw();}
  shut(){this.job=null;if(this.el)this.el.style.display='none';this.bar();}
  draw(){const j=this.job,e=this.el;if(!j){e.style.display='none';return;}const J=j.kind==='darts'?{icon:'🎯',do:'Darts, three to throw',how:j.x==null?'Steady across: stop in the middle.':'Now the height: stop in the middle.',w:.08}:JOBS[j.id];e.style.display='flex';const w=J.w||0,pc=v=>(v*100).toFixed(1)+'%';
    const body=j.kind==='needle'||j.kind==='darts'?`<div class="bar"><u style="left:${pc(j.c-w/2)};width:${pc(w)}"></u><u style="left:${pc(j.c-w/8)};width:${pc(w/4)}"></u><s></s></div><button class="go">${j.kind==='darts'?(j.x==null?'AIM':'THROW'):'NOW'}</button>`
      :j.kind==='pick'?`<div class="h">📝 ${j.want.map(q=>(j.took.includes(q)?'✅ ':'')+q).join(' · ')}</div><div class="g">${j.all.map((q,i)=>`<button data-i="${i}" class="${j.took.includes(q)?'on':''}">${q}</button>`).join('')}</div>`
      :`<div class="r">${j.rounds[j.n-j.left]?j.rounds[j.n-j.left].rows.map((q,i)=>`<button data-i="${i}"><span>${q.name} <i>should be ${q.ok}</i></span><span>${q.val}</span></button>`).join(''):''}</div>`;
    e.innerHTML=`<div class="p"><button class="x" aria-label="Step back">✕</button><b>${J.icon} ${J.do}</b><div class="h">${J.how}${j.n>1&&j.kind!=='pick'?` ${j.n-j.left+(j.left?1:0)} of ${j.n}.`:''}</div>${body}<div class="m">${this.msg||''}</div></div>`;
    const q=s=>e.querySelector(s),stop=f=>ev=>{ev.preventDefault();ev.stopPropagation();f(ev);};q('.x').onclick=stop(()=>this.shut());if(q('.go'))q('.go').addEventListener('pointerdown',stop(()=>this.press()));for(const b of e.querySelectorAll('[data-i]'))b.onclick=stop(()=>this.tap(+b.dataset.i));}
  press(){const j=this.job;if(!j||this.wait>0)return;if(j.kind==='darts')return this.throwIt();if(j.kind!=='needle')return;const J=JOBS[j.id],n=needleAt(this.t,J.v*this.pace()),g=grade(n,j.c,J.w),k=j.n-j.left,L=g?J.hit:J.miss;j.got.push(g);j.left--;j.c=.2+Math.random()*.6;this.msg=(g?'✅ ':'✖ ')+L[k%L.length];this.h.sound(g?'hit':'miss');this.h.act(g?J.act:'annoyed',1.2);this.wait=.55;this.draw();if(!j.left)this.end();}
  // a practised hand gets a slower needle
  pace(){return 1-.035*Math.min(10,this.h.skill(this.career)||0);}
  throwIt(){const j=this.job,n=needleAt(this.t,.9*(1-.03*Math.min(10,this.h.skill('fitness')||0)))-.5;if(j.x==null){j.x=n;this.t=Math.random()*2;this.draw();return;}const s=dart(j.x,n);j.pts.push(s);j.left--;j.x=null;this.h.sound(s?'hit':'miss');this.h.act('use',.9);this.msg=s===50?'🎯 BULLSEYE! 50.':s?`${s}. ${j.pts.reduce((a,b)=>a+b,0)} so far.`:'Off the board. The wall felt that.';this.wait=.6;this.draw();
    if(!j.left){const tot=j.pts.reduce((a,b)=>a+b,0),f=this.dartsDone;this.h.later(()=>{this.shut();f&&f(tot);},1500);}}
  tap(i){const j=this.job;if(!j||this.wait>0)return;const J=JOBS[j.id];
    if(j.kind==='pick'){const q=j.all[i];if(j.took.includes(q))return;if(j.want.includes(q)){j.took.push(q);this.msg='';this.h.sound('hit');this.h.act(J.act,.9);}else{j.wrong++;this.msg=`✖ ${q} is not on it.`;this.h.sound('miss');}this.draw();if(j.took.length===j.want.length)this.end();return;}
    const r=j.rounds[j.n-j.left],ok=i===r.bad;j.got.push(ok?1:0);j.left--;this.msg=ok?`✅ That's it: ${r.rows[r.bad].name.toLowerCase()}.`:`✖ It was ${r.rows[r.bad].name.toLowerCase()}, at ${r.rows[r.bad].val}.`;this.h.sound(ok?'hit':'miss');this.wait=.3;if(!j.left){this.end();const e=this.el.querySelectorAll('[data-i]');for(const b of e)b.disabled=true;const m=this.el.querySelector('.m');if(m)m.textContent=this.msg;}else this.draw();}
  end(){const j=this.job,s=jobScore(j);this.score.push(s);this.i++;const h=this.h;h.life.fill({energy:-4,hunger:-4,fun:s>.6?1:-1},'work');h.addHours(1.15);j.over=true;
    h.later(()=>{if(this.job===j)this.shut();if(!this.on)return;h.status(`${verdict(s)} ${this.next?'Next: '+this.say():'That is the shift. Clock out to get paid.'}`,3600);},1300);}
  // out: paid for the jobs done
  finish(){const done=this.score.length,S=this.h.sim(),avg=done?this.score.reduce((a,b)=>a+b,0)/done:0;this.on=false;this.shut();if(!done)return {ok:false,text:'You clocked out without doing a job. No pay for that.'};return S.work(this.h.hour(),this.who,{part:done/STEPS,score:avg});}
  update(dt){if(!this.on&&!this.job)return;this.t+=dt;if(this.wait>0)this.wait-=dt;if(this.on&&this.h.sim().me!==this.who){this.on=false;this.shut();return;}
    const j=this.job;if(!j||j.kind!=='needle'&&j.kind!=='darts')return;if(this.h.P.path){this.shut();return;}const s=this.el.querySelector('.bar s');if(s&&!(this.wait>0))s.style.left=(needleAt(this.t,j.kind==='darts'?.9*(1-.03*Math.min(10,this.h.skill('fitness')||0)):JOBS[j.id].v*this.pace())*100).toFixed(2)+'%';}
}
