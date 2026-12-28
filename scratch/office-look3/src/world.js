import {marchY} from './marchesPlan.js';import {savageY,SV} from './savagePlan.js';import * as THREE from 'three';
import {SHADOWS} from './quality.js';
import {Batch,sideBox,gable,cyl,Nav,rng,clamp,smooth,col,cv,CT} from './util.js';
import {wallMaterials,cutaway,TILE_W,TILE_H,grassTex,asphaltTex} from './textures.js';
import {towerFacade} from './tower.js';
import {setRoofs} from './rooftops.js';
import {surface,FACADE,track} from './pbr.js';
import {url as assetURL,itemStart,itemEnd} from './stream.js';
import {block,top as topQ,gable as gableW,window_} from './arch.js';
import {plantOne,plant,hash,LEAFY,CONIFER,SHRUBS,PALMS,ROYAL} from './trees.js';
import {buildNet,TYPES,onRoad,nearestEdge} from './roads.js';import {wayneY} from './wayneLot.js';
import {roadMeshes,LAND_Y,fillPolys,grassGeometry} from './roadmesh.js';import {cutHills} from './hillGrass.js';
const CITY_LAND=[-200,-200,200,77.4],MIDTOWN_LAND=[60,-440,246,-214],EAST_LAND=ES.box,SUBURB_LAND=[-200,94.6,200,470];
import {rsRoad,rsWalk,rsKerb} from './kerbs.js';import {planDowntown} from './downtownPlan.js';import {buildDowntownGround} from './downtownGround.js';
import {FacadeKit,towerSkins} from './facadeKit.js';import {buildClubSign} from './clubSign.js';
import {setRuns,sandY,buildSand} from './beach.js';
import {WAYS} from './highways.js';import {makeOcc,reserve,frontage,obbCorners} from './lots.js';
import {rsStreet,rsNav,rsPosts,onRS,buildRealStreet,wornPaint,dressCity} from './realStreet.js';import {Neighborhood} from './houses.js';import {venueLots,venueProps,onLate,inWay as venueWay} from './venueSites.js';import {APTS,APT_IDS,HX as AX,HZ as AZ,onApt,byAptDoor} from './aptSites.js';const inWay=(x,z,m)=>venueWay(x,z,m)||byAptDoor(x,z,m);
import {buildGotham} from './gotham.js';import {TR,trailY,trailNav,inTrail} from './trailPlan.js';import {buildTrail} from './trail.js';import {ES} from './eastsidePlan.js';import {buildEastside} from './eastside.js';import {buildCourts} from './courts.js';import {buildAlder} from './alder.js';import {modNav} from './modPlan.js';import {buildPress} from './press.js';import {buildStadium} from './stadium.js';import {EM,stadiumY,stadiumNav} from './stadiumPlan.js';import {GT,gothamY,gothamNav} from './gothamPlan.js';import {buildBeachfront,beachLamps} from './beachfront.js';import {beachNav as oceanNav,beachY,EB} from './beachPlan.js';import {oceanRing} from './ocean.js';import {shoreZ} from './oceanSim.js';import {buildHighways,wayDist} from './highways.js';import {ESTATES} from './hillsAround.js';import {landY,waterNav,wall as landWall} from './land.js';import {areaAt} from './areas.js';import {buildAirport,airportLamps} from './airport.js';import {buildPort,portLamps} from './port.js';import {portNav,portY} from './portPlan.js';import {buildLakeside,lakesideLamps} from './lakeside.js';import {LK,lakesideY,lakeNav,lakeRing,lakeHomes,SECOND} from './lakePlan.js';import {buildLatveriaLand,latvNav} from './latveria.js';import {LWORLD as LVW,latvY} from './latveriaLand.js';import {buildFort,fortLamps} from './fort.js';import {fortNav,fortY,FT} from './fortPlan.js';import {buildBay} from './bay.js';import {BAY,inBay} from './bayPlan.js';import {RIVER_DIG} from './river.js';import {buildHillsHomes} from './hillsHomes.js';import {dionY,stephY,jackieY,hillsNav} from './hillsLayout.js';import {clubY} from './clubPlan.js';import {airportNav,airportY} from './airportPlan.js';import {buildWestgate,westgateLamps} from './westgate.js';import {westgateNav,westgateY} from './westgatePlan.js';import {buildUniversity,universityLamps} from './university.js';import {universityNav,universityY} from './universityPlan.js';import {buildRiver,riverDist,REACH} from './river.js';import {buildHills,hillY,drapeBatch} from './hills.js';import {buildEdges} from './landscape.js';import {setGate} from './fronts.js';

export const XR=[-150,-100,-50,0,50,100,150],ZR=[-150,-100,-50,0,50],RW=12;
// The tower is exactly the office's footprint (office.js: OC (25,-26) +/- FX 14, FZ 9) so the office is its top floor, and its
// walls carry the office's curtain wall all the way down (tower.js; owner 2026-12-12). Was 6..44 x -38..-14, which left the office inset on a roof.
export const TOWER={x0:11,x1:39,z0:-35,z1:-17,h:70,door:[25,-17]};
// his penthouse tower: block (bx, bz) of the downtown grid, its footprint, roof height (the penthouse's floor) and street door
export const PENT={bx:56,bz:-94,x0:60,z0:-86,x1:90,z1:-64,h:118.8,door:[75,-64]};
export const ESTATE={chapelX:266,wayneX:355,mansX:426,latX:540};
// his house and the one that was Dion's, across the street: real models on lots of their own (houses.js Neighborhood own; 2026-12-25, they were
// painted boxes). Palm Crescent runs along z 150 here, its kerbs at 144.6 and 155.4.
const HOUSE_SEED=[2,9];
export const HOUSE={x:64,z:127.2,door:[64.34,133.5]};
export const DION_HOUSE={x:64,z:172.8,door:[63.2,167.8]}; // Dion's house, across the street from his (owner 2026-12-12: Dion playable)
export const RIVER={z0:78,z1:94},BRIDGES=[{x:0,hw:8.5,model:'causeway'},{x:-57,hw:3.4,model:'footbridge'}];
// the bridges' cambered decks (tools/city/bridge.py deck_y, the same curve): span z 72..100, rising 1.6 m over 10 m from each end
export const BRIDGE_SPAN={z0:72,z1:100,H:1.6,R:10};
export function bridgeY(z){const u=Math.max(0,Math.min(z-BRIDGE_SPAN.z0,BRIDGE_SPAN.z1-z)),t=Math.min(1,u/BRIDGE_SPAN.R);return BRIDGE_SPAN.H*t*t*(3-2*t);}
// the marina's floating docks along the north bank (marina.js lays them out from this): walkable, at their deck height
export const MARINA=(()=>{const x0=Math.max(...BRIDGES.map(b=>b.x+b.hw))+10;let last=x0+6;while(last+12.2+6<=150)last+=12.2;
  return {x0,x1:150,dockX0:x0,dockX1:last+6,z0:RIVER.z0-.6,z1:RIVER.z0+2.4,deck:.31};})();
// the road network once built (buildWorld); groundY reads it so feet stand on the raised city sidewalks (LAND_Y) and not in them
const HH={hh_georgian:[33,15.6],hh_glass:[30,21],hh_villa:[28,17],steph:[40,22],jackie:[30,20]};   // their footprints (frontsCatalog.js)
export let NET=null;
export function groundY(x,z){if(z>MARINA.z0&&z<MARINA.z1&&x>MARINA.dockX0&&x<MARINA.dockX1)return MARINA.deck;for(const b of BRIDGES){const dx=Math.abs(x-b.x);if(dx<b.hw&&z>BRIDGE_SPAN.z0&&z<BRIDGE_SPAN.z1){return bridgeY(z)+(b.model==='causeway'&&dx>6.25?.15:0);}}   // the causeway's sidewalks stand a kerb above its road
  if(x>EM.box[0]&&x<EM.box[2]&&z>EM.box[1]&&z<EM.box[3])return stadiumY(x,z);
  if(inTrail(x,z))return Math.max(0,trailY(x,z));if(x<-240&&x>-780&&z>104&&z<318)return airportY(x,z);if(x<-925&&x>-1150&&z>-90&&z<112)return westgateY(x,z);if(x<-325&&x>-525&&z>-262&&z<-58)return universityY(x,z);if(x>888&&x<1152&&z>108&&z<404)return portY(x,z);if(x>GT.box[0]&&x<GT.box[2]&&z>GT.box[1]&&z<GT.box[3])return gothamY(x,z);if(x>SV.box[0]&&x<SV.box[2]&&z>SV.box[1]&&z<SV.box[3])return savageY(x,z);if(z>1400)return x>EB.box[0]&&x<EB.box[2]?beachY(x,z):0;if(x>FT.box[0]&&x<FT.box[2]&&z>FT.box[1]&&z<FT.box[3])return fortY(x,z);if(x>LK.box[0]&&x<LK.box[2]&&z>LK.box[1]&&z<LK.box[3])return lakesideY(x,z);
  if(z<-2895&&x>440&&x<1640)return marchY(x,z);if(x>LVW[0]&&x<LVW[2]&&z>LVW[1]&&z<LVW[3])return latvY(x,z);
  if(x>-1040&&x<-972&&z>-870&&z<-802){const y=dionY(x,z);if(y!=null)return y;}
  if(x>-1051&&x<-1008&&z>-1128&&z<-1088){const y=jackieY(x,z);if(y!=null)return y;}
  if(x>-1083&&x<-1039&&z>-597&&z<-556){const y=clubY(x,z);if(y!=null)return y;}
  if(x>-1022&&x<-960&&z>-733&&z<-629){const y=stephY(x,z);if(y!=null)return y;}
  if(x>2236&&x<2284&&z>-192&&z<-184){const y=wayneY(x,z);if(y!=null)return y;}
  if(z>50&&z<82){const s=sandY(x,z);if(s!=null)return s;}
  if(NET&&((x>-200&&x<200&&z>-200&&z<77.4)||(x>MIDTOWN_LAND[0]&&x<MIDTOWN_LAND[2]&&z>MIDTOWN_LAND[1]&&z<MIDTOWN_LAND[3])||(x>EAST_LAND[0]&&x<EAST_LAND[2]&&z>EAST_LAND[1]&&z<EAST_LAND[3]))&&!onRoad(NET,x,z))return LAND_Y;return x>-200&&x<200&&z>-200&&z<462?hillY(x,z):areaAt(x,z)&&!(z<-1150&&x<-700)?hillY(x,z):landY(x,z);}
const v=(a,b,c)=>[a,b,c];

// beam between two points (square section) into a batch
export function beam(b,p,q,t,color){const d=new THREE.Vector3(q[0]-p[0],q[1]-p[1],q[2]-p[2]),L=d.length();d.normalize();
  const up=Math.abs(d.y)>.95?new THREE.Vector3(1,0,0):new THREE.Vector3(0,1,0);const s=new THREE.Vector3().crossVectors(d,up).normalize().multiplyScalar(t/2),u=new THREE.Vector3().crossVectors(s,d).normalize().multiplyScalar(t/2);
  const P=new THREE.Vector3(...p),Q=new THREE.Vector3(...q);const c=[];for(const [a,bb] of [[-1,-1],[1,-1],[1,1],[-1,1]])c.push(P.clone().addScaledVector(s,a).addScaledVector(u,bb),Q.clone().addScaledVector(s,a).addScaledVector(u,bb));
  const f=(i,j,k,l)=>{const n=new THREE.Vector3().subVectors(c[j],c[i]).cross(new THREE.Vector3().subVectors(c[l],c[i])).normalize();b.quad(c[i].toArray(),c[j].toArray(),c[k].toArray(),c[l].toArray(),n.x,n.y,n.z,0,0,1,1,color);};
  // faces: corners 0..3 at P (idx 0,2,4,6) and Q (1,3,5,7)
  f(0,1,3,2);f(2,3,5,4);f(4,5,7,6);f(6,7,1,0);f(1,7,5,3);f(0,2,4,6);}
function box(b,x0,y0,z0,x1,y1,z1,color,top=true){sideBox(b,top?b:null,x0,z0,x1,z1,y0,y1,color,color,1e9,1e9);}
function cone(b,cx,cz,r,y0,y1,seg,color){for(let k=0;k<seg;k++){const a0=k/seg*Math.PI*2,a1=(k+1)/seg*Math.PI*2,am=(a0+a1)/2;
  b.quad([cx+Math.cos(a1)*r,y0,cz+Math.sin(a1)*r],[cx+Math.cos(a0)*r,y0,cz+Math.sin(a0)*r],[cx,y1,cz],[cx,y1,cz],Math.cos(am)*.8,.6,Math.sin(am)*.8,0,0,1,1,color);}}
function tree(b,x,z,s,leaf,r){const tr=col('#5b4030');const h=2.2*s;cyl(b,x,z,.22*s,0,h,5,tr,1,1,1);
  cone(b,x,z,1.9*s,h*.55,h+2.2*s,7,leaf);cone(b,x,z,1.4*s,h+1.2*s,h+4*s,7,leaf.clone().multiplyScalar(1.12));}
function roundTree(b,x,z,s,leaf){cyl(b,x,z,.25*s,0,2.4*s,5,col('#5b4030'),1,1,1);for(const [dx,dy,dz,rr] of [[0,3.6,0,1.9],[.9,3.2,.4,1.4],[-.8,3.3,-.5,1.5]])cone(b,x+dx*s,z+dz*s,rr*s,dy*s-1.1*s,dy*s+1.5*s,7,leaf);}

// the real trees (trees.js) where the bake is in the build, the old cone trees where it isn't. Street trees leave out the wide,
// low island tree (it would cover the road); parks and lawns get every species and a shrub at the foot of some.
const STREET=['tree_small_02','jacaranda_tree'];
// XF: the transform of the lot being built (onLot builds a rotated building at the origin and moves its geometry; trees are not
// geometry, so they are planted straight at their world spot through XF)
let XF=(x,z)=>[x,z];
const street=(b,x,z,s,leaf)=>plantOne(STREET,...XF(x,z),7.5*s)||roundTree(b,x,z,s,leaf);
const shrubAt=(x,z)=>{if(hash(x,z,5)<.45)plantOne(SHRUBS,...XF(x+1.4+hash(x,z,6),z+.6),1.6+hash(x,z,7));};
const leafy=(b,x,z,s,leaf)=>{if(plantOne(LEAFY,...XF(x,z),7.5*s))shrubAt(x,z);else roundTree(b,x,z,s,leaf);};
const conifer=(b,x,z,s,leaf)=>{if(plantOne(CONIFER,...XF(x,z),9.5*s))shrubAt(x,z);else tree(b,x,z,s,leaf);};

export function buildWorld(scene,mobile,quality=1){
  const R=rng(2026),mats=wallMaterials(),B={glass:new Batch(),brick:new Batch(),concrete:new Batch(),roof:new Batch()};
  const FAR={glass:new Batch(),brick:new Batch(),concrete:new Batch(),roof:new Batch()};
  const shop=new Batch(),flat=new Batch(),roadB=new Batch(),waterB=new Batch(),lamps=new Batch(),lampHeads=new Batch();
  // photo materials (2026-12-12, owner: "I hate the block and cylinder concept, need more realism"): real building facades, paving, grass,
  // siding and shingles, all at life size (arch.js world UVs). The procedural window textures stay only as a fallback when a pack is missing.
  const FAC=Object.keys(FACADE),MID=FAC.filter(id=>FACADE[id].look==='mid'),TALL=FAC.filter(id=>FACADE[id].look==='tall');
  
  const S={paving:new Batch(),lawn:new Batch(),gravel:new Batch(),siding:new Batch(),shingles:new Batch(),concrete:new Batch(),trim:new Batch(),glass:new Batch()};
  // the whole land is open (owner, 2026-12-24: "No barriers at all"): only water, buildings and what really stands there are shut. Two places are filled in by
  // their own builders, which open what can be walked: Latveria's country (its river and town wall) and Lakeside round the lake
  const nav=new Nav(-2600,-2860,2800,2410,2);/* x -2600..3000, z -2860..1960 */waterNav(nav);nav.wall=landWall;
  nav.block(LVW[0]+8,LVW[1]+8,LVW[2]-8,LVW[3]-8);latvNav(nav);nav.block(LK.box[0]+7,LK.box[1]+7,LK.box[2]-7,LK.box[3]-7);airportNav(nav);westgateNav(nav);universityNav(nav);portNav(nav);lakeNav(nav);fortNav(nav);oceanNav(nav);gothamNav(nav);hillsNav(nav);trailNav(nav);stadiumNav(nav);modNav(nav);
  for(const e of ESTATES){const [w,d]=HH[e.k]||[30,18];nav.turned(e.x,e.z,w/2,d/2,e.yaw);}   // the houses on the hills beyond: he drives up to them, not through them
  const out={nav,mats,doors:{},interact:[],lampMat:null,lots:[],kitJobs:[],farJobs:[]};
  const tints={glass:['#ffffff','#e4f2ff','#cfe6fb','#fff1d6','#d9ecf2','#e9e4ff'],brick:['#ffe9dc','#f6cdb4','#e9b896','#f2d2a8','#d9a58c'],concrete:['#fbf6ea','#efe6d2','#e2e6ea','#f1dfc6','#dfe9e0']};
  const trim=['#f4efe4','#e9e2d2','#d8d4cc'],stone=['#6c6760','#5d6168','#74685c'];
  const roofCols=['#6b6b68','#7d7a74','#58585a'];
  const pick=a=>a[Math.floor(R()*a.length)];
  const awn=['#5a2a26','#2f4a3a','#2a3646','#4a3a2a','#3a3a3e','#6a4a32'];   // canvas awnings, weathered dark tones

  // ---------- roads (roads.js: the curved network; owner 2026-12-18 "less straight roads … GTA 6 Miami"), land, kerbs ----------
  const net=buildNet();out.net=net;NET=net;out.hills=buildHills(net);   // Empire Hills' ground (hills.js), before anything stands on it
  // Empire Hills' gate (owner, 2026-12-20): 16 m up Empire Hills Drive from the valley junction, square to the road; the gatehouse model
  // (fronts.js gatehouse + its hinged arm gate_boom) faces the cars coming up from HG
  {const e=net.edges.find(q=>q.name==='Empire Hills Drive'&&q.a==='HG');if(e){const sg=e.s0+16,p=e.line.at(sg),t=e.line.tan(sg);
    out.gate={x:p[0],z:p[1],y:hillY(p[0],p[1]),yaw:Math.atan2(-t[0],-t[1])};setGate(out.gate);}}
  const RM=roadMeshes(net,{cityLand:[CITY_LAND,MIDTOWN_LAND,EAST_LAND],suburb:SUBURB_LAND,bridges:BRIDGES.map(b=>[b.x-b.hw,b.x+b.hw])});
  // the road surface, its edging and paint lie on the hills (the grass under them is draped too: it is never cut there)
  drapeBatch(RM.asphalt,{lift:.03});drapeBatch(RM.paint,{lift:.035});drapeBatch(RM.shoulder,{lift:.025});out.street=RM;S.lawn=RM.lawn;
  // palms (the Miami look): royal palms in rows down the boulevard medians, coconut palms on the roundabout islands and along the
  // city sidewalks; never on the asphalt
  // median, centre and island spots stand on the raised strip inside the road's footprint, so only sidewalk spots are checked
  rsStreet(RM);RM.palms=RM.palms.filter(p=>!(p[0]>ES.box[0]));RM.lamps=RM.lamps.filter(l=>l.rs||!inWay(l.x,l.z,.6));
  const streetKind=(x,z)=>{const e=nearestEdge(net,x,z,30);return e&&e.e.type!=='blvd'?[null,'street_gum','tree_small_02','street_fig'][Math.floor(hash(e.e.name.length*7.3,e.e.name.charCodeAt(0)+e.e.name.charCodeAt(2),5)*4)]:null;};
  for(const [x,z,kind] of RM.palms){if(kind==='street'&&(onRoad(net,x,z)||inWay(x,z,1.5)))continue;const h=hash(x,z,9);
    const y=kind==='street'?LAND_Y:LAND_Y+.05;
    if(kind==='median')plantOne(ROYAL,x,z,12.5,y)||plantOne(PALMS,x,z,10.5,y);
    else if(kind==='medianShrub')plantOne(SHRUBS,x,z,1.3+h*.6,y);   // low tropical planting between the palms
    else if(kind==='centre'){if(!(Math.abs(x)<150&&z>0&&z<77))plantOne(ROYAL,x,z,15,y);}   // downtown's has the fountain (downtownPlan.js)
    else if(kind==='island')plantOne(PALMS,x,z,10+h*2.5,y);
    // half the streets have shade trees, one kind to a street, the others their palms (2026-12-25: it was palms and nothing else)
    else if(z<25&&x>-199&&x<199&&z>-199&&streetKind(x,z)){if(h<.86)plantOne([streetKind(x,z)],x,z,7.6+h*1.8,y);}
    else if(h<.8)plantOne(h<.25?ROYAL:PALMS,x,z,h<.25?12.5:9.5+h*3,y);}
  // ---------- the Bayshore beach (the Miami waterfront): a 9 m promenade along the boulevard's south kerb, then pale sand down to the
  // water, coconut palms along the promenade. The bridges' landings stay paved.
  out.beach=[];
  {const south=net.edges.filter(e=>e.name==='Bayshore Boulevard'||e.name==='Ring Road');
    const edgeZ=x=>{let z=-1e9;for(const e of south)for(const p of e.line.p)if(p[1]>25&&Math.abs(p[0]-x)<1.6)z=Math.max(z,p[1]+e.hw+(e.t.walk||0));return z;};
    // the shore runs down into the river except where the marina's docks lie along the bank
    const skip=x=>Math.abs(x)<11||Math.abs(x+57)<7;let run=[];const flush=()=>{if(run.length>2){const x0=run[0][0],x1=run[run.length-1][0];out.beach.push({x0,x1,step:2,tops:run.map(p=>p[1]),shore:x1<MARINA.dockX0-3||x0>MARINA.dockX1+3});}run=[];};
    for(let x=-190;x<=190;x+=2){const z=edgeZ(x)+6;if(skip(x)||z<0||z>73||(run.length&&Math.abs(x-(MARINA.dockX0-5))<1.01)){flush();if(skip(x)||z<0||z>73)continue;}run.push([x,z]);
      if(Math.round(x)%10===0&&!skip(x))plantOne(PALMS,x+hash(x,z,4)*3,z-2.5,9.5+hash(x,z,5)*3.5,LAND_Y);}
    flush();setRuns(out.beach);}
  // ---------- downtown buildings ----------
  const lots=[];// {x0,z0,x1,z1,y,style,mat}
  const snap=(a,m)=>Math.max(m,Math.round(a/m)*m);
  const dc=(x,z)=>Math.hypot(x-5,z+70);
  const supers=[[-50,-75],[75,-75],[-25,-125],[25,-125],[-100,-75],[100,-125],[0,-75]];
  function building(x0,z0,x1,z1,H,mat,style,near,faceDirs){const Bt=near?B:FAR;const tint=col(pick(tints[mat])),rc=col(pick(roofCols));
    const wb=Bt[mat],rb=Bt.roof,off=()=>[Math.floor(R()*8)/8,Math.floor(R()*8)/8];
    const w=x1-x0,d=z1-z0,cx=(x0+x1)/2,cz=(z0+z1)/2;
    if(near){nav.block(x0-.15,z0-.15,x1+.15,z1+.15,0);out.lots.push({x0,z0,x1,z1,h:snap(H,3.6)});}
    if(style==='round')style='box';
    const dress=(a0,b0,a1,b1,hh,base)=>{ // finished look: plinth, glazed shopfront, corner pilasters, cornice
      const tc=col(pick(trim)),sc=col(pick(stone));
      if(base){box(rb,a0-.15,0,b0-.15,a1+.15,.9,b1+.15,sc);
        const gc=col('#3a4450'),f=(xa,za,xb,zb,nx,nz)=>shop.quad([xa,.9,za],[xb,.9,zb],[xb,3.5,zb],[xa,3.5,za],nx,0,nz,0,0,1,1,gc);
        if(a1-a0>6){f(a0+1,b1+.06,a1-1,b1+.06,0,1);f(a1-1,b0-.06,a0+1,b0-.06,0,-1);}
        if(b1-b0>6){f(a1+.06,b1-1,a1+.06,b0+1,1,0);f(a0-.06,b0+1,a0-.06,b1-1,-1,0);}
        for(const [zz,sd] of [[b1+.06,1],[b0-.06,-1]])for(let px=a0+1;px<a1-1;px+=4.5)box(rb,px-.12,.9,zz-.06,px+.12,3.5,zz+.06,tc);
        for(const [x,z] of [[a0,b0],[a1-.55,b0],[a0,b1-.55],[a1-.55,b1-.55]])box(rb,x-.0,0,z,x+.55,hh,z+.55,tc);}
      if(mat!=='glass')for(let y=7.2;y<hh-1;y+=7.2){box(rb,a0-.12,y,b0-.12,a1+.12,y+.28,b1+.12,tc);}
      box(rb,a0-.45,hh-.7,b0-.45,a1+.45,hh,b1+.45,tc);box(rb,a0-.2,hh-1.1,b0-.2,a1+.2,hh-.7,b1+.2,sc);};
    let tiers=[[x0,z0,x1,z1,H]];
    if(style==='stepped'){const s=Math.min(w,d)*.16;tiers=[[x0,z0,x1,z1,H*.55],[x0+s,z0+s,x1-s,z1-s,H*.82],[x0+s*2,z0+s*2,x1-s*2,z1-s*2,H]];}
    else if(style==='lshape'){const mx=x0+snap(w*.55,3),mz=z0+snap(d*.55,3);tiers=[[x0,z0,mx,z1,H],[mx,mz,x1,z1,H*.62]];}
    else if(style==='podium'){const s=2;tiers=[[x0,z0,x1,z1,Math.min(H*.3,16)],[x0+s*2,z0+s*2,x1-s*2,z1-s*2,H]];}
    const pool=(mat==='glass'||H>40)?TALL:MID,fid=pool.length?pool[Math.floor(R()*pool.length)]:null,ft=fid&&FACADE[fid].tile,ftint=col('#ffffff').multiplyScalar(.9+R()*.12);
    // the facade kit (facadeKit.js) dresses this building up close: its style from the material (concrete blocks are Miami deco
    // or modern), its colours from the lot; the old box trims (plinth, shopfront, pilasters, cornice, awnings) are left off
    const kitStyle=mat==='glass'?'glass':mat==='brick'?'brick':(hash(x0+XF(0,0)[0],z0+XF(0,0)[1],7)<.62?'deco':'modern');
    {const xf=XF,hp=hash(xf(0,0)[0],xf(0,0)[1],9);
      const DECO=[['#ecdcd0','#93695f'],['#efe5cd','#a87650'],['#dbe3dd','#5c7b78'],['#dfdae0','#6b6d80'],['#ebd9c3','#527183'],['#dde3d3','#76835f'],['#f0ede5','#768a92']];
      const BR=['#1f2a22','#2b2b2b','#e9e2d0','#5a1f1f','#1d2b3a'];// old paint, faded by the sun, not candy: lilac and mint blocks looked like toys (2026-12-25); a high-rise is limestone, cream or sand
      const STONE=[['#efe6d6','#8a6f52'],['#e6dccb','#5d6f6a'],['#d9d5cc','#74594a'],['#e4d3bc','#3f5c66'],['#ece8de','#8d7a58'],['#d8c6ad','#4a4f55']],DP=H>26?STONE:DECO,dp=DP[Math.floor(hp*DP.length)%DP.length];
      const FIN=['#96989b','#9d8570','#7f8286','#cbc1ae','#a4a7aa','#87735f'];   // frames over the kit's own mid grey: charcoal, bronze, black, champagne, silver, dark bronze
      const /* the brick photo is orange by itself and warm paints on top made it a pumpkin (2026-12-25): these cool it to clay red, burgundy, brown, buff, plum and weathered */BW=['#c3c0dd','#a596b6','#a9b1cc','#cfd2ee','#b3a6c4','#bcc0cc'],SW=['#ffffff','#f1e2cc','#dfe4e8','#d3bfa6','#efe9dd','#c8ccd0'],hq=hash(xf(0,0)[0],xf(0,0)[1],12),of=L=>col(L[Math.floor(hq*L.length)%L.length]);
      const pal=kitStyle==='deco'?{wall:col(dp[0]),acc:col(dp[1]),trim:col('#fbfaf6')}:kitStyle==='brick'?{wall:of(BW),trim:col(BR[Math.floor(hp*BR.length)%BR.length])}:kitStyle==='glass'?{wall:of(SW),trim:col(FIN[Math.floor(hq*FIN.length)%FIN.length])}:{wall:of(SW),trim:col('#f2f2f0')};
      (near?out.kitJobs:out.farJobs).push({style:kitStyle,tiers:tiers.map(([a0,b0,a1,b1,h])=>[a0,b0,a1,b1,snap(h,3.6)]),xf:(px,pz)=>xf(px,pz),pal});}
    const kit=near;
    for(const [a0,b0,a1,b1,h] of tiers){const hh=snap(h,3.6);
      if(fid){topQ(near?S.gravel:rb,a0,b0,a1,b1,hh,5,near?'#8f8c86':rc);}
      else sideBox(wb,rb,a0,b0,a1,b1,0,hh,tint,rc,TILE_W,TILE_H,off());
      if(near){if(!kit)dress(a0,b0,a1,b1,hh,a0===tiers[0][0]&&b0===tiers[0][1]);// rooftop gear
        const rw=a1-a0,rd2=b1-b0;const gear=1+Math.floor(R()*3);for(let g=0;g<gear;g++){const gx=a0+1.5+R()*(rw-5),gz=b0+1.5+R()*(rd2-5),gs=1.2+R()*2.2;R();R();}   // (the draws are kept so every block after it comes out as it was; what stands up there now is modelled: rooftops.js)
        if(mat==='brick')R();
        // parapet
        const pc=col('#6d6d6a');box(rb,a0,hh,b0,a1,hh+.5,b0+.25,pc);box(rb,a0,hh,b1-.25,a1,hh+.5,b1,pc);box(rb,a0,hh,b0,a0+.25,hh+.5,b1,pc);box(rb,a1-.25,hh,b0,a1,hh+.5,b1,pc);}}
    if(near){if(H>50&&R()<.8)R();if(mat==='glass')R();}
    if(near&&!kit){// awnings on sides facing road
      const ac=col(pick(awn));const y=3.3;if(w>8)box(rb,x0+1,y,z1,x1-1,y+.35,z1+1.1,ac);if(w>8&&R()<.6)box(rb,x0+1,y,z0-1.1,x1-1,y+.35,z0,col(pick(awn)));
      box(rb,cx-1.1,0,z1-.05,cx+1.1,2.6,z1+.02,col('#1b2a38'));}
  }
  // the three landmark blocks (they sit in the downtown grid's core, roads.js)
    {// the tower
      const T=TOWER,H=T.h;out.towerMeshes=towerFacade(scene,T,mobile);   // the office's curtain wall, solid, all the way down
      box(B.roof,T.x0-.3,H-.01,T.z0-.3,T.x1+.3,H+.3,T.z1+.3,col('#2a2f36'));
      // the street entrance (bronze elevator, lobby doors, glass canopy) is a Blender model: fronts.js tower_front
      nav.block(T.x0-.3,T.z0-.3,T.x1+.3,T.z1+.3,0);out.lots.push({x0:T.x0,z0:T.z0,x1:T.x1,z1:T.z1,h:H});
      // plaza trees and benches
      for(const x of [10,16,34,40])street(B.roof,x,-9,1,col('#4f8a42'));
      out.doors.tower={x:25,z:T.z1+1.8,face:[25,T.z1+3.6]};
      }
    {// MR. BURRUS'S TOWER (owner, 2026-12-17: "give me a penthouse in the city"): a glass tower whose
      // top two floors are his penthouse (homePlans.js PENTHOUSE, built physically on it by interior.js), the street entrance facing
      // south with a glass canopy, a private lobby door and planters
      building(PENT.x0,PENT.z0,PENT.x1,PENT.z1,PENT.h,'glass','box',true);out.kitJobs[out.kitJobs.length-1].noTop=true;
      out.doors.pent={x:PENT.door[0],z:PENT.door[1]+1.6,face:[PENT.door[0],PENT.door[1]+3.4]};
      }
    {// THE STUDIO (owner, 2026-12-13: "the studio is its own building"): content's home, opens the app's
      // Content screen. A glass podium tower like its neighbours, with a pink marquee over a wide glass entrance facing the tower plaza.
      building(-40,-38,-10,-12,46.8,'glass','podium',true);
      // the entrance (doors, posters, marquee, carpet) is a Blender model: fronts.js studio_front; the kit's shop windows stay out of it
      out.kitJobs[out.kitJobs.length-1].front=[-36.4,-13.6];
      for(const x of [-38.5,-11.5])street(B.roof,x,-8,1,col('#4f8a42'));
      out.doors.studio={x:-25,z:-10.6,face:[-25,-7.4]};
      }
  // every other building stands on a lot along a road (lots.js), its front to the street, turned to it on a curve. onLot builds it at
  // the origin with the old builder and moves the new geometry onto the lot (positions, normals), so facades keep their life-size UVs.
  const ALL=()=>[...Object.values(B),...Object.values(FAR),...Object.values(S),shop,flat,lamps,lampHeads];
  function onLot(l,build,keep=()=>true){const all=ALL(),full=all.map(b=>[b.p.length,b.n.length,b.u.length,b.c.length,b.i.length]),jobs=out.kitJobs.length,mark=all.map(b=>b.p.length);const nb=nav.block,nl=out.lots.length;nav.block=()=>{};
    const c=Math.cos(l.yaw),s=Math.sin(l.yaw);XF=(x,z)=>[l.cx+x*c+z*s,l.cz-x*s+z*c];
    try{build();}finally{nav.block=nb;XF=(x,z)=>[x,z];out.lots.length=nl;}
    all.forEach((b,k)=>{for(let i=mark[k];i<b.p.length;i+=3){const x=b.p[i],z=b.p[i+2],nx=b.n[i],nz=b.n[i+2];b.p[i]=l.cx+x*c+z*s;b.p[i+2]=l.cz-x*s+z*c;b.n[i]=nx*c+nz*s;b.n[i+2]=-nx*s+nz*c;}});
    const cs=obbCorners(l),xs=cs.map(q=>q[0]),zs=cs.map(q=>q[1]);const bb={x0:Math.min(...xs),z0:Math.min(...zs),x1:Math.max(...xs),z1:Math.max(...zs)};
    // the four apartment buildings' ground (aptSites.js): what the old lot drew is taken back out, so the rest of the city stays exactly as it was
    if(!keep(bb)){all.forEach((b,k)=>['p','n','u','c','i'].forEach((q,j)=>{b[q].length=full[k][j];}));out.kitJobs.length=jobs;return null;}
    navObb(l,.15);return bb;}
  function navObb(l,pad){nav.turned(l.cx,l.cz,l.w/2+pad,l.d/2+pad,l.yaw);}
  const occ=makeOcc();out.occ=occ;
  for(const [a,b,c,d] of [[6,-44,44,-6],[-44,-44,-6,-6],[56,-94,94,-56]])reserve(occ,a,b,c,d);
  // the public buildings' own lots (venues.js), turned with the street
  for(const l of venueLots(false)){const c=Math.cos(l.yaw),s=Math.sin(l.yaw);for(let a=-l.w/2;a<=l.w/2;a+=.5)for(let b=-l.d/2;b<=l.d/2;b+=.5){const x=l.cx+a*c+b*s,z=l.cz-a*s+b*c;reserve(occ,x-.1,z-.1,x+.1,z+.1);}}
  // the waterfront (south of Bayshore Boulevard) stays open: the promenade, the beach and the marina go there
  for(let x=-200;x<200;x+=1){let zb=1e9;for(const e of net.edges)if(e.name==='Bayshore Boulevard'||e.name==='Ring Road'||(e.name==='Empire Avenue'&&e.a==='R0')){for(const p of e.line.p)if(p[1]>25&&Math.abs(p[0]-x)<1.2)zb=Math.min(zb,p[1]);}if(zb<1e9)reserve(occ,x,zb,x+1,80);}
  const rank={blvd:0,ring:1,ave4:2,ave2:3,res:4};const cityE=net.edges.filter(e=>e.t.style==='city'&&e.line.p[0][0]<ES.box[0]).sort((p,q)=>rank[p.type]-rank[q.type]);
  const skipShore=(e,side)=>e.name==='Bayshore Boulevard'&&side===1;
  const cityLots=frontage(net,occ,cityE,{box:[-199,-199,199,76],widths:[10,26],depths:[11,20],setback:4.5,gap:1.2,clear:1.2,endGap:0,rand:R,skip:skipShore});
  cityLots.push(...frontage(net,occ,cityE,{box:[-199,-199,199,76],widths:[12,26],depths:[12,24],setback:26,gap:1.5,clear:1.2,endGap:0,rand:R,skip:skipShore}));
  // a lot never reaches out over a road that leaves the city (2026-12-24: one stood across the end of College Avenue): its end on the road is cut back
  for(const l of cityLots){const c=Math.cos(l.yaw),s=Math.sin(l.yaw);let a0=-l.w/2,a1=l.w/2;for(const w of WAYS)if(!w.area&&w.kind!=='path')for(const p of w.pts){const dx=p.x-l.cx,dz=p.z-l.cz,a=dx*c-dz*s,b=dx*s+dz*c,r=w.k.hw+w.k.sh+1;if(Math.abs(b)>l.d/2+r||a<a0-r||a>a1+r)continue;if(a>0)a1=Math.min(a1,a-r);else a0=Math.max(a0,a+r);}
    if(a0>-l.w/2||a1<l.w/2){const m=(a0+a1)/2;l.w=Math.max(4,a1-a0);l.cx+=m*c;l.cz-=m*s;}}
  out.cityLots=cityLots;
  for(const l of cityLots){const dd=dc(l.cx,l.cz),sup=supers.some(q=>Math.hypot(q[0]-l.cx,q[1]-l.cz)<34);let H=snap((14+78*Math.exp(-((dd/105)**2)))*(.55+R()*.9)*(sup?1.45:1),3.6);H=clamp(H,10.8,130);
    const mat=H>70||sup?'glass':(R()<.38?'glass':R()<.6?'brick':'concrete');const st=H>55&&R()<.5?'stepped':R()<.2?'lshape':R()<.18&&H>30?'podium':'box';
    const bb=onLot(l,()=>building(-l.w/2,-l.d/2,l.w/2,l.d/2,H,mat,st,true),b=>!onApt(b)&&!onRS(b)&&!onLate(b));if(bb)out.lots.push({...bb,h:H,obb:l});}rsNav(nav,out.lots);dressCity(net,(x,z)=>inWay(x,z,1.2)||Math.hypot(x-25,z+4)<9||Math.hypot(x+25,z+6)<9);rsPosts(nav);
  for(const id of APT_IDS){const A=APTS[id],x0=A.x-AX,x1=A.x+AX,z0=A.z-AZ,z1=A.z+AZ;out.lots.push({x0,z0,x1,z1,h:A.y+8,bare:true,obb:{cx:A.x,cz:A.z,w:x1-x0,d:z1-z0,yaw:0}});nav.block(x0-.2,z0-.2,x1+.2,z1+.2,0);nav.block(x0,z1,A.x+A.door-2.1,z1+1.2,0);nav.block(A.x+A.door+2.1,z1,x1,z1+1.2,0);if(id==='apt_deandre')nav.block(A.x-6.1,z0-2.3,A.x+4.9,z0,0);}
  // the yards between the buildings (downtownPlan.js); kept clear: the plazas' doors, the stands, the roads out
  out.downtown=planDowntown({net,nav,lots:[...out.lots,...venueLots().map(l=>{const c=Math.abs(Math.cos(l.yaw)),s=Math.abs(Math.sin(l.yaw)),w=(l.w*c+l.d*s)/2,d=(l.w*s+l.d*c)/2;return {x0:l.cx-w,x1:l.cx+w,z0:l.cz-d,z1:l.cz+d,h:9,obb:{cx:l.cx,cz:l.cz,w:l.w,d:l.d,yaw:l.yaw}};})],bad:(x,z)=>inWay(x,z,1.2),keep:[[25,-11,6],[25,-6,5],[-25,-8,7],[75,-60,6],[9,-13,3.4],[41.2,-12,3.6],...venueProps().filter(p=>p.x>-200&&p.x<200&&p.z>-200&&p.z<78).map(p=>[p.x,p.z,/car|van|truck|bus/.test(p.model)?3.6:2.4])]});
  // ---------- street lamps (spots from roadmesh.js, on the kerb, arm over the road) ----------
  // drawn by street.js now (Blender cobra-head lamps, tools/city/street.py)

  // ---------- river, banks, bridges ----------
  const wcv=cv(256,256),wg=wcv[1],wr=rng(3);wg.fillStyle='#2f6f93';wg.fillRect(0,0,256,256);for(let i=0;i<260;i++){wg.strokeStyle=`rgba(190,230,255,${.1+wr()*.25})`;wg.lineWidth=1+wr()*2;const x=wr()*256,y=wr()*256;wg.beginPath();wg.moveTo(x,y);wg.lineTo(x+14+wr()*30,y+(wr()-.5)*4);wg.stroke();}
  const wt=CT(wcv[0],8);wt.wrapS=wt.wrapT=THREE.RepeatWrapping;wt.repeat.set(REACH*2/18,5);
  const water=new THREE.Mesh(new THREE.PlaneGeometry(REACH*2,RIVER.z1-RIVER.z0),new THREE.MeshStandardMaterial({map:wt,color:0xbfe0f4,roughness:.12,metalness:.55,envMapIntensity:1.4}));
  water.rotation.x=-Math.PI/2;water.position.set(0,-.02,(RIVER.z0+RIVER.z1)/2);water.name='river-reach';water.userData.areaShared=true;scene.add(water);out.water=wt;out.river=buildRiver(scene,wt,water.material,(x,z)=>wayDist(x,z,null,9)<6);out.highways=buildHighways(scene);   // past the built-up reach it winds (river.js)
  // the quay walls and the water belong to both sides: the suburbs look out on the same river (2026-12-22; from there it was only grass)
  {const Q=new Batch(),stone=col('#cfcabf'),wall=(x0,x1,z)=>{if(x1-x0>.1)sideBox(Q,Q,x0,z,x1,z+.6,-.5,.35,stone,stone,2.4,2.4);};wall(-REACH,REACH,RIVER.z1);
    let x=-REACH;for(const r of out.beach.filter(r=>r.shore)){wall(x,r.x0,RIVER.z0-.6);x=r.x1;}wall(x,REACH,RIVER.z0-.6);
    const q=new THREE.Mesh(Q.geo(),surface('concrete',{envMapIntensity:.3}));q.name='quay';q.receiveShadow=true;q.userData.areaShared=true;scene.add(q);
    const V=new Batch();{let x=-REACH;for(const [a,b] of [...BRIDGES.map(b=>[b.x-b.hw-.1,b.x+b.hw+.1]).sort((p,q)=>p[0]-q[0]),[REACH,REACH]]){fillPolys(V,[[[[x,94.5],[a,94.5],[a,100],[x,100],[x,94.5]]]],.03,4,col('#ffffff'));x=b;}}   // not across the bridges' landings
    const v=new THREE.Mesh(V.geo(),surface('lawn',{color:0xe2ecd2}));v.name='river-verge';v.receiveShadow=true;v.userData.areaFixed='suburbs';scene.add(v);}   // the bank is open where the beach meets the water
  flat.quad([-REACH,-.4,RIVER.z1],[REACH,-.4,RIVER.z1],[REACH,-.4,RIVER.z0],[-REACH,-.4,RIVER.z0],0,1,0,0,0,1,1,col('#1a3a50'));
  nav.block(-200,RIVER.z0-.6,202,RIVER.z1+.6,0);
  nav.block(MARINA.dockX0+.5,MARINA.z0,MARINA.dockX1-.5,RIVER.z0+2.2,1);   // the docks are walkable (marina.js)
  const steel=col('#c7ccd2'),deck=col('#6d6d6a'),paint=col('#d9a441');
  // the bridges themselves are Blender models (bridges.js, tools/city/bridge.py); here only their walkable width (inside the parapets)
  for(const br of BRIDGES){const hw=br.hw-.45;nav.block(br.x-hw,RIVER.z0-.6,br.x+hw,RIVER.z1+.6,1);}
  function roofB(){return B.roof;}
  // ---------- park + playground (west of main road, south bank) ----------
  const P={x0:-92,x1:-14,z0:104,z1:146};   // the suburb's lawn is its grass (a flat green sheet lay in it and flickered)
  const path=col('#d9cdb0');flat.quad([-60,.05,P.z1],[-54,.05,P.z1],[-54,.05,P.z0-6],[-60,.05,P.z0-6],0,1,0,0,0,1,1,path);flat.quad([P.x0,.05,125],[P.x1,.05,125],[P.x1,.05,121],[P.x0,.05,121],0,1,0,0,0,1,1,path);
  for(let i=0;i<34;i++){const x=P.x0+3+R()*(P.x1-P.x0-6),z=P.z0+3+R()*(P.z1-P.z0-6);if(Math.abs(x+57)<5||Math.abs(z-123)<4||(x>-50&&x<-24&&z>108&&z<138))continue;if(Math.hypot(x+75.3,z-109.6)<6||Math.hypot(x+66.3,z-127.6)<5)continue;/* park restroom + food truck (amenities.js) */(R()<.5?leafy:conifer)(B.roof,x,z,.9+R()*.5,col(pick(['#4f8a42','#5b9b4a','#3f7a3a','#6aa650'])));nav.block(x-.5,z-.5,x+.5,z+.5,0);}
  // playground at (-37,123)
  const PX=-37,PZ=123;flat.quad([PX-13,.06,PZ+13],[PX+13,.06,PZ+13],[PX+13,.06,PZ-13],[PX-13,.06,PZ-13],0,1,0,0,0,1,1,col('#c9a25a'));
  const red=col('#d9473a'),blue=col('#3a7bd9'),yel=col('#f2c230'),grn=col('#3aa655'),pg=B.roof;
  // slide
  box(pg,PX-9,0,PZ-8,PX-7.4,3.4,PZ-6.4,yel);box(pg,PX-9.1,3.4,PZ-8.1,PX-7.3,3.6,PZ-6.3,red);beam(pg,[PX-8.2,3.5,PZ-6.4],[PX-8.2,.2,PZ-1.4],1.1,blue);
  for(let k=0;k<5;k++)box(pg,PX-9.4,k*.7,PZ-8,PX-9.2,k*.7+.12,PZ-6.4,col('#555'));
  nav.block(PX-10,PZ-9,PX-7,PZ-.5,0);
  // swing set
  for(const sx of [PX+1,PX+8]){beam(pg,[sx,0,PZ-6],[sx+.8,3.6,PZ-4.6],.22,red);beam(pg,[sx,0,PZ-3.2],[sx+.8,3.6,PZ-4.6],.22,red);}
  beam(pg,[PX+1.8,3.6,PZ-4.6],[PX+8.8,3.6,PZ-4.6],.26,red);for(const sx of [PX+3.4,PX+6.2]){beam(pg,[sx,3.6,PZ-4.6],[sx,.7,PZ-4.4],.04,col('#555'));box(pg,sx-.35,.6,PZ-4.8,sx+.35,.72,PZ-4,blue);}
  nav.block(PX+.5,PZ-6.5,PX+9.5,PZ-2.8,0);
  // seesaw + roundabout + sandbox + benches
  beam(pg,[PX-5,.5,PZ+6],[PX+1,1.4,PZ+6],.3,grn);box(pg,PX-2.3,0,PZ+5.7,PX-1.7,.7,PZ+6.3,col('#555'));
  cyl(pg,PX+6,PZ+7,2,0,.35,12,blue,1,1,1);for(let k=0;k<12;k++){}cyl(pg,PX+6,PZ+7,.2,.35,1.6,6,col('#888'),1,1,1);
  sideBox(pg,pg,PX-12,PZ+2,PX-7,PZ+7,0,.4,col('#e3cd96'),col('#e3cd96'),1e9,1e9);
  for(const [bx,bz] of [[PX-12,PZ-11],[PX,PZ+11],[-58,128],[-58,112]]){box(pg,bx-1.2,.4,bz,bx+1.2,.55,bz+.6,col('#8a5a35'));box(pg,bx-1.2,.4,bz+.5,bx+1.2,1.1,bz+.6,col('#8a5a35'));box(pg,bx-1.1,0,bz+.1,bx-.9,.4,bz+.5,col('#444'));box(pg,bx+.9,0,bz+.1,bx+1.1,.4,bz+.5,col('#444'));}
  nav.block(PX-12,PZ+2,PX-7,PZ+7,0);
  // ---------- suburb houses ----------
  const wallC=['#f2ead8','#e6d3b3','#c9d8e6','#d7c2b0','#b8c9a8','#efe0c8','#e4b9a8','#cfd6dd'],roofC=['#5a3a30','#3d4249','#6b3a2a','#4a4f58'];
  // houses on lots along the residential streets (Palm Crescent, Coral Ridge, Sunset Lane, Westway, Eastway); the park, his house
  // and Dion's house (both fixed, facing Palm Crescent's straight stretch) are kept clear
  reserve(occ,-94,102,-12,148);reserve(occ,52,120,76,146);reserve(occ,50,156,78,182);
  const resE=net.edges.filter(e=>e.type==='res'&&e.name!=='School Lane');
  out.houseLots=frontage(net,occ,resE,{box:[-199,101,199,319],widths:[14,20],depths:[12,16],setback:5,gap:2.5,clear:2,endGap:0,rand:R});
  // the homes themselves (houses.js): a design on each lot, rebuilt when he places or bulldozes one in build mode
  out.homes=new Neighborhood(scene,{lots:out.houseLots,nav,front:5,shadows:SHADOWS,land:(x,z)=>riverDist(x,z)>7&&!onRoad(net,x,z)&&[[1.5,0],[-1.5,0],[0,1.5],[0,-1.5]].every(([a,b])=>!onRoad(net,x+a,z+b))&&nav.free(x,z),own:[{cx:64,cz:129.6,w:19,d:20,yaw:0,own:{design:'farmhouse',seed:HOUSE_SEED[0],back:2.4}},{cx:64,cz:170.4,w:19,d:20,yaw:Math.PI,own:{design:'modern',seed:HOUSE_SEED[1],back:2.4}}]});out.homes.rebuild();
  // Lakeside (2026-12-23): the second row takes the street's own designs, the lakefront its three (tools/homes/lakehomes.py)
  out.lakeHomes=new Neighborhood(scene,{lots:SECOND,nav,front:8,shadows:SHADOWS,area:'lakeside',designs:['colonial','craftsman','farmhouse','ranch','modern'],fixed:lakeHomes()});out.lakeHomes.rebuild();
  for(const l of out.houseLots){const cs=obbCorners(l),xs=cs.map(q=>q[0]),zs=cs.map(q=>q[1]);out.lots.push({x0:Math.min(...xs),z0:Math.min(...zs),x1:Math.max(...xs),z1:Math.max(...zs),h:7,obb:l});
    // garden trees at the front corners of the lot (palms on most, a shade tree on some): they stay whatever is built
    const c=Math.cos(l.yaw),sn=Math.sin(l.yaw);for(const sx of [-1,1]){if(hash(l.cx,l.cz,sx+7)<.35)continue;const a=sx*(l.w/2-.5),b=l.d/2-.8,x=l.cx+a*c+b*sn,z=l.cz-a*sn+b*c;
      if(hash(x,z,11)<.65)plantOne(PALMS,x,z,8+hash(x,z,12)*3);else leafy(B.roof,x,z,.8,col('#4f8a42'));}}
  // the school grounds (2026-12-22): shade trees along School Lane's lawns, behind the elementary, round the field and between the two sites
  {const spots=[];for(let x=-188;x<=192;x+=11)spots.push([x,365]);for(let x=-186;x<=-14;x+=13)spots.push([x,404],[x+6,424],[x,446]);for(const z of [380,398,416,434,450])spots.push([150,z],[166,z+5],[184,z-3]);
   for(let x=-180;x<=190;x+=14)spots.push([x,322],[x+7,336]);
   const V=venueLots(),PR=venueProps(),near=(x,z)=>V.some(l=>{const c=Math.cos(l.yaw),s=Math.sin(l.yaw),a=(x-l.cx)*c-(z-l.cz)*s,b=(x-l.cx)*s+(z-l.cz)*c;return Math.abs(a)<l.w/2+2&&Math.abs(b)<l.d/2+1;})||PR.some(p=>p.model==='ballfield'?Math.abs(x-p.x)<54&&z>p.z-25&&z<p.z+34:Math.hypot(x-p.x,z-p.z)<(p.model==='playground'?15:8));
   for(const [x0,z0] of spots){const x=x0+(hash(x0,z0,21)-.5)*6,z=z0+(hash(x0,z0,22)-.5)*5,h=hash(x0,z0,23);if(h<.25||near(x,z)||[[0,0],[3,0],[-3,0],[0,3],[0,-3]].some(([a,b])=>onRoad(net,x+a,z+b))||out.houseLots.some(l=>Math.hypot(l.cx-x,l.cz-z)<Math.max(l.w,l.d)/2+3))continue;
     (h>.86?conifer:leafy)(B.roof,x,z,.85+hash(x,z,24)*.4,col('#4f8a42'));nav.block(x-.35,z-.35,x+.35,z+.35,0);}}
  // Dion's house: big, gold door, facing his across the street
  {const D=DION_HOUSE;out.doors.dion={x:D.door[0],z:D.door[1],face:[D.door[0],D.door[1]-2.4]};}
  // his house
  out.doors.house={x:HOUSE.door[0],z:HOUSE.door[1],face:[HOUSE.door[0],HOUSE.door[1]+2.4]};
  // distant mixed houses along the main road further south
  // ---------- far skyline & far suburbs ----------
  const clusters=[[540,-760,190],[-1000,200,120],[900,-200,150],[100,-1200,200]];
  const farN=quality<1?.7:1;
  for(let gx=-1500;gx<=1500;gx+=(mobile?58:46)){for(let gz=-1500;gz<=1500;gz+=(mobile?58:46)){let x=gx+(R()-.5)*38,z=gz+(R()-.5)*38;const r=Math.hypot(x,z);
      if(Math.abs(x)<200&&z>-200&&z<475)continue;if(x>-1230&&x<-835&&z>-1270&&z<-350)continue;   // Empire Hills (2026-12-22)
      if(x>-304&&x<-60&&z>-416&&z<-236||x>246&&x<454&&z>62&&z<338||x>250&&x<640&&z>-410&&z<80)continue;   // Eastside, Linwood Courts, Alder Heights
      if(x>-1240&&x<-850&&z>-190&&z<200)continue;   // Westgate
      if(x>-610&&x<-262&&z>-330&&z<-70||x>-850&&x<-500&&z>-150&&z<130)continue;   // the university, the stadium
      if(x>-900&&x<-120&&z>40&&z<460)continue;   // the airport and the river beside it (2026-12-22)
      if((x>850&&x<1290&&z>-10&&z<440)||(x>690&&x<=850&&z>170&&z<340)||inBay(x,z)||(z>340&&z<560&&x>740&&x<1400))continue;   // the port, its railway and the bay (2026-12-23)
      if(z>shoreZ(x)-90||x>-260&&x<960&&z>960)continue;   // the ocean and Empire Beach; its back country is groves (landscape.js GROVES)
      if(x>-1000&&x<-400&&z>380&&z<860)continue;   // Lakeside
      if(x>1020&&x<1640&&z<-990)continue;   // Fort Empire
      if(Math.hypot(x+560,z+435)<300)continue;   // the chapel's hill (2026-12-22)
      if(riverDist(x,z)<34||wayDist(x,z,null,40)<26||(Math.abs(x)<130&&z>-420&&z<-190)||(x>30&&x<290&&z>-490&&z<-180))continue;   // not in the river, on a highway, or in the way out of downtown
      if(R()>.92*farN)continue;
      // the park round downtown (cityPark.js): what fell on its lawns stands further out instead (2026-12-25; a tower on bare grass, across the path)
      if(x>-275&&x<345&&z>-348&&z<34){const at=[[0,-170],[0,-250],[0,-340],[170,0],[230,-90]].map(([a,b])=>[x+a,z+b]).find(([a,b])=>!(a>-275&&a<345&&b>-360&&b<34)&&riverDist(a,b)>34&&wayDist(a,b,null,40)>26&&Math.hypot(a+560,b+435)>300)||[x,z-520];[x,z]=at;}
      (out.far||(out.far=[])).push([x,z]);   // landscape.js keeps its woods off them
      const south=z>60&&z<1400;let H=10+R()*14;let near=0;for(const c of clusters){const d=Math.hypot(x-c[0],z-c[1]);if(d<c[2]*2)near=Math.max(near,Math.exp(-((d/c[2])**2)));}
      H+=near*(70+R()*100)+Math.max(0,1-r/700)*(R()*45);
      if(z>90&&near<.1)H=Math.min(H,16);// south = low rise
      if(z>90&&near<.1&&R()<.6){const w=9+R()*5,d=7+R()*3,wc=col(pick(wallC)).lerp(col('#ffffff'),.35),rc=col(pick(roofC)).lerp(col('#ffffff'),.45);block(S.siding,x-w/2,z-d/2,x+w/2,z+d/2,0,3.4,2.4,wc,{noTop:true});gableW(S.shingles,x-w/2,z-d/2,x+w/2,z+d/2,3.4,2.6,2.5,rc,{endB:S.siding,endTile:2.4,endColor:wc});continue;}
      if(x>-80&&x<80&&z>60&&z<110)continue;
      const w=12+Math.floor(R()*4)*3,d=12+Math.floor(R()*4)*3;const roll=R();const mat=H>50?'glass':roll<.4?'concrete':roll<.7?'brick':'glass';
      building(x-w/2,z-d/2,x+w/2,z+d/2,snap(H,3.6),mat,R()<.2&&H>40?'stepped':'box',false);}}
  // ---------- Midtown (2026-12-22): medical offices and flats round Empire General Hospital, lower than downtown ----------
  // after everything that draws from the shared random numbers, so the rest of the city stays as it was
  {const mr=rng(77),mE=net.edges.filter(e=>e.t.style==='city'&&e.line.p[0][0]<ES.box[0]&&e.line.p[e.line.p.length>>1][0]>40&&e.line.p[e.line.p.length>>1][1]<-214).sort((p,q)=>rank[p.type]-rank[q.type]),box=[62,-438,244,-216];
    const L=frontage(net,occ,mE,{box,widths:[14,26],depths:[12,19],setback:4.6,gap:1.6,clear:1.2,endGap:0,rand:mr});out.midtownLots=L;
    for(const l of L){const H=snap(12+mr()*mr()*34,3.6),q=mr(),mat=q<.4?'brick':q<.72?'concrete':'glass';
      const bb=onLot(l,()=>building(-l.w/2,-l.d/2,l.w/2,l.d/2,H,mat,mr()<.2?'lshape':'box',true));out.lots.push({...bb,h:H,obb:l});}}
  // ---------- ground ----------
  const LVHOLE=[[LVW[0]-20,LVW[1]-20],[LVW[2]+20,LVW[1]-20],[LVW[2]+20,LVW[3]+20],[LVW[0]-20,LVW[3]+20],[LVW[0]-20,LVW[1]-20]];   // latveria.js lays its own land (the river Klyn lies below the plain)
  const gGeo=grassGeometry(net,[CITY_LAND,MIDTOWN_LAND,EAST_LAND,SUBURB_LAND],{holes:[BAY,RIVER_DIG,lakeRing(),oceanRing(),LVHOLE],drape:b=>drapeBatch(b,{maxEdge:3,fine:[-1120,-628,-906,-432,1]})});
  const hillGrass=cutHills(gGeo);const gm=surface('grass',{vertexColors:false,color:0xd8e4c8});const ground=new THREE.Mesh(gGeo,gm.map?gm:new THREE.MeshStandardMaterial({map:(()=>{const t=grassTex();t.repeat.set(1600,1600);return t;})(),color:0xb7c99e,roughness:1}));ground.material.polygonOffset=true;ground.material.polygonOffsetFactor=4;ground.material.polygonOffsetUnits=8; /* floors laid on the grass win the depth tie at any distance */ ground.name='grass-land';ground.position.y=-.06;ground.receiveShadow=true;scene.add(ground);hillGrass.meshes(ground);
  // under the city and the suburbs too, well below: the neighbour's ground isn't drawn from here, and past the hills' gaps it was a pale hole
  {const U=new Batch();fillPolys(U,[[[[-200,-200],[200,-200],[200,77],[-200,77],[-200,-200]]],[[[60,-440],[246,-440],[246,-214],[60,-214],[60,-440]]],[[[290,-366],[594,-366],[594,-128],[290,-128],[290,-366]]],[[[-200,95],[200,95],[200,470],[-200,470],[-200,95]]]],-.55,4,col('#ffffff'));const u=new THREE.Mesh(U.geo(),ground.material);u.name='grass-under';u.userData.areaShared=true;scene.add(u);}
  const at=asphaltTex(),rcv=cv(64,256),rg=rcv[1];rg.fillStyle='#5b5e63';rg.fillRect(0,0,64,256);rg.fillStyle='rgba(255,255,255,.06)';for(let i=0;i<500;i++)rg.fillRect(Math.random()*64,Math.random()*256,2,2);
  rg.fillStyle='#e8c34a';rg.fillRect(30,0,2,256);rg.fillRect(34,0,2,256);rg.fillStyle='#d8d8d8';for(let y=0;y<256;y+=48)rg.fillRect(15,y,2,24),rg.fillRect(47,y,2,24);rg.fillStyle='#bdbdbd';rg.fillRect(0,0,3,256);rg.fillRect(61,0,3,256);
  const rt=CT(rcv[0],8);rt.wrapS=rt.wrapT=THREE.RepeatWrapping;
  // the road's lane paint over a photo of asphalt (owner 2026-12-12, realism): one repeat = 12 m across x 16 m along
  {const src=assetURL('assets/city/surf/asphalt/color.jpg');if(src){rcv[0].width=384;rcv[0].height=512;const img=new Image();itemStart(src);
    track(new Promise(res=>{img.onerror=()=>{itemEnd(src);res();};img.onload=()=>{itemEnd(src);const W=384,H=512,t=128;for(let y=0;y<H;y+=t)for(let x=0;x<W;x+=t)rg.drawImage(img,x,y,t,t);rg.fillStyle='rgba(0,0,0,.12)';rg.fillRect(0,0,W,H);
      rg.fillStyle='rgba(232,195,74,.92)';rg.fillRect(W/2-7,0,5,H);rg.fillRect(W/2+2,0,5,H);rg.fillStyle='rgba(236,236,232,.9)';for(let y=0;y<H;y+=96)rg.fillRect(W/4-3,y,5,48),rg.fillRect(3*W/4-2,y,5,48);
      rg.fillStyle='#a9a69e';rg.fillRect(0,0,6,H);rg.fillRect(W-6,0,6,H);rt.needsUpdate=true;res();};img.src=src;}));}}
  const mk=(b,m,shadow=false,name)=>{if(b.empty)return;const me=new THREE.Mesh(b.geo(),m);me.castShadow=shadow;me.receiveShadow=true;me.name=name||'';if(/^(road|kerb|median|sidewalk|shoulder|s-)/.test(me.name))me.userData.areaSplit=true;   /* one mesh over every area: each area draws its own part */scene.add(me);return me;};
  {const asph=rsRoad();mk(RM.asphalt,asph.map?asph:new THREE.MeshStandardMaterial({map:rt,roughness:1,vertexColors:true}),false,'road-asphalt');
   const paint=wornPaint();mk(RM.paint,paint,false,'road-paint');
   buildRealStreet(RM,mk,scene);buildDowntownGround(scene);mk(RM.land,rsWalk(),false,'city-land');mk(RM.kerb,rsKerb(),false,'kerbs');
   mk(RM.medianTop,surface('lawn',{color:0xe2ecd2}),false,'medians');mk(RM.walk,rsWalk(),false,'sidewalks');mk(RM.shoulder,surface('gravel'),false,'shoulders');
   const sand=buildSand(surface('sand',{envMapIntensity:.2}),{low:mobile});if(sand)scene.add(sand);}
  // East Avenue's east block showed bare stone to the plazas behind it: the same modelled fronts on its other three sides (its front is realStreet.js's own)
  out.kitJobs.push({style:'deco',tiers:[[-13.45,-6.6,13.05,10.45,32.4]],xf:(a,b)=>[118+b,-73-a],noTop:true,noRoof:true,pal:{wall:col('#e2d6c4'),acc:col('#5d4a3a'),trim:col('#f3eee4')}});
  setRoofs(out.kitJobs);
  {[...out.kitJobs,...out.farJobs].forEach((q,i)=>{q.no=i;});const T=towerSkins([...out.kitJobs,...out.farJobs]);const m=new THREE.Mesh(T.geo,T.mat);m.name='tower-skin';m.receiveShadow=true;scene.add(m);
   mk(T.core,new THREE.MeshStandardMaterial({vertexColors:true,roughness:1}),!mobile,'tower-core');mk(T.cap,mats.roof,false,'tower-cap');}
  const SM={paving:surface('paving',{envMapIntensity:.4}),lawn:surface('lawn',{color:0xe2ecd2}),gravel:surface('gravel'),siding:surface('siding'),shingles:surface('shingles')};
  for(const k in SM)mk(S[k],SM[k],!mobile&&k!=='paving'&&k!=='lawn','s-'+k);
  mk(S.trim,mats.roof,!mobile,'s-trim');
  const winGlass=cutaway(new THREE.MeshStandardMaterial({color:0x2a3642,roughness:.08,metalness:.6,emissive:0xffcf8a,emissiveIntensity:0,envMapIntensity:1.3}),{lot:true});mk(S.glass,winGlass,false,'s-glass');
  mk(flat,cutaway(new THREE.MeshStandardMaterial({vertexColors:true,roughness:.95}),{lot:true}),false,'flat');
  for(const k of ['glass','brick','concrete'])mk(B[k],mats[k],!mobile,'near-'+k);mk(B.roof,mats.roof,!mobile,'near-roof');
  for(const k of ['glass','brick','concrete'])mk(FAR[k],mats[k],false,'far-'+k);mk(FAR.roof,mats.roof,false,'far-roof');
  const sm=cutaway(new THREE.MeshStandardMaterial({vertexColors:true,roughness:.08,metalness:.7,emissive:0xd89a50,emissiveIntensity:0,envMapIntensity:1.4}),{lot:true});mk(shop,sm,false,'shop');out.shopMat=sm;out.ground=ground;
  mk(lamps,new THREE.MeshStandardMaterial({vertexColors:true,roughness:.6}));
  const lm=new THREE.MeshStandardMaterial({vertexColors:true,emissive:0xffd98a,emissiveIntensity:0,roughness:.4});mk(lampHeads,lm);out.lampMat=lm;
  out.farTown=scene.children.filter(o=>o.isMesh&&/^(tower-(skin|cap)|near-)/.test(o.name)).concat([].concat(out.towerMeshes||[]).flatMap(o=>{const L=[];if(o&&o.traverse)o.traverse(q=>{if(q.isMesh&&!q.isInstancedMesh)L.push(q);});return L;}));   // horizon.js: the skyline seen from the other areas
  out.winMats=[mats.glass,mats.brick,mats.concrete,winGlass];
  out.airport=buildAirport(scene,out);out.street.lamps.push(...airportLamps());out.westgate=buildWestgate(scene);out.eastside=buildEastside(scene);out.courts=buildCourts(scene);out.alder=buildAlder(scene);out.press=buildPress(scene);out.stadium=buildStadium(scene);out.trail=buildTrail(scene);out.street.lamps.push(...westgateLamps());out.university=buildUniversity(scene);out.hillsHomes=buildHillsHomes(scene);out.street.lamps.push(...universityLamps());out.port=buildPort(scene);out.street.lamps.push(...portLamps());out.lakeside=buildLakeside(scene);out.street.lamps.push(...lakesideLamps());out.fort=buildFort(scene);out.street.lamps.push(...fortLamps());out.latveria=buildLatveriaLand(scene);out.gotham=buildGotham(scene,{low:mobile});out.beachfront=buildBeachfront(scene,{low:mobile});out.street.lamps.push(...beachLamps());out.bay=buildBay(scene,wt,water.material,mats);
  out.edges=buildEdges(scene);
  out.facadeKit=new FacadeKit(scene,out.kitJobs,{shadows:SHADOWS});buildClubSign(scene,SHADOWS);
  return out;}
