// The trail truck's suspension (owner, 2026-12-27, the car plan part 5: "an offroad lifted truck with visible suspension"). Its model (tools/vehicles/real_specs.py
// _crawl) has two solid axles, a coil at each corner, shocks and links, in materials of their own (susp_*). Here every wheel finds its own ground: the axle
// tips with its two wheels, the coil over a high wheel is squeezed and the other hangs, and the body floats between them.
import * as THREE from 'three';
export const TRAVEL=.27;   // metres a wheel can rise or drop from where it stands
export const MOVES=/^susp_/;
// one frame of the sums: how high each wheel's ground is against the body's plane -> each wheel's move, soft at the ends of its travel
export const reach=d=>TRAVEL*Math.tanh(d/TRAVEL);
export function articulate(h,x){const [fl,fr,rl,rr]=h.map(reach);return {w:[fl,fr,rl,rr],y:[(fl+fr)/2,(rl+rr)/2],tip:[Math.atan2(fl-fr,2*x),Math.atan2(rl-rr,2*x)]};}
// the body's own height and lie over four wheels' ground (fl fr rl rr), half track x, half wheelbase z
export function planeOf(g,x,z){const [a,b,c,d]=g;return {y:(a+b+c+d)/4,pitch:-Math.atan2((a+b-c-d)/2,2*z),roll:Math.atan2((a+c-b-d)/2,2*x)};}
// heroCars.js: the moving pieces under their axle. add(mesh pieces) by the axle nearest in z
export function rigSusp(root,W){const G=W.map((w,i)=>{const g=new THREE.Group();g.name=i?'AxleRear':'AxleFront';g.position.set(0,w.y,w.z);root.add(g);return g;}),C={};
  for(let i=0;i<2;i++)for(const s of ['L','R']){const g=new THREE.Group();g.name='Coil'+(i?'Rear':'Front')+s;g.position.set(0,W[i].y+.5,W[i].z);root.add(g);C[i+s]=g;}
  return (name,x,y,z)=>{const i=Math.abs(z-W[0].z)<Math.abs(z-W[1].z)?0:1;return name==='susp_coil'&&Math.abs(x)>.35?C[i+(x>0?'L':'R')]:G[i];};}
// each frame, after the car stands where it is: m = its mesh group (drive.js), ground(x, z)
const V=new THREE.Vector3();
export function flex(m,ground,dt){const M=m.userData.model;if(!M)return;let S=m.userData.susp;
  if(!S||S.M!==M){const n=k=>M.getObjectByName(k),wh=['WheelFrontL','WheelFrontR','WheelRearL','WheelRearR'].map(n);if(wh.some(w=>!w)||!n('AxleFront')){m.userData.susp={M,none:true};return;}
    S=m.userData.susp={M,wh,ax:[n('AxleFront'),n('AxleRear')],co:[n('CoilFrontL'),n('CoilFrontR'),n('CoilRearL'),n('CoilRearR')],y:wh.map(w=>w.position.y),now:[0,0,0,0]};}
  if(S.none)return;m.updateMatrixWorld(true);const k=dt?1-Math.exp(-dt*16):1,x=Math.abs(S.wh[0].position.x);
  S.wh.forEach((w,i)=>{V.set(w.position.x,0,w.position.z).applyMatrix4(m.matrixWorld);S.now[i]+=(ground(V.x,V.z)-V.y-S.now[i])*k;});
  const A=articulate(S.now,x);S.wh.forEach((w,i)=>{w.position.y=S.y[i]+A.w[i];w.rotation.z=A.tip[i>>1];S.co[i].scale.y=(.5-A.w[i]*.8)/.5;});S.ax.forEach((a,i)=>{a.position.y=S.y[i*2]+A.y[i];a.rotation.z=A.tip[i];});}
