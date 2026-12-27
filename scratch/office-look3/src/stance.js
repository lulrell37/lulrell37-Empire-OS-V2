// How a person stands (owner, 2026-12-26: "look at her stance. is it the skeleton?"). Every new body used to stand the same way: legs straight, hips level, both arms alike.
// Here a stance is worked out on THAT body: the feet are planted, the hips slide over the leg that carries the weight and tip toward the free one, the back curves the other way, the
// shoulders tip against the hips, the head levels out, and the arms hang clear of that body's own hips, thighs and clothes. It breathes, drifts, and changes legs with a small step.
// Laid over the clip after the mixer; reset() gives the clip its bones back before the next frame. x = their left, y = up, z = forward, metres.
import * as THREE from 'three';
import {all} from './humanMesh.js';
const V=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z),D=Math.PI/180,X=V(1),Y=V(0,1),Z=V(0,0,1),cl=(v,a,b)=>v<a?a:v>b?b:v,mix=(a,b,t)=>a+(b-a)*t,ease=t=>{t=cl(t,0,1);return t*t*(3-2*t);},win=(t,a,b)=>ease((t-a)/(b-a));
const FINGERS=['index','middle','ring','pinky','thumb'],SIDES=[['l',1],['r',-1]];
// ---- the ways to stand. out = how far the hip goes over the standing leg (parts of half the hips), tip = hips' tip (degrees), gap = free foot's distance, fwd = how far in front, toe = turned out,
// arch / chest / neck = side-on curve (degrees, + = forward), knee = free knee turned in, sh = shoulders tipped against the hips, turn = hips turned, arms = [side of the standing leg, free side]
const st=(label,o)=>({label,out:.5,tip:6,gap:1.15,fwd:.12,toe:[8,24],arch:0,chest:0,neck:0,knee:0,sh:.6,turn:4,arms:['hang','hang'],clav:0,loose:1,...o});
export const STANCES={easy:st('Easy',{}),hip:st('Hip out',{out:.95,tip:11,gap:1.25,fwd:.17,toe:[6,30],arch:5,chest:-4,knee:8,sh:.75,turn:9}),poised:st('Poised',{out:.72,tip:6,gap:1.12,fwd:.10,toe:[6,22],arch:4,chest:-5,neck:-1,sh:.8,turn:6}),handhip:st('Hand on hip',{out:.95,tip:11,gap:1.4,fwd:.15,toe:[8,34],arch:5,chest:-4,knee:5,sh:.8,turn:8,arms:['hip','hang']}),
  both:st('Both hands on hips',{out:.12,tip:1.5,gap:1.5,fwd:.03,toe:[14,18],chest:-3,arms:['hip','hip'],turn:2}),crossed:st('Arms crossed',{out:.3,tip:4,gap:1.35,fwd:.07,toe:[12,24],chest:1,arms:['over','under']}),
  pockets:st('Hands in pockets',{out:.32,tip:4,gap:1.35,fwd:.08,toe:[12,26],arch:-2,chest:3,neck:2,arms:['pocket','pocket']}),one:st('One hand in pocket',{out:.45,tip:5.5,gap:1.3,fwd:.09,toe:[10,28],arms:['hang','pocket']}),
  front:st('Hands together',{out:.15,tip:2,gap:1.0,fwd:.03,toe:[9,13],arms:['frontB','frontA']}),behind:st('Hands behind back',{out:.1,tip:1.2,gap:1.35,fwd:.0,toe:[13,14],chest:-4,neck:-1,arms:['backA','backB'],turn:0}),
  proud:st('Tall and proud',{out:.14,tip:2,gap:1.2,fwd:.03,toe:[12,17],arch:3,chest:-6,neck:-2,clav:-2}),wide:st('Feet apart',{out:.1,tip:1.5,gap:1.95,fwd:.03,toe:[16,20],chest:1,arms:['heavy','heavy'],clav:2}),
  slouch:st('Slouched',{out:.42,tip:5,gap:1.25,fwd:.11,toe:[10,26],arch:-7,chest:11,neck:7,clav:-3}),shy:st('Shy',{out:.28,tip:4,gap:.85,fwd:.05,toe:[2,-6],chest:4,neck:9,knee:8,arms:['hang','elbow']})};
// what someone who never picked one does; no two in a crowd alike
const POOL={f:['hip','easy','hip','handhip','one','front','easy','crossed'],m:['easy','pockets','easy','wide','one','crossed','easy','front']};
const hash=s=>{let h=2166136261;for(const c of String(s))h=Math.imul(h^c.charCodeAt(0),16777619);h^=h>>>13;h=Math.imul(h,0x5bd1e995);return (h^h>>>15)>>>0;};
export function stanceOf(who,id,sex,covered=true,outfit){const k=who&&((who.stanceBy&&outfit&&who.stanceBy[outfit])||who.stance);let s=Object.hasOwn(STANCES,k||'')?k:null;if(!s){const L=POOL[sex]||POOL.m;s=L[hash(id)%L.length];if(!covered&&/pocket|one/.test(s))s='easy';}return s;}
// turn taking the pair of directions (a0,b0) to (a1,b1)
const M0=new THREE.Matrix4(),M1=new THREE.Matrix4();const frame=(a,b,m)=>{const x=a.clone().normalize(),z=x.clone().cross(b).normalize(),y=z.clone().cross(x);return m.makeBasis(x,y,z);};
const turnTo=(a0,b0,a1,b1)=>new THREE.Quaternion().setFromRotationMatrix(frame(a1,b1,M1).multiply(frame(a0,b0,M0).transpose()));
const rot=(ax,a)=>new THREE.Quaternion().setFromAxisAngle(ax,a),noise=(t,s)=>Math.sin(t*.61+s)*.5+Math.sin(t*1.07+s*2.3)*.3+Math.sin(t*.23+s*4.1)*.5;
const BONES=['pelvis','spine_01','spine_02','spine_03','neck_01','Head',...SIDES.flatMap(([e])=>['clavicle','upperarm','lowerarm','hand','thigh','calf','foot','ball',...FINGERS.flatMap(f=>[1,2,3].map(k=>f+'_0'+k))].map(n=>n+'_'+e))];

const KEPT=['J','W','hw','g','rad','thick','sex','rest','tight','tightF'];
export class Stance{
  // h: a Human (human.js). seed: anything that is this person's own
  constructor(h,seed='x'){this.h=h;const n=hash(seed);this.t=n%997/7;this.seed=n%613;this.r=()=>{this._r=(this._r===undefined?n:Math.imul(this._r^this._r>>>15,0x2c1b3c6d)+0x9e3779b9)>>>0;return this._r/4294967296;};this.side=n&1?1:-1;this.was=null;this.bone=BONES.map(b=>h.B[b]);this.old=BONES.map(()=>new THREE.Quaternion());this.oldP=V();this.on=false;this.next=5+this.r()*9;this.k=1;}
  // this body: its joints, and how far its hips, thighs and clothes come out (what the arms have to clear)
  // Worked out once for a body and kept on it (his way of standing and his walk both ask). It takes a tenth of a second and used to come all at once the first time somebody on the street stood
  // or walked, a hitch each time; a body made during play has it done beforehand, a little every picture (simBody.js; 2026-12-27)
  measure(){all(this.measureG());}
  *measureG(){const h=this.h,own=h.own.filter(m=>/^(body|clothes_)/.test(m.name)),key=own.map(m=>m.uuid).join();if(this.V===h.V&&this.key===key)return;this.V=h.V;this.key=key;this.room={};if(h.shared&&h.shared.J){Object.assign(this,h.shared);this.room={};return;}if(h._ms&&h._ms.V===h.V&&h._ms.key===key){Object.assign(this,h._ms.m);return;}this.tight=this.tightF=false;const J=this.J={},W=this.W={},S=h.H.sk;for(const n of h.H.order){J[n]=V(...h.po.JP[n]);W[n]=new THREE.Quaternion(...S[n].w.q);}
    this.hw=J.thigh_l.x;const N=80,K=18,g=this.g={side:new Float32Array(N*K),fr:new Float32Array(N*K),bk:new Float32Array(N*K)},names=h.H.order,arm=names.map(n=>/clavicle|upperarm|lowerarm|hand_|index|middle|ring|pinky|thumb/.test(n)),low=names.map(n=>/upperarm|lowerarm/.test(n)?n:null);this.rad={u:.04,l:.03};const rs={u:[],l:[]};
    for(const m of own){const p=m.geometry.attributes.position,I=m.geometry.attributes.skinIndex,w=m.geometry.attributes.skinWeight,step=Math.max(1,Math.floor(p.count/9000));for(let i=0,n=0;i<p.count;i+=step){if(++n%1500===0)yield;let b=0,bw=-1;for(let k=0;k<4;k++){const q=w.getComponent(i,k);if(q>bw){bw=q;b=I.getComponent(i,k);}}const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
        if(arm[b])continue;const a=Math.floor(y*50),c=Math.floor((z+.27)/.03),e=Math.floor(Math.abs(x)/.03);if(a<0||a>=N)continue;if(c>=0&&c<K)g.side[a*K+c]=Math.max(g.side[a*K+c],Math.abs(x));if(e<K){g.fr[a*K+e]=Math.max(g.fr[a*K+e],z+.5);g.bk[a*K+e]=Math.max(g.bk[a*K+e],.5-z);}}}
    {const T=h.VT,b4=h.b4||(h.b4=yield* h.H.bones4G(Array.from({length:T.length/3},(_,i)=>[[i,1]])));yield;for(let i=0;i<T.length/3;i++){const n=low[b4.I[i*4]];if(n&&T[i*3]>0&&b4.W[i*4]>.8)rs[n[0]].push(Math.hypot(T[i*3+1]-J[n].y,T[i*3+2]-J[n].z));}}
    for(const k of ['u','l'])if(rs[k].length>20){rs[k].sort((a,b)=>a-b);this.rad[k]=cl(rs[k][Math.floor(rs[k].length*.7)],.025,.12);}
    yield;for(const k in g){const a=g[k],o=a.slice();for(let y=0;y<N;y++)for(let c=0;c<K;c++){if(a[y*K+c])continue;let m=0,n=0;for(let d=-2;d<3;d++)for(let e=-1;e<2;e++)if(y+d>=0&&y+d<N&&c+e>=0&&c+e<K&&a[(y+d)*K+c+e]){m+=a[(y+d)*K+c+e];n++;}o[y*K+c]=n>1?m/n:0;}g[k]=o;}
    // legs that touch at the top need their feet further apart
    let inner=.2;{const p=h.body.geometry.attributes.position,y0=J.thigh_l.y-.16;for(let i=0;i<p.count;i++)if(Math.abs(p.getY(i)-y0)<.03&&p.getX(i)>0&&p.getX(i)<this.hw)inner=Math.min(inner,p.getX(i));}this.thick=cl((.016-inner)/.016,0,1)*.5+cl((this.at('side',y=>J.thigh_l.y-.14,0)-.19)/.12,0,1);
    this.sex=h.H.sex;this.rest={};for(const b of BONES)this.rest[b]=W[b];const m={};for(const k of KEPT)m[k]=this[k];if(h.shared)Object.assign(h.shared,m);h._ms={V:h.V,key,m};}
  look(a,y,c){const N=80,K=18;y=cl(y*50-.5,0,N-1.01);c=cl(c-.5,0,K-1.01);const i=y|0,j=c|0,u=y-i,v=c-j;return (a[i*K+j]*(1-v)+a[i*K+j+1]*v)*(1-u)+(a[i*K+K+j]*(1-v)+a[i*K+K+j+1]*v)*u;}
  at(k,y,z){y=typeof y==='function'?y():y;return k==='side'?this.look(this.g.side,y,(z+.27)/.03):this.look(this.g[k],y,Math.abs(z)/.03)-.5;}

  // the numbers for one stance on one side
  plan(name,s){const o=STANCES[name]||STANCES.easy,hw=this.hw,th=this.thick,f=this.sex==='f',calm=1-.45*Math.min(1,th);const F={};const stand=s*hw*(.80+.12*th),free=-s*hw*(o.gap*(f?.84:1)+.30*th);
    const a={x:stand,z:-.012,toe:s*o.toe[0]*D},b={x:free,z:o.fwd,toe:-s*o.toe[1]*D};F.l=s>0?a:b;F.r=s>0?b:a;const arms=s>0?{l:o.arms[0],r:o.arms[1]}:{l:o.arms[1],r:o.arms[0]};
    return{F,sx:s*hw*o.out*calm*(f?1:.8),roll:s*o.tip*D*calm*(f?1:.72),turn:-s*o.turn*D*(f?1:.7),pitch:(o.arch*.75+(f?2:0))*D,arch:o.arch*D,chest:o.chest*D,neck:o.neck*D,sh:o.sh,knee:o.knee*D,free:-s,s,arms,clav:o.clav*D,loose:o.loose,head:s*(f?3.2:1.8)*D,name};}
  // t: where a change of stance has got to (0..1): the foot that will carry goes first, then the hips, then the other foot follows
  now(){const A=this.a,B=this.b,t=this.k;if(!B||t>=1)return A;const h=win(t,.18,.78),o={F:{},arms:null};for(const k of ['sx','roll','turn','pitch','arch','chest','neck','sh','knee','clav','free','s','head'])o[k]=mix(A[k],B[k],h);
    for(const [e,g] of SIDES){const first=B.s===g,u=first?win(t,0,.36):win(t,.62,1),p=A.F[e],q=B.F[e],far=Math.hypot(p.x-q.x,p.z-q.z)+Math.abs(p.toe-q.toe)*.12,lin=first?t/.36:(t-.62)/.38;o.F[e]={x:mix(p.x,q.x,u),z:mix(p.z,q.z,u),toe:mix(p.toe,q.toe,u),up:lin>0&&lin<1?Math.sin(lin*Math.PI)*Math.min(.035,far*.35):0};}return o;}

  // the whole body for these numbers: each bone's turn from its rest, in body space, and where the hips go
  solve(p,T){const J=this.J,R={},P={},n=(k,a=1)=>noise(T,this.seed+k*17.3)*a,br=Math.sin(T*1.45+this.seed),S=this;const E=(x,y,z)=>new THREE.Quaternion().setFromEuler(new THREE.Euler(x,y,z,'YXZ')),child=(c,q)=>P[q].clone().add(J[c].clone().sub(J[q]).applyQuaternion(R[q]));
    const roll=p.roll*(1+n(1,.05)),sx=p.sx+n(2,.0035),turn=p.turn+n(3,.006);R.pelvis=E(p.pitch,turn,roll);
    // hips' height: the standing leg all but straight, and neither foot out of reach
    const foot={},hipAt=e=>J['thigh_'+e].clone().sub(J.pelvis).applyQuaternion(R.pelvis);let y=9;for(const [e,g] of SIDES){const f=p.F[e],a=foot[e]=V(f.x,J['foot_'+e].y+(f.up||0),J['foot_'+e].z+f.z),L=J['thigh_'+e].distanceTo(J['calf_'+e])+J['calf_'+e].distanceTo(J['foot_'+e]),o=hipAt(e),dx=sx+o.x-a.x,dz=J.pelvis.z+o.z-a.z,slack=g*p.s>0?.9988:1-.0012*(1+0),d=L*slack;y=Math.min(y,a.y+Math.sqrt(Math.max(.01,d*d-dx*dx-dz*dz))-o.y);}
    P.pelvis=V(sx,y,J.pelvis.z+n(4,.004));this.drop=y-J.pelvis.y;
    // the back: out over the hips, then the other way, so the neck comes back over the feet
    const cross=-roll*p.sh,cx=mix(p.F.l.x+p.F.r.x>0?1:1,1,1)*(p.F.l.x*(1+p.s)/2+p.F.r.x*(1-p.s)/2)*.55,back=()=>{P.spine_01=child('spine_01','pelvis');P.spine_02=child('spine_02','spine_01');P.spine_03=child('spine_03','spine_02');P.neck_01=child('neck_01','spine_03');};let add=0;
    for(let i=0;i<3;i++){const y1=turn*.55,y2=turn*.1,y3=-turn*.35+n(5,.008),pit=p.pitch-p.arch*1.1;R.spine_01=E(pit*.7,y1,roll*.55+add);P.spine_01=child('spine_01','pelvis');R.spine_02=E(p.chest*.35+pit*.15,y2,add*.8);P.spine_02=child('spine_02','spine_01');R.spine_03=E(p.chest+br*.007+n(6,.004),y3,cross*.75+add*.25);back();add-=(P.neck_01.x-cx)*-1/(J.neck_01.y-J.pelvis.y)*1.0;}
    R.neck_01=E(p.chest*.45+p.neck*.55+n(7,.012),-turn*.2+n(8,.03),cross*.3+p.head*.4);R.Head=E(p.neck*.45+n(9,.018)-p.chest*.1,n(8,.06),p.head+n(10,.012));P.Head=child('Head','neck_01');
    // legs: two bones to a planted foot, knee over the toes (a little in, when the stance asks)
    for(const [e,g] of SIDES){const th='thigh_'+e,ca='calf_'+e,fo='foot_'+e,f=p.F[e],H=P[th]=child(th,'pelvis'),A=foot[e],a=J[th].distanceTo(J[ca]),b=J[ca].distanceTo(J[fo]),v=A.clone().sub(H),d=Math.min(v.length(),(a+b)*.9995),u=v.normalize(),fr=g*p.s<0?Math.min(1,Math.abs(p.s)):0,ky=f.toe*.85-g*p.knee*fr+turn*.3,pole=V(Math.sin(ky),0,Math.cos(ky));pole.addScaledVector(u,-pole.dot(u)).normalize();
      const c=cl((a*a+d*d-b*b)/(2*a*d),-1,1),s=Math.sqrt(1-c*c),K=P[ca]=H.clone().addScaledVector(u,a*c).addScaledVector(pole,a*s),r1=J[ca].clone().sub(J[th]),r2=J[fo].clone().sub(J[ca]);const k1=K.clone().sub(H),k2=A.clone().sub(K);R[th]=turnTo(r1,Z,k1,pole);R[ca]=turnTo(r2,Z,k2,pole);R[fo]=E(0,f.toe,0);R['ball_'+e]=R[fo];P[fo]=A;}
    this.R=R;this.P=P;return R;}

  // how far a point stands inside the body as it is posed now, sideways
  inside(q,e,g,r){const J=this.J,R=this.R,P=this.P,hipY=P['thigh_'+e].y,b=q.y>P.spine_02.y?'spine_03':q.y>P.spine_01.y-.02?'spine_01':q.y>hipY-.06?'pelvis':'thigh_'+e,o=q.clone().sub(P[b]).applyQuaternion(R[b].clone().invert()).add(J[b]);let z=o.z;return this.at('side',o.y,cl(z,-.24,.24))+r-o.x*g;}
  arm(kind,e,g,p,T){if((this.tight&&/^(over|under)$/.test(kind))||(this.tightF&&/^front/.test(kind)))kind='hang';const J=this.J,R=this.R,P=this.P,s=this,up='upperarm_'+e,lo='lowerarm_'+e,ha='hand_'+e,cv='clavicle_'+e,Q={},f=this.sex==='f',n=k=>noise(T,this.seed+k*9.7+g*3),br=Math.sin(T*1.45+this.seed);
    const cy=p.clav+(kind==='over'||kind==='under'?-3*D:kind==='heavy'?-2*D:-4.5*D)+br*.009;Q[cv]=R.spine_03.clone().multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(0,g*(/front|over|under|elbow/.test(kind)?-11:/back/.test(kind)?9:2)*D,g*cy)));
    const C=P.spine_03.clone().add(J[cv].clone().sub(J.spine_03).applyQuaternion(R.spine_03)),S=C.clone().add(J[up].clone().sub(J[cv]).applyQuaternion(Q[cv])).add(V(-g*.024,-.006).multiplyScalar(J[up].x*g/.152*(f?1:.8)*(kind==='hip'?.45:/over|under|elbow/.test(kind)?.7:1))),a=J[up].distanceTo(J[lo]),b=J[lo].distanceTo(J[ha]),hl=J[ha].distanceTo(J['middle_01_'+e])*2.05,I=V(g);
    let u,l,h,t,curl=[.30,.38,.46,.52],th=.12,el,wr;const on=(x,y,z,bn)=>P[bn].clone().add(V(x,y,z).sub(J[bn]).applyQuaternion(R[bn]));
    const reach=(w,pole)=>{const v=w.clone().sub(S),d=cl(v.length(),Math.abs(a-b)+.02,(a+b)*.998),d0=v.normalize();pole=pole.clone().addScaledVector(d0,-pole.dot(d0)).normalize();const c=cl((a*a+d*d-b*b)/(2*a*d),-1,1);u=d0.clone().multiplyScalar(c).addScaledVector(pole,Math.sqrt(1-c*c));el=S.clone().addScaledVector(u,a);wr=S.clone().addScaledVector(d0,d);l=wr.clone().sub(el).normalize();};
    const palm=(n,d)=>n.clone().cross(d).multiplyScalar(g);   // palm facing n, fingers along d: where the thumb goes
    // how far this arm runs into the front of the body, added up over the elbow, the forearm and the hand
    const deepIn=(hd,bn)=>{const iq=R[bn].clone().invert();let m=0;for(const [q,r] of [[S.clone().lerp(el,.65),this.rad.u*.5],[el,this.rad.u*.7],[el.clone().lerp(wr,.33),this.rad.l*.9],[el.clone().lerp(wr,.66),this.rad.l*.8],[wr,.024],[wr.clone().addScaledVector(hd,hl*.45),.012],[wr.clone().addScaledVector(hd,hl*.9),.006]]){const o=q.clone().sub(P[bn]).applyQuaternion(iq).add(J[bn]),x=Math.abs(o.x);if(x>this.at('side',o.y,Math.max(0,o.z))+r)continue;const d=this.at('fr',o.y,x)+r-o.z;if(d>0)m+=d;}return m;};
    if(kind==='hang'||kind==='heavy'){const heavy=kind==='heavy',free=g*p.s<0,sw=p.swing&&p.swing[e],bend=sw?sw.bend+n(1)*.02:(heavy?26:f?13:19)*D+(free?5*D:0)+n(1)*.02,sf=sw?ease((sw.bend/D-26)/26):0,bk=sw?sw.back:(heavy?-2:-5)*D+n(2)*.012;let al=(heavy?13:4)*D+(sw?sw.out:0),bl=al*.55-(f?0:1)*D;
      for(let i=0;i<9;i++){const dir=(o,q)=>V(g*Math.sin(o),-Math.cos(o)*Math.cos(q),Math.cos(o)*Math.sin(q));u=dir(al,bk);l=dir(bl,bk+bend);h=sw?dir(bl*.5-3*D,bk*mix(.75,1,sf)+bend*mix(.72,1.04,sf)-5*D*(1-sf)):dir(bl*.5-3*D,bk+bend+4*D);el=S.clone().addScaledVector(u,a);wr=el.clone().addScaledVector(l,b);let nu=this.inside(el,e,g,this.rad.u*.62),da=0,db=0;if(nu>.001)da=nu/a;for(const [q,r,L] of [[el.clone().lerp(wr,.5),this.rad.l*.8,b*.5],[wr,.02,b],[wr.clone().addScaledVector(h,hl*.5),.012,b+hl*.4],[wr.clone().addScaledVector(h,hl*.9),.008,b+hl*.7]]){const d=this.inside(q,e,g,r)-da*(a+L);if(d>.001){da+=d*.55/(a+L);db=Math.max(db,d*.45/L);}}if(!da&&!db)break;al=Math.min(.7,al+da*.85);bl=Math.min(.6,bl+db*.85);}
      t=V(-g*(heavy?.6:.28),.0,1);curl=heavy?[.5,.6,.68,.75]:sw?(f?[.32,.44,.54,.62]:[.46,.56,.64,.72]).map(q=>mix(q,1.12,sf)):f?[.20,.30,.40,.50]:[.34,.44,.52,.60];}
    else if(kind==='hip'){const y=J.pelvis.y+(f?.105:.085),z=.012,x=this.at('side',y,z);reach(on(g*(x+.030),y+.022,z-.055,'pelvis'),V(g*1,.0,-.55));h=V(-g*.20,-.42,.88).normalize();t=palm(V(-g,-.1,-.1),h);curl=[.18,.24,.32,.40];th=-.35;}
    else if(kind==='pocket'){const y=J.thigh_l.y-.005,z=.055,x=this.at('side',y,z);reach(on(g*(x-.012),y+.052,z-.030,'pelvis'),V(g*.75,.0,-1));h=V(-g*.16,-.97,.02).normalize();t=palm(V(-g,-.2,-.15),h);curl=[.30,.36,.42,.46];th=.05;}
    else if(kind==='over'||kind==='under'){const over=kind==='over',yy=mix(J.spine_02.y,J.spine_03.y,.62),z=Math.max(this.at('fr',yy,.02),this.at('fr',yy,.08),this.at('fr',yy-.05,.05)),sw=J.upperarm_l.x;
      // on a big body the arms go where there is room: it is worked out once how far they cross, how high, how far out and where the elbow points, so nothing sinks into the chest or belly
      const hc=V(-g*.93,over?.20:.10,over?-.22:-.30).normalize(),deep=()=>deepIn(hc,'spine_03'),cr=sw*(over?(f?.60:.42):(f?.52:.36)),go=c=>reach(on(-g*cr*c[0],yy+(over?.035:-.005)+c[1],z+(over?.088:.034)+c[2],'spine_03'),V(g*1,-.75+c[3]*.6,.28+c[3]*.7));
      const fk=e+kind;let c=this.room[fk];if(!c){c=[1,0,0,0];go(c);const m0=deep();if(m0>.03){let best=1e9;for(const cx of [1,.8,.6,.4,.2,0,-.2,-.4])for(const cy of [0,.04,.08,-.05,-.10])for(const cz of [0,.04,.09,.15])for(const cp of [0,.5,1]){const k=[cx,cy,cz,cp];go(k);const v=deep()*6+(1-cx)*.10+Math.abs(cy)*.8+cz*.5+cp*.03;if(v<best){best=v;c=k;}}}this.room[fk]=c;go(c);if(deep()>.05){this.tight=true;return this.arm('hang',e,g,p,T);}}
      go(c);h=V(-g*.93,over?.20:.10,over?-.22:-.30).normalize();t=palm(V(-g*.2,0,-1),h);curl=over?[.35,.42,.48,.52]:[.2,.25,.3,.35];th=over?.1:.0;}
    else if(kind==='frontA'||kind==='frontB'){const A=kind==='frontA',y=J.pelvis.y-.02,z=Math.max(this.at('fr',y,.02),this.at('fr',y+.06,.02),this.at('fr',y-.05,.03));reach(on(g*(A?.052:.060),y+.052+(A?.012:0),z+(A?.066:.036),'pelvis'),V(g*1,0,-.35));h=V(-g*.62,-.76,A?-.05:.05).normalize();if(this.room[e+kind]===undefined)this.room[e+kind]=deepIn(h,'pelvis');if(this.room[e+kind]>.12){this.tightF=true;return this.arm('hang',e,g,p,T);}t=palm(V(-g*.35,0,-1),h);curl=A?[.55,.6,.62,.62]:[.35,.42,.48,.5];}
    else if(kind==='backA'||kind==='backB'){const A=kind==='backA',y=J.pelvis.y+.015,z=Math.max(this.at('bk',y,.02),this.at('bk',y-.04,.05),this.at('bk',y+.05,.02));reach(on(g*(A?.045:.055),y+.05,-(z+(A?.062:.030)),'pelvis'),V(g*1,0,-.55));h=V(-g*.72,-.68,0).normalize();t=palm(V(g*.2,0,A?1:-1).multiplyScalar(-1).setZ(-1),h);curl=[.45,.5,.55,.55];}
    else{/* elbow: holding the other arm at the elbow, across the front */const yy=J.spine_02.y-.035,z=Math.max(this.at('fr',yy,.03),this.at('fr',yy+.05,.06),this.at('fr',yy,.10)),x=this.at('side',yy,.02);reach(on(-g*(x*.72),yy,z*.72+.045,'spine_01'),V(g*1,-.6,-.2));h=V(-g*.93,.05,-.36).normalize();t=palm(V(0,0,-1),h);curl=[.55,.6,.62,.62];}
    // the upper arm's inside faces the way the elbow folds; the forearm takes half the hand's turn
    const fold=l.clone().addScaledVector(u,-l.dot(u));if(fold.lengthSq()<1e-4)fold.set(-g*.3,0,1);fold.normalize();const X0=J[lo].clone().sub(J[up]),X1=J[ha].clone().sub(J[lo]);
    // the older models rest with the elbow bent, and the hand goes on the way the forearm does
    const HI=this.h.shared?X1.clone().normalize():I,HA=this.h.shared?Z.clone().addScaledVector(HI,-Z.dot(HI)).normalize():Z;t.normalize();const tl=t.clone().addScaledVector(l,-t.dot(l)).normalize();Q[up]=turnTo(X0,Z,u,fold);
    // rest of the forearm: carried straight on from the upper arm, then turned half way to the thumb
    const carry=Z.clone().applyQuaternion(Q[up]);{const z=u.clone().cross(l);if(z.lengthSq()>1e-6)carry.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(u,l));}carry.addScaledVector(l,-carry.dot(l)).normalize();const w=Math.atan2(carry.clone().cross(tl).dot(l),carry.dot(tl)),half=carry.applyAxisAngle(l,w*.62);
    Q[lo]=turnTo(X1,Z,l,half);Q[ha]=turnTo(HI,Z,h,t);FINGERS.forEach((q,i)=>{for(let k=1;k<4;k++){const nm=`${q}_0${k}_${e}`,pa=k>1?Q[`${q}_0${k-1}_${e}`]:Q[ha];Q[nm]=pa.clone().multiply(q==='thumb'?rot(Y,g*(k===1?(kind==='hip'||/over/.test(kind)?.0:.42):.05)).multiply(rot(Z,-g*th*(k>1?.8:.5))):rot(HA,-g*(curl[i]*(k===1?.75:k===2?1.05:.6)+n(3+i)*.02)));}});return Q;}

  // one frame. w = how much of standing shows, a = how much of the arms (talking hands keep the clip's), who = their pick
  apply(w,a,dt,o={}){if(w<=.002)return;this.measure();const h=this.h;this.t+=dt;const name=o.stance||'easy';
    if(this.name!==name||this.va!==this.V){const same=this.va===this.V&&this.a;this.name=name;this.va=this.V;const A=this.plan(name,this.side);if(same){this.a=this.b&&this.k>.5?this.b:this.a;this.b=A;this.k=0;}else{this.a=A;this.b=null;this.k=1;}}
    if(this.b){this.k+=dt/1.5;if(this.k>=1){this.a=this.b;this.b=null;this.k=1;}}
    else if(!o.still&&(this.next-=dt)<0){this.next=9+this.r()*15;this.side*=-1;this.b=this.plan(name,this.side);this.k=0;}
    const p=this.now(),R=this.solve(p,this.t),arms={};for(const [e,g] of SIDES)for(const o of [this.a,this.b])if(o&&/over|under|front/.test(o.arms[e])&&this.room[e+o.arms[e]]===undefined)this.arm(o.arms[e],e,g,p,this.t);for(const [e,g] of SIDES){const A=this.arm(this.a.arms[e],e,g,p,this.t);if(this.b&&this.b.arms[e]!==this.a.arms[e]){const B=this.arm(this.b.arms[e],e,g,p,this.t),u=win(this.k,.1,.9);for(const n in A)A[n].slerp(B[n],u);}Object.assign(arms,A);}
    this.lay(arms,R,w,a,o.head);}
  // onto the bones: each one's turn against its parent's
  lay(arms,R,w,a,head){const h=this.h,H=h.H,W=this.W,q=new THREE.Quaternion(),full=n=>(arms[n]||R[n]).clone().multiply(W[n]),done={};this.on=true;this.oldP.copy(h.B.pelvis.position);BONES.forEach((n,i)=>{const b=this.bone[i];if(!b)return;this.old[i].copy(b.quaternion);const pa=H.sk[n].p,f=done[n]=full(n),pq=done[pa]||W[pa];q.copy(pq).invert().multiply(f);b.quaternion.slerp(q,arms[n]?a:/neck|Head/.test(n)?w*(head??1):w);});
    const pw=W[H.sk.pelvis.p],pp=J_(H,h);h.B.pelvis.position.lerp(this.P.pelvis.clone().sub(pp).applyQuaternion(pw.clone().invert()),w);}
  // how far a wrist is inside the front of the body (for the test)
  buried(){let m=0;const V3=new THREE.Vector3(),h=this.h,inv=h.B.spine_03.getWorldQuaternion(new THREE.Quaternion()).multiply(this.W.spine_03.clone().invert()).invert(),sp=h.B.spine_03.getWorldPosition(new THREE.Vector3());for(const e of ['l','r']){const o=h.B['hand_'+e].getWorldPosition(V3).sub(sp).applyQuaternion(inv).add(this.J.spine_03),x=Math.abs(o.x),z=o.z;if(z<-.02||x>this.at('side',o.y,z)-.03)continue;m=Math.max(m,this.at('fr',o.y,x)-z);}return m;}
  reset(){if(!this.on)return;this.on=false;BONES.forEach((n,i)=>{const b=this.bone[i];if(b)b.quaternion.copy(this.old[i]);});this.h.B.pelvis.position.copy(this.oldP);}
}
const J_=(H,h)=>V(...h.po.JP[H.sk.pelvis.p]);
