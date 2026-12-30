// Hair from further off (owner, 2026-12-29: "i think it the cgaracter itself"): his own hair was 220,800 triangles and the fuzz under it 187,000, on every picture, also when his head was a
// hundred dots tall, and everybody near him the same: six tenths of the whole picture went on one person. A hair thinner than a dot can't be seen by itself, so from there on fewer of them are drawn, as
// much wider as they are fewer: each about a dot wide, the same head of hair. Near by it is every hair, as before. It goes up and down hair by hair, so nothing ever switches.
// loose hair: fewer of them showed from 9 m (test-hair-far.mjs), so these are always every hair
export const WHOLE=new Set(['curls','highpony','longwaves','puff','messybun','ponytail','wavy','bun','pixie']);
const WIDTH=.8,LEAST=.05,BEND=.12,LAYER=.4;
// every lock again with a third of its bends, behind the full list. off: how far that moves the hair on the whole (metres): straight hair next to nothing, a curl its own width. It is used only
// where that is well under a dot
export function farIndex(ix,seg,P){const lk=seg*6,all=ix.length,k=seg>=9?3:seg>=6?2:1;if(k<2||!(seg>0))return{index:ix,all,seg,k:1};const n=all/lk,S=Math.ceil(seg/k),o=new Uint32Array(all+n*S*6);o.set(ix);let w=all;
  for(let i=0;i<n;i++){const v=ix[i*lk];for(let s=0;s<seg;s+=k){const a=v+s*2,b=v+Math.min(seg,s+k)*2;o[w++]=a;o[w++]=a+1;o[w++]=b;o[w++]=a+1;o[w++]=b+1;o[w++]=b;}}
  let sum=0,m=0;for(let i=0;i<n;i+=Math.max(1,n>>8)){const v=ix[i*lk];for(let s=0;s<seg;s+=k){const e=Math.min(seg,s+k),a=(v+s*2)*3,b=(v+e*2)*3;for(let j=s+1;j<e;j++){const t=(j-s)/(e-s),q=(v+j*2)*3;let d=0;for(let c=0;c<3;c++)d+=(P[q+c]-P[a+c]-(P[b+c]-P[a+c])*t)**2;sum+=d;m++;}}}
  return{index:o,all,seg,k,few:S*6,off:Math.sqrt(sum/Math.max(1,m))};}
// how much of the head one dot of the picture covers, in metres; 0 = a flat view (no distance)
export function dotAt(cam,e,tall){const p=cam.projectionMatrix.elements;if(p[11]===0)return 0;const c=cam.matrixWorld.elements,d=Math.hypot(c[12]-e[12],c[13]-e[13],c[14]-e[14]);return 2*Math.max(0,d-.12)/(p[5]*Math.max(200,tall));}
// how many of the locks, and whether with fewer bends
export function locksAt(u,dot){const f=dot>0?Math.min(1,Math.max(LEAST,u.w*.9/(WIDTH*dot))):1;return{f,few:u.far.k>1&&u.far.off<dot*BEND};}
export function thin(g,U,dot){const u=g.userData,F=u.far,q=locksAt(u,dot),n=F.all/(F.seg*6),k=Math.max(Math.min(n,150),Math.ceil(n*q.f));U.uWide.value=n/k;if(q.few)g.setDrawRange(F.all,k*F.few);else g.setDrawRange(0,k*F.seg*6);}
export function thick(g,U){U.uWide.value=1;g.setDrawRange(0,g.userData.far.all);}
// the fuzz: layers half a dot apart are one layer
export const layersAt=(all,tall,dot)=>dot>0?Math.max(Math.min(all,8),Math.min(all,Math.ceil(tall/(dot*LAYER)))):all;
