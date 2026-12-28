// The shapes of a place go to the graphics card a few MB a picture, before the place is shown (owner, 2026-12-27: no loading screen between areas, no freeze). They used to go all at once in
// the picture they were first drawn in. They are "drawn" with one plain material into a picture of one point nobody sees; nothing about how anything looks changes.
import * as THREE from 'three';
export const freshBuffers=g=>{g.dispose();};
let S=null;const size=g=>{let n=g.index?g.index.array.byteLength:0;for(const k in g.attributes){const a=g.attributes[k];n+=(a.data?a.data.array:a.array).byteLength;}return n;};
const plainHook=THREE.Object3D.prototype.onBeforeRender;
// a few MB of what hangs under root; true = all of it is there
export function sendShapes(renderer,root,mb=4,ms=4){if(!S){S={scene:new THREE.Scene(),cam:new THREE.OrthographicCamera(-1,1,1,-1,.1,1),rt:new THREE.WebGLRenderTarget(1,1)};S.scene.overrideMaterial=new THREE.MeshBasicMaterial({colorWrite:false,depthTest:false,depthWrite:false});S.scene.matrixWorldAutoUpdate=false;S.cam.layers.enableAll();}
  let L=root.userData.toSend;if(!L){L=root.userData.toSend=[];const seen=new Set();root.traverse(o=>{const g=o.geometry;if(!o.isMesh||!g||!g.attributes||!g.attributes.position||o.isSkinnedMesh||o.isBatchedMesh||o.isInstancedMesh||o.layers.mask===0||o.onBeforeRender!==plainHook||seen.has(g))return;seen.add(g);L.push(o);});}
  if(!L.length){root.userData.toSend=null;return true;}
  const prev=renderer.getRenderTarget(),auto=renderer.shadowMap.autoUpdate,need=renderer.shadowMap.needsUpdate,info=renderer.info.autoReset;renderer.shadowMap.autoUpdate=false;renderer.shadowMap.needsUpdate=false;renderer.info.autoReset=false;renderer.setRenderTarget(S.rt);
  let n=0;const t0=performance.now();try{while(L.length&&n<mb*1e6&&performance.now()-t0<ms){const o=L.pop(),v=o.visible,f=o.frustumCulled,k=o.children;n+=size(o.geometry);o.visible=true;o.frustumCulled=false;o.children=[];S.scene.children=[o];try{renderer.render(S.scene,S.cam);}finally{o.visible=v;o.frustumCulled=f;o.children=k;}}}
  catch(e){console.warn('shapes ahead of time',e&&e.message);L.length=0;}finally{S.scene.children=[];renderer.setRenderTarget(prev);renderer.shadowMap.autoUpdate=auto;renderer.shadowMap.needsUpdate=need;renderer.info.autoReset=info;}
  if(L.length)return false;root.userData.toSend=null;return true;}
