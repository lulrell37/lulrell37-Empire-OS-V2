// The light street lamps throw on the ground at night (2026-12-22: the lamps glowed but the street under them stayed black). One flat
// mesh per lamp, all drawn in two calls: it multiplies what is already on the ground (so cobbles and asphalt show in the light) and is
// off by day. Nearest MAX lamps within FAR metres of the camera, only the area he is in.
import {isDrawn} from './areas.js';
import * as THREE from 'three';
import {hillY} from './hills.js';
const MAX=110,FAR=150;
export class LampPools{
  // lamps: [{x, y, z, r (metres), k (strength)}]
  constructor(scene,lamps,{areaOf=null,hdr=()=>true}={}){this.hdr=hdr;this.lamps=lamps;this.areaOf=areaOf;this.area=null;this.cam=null;this.k=-1;this.dirty=true;
    const g=new THREE.PlaneGeometry(2,2);g.rotateX(-Math.PI/2);
    this.mat=new THREE.ShaderMaterial({transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-3,polygonOffsetUnits:-6,uniforms:{k:{value:0}},
      blending:THREE.CustomBlending,blendEquation:THREE.AddEquation,blendSrc:THREE.DstColorFactor,blendDst:THREE.OneFactor,toneMapped:false,
      vertexShader:'attribute float power;varying vec2 q;varying float p;void main(){q=position.xz;p=power;gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}',
      // a lamp's falloff on flat ground: 1/(1+d²)^1.5, brought to nothing at the rim
      fragmentShader:'uniform float k;varying vec2 q;varying float p;void main(){float d=length(q);if(d>1.)discard;float f=pow(1.+d*d*7.,-1.5)*(1.-d*d);gl_FragColor=vec4(vec3(1.,.70,.40)*f*p*k,1.);}'});
    this.power=new THREE.InstancedBufferAttribute(new Float32Array(MAX),1);g.setAttribute('power',this.power);
    const m=this.mesh=new THREE.InstancedMesh(g,this.mat,MAX);m.name='lamp-pools';m.count=0;m.frustumCulled=false;m.renderOrder=2;m.userData.areaShared=true;m.userData.noMerge=true;m.visible=false;m.raycast=()=>{};scene.add(m);
    // and the warm light itself, added on top: a dark road has nothing to multiply
    this.mat2=this.mat.clone();this.mat2.blendSrc=THREE.OneFactor;this.mat2.blendDst=THREE.OneFactor;this.mat2.uniforms={k:{value:0}};
    const m2=this.warm=new THREE.InstancedMesh(g,this.mat2,MAX);m2.name='lamp-pools-warm';m2.instanceMatrix=m.instanceMatrix;m2.count=0;m2.frustumCulled=false;m2.renderOrder=3;m2.userData.areaShared=true;m2.userData.noMerge=true;m2.visible=false;m2.raycast=()=>{};scene.add(m2);}
  view(x,z){if(!this.cam||Math.hypot(x-this.cam[0],z-this.cam[1])>10){this.cam=[x,z];this.dirty=true;}}
  setArea(a){{this.area=a;this.dirty=true;}}
  night(k){this.mat.uniforms.k.value=k;this.mat2.uniforms.k.value=k*(this.hdr()?.006:.026);   // the full picture is worked out in linear light, q=low straight on the screen
    if(k>.02&&this.dirty&&this.cam)this.lay();this.warm.count=this.mesh.count;this.mesh.visible=this.warm.visible=k>.02&&this.mesh.count>0;}
  lay(){this.dirty=false;const [cx,cz]=this.cam,M=new THREE.Matrix4(),X=new THREE.Vector3(),Y=new THREE.Vector3(),Z=new THREE.Vector3();
    const L=this.lamps.filter(l=>(!this.areaOf||isDrawn(this.areaOf(l.x,l.z)))).map(l=>[Math.hypot(l.x-cx,l.z-cz),l]).filter(a=>a[0]<FAR).sort((a,b)=>a[0]-b[0]).slice(0,MAX);
    L.forEach(([,l],i)=>{const h=1.5,sx=(hillY(l.x+h,l.z)-hillY(l.x-h,l.z))/(2*h),sz=(hillY(l.x,l.z+h)-hillY(l.x,l.z-h))/(2*h);   // lies along a sloping road
      X.set(1,sx,0).multiplyScalar(l.r);Z.set(0,sz,1).multiplyScalar(l.r);Y.set(-sx,1,-sz);M.makeBasis(X,Y,Z).setPosition(l.x,l.y+.05,l.z);this.mesh.setMatrixAt(i,M);this.power.setX(i,l.k||1);});
    this.mesh.count=L.length;this.mesh.instanceMatrix.needsUpdate=true;this.power.needsUpdate=true;}
}
