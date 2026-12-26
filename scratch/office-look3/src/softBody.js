// Soft-body follow-through (owner, 2026-12-26: "also jiggle physics"): the parts of a body that are soft lag behind the bones, overshoot and settle.
// Each part is a weight on a spring, pulled by how its bone REALLY moves through the world (a step landing, a stop, a turn, a dance, a fall), so nothing is played on a loop.
// Heavier = slower and further; firm or held by what they wear = less. Adult WOMEN only ("just on the females not males"): anyone else gets no parts at all. The result is one small offset per part (metres, in the bone's own space): the body's
// skin moves by it, strongest at the middle of the part and nothing at its edge (weights from shapeKit's own shapes).
import * as THREE from 'three';
export const PARTS={      // bone it rides on; hz = how fast it swings at ordinary size; damp = how soon it settles; far = the most it may move (metres) at ordinary size; axes = side, up, forward
  'breast-l':{bone:'spine_03',hz:3.1,damp:.17,far:.032,axes:[.6,1,.5]},'breast-r':{bone:'spine_03',hz:3.1,damp:.17,far:.032,axes:[.6,1,.5]},
  'butt-l':{bone:'pelvis',hz:3.6,damp:.2,far:.026,axes:[.6,1,.6]},'butt-r':{bone:'pelvis',hz:3.6,damp:.2,far:.026,axes:[.6,1,.6]},belly:{bone:'spine_01',hz:3,damp:.24,far:.03,axes:[.5,1,.7]},
  'thigh-l':{bone:'thigh_l',hz:5,damp:.26,far:.012,axes:[1,.3,1]},'thigh-r':{bone:'thigh_r',hz:5,damp:.26,far:.012,axes:[1,.3,1]},'arm-l':{bone:'upperarm_l',hz:5.4,damp:.28,far:.009,axes:[1,.3,1]},'arm-r':{bone:'upperarm_r',hz:5.4,damp:.28,far:.009,axes:[1,.3,1]}};
export const HOLD={none:1,loose:.85,shirt:.7,bra:.42,sport:.2,jeans:.35,dress:.7,suit:.4};      // what they wear holds it
const STEP=1/120,GRAV=9.8;
// spec per part: size (0 = none there, 1 = ordinary, 3 = very big), firm (-1 soft .. 1 firm), much (his slider: 0 off, 1 real, 2 a lot), hold (HOLD key or number)
export function tune(P,o={}){const size=Math.max(0,o.size??1),firm=Math.max(-1,Math.min(1,o.firm??0)),hold=typeof o.hold==='number'?o.hold:HOLD[o.hold||'none']??1,much=Math.max(0,Math.min(2,o.much??1));
  const hz=P.hz*Math.pow(Math.max(.35,size),-.33)*(1+.35*firm)*(1+(1-hold)*.9);return{k:(2*Math.PI*hz)**2,c:2*P.damp*(1+.4*firm)*(1+(1-hold)*1.2)*2*Math.PI*hz,far:P.far*Math.pow(size,.75)*(1-.45*firm)*(.25+.75*hold)*much,gain:size<.05?0:much,hz};}
export class SoftBody{
  constructor(root,spec={}){this.root=root;this.parts=[];const by={};root.traverse(o=>{if(o.isBone&&!by[o.name])by[o.name]=o;});
    if(spec.adult===true&&spec.female===true)for(const [k,P] of Object.entries(PARTS)){const b=by[P.bone];if(!b)continue;this.parts.push({k,P,b,at:new THREE.Vector3(),x:new THREE.Vector3(),v:new THREE.Vector3(),out:new THREE.Vector3(),p0:null,v0:new THREE.Vector3(),t:tune(P,spec[k])});}
    this.left=0;this._p=new THREE.Vector3();this._a=new THREE.Vector3();this._w=new THREE.Vector3();this._q=new THREE.Quaternion();}
  set(spec){for(const e of this.parts)e.t=tune(e.P,spec[e.k]);}
  // where on the body the part's middle is, in its bone's space (so a turn swings it as well as a step)
  place(k,v){const e=this.parts.find(q=>q.k===k);if(e)e.at.copy(v);}
  settle(){for(const e of this.parts){e.x.set(0,0,0);e.v.set(0,0,0);e.out.set(0,0,0);e.v0.set(0,0,0);e.p0=null;}}
  // after the pose for this frame is final
  update(dt){if(!(dt>0))return;if(dt>.25)return this.settle();      // a loading pause is not a shove
    this.root.updateWorldMatrix(true,true);const n=Math.max(1,Math.ceil(dt/STEP)),h=dt/n;
    for(const e of this.parts){const p=this._p.copy(e.at).applyMatrix4(e.b.matrixWorld);if(!e.p0){e.p0=p.clone();continue;}
      if(p.distanceTo(e.p0)>Math.max(1,20*dt)){e.p0.copy(p);e.v0.set(0,0,0);continue;}      // put somewhere else (a door, a lift): not a movement
      const v=this._w.copy(p).sub(e.p0).divideScalar(dt),a=this._a.copy(v).sub(e.v0).divideScalar(dt).clampLength(0,GRAV*4);e.p0.copy(p);const first=e.v0.lengthSq()===0&&v.lengthSq()>4;e.v0.copy(v);if(first)continue;
      const {k,c,far,gain}=e.t;if(!gain||far<=0){e.out.set(0,0,0);continue;}
      this.root.getWorldQuaternion(this._q).invert();a.applyQuaternion(this._q).multiplyScalar(-gain);a.x*=e.P.axes[0];a.y*=e.P.axes[1];a.z*=e.P.axes[2];
      for(let i=0;i<n;i++){const r=e.x.length()/far,kk=k*(1+2.5*r*r);e.v.addScaledVector(a,h).addScaledVector(e.x,-kk*h).multiplyScalar(1/(1+c*h));e.x.addScaledVector(e.v,h);const L=e.x.length();if(L>far){e.x.multiplyScalar(far/L);const d=e.v.dot(e.x)/(far*far);if(d>0)e.v.addScaledVector(e.x,-d);}}      // stiffer the further it goes: skin runs out of give, it never snaps
      e.out.copy(e.x);}}
  get(k){const e=this.parts.find(q=>q.k===k);return e?e.out:null;}      // in the body's own space: x their left, y up, z forward
}
