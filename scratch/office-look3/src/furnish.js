// The office, furnished with REAL model files from the three approved CC0 packs (Kenney, Quaternius, Poly Haven; KayKit kept from the look test).
// Nothing here draws a box for furniture. Called once after buildOffice(); positions are in the same world coordinates.
import * as THREE from 'three';
import {OFFY,PERSONAS} from './office.js';
import {preload,place,used,failed,setBase} from './models.js';
import {labelSprite} from './textures.js';

const texCache={};
function phTex(name,rw,rh){const k=name+rw+'x'+rh;if(texCache[k])return texCache[k];const L=new THREE.TextureLoader(),b=window.__ASSET_BASE||'../assets/';
  const ld=(s,srgb)=>{const t=L.load(`${b}ph/tex/${name}_${s}.jpg`);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(rw,rh);t.anisotropy=4;if(srgb)t.colorSpace=THREE.SRGBColorSpace;return t;};
  return texCache[k]={map:ld('Diffuse',true),normalMap:ld('nor_gl'),roughnessMap:ld('Rough')};}

export async function furnishOffice(scene,office,{mobile=false,base}={}){
  if(base)setBase(base);const nav=office.nav,ROOMS=office.rooms,keys=new Set();let real=false,cur='';
  const put=(key,x,z,o={})=>{if(!real){keys.add(key);return null;}
    const ob=place(key,{...o,room:cur});if(!ob)return null;ob.position.set(x,OFFY+(o.y||0),z);ob.rotation.y=o.ry||0;scene.add(ob);
    if(o.block!==false&&!o.y){const s=ob.userData.size,q=Math.abs(Math.sin(o.ry||0))>.7,sw=q?s.z:s.x,sd=q?s.x:s.z;if(s.y>.35&&Math.max(sw,sd)<8)nav.block(x-sw/2*.9,z-sd/2*.9,x+sw/2*.9,z+sd/2*.9,0);}
    return ob;};
  const floor=(x0,z0,x1,z1,tex,tint,rep=2.4,y=.052)=>{if(!real)return;const t=phTex(tex,(x1-x0)/rep,(z1-z0)/rep);
    const m=new THREE.Mesh(new THREE.PlaneGeometry(x1-x0,z1-z0),new THREE.MeshStandardMaterial({...t,color:new THREE.Color(tint),roughness:1,metalness:0,normalScale:new THREE.Vector2(.6,.6)}));
    m.rotation.x=-Math.PI/2;m.position.set((x0+x1)/2,OFFY+y,(z0+z1)/2);m.receiveShadow=true;scene.add(m);return m;};
  const slab=(x0,z0,x1,z1,y0,y1,tex)=>{if(!real)return;const t=phTex(tex,Math.max(1,(x1-x0)/1.6),Math.max(1,(z1-z0)/1.6));
    const m=new THREE.Mesh(new THREE.BoxGeometry(x1-x0,y1-y0,z1-z0),new THREE.MeshStandardMaterial({...t,roughness:.25,metalness:.05}));m.position.set((x0+x1)/2,OFFY+(y0+y1)/2,(z0+z1)/2);m.castShadow=m.receiveShadow=true;scene.add(m);};
  const cam=(x,y,z)=>{};
  const PI=Math.PI;

  const build=()=>{
    // ================= the nine private offices
    for(const r of ROOMS){if(r.id==='lobby')continue;cur=r.id;const p=PERSONAS[r.id],pc=p.color,cx=r.cx,cz=r.cz,N=r.north,deskZ=cz+1.0,big=r.id==='ara';
      const wz=d=>N?r.z0+d:r.z1-d,RW=N?0:PI;
      const W=(k,dx,d,o={})=>put(k,cx+dx,wz(d),{...o,ry:RW+(o.ry||0)});                 // along the back wall, facing into the room
      const S=(k,side,d,o={})=>put(k,side<0?r.x0+(o.inset??.5):r.x1-(o.inset??.5),wz(d),{...o,ry:side<0?PI/2:-PI/2}); // along a side wall
      const F=(k,dx,dz,o={})=>put(k,cx+dx,cz+dz,o);                                       // free standing
      const tint={haven:'#cfe5d0',atlas:'#e8d9a8',aisha:'#cbb4dc',stephanie:'#e4bcbc',selene:'#f1c2d9',ara:'#bfe9ea',rogue:'#a9cdb9',jarvis:'#b49878',talon:'#9bb3a8'}[r.id];
      floor(r.x0+.2,r.z0+.2,r.x1-.2,r.z1-.2,['rogue','jarvis','talon'].includes(r.id)?'concrete_floor_02':'wood_floor_deck',tint);
      if(r.id!=='talon')F(big?'qCarpet':'qCarpetRound',0,.7,{fit:{w:big?6.4:3.8},tint:pc,y:.07,block:false});
      // ---- desk, chair, screens, keyboard, lamp: every office (chair faces the desk)
      const deskKeys=big?['phDesk','phDesk','desk']:['jarvis','rogue','talon'].includes(r.id)?['phDesk']:['desk'];
      let top=.76;deskKeys.forEach((dk,i)=>{const dx=(i-(deskKeys.length-1)/2)*1.9;const o=F(dk,dx,deskZ-cz,{ry:PI,fit:{w:1.85}});if(o)top=o.userData.size.y;});
      F('chairDesk',0,-.15,{tint:pc==='#F0F0F0'?'#c9cdd2':pc,fit:{h:1.0}});
      const nS=big?3:Math.max(2,p.screens.length),span=deskKeys.length*1.9*.6;
      for(let i=0;i<nS;i++){const dx=nS===1?0:(i-(nS-1)/2)*(span*2/(nS));F('screen',dx,deskZ-cz-.12,{ry:PI,y:top,block:false,fit:{h:r.id==='talon'?.58:.52}});}
      F('kb',0,deskZ-cz-.42,{ry:PI,y:top,block:false});
      F('phDeskLamp',(deskKeys.length*1.9)/2-.45,deskZ-cz-.05,{ry:PI-.5,y:top,block:false});
      // guest chairs facing the desk
      if(r.id!=='talon'){F('qChair1',-.9,deskZ-cz+1.5,{ry:PI});F('qChair3',.9,deskZ-cz+1.5,{ry:PI+.15});}
      // ---- persona-specific rooms (S.E.L.E.N.E.'s direction)
      switch(r.id){
      case 'ara':{ // high-end tech nerve centre, the biggest office, proper desk across the room
        F('qComputerS',-2.6,deskZ-cz+.02,{ry:PI,y:top,block:false});F('phLaptop',2.5,deskZ-cz-.1,{ry:PI+.4,y:top,block:false});
        W('qBookshelf',-4.5,.35);W('qBookshelf',-3.45,.35);W('qBookshelf',4.5,.35);W('qBookshelf',3.45,.35);
        W('qComputer',-1.9,.5,{emissive:'#0a4a4c'});W('qComputer',1.9,.5,{emissive:'#0a4a4c'});W('qComputerS',-.7,.5);W('qComputerS',.7,.5);
        S('phSofa',-1,5.1,{inset:1.2,tint:'#8fc9cc'});F('phCoffeeT',-3.2,2.4,{ry:PI/2});F('qPlant2',-4.4,2.8);F('qPlant5',4.4,2.8);F('qLightFloor',4.1,.2);F('qLightFloor',-4.2,-1.4);
        F('tv',3.4,2.8,{ry:-PI/2+PI,fit:{w:1.0},block:false,y:0});F('relax',3.5,1.8,{ry:-PI/2,tint:'#00CED1'});F('phPlant',-4.5,-1.2);F('phClock',0,0,{block:false,y:2.9,ry:RW,fit:{w:.5}});
        break;}
      case 'jarvis':{ // industrial, glowing server racks
        for(const dx of[-2.7,-1.6,-.5])W('qComputer',dx,.55,{emissive:'#a04600',fit:{h:2.0}});
        W('phRack',1.5,.55);W('phPower',2.6,.5);S('qCrate',1,2.4,{inset:.7});F('qCrate',2.4,-1.0,{ry:.3});S('qShelfSci',-1,2.8,{});
        F('phCircuit',-.55,deskZ-cz-.15,{y:top,ry:PI,block:false});F('phLaptop',.6,deskZ-cz-.2,{y:top,ry:PI-.3,block:false});F('qPlant5',2.9,3.0);F('coatRack',-2.9,-.6);
        break;}
      case 'selene':{ // framed boards + touch-screen
        for(const[dx,k,w]of[[-2.9,'kayFrame',1.0],[-1.6,'kayFrameB',.95],[-.3,'kayFrame',1.0]])W(k,dx,.18,{y:1.35,fit:{w},block:false});
        for(const[d,k]of[[1.2,'kayFrameB'],[2.6,'kayFrame'],[4.0,'kayFrameB']])S(k,-1,d,{y:1.4,inset:.12,fit:{w:.95},block:false});
        W('sideDrawers',1.9,.5);{const t=W('tv',1.9,.5,{y:1.1,fit:{w:1.4},block:false});}
        W('phChalk',-2.7,1.0,{ry:.2});F('phCamera',-2.1,deskZ-cz-.6,{y:top,block:false});W('phCamera',2.9,.5,{y:1.1,fit:{h:.28},block:false});
        F('phSofa',2.2,2.5,{ry:PI,tint:'#f6b1d3',fit:{w:2.0}});F('qLightFloor',3.1,1.2);F('qPlant3',-3.0,3.1);F('kayCactus',1.1,deskZ-cz-.1,{y:top,block:false});
        break;}
      case 'stephanie':{ // chalkboard and leather books
        W('phChalk',1.0,.45,{fit:{h:1.8}});W('phChalk',2.4,.5,{ry:.15,fit:{h:1.55}});
        W('qBookshelf',-2.9,.35);W('qBookshelf',-1.85,.35);W('phWoodShelf',-.7,.4);
        F('phEncyc',-.9,deskZ-cz-.15,{y:top,block:false,ry:PI});F('booksK',.7,deskZ-cz-.2,{y:top,block:false,ry:PI});
        S('phArm',1,3.6,{inset:1.1,tint:'#5a3a2a'});F('qTableRound',2.3,2.9,{});F('phEncyc',2.3,2.9,{y:.6,block:false,fit:{w:.45}});F('qPlant4',-3.0,3.0);F('qLightFloor',3.0,1.0);
        break;}
      case 'atlas':{ // ticker plus ledgers
        W('qBookshelf',-2.9,.35);W('phWoodShelf',-1.9,.4);W('phCabLong',1.8,.45,{fit:{w:1.8}});
        F('phEncyc',1.75,-3.35,{y:1.02,block:false,fit:{w:.5},ry:RW});F('booksK',2.4,-3.4,{y:1.02,block:false,ry:RW});
        F('phEncyc',-.9,deskZ-cz-.12,{y:top,block:false,ry:PI});F('booksK',.9,deskZ-cz-.1,{y:top,block:false,ry:PI});F('phLaptop',0,deskZ-cz+.05,{y:top,block:false,ry:PI});
        S('sideDrawers',1,3.4,{});F('qPlant2',3.0,3.1);F('relax',-2.5,2.6,{ry:PI-.5,tint:'#d4a017'});F('phDrawer',2.9,-1.2,{ry:-PI/2});
        break;}
      case 'haven':{ // lush greenery
        W('qPlant2',-3.0,.5);W('qPlant5',-2.0,.5);W('phPlant',-1.0,.5);W('qPlant7',1.0,.5);W('phPlanter',2.0,.5);W('qPlant1',3.0,.5);
        S('phPlanter',-1,2.2,{});S('qPlant8',-1,3.4,{});S('qPlant6',1,2.2,{});S('phPlant1',1,3.4,{});F('qPlant3',-2.6,-1.6);F('qPlant4',2.8,-1.2);
        F('phSofa',0,3.0,{ry:PI,tint:'#e9efe9',fit:{w:2.2}});F('qTableRound',-2.1,2.6,{});F('kayCactus',-2.1,2.6,{y:.62,block:false});F('pottedPlant',2.3,2.5);F('qLightFloor',3.0,2.0);
        break;}
      case 'rogue':{ // editing bay with a holographic display
        W('speaker',-2.8,.5);W('speaker',2.8,.5);W('sideDrawers',1.7,.5);W('phCamera',1.7,.5,{y:1.1,fit:{h:.3},block:false});W('phTV',-1.6,.5,{y:0,fit:{w:.7}});
        F('speaker',-1.35,deskZ-cz-.05,{y:top,ry:PI-.2,block:false,fit:{h:.42}});F('speaker',1.35,deskZ-cz-.05,{y:top,ry:PI+.2,block:false,fit:{h:.42}});
        F('qTele',2.3,1.2,{emissive:'#0b3a2a'});S('qDrawer',-1,3.2,{});F('phSofa',-1.7,3.0,{ry:PI,tint:'#7fb7a0',fit:{w:2.0}});F('qPlant3',3.0,3.0);F('phLaptop',-.2,deskZ-cz+.3,{y:top,block:false,ry:PI});
        break;}
      case 'aisha':{ // backlit law books
        W('qBookshelf',-3.0,.35,{emissive:'#2a0e45'});W('qBookshelf',-1.95,.35,{emissive:'#2a0e45'});W('qBookshelf',-.9,.35,{emissive:'#2a0e45'});
        W('phWoodShelf',1.8,.4,{emissive:'#2a0e45'});W('bookcaseClosed',2.9,.4);F('phClock',0,0,{block:false,y:2.95,ry:RW,fit:{w:.45}});
        F('phEncyc',-.8,deskZ-cz-.12,{y:top,block:false,ry:PI});F('booksK',.9,deskZ-cz-.15,{y:top,block:false,ry:PI});
        S('phArm',1,3.5,{inset:1.0,tint:'#3a1a50'});F('qTableRound',2.2,2.7,{});F('kayBooks',2.2,2.7,{y:.62,block:false});F('qPlant4',-3.0,3.0);F('qLightFloor',3.0,.9);
        break;}
      case 'talon':{ // trading feeds, kept minimal
        F('qPlant3',3.0,3.0);F('phTV',-3.0,-2.9,{ry:RW,fit:{w:.55}});
        break;}
      }
    }
    // ================= lobby (elevator, live board wall, seating)
    cur='lobby';
    put('qCouch',22.6,-31.15,{ry:0,fit:{w:2.5}});put('qCouch',27.6,-31.15,{ry:0,fit:{w:2.5}});put('phCoffeeT',25.1,-30.4,{ry:0});
    put('qPlant2',20.7,-36.8);put('qPlant5',29.4,-31.8);put('phSecCam',22.5,-36.9,{y:3.0,ry:0,block:false,fit:{w:.3}});
    put('qColumn',20.1,-30.2,{block:false});put('qColumn',29.9,-30.2,{block:false});
    // ================= café (corridor, west end): marble counter, coffee machine, stools, small tables
    cur='cafe';floor(6.2,-29.8,13.2,-22.2,'marble_01','#e8e4dc',2.2,.048);
    for(let i=0;i<4;i++)put('cabinet',6.85,-28.5+i*1.1,{ry:PI/2,fit:{w:1.1},block:false});
    slab(6.35,-29.15,7.45,-24.15,.84,.92,'marble_01');
    put('coffeeMachine',6.9,-27.4,{ry:PI/2,y:.92,block:false});put('coffeeMachine',6.9,-25.6,{ry:PI/2,y:.92,block:false,fit:{h:.36}});put('radio',6.9,-28.6,{ry:PI/2,y:.92,block:false});
    for(const z of[-28.2,-26.9,-25.6])put('phStool',8.05,z);
    put('qTableRound',11.6,-28.6,{});put('qChair1',10.8,-28.6,{ry:PI/2});put('qChair1',12.4,-28.6,{ry:-PI/2});
    put('qTableRound',11.6,-24.4,{});put('qChair3',10.8,-24.4,{ry:PI/2});put('qChair3',12.4,-24.4,{ry:-PI/2});
    put('qPlant2',9.8,-23.2);put('qPlant5',12.6,-22.9);put('qLightFloor',9.0,-29.3);
    nav.block(6.2,-29.2,8.4,-24.1,0);
    // ================= lounge (corridor, east end)
    cur='lounge';put('phSofa',43.15,-27.2,{ry:-PI/2,fit:{w:2.6}});put('phCoffeeT',41.4,-27.2,{ry:PI/2,fit:{w:1.0}});put('relax',41.8,-29.0,{ry:PI-.6});put('qPlant2',43.3,-23.8);
    put('qLightFloor',43.4,-29.3);put('kayRug',41.6,-27.2,{y:.05,block:false,fit:{w:3.0},ry:PI/2});
    // ================= corridor plants
    cur='corridor';put('qPlant2',10.2,-23.3);put('qPlant5',40.5,-23.3);put('qPlant7',18.5,-29.3);put('qPlant1',31.5,-29.3);
  };
  build();await preload([...keys]);real=true;build();
  office.models={used,failed};
  const sg=labelSprite('☕  CAFÉ','#e8e4dc','marble counter',.7);sg.position.set(7.6,OFFY+2.8,-26.7);scene.add(sg);
  return office.models;
}
