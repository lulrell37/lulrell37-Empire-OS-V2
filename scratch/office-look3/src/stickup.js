// Facing people on the street (holdup.js has the rules): greet, taunt, calm down, rob, pick a pocket. Everything they already do stays; these are added
// to the same pie. Whoever he sticks up puts their hands up, hands it over (it drops at their feet and he picks it up himself), runs, freezes, swings
// back or pulls a gun of their own. What is taken is dirty cash (sim.street().dirty) and goods in his bag.
import * as THREE from 'three';import {face,again,person,pickpocket,menace} from './holdup.js';import {reachTo,bonesOf} from './contact.js';import {play as act} from './anim.js';import {armsSound} from './horns.js';
const V=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z),wp=o=>o.getWorldPosition(V()),wrap=a=>{while(a>Math.PI)a-=2*Math.PI;while(a<-Math.PI)a+=2*Math.PI;return a;};
const CSS=`#facebar{position:fixed;left:50%;bottom:calc(118px + env(safe-area-inset-bottom));transform:translateX(-50%);z-index:30;display:none;gap:8px}#facebar button{border:1px solid rgba(255,255,255,.28);background:rgba(12,14,20,.72);color:#fff;font:600 13px system-ui,-apple-system,sans-serif;padding:9px 14px;border-radius:20px;cursor:pointer}#facebar button:first-child{background:rgba(176,38,30,.86)}`;
export class Faces{
  // h: {scene, P, bodies(), arms(), patrol(), sim(), bag(), who(), nav, ground, player(), runs(p), say(name,text), status, hurtMe(dmg,p), toast}
  constructor(h){this.h=h;this.held=new Map();this.foes=[];this.drops=[];this.g=new THREE.Group();this.g.name='dropped';this.g.userData.areaShared=true;h.scene.add(this.g);const st=document.createElement('style');st.textContent=CSS;document.head.appendChild(st);
    const e=this.el=document.createElement('div');e.id='facebar';e.addEventListener('pointerdown',q=>q.stopPropagation());e.addEventListener('click',q=>{const k=q.target.dataset&&q.target.dataset.k;if(k&&this.at)this.do(this.at,k);});document.body.appendChild(e);}
  skill(){const S=this.h.sim();return S?S.skillLv(S.me,'street')||0:0;}
  menace(){const A=this.h.arms(),e=A&&A.held();const out=A&&A.g.visible&&e;return menace({gun:out&&e.id[0]==='g'?e.id:null,melee:!!out&&e.id[0]==='m',mask:!!this.h.P.masked,skill:this.skill()});}
  // what is added to someone's pie
  options(p){if(!p.kind||p.age<18||p.police)return [];const behind=Math.abs(wrap(Math.atan2(this.h.P.x-p.x,this.h.P.z-p.z)-p.yaw))>1.7;return [{label:'👋 Greet',k:'f:greet'},{label:'😤 Taunt',k:'f:taunt'},{label:'✋ Calm them down',k:'f:calm'},{label:'🔫 Rob',k:'f:rob'},{label:behind?'🤏 Pick their pocket':'🤏 Pick their pocket (risky)',k:'f:pick'}];}
  do(p,k){k=k.replace('f:','');const h=this.h,P=h.P,fig=h.bodies()&&h.bodies().figOf(p),T=h.patrol();P.yaw=Math.atan2(p.x-P.x,p.z-P.z);
    if(k==='pick'){const behind=Math.abs(wrap(Math.atan2(P.x-p.x,P.z-p.z)-p.yaw))>1.7,r=pickpocket(p,{skill:this.skill(),behind,moving:!!(p.path&&p.path.length)});act(h.player(),'use',.9);const S=h.sim();if(S)S.skill(S.me,'street',.3);
      if(r.ok){this.take(r.cash,r.jewel);h.say(p,r.cash?`Lifted $${r.cash}. They did not feel a thing.`:'Empty pockets.');return r;}h.say(p,`${p.name}: Hey! Get your hand out of there!`);T.crime('robbery',{on:p});this.react(p,person(p).temper>.6?'fight':'run');return r;}
    const m=this.menace(),was=this.held.get(p),r=k==='rob'&&was&&was.act==='freeze'?again(p,m):face(p,k,m);h.say(p,`${p.name}: ${r.say}`);act(h.player(),k==='greet'?'wave':k==='calm'?'show':k==='taunt'?'angry':'show',1.2);
    if(k==='rob'){T.crime('robbery',{on:p});if(r.act==='give'&&(r.cash||r.jewel)){this.hold(p,3.2);h.later(()=>this.drop(p,r.cash,r.jewel),1100);h.later(()=>{this.held.delete(p);h.runs(p);},3300);return r;}}
    this.react(p,r.act,fig);return r;}
  react(p,a,fig=this.h.bodies()&&this.h.bodies().figOf(p)){const h=this.h;p.path=null;p.yaw=Math.atan2(h.P.x-p.x,h.P.z-p.z);
    if(a==='chat'||a==='calm'||a==='angry'){p.talking=2.5;if(fig)act(fig,a==='chat'?'wave':a==='calm'?'nod':'angry',1.6);}
    else if(a==='walk'){p.talking=0;if(fig)act(fig,'no',1);h.later(()=>h.walkOff(p),900);}
    else if(a==='run')h.runs(p);else if(a==='shove'){if(fig)act(fig,'angry',1.6);p.talking=2;}
    else if(a==='freeze'||a==='give')this.hold(p,9,a);
    else if(a==='fight'||a==='draw')this.foes.push({p,kind:a,t:a==='draw'?1.1:.5,left:18,o:a==='draw'?h.patrol().arm(p):null});}
  hold(p,s,a='give'){p.path=null;p.wait=s;p.talking=0;this.held.set(p,{t:s,act:a});}
  take(cash,jewel){const S=this.h.sim();if(!S)return;const st=S.street();st.dirty=(st.dirty||0)+cash;if(jewel)this.h.bag().give(this.h.who(),{id:'o_jewels',n:1});st.earned+=cash;S.save();}
  // the wallet at their feet: his once he walks to it
  drop(p,cash,jewel){const y=p.yaw,x=p.x+Math.sin(y)*.75,z=p.z+Math.cos(y)*.75,m=wallet();m.position.set(x,this.h.ground(x,z)+.012,z);m.rotation.y=y+.6;this.g.add(m);this.drops.push({m,x,z,cash,jewel,t:90});}
  update(dt){const h=this.h,P=h.P,B=h.bodies(),A=h.arms();
    for(const [p,o] of this.held){o.t-=dt;if(o.t<=0||p.ko||p.downT>0){this.held.delete(p);if(o.act==='freeze'&&!p.ko)h.runs(p);continue;}p.path=null;p.wait=Math.max(p.wait||0,.5);p.yaw=Math.atan2(P.x-p.x,P.z-p.z);const f=B&&B.figOf(p),b=f&&bonesOf(f);if(b&&!b.simple){const y=p.yaw,s2=.02*Math.sin(performance.now()/70);for(const [s,k] of [['r',-1],['l',1]])reachTo(f,wp(b['upperarm_'+s]).add(V(Math.cos(y)*k*.2+Math.sin(y)*.1,.46+s2,-Math.sin(y)*k*.2+Math.cos(y)*.1)),1,s);}}
    for(const f of [...this.foes]){const p=f.p,d=Math.hypot(P.x-p.x,P.z-p.z);f.left-=dt;f.t-=dt;if(f.left<0||d>32||p.ko||p.downT>0||p.gone>0||P.ko||P.mode!=='city'){this.foes.splice(this.foes.indexOf(f),1);if(f.o)h.patrol().disarm(f.o);if(!p.ko&&!(p.downT>0))h.walkOff(p);continue;}
      p.yaw=Math.atan2(P.x-p.x,P.z-p.z);p.wait=.5;p.talking=0;if(f.kind==='draw'){p.path=null;if(f.t<=0){f.t=.9+Math.random()*.6;f.o.act='fire';h.patrol().shoot(f.o,{x:P.x,z:P.z,moving:!!P.moving});}}
      else if(d>1.15){if(f.t<=0||!p.path||!p.path.length){f.t=.5;p.speed=3.3;const w=h.nav.path(p.x,p.z,P.x,P.z);p.path=w&&w.length?w:null;}}
      else{p.path=null;if(f.t<=0){f.t=1.15+Math.random()*.5;const g=B&&B.figOf(p);if(g)act(g,Math.random()<.5?'jab':'hook',.8);h.later(()=>{if(Math.hypot(P.x-p.x,P.z-p.z)<1.5&&!p.ko){armsSound.thump();h.hurtMe(5+Math.round(Math.random()*4),p);}},260);}}}
    for(const q of [...this.drops]){q.t-=dt;const near=P.mode==='city'&&Math.hypot(P.x-q.x,P.z-q.z)<.7;if(near||q.t<0){this.g.remove(q.m);this.drops.splice(this.drops.indexOf(q),1);if(near){act(h.player(),'crouch',.7);this.take(q.cash,q.jewel);h.status(`+$${q.cash} dirty cash${q.jewel?' and some jewellery':''}`,2600);}}}
    // while he aims at somebody close: the short bar
    const t=A&&A.aim>.5&&A.isGun()&&P.mode==='city'?A.inFront(P.x,P.z,P.yaw,8):null,ok=t&&!t.police&&!(t.downT>0)&&!t.ko?t:null;if(ok!==this.at){this.at=ok;this.el.style.display=ok?'flex':'none';if(ok)this.el.innerHTML='<button data-k="rob">Hand it over (E)</button><button data-k="calm">Calm down</button>';}}
  key(code){if(!this.at)return false;if(code==='KeyE'){this.do(this.at,'rob');return true;}return false;}
}
let W=null;function wallet(){if(!W){const g=new THREE.Group(),leather=new THREE.MeshStandardMaterial({color:'#2c1a10',roughness:.55}),paper=new THREE.MeshStandardMaterial({color:'#8fa586',roughness:.85});
    const s=new THREE.Shape();s.moveTo(-.052,-.044);s.quadraticCurveTo(-.056,-.048,-.05,-.048);s.lineTo(.05,-.048);s.quadraticCurveTo(.056,-.048,.056,-.042);s.lineTo(.056,.042);s.quadraticCurveTo(.056,.048,.05,.048);s.lineTo(-.05,.048);s.quadraticCurveTo(-.056,.048,-.056,.042);s.closePath();
    const half=new THREE.ExtrudeGeometry(s,{depth:.007,bevelEnabled:true,bevelSize:.0025,bevelThickness:.0025,bevelSegments:3});for(const [r,y] of [[0,0],[-.32,.004]]){const m=new THREE.Mesh(half,leather);m.rotation.set(-Math.PI/2+r,0,0);m.position.y=y+.002;m.castShadow=true;g.add(m);}
    const note=new THREE.PlaneGeometry(.15,.064,10,2),q=note.attributes.position;for(let i=0;i<q.count;i++)q.setZ(i,Math.sin(q.getX(i)*38)*.004+.004);note.computeVertexNormals();paper.side=THREE.DoubleSide;for(let i=0;i<4;i++){const m=new THREE.Mesh(note,paper);m.rotation.set(-Math.PI/2,0,.3+i*.5);m.position.set(.03+i*.022,.012+i*.002,-.02+i*.024);g.add(m);}W=g;}return W.clone();}
