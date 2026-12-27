// The modelled fronts and the beach things (tools/city/fronts.py, Blender): The Studio's entrance, Empire Tower's entrance with its
// bronze elevator, the hot dog cart, the taco truck, the public restrooms, and everything that stands on the sand (beach.js). They
// replace the last plain-box props (owner, 2026-12-18). Every model is instanced, full detail within NEAR metres of the camera and its
// LOD beyond; only the area he is in draws. Lit signs, bulbs and neon glow up at night.
import {isDrawn} from './areas.js';
import {gothamItems} from './gothamPlan.js';import {castleItems} from './castle.js';import {wayneItems} from './wayneLot.js';import {chapelItems} from './chapelLot.js';import {marchItems} from './marchesPlan.js';import * as THREE from 'three';
import {even} from './facadeKit.js';
import {roofItems} from './rooftops.js';import {ROOM_GLASS,roomGlass} from './windows.js';
import {FRONTS_GLB} from './frontsCatalog.js';
import {loadParts,unloadParts} from './homeModels.js';
import {SHADOWS} from './quality.js';
import {LAND_Y} from './roadmesh.js';
import {beachItems} from './beach.js';
import {batchReady} from './merge.js';
import {weather} from './weather.js';import {wall,wallPhotos} from './brick.js';
import {riverRocks} from './river.js';
import {realStreetItems} from './realStreet.js';import {downtownItems} from './downtownPlan.js';import {bulbNight} from './downtownGround.js';
import {rsLight,rsNight,rsNear} from './rsLight.js';
import {latveriaItems} from './latveriaTown.js';
import {venueItems,blockTurned} from './venueSites.js';
import {airportItems,apronView} from './airportPlan.js';import {trailItems} from './trailPlan.js';import {courtsItems} from './courtsPlan.js';import {alderItems} from './alderPlan.js';import {modItems} from './modPlan.js';import {pressItems} from './pressPlan.js';import {stadiumItems} from './stadiumPlan.js';import {festItems} from './festPlan.js';import {westgateItems} from './westgatePlan.js';import {eastsideItems} from './eastsidePlan.js';import {universityItems} from './universityPlan.js';import {hillsItems} from './hillsLayout.js';import {aroundItems} from './hillsAround.js';import {lakeRocks} from './lake.js';import {portItems} from './portPlan.js';import {lakeItems} from './lakePlan.js';import {fortItems} from './fortPlan.js';import {bayRocks} from './bay.js';import {aptItems} from './aptSites.js';import {beachItems as oceanItems} from './beachPlan.js';
// Latveria's city: 390 houses, so the full model is for the street he is in, the plain one for the streets round it, and past IMP metres the wrapped picture of
// it (tools/city/far_views.py, about 400 triangles) (2026-12-23)
const IMP=88;
// everywhere else the third one is a plain copy with a tenth of the shapes (bake-tiny.mjs), from 160 m past its own walls
const CLOSE={dt_bed:44,dt_beds:44,dt_bowl:30,dt_cafe:40,dt_kiosk:60,dt_water:70,rs_planter:46};   // small things whose light copy holds up nearer than that
const third=id=>{const g=FRONTS_GLB[id];return CLOSE[id]?CLOSE[id]: g.tiny?160+Math.max(g.size[0],g.size[2])/2:IMP;};
const GIVE_UP=6000,NEAR=60,GROUND={es_sofa:24,es_mattress:24,es_shoes:22,gt_bags:22,es_pole:36,es_garden:26,es_stoop:26,es_dumpster:26,es_shelter:40,es_sale:34,es_yard_a:30,es_yard_b:30,es_yard_c:30,es_yard_d:30,es_yard_e:30,dt_fountain:60,dt_bed:18,dt_beds:16,dt_grate:16,dt_cafe:20,dt_parasol:26,dt_water:46,dt_bowl:14,dt_kiosk:34,dt_post:22,ct_a:70,ct_b:70,ch_body:75,ch_roof:75,ch_pew:16,ch_altar:24,ch_pulpit:22,ch_lectern:18,ch_font:18,ch_organ:24,ch_corona:24,ch_candlestand:16,ch_rail:18,ch_lychgate:44,ch_board:24,ch_wall:30,ch_grave_a:24,ch_grave_b:24,ch_grave_c:24,ch_grave_d:24,ch_bench:22,rs_east:75,rs_west:70,rs_planter:16,rs_lamp:40,rs_scooter:30,rs_litter:26,rs_hydrant:26,rs_ubox:26,rs_manhole:26,rs_bin:26,ap_ara_top:92,ap_koby_top:80,ap_aisha_top:76,ap_deandre_top:70,wy_west:95,wy_east:95,wy_porch:95,wy_back:90,wy_tower:110,wy_turret:100,wy_stack:80,wy_fountain:60,wy_gate:70,wy_wall:50,wy_terrace:50,wy_terrace_mid:50,wy_hedge:30,wy_cone:34,wy_urn:34,wy_lamp:40,wy_stag:44,wy_graves:44,lat_timber:34,lat_timber_b:34,lat_baroque:34,lat_arcade:36,lat_tavern:34,lat_oriel:34,lat_corner:36,lat_step:34,lat_bakery:34,lat_wall:36,lat_walltower:42,lat_gate:50,lat_bridge:55,lat_colossus:95,lat_ministry:58,lat_opera:58,lat_barracks:46,lat_watermill:46,lat_fence:26,lat_hayrick:34,lat_windmill:50,lat_farm:44,lat_barn:44,lat_chapel:46,lat_cathedral:58,lat_lamp:34,lat_stall:36,lat_stall_b:36,lat_cart:34,lat_barrels:30,lat_brazier:46,gt_a:46,gt_b:46,gt_c:46,gt_d:46,gt_e:46,gt_f:46,gt_g:46,gt_h:46,gt_cathedral:62,gt_cityhall:58,gt_police:55,gt_wayne:70,gt_clock:62,gt_orpheum:52,gt_cage:52,gt_glass:55,gt_chem:62,gt_vats:55,gt_icehouse:45,gt_shed:42,gt_asylum:75,gt_isle:75,gt_asygate:40,gt_cause:40,gt_fun_gate:45,gt_fun_house:45,gt_fun_coaster:60,gt_carousel:40,gt_fun_wheel:50,gt_fun_tent:40,gt_fun_stall:30,gt_el:40,gt_elstation:48,gt_train:44,gt_crane:55,gt_freighter:65,gt_tug:40,gt_statue:36,gt_lamp:24,gt_hydrant:16,gt_newsbox:18,gt_phone:22,gt_bin:16,gt_stack:20,gt_dumpster:20,gt_crates:20,gt_drums:20,gt_alleylamp:22,gt_bollard:18,gt_bench:18,dune_grass:26,beach_wrack:26,uni_lamp:30,dion_house:80,jackie_house:70,club_house:80,club_loggia:70,club_porch:60,club_terrace:60,club_table:22,club_tennis:50,jackie_deck1:60,jackie_deck2:60,jackie_terrace:60,jackie_garage:50,jackie_gate:50,jackie_pond:34,jackie_planter:22,steph_house:70,steph_deck1:60,steph_deck2:60,steph_gate:50,steph_jetty:50,steph_kennel:30,money_tree:17,dion_court:80,dion_terrace:80,dion_gate:60,dion_garage:60,lat_well:30,lat_fountain:40,lat_statue:45,lat_rock:34,lat_rock_b:34,rwylight:20,taxilight:20,bagtrain:26,fueltruck:40,apronmast:36,windsock:40,papi:30,terminal:95,hangar:80,airliner:75,airliner_b:75,con40:34,con40_b:34,con40_c:34,con40_r:34,con20:34,sts:85,sts_trolley:50,spreader:40,rtg:60,cship:95,factory:85,warehouse:80,powerplant:85,cooltower:80,dockhall:60,scrap_a:42,scrap_b:36,bales:30,fender:22,bollard:22,chassis:36,bufferstop:26,substation:50,watertower:55};   // the small ground things drop to their LOD sooner
// ...and past FAR_MAX they aren't drawn at all: a clump of dune grass 160 m off is a pixel or two on the sand, yet every clump on the
// whole beach was drawn (247,000 triangles from the street, 2026-12-21, the lag work)
const FAR_MAX={es_sofa:100,es_mattress:100,es_shoes:70,es_garden:110,es_stoop:95,es_dumpster:110,es_sale:120,es_ghost_a:170,es_ghost_b:170,es_yard_a:120,es_yard_b:120,es_yard_c:120,es_yard_d:120,es_yard_e:120,dt_grate:46,dt_bowl:90,dt_cafe:100,dt_post:90,ch_pew:70,ch_altar:80,ch_pulpit:70,ch_lectern:60,ch_font:60,ch_organ:70,ch_corona:80,ch_candlestand:50,ch_rail:60,ch_board:110,ch_bench:90,ch_grave_a:120,ch_grave_b:120,ch_grave_c:120,ch_grave_d:120,rs_litter:60,rs_scooter:110,rs_hydrant:90,rs_ubox:100,rs_manhole:70,rs_bin:80,lat_barrels:70,lat_cart:90,lat_stall:130,lat_stall_b:130,lat_well:110,lat_lamp:150,lat_bench:80,lat_cross:90,lat_grave:70,lat_hayrick:170,lat_fence:120,lat_trough:80,lat_sheaf:120,gt_hydrant:70,gt_newsbox:80,gt_bin:60,gt_stack:80,gt_dumpster:70,gt_crates:80,gt_drums:80,gt_bags:60,gt_alleylamp:80,gt_bollard:90,gt_bench:80,dune_grass:160,beach_wrack:120};
// house fronts washed by street light and floodlights after dark: name of the paint → [how strong, colour of the light]. The paint's own photo carries it
export const WASH=n=>/^es_curtain_(a|b|lace|blind)$/.test(n)?[/_[ab]$/.test(n)?5:2.1,'#ffd6a0']:n==='brushed_gold'?[.09,'#dcecae']:n==='ap_bronze'?[.13,'#e6dca6']:/^bd_(white|pink|mint|sky|butter|peach|lilac|coral|aqua|sand)$/.test(n)?[.20,'#ffd9b0']:/^wy_(stone|dressed)/.test(n)?[.022,'#c9d2e6']:/^cd_wall/.test(n)?[.085,'#8fe6b4']:/^cd_(copper|coping)/.test(n)?[.06,'#a6e8c0']:null;
// real stone is not flat paint (owner's photo, 2026-12-26): pits, tool marks and swellings that the lamps rake across, worked out from the place in the
// world so no two blocks match, with dust in the hollows and rain below the ledges. Fades out where it would be smaller than a dot
const ROUGH=/^(ap_limestone|ap_limestone_dark|ap_brick|ap_brick_dark|rs_wall_(cast|col|pale)|ch_stone)$/;
export function rough(m,k=1){if(m.userData.rough||!ROUGH.test(m.name))return m;m.userData.rough=1;const old=m.onBeforeCompile,key=m.customProgramCacheKey?m.customProgramCacheKey():'';if(/brick/.test(m.name))k*=.5;
  m.onBeforeCompile=(s,r)=>{old.call(m,s,r);if(!/varying vec3 vWP/.test(s.fragmentShader))return;
    s.fragmentShader=s.fragmentShader.replace('#include <common>',`#include <common>
float roH(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
float roN(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(roH(i),roH(i+vec3(1,0,0)),f.x),mix(roH(i+vec3(0,1,0)),roH(i+vec3(1,1,0)),f.x),f.y),mix(mix(roH(i+vec3(0,0,1)),roH(i+vec3(1,0,1)),f.x),mix(roH(i+vec3(0,1,1)),roH(i+vec3(1,1,1)),f.x),f.y),f.z);}
float roA=0.,roB=0.,roF=0.;`)
     .replace('#include <map_fragment>',`#include <map_fragment>
{float px=length(fwidth(vWP));roF=1.-smoothstep(.02,.11,px);roA=roN(vWP*7.);if(roF>.01){float a=roN(vWP*26.),b=roN(vWP*71.);roB=(roA*.030+a*.014+smoothstep(.62,.80,b)*-.008)*roF;diffuseColor.rgb*=mix(1.,(.80+.34*a)*(1.-.30*smoothstep(.66,.84,b)),roF*${(.8*k).toFixed(2)});}
float run=roN(vec3(vWP.x*1.6,vWP.y*.14,vWP.z*1.6));diffuseColor.rgb*=(1.-.34*smoothstep(.50,.82,run))*(.84+.30*roN(vWP*.7));}`)
     .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
if(roF>.01){vec3 sx=dFdx(vViewPosition),sy=dFdy(vViewPosition);vec3 r1=cross(sy,normal),r2=cross(normal,sx);float dt=dot(sx,r1);vec3 gr=sign(dt)*(dFdx(roB)*r1+dFdy(roB)*r2);vec3 nn=abs(dt)*normal+gr*${(1.5*k).toFixed(2)};if(dot(nn,nn)>1e-20)normal=normalize(nn);}`);};
  m.customProgramCacheKey=()=>key+'ro'+k;m.needsUpdate=true;return m;}
// stone that reads blue under the open sky (its photo is a neutral grey): warmed to the limestone it is meant to be
// the clubs' and the label's stone was one stained photo blown up over a whole wall: evened out on copies of their own (East Avenue keeps its look)
const STONE={rs_wall_cast:1.22,rs_wall_col:1.18,rs_wall_pale:1.12},OWN=new Map();
function ownStone(m){let c=OWN.get(m);if(!c){c=m.clone();c.onBeforeCompile=m.onBeforeCompile;const k=m.customProgramCacheKey;c.customProgramCacheKey=()=>k.call(m)+'nt';even(c,STONE[m.name],.3);OWN.set(m,c);}return c;}
export const TONE={ap_limestone_dark:'#f3e2c4',ap_brick:'#b6c8bc',ap_brick_dark:'#c2cac4',ch_stone:'#ffe3bd',ch_flags:'#ffeed6',hill_curtain:'#9c8f80'};
export const GLOW={es_sign_red:[.12,1.5],es_sign_yellow:[.14,1.5],es_sign_white:[.1,1.35],es_sign_blue:[.12,1.5],es_sign_green:[.12,1.4],ap_show:[.05,.85],crown_board:[.12,.62],neon_rose:[.9,3.0],neon_gold:[.9,2.8],lit_bulb:[.5,2.8],ch_stained:[.95,-.7],ch_stained_out:[.10,1.15],rs_roomlit:[.02,1.15],rs_lampglass:[.12,3.2],rs_shoplight:[.9,2.6],rs_spot:[.1,3.2],rs_letters:[.15,1.8],rs_red:[.3,1.6],ap_lit:[.02,1.4],gt_lit:[.9,.5],gt_lit_cool:[.8,.4],gt_dim:[.25,.25],gt_neon_red:[3.4,0],gt_neon_green:[3,0],gt_neon_blue:[3.2,0],gt_neon_amber:[3,0],gt_lamp:[3.2,.6],gt_rose:[.8,.3],gt_rose_blue:[.8,.3],gt_rose_amber:[.9,.3],gt_clockface:[1.1,.4],gt_toxic:[2,.4],gt_red_lamp:[4,0],gt_searchlight:[4,0],mr_fire:[2.2,3.4],mr_coal:[1.2,2.2],cd_fire:[.6,3.4],cd_coal:[.6,2.6],cd_ghost:[.6,3.2],neon_teal:[.7,3.1],neon_amber:[.7,3],neon_violet:[.7,3.1],hill_room:[.05,.85],hill_room_dark:[.02,.4],wy_glass_lit:[.05,.62],wy_lantern:[.5,2.4],wy_sign:[.10,1.15],warm_light:[.5,2.2],marquee_bulb:[.5,2.6],neon_pink:[.75,3.2],warm_lightbox:[.55,1.5],neon_blue_globe:[.35,2.8],lat_window:[.05,1.25],uni_window_lit:[.05,1.25],uni_pane_dim:[.02,.12],warm_dial:[.35,1.5],lat_stained:[.12,1.1],lat_stained_gold:[.12,1.2],lat_flame:[.45,3.4],field_white:[.4,3.4],field_blue:[.3,3.2],field_red:[.7,3],neon_red_tail:[.8,3],neon_green_nav:[.8,3],term_glass_lit:[.02,.7],sign_gold_lit:[.03,1.5]};
const PAINT=/^(lat_(lime|ochre|rose|sage|far_lat_\w+)|port_box|es_brick_back)$/,white=new THREE.Color(1,1,1),paint=new THREE.Color();   // stucco: one model, each house its own colour (it.tint)
// the buildings' fronts and the stands: where each stands, the way it faces, and (amenities.js) the plain rectangle he can't walk through
export const STANDS={
  restroom:{id:'restroom',x:9,z:-14.3,w:3.4,d:2.7,use:'restroom',label:'Public restroom',sign:'🚻 RESTROOM'},
  food:{id:'food_cart',x:41.2,z:-13.6,w:3.2,d:1.5,use:'food',label:'Hot dog cart',sign:'🌭 FOOD'},
  restroom_park:{id:'restroom_park',x:-75.3,z:109.2,w:5.6,d:3.5,use:'restroom',label:'Park restroom',sign:'🚻 RESTROOM'},
  truck:{id:'food_truck',x:-64.4,z:127.2,w:5.8,d:2.2,use:'food',label:'Taco truck',sign:'🌮 FOOD'}};
// Empire Hills' gatehouse and its arm (world.js sets where, on the road): the booth and the name wall block walking (blocks, rotated
// footprint boxes in the model's own coordinates); the arm is hinged at BOOM_PIVOT (tools/city/fronts.py) and lifts in tick()
let GATE=null;export function setGate(g){GATE=g;}
const BOOM_PIVOT=[-1.9,.9,-.3];   // Blender (x, y, z) = (-2.45+.55, .3, .9) → three (x, z, -y)
const GATE_BLOCKS=[[-4.5,0,1.7,1.45],[3,2.05,.5,.5],[-3,2.05,.5,.5],[8.36,4.55,.45,.45],[7.50,3.69,.45,.45],[6.50,2.99,.45,.45],[5.39,2.47,.45,.45],[4.22,2.16,.45,.45]];   // [x, z, half-width, half-depth] local: booth, piers, the name wall
export function frontItems(){const out=[{id:'studio_front',x:-25,y:LAND_Y-.02,z:-11.62,yaw:0},{id:'tower_front',x:25,y:LAND_Y-.02,z:-16.9,yaw:0},
    // his own tower (world.js PENT) had no entrance at all, only glass, so there was no door to see or tap (owner, 2026-12-19: "i cant
    // get into my house"): the same bronze elevator portal, lobby doors and glass canopy, on its south face at PENT.door
    {id:'tower_front',x:75,y:LAND_Y-.02,z:-63.9,yaw:0,noSign:true}];
  for(const s of Object.values(STANDS))out.push({id:s.id,x:s.x,y:s.z<90?LAND_Y-.01:0,z:s.z,yaw:0});
  if(GATE){out.push({id:'gatehouse',x:GATE.x,y:GATE.y,z:GATE.z,yaw:GATE.yaw,gate:true});
    out.push({id:'gate_boom',x:GATE.x,y:GATE.y,z:GATE.z,yaw:GATE.yaw,pivot:BOOM_PIVOT,lift:0,boom:true});}
  return out;}
// noSign: the copy on his own tower leaves out the canopy's EMPIRE TOWER letters (that name is the office's tower). The letters are the
// only gold / warm-light triangles above the canopy line (tools/city/fronts.py: canopy at 4.55 m, letters stand on its beam), so
// those two materials get a second instanced mesh, without them, for such copies.
const SIGN_MATS=new Set(['brushed_gold','warm_light']),SIGN_Y=4.62;
function withoutSign(geo,local){const pos=geo.attributes.position,idx=geo.index,v=new THREE.Vector3(),n=idx?idx.count:pos.count,keep=[];
  const y=i=>v.fromBufferAttribute(pos,i).applyMatrix4(local).y;
  for(let t=0;t<n;t+=3){const a=idx?idx.getX(t):t,b=idx?idx.getX(t+1):t+1,c=idx?idx.getX(t+2):t+2;if(Math.min(y(a),y(b),y(c))>SIGN_Y)continue;keep.push(a,b,c);}
  const g=geo.clone();g.setIndex(keep);return g;}
export class FrontsKit{
  constructor(scene,{areaOf=null,nav=null}={}){this.group=new THREE.Group();this.group.name='fronts';this.group.userData.areaShared=true;scene.add(this.group);
    this.areaOf=areaOf;this.area=null;this.items={};this.models={};this.cam=null;this.dirty=true;this.redo=new Set();this.wait=new Set();this.line=null;this.glow=new Map();this.k=0;
    for(const it of [...frontItems(),...beachItems(),...realStreetItems(),...downtownItems(),...roofItems(),...latveriaItems(),...castleItems(),...wayneItems(),...chapelItems(),...marchItems(),...riverRocks(),...venueItems(),...aptItems(),...airportItems(),...westgateItems(),...eastsideItems(),...trailItems(),...courtsItems(),...alderItems(),...modItems(),...pressItems(),...stadiumItems(),...festItems(),...universityItems(),...portItems(),...lakeItems(),...fortItems(),...oceanItems(),...gothamItems(),...bayRocks(),...hillsItems(),...aroundItems(),...lakeRocks(),...apronView(2700,2000)]){if(!FRONTS_GLB[it.id])continue;(this.items[it.id]||(this.items[it.id]=[])).push(it);
      if(nav&&it.gate){const c=Math.cos(it.yaw),sn=Math.sin(it.yaw);for(const [lx,lz,hw,hd] of GATE_BLOCKS){nav.turned(it.x+lx*c+lz*sn,it.z-lx*sn+lz*c,hw,hd,it.yaw);}}
      if(nav&&it.obb)blockTurned(nav,it);
      if(nav&&it.block)nav.turned(it.x,it.z,it.block[0],it.block[1],it.yaw);}
    for(const id of Object.keys(this.items))this.models[id]={near:null,far:null,imp:null};
    this.M=new THREE.Matrix4();this.E=new THREE.Euler();this.T2=new THREE.Matrix4();this.R2=new THREE.Matrix4();this.Q=new THREE.Quaternion();this.P=new THREE.Vector3();this.S=new THREE.Vector3();this.O=new THREE.Matrix4();this.T=new THREE.Matrix4();}
  counts(){const o={};for(const [k,v] of Object.entries(this.items))o[k]=v.length;return o;}
  view(x,z){rsNear(x,z);if(!this.cam||Math.hypot(x-this.cam[0],z-this.cam[1])>5){this.cam=[x,z];this.moved=true;}}
  setArea(a){{this.area=a;this.dirty=true;this.drop();}}
  // models that stand nowhere in the area he is in now leave memory (owner's tablet, 2026-12-24: every area he had walked through stayed loaded); they load again when he goes back
  drop(){const u=(id,k)=>FRONTS_GLB[id][k==='near'?'url':k==='imp'?'imp':'lod'],here=it=>it.area?isDrawn(it.area):it.always?this.area!=='latveria':!this.areaOf||isDrawn(this.areaOf(it.x,it.z));if(!this.area)return;
    for(const [id,list] of Object.entries(this.items)){const d=this.models[id];if(!d.near&&!d.far&&!d.imp||list.some(here))continue;
      for(const k of ['near','far','imp']){if(!d[k])continue;for(const m of d[k])for(const x of [m,m.userData.alt])if(x){x.count=0;x.visible=false;x.removeFromParent();x.dispose();}d[k]=null;d[k+'P']=null;for(const e of d[k+'W']||[])e.release();d[k+'W']=null;unloadParts(u(id,k));this.dropped=(this.dropped||0)+1;}
      d.nearOk=d.impOk=d.farOk=false;d.nearT=d.farT=d.impT=0;}}
  build(id,kind){const d=this.models[id],gl=FRONTS_GLB[id];if(!d||!gl||d[kind+'P']||kind==='imp'&&!gl.imp)return;const photo=kind==='imp'&&!gl.tiny;const cap=this.items[id].length;
    d[kind+'P']=loadParts(kind==='near'?gl.url:kind==='imp'?gl.imp:gl.lod).then(parts=>{if(kind!=='imp'||!photo){parts=parts.map(p=>{const w=wall(p.mat);return w===p.mat?p:{...p,mat:w};});const W=wallPhotos(parts);for(const e of W)e.acquire();d[kind+'W']=W;}d[kind]=parts.map(p=>{if(/^es_/.test(id)&&!GROUND[id]&&p.mat.name==='cart_cream')p.mat.name='es_curtain_blind';const n=p.mat.name;if(ROOM_GLASS[n]!=null&&!photo)p={...p,mat:roomGlass(n)};if(/^nt_/.test(id)&&STONE[n]&&p.mat.map)p={...p,mat:ownStone(p.mat)};const G=ROOM_GLASS[n]!=null&&!photo?null:GLOW[n]||(/^lat_far_/.test(n)?[0,1.5]:null),thin=/^(dune_blade|seaweed|shell)/.test(n);if(ROOM_GLASS[n]==null)weather(p.mat);if(TONE[n]&&!p.mat.userData.tone){p.mat.userData.tone=1;p.mat.color.multiply(new THREE.Color(TONE[n]));}if(/^(rs|ct)_/.test(id)&&!GLOW[n])rsLight(p.mat);if(kind==='near')rough(p.mat);
        if(G&&!this.glow.has(p.mat)){this.glow.set(p.mat,G);this.night(this.k);}
        {const w=WASH(n);if(w&&!this.glow.has(p.mat)){p.mat.emissive=new THREE.Color(w[1]);if(p.mat.map)p.mat.emissiveMap=p.mat.map;else p.mat.emissive.multiply(p.mat.color);p.mat.needsUpdate=true;this.glow.set(p.mat,[0,w[0]]);this.night(this.k);}}
        if(n==='rs_glass'){p.mat.transparent=true;p.mat.opacity=.2;p.mat.depthWrite=false;p.mat.envMapIntensity=1.6;}if(n==='clear_pane'){p.mat.transparent=true;p.mat.opacity=.28;p.mat.depthWrite=false;p.mat.envMapIntensity=.4;}if(n==='hill_curtain')p.mat.envMapIntensity=.3;   // a curtain hangs in a room, not under the open sky; and clear glass shows what is behind it, not a sheet of blue
        if(n==='hill_water'||n==='hill_fall'){p.mat.transparent=true;p.mat.opacity=n==='hill_water'?.66:.42;p.mat.depthWrite=false;p.mat.side=THREE.DoubleSide;}
        if(/canvas_|dune_blade|leaf|petal|frond/.test(n)&&p.mat.side!==THREE.DoubleSide){p.mat.side=THREE.DoubleSide;p.mat.needsUpdate=true;}   // a leaf is seen from both sides
        const m=new THREE.InstancedMesh(p.geo,p.mat,cap);m.count=0;m.castShadow=SHADOWS&&!GLOW[n]&&n!=='clear_pane'&&n!=='rs_glass'&&!/^hill_(water|fall)/.test(n)&&!(thin&&kind!=='near');m.receiveShadow=true;m.frustumCulled=false;
        if(PAINT.test(n)&&this.items[id].some(it=>it.tint))m.setColorAt(0,white);
        m.userData.local=p.local;m.name=`front-${id}-${kind}-${n}`;this.group.add(m);
        if(SIGN_MATS.has(n)&&this.items[id].some(it=>it.noSign)){const a=new THREE.InstancedMesh(withoutSign(p.geo,p.local),p.mat,cap);a.count=0;a.castShadow=m.castShadow;a.receiveShadow=true;a.frustumCulled=false;
          a.userData.local=p.local;a.name=m.name+'-nosign';this.group.add(a);m.userData.alt=a;}
        return m;});this.redo.add(id);})
      .catch(e=>{d[kind+'P']=null;console.warn('front model',id,kind,e&&e.message);});}
  // a piece that hasn't moved keeps its place worked out (all of the city's, again on every change, was a good part of a picture; 2026-12-27)
  matrixOf(id,it){const k=it._fk;if(k&&k.id===id&&k.x===it.x&&k.y===it.y&&k.z===it.z&&k.yaw===it.yaw&&k.s===it.s&&k.sx===it.sx&&k.lift===it.lift&&k.pitch===it.pitch&&k.roll===it.roll)return k.M;
    const M=this.matrixNew(id,it);if(it.q)return M;const n=k||(it._fk={M:new THREE.Matrix4()});n.id=id;n.x=it.x;n.y=it.y;n.z=it.z;n.yaw=it.yaw;n.s=it.s;n.sx=it.sx;n.lift=it.lift;n.pitch=it.pitch;n.roll=it.roll;n.v=(n.v||0)+1;return n.M.copy(M);}
  matrixNew(id,it){const a=FRONTS_GLB[id].anchors.origin||[0,0,0];this.O.makeTranslation(-a[0],-a[1],-a[2]);const s=it.s||1;
    if(it.q)this.Q.copy(it.q);else if(it.pitch||it.roll)this.Q.setFromEuler(this.E.set(-(it.pitch||0),it.yaw,it.roll||0,'YXZ'));else this.Q.setFromAxisAngle(this.P.set(0,1,0),it.yaw);this.M.compose(this.P.set(it.x,it.y,it.z),this.Q,this.S.set(s*(it.sx||1),s,s));
    if(it.pivot)this.M.multiply(this.T2.makeTranslation(it.pivot[0],it.pivot[1],it.pivot[2])).multiply(this.R2.makeRotationZ(it.lift||0));
    return this.M.multiply(this.O);}
  // everything asked for round him is loaded and on screen (the loading screen waits on it: he used to land in an empty field, 2026-12-23)
  async settled(x,z){this.cam=[x,z];this.dirty=true;this.update();let n=-1;const t0=performance.now();const L=()=>Object.values(this.models).flatMap(d=>[d.nearP,d.farP,d.impP]).filter(Boolean);
    while(L().length!==n){n=L().length;await Promise.all(L());this.update();}
    // and past its shader build: only what will be seen from here is waited for (a piece nobody sees is never sent to the graphics chip, so it never said it was ready, and every trip
    // waited its full half minute; 2026-12-27)
    while((this.dirty||this.redo.size||this.wait.size)&&performance.now()-t0<20000){await new Promise(r=>setTimeout(r,60));this.update();}}
  // the gate arm lifts (to 85°, about 1.4 s) while a car or he is within 22 m of the gate on its road, and drops again after
  gateTick(dt,pts){for(const it of this.items.gate_boom||[]){let near=false;for(const p of pts){if(Math.hypot(p.x-it.x,p.z-it.z)<22){near=true;break;}}
      const want=near?1.48:0,l=it.lift||0;if(Math.abs(want-l)>1e-3){it.lift=l+Math.sign(want-l)*Math.min(Math.abs(want-l),dt*1.1);this.redo.add('gate_boom');}}}
  // is a batch of pieces ready to be shown? One that never says so is shown after GIVE_UP seconds
  isOk(id,d,k){if(!d[k])return false;if(d[k+'Ok'])return true;const now=performance.now();if(batchReady(d[k])||now-(d[k+'T']||(d[k+'T']=now))>GIVE_UP)return d[k+'Ok']=true;this.wait.add(id);return false;}
  // Something changed (dirty): all of it at once. He moved (moved): a millisecond and a half of it a picture, till it has been through. Something loaded or became ready (redo, wait): only that.
  // Going through every piece in the city, every picture, was what one batch that never got ready used to cost (2026-12-27, "i dont want to lag at all")
  update(){if(this.dirty){this.dirty=this.moved=false;this.line=null;this.redo.clear();this.wait.clear();for(const id of Object.keys(this.items))this.one(id);return;}
    if(this.wait.size)for(const id of [...this.wait]){const d=this.models[id];let left=0;for(const k of ['near','far','imp'])if(d[k]&&!d[k+'Ok']){if(batchReady(d[k])||performance.now()-d[k+'T']>GIVE_UP){left=0;this.redo.add(id);break;}left++;}if(!left)this.wait.delete(id);}
    if(this.redo.size){const L=[...this.redo];this.redo.clear();for(const id of L)this.one(id);}
    if(this.moved&&!this.line){this.moved=false;this.line=Object.keys(this.items);this.at=0;}
    if(this.line){const t0=performance.now();while(this.at<this.line.length){this.one(this.line[this.at++]);if(performance.now()-t0>1.5)break;}if(this.at>=this.line.length)this.line=null;}}
  // these pieces moved, came or went: only their own kinds are gone over again. (`dirty` = everything: a plane taking off used to have all 8,500 pieces in the country looked at on every picture; 2026-12-27)
  touch(L){for(const it of L)if(it)this.redo.add(it.id);}
  // whose ground a piece stands on: asked once, it stays where it was put
  whose(it){const k=it._own;if(k&&k.x===it.x&&k.z===it.z)return k.a;const a=this.areaOf(it.x,it.z);it._own={x:it.x,z:it.z,a};return a;}
  one(id){const cam=this.cam,list=this.items[id],d=this.models[id],R=GROUND[id]||NEAR;{
      const vis=list.filter(it=>it.hidden?false:it.area?!this.area||isDrawn(it.area):it.always?this.area!=='latveria'&&Math.hypot(it.x-(cam?cam[0]:0),it.z-(cam?cam[1]:0))<340:!this.areaOf||!this.area||isDrawn(this.whose(it)));const dc=it=>cam?Math.hypot(it.x-cam[0],it.z-cam[1]):0,hasImp=!!FRONTS_GLB[id].imp,IM=hasImp?third(id):0,isImp=it=>hasImp&&dc(it)>IM;if(vis.some(it=>!isImp(it)))this.build(id,'far');if(vis.some(isImp))this.build(id,'imp');
      const isNear=it=>cam&&Math.hypot(it.x-cam[0],it.z-cam[1])<R,near=vis.filter(isNear);if(near.length)this.build(id,'near');
      const fm=FAR_MAX[id],inFar=it=>!fm||!cam||Math.hypot(it.x-cam[0],it.z-cam[1])<fm;
      const ok=this.isOk(id,d,'near'),io=this.isOk(id,d,'imp'),fo=this.isOk(id,d,'far');/* a house comes up whole: each piece used to show as its own shader was done, windows in the air with no walls (2026-12-27) */const rest=(ok?vis.filter(it=>!isNear(it)):vis).filter(inFar),sets={near:ok?near:[],far:!fo?[]:hasImp?rest.filter(it=>!isImp(it)||!io):rest,imp:hasImp?rest.filter(it=>isImp(it)||!fo):[]};
      for(const kind of ['near','far','imp']){const ms=d[kind];if(!ms)continue;const L=sets[kind];
        for(const m0 of ms){const A=m0.userData.alt;for(const [m,Lm] of A?[[m0,L.filter(it=>!it.noSign)],[A,L.filter(it=>it.noSign)]]:[[m0,L]]){
          m.count=Lm.length;m.visible=Lm.length>0;if(!Lm.length)continue;
          // the same pieces in the same places as last time: nothing is written or sent to the graphics chip again
          {const W=m.userData.was||(m.userData.was=[]);let same=W.length===Lm.length*3;for(let i=0;i<Lm.length;i++){const it=Lm[i];this.matrixOf(id,it);const v=it.q?NaN:it._fk.v,o=i*3;if(W[o]!==it||W[o+1]!==v||W[o+2]!==it.tint){same=false;W[o]=it;W[o+1]=v;W[o+2]=it.tint;}}W.length=Lm.length*3;if(same)continue;}
          Lm.forEach((it,i)=>m.setMatrixAt(i,this.T.copy(this.matrixOf(id,it)).multiply(m.userData.local)));m.instanceMatrix.needsUpdate=true;
          if(m.instanceColor){Lm.forEach((it,i)=>m.setColorAt(i,it.tint?(Array.isArray(it.tint)?paint.setRGB(...it.tint):paint.set(it.tint)):white));m.instanceColor.needsUpdate=true;}}}}}}
  night(k){this.k=k;rsNight(k);bulbNight(k);for(const [m,[day,n]] of this.glow)m.emissiveIntensity=day+k*n;}
  stats(){const o={counts:this.counts(),loaded:{}};for(const [id,d] of Object.entries(this.models))o.loaded[id]={near:d.near?d.near[0].count:'-',far:d.far?d.far[0].count:'-'};return o;}
}
