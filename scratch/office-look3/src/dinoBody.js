// How the Savage Land's animals move (tools/creatures/dinos.py made them, savageSim.js says what they do). No recorded clips: every foot is put down on the ground
// where the ground is, stays there while the body goes over it, and is picked up again; the back, neck and tail follow from that. Blows run on the fight's own clock
// (combatSim.js), so what is seen is what hits. DinoRig is sums on bones (test-dino-body.mjs walks them); DinoBody puts the skin on.
import {inCircle} from './centre.js';import * as THREE from 'three';
import {clone as skelClone} from 'three/addons/utils/SkeletonUtils.js';
const PI=Math.PI,cl=(v,a,b)=>v<a?a:v>b?b:v,sm=t=>{t=cl(t,0,1);return t*t*(3-2*t);},wrap=a=>Math.atan2(Math.sin(a),Math.cos(a)),V=()=>new THREE.Vector3(),Q=()=>new THREE.Quaternion();
// up over a..b, held, down over c..d
const env=(t,a,b,c,d)=>sm((t-a)/(b-a))*(1-sm((t-c)/(d-c)));
// legs: [upper, lower, (instep), foot, phase of its step]. walk / run: how much of a step each foot is down. bob, sway: how the back goes. calm: where the head is carried at rest
const TWO=[['thigh_l','shin_l','meta_l','foot_l',0],['thigh_r','shin_r','meta_r','foot_r',.5]],FOUR=[['thigh_l','shin_l',null,'foot_l',0],['arm_l','fore_l',null,'hand_l',.25],['thigh_r','shin_r',null,'foot_r',.5],['arm_r','fore_r',null,'hand_r',.75]];
// a horse has its hock too, and walks near hind, near fore, off hind, off fore
const STEED=[['thigh_l','shin_l','meta_l','foot_l',0],['arm_l','fore_l',null,'hand_l',.25],['thigh_r','shin_r','meta_r','foot_r',.5],['arm_r','fore_r',null,'hand_r',.75]];
export const GAITS={compy:{legs:TWO,duty:[.60,.36],lift:.30,bob:.05,sway:.05,tail:.30,quick:1.25},raptor:{legs:TWO,duty:[.62,.38],lift:.26,bob:.045,sway:.06,tail:.26,quick:1.05},rex:{legs:TWO,duty:[.66,.36],lift:.17,bob:.030,sway:.07,tail:.22,quick:.82,heavy:1},spino:{legs:TWO,duty:[.66,.38],lift:.16,bob:.03,sway:.07,tail:.22,quick:.82,heavy:1},
  trike:{legs:FOUR,duty:[.70,.50],lift:.13,bob:.018,sway:.035,tail:.14,quick:.9,graze:.62},stego:{legs:FOUR,duty:[.72,.56],lift:.12,bob:.016,sway:.045,tail:.22,quick:.85,graze:.40},para:{legs:FOUR,duty:[.64,.42],lift:.18,bob:.028,sway:.04,tail:.18,quick:1,graze:.85},horse:{legs:STEED,duty:[.62,.34],lift:.20,bob:.035,sway:.022,tail:.12,quick:1.0,graze:1.05},dog:{legs:STEED,duty:[.64,.38],lift:.17,bob:.026,sway:.030,tail:.20,quick:1.0,graze:1.25,trot:1},cat:{legs:STEED,duty:[.66,.38],lift:.15,bob:.018,sway:.040,tail:.26,quick:1.0,graze:1.2,trot:1},brachio:{legs:FOUR,duty:[.76,.68],lift:.10,bob:.010,sway:.03,tail:.16,quick:.7,graze:-.12},ptera:{fly:1}};
// what each blow does to the body, by seconds: hp hips pitch (+ = nose down), hz forward and hy up (in hip heights), hr roll, ht turn; nk, ny neck pitch and turn; hd head; jaw; tp, ty tail; fr front feet up; air off the ground
const ACTS={
  cnip:t=>({nk:-.25*env(t,0,.12,.16,.26)+.62*env(t,.14,.26,.36,.66),hd:.25*env(t,.14,.26,.4,.66),jaw:.75*env(t,.05,.18,.27,.34),hp:.10*env(t,.12,.26,.4,.66),hz:.06*env(t,.12,.26,.4,.66)}),
  cbite:t=>({nk:-.55*env(t,0,.26,.34,.46)+.60*env(t,.36,.50,.64,1.1),hd:-.25*env(t,0,.26,.34,.46)+.18*env(t,.38,.5,.66,1.1),jaw:.85*env(t,.06,.30,.46,.55),hp:-.08*env(t,0,.26,.34,.44)+.18*env(t,.36,.5,.68,1.1),hz:-.05*env(t,0,.26,.34,.44)+.16*env(t,.36,.5,.7,1.1),ny:.38*Math.sin((t-.62)*26)*env(t,.62,.68,.80,1.0),tp:-.15*env(t,.36,.5,.68,1.1)}),
  cjaws:t=>({hp:-.24*env(t,0,.5,.72,.88)+.40*env(t,.76,.92,1.15,1.8),nk:-.62*env(t,0,.5,.74,.90)+.92*env(t,.78,.94,1.16,1.8),hd:-.30*env(t,.1,.5,.74,.9)+.22*env(t,.8,.94,1.16,1.8),jaw:1.05*env(t,.16,.55,.90,1.0),hz:-.08*env(t,0,.5,.72,.86)+.24*env(t,.78,.94,1.2,1.8),hy:.04*env(t,.1,.5,.7,.86)-.17*env(t,.8,.94,1.2,1.8),ny:.42*Math.sin((t-1.12)*17)*env(t,1.12,1.22,1.42,1.7),tp:.2*env(t,0,.5,.72,.88)-.2*env(t,.8,.95,1.2,1.8)}),
  cpounce:t=>({hz:.34*env(t,.36,.52,.72,.95),hy:-.30*env(t,0,.24,.34,.46),hp:.12*env(t,0,.24,.32,.42)-.42*env(t,.36,.5,.72,.90),nk:.25*env(t,.4,.5,.75,.95),jaw:.8*env(t,.3,.42,.7,.86),air:.80*Math.max(0,Math.sin(cl((t-.36)/.50,0,1)*PI)),kick:env(t,.38,.52,.74,.88),arm:env(t,.36,.5,.8,1.0),tp:.3*env(t,.36,.5,.72,.9)}),
  ctail:t=>({ht:-.42*env(t,0,.42,.52,.72)+.95*env(t,.52,.80,.98,1.55),ty:-.42*env(t,0,.42,.52,.74)+.62*env(t,.55,.80,.96,1.45),hr:.10*env(t,.5,.75,.95,1.3),nk:-.12*env(t,.2,.5,.9,1.3),ny:.4*env(t,.1,.45,.9,1.4),jaw:.35*env(t,.4,.6,.9,1.2),hy:-.05*env(t,.1,.45,.9,1.3)}),
  ccharge:t=>({nk:.42*env(t,.1,.6,1.6,2.0),hd:.20*env(t,.1,.6,1.6,2.0),hp:.13*env(t,.1,.6,1.6,2.0),jaw:.6*env(t,.4,.8,1.5,1.8),hy:-.05*env(t,0,.5,1.6,2.0),ny:.1*Math.sin(t*9)*env(t,.5,.8,1.5,1.9)}),
  cbutt:t=>({nk:.42*env(t,0,.34,.40,.56)-.50*env(t,.44,.62,.72,1.15),hd:.30*env(t,0,.34,.4,.54)-.40*env(t,.44,.62,.74,1.15),hp:.10*env(t,0,.34,.42,.6)-.06*env(t,.5,.64,.74,1.1),hz:-.05*env(t,0,.3,.38,.5)+.14*env(t,.40,.58,.72,1.15)}),
  cstomp:t=>({hp:-.36*env(t,.1,.86,.98,1.14),nk:-.30*env(t,.1,.8,.98,1.14)+.32*env(t,1.0,1.18,1.36,2.0),fr:env(t,.2,.86,1.0,1.15),hy:.05*env(t,.1,.86,.98,1.14)-.10*env(t,1.06,1.18,1.36,2.0),jaw:.5*env(t,.5,.9,1.3,1.7),tp:.18*env(t,.1,.86,.98,1.14)}),
  croar:t=>({nk:.20*env(t,0,.3,.4,.6)-.42*env(t,.4,.75,1.7,2.3),hd:.16*env(t,.5,.8,1.7,2.2)+.03*Math.sin(t*47)*env(t,.6,.8,1.6,1.9),jaw:(1.0+.05*Math.sin(t*39))*env(t,.42,.72,1.65,2.1),hp:-.13*env(t,.35,.75,1.7,2.3),ny:.26*Math.sin((t-.7)*3.4)*env(t,.6,.9,1.6,2.1),tp:-.14*env(t,.35,.75,1.7,2.3)}),
  hit:t=>({nk:-.32*env(t,0,.06,.1,.34),ny:.30*env(t,0,.06,.12,.36),hr:.08*env(t,0,.06,.12,.36),jaw:.4*env(t,0,.05,.12,.36)}),hithead:t=>({nk:-.45*env(t,0,.07,.14,.44),ny:-.55*env(t,0,.07,.16,.46),jaw:.5*env(t,0,.05,.16,.44),hr:-.10*env(t,0,.07,.16,.44)}),
  stagger:t=>({nk:.55*env(t,.05,.35,1.2,1.7),ny:.35*Math.sin(t*4.2)*env(t,.1,.4,1.2,1.7),hr:.11*Math.sin(t*3.4)*env(t,.05,.3,1.2,1.7),hy:-.14*env(t,.05,.35,1.2,1.7),jaw:.35*env(t,.1,.3,1.3,1.7)}),knock:t=>({hr:.55*env(t,0,.22,.5,1.4),hy:-.30*env(t,0,.24,.6,1.5),nk:.3*env(t,0,.2,.7,1.5),ny:-.5*env(t,0,.2,.6,1.4),jaw:.6*env(t,0,.1,.6,1.2)}),die:()=>({})};
ACTS.cswipe=ACTS.ctail;export const acts=k=>ACTS[k];
const KEYS=['hp','hz','hy','hr','ht','nk','ny','hd','jaw','tp','ty','fr','air','kick','arm'];
// what a dog or a cat does with its body and holds (petWorld.js sets f.hold = {sit, down, paw} 0-1, f.wag, f.spin)
export class DinoRig{
  // B: bone objects by name, at rest and unturned; S: the creature's line in the catalogue; ground(x, z)
  constructor(kind,B,S,ground=()=>0){this.kind=kind;this.B=B;this.G=GAITS[kind];this.H=S.hip;this.ground=ground;this.ph=Math.random();this.t=Math.random()*20;this.hold={sit:0,down:0,paw:0};this.wag=0;this.go=0;this.v=0;this.yr=0;this.lie=0;this.side=Math.random()<.5?-1:1;this.p={};for(const k of KEYS)this.p[k]=0;this.look=0;this.graze=0;this.gait=0;
    this.R={};for(const n in S.bones)this.R[n]=V().fromArray(S.bones[n]);this.rest={};for(const n in B)this.rest[n]=B[n].position.clone();
    this.quad=this.G.legs===FOUR;this.L=(this.G.legs||[]).map(([a,b,m,f,o])=>{const R=this.R,A=m||f,hip=R[a],kn=R[b],an=R[A],ax=an.clone().sub(hip).normalize(),kp=kn.clone().sub(hip),pole=kp.addScaledVector(ax,-kp.dot(ax)).normalize();return {a,b,m,f,o,front:a[0]==='a'&&this.quad,s:a.endsWith('_l')?1:-1,l1:kn.distanceTo(hip),l2:an.distanceTo(kn),d1:kn.clone().sub(hip).normalize(),d2:an.clone().sub(kn).normalize(),dm:m?R[f].clone().sub(R[m]):null,pole,foot:R[f].clone(),y:0};});
    this.w={q1:Q(),q2:Q(),q3:Q(),qp:Q(),a:V(),b:V(),c:V(),d:V(),m:new THREE.Matrix4(),e:new THREE.Euler()};}
  turn(n,x=0,y=0,z=0){const b=this.B[n];if(b)b.rotation.set(x,y,z,'YXZ');}
  // fig: what the bones hang in (it stands at f.x, ground, f.z, turned to f.yaw, scaled). f: the creature
  step(f,dt,fig,{look=null}={}){const G=this.G,P=this.p;this.t+=dt;dt=Math.min(dt,.1);if(G.fly)return this.fly(f,dt);const H=this.H,k=1-Math.exp(-dt*20),vf=(f.vx||0)*Math.sin(f.yaw)+(f.vz||0)*Math.cos(f.yaw);
    if(this.yaw==null)this.yaw=f.yaw;const yr=dt>0?wrap(f.yaw-this.yaw)/dt:0;this.yaw=f.yaw;this.yr+=(cl(yr,-3,3)-this.yr)*(1-Math.exp(-dt*7));this.v+=(vf-this.v)*(1-Math.exp(-dt*12));
    const down=f.hp<=0||f.out,sc=(f.big||1)*(f.scale||1),v=Math.abs(this.v)/sc,ve=v+Math.abs(this.yr)*H*.32;this.lie+=((down?1:0)-this.lie)*(1-Math.exp(-dt*(down?(f.hp<=0?3.2:2.4):1.5)));if(this.lie<.002)this.lie=0;
    // ---- the blow
    const A=!down&&f.m&&ACTS[f.m],T=A?A(f.t):{};for(const q of KEYS)P[q]+=((T[q]||0)-P[q])*k;const lie=sm(this.lie),up=1-lie,hd=this.hold,ho=f.hold;for(const q in hd)hd[q]+=((ho&&!down?ho[q]||0:0)-hd[q])*(1-Math.exp(-dt*(q==='paw'?9:5.5)));this.wag+=((f.wag||0)-this.wag)*(1-Math.exp(-dt*4));const sit=sm(hd.sit),low=sm(hd.down),tuck=Math.min(1,sit+low);
    // ---- the step: long and quick enough that a planted foot stays where it is
    const vn=v/Math.sqrt(9.81*H),run=sm((vn-.45)/.7);this.gait=run;const D=G.duty[0]+(G.duty[1]-G.duty[0])*run,S=H*cl(.34+.85*vn,.34,1.55)*D*1.25/G.quick;this.go+=(cl(ve/(.10*H+.05),0,1)*up-this.go)*(1-Math.exp(-dt*8));this.ph=(this.ph+(ve>.02?ve*D/S*dt:0))%1;const go=this.go,ph=this.ph,dir=Math.sign(this.v)||1,share=ve>1e-3?v/ve:0,c2=Math.cos(4*PI*(ph-(this.quad?0:run*D*.5))),s1=Math.sin(2*PI*(ph+(this.quad?0:.25-D*.5))),c1=this.quad?-s1:Math.cos(2*PI*ph),two=this.quad?0:1,br=Math.sin(this.t*(down?1.1:1.7)*(H>2?.7:1.2));
    const gz=!A&&!down&&G.graze&&f.st==='graze'&&!f.to&&v<.2&&(f.wait||0)>1.2?1:0;this.graze+=(gz-this.graze)*(1-Math.exp(-dt*1.6));const chew=this.graze*Math.sin(this.t*5.2)*.09;
    let lk=0;if(look&&!down)lk=cl(wrap(Math.atan2(look.x-f.x,look.z-f.z)-f.yaw),-1.15,1.15);this.look+=(lk*(1-this.graze)-this.look)*(1-Math.exp(-dt*4));
    // the ground under it: the back lies along the slope, the feet each find their own
    const sy=Math.sin(f.yaw),cy=Math.cos(f.yaw),g0=this.ground(f.x,f.z),reach=H*(this.quad?.75:.3)*sc,slope=cl(Math.atan2(this.ground(f.x+sy*reach,f.z+cy*reach)-this.ground(f.x-sy*reach,f.z-cy*reach),2*reach),-.4,.4)*(this.quad?1:.35);
    // on a hillside one side's ground is lower: the body comes down until that leg reaches it, and the uphill leg bends
    let dip=0;for(const L of this.L)dip=Math.min(dip,(this.ground(f.x+(L.foot.x*cy+L.foot.z*sy)*sc,f.z+(L.foot.z*cy-L.foot.x*sy)*sc)-g0)/sc);this.low=(this.low||0)+(cl(dip,-.24*H,0)-(this.low||0))*k;
    // weight: each foot that lands sends a jolt up through it, and what hangs off the body (neck, tail) goes on when the body stops
    const hv=G.heavy?1:0,jolt=hv*go*Math.exp(-((ph*2)%1)*7)*(1+run),lag=n=>Math.cos(4*PI*(ph-(this.quad?0:run*D*.5))-n);{const a=dt>0?cl((this.v-(this.pv??this.v))/dt/H,-4,4):0;this.pv=this.v;this.sv=(this.sv||0)+(-(this.sx||0)*46-(this.sv||0)*6.5-a*hv*1.6)*dt;this.sx=cl((this.sx||0)+this.sv*dt,-.22,.22);}
    // ---- the back
    const h=this.B.hips,r=this.rest.hips;h.position.set(r.x+s1*G.sway*.5*H*go*up,r.y+this.low*up+H*(P.hy-G.bob*(.5+.5*c2)*go*(1+run*(1+hv*.9))-.02*go*run-jolt*.010)*up+P.air*H*(up)-lie*(r.y-H*(this.quad?.30:.24))+(br*.006*H*(1-go)),r.z+P.hz*H*up);if(tuck>.001){h.position.y-=((r.y-H*.29)*sit+(r.y-H*.31)*low)*up;h.position.z+=H*(-.05*sit+.02*low)*up;}
    this.turn('hips',(P.hp-slope+(run*(two?.12:.05)+c2*(.018+.03*run*two)*go)-sit*.66)*up,P.ht-c1*G.sway*(1+run*.5)*go*up,(P.hr+(two?1:-1)*s1*G.sway*.6*go)*up+lie*1.38*this.side+(f.spin||0)*this.side);
    this.turn('spine',(-P.hp*.15+br*.008)*up,c1*G.sway*.6*go*up+cl(this.yr*.10,-.2,.2),-(two?1:-1)*s1*G.sway*.3*go*up);this.turn('chest',(-P.hp*.25-c2*.02*go+br*.010)*up,c1*G.sway*.6*go*up+cl(this.yr*.12,-.22,.22)-lie*.06*this.side,-(two?1:-1)*s1*G.sway*.3*go*up);
    // ---- neck, head, jaw: the head is held still while the body moves under it, and looks at what matters
    const sl=slope*.5+c2*.02*go,n=(P.nk+this.graze*G.graze*1||0)*up+P.hp*-.35*up+(two*run*.26*go+this.sx*1.4+hv*lag(.9)*(.014+.05*run)*go)*up,ty=(this.look*.9+P.ny)*up-lie*.10*this.side,idle=(1-go)*(1-this.graze)*up;const wob=Math.sin(this.t*.43)*.13*idle*(look?0:1),nod=Math.sin(this.t*.31+2)*.05*idle;
    this.turn('neck1',n*.42+sl*.4+nod+(sit*.36-low*.10)*up,ty*.34+wob*.4);this.turn('neck2',n*.38+sl*.3+nod*.6+(sit*.28-low*.06)*up,ty*.34+wob*.4);this.turn('head',P.hd*up-(two*run*.28*go+hv*lag(1.6)*(.012+.04*run)*go)*up+n*.10+sl*.3-this.graze*(G.graze||0)*.12+sit*.12*up,ty*.32+wob*.5,wob*.35);this.turn('jaw',cl(P.jaw*.62+(lie?.10*lie:0)+Math.max(0,chew)+(f.out?0:Math.max(0,br)*.02)+jolt*.05+hv*run*go*(.16+.05*lag(1.2)),0,.8));
    // ---- the tail: a wave that runs down it, and swings out against a turn
    for(let i=1;i<=4;i++){const w=Math.sin(2*PI*ph-i*.75)*G.tail*.34*go*up+Math.sin(this.t*.8-i*.6)*.045*(1-go)*(down?.3:1);this.turn('tail'+i,((i===1?sit*.62:0)+-P.tp*.4-P.hp*.10+slope*.2+(hv?lag(i*.8)*(.014+.045*run)*go:c2*.015*go)-this.sx*.35)*up+Math.sin(this.t*.6-i*.5)*.012,w+Math.sin(this.t*15-i*.5)*this.wag*(.30+.10*i)*(1-lie)+P.ty*(i===1?.30:.38)+cl(-this.yr*.13,-.24,.24)*up+lie*.05*this.side,0);}
    // the little arms of the two-legged
    if(!this.quad)for(const [s,q] of [[1,'_l'],[-1,'_r']]){this.turn('arm'+q,-.12*br+(.10*Math.sin(2*PI*ph+(s>0?PI:0))*go)-P.arm*1.0+.25*run,-s*P.arm*.3,s*(lie*.3));this.turn('fore'+q,-.25*run-P.arm*.5+.05*br);}
    // ---- the legs
    const root=this.B.root;for(let o=root;o;o=o.parent){o.updateMatrix();if(o===fig)break;}fig.updateMatrixWorld(true);const inv=this.w.m.copy(fig.matrixWorld).invert();
    for(const L of this.L){let p=(ph+L.o+(this.quad&&run>.5?(L.front?.25:0):0)+(G.trot&&L.a[0]==='a'?.25*sm((vn-.28)/.2):0))%1,z=0,y=0,roll=0,toe=0;if(p<D){const s=p/D;z=S*(.5-s)*share*dir*go;roll=sm((s-.62)/.38)*.55*go*(L.m?1:0);}else{const s=(p-D)/(1-D),e=s*s*(3-2*s);z=S*(e-.5)*share*dir*go;y=Math.sin(PI*Math.pow(s,.85))*G.lift*H*go*(.65+(this.quad?.7:1.35)*run);roll=(.55*(1-sm(s*1.6))+.9*Math.sin(PI*s)*(.5+.5*run)-.35*sm((s-.65)/.35)*(1-sm((s-.95)/.05)))*go*(L.m?1:0);toe=Math.sin(PI*s)*.75*go;}
      const F=this.w.a.copy(L.foot);F.x*=1-(this.quad?.06:.38)*go*Math.min(1,v/(.5*H));F.z+=z;const wx=f.x+(F.x*cy+F.z*sy)*sc,wz=f.z+(F.z*cy-F.x*sy)*sc;F.y+=y+cl((this.ground(wx,wz)-g0)/sc,-.30*H,.30*H);
      if(P.air>.01){F.y+=P.air*H;F.z+=P.kick*H*.42;F.y+=P.kick*H*.16;roll-=P.kick*.5;}if(L.front&&P.fr>.01){F.y+=P.fr*H*.44;F.z+=P.fr*H*.07;}
      if(tuck>.001){if(L.a[0]==='t'){F.z+=H*(.30*sit+.36*low);F.x*=1+.28*tuck;roll-=1.28*tuck;toe-=.1*tuck;}else{F.z+=H*(-.01*sit+.33*low);F.y+=.015*H*low;if(L.s<0&&hd.paw>.01){F.y+=hd.paw*H*.46;F.z+=hd.paw*H*.17;}}}
      this.leg(L,F,roll,toe,inv,up);}
    root.updateMatrixWorld(true);}
  // two bones to a point, the knee on the side it is made to bend
  leg(L,F,roll,toe,inv,up){const W=this.w,B=this.B,A=W.b.copy(F);if(L.dm){const d=W.c.copy(L.dm),c=Math.cos(roll),s=Math.sin(roll);A.set(F.x-d.x,F.y-(d.y*c-d.z*s),F.z-(d.y*s+d.z*c));}
    const a=B[L.a],hip=W.c.setFromMatrixPosition(a.matrixWorld).applyMatrix4(inv),ax=W.d.copy(A).sub(hip),max=(L.l1+L.l2)*.997;let d=ax.length();ax.divideScalar(d||1);d=cl(d,Math.abs(L.l1-L.l2)*1.02+.001,max);
    const pole=this._p||(this._p=V()),k1=this._k||(this._k=V()),u=this._u||(this._u=V());pole.copy(L.pole).addScaledVector(ax,-L.pole.dot(ax)).normalize();const co=cl((L.l1*L.l1+d*d-L.l2*L.l2)/(2*L.l1*d),-1,1),si=Math.sqrt(1-co*co);k1.copy(ax).multiplyScalar(co).addScaledVector(pole,si);u.copy(ax).multiplyScalar(d).addScaledVector(k1,-L.l1).normalize();
    a.parent.matrixWorld.decompose(this._x||(this._x=V()),W.qp,this._s||(this._s=V()));const fq=this._f||(this._f=Q());inv.decompose(this._x,fq,this._s);W.qp.premultiply(fq);   // the parent's turn, in the animal's own frame
    W.q1.setFromUnitVectors(L.d1,k1);W.q2.setFromUnitVectors(L.d2,u);const E=this._e||(this._e=new THREE.Euler()),I=this._i||(this._i=Q());
    const set=(b,q)=>{b.quaternion.copy(q);if(up<1)b.quaternion.slerp(I.identity(),1-up);};set(a,W.qp.clone().invert().multiply(W.q1));set(B[L.b],W.q1.clone().invert().multiply(W.q2));
    if(L.m){W.q3.setFromEuler(E.set(roll,0,0));set(B[L.m],W.q2.clone().invert().multiply(W.q3));const t=Q().setFromEuler(E.set(toe,0,0));set(B[L.f],W.q3.clone().invert().multiply(t));}else set(B[L.f],W.q2.clone().invert().multiply(W.q3.setFromEuler(E.set(toe*.5,0,0))));}
  // the one that flies: a few beats, then a long glide on spread wings, banking into the turn
  fly(f,dt){const dead=f.hp<=0,B=this.B,c=(this.t*.13+this.ph)%1,beat=dead?0:f.flap??env(c,0,.08,.34,.46);this.lie+=((dead?1:0)-this.lie)*(1-Math.exp(-dt*2));this.fb=(this.fb||0)+(beat-(this.fb||0))*(1-Math.exp(-dt*3));this.wp=(this.wp||0)+dt*(6+3*beat);const w=Math.sin(this.wp)*this.fb,l=Math.sin(this.wp-.9)*this.fb,gl=.10*(1-this.fb)*(1-this.lie);
    const yr=dt>0&&this.yaw!=null?wrap(f.yaw-this.yaw)/dt:0;this.yaw=f.yaw;this.yr+=(cl(yr,-2,2)-this.yr)*(1-Math.exp(-dt*3));B.hips.position.copy(this.rest.hips);B.hips.position.y+=-w*.09;this.turn('hips',-.06*this.fb,0,-this.yr*.75*(1-this.lie));this.turn('chest',.04*w);this.turn('neck1',-.15+.05*l,this.look*.3);this.turn('neck2',.05,this.look*.3);this.turn('head',.12+.04*l,Math.sin(this.t*.5)*.25);const A=f.m&&ACTS[f.m]?ACTS[f.m](f.t):{};this.turn('jaw',cl((A.jaw||0)*.5,0,.6));this.turn('tail1',.05*l);
    for(const [s,q] of [[1,'_l'],[-1,'_r']]){this.turn('wing'+q,0,-s*(.10*this.fb*(1-w))-s*this.lie*.5,s*(w*.62+gl-this.lie*.12));this.turn('fore'+q,0,-s*this.lie*.6,s*(l*.42-gl*.6));this.turn('tip'+q,0,0,s*(l*.30));this.turn('leg'+q,-.10+.05*l);}}
}
export class DinoBody{
  // full and far: the two loaded models (gltf). One skeleton moves both skins; which one shows is lod()
  constructor(kind,full,far,S,ground,scene){this.kind=kind;const fig=this.fig=skelClone(full.scene);fig.userData.noMerge=true;fig.userData.area='savage';const B={};fig.traverse(o=>{if(o.isBone)B[o.name]=o;});this.near=[];fig.traverse(o=>{if(o.isSkinnedMesh){o.castShadow=o.receiveShadow=true;o.frustumCulled=false;this.near.push(o);}});
    const host=this.near[0]&&this.near[0].parent||fig;this.far=[];if(far)far.scene.traverse(o=>{if(!o.isSkinnedMesh)return;const m=new THREE.SkinnedMesh(o.geometry,o.material);m.castShadow=m.receiveShadow=true;m.frustumCulled=false;m.position.copy(o.position);m.quaternion.copy(o.quaternion);m.scale.copy(o.scale);host.add(m);m.bind(new THREE.Skeleton(o.skeleton.bones.map(b=>B[b.name]),o.skeleton.boneInverses),o.bindMatrix);m.visible=false;this.far.push(m);});
    this.rig=new DinoRig(kind,B,S,ground);this.B=B;this.S=S;scene.add(fig);fig.visible=false;}
  lod(d){this.in=inCircle(d,this.in);const f=!this.in&&this.far.length;for(const m of this.near)m.visible=!f;for(const m of this.far)m.visible=!!f;}
  pose(f,dt,o){this.rig.step(f,dt,this.fig,o);}
  // a saddle on its back: seat metres up, over the shoulders of the two-legged, the middle of the four-legged
  carry(g,seat){const b=this.B.spine;if(!b)return;b.add(g);g.position.set(0,seat-this.S.bones.spine[1],0);}
}
