// Smaller numbers for the shapes the code draws itself (owner, 2026-12-25: "do eerything ossible there is to do for lag"): roads, walls, trims and room shells kept
// every normal and colour as full floats, 12 bytes each, in the page and again on the graphics card. A normal needs 4 bytes and a colour 6; the picture is the same.
import * as THREE from 'three';
const done=new WeakSet(),made=new WeakMap();   // made: the ground's tiles share one set of points, so it is changed once and stays shared
export const saved={bytes:0,shapes:0};
export function compact(root){root.traverse(o=>{const g=o.geometry;if(!g||done.has(g)||o.isSkinnedMesh||g.morphAttributes.position||g.morphAttributes.normal)return;done.add(g);let b=0;
    const plain=a=>a&&!a.isInterleavedBufferAttribute&&!a.isInstancedBufferAttribute&&a.array instanceof Float32Array&&a.usage===THREE.StaticDrawUsage&&!a.version&&a.itemSize===3;
    const n=g.attributes.normal;if(made.has(n))g.setAttribute('normal',made.get(n));else if(plain(n)){const s=n.array,c=n.count,t=new Int8Array(c*4);for(let i=0;i<c;i++)for(let k=0;k<3;k++)t[i*4+k]=Math.max(-127,Math.min(127,Math.round(s[i*3+k]*127)));const a=new THREE.BufferAttribute(t,4,true);made.set(n,a);g.setAttribute('normal',a);b+=s.byteLength-t.byteLength;}
    const q=g.attributes.color;if(made.has(q))g.setAttribute('color',made.get(q));else if(plain(q)){const s=q.array;let ok=true;for(let i=0;i<s.length;i++)if(!(s[i]>=0&&s[i]<=1)){ok=false;break;}
      if(ok){const t=new Uint16Array(s.length);for(let i=0;i<s.length;i++)t[i]=Math.round(s[i]*65535);const a=new THREE.BufferAttribute(t,3,true);made.set(q,a);g.setAttribute('color',a);b+=s.byteLength-t.byteLength;}}
    if(b){saved.bytes+=b;saved.shapes++;}});return root;}
