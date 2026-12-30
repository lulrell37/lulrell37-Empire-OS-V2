// A fighter's body: the figure's skeleton driven by the fight's own clock (combatSim.js clipAt), so the frame that is seen is the frame that hits. Between moves
// he stands on guard, walks and circles in eight directions with his arms kept on guard, sprints, or holds the shield up.
import {unturn} from './contact.js';
import * as THREE from 'three';
import {clipNamed,upperOf,lowerOf} from './anim.js';import {clipAt,MOVES} from './combatSim.js';
export const WALKS=['Sword_Idle','Idle_Shield_Loop','Jog_Fwd_Loop','Jog_Bwd_Loop','Jog_Left_Loop','Jog_Right_Loop','Jog_Fwd_L_Loop','Jog_Fwd_R_Loop','Jog_Bwd_L_Loop','Jog_Bwd_R_Loop','Walk_Fwd_Loop','Walk_Bwd_Loop','Walk_L_Loop','Walk_R_Loop','Sprint_Loop','Zombie_Idle_Loop','Zombie_Walk_Fwd_Loop','Spell_Simple_Idle_Loop','GroundSit_Enter','GroundSit_Idle_Loop','GroundSit_Exit','PickUp_Kneeling','Interact','Push_Loop','Celebration','Idle_FoldArms_Loop','PunchKick_Enter','NinjaJump_Idle_Loop','NinjaJump_Land','Crouch_Idle_Loop','Idle_No_Loop','Idle_Talking_Loop'];
// what a man on the Savage Land does with his hands (savagePlay.js)
export const WILDCLIPS=['Idle_Loop','Walk_Loop','TreeChopping_Loop','Mining_Loop','Farm_Harvest','Farm_PickingTree','Drink','Consume','Fixing_Kneeling','Idle_Torch_Loop','Swim_Fwd_Loop','Swim_Idle_Loop','Driving_Loop','Sitting_Idle_Loop','Crouch_Fwd_Loop','Bow_Aim_Neutral','Chest_Open','Farm_ScatteringSeeds'];
const cl=(v,a,b)=>v<a?a:v>b?b:v,wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
// the way of walking for a direction seen from the body (0 = ahead, + = to his left)
export function gait(a,v){const fast=v>2.6,k=Math.round(a/(Math.PI/4));if(fast)return ['Jog_Fwd_Loop','Jog_Fwd_L_Loop','Jog_Left_Loop','Jog_Bwd_L_Loop','Jog_Bwd_Loop','Jog_Bwd_R_Loop','Jog_Right_Loop','Jog_Fwd_R_Loop'][(k+8)%8];return ['Walk_Fwd_Loop','Walk_L_Loop','Walk_Bwd_Loop','Walk_R_Loop'][(Math.round(a/(Math.PI/2))+4)%4];}
const PACE={Jog:3.9,Walk:1.45,Spri:6.2,Zomb:.85};
export class FightBody{
  // anims: the combat clips; the figure keeps its own library for everything else
  constructor(fig,anims,kind='man'){this.fig=fig;this.anims=anims;this.kind=kind;this.t=0;this.lean=0;}
  get model(){const b=this.fig.userData.rigged;return b&&b.active;}
  set(m,layer,clip,time,fade,w=1){const L=m.fb||(m.fb={}),cur=L[layer];if(!clip){if(cur){cur.a.fadeOut(fade);L[layer]=null;}return;}if(!cur||cur.clip!==clip){const a=m.mixer.clipAction(clip);a.enabled=true;a.reset();a.setLoop(THREE.LoopRepeat,Infinity);a.timeScale=0;a.setEffectiveWeight(w);a.play();if(cur&&fade>0){a.fadeIn(fade);cur.a.fadeOut(fade);}else if(cur)cur.a.stop();L[layer]={clip,a};}L[layer].a.time=Math.min(Math.max(0,time),clip.duration-1e-4);}
  // f = the fighter (combatSim), idle = {clip} something he is doing out of a fight ('sit' at a brazier, 'pick' something up)
  pose(f,dt,over=null){const m=this.model;if(!m)return false;if(m.cur){m.cur.stop();m.cur=null;m.curName=null;}if(m.upperA){m.upperA.stop();m.upperA=null;}this.t+=dt;const A=this.anims,C=n=>clipNamed(A,n);
    if(over){const c=C(over.clip);if(c)this.set(m,'a',c,over.loop?this.t%c.duration:Math.min(over.t||0,c.duration-.001),over.fade??.25);this.set(m,'u',null,0,.2);}
    else if(f.m){const M=MOVES[f.m==='die'&&f.lay&&MOVES[f.lay]?f.lay:f.m],[n,t]=clipAt(M,f.t/(M.hit?f.w.heft:1)),c=C(n);const fresh=this.last!==f.m+f.n0;if(c)this.set(m,'a',c,t,f.m==='hit'||f.m==='hithead'?.05:.11);this.set(m,'u',null,0,.1);
      if(f.m==='drink'){}}   // knocked out in one of the family's falls (f.lay): the clip under batPose's lying pose is that fall's own, not Death01, whose tilt came on top and put his chest and head in the ground
    // nothing near to be afraid of: he walks like anyone
    else if(this.easy){const v=f.walk||0,astern=v>=.25&&Math.abs(wrap(Math.atan2(f.vx,f.vz)-f.yaw))>2,n=v<.25?'Idle_Loop':astern?(v>2.6?'Jog_Bwd_Loop':'Walk_Bwd_Loop'):v>4.9?'Sprint_Loop':v>2.6?'Jog_Fwd_Loop':'Walk_Loop',c=C(n);if(v>.25)this.ph=((this.ph||0)+dt*cl(v/PACE[n.slice(0,4)],.5,1.7))%1e6;if(c)this.set(m,'a',c,(v>.25?this.ph:this.t)%c.duration,.2);this.set(m,'u',null,0,.2);}
    else{const v=f.walk||0,br=this.kind==='brawl'&&!f.guard,uT=c=>br?.60+.055*Math.sin(this.t*2.6):this.t%c.duration,husk=this.kind==='husk',guard=f.guard,up=C(guard?'Idle_Shield_Loop':this.kind==='brawl'?'PunchKick_Enter':husk?'Zombie_Idle_Loop':this.kind==='hexer'?'Spell_Simple_Idle_Loop':'Sword_Idle');
      if(v>.25){const n=husk?'Zombie_Walk_Fwd_Loop':f.run?'Sprint_Loop':gait(wrap(Math.atan2(f.vx,f.vz)-f.yaw),v),c=C(n),p=PACE[n.slice(0,4)]*(f.scale||1);this.ph=((this.ph||0)+dt*cl(v/p,.5,1.7))%1e6;const t=this.ph%c.duration;if(husk||f.run){this.set(m,'a',c,t,.16);this.set(m,'u',null,0,.16);}else{this.set(m,'a',lowerOf(c),t,.16);this.set(m,'u',upperOf(up),uT(up),.16);}}
      else{this.set(m,'a',up,uT(up),.2);this.set(m,'u',null,0,.2);}}
    unturn(m);if(m.stance)m.stance.reset();if(m.relax)m.relax.reset();m.mixer.update(dt);if(m.relax){m.relax.keep(m.mixer);m.relax.lift(over&&/^Swim_/.test(over.clip)?0:1);}   // the soles on the ground, as rigged.js does for every other clip
    m.root.position.set(0,0,0);const b=this.fig.userData.rigged,w=b.face&&b.face.step(dt,{near:true});return true;}
  // back to his own clips
  free(){const b=this.fig.userData.rigged;if(!b)return;for(const m of Object.values(b.models)){if(m.fb)for(const k in m.fb)if(m.fb[k])m.fb[k].a.stop();m.fb=null;m.curName=null;m.cur=null;}}
}
