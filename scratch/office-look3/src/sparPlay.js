// Crossing swords with Doom in the yard of his own castle (owner, 2026-12-17, everything to do with Doom: "sparring in armour in the courtyard"). The fighting is
// combatSim.js and questPlay.js, the same hands as in the Marches; what differs is what it is for: nobody is hurt and nobody falls. A clean blow is a touch, both
// step apart, and the first to the agreed number has the bout. Nobody kneels, whoever wins.
import {QuestPlay,WARDROBE} from './questPlay.js';import {gain} from './combatSim.js';import {FightBody} from './fightBody.js';import {Harness,heroWear} from './harness.js';import {LATV_SHIFT} from './latvShift.js';
const PI=Math.PI;
// clear flags east of the gate walk, away from the well and the stalls
export const YARD={x:552+LATV_SHIFT.dx,z:-107+LATV_SHIFT.dz,r:7.2};
// how he fights: steel only until he is asked for all of it
export const BOUTS={
  steel:{name:'⚔️ Steel only, first to three',to:3,F:{speed:2.7,rest:[1.1,2.2],keep:null,see:60,moves:[['s1',3,0,2.5],['s12',3,0,2.6]]},xp:60,like:3},
  all:{name:'🔥 Everything he has, first to five',to:5,from:35,F:{speed:3.1,rest:[.6,1.4],keep:[2,8],see:60,moves:[['bolt',3,4,18],['s12',4,0,2.6],['s1',2,0,2.5],['slam',1,1,4]]},xp:160,like:6}};
const HIS=['“There.”','“You were watching the blade. Watch the shoulder.”','“Again. That one was generous of me.”','“Your guard drops when you breathe.”'],YOURS=['“Good. Do not look so pleased.”','“Hm. Yes. That one counted.”','“So you were listening.”','“Again. I will not leave that open twice.”'];
export class SparPlay extends QuestPlay{
  // h, as questPlay.js, and: ground(x,z), free(x,z), like(n), spot()
  gy(x,z){return this.h.ground(x,z);}
  hard(x,z,m){return !this.h.free(x,z);}
  // where, against whom, and what he says about it (batSpar.js has its own)
  get ring(){return YARD;}
  get bouts(){return BOUTS;}
  get foe(){return {id:'doom',name:'Doom',his:HIS,yours:YOURS,salute:['Salute','The first clean blow is a touch'],enough:'“As you like,” says Doom.',stop:'Lower your sword',hp:90};}
  get gap(){return 2.6;}
  hands(){return 'man';}
  dress(){return heroWear(this.h.rec());}
  get area(){return 'latveria';}
  get lords(){return {};}
  get wardrobe(){return SPAR_WEAR;}
  ground(){return {build(){},update(){},tufts:null};}
  async prepare(){if(this.ready)return this.ready;return this.ready=(async()=>{const h=this.h;this.anims=(await h.loadGLB('../../assets/models/combatAnims.glb')).animations.map(h.fixPos);this.fx();})().catch(e=>{this.ready=null;throw e;});}
  async begin(kind='steel'){const h=this.h,P=h.P;await this.prepare();const L=this.bouts,Y=this.ring,s=this.foe.salute;this.kind=L[kind]?kind:Object.keys(L)[0];this.B=L[this.kind];this.on=true;if(h.undress)h.undress();P.path=null;P.act=null;const f=h.player();this.hb=new FightBody(f,this.anims,this.hands());this.ha=this.ha&&this.ha.fig===f?this.ha:new Harness(f);await this.ha.wear(this.dress());
    this.pt=[0,0];this.over=null;this.say_=0;this.reset({x:Y.x-this.gap,z:Y.z,yaw:PI/2});h.cam.loose=false;h.cam.yaw=-PI/2;this.pitch=.2;const u=this.ui();u.style.display='block';this.board();this.card(s[0],s[1]);this.wait(2.2);}
  // two men on their marks, nothing carried over from the last touch but the count
  reset(at){this.friend=null;super.reset(at);const m=this.me;m.max=m.hp=1200;m.poiseMax=m.poise=Math.max(60,m.poiseMax);const Y=this.ring;this.arena={...Y};const a=this.him=this.add(this.foe.id,Y.x+this.gap,Y.z,-PI/2),q=a.f;q.F={...q.F,...this.B.F};q.speed=this.B.F.speed;q.max=q.hp=4000;q.dmg=20;q.poiseMax=q.poise=90;q.ai.st='hunt';q.ai.t=1.2;m.lock=q;}
  spawn(){}
  arenas(){}
  finds(){}
  near(){return this.over?null:{k:'stop',t:this.foe.stop};}
  use(){if(this.over||this.me.hp<=0)return;this.close(null);}
  jobLine(){return '';}
  // a breath between touches: he stands off, and nothing that lands then counts
  wait(s){this.brk=s;if(this.him&&this.him.f)this.him.f.hold=1;}
  update(dt){if(this.on&&this.brk>0){this.brk-=dt;const q=this.him.f,m=this.me,d=this.F.dist(q,m);if(!q.m){const a=Math.atan2(m.x-q.x,m.z-q.z);q.yaw+=Math.atan2(Math.sin(a-q.yaw),Math.cos(a-q.yaw))*Math.min(1,dt*6);if(d<4.2){const s=1.5*dt,x=q.x-Math.sin(a)*s,z=q.z-Math.cos(a)*s;if(this.open(x,z)&&Math.hypot(x-this.ring.x,z-this.ring.z)<this.ring.r-.6){q.x=x;q.z=z;}}}
      if(this.brk<=0&&!this.over){q.hold=0;q.ai.t=.5;m.lock=m.lock||q;}}
    return super.update(dt);}
  event(e){if(e.k==='seen'||e.k==='rage')return;if(e.k==='empty')return this.h.status('No flasks in a bout.',1400);super.event(e);
    if(e.k!=='hit'||this.over)return;const mine=e.f!==this.me;e.f.hp=e.f.max;if(this.brk>0||e.by!==this.me&&e.by!==this.him.f)return;this.touch(mine);}
  touch(mine){const i=mine?0:1,n=++this.pt[i],h=this.h;this.board();h.sound.piece&&h.sound.piece();if(n>=this.B.to)return this.close(mine);const L=mine?this.foe.yours:this.foe.his;this.card(mine?'Your touch':`${this.foe.name}’s touch`,L[this.say_++%L.length],!mine);this.wait(1.9);}
  // won = true / false, or null when he lowers his sword himself
  close(won){const h=this.h,r=h.rec(),S=r.spar||(r.spar={w:0,l:0});this.over={won};this.wait(9);if(won===null)this.card('Enough',this.foe.enough);
    else{S[won?'w':'l']++;const xp=won?this.B.xp:Math.round(this.B.xp*.4),up=gain(r,xp);h.sound.toll();this.card(won?'The bout is yours':`The bout is ${this.foe.name}’s`,`${this.pt[0]} to ${this.pt[1]} · ${xp} experience`,!won);h.fill({fun:won?30:20,social:14,energy:-10,hygiene:-8},won?'happy':undefined);h.skill&&h.skill('fitness',won?.4:.25);h.like(won?this.B.like:1.5);
      if(up)h.later(()=>h.status(`⭐ Level ${r.lvl}. ${r.pts} points to spend at a brazier.`,4200),4600);}
    h.save();h.later(()=>{if(this.on&&this.over)this.dark(()=>{if(this.on)this.finish(won);});},won===null?1500:3600);}
  finish(won){this.end();this.h.leave(won);}
  end(){if(this.sc)this.sc.style.display='none';this.arena=null;this.brk=0;super.end();this.him=null;}
  fell(){this.me.hp=this.me.max;}   // it never comes to that
  felled(f){f.hp=f.max;}
  board(){let s=this.sc;if(!s){s=this.sc=document.createElement('div');s.id='sparscore';s.style.cssText='position:absolute;left:50%;transform:translateX(-50%);bottom:calc(16px + env(safe-area-inset-bottom));padding:8px 18px;border-radius:14px;background:rgba(10,12,16,.72);border:1px solid rgba(201,176,120,.5);color:#f2ead6;font:700 15px system-ui,sans-serif;letter-spacing:.02em;white-space:nowrap;pointer-events:none;display:flex;gap:14px;align-items:center';this.ui().appendChild(s);}
    s.style.display='flex';const dots=n=>'<span style="letter-spacing:3px;color:#e8c46a">'+'●'.repeat(n)+'<span style="opacity:.28">'+'●'.repeat(Math.max(0,this.B.to-n))+'</span></span>';s.innerHTML=`<span>You ${dots(this.pt[0])}</span><span style="opacity:.4">|</span><span>${dots(this.pt[1])} ${this.foe.name}</span>`;}
  grade(){}
}
const SPAR_WEAR={...WARDROBE,doom:{...WARDROBE.doom,wear:{...WARDROBE.doom.wear,r:'longsword'}}};
