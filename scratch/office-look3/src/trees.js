// Real trees (2026-12-13): Poly Haven photo-scanned trees and shrubs (CC0), far too heavy to draw (1-17 million triangles each),
// baked once by bake-trees.mjs into an atlas of FRAMES views around each one (assets/city/impostor/<name>.webp + .json).
// Here each tree is a vertical card that always faces the camera and shows the frame for the angle he's looking from (blending the
// two nearest), so walking round a tree turns it the way the real one would. One draw call per species (instanced), shadows included.
// world.js / kit.js call plant() where they used to build a cone tree; plant() returns false when the bake isn't in this build,
// and the caller draws the old cone tree instead. buildTrees(scene) adds them all once the world is built.
import * as THREE from 'three';
import {url,manager,fetchBuf,track} from './stream.js';

const DIR='assets/city/impostor/';
export const LEAFY=['tree_small_02','jacaranda_tree','island_tree_02'],CONIFER=['fir_tree_01'],SHRUBS=['shrub_02','shrub_01','shrub_04'];
const placed=new Map();   // name -> [x,y,z,height,rot, ...]
export const have=name=>!!(url(DIR+name+'.webp')&&url(DIR+name+'.json'));
// a stable 0..1 from a position (keeps the layout's own random sequence untouched)
export function hash(x,z,k=0){const s=Math.sin(x*12.9898+z*78.233+k*37.719)*43758.5453;return s-Math.floor(s);}
// plant one: h = height in metres (shrubs: their spread), rot in radians. false = not available, draw the fallback.
export function plant(name,x,z,h,rot=hash(x,z,3)*Math.PI*2,y=0){if(!have(name))return false;let a=placed.get(name);if(!a)placed.set(name,a=[]);a.push(x,y,z,h,rot);return true;}
// pick a species from a list by position, plant it; false if none of the list is in the build
export function plantOne(list,x,z,h){const ok=list.filter(have);if(!ok.length)return false;return plant(ok[Math.floor(hash(x,z,1)*ok.length)%ok.length],x,z,h*(.85+.3*hash(x,z,2)));}

const VERT_PRE=`attribute vec4 aTree;attribute float aRot;uniform float uSize,uFrames,uCols,uRows;varying vec2 vUv1;varying float vBlend;
vec2 cellUv(float i,vec2 q){float c=mod(i,uCols),r=floor(i/uCols);q=clamp(q,.004,.996);return vec2((c+q.x)/uCols,1.-(r+1.)/uRows+q.y/uRows);}
`;
// position = the card's corner in a unit card (x -.5..+.5, y 0..1); the card stands on the trunk's foot and turns to the camera
const VERT_BEGIN=`vec3 base=aTree.xyz;vec2 dv=cameraPosition.xz-base.xz;if(dot(dv,dv)<1e-6)dv=vec2(0.,1.);vec2 dn=normalize(dv);
vec3 right=vec3(dn.y,0.,-dn.x);float sz=uSize*aTree.w;vec3 transformed=base+right*position.x*sz+vec3(0.,position.y*sz,0.);
float ang=atan(dn.x,dn.y)-aRot;float f=mod(ang/6.2831853*uFrames,uFrames);float i0=floor(f);vBlend=f-i0;float i1=mod(i0+1.,uFrames);
vec2 q=vec2(position.x+.5,position.y);`;
function patch(m,isDepth,meta){m.onBeforeCompile=s=>{Object.assign(s.uniforms,{uSize:{value:meta.size/meta.ref},uFrames:{value:meta.frames},uCols:{value:meta.cols},uRows:{value:meta.rows}});
  s.vertexShader=VERT_PRE+s.vertexShader.replace('#include <begin_vertex>',VERT_BEGIN+`
    #ifdef USE_MAP
    vMapUv=cellUv(i0,q);vUv1=cellUv(i1,q);
    #endif`);
  if(!isDepth){s.vertexShader=s.vertexShader.replace('#include <beginnormal_vertex>',`vec3 objectNormal=normalize(vec3(cameraPosition.x-aTree.x,0.,cameraPosition.z-aTree.z)+vec3(0.,.9,0.));
    #ifdef USE_TANGENT
    vec3 objectTangent=vec3(1.,0.,0.);
    #endif`);
    s.fragmentShader='varying vec2 vUv1;varying float vBlend;\n'+s.fragmentShader.replace('#include <map_fragment>',`#ifdef USE_MAP
      diffuseColor*=mix(texture2D(map,vMapUv),texture2D(map,vUv1),vBlend);
    #endif`);}
  else s.fragmentShader='varying vec2 vUv1;varying float vBlend;\n'+s.fragmentShader;};
  m.customProgramCacheKey=()=>'impostor'+(isDepth?'d':'');}

// height reference: a tree planted at h is h tall (meta.height); a shrub at h is h wide (they're spread, not height)
const REF=(name,meta)=>SHRUBS.includes(name)?meta.width:meta.height;

// areaOf(x, z) (areas.js): one card set per species PER AREA, so an area's trees are drawn only with it; a species' photo atlas is
// still loaded once and shared by its sets.
export function buildTrees(scene,{shadows=true,areaOf=null}={}){const meshes=[],sets=[];
  for(const [name,all] of placed){if(!areaOf){sets.push([name,all,null]);continue;}const by=new Map();
    for(let i=0;i<all.length;i+=5){const k=areaOf(all[i],all[i+2]);let L=by.get(k);if(!L)by.set(k,L=[]);for(let j=0;j<5;j++)L.push(all[i+j]);}
    for(const [k,L] of by)sets.push([name,L,k]);}
  const mats=new Map();
  const matFor=name=>mats.get(name)||(mats.set(name,track((async()=>{const meta=JSON.parse(new TextDecoder().decode(await fetchBuf(DIR+name+'.json')));meta.ref=REF(name,meta);
      const map=await new THREE.TextureLoader(manager).loadAsync(DIR+name+'.webp');map.colorSpace=THREE.SRGBColorSpace;map.anisotropy=4;
      const m=new THREE.MeshStandardMaterial({map,color:new THREE.Color(1.7,1.7,1.6),alphaTest:.5,roughness:.95,metalness:0,envMapIntensity:.35,alphaToCoverage:true,side:THREE.DoubleSide});patch(m,false,meta);
      const d=new THREE.MeshDepthMaterial({map,alphaTest:.5,depthPacking:THREE.RGBADepthPacking,side:THREE.DoubleSide});patch(d,true,meta);return {m,d};})())),mats.get(name));
  for(const [name,a,area] of sets){const n=a.length/5;if(!n)continue;
    const g=new THREE.InstancedBufferGeometry();const card=new THREE.PlaneGeometry(1,1).translate(0,.5,0);
    g.index=card.index;g.setAttribute('position',card.attributes.position);g.setAttribute('uv',card.attributes.uv);g.setAttribute('normal',card.attributes.normal);
    const t=new Float32Array(n*4),r=new Float32Array(n);let x0=1e9,z0=1e9,x1=-1e9,z1=-1e9,hm=0;
    for(let i=0;i<n;i++){const [x,y,z,h,rot]=a.slice(i*5,i*5+5);t.set([x,y,z,h],i*4);r[i]=rot;x0=Math.min(x0,x);x1=Math.max(x1,x);z0=Math.min(z0,z);z1=Math.max(z1,z);hm=Math.max(hm,h);}
    g.setAttribute('aTree',new THREE.InstancedBufferAttribute(t,4));g.setAttribute('aRot',new THREE.InstancedBufferAttribute(r,1));g.instanceCount=n;
    // the cards move in the shader, so the bounds cover every tree at its biggest
    g.boundingSphere=new THREE.Sphere(new THREE.Vector3((x0+x1)/2,hm,(z0+z1)/2),Math.hypot(x1-x0,z1-z0)/2+hm*3);
    g.boundingBox=new THREE.Box3(new THREE.Vector3(x0-hm*3,-1,z0-hm*3),new THREE.Vector3(x1+hm*3,hm*3,z1+hm*3));
    const mesh=new THREE.Mesh(g,new THREE.MeshBasicMaterial({visible:false}));mesh.name='trees-'+name+(area?'@'+area:'');mesh.castShadow=shadows;mesh.receiveShadow=true;mesh.visible=false;if(area!==null)mesh.userData.areaFixed=area;scene.add(mesh);meshes.push(mesh);
    matFor(name).then(({m,d})=>{mesh.material=m;mesh.customDepthMaterial=d;mesh.visible=true;}).catch(e=>console.warn('trees failed',name,e&&e.message));}
  return {meshes,count:[...placed.values()].reduce((s,a)=>s+a.length/5,0)};}
