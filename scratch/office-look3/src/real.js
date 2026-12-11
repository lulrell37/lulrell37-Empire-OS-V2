// The new office furniture, in the city's tower: the app's real models (Poly Haven + Kenney CC0, assets/models/props)
// and A.R.A.'s own executive desk in her cyan (officeExec.js), placed where office.js recorded them (out.furn).
import * as THREE from 'three';
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js';
import {PROP_SPECS,fitPropLod} from '../../../src/screens/command/officeProps.js';
import {buildExecutiveDesk,EXEC_TOP_Y} from '../../../src/screens/command/officeExec.js';
import {chairPose,laptopYaw} from '../../../src/screens/command/officeSeat.js';

export async function loadProps(base){
  const L=new GLTFLoader(),props={};const ld=async f=>{try{return(await L.loadAsync(base+'/props/'+f+'.glb')).scene;}catch(e){return null;}};
  for(const[n,s]of Object.entries(PROP_SPECS)){const near=await ld(s.file);if(!near)continue;const far=await ld(s.file+'_far');props[n]=fitPropLod(near,far,s.w,s.yaw,{cut:s.cut||0});}
  return props;}

export function dressOffice(scene,office,props,OFFY,PERSONAS){
  const g=new THREE.Group();g.name='officeReal';scene.add(g);const stats={desk:0,chair:0,exec:0,other:0};
  const place=(prop,x,y,z,yaw,k=1)=>{if(!prop)return null;const m=prop.clone(true);m.position.set(x,OFFY+y,z);m.rotation.y=yaw;m.scale.setScalar(k);g.add(m);return m;};
  for(const f of office.furn){
    if(f.t==='desk'){
      const col=new THREE.Color(PERSONAS[f.id].color);
      if(f.id==='ara'){const d={x:f.x-.4,z:f.z-.75,facing:0};const ex=buildExecutiveDesk(d,PERSONAS.ara.color);ex.position.y=OFFY;g.add(ex);stats.exec++;
        place(props.laptop,f.x+1.25-.4,EXEC_TOP_Y,f.z-.2,laptopYaw({facing:0}),1);place(props.lamp,f.x-1.5-.4,EXEC_TOP_Y,f.z+.1,0,1);continue;}
      const k=f.w/2.0;const desk=place(props.desk,f.x,0,f.z,0,k);if(desk)stats.desk++;
      const top=props.desk?props.desk.userData.size.y*k:.76;
      place(props.laptop,f.x+.35,top,f.z,Math.PI,1);place(props.lamp,f.x-.7,top,f.z-.05,0,1);
      const mat=new THREE.Mesh(new THREE.PlaneGeometry(.9,.4),new THREE.MeshStandardMaterial({color:col,roughness:.7}));mat.rotation.x=-Math.PI/2;mat.position.set(f.x,OFFY+top+.004,f.z-.18);g.add(mat);
    }else if(f.t==='chair'){const cp=chairPose({x:f.x,z:f.z,facing:0,scale:1});const c=place(props.chair,cp.x,0,cp.z,cp.yaw,f.id==='ara'?1.2:1);if(c)stats.chair++;}
    else if(f.t==='plant')place(props.plant,f.x,0,f.z,0,f.s*1.4),stats.other++;
    else if(f.t==='sofa')place(props.sofa,f.x,0,f.z,f.yaw,1),stats.other++;
    else if(f.t==='table')place(props.coffeeTable,f.x,0,f.z,0,1),stats.other++;
    else if(f.t==='floorLamp')place(props.floorLamp,f.x,0,f.z,0,2.2),stats.other++;
    else if(f.t==='coffeeMachine')place(props.coffeeMachine,f.x,f.y,f.z,Math.PI/2,1.4),stats.other++;
    else if(f.t==='clock')place(props.clock,f.x,2.9,f.z,0,1),stats.other++;
    else if(f.t==='coat')place(props.coatRack,f.x,0,f.z,0,2.4),stats.other++;
  }
  // a bookcase on each side wall of the corridor ends, and a rug under the lobby seating
  place(props.bookcaseK,8.2,0,-22.6,0,1.6);place(props.bookcaseK,41.8,0,-22.6,0,1.6);
  office.realStats=stats;return g;}
