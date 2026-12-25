// The soft dark under a piece of furniture where it meets the floor (owner, 2026-12-25: insides at the same level as outsides). Without it
// everything indoors looked set on top of the picture. One flat square per piece, all of a floor's in ONE draw, no light to work out, so it
// costs next to nothing. estateProps.js tells it when a piece comes, moves or goes; a furniture group takes part once it has userData.fy, its floor's height.
import * as THREE from 'three';
const PAD=.17,LIFT=.02;let MAT=null;const dirty=new Set();
const mat=()=>MAT||(MAT=new THREE.ShaderMaterial({transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-4,
  vertexShader:`varying vec2 vQ;varying vec2 vH;varying float vA;
void main(){vec3 a=instanceMatrix[0].xyz,c=instanceMatrix[2].xyz;vH=vec2(length(a),length(c));vA=length(instanceMatrix[1].xyz);vec2 e=vH+${PAD.toFixed(2)};vQ=position.xz*e;
vec3 p=instanceMatrix[3].xyz+a/vH.x*vQ.x+c/vH.y*vQ.y;gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}`,
  // how far this spot is from the piece's own outline (corners rounded): darkest well under it, gone PAD metres out
  fragmentShader:`varying vec2 vQ;varying vec2 vH;varying float vA;
void main(){float r=min(.12,min(vH.x,vH.y)*.6);vec2 q=abs(vQ)-vH+r;float d=length(max(q,0.))+min(max(q.x,q.y),0.)-r;float k=1.-smoothstep(-.10,${PAD.toFixed(2)},d);gl_FragColor=vec4(0.,0.,0.,k*k*vA);}`}));
const GEO=(()=>{let g;return()=>g||(g=new THREE.PlaneGeometry(2,2).rotateX(-Math.PI/2));})();
export const touch=g=>{if(g&&g.userData.fy!=null)dirty.add(g);};
// what a piece leaves on the floor: nothing for a rug, a wall piece or a thing on a table; less under legs than under a box
export function footOf(size,k){const w=size.x*k,h=size.y*k,d=size.z*k;return h<.09||Math.min(w,d)<.05?null:{w:w/2,d:d/2,a:h<.3?.42:.55};}
const _m=new THREE.Matrix4(),_q=new THREE.Quaternion(),_s=new THREE.Vector3(),_p=new THREE.Vector3(),UP=new THREE.Vector3(0,1,0);
export function underfoot(){if(!dirty.size)return;for(const g of dirty){const fy=g.userData.fy,L=g.children.filter(o=>o.userData.foot&&Math.abs(o.position.y-fy)<.05&&o.visible);let m=g.userData.under;
    if(m&&m.userData.cap<L.length){m.removeFromParent();m.dispose();m=null;}
    if(!m){if(!L.length)continue;const cap=Math.ceil(L.length*1.4)+8;m=g.userData.under=new THREE.InstancedMesh(GEO(),mat(),cap);m.name='underfoot';m.userData.cap=cap;m.userData.noMerge=m.userData.noAO=true;m.frustumCulled=false;m.castShadow=m.receiveShadow=false;m.renderOrder=-1;m.raycast=()=>{};}
    if(m.parent!==g)g.add(m);
    L.forEach((o,i)=>{const f=o.userData.foot;_m.compose(_p.set(o.position.x,fy+LIFT,o.position.z),_q.setFromAxisAngle(UP,o.rotation.y),_s.set(f.w,f.a,f.d));m.setMatrixAt(i,_m);});m.count=L.length;m.instanceMatrix.needsUpdate=true;}
  dirty.clear();}
