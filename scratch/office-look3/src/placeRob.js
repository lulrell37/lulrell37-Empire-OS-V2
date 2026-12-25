// Robbing a place (holdup.js Stickup has the rules; owner, 2026-12-22 and 25; REQUESTS.md): aim at whoever is at the till and shout, they fill the bag,
// he picks it up; the safe takes its code, the crowbar or time; the alarm box can be cut and the recorder pulled. Let the gun drop and they get brave.
// What is taken is dirty cash. The place is shut for days after.
import * as THREE from 'three';import {Stickup,person,menace,PLACES} from './holdup.js';import {ARMS_GLB} from './armsCatalog.js';import {reachTo,bonesOf} from './contact.js';import {play as act} from './anim.js';import {armsSound,policeSound,placeSound} from './horns.js';
const V=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z),wp=o=>o.getWorldPosition(V()),wrap=a=>{while(a>Math.PI)a-=2*Math.PI;while(a<-Math.PI)a+=2*Math.PI;return a;},H=Math.PI/2,ease=u=>u*u*(3-2*u);
export class PlaceRob{
  // h: {scene, P, open(), staff(), arms(), patrol(), sim(), bag(), who(), player(), nav(), load, status, toast, hurtMe, later, take(cash,jewel), dialog, close, busy()}
  constructor(h){this.h=h;this.s=null;this.g=null;this.el=document.createElement('div');this.el.id='robbar';this.el.className='robbar';const st=document.createElement('style');st.textContent='.robbar{position:fixed;left:50%;bottom:calc(112px + env(safe-area-inset-bottom));transform:translateX(-50%);z-index:30;display:none;flex-direction:column;align-items:center;gap:8px;color:#fff;font:600 13px system-ui;text-shadow:0 1px 3px #000}.robbar.on{display:flex}.robbar .m{width:220px;height:6px;border-radius:4px;background:rgba(0,0,0,.55);overflow:hidden}.robbar .m i{display:block;height:100%;background:#8fd18a}.robbar div:last-child{display:flex;gap:8px}.robbar button{border:1px solid rgba(255,255,255,.28);background:rgba(12,14,20,.76);color:#fff;font:600 13px system-ui;padding:9px 14px;border-radius:20px}.robbar button.go{background:rgba(176,38,30,.9)}';document.head.appendChild(st);
    this.el.addEventListener('pointerdown',e=>e.stopPropagation());this.el.addEventListener('click',e=>{e.stopPropagation();const k=e.target.dataset&&e.target.dataset.k;if(k)this.do(k);});document.body.appendChild(this.el);}
  saved(){const S=this.h.sim();return S?S.s.robbed||(S.s.robbed={}):{};}
  day(){const S=this.h.sim();return S?Math.floor(S.now()/864e5):0;}
  // the till of a place that was hit stays empty of people till it opens again (staff.js asks)
  closed(id,p){return !!p.rob&&Stickup.shut(this.saved(),id+':'+p.id,this.day());}
  tills(){const v=this.h.open();return v?(this.h.staff().of[v.id]||[]).filter(p=>p.rob):[];}
  // weapons come out indoors only where there is a till to rob
  here(){const v=this.h.open();return !!(v&&this.h.P.mode==='home'&&this.h.P.home==='vn'&&!(this.h.P.floor||0)&&this.h.staff().robs(v.id));}
  at(p){const v=this.h.open();return [v.home.ox+p.x,v.home.oz+p.z];}
  gun(){const A=this.h.arms(),e=A&&A.held();return A&&A.g.visible&&e?e:null;}
  m(){const e=this.gun(),S=this.h.sim();return menace({gun:e&&e.id[0]==='g'?e.id:null,melee:!!e&&e.id[0]==='m',mask:!!this.h.P.masked,skill:S.skillLv(S.me,'street')||0});}
  aimed(){const A=this.h.arms();return !!(!(this.h.busy&&this.h.busy())&&A&&A.aim>.5&&A.isGun());}
  // the clerk he is pointing at
  target(r=7){const P=this.h.P;let b=null,bd=r;for(const p of this.tills()){if(!p.fig.visible)continue;const [x,z]=this.at(p),d=Math.hypot(x-P.x,z-P.z);if(d<bd&&Math.abs(wrap(Math.atan2(x-P.x,z-P.z)-P.yaw))<.8){bd=d;b=p;}}return b;}
  begin(p){const v=this.h.open(),key=v.id+':'+p.id,[x,z]=this.at(p),who={i:[...key].reduce((a,c)=>a*31+c.charCodeAt(0)|0,7)>>>0,name:p.name,kind:{job:'clerk'}},S=new Stickup(key,p.rob,who,{saved:this.saved(),day:this.day()});this.s=S;S.p=p;S.who=who;S.v=v.id;S.x=x;S.z=z;S.y=v.home.floors[0].y||0;S.wd=v.home;this.props(S,v);return S;}
  // the safe with the recorder on it stands behind the till, the alarm box on the wall nearest
  props(S,v){const g=this.g=new THREE.Group();g.name='rob';g.userData.noMerge=true;this.h.scene.add(g);const nav=this.h.nav(),p=S.p,y=p.yaw0,P=this.h.P,back=[-Math.sin(y),-Math.cos(y)],side=[Math.cos(y),-Math.sin(y)];let best=null;
    for(const [s,b] of [[1.25,.1],[-1.25,.1],[1.7,.1],[-1.7,.1],[1.2,.8],[-1.2,.8],[0,1.3],[2.2,0],[-2.2,0]]){const x=S.x+side[0]*s+back[0]*b,z=S.z+side[1]*s+back[1]*b,n=nav.nearest(x,z,.35);if(!n)continue;const w=nav.path(P.x,P.z,n[0],n[1]);if(!w)continue;best=[x,z];break;}
    if(!best){const n=nav.nearest(S.x+back[0]*.9,S.z+back[1]*.9,3)||[S.x,S.z];best=n;}const [sx,sz]=best;S.safeAt=[sx,sz];const face=Math.atan2(P.x-sx,P.z-sz),q=Math.round((face-y)/H)*H+y,box=new THREE.Group();box.position.set(sx,S.y,sz);box.rotation.y=q;g.add(box);const door=S.door=new THREE.Group();door.position.set(-.28,0,.26);box.add(door);const put=(id,to,at=[0,0,0],yaw=0,k=1)=>this.h.load(ARMS_GLB[id].url).then(r=>{const m=(r.scene||r).clone();m.position.set(...at);m.rotation.y=yaw;m.scale.setScalar(k);m.traverse(o=>{if(o.isMesh)o.castShadow=o.receiveShadow=true;});to.add(m);return m;}).catch(()=>null);
    if(S.d.safe){put('v_safe',box);put('v_safedoor',door);}if(S.camera)put('v_dvr',box,[0,.775,0]).then(m=>S.dvr=m);
    // the bag he throws on the counter
    const f=[Math.sin(y),Math.cos(y)],top=p.top_y||1.02;S.bagAt=[S.x+f[0]*.62,S.z+f[1]*.62];put('b_duffel',g,[S.bagAt[0],S.y+top+.02,S.bagAt[1]],y+H,.8).then(m=>S.bag=m);
    if(S.d.alarm){const ray=new THREE.Raycaster();let hit=null;const root=S.wd.root;for(const a of [Math.PI,H,-H,Math.PI*.75,-Math.PI*.75]){ray.set(V(S.x,S.y+1.42,S.z),V(Math.sin(y+a),0,Math.cos(y+a)));ray.far=6;const h=ray.intersectObject(root,true).find(h=>h.object.visible&&h.face&&!h.object.material.transparent);if(h&&(!hit||h.distance<hit.distance)&&h.distance>.3){const n=h.face.normal.clone().transformDirection(h.object.matrixWorld);if(Math.abs(n.y)<.2)hit={distance:h.distance,p:h.point,n};}}
      if(hit){const c=new THREE.Group();c.position.copy(hit.p).addScaledVector(hit.n,.002);c.rotation.y=Math.atan2(hit.n.x,hit.n.z);g.add(c);put('v_alarm',c);S.alarmAt=[hit.p.x+hit.n.x*.5,hit.p.z+hit.n.z*.5];}else S.alarmAt=[sx,sz];}}
  clear(){if(this.g){this.g.removeFromParent();this.g=null;}this.s=null;this.bar();}
  near(a,r=1.5){const P=this.h.P;return !!a&&Math.hypot(P.x-a[0],P.z-a[1])<r;}
  // what he can do right now, the first is E
  options(){const S=this.s,o=[],P=this.h.P;if(!this.here())return o;if(!S){const p=this.aimed()&&this.target();if(p&&!this.closed(this.h.open().id,p))o.push(['shout','Empty the till! (E)',1]);return o;}
    if(S.state==='over')return o;if(S.bagged>0&&(S.bagged>=S.till||this.near(S.bagAt,1.7))&&this.near(S.bagAt,2.1))o.push(['grab',`Grab the bag, $${S.bagged} (E)`,1]);
    if(S.goods>0&&this.caseNear())o.push(['pick','Break the case (E)',1]);
    if(S.safe>0&&this.near(S.safeAt)){if(S.code)o.push(['open','Open the safe (E)',1]);const e=this.gun();if(e&&e.id==='m_crowbar')o.push(['force','Force it with the crowbar',!S.code]);}
    if(S.d.alarm&&!S.alarm&&this.near(S.alarmAt,1.4))o.push(['cut','Cut the alarm (E)',1]);if(S.camera&&this.near(S.safeAt))o.push(['wipe','Pull the recorder',0]);
    if(this.aimed()&&this.target()===S.p){if(S.state==='fight'||S.warned||S.fear<.5)o.push(['shout',S.state==='fight'?'Drop it! (E)':'Hands where I can see them! (E)',1]);if(S.safe>0&&!S.code)o.push(['code','What is the code?',0]);}return o.slice(0,4);}
  caseNear(){const v=this.h.open(),P=this.h.P;return this.s.p.rob==='jeweller'&&v.uses.find(u=>/Rings|Watches|Bracelets/.test(u.name||'')&&Math.hypot(u.x-P.x,u.z-P.z)<1.9);}
  key(code){if(code!=='KeyE'||!this.here())return false;const o=this.options()[0];if(!o)return false;this.do(o[0]);return true;}
  say(t){this.h.status(`${this.s.p.name.split(',')[0]}: ${t}`,2800);}
  do(k){const h=this.h,P=h.P,me=h.player();let S=this.s;if(k==='shout'){if(!S){const p=this.target();if(!p)return;S=this.begin(p);const T=h.patrol();S.me0=T.h.me();}else if(S.state==='fight'){if(Math.random()<this.m()*.8){S.state='held';S.fear=.75;this.say('Okay, okay, it is down!');}else this.say('Get out of my store!');policeSound.shout();act(me,'show',.8);return;}policeSound.shout();S.shout(this.m());act(me,'show',.8);return this.events();}
    if(!S)return;const face=a=>{P.path=null;P.yaw=Math.atan2(a[0]-P.x,a[1]-P.z);};
    if(k==='grab'){const n=S.grab();if(n){face(S.bagAt);act(me,'use',.9);h.take(n);h.status(`+$${n} dirty cash`,2400);if(S.bag&&S.till<=0)S.bag.visible=false;}}
    else if(k==='code'){S.askCode(this.m());this.events();}
    else if(k==='open'||k==='force'){if(S.job)return;face(S.safeAt);S.job={k,t:0,of:k==='open'?2.2:14};act(me,'use',S.job.of);}
    else if(k==='pick'){const c=this.caseNear();if(!c)return;face([c.x,c.z]);act(me,'jab',.7);placeSound.glass();h.later(()=>{if(S.pick()){h.take(0,true);h.status(`Jewellery in the bag. ${S.goods} pieces left.`,1800);if(!S.alarm&&Math.random()<.5)S.ring('glass');}},420);}
    else if(k==='cut'){face(S.alarmAt);act(me,'use',1.4);S.cutAlarm();S.alarmAt=null;h.status('The alarm is dead.',2200);}
    else if(k==='wipe'){face(S.safeAt);act(me,'use',1.2);S.wipeCamera();if(S.dvr)S.dvr.visible=false;h.status('The recorder is in the bag. No pictures.',2400);}this.bar();}
  events(){const S=this.s,h=this.h;for(const e of S.events.splice(0)){if(e.kind==='say')this.say(e.text);else if(e.kind==='reach')h.status('A hand goes under the counter…',2200);else if(e.kind==='draw'){h.status(`${S.p.name.split(',')[0]} pulls a gun from under the counter!`,2600);S.ft=1;armsSound.draw();}
      else if(e.kind==='bag'&&S.bag)S.bag.scale.set(.88,.95,.88);else if(e.kind==='alarm'){S.bell=0;h.status('The alarm! The police are on the way.',3000);const T=h.patrol(),x=S.wd.exit;T.law.report('robbery',x.x,x.z,null,false);}}}
  // a shot fired inside: everybody drops, and the street hears it
  shot(){const S=this.s;if(S&&S.state!=='over'){S.fear=1;if(S.state==='fight'){S.state='held';this.say('Stop! Stop! It is down!');}if(!S.alarm&&Math.random()<.4)S.ring('shot');}}
  leave(){const S=this.s,h=this.h;if(!S)return;const r=S.leave(),T=h.patrol(),me=S.me0,x=S.wd.exit;h.sim().save();if(r.cash||r.jewels||r.alarm){const rep=h.sim().street();rep.rep=Math.min(100,(rep.rep||0)+1.5+r.cash/2500);
      // they call it in once he is gone; with the recorder still running they know what he looks like
      h.later(()=>{T.law.report('robbery',x.x,x.z,r.camera?me:null,false);},r.alarm?1200:9000);h.toast(`$${r.cash}${r.jewels?` and ${r.jewels} pieces of jewellery`:''}${r.camera?'. The camera saw you.':'. No pictures of you.'}`,4200,{title:'You got out'});}this.clear();}
  bar(){const S=this.s,o=this.options(),pc=S&&S.state!=='over'&&S.till>0?Math.round(S.bagged/S.till*100):-1,t=S&&S.job?`${S.job.k==='open'?'Turning the dial':'Prying the door'}`:S&&pc>=0&&pc<100&&S.bagged>0?`$${S.bagged} in the bag`:'',w=S&&S.job?Math.round(S.job.t/S.job.of*100):pc,sig=[t,w,o.map(q=>q[1]).join()].join('|');if(sig===this.sig)return;this.sig=sig;this.el.classList.toggle('on',!!(o.length||t));this.el.innerHTML=(t?`<span>${t}</span><div class="m"><i style="width:${w}%"></i></div>`:'')+`<div>${o.map(q=>`<button data-k="${q[0]}"${q[2]?' class="go"':''}>${q[1]}</button>`).join('')}</div>`;}
  update(dt){const S=this.s,h=this.h,P=h.P;if(S&&(!this.here()||h.open().id!==S.v)){this.leave();return;}if(!S&&!this.here()){if(this.sig)this.bar();return;}if(S){const t=this.aimed()?this.target():null,d=Math.hypot(P.x-S.x,P.z-S.z);S.step(dt,{aimed:t===S.p,m:this.m(),near:d<8});this.events();
      if(S.state==='fight'){S.ft-=dt;if(S.ft<=0){S.ft=1.3+Math.random()*.7;armsSound.shot('hand',.9);if(Math.random()<(P.moving?.35:.6))h.hurtMe(12+Math.round(Math.random()*6),S.who);if(!S.alarm)S.ring('shot');}}
      if(S.bell!=null&&(S.bell-=dt)<=0){S.bell=1.1;placeSound.bell();}
      if(S.job){const J=S.job;J.t+=dt;if(P.moving||!this.near(S.safeAt,1.9)){S.job=null;h.status('You stopped.',1200);}else{if(J.k==='force'&&Math.floor(J.t/1.6)!==J.n){J.n=Math.floor(J.t/1.6);armsSound.thump();act(h.player(),'use',1.6);}if(J.t>=J.of){S.job=null;const n=J.k==='open'?S.open(S.code):S.blow();S.dopen=0;if(n>0)h.later(()=>{h.take(n);h.status(`+$${n} out of the safe`,2600);act(h.player(),'use',1);},900);}}}
      if(S.dopen!=null&&S.dopen<1){S.dopen=Math.min(1,S.dopen+dt*.9);S.door.rotation.y=-1.95*ease(S.dopen);}}this.pose(dt);this.bar();}
  // hands: up while they are held, down into the till while they fill the bag, a hand under the counter when they get brave
  pose(dt){const S=this.s,h=this.h,P=h.P;if(!S)return;this.tt=(this.tt||0)+dt;for(const p of this.tills()){const f=p.fig;if(!f.visible||S.state==='over')continue;const b=bonesOf(f);if(!b||b.simple)continue;const me=p===S.p,[x,z]=this.at(p),d=Math.hypot(x-P.x,z-P.z);if(!me&&d>14)continue;const y=f.rotation.y,up=(s,k)=>reachTo(f,wp(b['upperarm_'+s]).add(V(Math.cos(y)*k*.2+Math.sin(y)*.12,.44+.02*Math.sin(this.tt*15+k),-Math.sin(y)*k*.2+Math.cos(y)*.12)),1,s);
      if(me&&S.state==='fight'){reachTo(f,V(P.x,P.y+1.2,P.z).sub(V(x,S.y+1.35,z)).normalize().multiplyScalar(.55).add(V(x,S.y+1.35,z)),1,'r');continue;}
      if(me&&S.fear>=.3&&S.bagged<S.till){const u=(this.tt*1.5)%1,k=u<.5?ease(u*2):1-ease(u*2-1),q=V(S.bagAt[0],S.y+1.14,S.bagAt[1]),t=V(x+Math.sin(y)*.38+Math.cos(y)*.3,S.y+.98,z+Math.cos(y)*.38-Math.sin(y)*.3);reachTo(f,t.lerp(q,k),1,'r');up('l',1);continue;}
      if(me&&S.fear<.3){up('l',1);reachTo(f,V(x+Math.sin(y)*.34,S.y+.82,z+Math.cos(y)*.34),Math.min(1,S.reach),'r');continue;}up('r',-1);up('l',1);}}
}
