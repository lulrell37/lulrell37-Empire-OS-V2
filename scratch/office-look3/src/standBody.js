// A photo-built person (rigged.js, tools/characters) put in the shape stance.js asks for, so they can stand the new way with their own model untouched: same face, hair, clothes, skin.
// Call it in the bind pose, before any clip. Their joints, their rest turns and how far their body and clothes come out are all read from the model itself.
import * as THREE from 'three';
// the same for walking (gait.js) on everyone else's own model: nothing of the model is changed, and people made from one model share the measuring
const walked=new WeakMap();
export function walkBody(root,sex='f'){let first=null;root.traverse(m=>{if(m.isSkinnedMesh&&!first)first=m;});if(!first)return null;const g=first.geometry;let h=walked.get(g);if(h===undefined){h=standBody(root,sex,false);if(h)h.shared={};walked.set(g,h||null);return h;}
  if(!h)return null;const B={};first.skeleton.bones.forEach(b=>{B[b.name]=b;});return{...h,B};}
export function standBody(root,sex='f',hem=true){
  root.updateMatrixWorld(true);const inv=root.matrixWorld.clone().invert(),B={},sk={},JP={},order=[],own=[];let first=null;root.traverse(m=>{if(m.isSkinnedMesh&&!first)first=m;});if(!first)return null;
  const p=new THREE.Vector3(),q=new THREE.Quaternion(),s=new THREE.Vector3(),M=new THREE.Matrix4(),names=new Set(first.skeleton.bones.map(b=>b.name));
  first.skeleton.bones.forEach((b,i)=>{const n=b.name;order.push(n);B[n]=b;/* the rest pose the skin was bound in, not whatever a clip has done since */M.copy(first.skeleton.boneInverses[i]).invert().premultiply(first.bindMatrixInverse).premultiply(first.matrixWorld).premultiply(inv).decompose(p,q,s);
    JP[n]=p.toArray();sk[n]={p:b.parent&&names.has(b.parent.name)?b.parent.name:null,w:{q:q.toArray()}};});
  if(!B.pelvis||!B.thigh_l||!sk.pelvis.p)return null;
  // the lowest point of the soles: a platform heel stands on the floor, not in or over it
  let sole=9;const list=[];root.traverse(m=>{if(m.isSkinnedMesh&&/^(body|outfit)/.test(m.name||''))list.push(m);});if(!list.length)root.traverse(m=>{if(m.isSkinnedMesh)list.push(m);});
  const read=m=>{const a=m.geometry.attributes,N=a.position.count,P=new Float32Array(N*3),si=new Uint16Array(N*4),sw=new Float32Array(N*4),map=m.skeleton.bones.map(b=>order.indexOf(b.name)),W=inv.clone().multiply(m.matrixWorld);
    for(let i=0;i<N;i++){p.fromBufferAttribute(a.position,i).applyMatrix4(W).toArray(P,i*3);sole=Math.min(sole,p.y);for(let k=0;k<4;k++){si[i*4+k]=Math.max(0,map[a.skinIndex.getComponent(i,k)]);sw[i*4+k]=a.skinWeight.getComponent(i,k);}}return{P,si,sw};};
  if(hem)tuck(list);const got=list.map(m=>[m,read(m)]);for(const n in JP)if(n!==sk.pelvis.p)JP[n][1]-=sole;
  for(const [m,{P,si,sw}] of got){for(let i=1;i<P.length;i+=3)P[i]-=sole;own.push({name:/^body/.test(m.name)?'body':'clothes_all',uuid:m.uuid,geometry:{attributes:{position:new THREE.BufferAttribute(P,3),skinIndex:new THREE.BufferAttribute(si,4),skinWeight:new THREE.BufferAttribute(sw,4)}}});}
  const body=own.find(m=>m.name==='body')||own[0],a=body.geometry.attributes;
  return{B,own,body,V:body.uuid,VT:a.position.array,b4:{I:a.skinIndex.array,W:a.skinWeight.array},H:{sk,order,sex},po:{JP},sole,look:{sex,clothes:{bottom:1}}};}

// Skin under a short skirt moves with the skirt: weighted on its own it came through the back of the hem as soon as a leg went forward or the hips tipped. Fades out over 7 cm below the hem. Once per model file.
function tuck(list){const bo=list.find(m=>/^body/.test(m.name)),ou=list.find(m=>/^outfit/.test(m.name));if(!bo||!ou||bo.geometry.userData.tucked)return;bo.geometry.userData.tucked=true;
  const a=bo.geometry.attributes,o=ou.geometry.attributes,order=bo.skeleton.bones.map(b=>b.name),map=ou.skeleton.bones.map(b=>order.indexOf(b.name)),hipY=new THREE.Vector3().setFromMatrixPosition(new THREE.Matrix4().copy(ou.skeleton.boneInverses[map.indexOf(order.indexOf('thigh_l'))]).invert()).y;
  const C=.02,cells=new Map(),key=(x,y,z)=>Math.floor(x/C)+','+Math.floor(y/C)+','+Math.floor(z/C),lo=hipY-.32,hi=hipY+.12;for(let i=0;i<o.position.count;i++){const y=o.position.getY(i),x=o.position.getX(i);if(y<lo||y>hi||Math.abs(x)>.34)continue;const k=key(x,y,o.position.getZ(i));if(!cells.has(k))cells.set(k,[]);cells.get(k).push(i);}
  if(!cells.size)return;const si=a.skinIndex.clone(),sw=new THREE.BufferAttribute(new Float32Array(a.position.count*4),4);for(let i=0;i<a.position.count*4;i++)sw.array[i]=a.skinWeight.getComponent(i>>2,i&3);
  for(let i=0;i<a.position.count;i++){const x=a.position.getX(i),y=a.position.getY(i),z=a.position.getZ(i);if(y<lo-.02||y>hi||Math.abs(x)>.32)continue;let b=-1,bd=.09;const cx=Math.floor(x/C),cy=Math.floor(y/C),cz=Math.floor(z/C);
    for(let u=-2;u<3;u++)for(let v=-1;v<5;v++)for(let w=-2;w<3;w++)for(const j of cells.get((cx+u)+','+(cy+v)+','+(cz+w))||[]){const d=Math.hypot(o.position.getX(j)-x,o.position.getY(j)-y,o.position.getZ(j)-z);if(d<bd){bd=d;b=j;}}
    if(b<0)continue;const below=Math.max(0,o.position.getY(b)-y-.008),t=Math.max(0,1-below/.07),f=t*t*(3-2*t);if(f<=0)continue;const W={};for(let k=0;k<4;k++){const p=si.getComponent(i,k),q=map[o.skinIndex.getComponent(b,k)];W[p]=(W[p]||0)+sw.getComponent(i,k)*(1-f);if(q>=0)W[q]=(W[q]||0)+o.skinWeight.getComponent(b,k)*f;}
    const L=Object.entries(W).sort((p,q)=>q[1]-p[1]).slice(0,4),n=L.reduce((p,q)=>p+q[1],0)||1;for(let k=0;k<4;k++){si.setComponent(i,k,L[k]?+L[k][0]:0);sw.setComponent(i,k,L[k]?L[k][1]/n:0);}}
  bo.geometry.setAttribute('skinIndex',si);bo.geometry.setAttribute('skinWeight',sw);}
