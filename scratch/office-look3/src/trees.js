// Real trees (2026-12-13): Poly Haven photo-scanned trees and shrubs (CC0), far too heavy to draw (1-17 million triangles each),
// baked once by bake-trees.mjs into an atlas of FRAMES views around each one (assets/city/impostor/<name>.webp + .json).
// Here each tree is a vertical card that always faces the camera and shows the frame for the angle he's looking from (blending the
// two nearest), so walking round a tree turns it the way the real one would. One draw call per species (instanced), shadows included.
// world.js / kit.js call plant() where they used to build a cone tree; plant() returns false when the bake isn't in this build,
// and the caller draws the old cone tree instead. buildTrees(scene) adds them all once the world is built.
import {hasKtx,loadKtx,wear,photo} from './ktx.js';import {picCap} from './matCache.js';
import {isDrawn} from './areas.js';
import * as THREE from 'three';
import {url,manager,fetchBuf,track} from './stream.js';import {loadParts,unloadParts} from './homeModels.js';import {CIRCLE,HIM} from './centre.js';import {full,leave,stay,waited} from './levels.js';

const DIR='assets/city/impostor/';
export const LEAFY=['tree_small_02','jacaranda_tree','island_tree_02'],CONIFER=['fir_tree_01'],SHRUBS=['shrub_02','shrub_01','shrub_04'];
// the downloaded shrubs are a sheet of loose sprigs side by side, not a bush (found 2026-12-22): our own full ones (tools/city/trees.py) are drawn for them
const BUSH={shrub_01:'bush_bloom',shrub_02:'bush_box',shrub_04:'bush_lav'},TREE={tree_small_02:'street_gum',jacaranda_tree:'street_gum',island_tree_02:'street_fig'},DRAW=n=>{const b=BUSH[n]||TREE[n];return b&&have(b)?b:n;};
// whole trees for the ones he can walk up to (tools/city/near_trees.py); the card, baked from the same model, stands outside the circle round him (centre.js)
const NEAR_GLB=n=>'assets/models/fronts/nt_'+DRAW(n)+'.glb',WHOLE=new Set(['street_pear','street_gum','street_fig','tree_small_02','jacaranda_tree','island_tree_02','palm_coconut','palm_coconut_b','palm_royal']);
// palms (2026-12-18, the Miami look): our own Blender models, tools/city/palms.py
export const PALMS=['palm_coconut','palm_coconut_b'],ROYAL=['palm_royal'];
const placed=new Map();   // name -> [x,y,z,height,rot, ...]
const fixed=new Map();    // area -> Map(name -> the same): trees on the ridges round an area (landscape.js), outside its box but drawn only with it
// where a trunk stands: nobody walks or drives through it (main.js puts them on the walking map)
export const TRUNKS=[];
export function plantFixed(area,name,x,z,h,y=0){if(!have(name))return false;let by=fixed.get(area);if(!by)fixed.set(area,by=new Map());let a=by.get(name);if(!a)by.set(name,a=[]);a.push(x,y,z,h,hash(x,z,3)*Math.PI*2);TRUNKS.push(x,z,Math.min(.55,.12+h*.022));return true;}
// nothing grows on a road, and nobody stops dead at a flower bed: call before buildTrees (owner, 2026-12-26: "why am i hotting barriers on open space on the road").
// on(x,z) = tarmac here. Returns how many were pulled out.
// a street tree in its own pit beside the kerb: it stays in the pit, and its high narrow crown may reach over the steps and the parked cars, as they do
const PIT=new Set();export function plantPit(name,x,z,h){if(!plant(name,x,z,h))return false;PIT.add(x+','+z);return true;}
export function clearRoads(on){let n=0;const bad=(x,z,h)=>{if(on(x,z))return true;const m=PIT.has(x+','+z)?.3:h>4?1.7:.45,q=m*.707;return on(x+m,z)||on(x-m,z)||on(x,z+m)||on(x,z-m)||on(x+q,z+q)||on(x-q,z+q)||on(x+q,z-q)||on(x-q,z-q);};
  for(const by of fixed.values())for(const [k,a] of by){const o=[];for(let i=0;i<a.length;i+=5)if(bad(a[i],a[i+2],a[i+3]))n++;else o.push(a[i],a[i+1],a[i+2],a[i+3],a[i+4]);if(o.length!==a.length)by.set(k,o);}
  const T=[];for(let i=0;i<TRUNKS.length;i+=3)if(!bad(TRUNKS[i],TRUNKS[i+1],(TRUNKS[i+2]-.12)/.022))T.push(TRUNKS[i],TRUNKS[i+1],TRUNKS[i+2]);TRUNKS.length=0;for(const v of T)TRUNKS.push(v);return n;}
export const SOLID_R=.165;   // a trunk thinner than this is a shrub or flowers (about 2 m tall or less): it gives way
export const have=name=>!!(url(DIR+name+'.webp')&&url(DIR+name+'.json'));
// a stable 0..1 from a position (keeps the layout's own random sequence untouched)
export function hash(x,z,k=0){const s=Math.sin(x*12.9898+z*78.233+k*37.719)*43758.5453;return s-Math.floor(s);}
// plant one: h = height in metres (shrubs: their spread), rot in radians. false = not available, draw the fallback.
export function plant(name,x,z,h,rot=hash(x,z,3)*Math.PI*2,y=0){if(!have(name))return false;let a=placed.get(name);if(!a)placed.set(name,a=[]);a.push(x,y,z,h,rot);return true;}
// pick a species from a list by position, plant it; false if none of the list is in the build
export function plantOne(list,x,z,h,y=0){const ok=list.filter(have);if(!ok.length)return false;return plant(ok[Math.floor(hash(x,z,1)*ok.length)%ok.length],x,z,h*(.85+.3*hash(x,z,2)),hash(x,z,3)*Math.PI*2,y);}

// ---- no tree through a building (owner, 2026-12-18: "trees go through some buildings")
// A tree is a card that turns to the camera, so its crown sweeps a full circle: every planted tree's crown radius is checked against
// every building outline (and its canopies). One that doesn't fit is swapped for a slimmer palm, then made smaller, and taken out
// only when even a small one would touch. lots: [{x0,z0,x1,z1, obb?:{cx,cz,w,d,yaw}, pad?}].
export const SPREAD={street_pear:.68,street_gum:1.212,street_fig:1.117,palm_coconut:1.055,palm_coconut_b:.823,palm_royal:.666,tree_small_02:1.284,jacaranda_tree:1.343,island_tree_02:1.898,fir_tree_01:1.102,oak_live:1.33,cypress_italian:.181,pine_stone:.90,spruce_alpine:.605,spruce_alpine_b:.513};   // crown width / height (assets/city/impostor/*.json)
const spread=n=>SPREAD[DRAW(n)]||SPREAD[n]||1;
const MIN_H={palm_royal:6.5,palm_coconut:6,palm_coconut_b:6};
export function lotGap(l,x,z){const p=l.pad||0;if(l.obb){const o=l.obb,c=Math.cos(o.yaw),s=Math.sin(o.yaw),dx=x-o.cx,dz=z-o.cz,a=Math.abs(dx*c-dz*s)-o.w/2-p,b=Math.abs(dx*s+dz*c)-o.d/2-p;
    return a<0&&b<0?Math.max(a,b):Math.hypot(Math.max(a,0),Math.max(b,0));}
  const a=Math.max(l.x0-p-x,x-l.x1-p),b=Math.max(l.z0-p-z,z-l.z1-p);return a<0&&b<0?Math.max(a,b):Math.hypot(Math.max(a,0),Math.max(b,0));}
export const crown=(name,h)=>SHRUBS.includes(name)?h/2:h*spread(name)/2;
export function gapTo(lots,x,z,max=14){let g=max;for(const l of lots){if(x<l.x0-max-2||x>l.x1+max+2||z<l.z0-max-2||z>l.z1+max+2)continue;g=Math.min(g,lotGap(l,x,z));}return g;}
// free(x,z): ground a tree may be moved onto (not a road); it moves at most 4 m, then is fitted
export function fitTrees(lots,free=()=>false){const out={checked:0,moved:0,swapped:0,smaller:0,removed:0},next=[];
  for(const [name,a] of placed){const keep=[];for(let i=0;i<a.length;i+=5){let [x,y,z,h,rot]=a.slice(i,i+5),nm=name;out.checked++;if(PIT.has(x+','+z)&&gapTo(lots,x,z)>1.3){keep.push(x,y,z,h,rot);continue;}let g=gapTo(lots,x,z)-.25;
      const bedded=y>.45&&y<.7&&Math.abs(x)<200&&z>-200&&z<77;   // a tree in a raised bed stays in it and grows smaller: moved, it hung in the air over the pavement
      if(!bedded&&crown(nm,h)>g){const need=crown(nm,h);let b=null;
        for(let d=.8;d<=4&&!(b&&b[2]>=need);d+=.8)for(let k=0;k<12;k++){const px=x+Math.cos(k*Math.PI/6)*d,pz=z+Math.sin(k*Math.PI/6)*d;if(!free(px,pz))continue;const q=gapTo(lots,px,pz)-.25;if(q>(b?b[2]:g)+.15)b=[px,pz,q];}
        if(b){[x,z,g]=b;out.moved++;}}
      if(crown(nm,h)>g){if(g<=.5){out.removed++;continue;}
        if(SHRUBS.includes(nm)){h=g*2;if(h<.7){out.removed++;continue;}out.smaller++;}
        else{const fit=g*2/spread(nm);if(fit>=h*.8)h=fit,out.smaller++;
          else if(have('palm_royal')&&g*2/SPREAD.palm_royal>=MIN_H.palm_royal){nm='palm_royal';h=Math.min(12.5,g*2/SPREAD.palm_royal);out.swapped++;}
          else if(!MIN_H[nm]&&fit>=3){h=fit;out.smaller++;}
          else{out.removed++;continue;}}}
      if(nm===name)keep.push(x,y,z,h,rot);else next.push([nm,x,y,z,h,rot]);}
    placed.set(name,keep);}
  for(const [nm,...t] of next){let a=placed.get(nm);if(!a)placed.set(nm,a=[]);a.push(...t);}
  // never two trees on one spot (a palm stood inside a street tree, 2026-12-25): the first planted stays
  const cell=new Map();out.crowded=0;for(const [nm,a] of placed){if(SHRUBS.includes(nm))continue;const keep=[];for(let i=0;i<a.length;i+=5){const x=a[i],z=a[i+2],cx=Math.floor(x/2),cz=Math.floor(z/2);let hit=false;
      for(let dx=-1;dx<2&&!hit;dx++)for(let dz=-1;dz<2&&!hit;dz++)for(const q of cell.get((cx+dx)+','+(cz+dz))||[])if(Math.hypot(q[0]-x,q[1]-z)<1.9){hit=true;break;}
      if(hit){out.crowded++;continue;}const k=cx+','+cz;(cell.get(k)||cell.set(k,[]).get(k)).push([x,z]);keep.push(...a.slice(i,i+5));}placed.set(nm,keep);}
  return out;}
export function treesPlaced(){const o=[];for(const [name,a] of placed)for(let i=0;i<a.length;i+=5)o.push({name,x:a[i],z:a[i+2],h:a[i+3]});return o;}

// one dot pattern for both: where the card lets a dot go the whole tree has it, so nothing thins out while they change over
const NOISE='fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))';
const VERT_PRE=`attribute vec4 aTree;attribute float aRot;uniform float uSize,uFrames,uCols,uRows;uniform vec3 uEye,uHim;uniform float uNear,uCrown;varying float vKeep;varying vec2 vUv1;varying float vBlend;
vec2 cellUv(float i,vec2 q){float c=mod(i,uCols),r=floor(i/uCols);q=clamp(q,.004,.996);return vec2((c+q.x)/uCols,1.-(r+1.)/uRows+q.y/uRows);}
`;
// position = the card's corner in a unit card (x -.5..+.5, y 0..1); the card stands on the trunk's foot and turns to the camera
const VERT_BEGIN=`vec3 base=aTree.xyz;vec2 dv=uEye.xz-base.xz;vKeep=uNear>0.?smoothstep(uNear,uNear+1.5,length(uHim.xz-base.xz)-uCrown*aTree.w):1.;if(dot(dv,dv)<1e-6)dv=vec2(0.,1.);vec2 dn=normalize(dv);
vec3 right=vec3(dn.y,0.,-dn.x);float sz=uSize*aTree.w;vec3 transformed=base+right*position.x*sz+vec3(0.,position.y*sz,0.);
float ang=atan(dn.x,dn.y)-aRot;float f=mod(ang/6.2831853*uFrames,uFrames);float i0=floor(f);vBlend=f-i0;float i1=mod(i0+1.,uFrames);
vec2 q=vec2(position.x+.5,position.y);`;
// the main camera, for the shadow pass: a card casts its shadow turned the way it is drawn, so it never shades itself
export const EYE={value:new THREE.Vector3(0,0,1e5)};
function patch(m,isDepth,meta){m.onBeforeCompile=s=>{Object.assign(s.uniforms,{uEye:EYE,uHim:{value:HIM},uCrown:{value:meta.crown},uNear:meta.near,uSize:{value:meta.size/meta.ref},uFrames:{value:meta.frames},uCols:{value:meta.cols},uRows:{value:meta.rows}});
  s.vertexShader=VERT_PRE+s.vertexShader.replace('#include <begin_vertex>',VERT_BEGIN+`
    #ifdef USE_MAP
    vMapUv=cellUv(i0,q);vUv1=cellUv(i1,q);
    #endif`);
  // a building's shadow across a flat card is one hard straight line (half a tree black, half bright, 2026-12-26): each clump of leaves looks for its shadow a little to the side, so the edge breaks up over the crown.
  // Sideways and up only, along the card: it never moves in front of itself and shades the whole tree.
  if(!isDepth){s.vertexShader=s.vertexShader.replace('#include <shadowmap_vertex>',`#include <shadowmap_vertex>
    vLeaf=vec2(position.x+.5,position.y)*vec2(26.,26.);
    #if defined(USE_SHADOWMAP)&&NUM_DIR_LIGHT_SHADOWS>0
    #pragma unroll_loop_start
    for(int i=0;i<NUM_DIR_LIGHT_SHADOWS;i++){vSideA[ i ]=directionalShadowMatrix[ i ]*vec4(right*sz*.34,0.);vSideB[ i ]=directionalShadowMatrix[ i ]*vec4(0.,sz*.2,0.,0.);}
    #pragma unroll_loop_end
    #endif`).replace('#include <shadowmap_pars_vertex>',`#include <shadowmap_pars_vertex>
    varying vec2 vLeaf;
    #if defined(USE_SHADOWMAP)&&NUM_DIR_LIGHT_SHADOWS>0
    varying vec4 vSideA[NUM_DIR_LIGHT_SHADOWS];varying vec4 vSideB[NUM_DIR_LIGHT_SHADOWS];
    #endif`);
    s.fragmentShader=s.fragmentShader.replace('#include <shadowmap_pars_fragment>',`#include <shadowmap_pars_fragment>
    varying vec2 vLeaf;
    #if defined(USE_SHADOWMAP)&&NUM_DIR_LIGHT_SHADOWS>0
    varying vec4 vSideA[NUM_DIR_LIGHT_SHADOWS];varying vec4 vSideB[NUM_DIR_LIGHT_SHADOWS];
    #endif
    float lh(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
    float ln(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(lh(i),lh(i+vec2(1.,0.)),f.x),mix(lh(i+vec2(0.,1.)),lh(i+1.),f.x),f.y);}`)
     .replace('#include <lights_fragment_begin>','vec2 leafSide=vec2(ln(vLeaf)*.5+ln(vLeaf*.37+9.)*.3+lh(floor(gl_FragCoord.xy))*.2,ln(vLeaf+31.))-.5;\n'+THREE.ShaderChunk.lights_fragment_begin.replace('vDirectionalShadowCoord[ i ]','vDirectionalShadowCoord[ i ] + vSideA[ i ] * leafSide.x + vSideB[ i ] * leafSide.y'));
    s.vertexShader=s.vertexShader.replace('#include <beginnormal_vertex>',`vec3 objectNormal=normalize(normalize(vec3(cameraPosition.x-aTree.x,0.,cameraPosition.z-aTree.z)+vec3(1e-4,0.,0.))*.35+vec3(0.,1.,0.));
    #ifdef USE_TANGENT
    vec3 objectTangent=vec3(1.,0.,0.);
    #endif`);
    s.fragmentShader='varying float vKeep;varying vec2 vUv1;varying float vBlend;\n'+s.fragmentShader.replace('#include <map_fragment>',`if(vKeep<1.&&${NOISE}>=vKeep)discard;
#ifdef USE_MAP
      diffuseColor*=mix(texture2D(map,vMapUv),texture2D(map,vUv1),vBlend);
      ${meta.palm?'{float gm=max(diffuseColor.g,1e-4),lf=smoothstep(.06,.24,(diffuseColor.g-max(diffuseColor.r*.92,diffuseColor.b))/gm);diffuseColor.rgb=mix(diffuseColor.rgb,pow(diffuseColor.rgb,vec3(.86))*vec3(2.0,1.82,1.7),lf);}':''}   // a palm's fronds were photographed less than half as bright as the street trees: black from above
      {float ly=dot(diffuseColor.rgb,vec3(.25,.65,.10)),gr=clamp((diffuseColor.g-max(diffuseColor.r,diffuseColor.b))*9.,0.,1.);diffuseColor.rgb=mix(diffuseColor.rgb,mix(vec3(ly),diffuseColor.rgb,.86)*vec3(.80,.90,.52),gr);}
      {float hy=vLeaf.y/26.,cl=ln(vLeaf*.42+3.)*.6+ln(vLeaf*1.1)*.4;diffuseColor.rgb*=mix(.62,1.08,smoothstep(.18,.92,hy+(cl-.5)*.45));}   // light from above: the crown's underside and the hollows between its clumps are darker, as in the whole trees   // the same olive as the whole trees
    #endif`);}
  else s.fragmentShader='varying float vKeep;varying vec2 vUv1;varying float vBlend;\n'+s.fragmentShader.replace('#include <map_fragment>','if(vKeep<.5)discard;\n#include <map_fragment>');};
  m.customProgramCacheKey=()=>'impostor4'+(isDepth?'d':meta.palm?'p':'');}

// height reference: a tree planted at h is h tall (meta.height); a shrub at h is h wide (they're spread, not height)
const REF=(name,meta)=>SHRUBS.includes(name)?meta.width:meta.height;

// a species' picture, in the graphics chip's own form where the build has one (2026-12-25): a quarter of the 22 MB each took, and no decoded copy beside it
async function picture(p){const d=hasKtx(p)?await loadKtx(p):null;if(!d)return picCap(await new THREE.TextureLoader(manager).loadAsync(p));const t=new THREE.Texture(photo(d));wear(t,d);t.needsUpdate=true;return t;}
const NEAR={};   // species -> {u: how near its cards stop (0 = no whole tree on screen yet)}
// how a card is brightened to match its whole tree in the same light. One boost for all turned grey palm trunks tan and street trees mustard.
const CARD=n=>n==='street_pear'?[[.70,.80,.86],.5]:/^palm_/.test(n)?[[1.28,1.36,1.5],.62]:/^street_/.test(n)?[[1.22,1.48,1.55],.5]:[[1.7,1.7,1.6],.5];
const mats=new Map();
const matFor=name=>mats.get(name)||(mats.set(name,track((async()=>{const meta=JSON.parse(new TextDecoder().decode(await fetchBuf(DIR+DRAW(name)+'.json')));meta.ref=REF(name,meta);meta.palm=/^palm_/.test(name);meta.near=(NEAR[name]||(NEAR[name]={u:{value:0}})).u;meta.near.h=meta.height;meta.crown=crown(name,1);
      const map=await picture(DIR+DRAW(name)+'.webp');map.colorSpace=THREE.SRGBColorSpace;map.anisotropy=THREE.Texture.DEFAULT_ANISOTROPY;
      const m=new THREE.MeshStandardMaterial({map,color:new THREE.Color(...CARD(DRAW(name))[0]),alphaTest:CARD(DRAW(name))[1],roughness:.95,metalness:0,envMapIntensity:.35,alphaToCoverage:true,side:THREE.DoubleSide});patch(m,false,meta);
      const d=new THREE.MeshDepthMaterial({map,alphaTest:.5,depthPacking:THREE.RGBADepthPacking,side:THREE.DoubleSide});patch(d,true,meta);return {m,d};})())),mats.get(name));
// an area's tree pictures (16 MB each in memory) are fetched the first time he is there, not for the whole map at the start (2026-12-23)
let here=null,waiting=[];
export function treesArea(a){here=a;const now=waiting.filter(w=>isDrawn(w[0]));waiting=waiting.filter(w=>!isDrawn(w[0]));for(const w of now)w[1]();}
// one species' cards, a = [x,y,z,height,turn, ...]. Also made on the spot by places drawn on the first visit (marches.js, savage.js): buildTrees has run by then
export function cardSet(scene,name,a,area=null,edge=true,shadows=false){const n=a.length/5;if(!n)return null;
    const g=new THREE.InstancedBufferGeometry();const card=new THREE.PlaneGeometry(1,1).translate(0,.5,0);
    g.index=card.index;g.setAttribute('position',card.attributes.position);g.setAttribute('uv',card.attributes.uv);g.setAttribute('normal',card.attributes.normal);
    const t=new Float32Array(n*4),r=new Float32Array(n);let x0=1e9,z0=1e9,x1=-1e9,z1=-1e9,hm=0;
    for(let i=0;i<n;i++){const [x,y,z,h,rot]=a.slice(i*5,i*5+5);t.set([x,y,z,h],i*4);r[i]=rot;x0=Math.min(x0,x);x1=Math.max(x1,x);z0=Math.min(z0,z);z1=Math.max(z1,z);hm=Math.max(hm,h);}
    g.setAttribute('aTree',new THREE.InstancedBufferAttribute(t,4));g.setAttribute('aRot',new THREE.InstancedBufferAttribute(r,1));g.instanceCount=n;
    // the cards move in the shader, so the bounds cover every tree at its biggest
    g.boundingSphere=new THREE.Sphere(new THREE.Vector3((x0+x1)/2,hm,(z0+z1)/2),Math.hypot(x1-x0,z1-z0)/2+hm*3);
    g.boundingBox=new THREE.Box3(new THREE.Vector3(x0-hm*3,-1,z0-hm*3),new THREE.Vector3(x1+hm*3,hm*3,z1+hm*3));
    const mesh=new THREE.Mesh(g,new THREE.MeshBasicMaterial({visible:false}));mesh.name='trees-'+name+(area?'@'+area:'')+(edge?'-ridge':'');mesh.castShadow=shadows&&!edge;mesh.receiveShadow=true;mesh.visible=false;mesh.onBeforeRender=(r,sc,cam)=>{if(cam.isPerspectiveCamera)EYE.value.copy(cam.position);};if(area!==null)mesh.userData.areaFixed=area;scene.add(mesh);
    const dress=()=>matFor(name).then(({m,d})=>{mesh.material=m;mesh.customDepthMaterial=d;mesh.visible=true;}).catch(e=>console.warn('trees failed',name,e&&e.message));if(area&&here&&(here==='none yet'||!isDrawn(area)))waiting.push([area,dress]);else dress();return mesh;}
// areaOf(x, z) (areas.js): one card set per species PER AREA, so an area's trees are drawn only with it; a species' photo atlas is
// still loaded once and shared by its sets.
export function buildTrees(scene,{shadows=true,areaOf=null}={}){const meshes=[],sets=[];if(areaOf&&!here)here='none yet';
  for(const [name,all] of placed){if(!areaOf){sets.push([name,all,null]);continue;}const by=new Map();
    for(let i=0;i<all.length;i+=5){const k=areaOf(all[i],all[i+2]);let L=by.get(k);if(!L)by.set(k,L=[]);for(let j=0;j<5;j++)L.push(all[i+j]);}
    for(const [k,L] of by)sets.push([name,L,k]);}
  for(const [area,by] of fixed)for(const [name,L] of by)sets.push([name,L,area,true]);
  for(const [name,a,area,edge] of sets){const m=cardSet(scene,name,a,area,edge,shadows);if(m)meshes.push(m);}
  return {meshes,count:[...placed.values()].reduce((s,a)=>s+a.length/5,0)};}

// ---- the whole trees round him. Every planted tree of a species that has one is known here; those whose crown reaches into the circle round him are drawn as the model
// leaves: the green of real ones (olive, not neon), and the sun coming through them when he looks up into the crown
const LEAF_TONE='{float ly=dot(diffuseColor.rgb,vec3(.25,.65,.10));diffuseColor.rgb=mix(vec3(ly),diffuseColor.rgb,.86)*vec3(.80,.90,.52);}',LEAF_SUN=`
#if NUM_DIR_LIGHTS>0
{float th=pow(max(dot(normalize(vViewPosition),-directionalLights[0].direction),0.),3.);reflectedLight.directDiffuse+=diffuseColor.rgb*vec3(1.5,1.35,.45)*directionalLights[0].color*th*.30;}
#endif`;
const leafy=f=>f.replace('#include <color_fragment>','#include <color_fragment>\n'+LEAF_TONE).replace('#include <lights_fragment_end>','#include <lights_fragment_end>'+LEAF_SUN);
const BLEND=1.5,WIND={value:0};
export class NearTrees{
  constructor(scene,{areaOf=null,shadows=true}={}){this.shadows=shadows;this.group=new THREE.Group();this.group.name='trees-near';this.group.userData.areaShared=true;scene.add(this.group);this.at=null;this.kinds=new Map();this.count=0;
    const put=(name,a,area)=>{if(!WHOLE.has(name)||!url(NEAR_GLB(name)))return;let k=this.kinds.get(name);if(!k)this.kinds.set(name,k={list:[],parts:null,p:null});
      for(let i=0;i<a.length;i+=5)k.list.push([a[i],a[i+1],a[i+2],a[i+3],a[i+4],area||(areaOf?areaOf(a[i],a[i+2]):null),crown(name,a[i+3])]);};
    for(const [name,a] of placed)put(name,a);for(const [area,by] of fixed)for(const [name,a] of by)put(name,a,area);}
  build(name,k){if(!NEAR[name])return;k.p=full(()=>this.edge(k),()=>loadParts(NEAR_GLB(name))).then(ps=>{this.at=null;if(!ps){k.p=null;return;}const cap=k.list.length;k.parts=ps.map(p=>{const m=p.mat.clone(),leaf=m.alphaTest>0||/leaf/.test(m.name);if(leaf)m.side=THREE.DoubleSide;m.envMapIntensity=leaf?.62:.7;if(leaf&&/^palm_/.test(name))m.color.setRGB(2.15,1.75,2.);
        m.onBeforeCompile=s=>{Object.assign(s.uniforms,{uHim:{value:HIM},uR:NEAR[name].u,uT:WIND});
          s.vertexShader='uniform vec3 uHim;uniform float uR,uT;attribute float aCrown;varying float vKeep;\n'+s.vertexShader.replace('#include <project_vertex>',`vec3 foot=(modelMatrix*instanceMatrix*vec4(0.,0.,0.,1.)).xyz;vKeep=smoothstep(uR,uR+1.5,length(uHim.xz-foot.xz)-aCrown);
vec4 mvPosition=modelMatrix*instanceMatrix*vec4(transformed,1.);{float h=max(0.,mvPosition.y-foot.y-1.5),t=uT+foot.x*.31+foot.z*.17;mvPosition.x+=(sin(t*.9)+.4*sin(t*2.3+mvPosition.y))*.0045*h;mvPosition.z+=cos(t*.7)*.0035*h;${leaf?'mvPosition.xyz+=normal*sin(uT*3.1+mvPosition.x*3.+mvPosition.z*2.)*.012;':''}}
mvPosition=viewMatrix*mvPosition;gl_Position=projectionMatrix*mvPosition;`);
          s.fragmentShader='varying float vKeep;\n'+s.fragmentShader.replace('#include <map_fragment>',`if(vKeep>0.&&${NOISE}<vKeep)discard;\n#include <map_fragment>`);
          if(leaf)s.fragmentShader=leafy(s.fragmentShader).replace('#include <normal_fragment_begin>','#include <normal_fragment_begin>\nnormal=normalize(vNormal);');};   // a leaf is lit by which side of the crown it is on, not by which face is turned to him
        m.customProgramCacheKey=()=>'whole-tree2'+(leaf?'L':'');
        p.geo.setAttribute('aCrown',new THREE.InstancedBufferAttribute(new Float32Array(cap),1));const q=new THREE.InstancedMesh(p.geo,m,cap);q.count=0;q.visible=false;q.frustumCulled=false;q.castShadow=this.shadows;q.receiveShadow=true;q.name='near-'+name+'-'+m.name;q.userData.local=p.local;q.userData.noMerge=true;this.group.add(q);return q;});this.at=null;}).catch(e=>{console.warn('near tree',name,e&&e.message);});}
  drop(name,k){for(const m of k.parts){m.removeFromParent();m.dispose();m.material.dispose();}k.parts=null;k.p=null;unloadParts(NEAR_GLB(name));}
  edge(k){let m=Infinity;for(const t of k.list)if(!t[5]||isDrawn(t[5]))m=Math.min(m,Math.hypot(t[0]-HIM.x,t[2]-HIM.z)-t[6]);return m;}
  update(dt,x,z){WIND.value+=dt;if(this.at&&Math.hypot(x-this.at[0],z-this.at[1])<.5)return;this.at=[x,z];this.count=0;const M=new THREE.Matrix4(),Q=new THREE.Quaternion(),V=new THREE.Vector3(),S=new THREE.Vector3(),UP=new THREE.Vector3(0,1,0);
    for(const [name,k] of this.kinds){const near=[],u=NEAR[name]&&NEAR[name].u,ok=!!(k.parts&&u&&u.h);for(const t of k.list){const e=Math.hypot(t[0]-x,t[2]-z)-t[6],i=e<CIRCLE;if(e<CIRCLE+BLEND+.6&&(!t[5]||isDrawn(t[5]))){near.push(t);waited(t,i,ok,'tree',name);}else if(t._ask)waited(t,false,false,'tree',name);}
      if(!near.length){if(u)u.value=0;if(k.parts){for(const m of k.parts)m.visible=false;leave(k,()=>this.drop(name,k));}continue;}
      stay(k);if(!k.p){this.build(name,k);continue;}if(!ok){this.at=null;continue;}
      const n=near.length;this.count+=n;
      for(const m of k.parts){const C=m.geometry.attributes.aCrown;for(let i=0;i<n;i++){const t=near[i],s=t[3]/u.h;C.array[i]=t[6];M.compose(V.set(t[0],t[1],t[2]),Q.setFromAxisAngle(UP,t[4]),S.set(s,s,s));m.setMatrixAt(i,M.multiply(m.userData.local));}C.needsUpdate=true;m.count=n;m.visible=true;m.instanceMatrix.needsUpdate=true;}
      u.value=CIRCLE;}}
}
