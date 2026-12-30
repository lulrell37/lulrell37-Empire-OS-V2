// Separate areas, Sims style (owner, 2026-12-13: "The city should be its own thing. Suburbs should be its own thing. Latveria should be
// its own thing. The mansions should have its own spot… And I shouldn't be able to see it from where I'm at. When I click places, it's
// kind of like a cut screen and it's loading to get to the next place.")
// The world keeps its coordinates (every building, door, nav and saved position stays where it was), but it is cut into five areas.
// Only the area he is in is drawn; the others are hidden, their GPU buffers freed and their streamed photos released, and nothing can be
// walked between them (nav walls on the borders). Going to another area is a loading screen (main.js goArea), never a walk.
// This file is pure layout + bookkeeping: AREAS (boxes, names, entrances), areaAt(x, z), and AreaSplit, which moves the scene's
// objects into one group per area (splitting a batched mesh that spans two areas by its triangles) so one flag shows an area.
import {photosReady} from './ktx.js';import {FULL} from './full.js';
import * as THREE from 'three';

// Boxes are [x0, z0, x1, z1] in world metres, disjoint. The far skyline (world.js) is built outside all of them, so it stays as the
// backdrop everywhere. Order matters only for the menus.
export const AREAS={
  city:      {name:'Empire City',   sub:'Downtown · Empire Tower · The Studio',  box:[-200,-200,200,100], entry:{x:25,z:-9,yaw:Math.PI},    color:'#d4a017'},   // on the pavement (was z -3, mid-lane on the boulevard: arriving downtown put him in traffic, owner 2026-12-18)
  // the first district past downtown (2026-12-22, worldPlan.js): Empire General Hospital and the offices round it
  midtown:   {name:'Midtown',       sub:'Empire General Hospital · the medical offices', box:[60,-440,246,-214],entry:{x:104,z:-313.6,yaw:Math.PI/2},color:'#6fd0e6'},
  suburbs:   {name:'The Suburbs',   sub:'Your house · Dion\'s house · the park · the schools',  box:[-200,100,200,462],  entry:{x:64,z:142.6,yaw:Math.PI}, color:'#7fd3ff'},
  // in the hills north-west of the city since 2026-12-22 (hills.js HILLS_SHIFT): the old box 200..475 x -430..330, moved
  empirewood:{name:'Empire Hills',   sub:'S.T.E.P.H.A.N.I.E.\'s house · Dion\'s mansion · the estates',box:[-1160,-1200,-905,-420],entry:{x:-1026,z:-761,yaw:Math.PI/2},color:'#ff69b4'},
  // its own lot north-west of the city since 2026-12-22 (places_a.js CHAPEL_SHIFT; the old strip by the estates is Empire Hills' road in)
  chapel:    {name:"Abraham's Chapel",sub:'The chapel on the hill',               box:[-640,-520,-480,-350],entry:{x:-560,z:-449,yaw:0},          color:'#f2e6c8'},
  // Wayne Manor on the wooded hills above Gotham, the Batcave under it (2026-12-22, places_a.js WAYNE_SHIFT; Gotham itself is still to build)
  gotham:    {name:'Gotham Heights', sub:'Wayne Manor · the Batcave',               box:[2180,-260,2340,-60],entry:{x:2260,z:-148,yaw:Math.PI},color:'#9aa3c7'},
  // across the river from downtown (2026-12-22, airportPlan.js): he comes in on the pavement in front of the terminal
  airport:   {name:'Empire International', sub:'The airport · terminal, gates, the runway',box:[-780,104,-236,318],entry:{x:-515,z:269,yaw:Math.PI},color:'#c9b8ff'},
  // out past the airport on the Beltway (2026-12-22, westgatePlan.js): he comes in on the forecourt in front of the doors
  westgate:  {name:'Westgate',      sub:'Westgate Mall · shops, food court, cinema', box:[-1150,-90,-925,112],entry:{x:-1030,z:9,yaw:Math.PI},color:'#f0a3c2'},
  // the rowhouse blocks east of Midtown (2026-12-26, eastsidePlan.js): he comes in on Eastside Avenue's pavement by the metro
  eastside:  {name:'Eastside',      sub:'Rowhouses · corner stores · Greater Hope · the ball court', box:[290,-366,594,-128],entry:{x:492.6,z:-243.8,yaw:-Math.PI/2},color:'#e2a37a'},
  // between downtown and the chapel's hill (2026-12-22, universityPlan.js): he comes in at the main gate, looking up the quad
  // public housing round its lawns, south of Eastside (2026-12-27, courtsPlan.js): he comes in on Linwood Drive's walk by the sign, the community centre ahead of him
  // the main street and the porch houses south of the boulevard (2026-12-27, alderPlan.js): he comes in at the square, the shops running south ahead of him
  alder:     {name:'Alder Heights',sub:'Alder Avenue · the Alder Theatre · the library',        box:[256,100,444,330],entry:{x:361.2,z:110,yaw:0},color:'#8fb573'},
  // the lofts, galleries and food hall north of downtown (2026-12-27, pressPlan.js): he comes in off Chapel Lane at the marker, the street running west ahead of him
  press:     {name:'Press Row',sub:'The museum · lofts · the Dock Gallery · Freight Hall',box:[-300,-430,-92,-240],entry:{x:-95.4,z:-311.6,yaw:-Math.PI/2},color:'#d9693a'},
  // on the river between the airport and the university (2026-12-27, stadiumPlan.js): he comes in on the plaza by the bell, the open end of the horseshoe ahead of him
  stadium:   {name:'Riverfront Park',sub:'Empire Stadium · the river walk · the amphitheatre',box:[-806,-104,-527,102],entry:{x:-546,z:17,yaw:-Math.PI/2},color:'#dfae55'},
  courts:    {name:'Linwood Courts',sub:'The courts · the community center · Linwood Plaza', box:[282,-114,580,42],entry:{x:458.4,z:-46.2,yaw:Math.PI},color:'#d9a066'},
  university:{name:'Empire University', sub:'The quad · Founders Hall · the library · the residence halls', box:[-525,-262,-325,-58],entry:{x:-425,z:-119.4,yaw:Math.PI},color:'#c98b6b'},
  // east of the Beltway on Empire Bay (2026-12-23, portPlan.js): he comes in on Dock Street by the Dockworkers' Hall
  // the off-road park under the Hills Parkway (2026-12-27, trailPlan.js): he comes in under the log arch
  trail:     {name:'Backbone Ridge',sub:'The off-road trail · mud, logs, rock · the lifted trucks',box:[-1292,-308,-1132,-158],entry:{x:-1141,z:-296,yaw:-Math.PI/2},color:'#d98a4e'},
  port:      {name:'Industrial District & Port', sub:'Empire Works · Warehouse 7 · the container terminal', box:[888,108,1152,404],entry:{x:1070,z:239.8,yaw:-Math.PI/2},color:'#e08a3c'},
  // south of the Beltway round Lake Serene (2026-12-23, lakePlan.js): he comes in on Lakeshore Drive by the green, the lake in front of him
  lakeside:  {name:'Lakeside',      sub:'Lake Serene · the Boathouse · the homes on the water', box:[-890,474,-506,756],entry:{x:-689.5,z:535.5,yaw:0},color:'#9be3c7'},
  // out on the Northern Highway (2026-12-23, fortPlan.js): he comes in through the gate on Liberty Avenue, headquarters on his right
  fort:      {name:'Fort Empire',   sub:'Headquarters · the parade ground · the obstacle course · the range', box:[1140,-1398,1518,-1106],entry:{x:1192,z:-1233.6,yaw:Math.PI/2},color:'#8fa36a'},
  // the ocean front south of the Beltway (2026-12-23, beachPlan.js): he comes in on Ocean Drive's pavement by the palm park, the sea ahead
  beach:     {name:'Empire Beach',  sub:'Ocean Drive · the boardwalk · the pier and the wheel · the surf', box:[140,1470,520,1960],entry:{x:236,z:1549,yaw:0},color:'#ff9fb8'},
  // its own country beyond the northern range (2026-12-22, places_b.js LATV_SHIFT): he comes in at the foot of the town's main street
  // Gotham itself on the far shore of the bay (2026-12-23, gothamPlan.js): down the estate road from Wayne Manor on to Grand Avenue. Always night there
  gothcity:  {name:'Gotham',        sub:'Grand Avenue · the docks · Blackmere · the dead fairground',box:[1620,372,2168,872],entry:{x:2008,z:404,yaw:0},color:'#8791b8'},
  // out to sea, by boat off the end of Empire Pier (2026-12-23, savagePlan.js): walked only in savagePlay.js
  savage:    {name:'The Savage Land',sub:'Nobody is coming. Pick up a stone',box:[2230,2060,3070,2700],entry:{x:2329,z:2440,yaw:Math.PI/2},color:'#6fbf5a'},
  // beyond the castle's back wall (2026-12-23, marchesPlan.js): walked only in questPlay.js, in by the postern
  marches:   {name:'The Marches',   sub:'The Weeping Fen · the White Reach · the Cinder Waste · Thornhold',box:[440,-4080,1640,-2895],entry:{x:1040,z:-2914,yaw:Math.PI},color:'#9fb08a'},
  latveria:  {name:'Latveria',      sub:'Doomstadt · King\'s Square · Castle Doom',box:[690,-2750,1190,-2140],entry:{x:940,z:-2178,yaw:Math.PI},  color:'#8fd18f'},
};
export const AREA_IDS=Object.keys(AREAS);
// the area each home is in (main.js fills it from the homes it builds: the penthouse is in the city)
export const HOME_AREA={};
const inBox=(b,x,z)=>x>=b[0]&&x<b[2]&&z>=b[1]&&z<b[3];
// the area a ground point is in, or null (outside every area: the far skyline, the river's far reaches, the ground plane)
export function areaAt(x,z){for(const id of AREA_IDS)if(inBox(AREAS[id].box,x,z))return id;return null;}
// the area a game position is in: the office is in the city, the homes in the suburbs, the Batcave and the lab under Empire Hills
export function areaOfPos(pos,cur=null){if(!pos)return 'city';const m=pos.mode||'city';
  if(m==='office')return 'city';if(m==='home')return HOME_AREA[pos.home]||'suburbs';if(m==='cave')return 'gotham';
  return areaAt(pos.x,pos.z)||areaNear(pos.x,pos.z,cur);}
// ---- one open country (owner, 2026-12-24: "why am i teleporting there. i should be able to drive on the highway. no cutscenes just unload whats behind me and load whats
// infront"; "No barriers at all"). Between the places he is in the nearest one, and every place near enough is drawn: DRAWN. Two places are reached another way and never
// drawn from outside: the Savage Land (a boat, far out at sea) and the Marches (Doom's postern).
export const APART=new Set(['savage','marches']);
export const DRAWN=new Set();
export const isDrawn=a=>a==null||!DRAWN.size||DRAWN.has(a);
export const boxDist=(id,x,z)=>{const [a,b,c,d]=AREAS[id].box;return Math.hypot(Math.max(a-x,0,x-c),Math.max(b-z,0,z-d));};
// cur: the one he was in keeps him until another is clearly nearer
export function areaNear(x,z,cur=null){let best='city',D=1e9;for(const id of AREA_IDS){if(APART.has(id))continue;const d=boxDist(id,x,z);if(d<D){D=d;best=id;}}return cur&&!APART.has(cur)&&AREAS[cur]&&boxDist(cur,x,z)<D+30?cur:best;}
// A place comes on, as its simpler version, when he is this near its edge, and goes off 50 m further out so it never flickers on the line (owner, 2026-12-28: "lets also add the 300 meter switch").
// What stands inside the circle round him is in full (centre.js). ?places=NN tries another.
export const PLACES=+(typeof location!=='undefined'&&new URLSearchParams(location.search).get('places'))||(FULL?Infinity:300),PLACES_OFF=PLACES+50;
// ready from there on, but not drawn till he is this near its edge, and then only its roads and ground: what stands comes at 30 m (reach.js; owner, 2026-12-28: "only draw things in the area im in")
export const SEEN=120;
// places this near are kept ready in memory (not drawn), so the next one is there when he gets to it
export const readyNear=(cur,x,z)=>APART.has(cur)?[cur]:AREA_IDS.filter(id=>!APART.has(id)&&(id===cur||boxDist(id,x,z)<300));
export function areasRound(cur,x,z){return APART.has(cur)?[cur]:AREA_IDS.filter(id=>!APART.has(id)&&(id===cur||boxDist(id,x,z)<(DRAWN.has(id)?PLACES_OFF:PLACES)));}
// Signs at the edges of an area that take him to the next one (the roads leave the area there). go = where he walks to tap it.
export const EXITS=[
  // the places built on the empty land (2026-12-27): without these no way was found to any of them
  {area:'city',to:'alder',x:194,z:0,go:[192.4,1.4],label:'⇢ ALDER HEIGHTS'},{area:'alder',to:'city',x:361.2,z:108,go:[361.2,110],label:'⇠ EMPIRE CITY'},
  {area:'city',to:'courts',x:194,z:0,go:[192.4,1.4],label:'⇢ LINWOOD COURTS'},{area:'courts',to:'city',x:458.4,z:-44,go:[458.4,-46.2],label:'⇠ EMPIRE CITY'},
  {area:'city',to:'press',x:-50,z:-194,go:[-50,-192.6],label:'⇡ PRESS ROW'},{area:'press',to:'city',x:-93,z:-311.6,go:[-95.4,-311.6],label:'⇣ EMPIRE CITY'},
  {area:'city',to:'stadium',x:-196,z:0,go:[-193,0],label:'⇠ EMPIRE STADIUM'},{area:'stadium',to:'city',x:-543,z:17,go:[-546,17],label:'⇢ EMPIRE CITY'},
  {area:'city',to:'trail',x:-196,z:0,go:[-193,0],label:'⇠ BACKBONE RIDGE'},{area:'trail',to:'city',x:-1138,z:-296,go:[-1141,-296],label:'⇢ EMPIRE CITY'},
  {area:'city',to:'suburbs',x:0,z:94,go:[0,92.6],label:'⇣ THE SUBURBS'},
  {area:'city',to:'suburbs',x:-57,z:94,go:[-57,92.6],label:'⇣ THE SUBURBS'},
  {area:'city',to:'empirewood',x:194,z:0,go:[192.4,1.4],label:'⇢ EMPIRE HILLS'},
  {area:'city',to:'midtown',x:0,z:-194,go:[0,-192.6],label:'⇡ MIDTOWN'},
  {area:'midtown',to:'city',x:66,z:-322.6,go:[68.6,-322.6],label:'⇣ EMPIRE CITY'},
  {area:'city',to:'chapel',x:-50,z:-194,go:[-50,-192.6],label:"⇡ ABRAHAM'S CHAPEL"},
  {area:'city',to:'airport',x:-196,z:37,go:[-193,37],label:'⇠ AIRPORT'},
  {area:'airport',to:'city',x:-242,z:277.5,go:[-246,277.5],label:'⇢ EMPIRE CITY'},
  {area:'airport',to:'suburbs',x:-630,z:314,go:[-630,310.5],label:'⇣ THE SUBURBS'},
  {area:'city',to:'westgate',x:-196,z:0,go:[-193,0],label:'⇠ WESTGATE MALL'},
  {area:'westgate',to:'city',x:-929,z:17.5,go:[-932.5,17.5],label:'⇢ EMPIRE CITY'},
  {area:'city',to:'university',x:-162,z:-92,go:[-160,-92],label:'⇠ EMPIRE UNIVERSITY'},
  {area:'university',to:'city',x:-329,z:-104,go:[-332.5,-104],label:'⇢ EMPIRE CITY'},
  {area:'university',to:'chapel',x:-521,z:-104,go:[-517.5,-104],label:"⇠ ABRAHAM'S CHAPEL"},
  {area:'suburbs',to:'city',x:0,z:106,go:[0,107.4],label:'⇡ EMPIRE CITY'},
  {area:'chapel',to:'city',x:-560,z:-464,go:[-560,-461.5],label:'⇣ EMPIRE CITY'},
  {area:'empirewood',to:'city',x:-1129,z:-760,go:[-1125,-760],label:'⇠ EMPIRE CITY'},
  {area:'gotham',to:'gothcity',x:2240,z:-118,go:[2243,-120.5],label:'⇣ GOTHAM'},
  {area:'gothcity',to:'gotham',x:2002,z:394,go:[2004,404],label:'⇡ WAYNE MANOR'},
  {area:'beach',to:'savage',x:445.4,z:1664,go:[443.6,1664],label:'🚤 THE SAVAGE LAND'},
  {area:'gothcity',to:'city',x:2014,z:394,go:[2012,404],label:'⇠ EMPIRE CITY'},
  {area:'gotham',to:'city',x:2260,z:-118,go:[2260,-120.5],label:'⇣ EMPIRE CITY'},
  {area:'city',to:'port',x:194,z:-46,go:[192.4,-44.6],label:'⇢ THE PORT'},
  {area:'city',to:'gothcity',x:194,z:-69,go:[192.4,-67.6],label:'⇢ GOTHAM'},   // the way round the bay (2026-12-23: Gotham could only be reached by the old jump)
  {area:'port',to:'city',x:895,z:240.5,go:[899,239.8],label:'⇠ EMPIRE CITY'},
  {area:'city',to:'eastside',x:194,z:-23,go:[192.4,-21.6],label:'⇢ EASTSIDE'},
  {area:'eastside',to:'city',x:296,z:-243,go:[299,-243.8],label:'⇠ EMPIRE CITY'},
  {area:'eastside',to:'midtown',x:296,z:-304.4,go:[299,-305],label:'⇠ MIDTOWN'},
  {area:'midtown',to:'eastside',x:240,z:-300,go:[237,-303],label:'⇢ EASTSIDE'},
  {area:'city',to:'lakeside',x:-196,z:27,go:[-193,27],label:'⇠ LAKESIDE'},
  {area:'lakeside',to:'city',x:-703,z:479,go:[-700.5,482],label:'⇡ EMPIRE CITY'},
  {area:'suburbs',to:'lakeside',x:22,z:452,go:[22,448],label:'⇣ LAKESIDE'},
  {area:'lakeside',to:'suburbs',x:-693,z:479,go:[-695.5,482],label:'⇡ THE SUBURBS'},
  {area:'city',to:'fort',x:-25,z:-194,go:[-25,-192.6],label:'⇡ FORT EMPIRE'},
  {area:'fort',to:'city',x:1150,z:-1236,go:[1158,-1233.6],label:'⇠ EMPIRE CITY'},
  {area:'suburbs',to:'beach',x:-22,z:452,go:[-22,448],label:'⇣ EMPIRE BEACH'},
  {area:'city',to:'beach',x:-196,z:54,go:[-193,54],label:'⇠ EMPIRE BEACH'},
  {area:'beach',to:'city',x:242.5,z:1497,go:[242.6,1500],label:'⇡ EMPIRE CITY'},
  {area:'city',to:'latveria',x:25,z:-194,go:[25,-192.6],label:'⇡ LATVERIA'},   // the Northern Highway leaves here (worldPlan.js)
  {area:'latveria',to:'city',x:940,z:-2160,go:[940,-2163],label:'⇣ EMPIRE CITY'},
];

// is something heading (hx, hz) going out past this sign (not along the road in front of it)?
export const outward=(e,hx,hz)=>{const dx=e.x-e.go[0],dz=e.z-e.go[1],L=Math.hypot(dx,dz)||1;return (hx*dx+hz*dz)/L;};

const turnOf=(id,e)=>{const A=AREAS[id];if(!A)return 0;const [a,b,c,d]=A.box,x=Math.max(a,Math.min(c,e.x))-e.x,z=Math.max(b,Math.min(d,e.z))-e.z;return Math.hypot(x,z);};
// ---- one group per area under a parent, mixed meshes split by triangle
const BIG=1000;   // an object this wide (the ground, the river, its banks) belongs to every area
function boxArea(b){if(b.isEmpty())return null;if(b.max.x-b.min.x>BIG||b.max.z-b.min.z>BIG)return null;
  const a=areaAt(b.min.x,b.min.z);if(a&&areaAt(Math.max(b.min.x,b.max.x-1e-3),Math.max(b.min.z,b.max.z-1e-3))===a&&areaAt(b.min.x,Math.max(b.min.z,b.max.z-1e-3))===a&&areaAt(Math.max(b.min.x,b.max.x-1e-3),b.min.z)===a)return a;
  return 'mixed';}
const _b=new THREE.Box3(),_v=new THREE.Vector3(),_I=new THREE.Matrix4();
// Split one mesh's geometry by the area each triangle's centre is in. Returns Map(area|null -> BufferGeometry), or null if it can't
// (instanced, multi-material, no position). Vertices are copied per piece, so each piece frees its own buffers.
export function splitGeometry(geo,matrixWorld){const pos=geo.attributes.position;if(!pos||geo.isInstancedBufferGeometry||(geo.groups&&geo.groups.length>1))return null;
  const idx=geo.index,n=idx?idx.count:pos.count,buckets=new Map();
  // fast path (most batches sit at the origin, unscaled): read the arrays straight; otherwise transform each corner
  const e=matrixWorld.elements,plain=!pos.isInterleavedBufferAttribute&&pos.itemSize===3&&matrixWorld.equals(_I),P=pos.array,I=idx&&idx.array;
  // a triangle across a border goes to both sides: given to one only, the other showed a gap (the road at the bridge's foot, a pale sliver
  // in the lawn, 2026-12-22)
  const X=[0,0,0],Z=[0,0,0],put=(a,t)=>{let L=buckets.get(a);if(!L)buckets.set(a,L=[]);if(L[L.length-1]!==t)L.push(t);};
  for(let t=0;t<n;t+=3){
    if(plain){for(let k=0;k<3;k++){const i=(I?I[t+k]:t+k)*3;X[k]=P[i];Z[k]=P[i+2];}}
    else for(let k=0;k<3;k++){const i=idx?idx.getX(t+k):t+k;_v.fromBufferAttribute(pos,i).applyMatrix4(matrixWorld);X[k]=_v.x;Z[k]=_v.z;}
    const cx=(X[0]+X[1]+X[2])/3,cz=(Z[0]+Z[1]+Z[2])/3;put(areaAt(cx,cz),t);
    for(let k=0;k<3;k++){const a=areaAt(X[k]+(cx-X[k])*.02,Z[k]+(cz-Z[k])*.02);if(a!=null)put(a,t);}}
  if(buckets.size<2)return new Map([[buckets.keys().next().value??null,geo]]);
  const out=new Map();
  for(const [a,tris] of buckets){const remap=new Map(),newIdx=[];
    for(const t of tris)for(let k=0;k<3;k++){const i=idx?idx.getX(t+k):t+k;let j=remap.get(i);if(j===undefined){j=remap.size;remap.set(i,j);}newIdx.push(j);}
    const g=new THREE.BufferGeometry(),old=[...remap.keys()];
    for(const name in geo.attributes){const s=geo.attributes[name],it=s.itemSize,arr=new s.array.constructor(old.length*it);
      for(let j=0;j<old.length;j++)for(let c=0;c<it;c++)arr[j*it+c]=s.array[old[j]*it+c];g.setAttribute(name,new THREE.BufferAttribute(arr,it,s.normalized));}
    g.setIndex(old.length>65535?new THREE.Uint32BufferAttribute(newIdx,1):new THREE.Uint16BufferAttribute(newIdx,1));g.computeBoundingSphere();g.computeBoundingBox();g.name=geo.name;out.set(a,g);}
  return out;}

export class AreaSplit{
  constructor(){this.parents=new Set();this.wraps=[];this.cur=null;this.stats={split:0,moved:0};this.onHide=null;}
  // the subgroup of parent for area a (created on demand), named area:<id>
  sub(parent,a){let S=parent.userData.areaSubs;if(!S){S=parent.userData.areaSubs={};this.parents.add(parent);}
    if(!S[a]){const g=new THREE.Group();g.name='area:'+a;g.userData.isAreaSub=true;g.userData.area=a;g.visible=this.cur==null||isDrawn(a);S[a]=g;parent.add(g);}return S[a];}
  // the area of an object from its world bounding box (sprites and lights by their position)
  areaOf(o){o.updateWorldMatrix(true,true);if(o.isSprite||o.isLight||(!o.isMesh&&!o.children.length)){o.getWorldPosition(_v);return areaAt(_v.x,_v.z);}
    _b.setFromObject(o,true);if(_b.isEmpty()){o.getWorldPosition(_v);return areaAt(_v.x,_v.z);}return boxArea(_b);}
  // move one direct child of parent into its area's subgroup (splitting it if it spans areas); null area = stays shared
  route(parent,o){if(o.userData.isAreaSub||o.userData.areaShared)return;const a=o.userData.areaFixed||(o.userData.areaSplit?'mixed':this.areaOf(o));
    if(a==='mixed'){
      if(o.isMesh&&!o.isInstancedMesh&&!o.isSkinnedMesh){const parts=splitGeometry(o.geometry,o.matrixWorld);
        if(parts&&parts.size>1){this.stats.split++;let keep=null,most=-1;for(const [k,g] of parts){const c=g.index?g.index.count:0;if(c>most){most=c;keep=k;}}
          const old=o.geometry;for(const [k,g] of parts){let m;if(k===keep){m=o;m.geometry=g;}else{m=o.clone(false);m.geometry=g;m.customDepthMaterial=o.customDepthMaterial;m.customDistanceMaterial=o.customDistanceMaterial;m.onBeforeRender=o.onBeforeRender;}this.place(parent,m,k);}old.dispose();return;}
        if(parts&&parts.size===1){return this.place(parent,o,parts.keys().next().value);}}
      // a container: split inside it. It stays a shared shell (its children now sit in its own area groups, and it is a parent the sweep
      // watches for new children), so it is never measured again: re-measuring a big container every second was an 11 ms hitch (2026-12-21)
      if(o.isGroup||o.type==='Object3D'||(o.children.length&&!o.isMesh)){this.split(o);o.userData.areaShared=true;return;}
      o.getWorldPosition(_v);return this.place(parent,o,areaAt(_v.x,_v.z));}
    this.place(parent,o,a);}
  place(parent,o,a){if(a==null){if(o.parent!==parent)parent.add(o);o.userData.areaShared=true;return;}this.stats.moved++;const s=this.sub(parent,a);s.add(o);o.userData.area=a;}
  // partition every current child of parent; later children are caught by sweep()
  split(parent){this.parents.add(parent);if(!parent.userData.areaSubs)parent.userData.areaSubs={};for(const o of parent.children.slice())this.route(parent,o);return parent;}
  // an object that belongs to one area as a whole (the office, a label): a wrapper group takes the area's visibility, so the object's own
  // visible flag stays its owner's
  wrap(o,a){const p=o.parent,w=new THREE.Group();w.name='area-wrap:'+a;w.userData.isAreaSub=true;w.userData.area=a;w.visible=this.cur==null||isDrawn(a);
    if(p){p.add(w);}w.add(o);this.wraps.push(w);return w;}
  // route children added since (furniture streamed in, labels)
  // hidden areas stand still for the engine too: three recalculated every hidden object's place each frame (half of the frame's own work
  // in the city, measured 2026-12-23). One hidden group gets its turn per frame, so anything asking where something is there stays right.
  rest(){const G=this.groups();this._r=((this._r||0)+1)%Math.max(1,G.length);for(let i=0;i<G.length;i++)G[i].matrixWorldAutoUpdate=G[i].visible||i===this._r;}
  sweep(){for(const p of this.parents)for(const o of p.children.slice())if(!o.userData.isAreaSub&&!o.userData.areaShared)this.route(p,o);}
  groups(){const L=[...this.wraps];for(const p of this.parents)for(const k in p.userData.areaSubs)L.push(p.userData.areaSubs[k]);return L;}
  // show these areas. One that comes into view is turned on a group a frame (now = all at once, behind a loading screen); one that goes out of view is hidden and its
  // mesh buffers and photos freed (three uploads them again the next time they're drawn).
  set(a,ids=[a],now=true){const want=new Set(ids),old=[...DRAWN].filter(x=>!want.has(x)),add=ids.filter(x=>!DRAWN.has(x));this.cur=a;if(!old.length&&!add.length&&!now)return false;
    DRAWN.clear();for(const x of want)DRAWN.add(x);const G=this.groups();this.queue=(this.queue||[]).filter(g=>want.has(g.userData.area));
    for(const g of G){const on=want.has(g.userData.area);if(!on)g.visible=false;else if(!g.visible){if(now)g.visible=true;else if(!this.queue.includes(g))this.queue.push(g);}}
    if(now)this.queue=[];
    if(old.length){const keep=new Set();for(const g of G)if(want.has(g.userData.area))texturesOf(g,keep);for(const g of G)if(old.includes(g.userData.area))freeGPU(g,keep);if(this.onHide)for(const x of old)this.onHide(x);}
    return true;}
  // the next group that is waiting to be shown
  // (its photos are asked for first, so it never comes up black; after 4 s it comes up anyway)
  // the area nearest to him first (eye = {x,z})
  tick(eye=null){const Q=this.queue;if(eye&&Q&&Q.length>1&&!Q[0].userData.asked){let b=0,B=1e9;const S={};for(let i=0;i<Q.length;i++){const a=Q[i].userData.area,v=S[a]??(S[a]=turnOf(a,eye));if(v<B){B=v;b=i;}}if(b)Q.unshift(Q.splice(b,1)[0]);}
    const g=Q&&Q[0];if(!g)return false;const now=performance.now();if(!g.userData.asked)g.userData.asked=now;if((this.lookT||0)>now)return true;if(isDrawn(g.userData.area)&&now-g.userData.asked<4000&&!photosReady(g)){this.lookT=now+120;return true;}
    // its shaders and pictures are made ready and its shapes sent a few MB a picture, then it is shown: no freeze and nothing half there
    if(isDrawn(g.userData.area)&&now-g.userData.asked<9000){if(this.warm&&!g.userData.hot){g.userData.hot=1;const p=this.warm([g]);if(p)Promise.resolve(p).then(()=>{g.userData.hot=3;});else g.userData.hot=3;}if(this.send&&!this.send(g)||this.warm&&g.userData.hot!==3)return true;}g.userData.hot=0;
    Q.shift();g.userData.asked=0;g.visible=isDrawn(g.userData.area);return true;}
  // what is drawn in area a (for tests): meshes under its groups
  count(a){let n=0;for(const g of this.groups())if(g.userData.area===a)g.traverse(o=>{if(o.isMesh)n++;});return n;}
}
// Frees a hidden area's GPU copies: mesh buffers and (owner's tablet memory) its textures. The images stay in memory, so three uploads
// both again the next time they're drawn; a texture the shown area also uses (keep) is left on the GPU.
export function freeGPU(root,keep){root.traverse(o=>{if(!(o.isMesh||o.isInstancedMesh)||o.isSkinnedMesh)return;if(o.geometry)o.geometry.dispose();
  if(keep)for(const m of [].concat(o.material||[]))for(const v of Object.values(m))if(v&&v.isTexture&&!keep.has(v)&&!v.isRenderTargetTexture&&!v.isDataTexture&&v.image)v.dispose();});}
function texturesOf(root,out){root.traverse(o=>{for(const m of [].concat(o.material||[]))for(const v of Object.values(m))if(v&&v.isTexture)out.add(v);});return out;}
