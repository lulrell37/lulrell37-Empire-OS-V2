// Everything in his car he can work himself (owner, 2026-12-23: "i want to be able to control all functions of car, including start stop
// etc"): engine, the P R N D selector, the hand brake, headlights (low, high), indicators, hazards, horn, cruise, locks, doors, hood and
// the view. Big buttons round the dash on a phone, a key each on a computer. drive.js asks it what the pedals really do (pedals()).
import * as THREE from 'three';
import {setCar,carLocked} from './locks.js';
import {honk,engineSound,carClick} from './horns.js';
const I=(d,o='')=>`<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" ${o}>${d}</svg>`;
const IC={engine:I('<path d="M12 3v8"/><path d="M6.6 6.6a8 8 0 1 0 10.8 0"/>'),hand:I('<circle cx="12" cy="12" r="6"/><path d="M3.5 6.5a10 10 0 0 0 0 11M20.5 6.5a10 10 0 0 1 0 11"/><path d="M12 9v3.5M12 15h.01"/>'),
  lights:I('<path d="M13 5.5c5 0 8 2.6 8 6.500s-3 6.500-8 6.500c-1.600-4-1.600-9 0-13z"/><path d="M9 7 3 8.500M8.600 11 3 12M8.600 14.500 3 16"/>'),left:I('<path d="M11 5 4 12l7 7v-4h9V9h-9z" fill="currentColor"/>'),right:I('<path d="m13 5 7 7-7 7v-4H4V9h9z" fill="currentColor"/>'),
  haz:I('<path d="M12 3.500 2.500 20h19z"/><path d="M12 9.500 7.700 17h8.600z"/>'),horn:I('<path d="M4 10v4h3l8 4.500v-13L7 10z"/><path d="M18.500 9.500a4 4 0 0 1 0 5"/>'),cruise:I('<path d="M4.500 17a8.500 8.500 0 1 1 15 0"/><path d="m12 13 3.500-4"/>'),
  doors:I('<path d="M5 20V9l6-5h8v16z"/><path d="M5 11h14M15 14.500h2"/>'),hood:I('<path d="M3 17h18v-3l-4-1.500H3z"/><path d="M8 12.500 17 5"/>'),lock:I('<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>'),view:I('<path d="M2.500 12S6 5.500 12 5.500 21.500 12 21.500 12 18 18.500 12 18.500 2.500 12 2.500 12z"/><circle cx="12" cy="12" r="2.800"/>')};
const FN=[['engine','Engine','E'],['hand','Hand brake','Space'],['lights','Lights','L'],['left','Left','Z'],['haz','Hazards','X'],['right','Right','C'],['horn','Horn','H'],['cruise','Cruise','N'],['doors','Doors','J'],['hood','Hood','G'],['lock','Lock','K'],['view','View','V']];
const KEYS={e:'engine',l:'lights',z:'left',x:'haz',c:'right',h:'horn',n:'cruise',j:'doors',g:'hood',k:'lock',v:'view',r:'rev'};
export const VIEWS=[{name:'Chase view',pitch:.19,dist:8.8},{name:'Close view',pitch:.145,dist:6.4},{name:'Hood view',pitch:.02,dist:8.8,hood:true}];
const CSS=`#drivePad{position:fixed;left:max(10px,env(safe-area-inset-left));right:max(10px,env(safe-area-inset-right));bottom:max(10px,env(safe-area-inset-bottom));display:none;justify-content:space-between;align-items:flex-end;gap:10px;z-index:31;pointer-events:none;-webkit-user-select:none;user-select:none}
#drivePad .g{display:flex;gap:10px;pointer-events:auto;align-items:flex-end;flex:none}#drivePad button{touch-action:none;-webkit-touch-callout:none}
#drivePad .st button{width:72px;height:72px;border-radius:24px;font-size:26px;padding:0;background:rgba(12,16,24,.66);backdrop-filter:blur(8px);-webkit-backdrop-filter:blur(8px)}
#drivePad .pd button{width:66px;border-radius:16px;font:800 11.5px/1 system-ui;letter-spacing:.08em;padding:0 0 9px;display:flex;align-items:flex-end;justify-content:center;color:#fff;box-shadow:inset 0 0 0 1px rgba(255,255,255,.12),0 6px 16px rgba(0,0,0,.4)}
#drivePad .pd [data-t="-1"]{height:78px;background:repeating-linear-gradient(180deg,rgba(255,255,255,.13) 0 3px,transparent 3px 11px),rgba(128,34,34,.82)}#drivePad .pd [data-t="1"]{height:112px;background:repeating-linear-gradient(180deg,rgba(255,255,255,.13) 0 3px,transparent 3px 11px),rgba(26,96,58,.84)}
#drivePad .mid{display:flex;flex-direction:column;align-items:center;gap:7px;min-width:0;pointer-events:none}
/* everything else he can work: a block of buttons down the left edge, clear of the road */
#drivePad .fn{position:fixed;left:max(10px,env(safe-area-inset-left));bottom:calc(max(10px,env(safe-area-inset-bottom)) + 82px);display:grid;grid-auto-flow:column;grid-template-rows:repeat(auto-fill,44px);height:min(270px,calc(100vh - 212px));align-content:end;gap:5px;pointer-events:auto}#drivePad .fn button{width:44px;height:44px;padding:0;border-radius:13px;display:flex;align-items:center;justify-content:center;color:#cfd8e4;background:rgba(12,16,24,.72);backdrop-filter:blur(8px);-webkit-backdrop-filter:blur(8px)}
#drivePad .fn button.on{color:#ffe08a;border-color:rgba(242,201,76,.8);background:rgba(72,54,10,.82)}#drivePad .fn .grn.on{color:#7dffae;border-color:rgba(90,230,140,.7);background:rgba(10,58,32,.82)}#drivePad .fn .red.on{color:#ff9d92;border-color:rgba(255,110,95,.8);background:rgba(84,16,12,.84)}#drivePad .fn .blu.on{color:#a9ccff;border-color:rgba(110,160,255,.85);background:rgba(16,34,84,.84)}
#drivePad .dash{display:flex;align-items:center;gap:12px;pointer-events:auto;padding:5px 8px 5px 14px;border-radius:18px;background:rgba(8,11,17,.86);border:1px solid rgba(255,255,255,.13);box-shadow:0 8px 24px rgba(0,0,0,.45)}
#driveSpd{font:800 25px/1 system-ui;font-variant-numeric:tabular-nums;color:#fff;min-width:88px;text-align:right;white-space:nowrap}#driveSpd small{font:700 11px/1 system-ui;color:#93a1b4;margin-left:4px}
#drivePad .gr{display:flex;gap:3px}#drivePad .gr button{width:36px;height:38px;padding:0;border-radius:10px;font:800 16px/1 system-ui;color:#8290a3;background:rgba(255,255,255,.05);border-color:transparent}#drivePad .gr button.on{color:#10131a;background:linear-gradient(#ffdc78,#d4a017)}
#drivePad .hp{font:700 11px/1.35 system-ui;color:#93a1b4;white-space:nowrap;text-align:left}#drivePad .hp b{display:block;font-size:14px;color:#8fe3ad}#drivePad .hp.mid b{color:#ffd166}#drivePad .hp.low b{color:#ff8a7c}
@media (max-width:760px){#drivePad .st button{width:60px;height:64px}#drivePad .pd button{width:58px}#drivePad .dash{gap:8px;padding-left:10px}#driveSpd{font-size:21px;min-width:74px}}
@media (max-width:560px){#drivePad{flex-wrap:wrap}#drivePad .mid{order:-1;width:100%}#drivePad .fn{bottom:calc(max(10px,env(safe-area-inset-bottom)) + 170px)}}
body.driving :is(#hhbar,#queue,#hint,#levels){display:none!important}body.driving #toast{left:50%!important;right:auto!important;bottom:auto!important;top:calc(max(10px,env(safe-area-inset-top)) + 66px)!important;translate:-50% 0;transform-origin:top center!important}`;

export class CarControls{
  constructor(d){this.d=d;this.r={};this.rest();this.gt=0;this.t=0;this.rpm=0;}
  rest(){Object.assign(this,{engine:false,gear:'D',lights:0,ind:0,haz:false,park:false,cruise:null,doors:0,hood:0,brake:0,turned:0});}
  get who(){return this.d.owner||this.d.who;}
  say(s,ms=1300){this.d.h.toast(s,ms);}
  // ---- on screen
  ui(){const st=document.createElement('style');st.textContent=CSS;document.head.appendChild(st);const p=document.createElement('div');p.id='drivePad';
    p.innerHTML=`<div class="g st"><button data-s="-1" aria-label="Steer left">◀</button><button data-s="1" aria-label="Steer right">▶</button></div><div class="fn">${FN.map(([k,n,key])=>`<button data-f="${k}" class="${({engine:'grn',left:'grn',right:'grn',hand:'red',haz:'red'})[k]||''}" title="${n} (${key})" aria-label="${n}">${IC[k]}</button>`).join('')}</div><div class="mid">
      <div class="dash"><div id="driveSpd">0<small>mph</small></div><div class="gr">${'PRND'.split('').map(g=>`<button data-g="${g}" aria-label="Gear ${g}">${g}</button>`).join('')}</div><div class="hp"><b>100%</b>car</div></div></div><div class="g pd"><button data-t="-1">BRAKE</button><button data-t="1">GAS</button></div>`;
    document.body.appendChild(p);this.el=p;const D=this.d;
    for(const b of p.querySelectorAll('[data-s],[data-t]')){const set=v=>{if(b.dataset.s)D.pad.steer=v*+b.dataset.s;else D.pad.throttle=v*+b.dataset.t;b.style.filter=v?'brightness(1.5)':'';};
      b.addEventListener('pointerdown',e=>{e.preventDefault();try{b.setPointerCapture(e.pointerId);}catch(_){ }set(1);});for(const ev of['pointerup','pointercancel','lostpointercapture'])b.addEventListener(ev,()=>set(0));}
    for(const b of p.querySelectorAll('[data-f]')){const k=b.dataset.f;b.addEventListener('pointerdown',e=>{e.preventDefault();e.stopPropagation();this.do(k);});if(k==='horn')for(const ev of['pointerup','pointercancel','pointerleave'])b.addEventListener(ev,()=>this.hornOff());}
    for(const b of p.querySelectorAll('[data-g]'))b.addEventListener('pointerdown',e=>{e.preventDefault();e.stopPropagation();this.shift(b.dataset.g);});
    return p;}
  key(e,down){const k=KEYS[e.key.toLowerCase()];if(!k)return false;if(k==='horn'){down?(e.repeat||this.do('horn')):this.hornOff();return true;}if(down&&!e.repeat)k==='rev'?this.shift(this.gear==='R'?'D':'R'):this.do(k);return true;}
  do(k){const c=this.d.car;if(!c)return;if(k==='engine')return this.start(!this.engine);
    if(k==='hand'){this.park=!this.park;carClick(.8);if(this.park)this.cruise=null;return this.say(this.park?'Hand brake on.':'Hand brake off.');}
    if(k==='lights'){this.lights=(this.lights+1)%3;carClick(1.4);return this.say(['Lights off.','Low beams.','High beams.'][this.lights]);}
    if(k==='left'||k==='right'){const s=k==='left'?-1:1;this.ind=this.ind===s?0:s;this.turned=0;this.bt=0;return;}
    if(k==='haz'){this.haz=!this.haz;this.bt=0;return this.say(this.haz?'Hazards on.':'Hazards off.');}
    if(k==='horn'){this.horn=true;this.ht=0;return;}
    if(k==='cruise'){if(this.cruise!=null){this.cruise=null;return this.say('Cruise off.');}if(c.v<4||!this.engine)return this.say('Cruise holds a speed: get above 10 mph first.',2200);this.cruise=c.v;return this.say(`Cruise at ${Math.round(c.v*2.237)} mph. Brake to end it.`,2000);}
    if(k==='doors'||k==='hood'){if(!this[k]&&Math.abs(c.v)>.6)return this.say('Stop the car first.');if(k==='doors'&&!this.doors&&this.locked)return this.say('The doors are locked.');this[k]=this[k]?0:1;carClick(.6);if(this[k])this.d.openable();return;}
    if(k==='lock'){const st=this.d.h.life.s,on=!carLocked(st,this.who);if(on)this.doors=0;setCar(st,this.who,on);this.d.h.life.touch();this.flash=.35;carClick(2);return this.say(on?'Doors locked.':'Doors unlocked.');}
    if(k==='view'){this.d.view=((this.d.view||0)+1)%VIEWS.length;this.d.seat();return this.say(VIEWS[this.d.view].name+'.');}}
  get locked(){return carLocked(this.d.h.life.s,this.who);}
  start(on,quiet){if(on===this.engine)return;const w=this.wear();this.engine=on;engineSound(on?'start':'stop',w);if(!on)this.cruise=null;if(!quiet)this.say(on?'Engine on.':'Engine off.');}
  wear(){const d=this.d.damage(this.who);return d?d.hp:100;}
  shift(g){const v=this.d.car?this.d.car.v:0;if(g===this.gear)return;if((g==='P'||g==='R'&&v>0||g==='D'&&v<0)&&Math.abs(v)>2.2)return this.say('Slow down first.');this.gear=g;this.cruise=null;carClick(1);if(g!=='N'&&g!=='P'&&!this.engine)this.say('The engine is off. Tap the power button to start it.',2200);}
  hornOff(){this.horn=false;}
  // ---- what the pedals do: th -1..1 (brake .. gas), space = hand brake
  pedals(inp,hand){const c=this.d.car,v=c.v,auto=!!inp.auto;let th=inp.throttle;hand=hand||this.park;if(auto){if(!this.engine)this.start(true,true);if(this.gear!=='D')this.gear='D';if(this.park){this.park=false;hand=false;}}
    if(th<0||hand)this.cruise=null;if(this.cruise!=null&&th===0)th=Math.max(-.3,Math.min(1,(this.cruise-v)*.9+.12));else if(this.cruise!=null&&th>0)this.cruise=Math.max(this.cruise,v);
    const slow=()=>Math.abs(v)<.35?0:-Math.sign(v);let out=th;
    if(th>0&&(!this.engine||this.gear==='P'||hand&&this.park)&&!this.nag){this.nag=true;this.say(!this.engine?'The engine is off. Tap the power button (E) to start it.':this.gear==='P'?'It is in Park. Tap D to drive.':'The hand brake is on.',2200);}if(th<=0)this.nag=false;
    if(!this.engine||this.gear==='N')out=th<0?slow():0;else if(this.gear==='P')out=slow();
    else if(this.gear==='R')out=th>0?-th:th<0?(v<-.35?1:v>.35?-1:0):0;
    this.brake=(th<0&&(v>.3||this.gear!=='D'))||(this.gear==='R'&&th<0)||hand?1:0;this.back=this.engine&&(v<-.2||this.gear==='R');this.gas=this.engine?Math.max(0,this.gear==='P'||this.gear==='N'?inp.throttle:Math.abs(out)*(this.brake?0:1)):0;
    return {...inp,throttle:out,hand};}
  // ---- each frame while he drives
  step(dt){const c=this.d.car,D=this.d;this.t+=dt;if(!c)return;this.bt=(this.bt||0)+dt;const blink=this.bt%.72<.36,sig=this.haz||this.ind!==0;if(sig&&blink!==this.wasB){carClick(blink?3:2.4,.12);}this.wasB=blink;
    // the lever clicks back by itself after the turn, like a real one
    if(this.ind){const dy=c.yaw-(this.y0??c.yaw);let w=((dy+Math.PI)%(2*Math.PI)+2*Math.PI)%(2*Math.PI)-Math.PI;this.turned+=-w*this.ind;if(this.turned>.9&&Math.abs(w)<dt*.12){this.ind=0;this.turned=0;}}this.y0=c.yaw;
    if((this.doors||this.hood)&&Math.abs(c.v)>1.6){this.doors=this.hood=0;}
    if(this.horn){this.ht-=dt;if(this.ht<=0){this.ht=.6;honk(0,{long:true,pitch:.92});this.honked=1;}}
    this.flash=Math.max(0,(this.flash||0)-dt);
    const n=Math.abs(c.v)/20,g=Math.min(4,Math.floor(n*4.2)),in_=n*4.2-g,want=this.engine?.16+(Math.abs(c.v)>.4?.22+in_*.42:0)+(this.gas||0)*.2:0;this.rpm+=(want-this.rpm)*Math.min(1,dt*(want>this.rpm?6:4));engineSound('run',this.rpm,this.gas||0,this.engine);
    const m=D.meshes[this.who];if(m&&m.userData.kit)this.lamps(m.userData.kit,D.h.night?D.h.night():0,(this.haz||this.ind<0)&&blink||this.flash>0,(this.haz||this.ind>0)&&blink||this.flash>0);
    if(m&&m.userData.hinges)for(const [k,H] of Object.entries(m.userData.hinges)){const to=k==='hood'?this.hood:this.doors;H.k+=(to-H.k)*(1-Math.exp(-dt*5));H.g.quaternion.setFromAxisAngle(H.axis,H.a*H.k);}
    this.beam(dt);this.draw(blink);}
  lamps(K,night,L,R){const hi=this.lights,set=(m,c,k)=>{if(!m)return;m.emissive.setHex(c);m.emissiveIntensity=k;};
    set(K.headL,L?0xff8a10:0xfff1d8,L?7:hi===2?9:hi===1?4.5:.12);set(K.headR,R?0xff8a10:0xfff1d8,R?7:hi===2?9:hi===1?4.5:.12);
    const b=this.brake?8:hi?1.5:.1;set(K.tailL,0xff1408,b);set(K.tailR,0xff1408,b);const w=this.back;set(K.sigL,L?0xff7a08:w?0xffffff:0xff7a08,L?8:w?3.2:.05);set(K.sigR,R?0xff7a08:w?0xffffff:0xff7a08,R?8:w?3.2:.05);}
  // parked: every lamp out
  dark(m){if(m&&m.userData.kit){const [l,b,k]=[this.lights,this.brake,this.back];this.lights=0;this.brake=0;this.back=false;this.lamps(m.userData.kit,0,false,false);this.lights=l;this.brake=b;this.back=k;}}
  // the pool the headlights throw on the road: one soft patch laid over the ground (a real light would make every material rebuild its shader)
  beam(){const D=this.d,c=D.car,n=D.h.night?D.h.night():0,k=c&&this.lights?n*(this.lights===2?.62:.46):0;if(!this.pool){if(k<.02)return;const cv=document.createElement('canvas');cv.width=128;cv.height=256;const x=cv.getContext('2d');
      for(const s of[-1,1])for(let i=0;i<16;i++){const t=i/15,y=250-t*205,w=9+t*40,g=x.createRadialGradient(64+s*(13+t*9),y,0,64+s*(13+t*9),y,w);g.addColorStop(0,`rgba(255,244,220,${.17*(1-t*.72)})`);g.addColorStop(1,'rgba(255,244,220,0)');x.fillStyle=g;x.fillRect(0,0,128,256);}
      const geo=new THREE.PlaneGeometry(1,1,6,14),tx=new THREE.CanvasTexture(cv);tx.colorSpace=THREE.SRGBColorSpace;this.pool=new THREE.Mesh(geo,new THREE.MeshBasicMaterial({map:tx,transparent:true,blending:THREE.AdditiveBlending,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-4,polygonOffsetUnits:-4,toneMapped:true}));
      this.pool.name='his-headlights';this.pool.frustumCulled=false;this.pool.renderOrder=3;this.pool.userData.areaShared=this.pool.userData.noMerge=true;D.h.scene.add(this.pool);}
    this.pool.visible=k>.02;if(!this.pool.visible)return;this.pool.material.opacity=k;const P=this.pool.geometry.attributes.position,U=this.pool.geometry.attributes.uv,far=this.lights===2?30:17,wide=this.lights===2?11:8.5,s=Math.sin(c.yaw),q=Math.cos(c.yaw);
    for(let i=0;i<P.count;i++){const f=1.9+U.getY(i)*far,a=(U.getX(i)-.5)*wide,x=c.x+s*f-q*a,z=c.z+q*f+s*a;P.setXYZ(i,x,D.h.groundY(x,z)+.045,z);}P.needsUpdate=true;}
  draw(blink){const e=this.el;if(!e)return;const c=this.d.car,k=[this.engine,this.park,this.lights,this.ind,this.haz,!!this.horn,this.cruise!=null,this.doors,this.hood,this.locked,this.d.view,blink&&(this.haz||this.ind!==0),this.gear].join();
    if(k!==this._k){this._k=k;const on={engine:this.engine,hand:this.park,lights:this.lights>0,left:(this.haz||this.ind<0)&&blink,right:(this.haz||this.ind>0)&&blink,haz:this.haz,horn:this.horn,cruise:this.cruise!=null,doors:this.doors,hood:this.hood,lock:this.locked,view:this.d.view>0};
      for(const b of e.querySelectorAll('[data-f]')){b.classList.toggle('on',!!on[b.dataset.f]);if(b.dataset.f==='lights')b.classList.toggle('blu',this.lights===2);}for(const b of e.querySelectorAll('[data-g]'))b.classList.toggle('on',b.dataset.g===this.gear);}
    const mph=Math.round(Math.abs(c.v)*2.237),hp=Math.round(this.wear()),s=mph+'|'+hp+'|'+(this.d.path?1:0)+(c.v<-.2?1:0);if(s!==this._s){this._s=s;const sp=e.querySelector('#driveSpd');sp.innerHTML=`${mph}<small>mph${c.v<-.2?' · R':''}${this.d.path?' · auto':''}</small>`;const h=e.querySelector('.hp');h.className='hp'+(hp<40?' low':hp<75?' mid':'');h.querySelector('b').textContent=hp+'%';}}
  // he gets in: it starts, lights on if it is dark. Out: everything off
  enter(){this.rest();this.start(true,true);if((this.d.h.night?this.d.h.night():0)>.35)this.lights=1;if(typeof document!=='undefined')document.body.classList.add('driving');}
  leave(){const m=this.d.meshes[this.who];engineSound('stop');this.rest();this.horn=false;if(m){this.dark(m);if(m.userData.hinges)for(const H of Object.values(m.userData.hinges)){H.k=0;H.g.quaternion.identity();}}if(this.pool)this.pool.visible=false;if(typeof document!=='undefined')document.body.classList.remove('driving');}
}
// ---- the model's lamps, one material per side: {headL, headR, tailL, tailR, sigL, sigR}. +x is the car's left
export function lampKit(m){const K={},want={Headlight:'head',Brakelight:'tail',Signallight:'sig'};m.updateMatrixWorld(true);const inv=m.matrixWorld.clone().invert(),L=[];
  m.traverse(o=>{if(o.isMesh&&!Array.isArray(o.material)&&want[o.material.name])L.push(o);});
  for(const o of L){const g=o.geometry,P=g.attributes.position,ix=g.index,n=ix?ix.count:P.count,M=new THREE.Matrix4().multiplyMatrices(inv,o.matrixWorld),v=new THREE.Vector3(),side=[[],[]];
    for(let i=0;i<n;i+=3){let x=0;const t=[];for(let j=0;j<3;j++){const q=ix?ix.getX(i+j):i+j;t.push(q);x+=v.fromBufferAttribute(P,q).applyMatrix4(M).x;}side[x>0?0:1].push(...t);}
    side.forEach((idx,s)=>{if(!idx.length)return;const G=new THREE.BufferGeometry();for(const a in g.attributes)G.setAttribute(a,g.attributes[a]);G.setIndex(idx);const src=o.material,mt=src.clone();mt.onBeforeCompile=src.onBeforeCompile;mt.customProgramCacheKey=src.customProgramCacheKey;mt.emissive=new THREE.Color(0);
      const q=new THREE.Mesh(G,mt);q.name=o.name+'-'+(s?'R':'L');q.position.copy(o.position);q.quaternion.copy(o.quaternion);q.scale.copy(o.scale);q.castShadow=false;q.receiveShadow=false;o.parent.add(q);const key=want[src.name]+(s?'R':'L');if(!K[key])K[key]=mt;else q.material=K[key];});o.removeFromParent();}
  return K;}
// ---- doors and hood on their hinges (only the model loaded with them loose, car.js loadProto(true))
export function hingesOf(m){m.updateMatrixWorld(true);const out={},Y=new THREE.Vector3(0,1,0),X=new THREE.Vector3(1,0,0);
  for(const [k,name,axis,a] of [['doorL','BodyDoorLColor1',Y,-1.08],['doorR','BodyDoorRColor1',Y,1.08],['hood','BodyHood',X,-.86]]){const o=m.getObjectByName(name);if(!o)continue;const b=new THREE.Box3().setFromObject(o,true),h=k==='hood'?new THREE.Vector3(0,b.max.y-.04,b.min.z+.08):new THREE.Vector3(b.min.x+b.max.x>0?b.max.x-.22:b.min.x+.22,0,b.max.z-.06);
    const g=new THREE.Group();g.name='hinge-'+k;g.position.copy(m.worldToLocal(h));m.add(g);m.updateMatrixWorld(true);g.attach(o);out[k]={g,axis,a,k:0};}
  return Object.keys(out).length?out:null;}
