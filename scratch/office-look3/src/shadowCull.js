// The sun's shadow map holds 92 m of ground round him, the half behind his back too. A thing whose shadow can't fall on anything in the picture is left out of it
// (owner, 2026-12-27, "i need 60fps"): the picture is the same, the card draws less. Three asks shadow.getFrustum() which things to draw; that one question gets a second half:
// from the thing, down along the sunlight to well below the ground he stands on, does the shadow reach the view? The view is taken a little wider than it is, because the map is
// redrawn every second or third picture and he may be turning.
import * as THREE from 'three';
const F=new THREE.Frustum(),M=new THREE.Matrix4(),S=new THREE.Sphere(),D=new THREE.Vector3(),C=new THREE.Vector3();
const base=THREE.Frustum.prototype.intersectsObject,DEEP=30,PAD=2.5,TURN=.2;
export class ShadowCull{
  constructor(sun){this.sun=sun;this.cam=null;this.on=true;this.kept=0;this.left=0;this.tris=0;this.leftTris=0;const me=this;sun.shadow.getFrustum().intersectsObject=function(o){return base.call(this,o)&&me.seen(o);};}
  // before a picture from this camera; done() after it, so nothing else that is drawn (a mirror, the view kept for the windows) is judged by his eyes
  begin(cam){sunAt(this.sun);this.kept=this.left=this.tris=this.leftTris=0;cam.updateMatrixWorld();F.setFromProjectionMatrix(M.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse));cam.getWorldPosition(C);
    D.setFromMatrixPosition(this.sun.matrixWorld).sub(this.sun.target.position).normalize();this.floor=Math.min(this.sun.target.position.y,C.y)-DEEP;this.cam=this.on&&D.y>.02?cam:null;}
  done(){this.cam=null;}
  all(v){this.on=!v;SUN.all=v;}   // every shadow, seen or not (test-shadows.mjs compares the two)
  seen(o){if(!this.cam)return true;const g=o.geometry;if(o.boundingSphere!==undefined){if(o.boundingSphere===null)o.computeBoundingSphere();S.copy(o.boundingSphere);}else{if(!g.boundingSphere)g.computeBoundingSphere();S.copy(g.boundingSphere);}S.applyMatrix4(o.matrixWorld);
    const p=S.center,L=Math.max(0,(p.y+S.radius-this.floor)/D.y),x=p.x-D.x*L,y=p.y-D.y*L,z=p.z-D.z*L,r=S.radius+PAD;let ok=true;
    for(let i=0;i<5;i++){const q=F.planes[i],n=q.normal,a=n.x*p.x+n.y*p.y+n.z*p.z+q.constant,b=n.x*x+n.y*y+n.z*z+q.constant,m=Math.max(a,b);if(m<-r&&m<-r-TURN*Math.min(p.distanceTo(C),60)){ok=false;break;}}
    const t=(g.index?g.index.count:g.attributes.position?g.attributes.position.count:0)/3*(o.isInstancedMesh?o.count:1);if(ok){this.kept++;this.tris+=t;}else{this.left++;this.leftTris+=t;}return ok;}
}
// ---- pieces drawn many at a time (one batch = every copy of a lamp post in the district): only the copies whose shadow can land in the map's 92 m are drawn into it. The ones
// that can stand first in the batch (sunFirst puts them there when the kit lays its copies out) and the shadow drawing stops after them.
const SUN={on:false,x:0,y:0,z:0,d:new THREE.Vector3(0,1,0),stamp:0,all:false,was:new THREE.Vector3(0,1,0)},SIDE=65,UP=135,SLACK=10;
export function sunAt(sun){const t=sun.target.position;const first=!SUN.on;SUN.on=true;SUN.x=t.x;SUN.y=t.y;SUN.z=t.z;SUN.d.setFromMatrixPosition(sun.matrixWorld).sub(t).normalize();if(first||SUN.d.dot(SUN.was)<.9995){SUN.was.copy(SUN.d);SUN.stamp++;}}
export const sunStamp=()=>SUN.stamp;   // a new number when the sun has moved on: the kits lay out again
export function inSun(x,y,z,r){if(!SUN.on)return true;const dx=x-SUN.x,dy=y-SUN.y,dz=z-SUN.z,t=dx*SUN.d.x+dy*SUN.d.y+dz*SUN.d.z,R=SIDE+SLACK+r;return t<UP+SLACK+r&&dx*dx+dy*dy+dz*dz-t*t<R*R;}
function before(){this.userData.all=this.count;if(!SUN.all)this.count=Math.min(this.count,this.userData.casts);}function after(){this.count=this.userData.all;}
// L = the copies of one model at one level of detail, size = the model's [w,h,d]; ms = its meshes. Puts the copies that cast first and says how many; returns L
export function sunFirst(L,size,ms){if(!SUN.on||!ms)return L;const r=Math.hypot(size[0],size[1],size[2])/2,h=size[1]/2;let n=0;const back=[];for(let i=0;i<L.length;i++){const it=L[i],M=it.m&&it.m.elements,s=M?1:it.s||1;if(M?inSun(M[12],M[13]+h,M[14],r):inSun(it.x,(it.y||0)+h*s,it.z,r*s))L[n++]=it;else back.push(it);}for(let i=0;i<back.length;i++)L[n+i]=back[i];
  for(const m of ms){if(m.userData.casts===undefined){m.onBeforeShadow=before;m.onAfterShadow=after;m.userData.shade=m.castShadow;}m.userData.casts=n;m.castShadow=m.userData.shade&&n>0;}return L;}
