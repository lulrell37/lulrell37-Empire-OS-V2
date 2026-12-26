// How a person walks (owner, 2026-12-26: "most of the walks look the same… they all walk weird with their arms pointed like the old way they used to stand"). Every walk used to be the same recorded
// clip with small turns on top. Here a walk is worked out on THAT body, like the stance (stance.js, whose joints, clearances and arms it uses): each foot is planted and stays where it is on the
// ground while the body goes over it, rolls off the ball and swings through; the hips ride over the leg that carries, the shoulders go against the hips, the arms hang from them and swing clear of
// the hips and clothes. u = how far through one full stride (two steps) the left foot is, 0 = it lands. x = their left, y = up, z = forward, metres and degrees.
import * as THREE from 'three';
import {Stance} from './stance.js';import {WALK_FOR} from './simWho.js';
const PI2=Math.PI*2,D=Math.PI/180,cl=(v,a,b)=>v<a?a:v>b?b:v,mix=(a,b,t)=>a+(b-a)*t,ease=t=>{t=cl(t,0,1);return t*t*(3-2*t);},V=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z),Z=V(0,0,1),SIDES=[['l',1],['r',-1]],E=(x,y,z)=>new THREE.Quaternion().setFromEuler(new THREE.Euler(x,y,z,'YXZ'));
// step = how long a stride for the speed, width = between the feet, toe = turned out, lift = foot off the ground, swingOut = the free leg going round, strike / off = foot's angle as it lands / leaves,
// bend = knees kept soft (0..1), glide = no up and down (0..1), bob = extra up and down; tilt / sway / shift / twist = hips tipped forward, side to side, over the standing leg, turned with the step;
// lean / chest / neck = side-on curve, sh / dip = shoulders turned against the hips / dropped; arm = swing each way, back = where it swings about, elbow / fold = bent at rest / more as it comes forward, out = away from the body
const N={step:1,width:.1,toe:6,lift:.045,swingOut:.012,strike:-15,off:36,bend:.16,glide:.28,bob:0,tilt:2,sway:3.5,shift:.02,twist:5,lean:2.5,chest:-1,neck:0,sh:6,dip:1,arm:21,back:-3,elbow:16,fold:13,out:0,clav:0,nod:1,tip:0,hitch:0,arms:['hang','hang']};
export const GAITS={natural:{},
  swagger:{step:1.06,width:.17,toe:15,bend:.42,bob:.018,sway:5,shift:.034,twist:6,lean:-3,chest:-5,neck:-1,sh:13,dip:9,arm:27,back:-6,elbow:24,fold:18,out:11,tip:4,hitch:.5},
  confident:{step:1.07,width:.09,lift:.05,bend:.08,tilt:3,lean:0,chest:-6,neck:-3,sh:9,arm:31,elbow:14,fold:16,out:3,clav:-2,twist:7},
  sexy:{step:1.04,width:-.035,toe:3,lift:.05,swingOut:.06,strike:-9,bend:.1,tilt:10,sway:12,shift:.05,twist:13,lean:-1,chest:-8,neck:-1,sh:11,dip:4,arm:24,back:-9,elbow:15,fold:10,out:7,clav:-3,tip:3},
  runway:{step:1.12,width:-.015,toe:1,lift:.085,swingOut:.03,strike:-7,bend:0,bob:.012,tilt:5,sway:8,shift:.03,twist:9,lean:-6,chest:-6,neck:-4,sh:4,dip:0,arm:9,back:-15,elbow:7,fold:3,out:4,clav:-4,nod:0},
  smooth:{step:1.02,width:.1,toe:10,lift:.03,bend:.65,glide:.85,sway:3,shift:.026,twist:5,lean:-5,chest:2,neck:1,sh:7,dip:3,arm:13,back:-2,elbow:22,fold:9,out:3,tip:3,arms:['hang','pocket']},
  tough:{step:.96,width:.25,toe:19,lift:.04,bend:.36,bob:.01,tilt:-1,sway:3,shift:.045,twist:3,lean:4,chest:3,neck:3,sh:15,dip:7,arm:19,back:2,elbow:32,fold:8,out:21,clav:3},
  bouncy:{step:.86,width:.09,lift:.085,strike:-4,off:46,bend:.12,bob:.05,sway:4,lean:0,chest:-4,neck:-3,sh:8,arm:29,back:-3,elbow:44,fold:26,out:6,nod:3,tip:2},
  relaxed:{step:.98,width:.13,toe:14,lift:.028,bend:.34,sway:4,shift:.03,lean:-4,chest:6,neck:5,sh:4,dip:2,clav:-2,tip:2,arms:['pocket','pocket']},
  hurried:{step:.88,width:.08,toe:4,lift:.055,strike:-18,off:42,bend:.3,lean:10,chest:1,neck:-7,sh:10,twist:8,arm:23,back:-6,elbow:80,fold:10,out:5},
  shy:{step:.72,width:.05,toe:-5,lift:.03,strike:-8,off:26,bend:.26,sway:2.5,lean:4,chest:8,neck:15,sh:2,arm:7,back:4,elbow:12,fold:3,clav:3,tip:4,arms:['hang','elbow']},
  proud:{step:1.04,width:.1,toe:12,lift:.045,bend:0,tilt:4,sway:2,lean:-3,chest:-9,neck:-5,sh:3,clav:-3,nod:0,arms:['backA','backB']},
  tired:{step:.7,width:.13,toe:9,lift:.012,strike:-3,off:24,bend:.55,bob:.008,tilt:-5,sway:5,shift:.034,lean:9,chest:14,neck:15,sh:2,dip:3,arm:9,back:5,elbow:6,fold:2,clav:-7,nod:3,tip:4},
  goofy:{step:1.06,width:.2,toe:26,lift:.2,swingOut:.05,strike:-26,off:48,bend:.35,bob:.045,sway:9,shift:.04,twist:12,lean:-5,chest:2,neck:-2,sh:17,dip:8,arm:50,back:8,elbow:36,fold:34,out:18,nod:7,tip:9},
  soldier:{step:1.06,width:.09,toe:8,lift:.07,strike:-20,bend:0,sway:1,shift:.012,twist:2,lean:0,chest:-7,neck:-4,sh:3,dip:0,arm:42,back:2,elbow:3,fold:0,clav:-3,nod:0},
  old:{step:.6,width:.15,toe:14,lift:.02,strike:-5,off:20,bend:.75,glide:.3,tilt:-6,sway:4,shift:.035,twist:3,lean:15,chest:13,neck:-9,sh:2,dip:2,arm:8,back:6,elbow:44,fold:5,out:6,clav:2,arms:['hang','backB']},
  limp:{step:.78,width:.13,toe:10,lift:.03,bend:.3,sway:5,shift:.045,lean:4,chest:2,neck:2,sh:4,dip:6,arm:13,back:0,elbow:22,fold:6,out:5,limp:1}};
export const gaitOf=(who,outfit,child)=>{const k=who&&((who.walkBy&&outfit&&who.walkBy[outfit])||who.walk),n=Object.hasOwn(GAITS,k||'')&&!(child&&WALK_FOR[k])?k:'natural',f=who&&who.feel!=null?who.feel:1,g=GAITS[n],o={...N,limp:0,name:n+f};for(const q in g)o[q]=typeof g[q]==='number'?(N[q]||0)+(g[q]-(N[q]||0))*f:f>=.35?g[q]:N[q];return o;};

export class Gait extends Stance{
  constructor(h,seed){super(h,seed);this.u=0;this.own=1+((this.seed%17)/16-.5)*.16;}   // no two people swing quite alike
  // one foot at u: its ankle, how it is turned, and how much of the body it carries
  foot(e,g,u,o,C,d){const J=this.J,A=C*d/2,an=J['foot_'+e],ba=J['ball_'+e]||V(an.x,.02,an.z+.12),lame=o.limp&&e==='r'?o.limp:0,off=o.off*(1-.55*lame)*D,st=o.strike*(1-.6*lame)*D;let z,th,x=g*o.width/2,up=0;const on=u<d;
    if(on){const s=u/d;z=A*(1-2*s);th=s<.16?st*(1-ease(s/.16)):s>.52?off*Math.pow((s-.52)/.48,1.8):0;}
    else{const t=(u-d)/(1-d),v=-2*A*(1-d)/d,t2=t*t,t3=t2*t;z=(2*t3-3*t2+1)*-A+(t3-2*t2+t)*v+(-2*t3+3*t2)*A+(t3-t2)*v;th=mix(off,st,ease(t*1.25));up=o.lift*(1-.5*lame)*Math.pow(Math.sin(Math.PI*cl(t*.96+.04,0,1)),1.3);x+=g*o.swingOut*Math.sin(Math.PI*t);}
    const yaw=g*o.toe*D,pv=th>0?V(0,-an.y+.004,ba.z-an.z):V(0,-an.y+.004,-.045),r=E(th,0,0),k=pv.clone().sub(pv.clone().applyQuaternion(r));      // rolled about the ball, or the heel
    k.applyQuaternion(E(0,yaw,0));return{a:V(x+k.x,an.y+k.y+up,an.z+z+k.z),R:E(th,yaw,0),ball:E(th>0&&on?th*.35:th*.8,yaw,0),yaw};}
  solveWalk(o,u,C,d){const J=this.J,R={},P={},T=this.t,child=(c,q)=>P[q].clone().add(J[c].clone().sub(J[q]).applyQuaternion(R[q])),lag=(u-d/2)*PI2,co=Math.cos(u*PI2),hip=Math.cos((u-d*.42)*PI2),over=Math.cos(lag),two=Math.cos(2*u*PI2),br=Math.sin(T*1.6+this.seed),f=this.sex==='f'?1:.75;
    const lame=o.limp?Math.max(0,-over)*o.limp:0,roll=(o.sway*f*hip*D)+lame*5*D,tw=-o.twist*f*co*D,sx=(o.shift*over)*(this.hw/.09)-lame*.02,sy=o.sh*co*D,dip=-o.dip*Math.sin(u*PI2+.5)*D+(o.hitch?-o.hitch*3*Math.max(0,over)*D:0),le=o.lean*D,ch=o.chest*D,ne=o.neck*D;
    R.pelvis=E(o.tilt*D+le*.45,tw,roll);const F={l:this.foot('l',1,u%1,o,C,d),r:this.foot('r',-1,(u+.5)%1,o,C,d)};
    // the hips as high as the legs let them: over the straight standing leg, lower as they part
    const soft=.997-.03*o.bend,ys=[];let low=9;for(const [e] of SIDES){const a=F[e].a,L=J['thigh_'+e].distanceTo(J['calf_'+e])+J['calf_'+e].distanceTo(J['foot_'+e]),k=J['thigh_'+e].clone().sub(J.pelvis).applyQuaternion(R.pelvis),dx=sx+k.x-a.x,dz=J.pelvis.z+k.z-a.z,l=L*soft;ys.push(a.y+Math.sqrt(Math.max(.02,l*l-dx*dx-dz*dz))-k.y);low=Math.min(low,J['foot_'+e].y+Math.sqrt(Math.max(.02,l*l-C*C*d*d*.2))-k.y);}
    const m=Math.min(...ys),k=.014;let y=m-k*Math.log(ys.reduce((s,q)=>s+Math.exp(-(q-m)/k),0));y=mix(y,Math.min(y,low),o.glide)-o.bob*(.5+.5*two)-lame*.022-.02*o.bend;P.pelvis=V(sx,y,J.pelvis.z);
    const cx=sx*.35,back=()=>{P.spine_01=child('spine_01','pelvis');P.spine_02=child('spine_02','spine_01');P.spine_03=child('spine_03','spine_02');P.neck_01=child('neck_01','spine_03');};let add=0;
    for(let i=0;i<3;i++){R.spine_01=E(le*.8-o.tilt*.35*D,tw*.5,roll*.4+add);R.spine_02=E(le+ch*.4,mix(tw,sy,.6)*.6,add*.8+dip*.35);R.spine_03=E(le+ch+br*.008-two*.008,sy,-roll*.35+dip+add*.25);back();add+=(P.neck_01.x-cx)/(J.neck_01.y-J.pelvis.y);}
    const nod=o.nod*two*.6*D,tip=o.tip*over*D;R.neck_01=E(le*.5+ch*.45+ne*.55+nod,sy*.3,dip*.35-tip*.4);R.Head=E(ne*.45+ch*.05+nod,0,dip*.1-tip);P.Head=child('Head','neck_01');
    for(const [e,g] of SIDES){const th='thigh_'+e,ca='calf_'+e,fo='foot_'+e,f=F[e],H=P[th]=child(th,'pelvis'),A=f.a,a=J[th].distanceTo(J[ca]),b=J[ca].distanceTo(J[fo]),v=A.clone().sub(H),q=Math.min(v.length(),(a+b)*.9995),w=v.normalize(),ky=f.yaw*.8+tw*.25,pole=V(Math.sin(ky),0,Math.cos(ky));pole.addScaledVector(w,-pole.dot(w)).normalize();
      const c=cl((a*a+q*q-b*b)/(2*a*q),-1,1),s=Math.sqrt(1-c*c),K=P[ca]=H.clone().addScaledVector(w,a*c).addScaledVector(pole,a*s),F0=H.clone().addScaledVector(w,q);R[th]=turnTo(J[ca].clone().sub(J[th]),Z,K.clone().sub(H),pole);R[ca]=turnTo(J[fo].clone().sub(J[ca]),Z,F0.clone().sub(K),pole);R[fo]=f.R;R['ball_'+e]=f.ball;P[fo]=F0;}
    this.R=R;this.P=P;this.F=F;return R;}
  // w = how much of a walk shows, v = how fast over the ground (m/s)
  step(w,dt,v,o){if(w<=.002)return;this.measure();const J=this.J,leg=J.thigh_l.y/.88;v=cl(v||1.4,.3,5);this.t+=dt;
    const d=cl(.63-.035*(v-1.3),.5,.64),C=Math.min(Math.max(1.33*Math.pow(v/1.35,.56)*o.step*leg*(this.sex==='f'?.95:1),v/1.3),leg/d);this.u=(this.u+dt*Math.min(v/C,1.4))%1;   // past 1.4 strides a second it would be a run
    this.C=C;const u=this.u,R=this.solveWalk(o,u,C,d),arms={},p={s:0,clav:o.clav*D,swing:{}},go=(.55+.45*cl(v/1.5,0,1.35))*this.own;
    for(const [e,g] of SIDES){const c=-g*Math.cos(u*PI2-.35);p.swing[e]={back:(o.back+o.arm*go*c)*D,bend:(o.elbow+o.fold*Math.max(0,.35+c*.75))*D,out:(o.out+(1-Math.abs(c))*1.5)*D};Object.assign(arms,this.arm(o.arms[g>0?0:1],e,g,p,this.t));}
    this.lay(arms,R,w,w);}
}
const M0=new THREE.Matrix4(),M1=new THREE.Matrix4(),frame=(a,b,m)=>{const x=a.clone().normalize(),z=x.clone().cross(b).normalize();return m.makeBasis(x,z.clone().cross(x),z);},turnTo=(a0,b0,a1,b1)=>new THREE.Quaternion().setFromRotationMatrix(frame(a1,b1,M1).multiply(frame(a0,b0,M0).transpose()));
