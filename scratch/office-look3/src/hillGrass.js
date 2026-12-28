// The grass of Empire Hills is split very fine so it lies on the slopes: hundreds of thousands of triangles, drawn from the whole map (owner, 2026-12-28: "cut the waste").
// It is its own sheet now, drawn only when he is near the hills. From further off a plain sheet of the same grass over the same hills (a point every 25 m) stands there instead.
import * as THREE from 'three';import {LIFT_BOX,hillY} from './hills.js';
const NEAR=500,BACK=60,STEP=25,[X0,Z0,X1,Z1]=LIFT_BOX;
const S={fine:null,far:null,on:true};
export function cutHills(g){const p=g.attributes.position,I=g.index.array,a=[],b=[];
  for(let t=0;t<I.length;t+=3){const x=(p.getX(I[t])+p.getX(I[t+1])+p.getX(I[t+2]))/3,z=(p.getZ(I[t])+p.getZ(I[t+1])+p.getZ(I[t+2]))/3,L=x>X0&&x<X1&&z>Z0&&z<Z1?b:a;L.push(I[t],I[t+1],I[t+2]);}
  const fine=new THREE.BufferGeometry();for(const k in g.attributes)fine.setAttribute(k,g.attributes[k]);fine.setIndex(new THREE.Uint32BufferAttribute(b,1));g.setIndex(new THREE.Uint32BufferAttribute(a,1));
  return {meshes(ground){const far=new THREE.PlaneGeometry(X1-X0,Z1-Z0,Math.round((X1-X0)/STEP),Math.round((Z1-Z0)/STEP)).rotateX(-Math.PI/2).translate((X0+X1)/2,0,(Z0+Z1)/2),q=far.attributes.position,u=far.attributes.uv;
    for(let i=0;i<q.count;i++){const x=q.getX(i),z=q.getZ(i);q.setY(i,hillY(x,z)-.3);u.setXY(i,x/4,z/4);}far.computeVertexNormals();
    const put=(geo,name)=>{const m=new THREE.Mesh(geo,ground.material);m.name=name;m.receiveShadow=true;m.userData.areaShared=true;ground.add(m);return m;};
    S.fine=put(fine,'grass-land-hills');S.far=put(far,'grass-far');show(true);}};}
function show(near){S.on=near;S.fine.traverse(o=>{o.layers.mask=near?1:0;});S.far.layers.mask=near?0:1;}
// x, z: where he is; null = everything as it is up close (the office's picture of the city)
export function hillGrass(x,z){if(!S.fine)return;const d=x==null?0:Math.hypot(Math.max(X0-x,0,x-X1),Math.max(Z0-z,0,z-Z1)),near=d<(S.on?NEAR+BACK:NEAR);if(near!==S.on)show(near);}
