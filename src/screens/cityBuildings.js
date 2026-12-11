// Real building models for THE EMPIRE city (Kenney City Kit Commercial 2.1, CC0, see
// assets/models/city/KENNEY-LICENSE.txt and assets/models/LICENSE.md). The holographic
// box blocks stay as the fallback; `dressCity` hides them and instances the real models
// on the same plots. Pure three.js after the loader (cityBuildingsLoader.js), so it
// runs in Node / headless Chrome for the look tests.
//
// Draw calls: every model is ONE InstancedMesh for all plots that use it (~25 calls
// for the whole stock, not one per building). Inner ring = detailed models, outer ring
// = the kit's low-detail models (far from the camera's usual orbit).
import*as THREE from 'three';

export const MID=['building-a','building-b','building-c','building-d','building-e','building-f','building-g','building-h','building-i'];
export const WIDE=['building-k','building-l','building-m'];
export const SKY=['building-skyscraper-a','building-skyscraper-b','building-skyscraper-c','building-skyscraper-d','building-skyscraper-e'];
export const LOW=['low-detail-building-a','low-detail-building-b','low-detail-building-c','low-detail-building-g','low-detail-building-h','low-detail-building-m'];
export const LOW_WIDE=['low-detail-building-wide-a','low-detail-building-wide-b'];
export const ALL_NAMES=[...MID,...WIDE,...SKY,...LOW,...LOW_WIDE];
export const INNER_R=21;           // inside this radius: detailed models
export const ROAD_LINES=[-27,-18,-9,0,9,18,27];

// which model a plot gets (deterministic from rnd)
export function pickModel(plot,rnd){
  const r=Math.hypot(plot.cx,plot.cz);
  const wide=Math.max(plot.w,plot.d)>=3.4;
  const pick=a=>a[Math.floor(rnd()*a.length)%a.length];
  if(r>=INNER_R)return wide&&rnd()<0.5?pick(LOW_WIDE):pick(LOW);
  if(plot.tall)return pick(SKY);
  if(wide&&rnd()<0.6)return pick(WIDE);
  return pick(MID);
}

// yaw so the model's front (+Z) faces the nearest street
export function frontYaw(cx,cz){
  const near=v=>ROAD_LINES.reduce((b,c)=>Math.abs(c-v)<Math.abs(b-v)?c:b,ROAD_LINES[0]);
  const dx=near(cx)-cx,dz=near(cz)-cz;
  if(Math.abs(dx)<Math.abs(dz))return dx>0?Math.PI/2:-Math.PI/2;
  return dz>0?0:Math.PI;
}

// bounding box of a loaded scene, and its first-level mesh parts with matrices relative to the root
function parts(scene){
  scene.updateMatrixWorld(true);
  const out=[];
  scene.traverse(o=>{if(o.isMesh)out.push({geometry:o.geometry,material:o.material,m:o.matrixWorld.clone()});});
  const box=new THREE.Box3().setFromObject(scene);
  return{out,box};
}

// scenes: {name: gltf.scene}. Returns {group,count,calls,skipped}. Missing models fall back to
// any loaded one of the same class; nothing loaded = holo blocks stay (returns null).
// A wide plot holds two buildings side by side (the kit's pieces are small); tall plots stay single.
export function splitPlots(plots){
  const out=[];
  for(const pl of plots){
    if(!pl.tall&&Math.max(pl.w,pl.d)>=3.2){
      const alongX=pl.w>=pl.d;
      const half=(alongX?pl.w:pl.d)/2;
      for(const k of[-1,1])out.push({...pl,cx:pl.cx+(alongX?k*half/2:0),cz:pl.cz+(alongX?0:k*half/2),w:alongX?half*0.94:pl.w,d:alongX?pl.d:half*0.94});
    }else out.push(pl);
  }
  return out;
}

// the kit's colormap is bright; under the city's lights it clips to white, so each material is cloned and dimmed once
function dimmed(mat,cache){
  if(!cache.has(mat)){const m=mat.clone();if(m.color)m.color.multiplyScalar(0.66);m.roughness=0.9;m.metalness=0;cache.set(mat,m);}
  return cache.get(mat);
}

export function dressCity(city,scenes,rnd){
  const plots=splitPlots(city.userData.plots||[]);
  const dim=new Map();
  const have=ALL_NAMES.filter(n=>scenes[n]);
  if(!plots.length||!have.length)return null;
  const alt=(n)=>{
    if(scenes[n])return n;
    const cls=[SKY,WIDE,MID,LOW_WIDE,LOW].find(c=>c.includes(n))||MID;
    return cls.find(c=>scenes[c])||have[0];
  };
  const info={};
  for(const n of have)info[n]=parts(scenes[n]);
  const byModel={};
  for(const pl of plots){
    const name=alt(pickModel(pl,rnd));
    (byModel[name]=byModel[name]||[]).push(pl);
  }
  const group=new THREE.Group();group.name='real-buildings';
  let count=0,calls=0;
  const tmp=new THREE.Matrix4(),place=new THREE.Matrix4(),fit=new THREE.Matrix4();
  for(const [name,list] of Object.entries(byModel)){
    const {out,box}=info[name];
    const size=box.getSize(new THREE.Vector3());
    const ctr=box.getCenter(new THREE.Vector3());
    for(const part of out){
      const im=new THREE.InstancedMesh(part.geometry,dimmed(part.material,dim),list.length);
      im.frustumCulled=false;im.userData.building=name;
      list.forEach((pl,i)=>{
        const yaw=frontYaw(pl.cx,pl.cz);
        // after a quarter turn the model's width runs along the plot's depth
        const quarter=Math.abs(Math.sin(yaw))>0.5;
        const availW=quarter?pl.d:pl.w,availD=quarter?pl.w:pl.d;
        const s=Math.min(availW/size.x,availD/size.z)*1.12;
        const sy=pl.tall||name.includes('skyscraper')?s:s*(0.9+(i%3)*0.12);
        fit.makeTranslation(-ctr.x,-box.min.y,-ctr.z);
        place.compose(new THREE.Vector3(pl.cx,0.04,pl.cz),new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0,1,0),yaw),new THREE.Vector3(s,sy,s));
        tmp.copy(place).multiply(fit).multiply(part.m);
        im.setMatrixAt(i,tmp);
      });
      im.instanceMatrix.needsUpdate=true;
      group.add(im);calls++;
    }
    count+=list.length;
  }
  city.add(group);
  for(const m of city.userData.holoBuildings||[])m.visible=false;
  city.userData.realBuildings=group;
  return{group,count,calls};
}
