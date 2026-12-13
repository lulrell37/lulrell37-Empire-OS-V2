import * as THREE from 'three';
import {Batch,sideBox,Nav,col} from './util.js';
import {labelSprite} from './textures.js';
export const HX=2000,HZ=2000;
// One interior per playable household (owner, 2026-12-12: Dion playable): o = {ox, oz, sign, floor, wall, bed, rug}.
export function buildHome(scene,o={}){const HX=o.ox??2000,HZ=o.oz??2000,c0=o.colors||{};const B=new Batch(),E=new Batch(),nav=new Nav(HX-7,HZ-5,14,10,1);
  const box=(x0,y0,z0,x1,y1,z1,c,b=B)=>sideBox(b,b,HX+x0,HZ+z0,HX+x1,HZ+z1,y0,y1,col(c),col(c),1e9,1e9);
  box(-7.2,-.3,-5.2,7.2,0,5.2,c0.floor||'#6b4a30');box(-5,0,-3.5,1,.03,.9,c0.rug||'#7a3a3a');
  box(-7.2,0,-5.2,7.2,3.2,-5,c0.wall||'#e8dcc6');box(-7.2,0,-5.2,-7,3.2,5.2,c0.wall2||'#e2d6c0');box(7,0,-5.2,7.2,3.2,5.2,c0.wall2||'#e2d6c0');
  box(-7.2,0,5,-1.4,.4,5.2,'#e8dcc6');box(1.4,0,5,7.2,.4,5.2,'#e8dcc6');box(-1.4,0,5,1.4,.1,5.4,'#e0b02a',E);// door mat
  // bed
  box(-6.8,0,-4.8,-4.4,.5,-1.6,'#5a3a22');box(-6.7,.5,-4.7,-4.5,.8,-1.7,c0.bed||'#3a6ab8');box(-6.7,.8,-4.7,-4.5,.95,-3.8,'#f0f0f0');nav.block(HX-6.9,HZ-4.9,HX-4.3,HZ-1.5,0);
  // sofa + tv
  box(-1,0,-1.5,2.6,.5,-.4,'#3a4a5a');box(-1,.5,-1.5,2.6,1.1,-1.2,'#3a4a5a');nav.block(HX-1.1,HZ-1.6,HX+2.7,HZ-.3,0);
  box(-1,.0,-4.9,2.6,.5,-4.2,'#2a2a2f');box(-.8,.9,-4.95,2.4,2.2,-4.9,'#0a0a0e');box(-.7,1,-4.9,2.3,2.1,-4.88,'#2a4a7a',E);nav.block(HX-1.1,HZ-5,HX+2.7,HZ-4.1,0);
  // kitchen counter
  box(4,0,-4.9,6.9,1,-4,'#cfcfc8');box(4,1,-4.9,6.9,1.08,-4,'#2a2a2f');nav.block(HX+3.9,HZ-5,HX+7,HZ-3.9,0);
  box(4.5,0,0,6.5,.8,1.6,'#8a5a35');nav.block(HX+4.4,HZ-.1,HX+6.6,HZ+1.7,0);
  box(5.7,0,3.4,6.5,1.4,4.2,'#3f8a45');nav.block(HX+5.6,HZ+3.3,HX+6.6,HZ+4.3,0); // plant (the front-left corner is the bathroom now)
  // the computer (owner, 2026-12-13): a desk on the right wall; tapping it opens the web full screen (tarellbempire.com first)
  box(5.4,0,1.9,6.9,.78,3.1,'#4a3424');box(6.55,.78,2.05,6.7,1.45,2.95,'#141418');box(6.5,.86,2.12,6.55,1.39,2.88,'#3d7ad9',E);box(5.9,.78,2.2,6.2,.8,2.8,'#222');
  nav.block(HX+5.3,HZ+1.8,HX+7,HZ+3.2,0);
  box(-4.2,2,-4.95,-2.4,3,-4.9,'#d4a017');// frame
  const lamp=box(-3.2,0,-3.2,-3.0,1.5,-3,'#444');box(-3.4,1.4,-3.4,-2.8,1.7,-2.8,'#ffe3a0',E);
  const mk=(b,m)=>{const me=new THREE.Mesh(b.geo(),m);me.receiveShadow=true;me.castShadow=true;scene.add(me);return me;};
  const g=new THREE.Group();scene.add(g);const m1=mk(B,new THREE.MeshStandardMaterial({vertexColors:true,roughness:.7})),m2=mk(E,new THREE.MeshBasicMaterial({vertexColors:true,toneMapped:false}));
  const L=new THREE.PointLight(0xffe2b0,40,22,1.5);L.position.set(HX,2.6,HZ-1);scene.add(L);
  const L2=new THREE.PointLight(0xfff0d8,18,16,1.5);L2.position.set(HX-4,2.4,HZ+2);scene.add(L2);
  const sign=labelSprite(o.sign||'HOME','#e0b02a','',.9);sign.position.set(HX,3.3,HZ-4.8);scene.add(sign);
  return{ox:HX,oz:HZ,nav,meshes:[m1,m2,sign,L,L2],door:{x:HX,z:HZ+4.3,box:[HX-1.4,0,HZ+4.9,HX+1.4,.5,HZ+5.5]},pc:{x:HX+6.1,z:HZ+2.5,go:[HX+4.7,HZ+2.5],box:[HX+5.4,0,HZ+1.9,HX+6.9,1.5,HZ+3.1]},
  // the bed's point is its middle and its box is the whole bed (it used to be a point past its foot corner, so a tap on the top of the bed missed)
  bed:{x:HX-5.6,z:HZ-3.2,go:[HX-3.7,HZ-2.4],box:[HX-6.8,0,HZ-4.8,HX-4.4,1,HZ-1.6]},spawn:{x:HX,z:HZ+3.2},lights:[L,L2]};}
