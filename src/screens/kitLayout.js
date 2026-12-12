// The pure part of THE EMPIRE city (no three.js, so Node tests load it): the model lists, the road grid, where every road tile,
// building plot, suburb house and tree goes. kitCity.js turns these placements into real Kenney models.
export const SC=3;                         // city units per Kenney unit (tile pitch)
export const TILES=16;                     // tiles each side of the centre (downtown reaches +-48, out to the fog like look test 2)
export const ROADS=[-27,-18,-9,0,9,18,27];
export const EXTENT=32;
export const MID=['building-a','building-b','building-c','building-d','building-e','building-f','building-g','building-h','building-i'];
export const WIDE=['building-k','building-l','building-m'];
export const SKY=['building-skyscraper-a','building-skyscraper-b','building-skyscraper-c','building-skyscraper-d','building-skyscraper-e'];
export const LOW=['low-detail-building-a','low-detail-building-b','low-detail-building-c','low-detail-building-g','low-detail-building-h','low-detail-building-m'];
export const LOW_WIDE=['low-detail-building-wide-a','low-detail-building-wide-b'];
export const BUILDING_NAMES=[...MID,...WIDE,...SKY,...LOW,...LOW_WIDE];
export const ROAD_NAMES=['road-straight-barrier','bridge-pillar','road-straight','road-crossroad','road-intersection','road-bend-square','road-end','road-square','light-curved','traffic-light'];
export const CAR_NAMES=['sedan','sedan-sports','suv','taxi','hatchback-sports','delivery','police'];
export const CASTLE_NAMES=['wall','wall-corner','wall-doorway','gate','tower-square-base','tower-square-mid','tower-square-mid-windows','tower-square-top-roof','tower-square-top-roof-high','tower-hexagon-base','tower-hexagon-mid','tower-hexagon-roof','flag-wide','flag-banner-long','rocks-large','rocks-small','stairs-stone','door','tower-square-arch','wall-pillar'];
export const SUBURB_NAMES=['building-type-a','building-type-c','building-type-e','building-type-g','building-type-i','building-type-k','building-type-m','building-type-o','tree-large','tree-small','fence'];
export const HOUSES=SUBURB_NAMES.filter(n=>n.startsWith('building-type'));
export const TREES=['tree-large','tree-small'];

// the landmark blocks (block centres on the road grid) and which tall model stands on each
export const LANDMARK_MODELS={HUD:'building-skyscraper-c',Content:'building-skyscraper-b',Laboratory:'building-skyscraper-e',Settings:'building-skyscraper-a',Leads:'building-m',Analytics:'building-l',Web:'building-skyscraper-d'};
// the tower (his office): stands across the end of the x=0 avenue; the elevator door is on its south face at z=22.5
export const TOWER_AT=[0,26.5];
export const TOWER_MODEL='building-skyscraper-d';
export const TOWER_SCALE=1.75;

export function mulberry32(a){return function(){a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};}
const isRoadLine=v=>Math.round(v/SC)%3===0;

// ---- layout (pure, tested in Node) -----------------------------------------------------------------------------------
// landmarks: [{name,at:[x,z]}] block centres. Returns road tiles and building plots, no three.js.
export function layout(landmarks,rnd=mulberry32(20261211),hole=null,clear=[]){
  const roads=[],plots=[];
  const lm=landmarks.map(l=>l.at);
  const inTower=(x,z)=>Math.abs(x-TOWER_AT[0])<=6.2&&z>=22.4&&z<=32;
  const inHole=(x,z)=>!!hole&&Math.abs(x-hole.x)<=hole.hw&&Math.abs(z-hole.z)<=hole.hd;
  // the outer downtown (past the original +-30 core) leaves room for the estates, the river and the park
  const inClear=(x,z)=>(Math.abs(x)>30||Math.abs(z)>30)&&clear.some(([a,b,r])=>Math.hypot(x-a,z-b)<r);
  const inLandmark=(x,z)=>lm.some(([a,b])=>Math.abs(x-a)<=3.1&&Math.abs(z-b)<=3.1);
  for(let i=-TILES;i<=TILES;i++)for(let j=-TILES;j<=TILES;j++){
    const x=i*SC,z=j*SC,rx=isRoadLine(x),rz=isRoadLine(z);
    if(rx||rz){
      if(inTower(x,z)||inHole(x,z)||inClear(x,z))continue;
      if(rx&&rz)roads.push({name:'road-crossroad',x,z,ry:0});
      else if(rx)roads.push({name:'road-straight',x,z,ry:Math.PI/2});
      else roads.push({name:'road-straight',x,z,ry:0});
      continue;
    }
    if(inTower(x,z)||inLandmark(x,z)||inHole(x,z)||inClear(x,z))continue;
    const d=Math.hypot(i,j);
    const pool=d<4.2?(rnd()<0.5?SKY:MID):d<7?(rnd()<0.22?SKY:rnd()<0.18?WIDE:MID):LOW;
    const name=pool[Math.floor(rnd()*pool.length)];
    const sy=(pool===LOW||pool===MID)?0.9+rnd()*0.5:1;
    const ry=[0,Math.PI/2,Math.PI,-Math.PI/2][Math.floor(rnd()*4)];
    plots.push({name,x:x+(rnd()-0.5)*0.5,z:z+(rnd()-0.5)*0.5,ry,sy});
  }
  return{roads,plots};
}
// the suburbs beyond the road grid: houses with their own gardens and trees (positions only)
export function suburbs(rnd=mulberry32(77),skip=()=>false){
  const houses=[],trees=[];
  for(let k=0;k<44;k++){
    const a=rnd()*Math.PI*2,r=58+rnd()*28;
    const x=Math.cos(a)*r,z=Math.sin(a)*r;
    if(skip(x,z))continue;
    houses.push({name:HOUSES[Math.floor(rnd()*HOUSES.length)],x,z,ry:Math.round(rnd()*4)*Math.PI/2});
  }
  for(let k=0;k<120;k++){
    const a=rnd()*Math.PI*2,r=52+rnd()*40;
    const x=Math.cos(a)*r,z=Math.sin(a)*r;
    if(skip(x,z))continue;
    trees.push({name:TREES[k%2],x,z,ry:rnd()*6.28,s:0.9+rnd()*0.7});
  }
  return{houses,trees};
}

