// Mirrors that show the room. The glass of every mirror in the furniture (estateCatalog.js) is one shared silver material; the nearest one he
// can see within REACH is given a real reflection: the room drawn again from the other side of the glass, small, every second frame, and only
// what stands in front of it. One at a time, nothing drawn when no mirror is in view. (2026-12-25: they hung on the walls as black boards.)
import * as THREE from 'three';
import {PLACED} from './estateProps.js';import {CUT} from './textures.js';
const REACH=11,NAME=/(^|_)mirror(\.\d+)?$/;
const idle=new THREE.MeshStandardMaterial({name:'mirror_idle',color:0xaeb4b8,roughness:.12,metalness:.35,envMapIntensity:1.4,emissive:0x8a8d8c,emissiveIntensity:.22});
const live=new THREE.ShaderMaterial({name:'mirror_live',uniforms:{t:{value:null},m:{value:new THREE.Matrix4()}},
  vertexShader:'uniform mat4 m;varying vec4 q;void main(){vec4 w=modelMatrix*vec4(position,1.);q=m*w;gl_Position=projectionMatrix*viewMatrix*w;}',
  fragmentShader:'uniform sampler2D t;varying vec4 q;void main(){vec3 c=texture2DProj(t,q).rgb;gl_FragColor=vec4(c*vec3(.93,.95,.945)+.004,1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}'});
// a model as it comes in (estateProps.js template): its glass gets the shared material. The carved mirror is one mesh with one photo: its flat
// pane is cut out of it first.
export function silver(s,key){let any=false;if(key==='mirror')s.traverse(o=>{if(o.isMesh&&!any)any=pane(o);});
  s.traverse(o=>{if(!o.isMesh)return;const one=m=>{if(!NAME.test(m.name||'')||m===idle)return m;any=true;return idle;};o.material=Array.isArray(o.material)?o.material.map(one):one(o.material);});if(any)KEYS.add(key);return any;}
const KEYS=new Set();
function pane(o){const g=o.geometry,p=g.attributes.position,I=g.index;if(!I)return false;const keep=[],cut=[],a=new THREE.Vector3(),b=new THREE.Vector3(),c=new THREE.Vector3(),n=new THREE.Vector3(),H=new Map();
  const at=t=>{a.fromBufferAttribute(p,I.getX(t));b.fromBufferAttribute(p,I.getX(t+1));c.fromBufferAttribute(p,I.getX(t+2));n.copy(b).sub(a).cross(c.sub(a));const l=n.length();return n.z/(l||1)>.999?[Math.round(a.z*1000),l]:null;};
  for(let t=0;t<I.count;t+=3){const r=at(t);if(r)H.set(r[0],(H.get(r[0])||0)+r[1]);}const z=[...H].sort((x,y)=>y[1]-x[1])[0];if(!z)return false;
  for(let t=0;t<I.count;t+=3){const r=at(t);(r&&Math.abs(r[0]-z[0])<=1?cut:keep).push(I.getX(t),I.getX(t+1),I.getX(t+2));}
  const g2=g.clone();g2.setIndex(cut);g.setIndex(keep);const m=new THREE.Mesh(g2,idle);m.name='glass';m.receiveShadow=false;o.add(m);return true;}
const isGlass=m=>m===idle||m===live;
export class Mirrors{
  constructor(renderer,low){this.r=renderer;this.low=low;this.cam=new THREE.PerspectiveCamera();this.at=null;this.n=0;this.t=0;this.on=true;this.drawn=0;}
  // the mirror to draw: the nearest whose face is towards the camera and in the picture
  pick(camera){if(!KEYS.size)return null;let best=null,bd=REACH;_f.setFromProjectionMatrix(_m.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
    for(const r of PLACED){if(!r.o||!r.o.parent||!KEYS.has(r.key)||Math.abs(r.x-camera.position.x)>REACH||Math.abs(r.z-camera.position.z)>REACH)continue;let up=true;for(let p=r.o;p;p=p.parent)if(!p.visible){up=false;break;}if(!up)continue;
      r.o.traverse(o=>{if(!o.isMesh||!isGlass(o.material))return;const g=o.geometry;if(!g.boundingSphere)g.computeBoundingSphere();_s.copy(g.boundingSphere).applyMatrix4(o.matrixWorld);const d=_s.center.distanceTo(camera.position);if(d>=bd||!_f.intersectsSphere(_s))return;
        const q=face(o,r.o);if(_v.copy(camera.position).sub(q.p).dot(q.n)<=.02)return;bd=d;best={o,...q};});}
    return best;}
  // before the picture is drawn. skip: things not to be seen in it (the name tags)
  tick(scene,camera,skip=[],now=false){if(!this.on)return;this.n++;if(now)this.first=true;if(now||this.n%8===1||this.at&&!this.at.o.parent){const w=this.pick(camera);if((w&&w.o)!==(this.at&&this.at.o)){if(this.at)this.at.o.material=idle;this.at=w;this.first=true;}}
    const w=this.at;if(!w){if(this.rt&&++this.t>900){this.rt.dispose();this.rt=null;live.uniforms.t.value=null;}return;}this.t=0;if(!this.first&&this.n&1)return;
    const c=this.cam,{n,p}=w,cp=_v.copy(camera.position),d=cp.clone().sub(p).dot(n);if(d<=.02)return;
    if(!this.rt){const h=this.low?384:720;this.rt=new THREE.WebGLRenderTarget(Math.round(h*Math.min(2.2,Math.max(.6,camera.aspect))),h,{type:THREE.HalfFloatType,samples:this.low?0:4});live.uniforms.t.value=this.rt.texture;}
    // the camera's own place and turn, reflected in the glass
    camera.getWorldDirection(_d);const at=cp.clone().add(_d),flip=v=>v.addScaledVector(n,-2*_e.copy(v).sub(p).dot(n));_u.set(0,1,0).applyQuaternion(camera.quaternion);_u.addScaledVector(n,-2*_u.dot(n));
    c.position.copy(flip(cp.clone()));c.up.copy(_u);c.lookAt(flip(at));c.near=.05;c.far=60;c.projectionMatrix.copy(camera.projectionMatrix);c.updateMatrixWorld();c.matrixWorldInverse.copy(c.matrixWorld).invert();
    live.uniforms.m.value.set(.5,0,0,.5,0,.5,0,.5,0,0,.5,.5,0,0,0,1).multiply(c.projectionMatrix).multiply(c.matrixWorldInverse);
    // nothing behind the glass: the near plane is laid on it (Lengyel)
    _pl.setFromNormalAndCoplanarPoint(n,p).applyMatrix4(c.matrixWorldInverse);const k=_q.set(_pl.normal.x,_pl.normal.y,_pl.normal.z,_pl.constant-.004),e=c.projectionMatrix.elements;
    const x=(Math.sign(k.x)+e[8])/e[0],y=(Math.sign(k.y)+e[9])/e[5],v=(1+e[10])/e[14],s=2/(k.x*x+k.y*y-k.z+k.w*v);e[2]=k.x*s;e[6]=k.y*s;e[10]=k.z*s+1;e[14]=k.w*s;c.projectionMatrixInverse.copy(c.projectionMatrix).invert();
    const r=this.r,sm=r.shadowMap.autoUpdate,su=r.shadowMap.needsUpdate,old=r.getRenderTarget(),cut=[CUT.uOn.value,CUT.uWall.value,CUT.uLotN.value],vis=skip.map(o=>o.visible),mw=scene.matrixWorldAutoUpdate;
    skip.forEach(o=>o.visible=false);w.o.visible=false;CUT.uOn.value=0;CUT.uWall.value=0;CUT.uLotN.value=0;r.shadowMap.autoUpdate=false;r.shadowMap.needsUpdate=false;scene.matrixWorldAutoUpdate=!!this.first;
    try{r.setRenderTarget(this.rt);r.clear();r.render(scene,c);this.drawn++;}finally{r.setRenderTarget(old);scene.matrixWorldAutoUpdate=mw;r.shadowMap.autoUpdate=sm;r.shadowMap.needsUpdate=su;[CUT.uOn.value,CUT.uWall.value,CUT.uLotN.value]=cut;w.o.visible=true;skip.forEach((o,i)=>o.visible=vis[i]);}
    w.o.material=live;this.first=false;}
}
const _f=new THREE.Frustum(),_m=new THREE.Matrix4(),_s=new THREE.Sphere(),_v=new THREE.Vector3(),_d=new THREE.Vector3(),_u=new THREE.Vector3(),_e=new THREE.Vector3(),_pl=new THREE.Plane(),_q=new THREE.Vector4();
// where the glass is and which way it looks: its biggest triangle, turned to the furniture's own front (+z)
function face(o,root){let q=o.geometry.userData.pane;if(!q){const g=o.geometry,p=g.attributes.position,I=g.index,N=I?I.count:p.count,a=new THREE.Vector3(),b=new THREE.Vector3(),c=new THREE.Vector3();let L=0;q={p:new THREE.Vector3(),n:new THREE.Vector3(0,0,1)};
    for(let t=0;t<N;t+=3){const k=i=>I?I.getX(t+i):t+i;a.fromBufferAttribute(p,k(0));b.fromBufferAttribute(p,k(1)).sub(a);c.fromBufferAttribute(p,k(2)).sub(a);b.cross(c);const l=b.length();if(l>L){L=l;q.n.copy(b).divideScalar(l);q.p.copy(a);}}g.userData.pane=q;}
  const n=q.n.clone().transformDirection(o.matrixWorld),p=q.p.clone().applyMatrix4(o.matrixWorld),f=new THREE.Vector3(0,0,1).transformDirection(root.matrixWorld);if(n.dot(f)<0)n.negate();
  // a pane with thickness: stand on its front skin
  const g=o.geometry;if(!g.boundingBox)g.computeBoundingBox();return {n,p};}
