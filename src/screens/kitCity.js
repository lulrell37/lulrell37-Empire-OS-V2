// THE EMPIRE city, the version Mr. Burrus approved in look test 2 (2026-12-11): real CC0 model kits, lit like a place, no
// boxes and no holographic blocks. It replaces the old holo city (hand-coded primitives) entirely.
//   Kenney City Kit Commercial 2.1 (buildings) + City Kit Roads 2.2 (road tiles, lamps) + Car Kit 3.1 (traffic)
//   + City Kit Suburban 2.0 (houses, trees): all CC0, see assets/models/LICENSE.md.
// One Kenney unit = SC (3) city units, one tile per SC. A road runs on every third tile line (every 9 units, the same
// ROADS the walking code uses). Every model is ONE InstancedMesh per part (about 40 draw calls for the whole city).
// Pure three.js after the loader (kitCityLoader.js), so the same file runs in the app and in headless Chrome; the placement
// maths is in kitLayout.js (no three.js), tested in Node.
import*as THREE from 'three';

import{SC,TILES,ROADS,EXTENT,MID,WIDE,SKY,LOW,LOW_WIDE,BUILDING_NAMES,ROAD_NAMES,CASTLE_NAMES,CAR_NAMES,SUBURB_NAMES,HOUSES,TREES,LANDMARK_MODELS,TOWER_AT,TOWER_MODEL,TOWER_SCALE,mulberry32,layout,suburbs}from './kitLayout';
export{SC,TILES,ROADS,EXTENT,MID,WIDE,SKY,LOW,LOW_WIDE,BUILDING_NAMES,ROAD_NAMES,CASTLE_NAMES,CAR_NAMES,SUBURB_NAMES,HOUSES,TREES,LANDMARK_MODELS,TOWER_AT,TOWER_MODEL,TOWER_SCALE,mulberry32,layout,suburbs};

// ---- model parts -------------------------------------------------------------------------------------------------------
export function partsOf(scene){
  scene.updateMatrixWorld(true);
  const out=[];
  scene.traverse(o=>{if(o.isMesh)out.push({geometry:o.geometry,material:o.material,m:o.matrixWorld.clone()});});
  return{out,box:new THREE.Box3().setFromObject(scene)};
}
// the kits' colormaps are bright; under sun + sky they clip to white, so each material is cloned and dimmed once
function toned(mat,cache,night){
  const key=mat;
  if(!cache.has(key)){const m=mat.clone();if(m.color)m.color.multiplyScalar(night?0.5:0.95);m.roughness=0.85;m.metalness=0;if(night&&m.map){m.emissive=new THREE.Color(0xffd9a0);m.emissiveMap=m.map;m.emissiveIntensity=0.22;}cache.set(key,m);}
  return cache.get(key);
}
// one placed copy of a model (a Group of real meshes with the kit's materials) for the few single buildings: landmarks,
// estates, the bridge. mats is a shared Map so the dimmed materials are made once.
export function kitClone(scenes,name,x,y,z,ry,s,mats,night){
  const sc=scenes[name];if(!sc)return null;
  const g=new THREE.Group();
  for(const part of partsOf(sc).out){const me=new THREE.Mesh(part.geometry,toned(part.material,mats,night));me.applyMatrix4(part.m);g.add(me);}
  g.position.set(x,y,z);g.rotation.y=ry||0;g.scale.setScalar(s);g.userData.kit=name;
  return g;
}
// list: [{x,y?,z,ry,sx?,sy?}] -> one InstancedMesh per part of the model
function instance(group,scenes,name,list,scale,opts){
  const sc=scenes[name];if(!sc||!list.length)return 0;
  const{out}=opts.parts[name]||(opts.parts[name]=partsOf(sc));
  const pl=new THREE.Matrix4(),m=new THREE.Matrix4(),q=new THREE.Quaternion(),up=new THREE.Vector3(0,1,0);
  let calls=0;
  for(const part of out){
    const im=new THREE.InstancedMesh(part.geometry,toned(part.material,opts.mats,opts.night),list.length);
    im.frustumCulled=false;im.userData.kit=name;
    list.forEach((p,i)=>{
      q.setFromAxisAngle(up,p.ry||0);
      pl.compose(new THREE.Vector3(p.x,p.y||0,p.z),q,new THREE.Vector3(scale*(p.sx||1),scale*(p.sy||1)*(p.sx||1),scale*(p.sx||1)));
      m.multiplyMatrices(pl,part.m);im.setMatrixAt(i,m);
    });
    im.instanceMatrix.needsUpdate=true;group.add(im);calls++;
  }
  return calls;
}

// ---- sky ----------------------------------------------------------------------------------------------------------------
export function buildSky(night){
  const mat=new THREE.ShaderMaterial({side:THREE.BackSide,depthWrite:false,fog:false,uniforms:{},
    vertexShader:'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader:`varying vec3 vP; void main(){ float t = clamp(vP.y*0.5+0.5,0.0,1.0);
      vec3 top = ${night?'vec3(0.03,0.05,0.13)':'vec3(0.30,0.52,0.86)'}; vec3 hor = ${night?'vec3(0.10,0.13,0.25)':'vec3(0.78,0.86,0.95)'};
      gl_FragColor = vec4(mix(hor,top,smoothstep(0.48,0.9,t)),1.0); }`});
  return new THREE.Mesh(new THREE.SphereGeometry(230,24,16),mat);
}
// flat low clouds that drift (instanced soft discs)
function buildClouds(rnd,night){
  const n=14;
  const im=new THREE.InstancedMesh(new THREE.CircleGeometry(1,14).rotateX(-Math.PI/2),
    new THREE.MeshBasicMaterial({color:night?0x2a3350:0xffffff,transparent:true,opacity:night?0.3:0.55,depthWrite:false,fog:false}),n);
  const m=new THREE.Matrix4();im.frustumCulled=false;im.userData.clouds=[];
  for(let i=0;i<n;i++){
    const c={x:(rnd()-0.5)*220,y:46+rnd()*18,z:(rnd()-0.5)*220,w:6+rnd()*8,d:3+rnd()*3,v:0.4+rnd()*0.5};
    im.userData.clouds.push(c);m.compose(new THREE.Vector3(c.x,c.y,c.z),new THREE.Quaternion(),new THREE.Vector3(c.w,1,c.d));im.setMatrixAt(i,m);
  }
  im.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  return im;
}
export function driftClouds(im,dt){
  if(!im)return;
  const m=new THREE.Matrix4(),q=new THREE.Quaternion();
  im.userData.clouds.forEach((c,i)=>{c.x+=c.v*dt;if(c.x>120)c.x=-120;m.compose(new THREE.Vector3(c.x,c.y,c.z),q,new THREE.Vector3(c.w,1,c.d));im.setMatrixAt(i,m);});
  im.instanceMatrix.needsUpdate=true;
}

// ---- lights (shared by the city and the office skyline) ---------------------------------------------------------------
export function addKitLights(scene,night){
  scene.add(new THREE.HemisphereLight(night?0x2a3a66:0xcfe2ff,night?0x1a1420:0x8a7a68,night?0.55:1.15));
  const sun=new THREE.DirectionalLight(night?0x9fb4ff:0xfff1d6,night?0.5:2.4);
  sun.position.set(-26,46,-20);scene.add(sun);
  scene.fog=new THREE.Fog(night?0x0b1020:0xb9cde0,110,250);
  return sun;
}

// ---- the whole city ----------------------------------------------------------------------------------------------------
// scenes: {name: gltf.scene} for any of the kits (missing models are skipped, nothing throws)
// opts: {landmarks:[{name,at,ly,tint}], night, rnd, withLife}
export function buildKitCity(scenes,opts={}){
  const night=!!opts.night,landmarks=opts.landmarks||[];
  const rnd=opts.rnd||mulberry32(20261211);
  const pivot=new THREE.Group();pivot.name='kitCity';
  const o={parts:{},mats:new Map(),night};
  let calls=0,count=0;
  let clouds=null;
  if(!opts.noSky){pivot.add(buildSky(night));clouds=buildClouds(mulberry32(5),night);pivot.add(clouds);}
  // the ground: dark asphalt under the town, lawn beyond it
  const lawn=new THREE.Mesh(new THREE.CircleGeometry(opts.noSky?90:250,48).rotateX(-Math.PI/2),new THREE.MeshStandardMaterial({color:night?0x1c2a1c:0x6d9a58,roughness:1}));
  lawn.position.y=-0.06;pivot.add(lawn);
  const slab=new THREE.Mesh(new THREE.PlaneGeometry(TILES*2*SC+SC,TILES*2*SC+SC).rotateX(-Math.PI/2),new THREE.MeshStandardMaterial({color:night?0x14171d:0x505660,roughness:1}));
  slab.position.y=-0.03;pivot.add(slab);

  const L=layout(landmarks,rnd,opts.hole||null,opts.keepClear||[]);
  const roadsBy={};for(const r of L.roads)(roadsBy[r.name]=roadsBy[r.name]||[]).push(r);
  for(const[n,list]of Object.entries(roadsBy)){calls+=instance(pivot,scenes,n,list,SC,o);count+=list.length;}
  const plotsBy={};for(const p of L.plots)(plotsBy[p.name]=plotsBy[p.name]||[]).push(p);
  for(const[n,list]of Object.entries(plotsBy)){calls+=instance(pivot,scenes,n,list,SC,o);count+=list.length;}

  // street furniture: a lamp on the corner of every crossing, a traffic light on the avenue crossings
  const lamps=[],lights=[];
  for(const a of ROADS)for(const b of ROADS){
    if(b>=22.4&&Math.abs(a)<=6)continue;
    lamps.push({x:a+1.9,z:b+1.9,ry:Math.PI*0.75});lamps.push({x:a-1.9,z:b-1.9,ry:-Math.PI*0.25});
    if(a===0||b===0)lights.push({x:a+1.6,z:b-1.6,ry:0});
  }
  calls+=instance(pivot,scenes,'light-curved',lamps,SC*0.55,o);calls+=instance(pivot,scenes,'traffic-light',lights,SC*0.6,o);

  // the landmark buildings: single meshes (tappable), each on its own block, with a tinted beacon
  const anchors=[],beams=[];
  for(const l of landmarks){
    const name=LANDMARK_MODELS[l.name]||'building-skyscraper-a';
    const sc=scenes[name];
    if(sc){
      const{out,box}=partsOf(sc);const size=box.getSize(new THREE.Vector3());
      const s=Math.min(5.4/Math.max(size.x,size.z),SC*2.2);
      const g=new THREE.Group();
      for(const part of out){const me=new THREE.Mesh(part.geometry,toned(part.material,o.mats,night));me.applyMatrix4(part.m);g.add(me);}
      g.scale.setScalar(s);g.position.set(l.at[0],0,l.at[1]);g.userData.heroTarget=l.name;
      g.traverse(c=>{if(c.isMesh)c.userData.heroTarget=l.name;});
      pivot.add(g);calls+=out.length;
    }
    const beam=new THREE.Mesh(new THREE.CylinderGeometry(0.5,1.4,24,14,1,true),new THREE.MeshBasicMaterial({color:l.tint||0xffd24a,transparent:true,opacity:0.1,depthWrite:false,blending:THREE.AdditiveBlending,side:THREE.DoubleSide,fog:false}));
    beam.position.set(l.at[0],12,l.at[1]);pivot.add(beam);beams.push(beam);
    anchors.push({name:l.name,pos:new THREE.Vector3(l.at[0],l.ly||9,l.at[1])});
  }
  // his tower
  if(scenes[TOWER_MODEL]){
    const{out,box}=partsOf(scenes[TOWER_MODEL]);const size=box.getSize(new THREE.Vector3());
    const s=TOWER_SCALE*SC*0.9,g=new THREE.Group();
    for(const part of out){const me=new THREE.Mesh(part.geometry,toned(part.material,o.mats,night));me.applyMatrix4(part.m);g.add(me);}
    g.scale.set(s,s*1.25,s);g.position.set(TOWER_AT[0],0,TOWER_AT[1]);g.userData.heroTarget='Office';
    g.traverse(c=>{if(c.isMesh)c.userData.heroTarget='Office';});
    pivot.add(g);calls+=out.length;pivot.userData.towerHeight=size.y*s*1.25;
    const beam=new THREE.Mesh(new THREE.CylinderGeometry(0.5,1.6,30,14,1,true),new THREE.MeshBasicMaterial({color:0x6C8EBF,transparent:true,opacity:0.12,depthWrite:false,blending:THREE.AdditiveBlending,side:THREE.DoubleSide,fog:false}));
    beam.position.set(TOWER_AT[0],pivot.userData.towerHeight+10,TOWER_AT[1]);pivot.add(beam);beams.push(beam);
    anchors.push({name:'Office',pos:new THREE.Vector3(TOWER_AT[0],opts.towerLy||9,TOWER_AT[1])});
  }

  // suburbs, gardens and trees beyond the grid
  const avoid=(x,z)=>(opts.keepClear||[]).some(([a,b,r])=>Math.hypot(x-a,z-b)<r)||(Math.abs(x)<52&&Math.abs(z)<52);
  const S=suburbs(mulberry32(77),avoid);
  const hb={};for(const h of S.houses)(hb[h.name]=hb[h.name]||[]).push(h);
  for(const[n,list]of Object.entries(hb)){calls+=instance(pivot,scenes,n,list,SC*1.4,o);count+=list.length;}
  const tb={};for(const t of S.trees)(tb[t.name]=tb[t.name]||[]).push({...t,sx:t.s});
  for(const[n,list]of Object.entries(tb)){calls+=instance(pivot,scenes,n,list,SC*1.2,o);count+=list.length;}

  // traffic: real cars driving the roads (same lanes the old code used), updated each frame by driveCars
  const cars=[];
  const carList=CAR_NAMES.filter(n=>scenes[n]);
  const carMeshes=[];
  if(carList.length&&opts.withLife!==false){
    const per=Math.ceil(24/carList.length);
    for(const name of carList){
      const parts=partsOf(scenes[name]);
      const mine=[];
      for(let i=0;i<per;i++){
        const horiz=(cars.length%2)===0,line=ROADS[Math.floor(rnd()*ROADS.length)],dir=rnd()>0.5?1:-1;
        const c={horiz,line,dir,pos:(rnd()*2-1)*EXTENT,speed:2.4+rnd()*2.2,lane:0.8,kit:name,idx:i};cars.push(c);mine.push(c);
      }
      const parts2=parts.out.map(part=>{const im=new THREE.InstancedMesh(part.geometry,toned(part.material,o.mats,night),per);im.frustumCulled=false;im.instanceMatrix.setUsage(THREE.DynamicDrawUsage);im.userData.partM=part.m;pivot.add(im);calls++;return im;});
      carMeshes.push({name,ims:parts2,list:mine});
    }
  }
  pivot.userData.stats={instances:count,drawCalls:calls};
  return{pivot,anchors,beams,cars,carMeshes,clouds,spinners:[],stats:{instances:count,drawCalls:calls,roads:L.roads.length,plots:L.plots.length}};
}

// move the cars each frame (Kenney cars are ~1 unit long at scale 1, so SC*0.42 makes them about 1.3 city units)
const _m=new THREE.Matrix4(),_p=new THREE.Matrix4(),_q=new THREE.Quaternion(),_up=new THREE.Vector3(0,1,0);
export function driveCars(city,dt){
  for(const c of city.cars){c.pos+=c.dir*c.speed*dt;if(c.pos>EXTENT)c.pos=-EXTENT;else if(c.pos<-EXTENT)c.pos=EXTENT;}
  for(const g of city.carMeshes){
    g.list.forEach((c,i)=>{
      let x,z,ry;
      if(c.horiz){x=c.pos;z=c.line-c.dir*c.lane;ry=c.dir>0?Math.PI/2:-Math.PI/2;}
      else{x=c.line+c.dir*c.lane;z=c.pos;ry=c.dir>0?Math.PI:0;}
      _q.setFromAxisAngle(_up,ry);_p.compose(new THREE.Vector3(x,0.05,z),_q,new THREE.Vector3(SC*0.42,SC*0.42,SC*0.42));
      for(const im of g.ims){_m.multiplyMatrices(_p,im.userData.partM);im.setMatrixAt(i,_m);}
    });
    for(const im of g.ims)im.instanceMatrix.needsUpdate=true;
  }
}

// ---- the view from the office windows -----------------------------------------------------------------------------------
// The same kit city seen from high up: the office floor is y=0, the city's ground is `groundY` below it, scaled up so it reads as
// a skyline, with a hole where the tower stands and the tower's own shaft (a ring of the kit's skyscrapers) under the floor.
// cx,cz = the middle of the office floor; halfW,halfD = its half size.
export function buildKitSkyline(scenes,{night=false,cx=0,cz=0,halfW=14,halfD=9,groundY=-46,scale=2.6,withLife=true}={}){
  const city=buildKitCity(scenes,{night,landmarks:[],withLife,rnd:mulberry32(31),
    hole:{x:0,z:0,hw:(halfW+3)/scale,hd:(halfD+3)/scale},keepClear:[],noSky:true});
  // the tower's own sides: skyscraper models around the footprint, stretched down to the ground
  const mats=new Map();const shaft=new THREE.Group();shaft.name='towerShaft';
  const name=['building-skyscraper-a','building-skyscraper-b','building-skyscraper-c','building-skyscraper-d','building-skyscraper-e'].find(n=>scenes[n]);
  if(name){
    const{box}=partsOf(scenes[name]);const size=box.getSize(new THREE.Vector3());
    const cell=4.2,nx=Math.ceil(halfW*2/cell),nz=Math.ceil(halfD*2/cell),H=-groundY-0.4;
    const spot=(x,z,ry)=>{const g=kitClone(scenes,name,x,groundY/scale*0+groundY,z,ry,1,mats,night);if(!g)return;
      const s=cell/Math.max(size.x,size.z);g.scale.set(s,H/size.y,s);shaft.add(g);};
    for(let i=0;i<nx;i++){const x=-halfW+cell*(i+0.5);spot(x,-halfD-cell*0.5+cell*0.5,0);spot(x,halfD+cell*0.5-cell*0.5,Math.PI);}
    for(let k=1;k<nz-1;k++){const z=-halfD+cell*(k+0.5);spot(-halfW+cell*0.5,z,Math.PI/2);spot(halfW-cell*0.5,z,-Math.PI/2);}
  }
  const world=new THREE.Group();world.name='kitSkyline';
  city.pivot.scale.setScalar(scale);city.pivot.position.set(cx,groundY,cz);
  shaft.position.set(cx,0,cz);
  world.add(city.pivot,shaft);
  return{group:world,city};
}
