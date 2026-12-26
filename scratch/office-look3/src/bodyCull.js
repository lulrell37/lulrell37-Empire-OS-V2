// A person out of the picture isn't drawn (owner, 2026-12-26: "i dont want my game or machine to lag"). Bodies were never tested against the
// view, because a posed body has no fixed size: everyone behind him was drawn in full, some ten draws each. Now each of a body's meshes
// carries one ball big enough for any pose (R metres round where it was first seen), and the camera and the sun each test it on their own, so
// the shadow of somebody just out of the picture still falls into it.
import * as THREE from 'three';
const R=3.2,V=new THREE.Vector3();
function ball(){const p=this.geometry.attributes.position,n=p.count,st=Math.max(1,Math.floor(n/160)),b=new THREE.Box3();
  // 160 of its points are enough for the middle: three's own way moves every point of the body on the processor the first time it is drawn
  for(let i=0;i<n;i+=st)b.expandByPoint(this.getVertexPosition(i,V));
  const s=this.boundingSphere||(this.boundingSphere=new THREE.Sphere());b.getCenter(s.center);
  const k=this.matrixWorld.getMaxScaleOnAxis();s.radius=R/(k>1e-6?k:1);if(!isFinite(s.center.x+s.radius)){s.center.set(0,0,0);s.radius=1e9;}}
export function cullBody(o){if(!o.isSkinnedMesh){o.frustumCulled=false;return;}o.userData.ball=true;o.boundingSphere=null;o.computeBoundingSphere=ball;o.frustumCulled=true;}
// lashes and brows are flat cards: three draws a see-through two-sided thing twice (its back, then its front), which nobody can tell on a hair
export const onePass=m=>{m.forceSinglePass=true;return m;};
