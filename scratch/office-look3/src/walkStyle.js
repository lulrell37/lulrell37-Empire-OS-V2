// A person's own walk (simWho.js WALKS), laid over the walking clip after the mixer: hips, shoulders, arms, lean, chin, stride, width, a limp.
// Every turn is made in the body's own space (left, up, forward), so it reads the same on every skeleton. reset() puts the clip's own pose back before
// the next frame: the mixer skips a bone whose value hasn't changed, and the style would otherwise pile up on it.
import * as THREE from 'three';
import {WALKS} from './simWho.js';
const D=Math.PI/180,X=new THREE.Vector3(1,0,0),Y=new THREE.Vector3(0,1,0),Zf=new THREE.Vector3(0,0,1),q=new THREE.Quaternion(),p=new THREE.Quaternion(),r=new THREE.Quaternion(),ri=new THREE.Quaternion(),a=new THREE.Vector3(),b=new THREE.Vector3();
const NEED=['pelvis','spine_01','spine_02','spine_03','neck_01','Head','thigh_l','thigh_r','calf_l','calf_r','foot_l','foot_r','upperarm_l','upperarm_r','lowerarm_l','lowerarm_r'];
export const styleOf=(who,outfit)=>{if(!who)return null;const k=(who.walkBy&&outfit&&who.walkBy[outfit])||who.walk,w=WALKS[k];if(!w||k==='natural')return null;const f=who.feel==null?1:who.feel,o={};
  for(const [n,v] of Object.entries(w))if(typeof v==='number')o[n]=n==='pace'||n==='swing'?Math.max(.3,1+(v-1)*f):v*f;return o;};
export function makeWalkStyle(root){
  const B={};root.traverse(o=>{if(o.isBone&&NEED.includes(o.name)&&!B[o.name])B[o.name]=o;});if(NEED.some(n=>!B[n]))return null;
  const was=NEED.map(()=>new THREE.Quaternion());let on=false;
  // turn a bone about an axis of the body itself, wherever its parents have it
  const turn=(n,axis,ang)=>{if(Math.abs(ang)<1e-5)return;const o=B[n];o.parent.updateWorldMatrix(true,false);o.parent.getWorldQuaternion(p).premultiply(ri);q.setFromAxisAngle(axis,ang);o.quaternion.premultiply(q.premultiply(r.copy(p).invert()).multiply(p));};
  const at=(n,v)=>{B[n].updateWorldMatrix(true,false);return v.setFromMatrixPosition(B[n].matrixWorld);};
  const fore=(n,c)=>{at(n,a);at(c,b).sub(a).applyQuaternion(ri);return Math.atan2(b.z,-b.y);};      // how far forward a limb points, 0 = straight down
  return {
    reset(){if(!on)return;NEED.forEach((n,i)=>B[n].quaternion.copy(was[i]));on=false;},
    // s = styleOf(...), w = how much of a walk is playing 0..1. Returns how far to lift the body (metres).
    apply(s,w){if(!s||w<.01)return 0;NEED.forEach((n,i)=>was[i].copy(B[n].quaternion));on=true;root.updateWorldMatrix(true,false);root.getWorldQuaternion(ri).invert();
      const L=fore('thigh_l','calf_l'),R=fore('thigh_r','calf_r'),ph=Math.max(-1,Math.min(1,(L-R)/.75));      // + = the left leg is in front
      // the hip over the standing leg rides high: the leg that has just landed in front
      const sw=s.sway*D*ph*w,ro=s.roll*D*ph*w,le=s.lean*D*w,ch=s.chin*D*w,drop=s.limp?-7*D*s.limp*Math.max(0,-ph)*w:0;
      turn('pelvis',Zf,sw+drop);turn('spine_01',Zf,-(sw+drop)*1.1);turn('spine_01',X,le*.5);turn('spine_02',X,le*.35);turn('spine_03',X,le*.15);turn('spine_03',Y,ro);turn('spine_03',Zf,-ro*.35);
      turn('neck_01',Y,-ro*.7);turn('neck_01',X,-le*.7-ch*.35);turn('Head',X,-ch*.65);
      const st=(Math.max(.8,Math.min(1.22,1/s.pace))-1)*w,wd=Math.atan2(s.wide*.5,.88)*w;      // slower steps over the same ground are longer ones
      for(const [e,g,f] of [['l',1,L],['r',-1,R]]){turn('thigh_'+e,Zf,-(sw+drop)+g*wd);turn('thigh_'+e,X,-f*(st-(e==='r'&&s.limp?.45*s.limp*w:0)));turn('foot_'+e,Zf,-g*wd);
        turn('upperarm_'+e,X,-(fore('upperarm_'+e,'lowerarm_'+e)-0)*(s.swing-1)*w-le*.8);}
      return s.bob*w*(.5+.5*Math.cos(ph*Math.PI));}};}
