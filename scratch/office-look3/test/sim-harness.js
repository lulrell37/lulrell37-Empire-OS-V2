// test-sims.mjs's page: the real SimBody / SimPeople / Life code on the real character files, in a plain three.js scene.
import * as THREE from 'three';
import {loadAnims,RiggedBody,LOD_NEAR} from '../src/rigged.js';
import {SimBody,SimPeople,garmentsOf,applyShape,buildSimRoot,freeSimRoot} from '../src/simBody.js';
import * as simSpec from '../src/simSpec.js';
import {SLIDERS,BODY_PRESETS,blankSpec,normalizeSpec,mergeSims} from '../src/simSpec.js';
import {Life} from '../src/life.js';
import {loadGLB,charPath,simPath} from '../src/rigged.js';
const W=480,H=480;const canvas=document.createElement('canvas');document.body.appendChild(canvas);
const renderer=new THREE.WebGLRenderer({canvas,antialias:false,preserveDrawingBuffer:true});renderer.setSize(W,H,false);renderer.outputColorSpace=THREE.SRGBColorSpace;
const scene=new THREE.Scene();scene.background=new THREE.Color('#203040');scene.add(new THREE.HemisphereLight(0xffffff,0x445566,2.2));const sun=new THREE.DirectionalLight(0xffffff,2);sun.position.set(3,6,4);scene.add(sun);
const camera=new THREE.PerspectiveCamera(40,1,.1,500);
const anims=await loadAnims();
function view(target,dist,h=1){camera.position.set(target.x,target.y+h,target.z+dist);camera.lookAt(target.x,target.y+h*.95,target.z);}
// pixels that aren't the background, in the frame
function coverage(){renderer.render(scene,camera);const gl=renderer.getContext();const px=new Uint8Array(W*H*4);gl.readPixels(0,0,W,H,gl.RGBA,gl.UNSIGNED_BYTE,px);
  const bg=new THREE.Color('#203040');const br=Math.round(Math.pow(bg.r,1/2.2)*255);let n=0,minY=H,maxY=-1;for(let y=0;y<H;y++)for(let x=0;x<W;x++){const i=(y*W+x)*4;if(Math.abs(px[i]-0x20)>6||Math.abs(px[i+1]-0x30)>6||Math.abs(px[i+2]-0x40)>6){n++;minY=Math.min(minY,y);maxY=Math.max(maxY,y);}}return{n,minY,maxY};}
async function settle(b,d){for(let i=0;i<60;i++){b.lod(d);b.setPose({moving:false},.05);await new Promise(r=>setTimeout(r,30));if(d<LOD_NEAR?b.activeKey==='hi':b.activeKey==='lod')break;}for(let i=0;i<5;i++){b.setPose({moving:false},.05);}}
const tris=g=>{let t=0;g.traverse(o=>{if((o.isSkinnedMesh||o.isMesh)&&o.visible&&o.geometry){t+=(o.geometry.index?o.geometry.index.count:o.geometry.attributes.position.count)/3;}});return t;};
window.__h={simSpec,build:buildSimRoot,free:freeSimRoot,simPath,THREE,SLIDERS,BODY_PRESETS,scene,camera,renderer,anims,SimBody,SimPeople,RiggedBody,Life,blankSpec,normalizeSpec,mergeSims,garmentsOf,applyShape,view,coverage,settle,tris,loadGLB,charPath,LOD_NEAR,
  shot:()=>{renderer.render(scene,camera);return canvas.toDataURL('image/png');}};
window.__ready=true;
