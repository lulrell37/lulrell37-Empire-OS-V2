// Where the public buildings stand (venues.js builds the insides). Numbers only, so the map, the city's lots and the tests can read it.
// where each stands: the model's origin, its yaw (0 = facing south), the tap box of the entrance, where he stands to go in, and the plain
// rectangles nobody can walk through ([x, z, half-width, half-depth], in the building's own coordinates)
const spin=(x,z,yaw,lx,lz)=>[x+lx*Math.cos(yaw)+lz*Math.sin(yaw),z-lx*Math.sin(yaw)+lz*Math.cos(yaw)];
import {modLots,onShop} from './modPlan.js';import {BOATHOUSE} from './lakePlan.js';import {EB} from './beachPlan.js';import {BATHS_OPEN} from './pressPlan.js';
export const VENUES=[{id:'police',model:'precinct',name:'Police precinct',title:'Empire City Police, 1st Precinct',area:'city',x:-134.16,y:.15,z:-129.7,yaw:-.4,clear:[[-2.4,9,2.4,18]],door:[0,9.4],go:[0,12.0],size:[3.4,3.2],
  blocks:[[0,0,13.1,8.6],[14.8,4.1,1.9,3.7],[0,9.75,3,1.25],[-8,9.1,4.8,.62],[8,9.1,4.8,.62]],lot:[1.6,1.6,33.4,21.5]},
  // Empire General, set back from General Avenue behind its drop-off; the ambulance bay is on its east side (2026-12-22)
  {id:'hospital',model:'hospital',name:'Empire General Hospital',title:'Empire General Hospital',area:'midtown',x:128,y:.15,z:-357,yaw:0,clear:[[-4,10,4,30],[19.5,-1,27.7,30]],   // clear: no palm or lamp in front of the doors or on the ambulance drive
  door:[0,11.4],go:[0,13.2],size:[3.2,3.2],
  blocks:[[0,1,20.1,10.1],[-14.3,12.5,5.3,.95],[14.3,12.5,5.3,.95],[-13.4,17.6,4.4,.85],[13.4,17.6,4.4,.85],[-16.9,14.1,1,.4],[-11.7,14.1,1,.4],[11.7,14.1,1,.4],[16.9,14.1,1,.4],
    ...[-6.2,6.2].flatMap(x=>[12.8,17.4].map(z=>[x,z,.45,.45])),[26.1,.7,.25,.25],[26.1,8.5,.25,.25]],lot:[3,5,60,31],
  lights:[[-4.4,13,6,9],[4.4,13,6,9],[0,17,6,9],[23.3,3,6,9],[23.3,7,6,9]]},
  // Empire Arms, the gun store and range (tools/city/armsstore.py, inside armoryIn.js), across the boulevard from Westgate Motors
  {id:'arms',model:'ea_store',name:'Empire Arms',title:'Empire Arms',area:'westgate',x:-949.5,y:.02,z:48.5,yaw:Math.PI,clear:[[-11,12,11,23]],door:[0,10.8],go:[0,13.4],size:[3.4,3],lot:[0,4.6,25,32.5],
    lights:[[0,12.6,8,8],[-7.3,12.4,5,7],[7.3,12.4,5,7]],blocks:[[0,0,11.45,11.45],...[-9.6,-7.3,-5,5,7.3,9.6].map(q=>[q,12.8,.14,.14])]},
  // the car dealerships (2026-12-25; tools/city/dealer.py, insides showroomIn.js): the exotics by the hospital in Midtown, the rest beside the mall
  ...[['motorcars','dl_empire','Empire Motorcars','midtown',133,.15,-273.5],['westgatecars','dl_westgate','Westgate Motors','westgate',-949.5,.02,-21]].map(([id,model,name,area,x,y,z])=>({id,model,name,title:name,area,x,y,z,yaw:0,
    clear:[[-20,12,20,34]],door:[0,9.5],go:[0,11.6],size:[5,3],lot:[0,4.4,43.5,33.5],park:[5.6,17.4],lights:[[-6,12,7,8],[6,12,7,8],[-13.5,16.4,5,9],[13.5,16.4,5,9]],
    blocks:[[0,-1.3,20.1,10.7],[-13.5,16.4,2.7,2.7],[13.5,16.4,2.7,2.7],...[-9,-6.2,6.2,9].map(q=>[q,12.55,1,.35]),[-19,12.5,.3,.3],[19,12.5,.3,.3]]})),
  // Dion's two houses downtown (2026-12-25; tools/city/night.py, insides nightIn.js). `late`: they take the place of the lots that stood there
  // (world.js onLate) instead of being reserved first, so every other building in the city stays where it was
  {id:'crown',late:true,model:'nt_crown',name:'The Velvet Crown',title:'The Velvet Crown',area:'city',x:-78.5,y:.15,z:-75,yaw:0,clear:[[-6.6,13,6.6,24]],door:[0,13],go:[0,15.6],size:[3.4,3.2],lot:[0,1.2,38.6,28.4],
    lights:[[0,15.6,9,10],[-5.5,14.4,5,8],[5.5,14.4,5,8],[-14,14.6,6,6],[14,14.6,6,6]],blocks:[[0,0,19.1,13.1],...[-1,1].flatMap(s=>[[s*5.6,13.7,.5,.5],[s*1.75,15,.18,1.7]]),[2.7,14.9,.35,.3],[17.4,14.1,.3,1.0]]},
  // Afterglow, the nightclub (2026-12-25: the club and the strip club are two places; tools/city/glow.py, inside glowIn.js)
  {id:'glow',late:true,model:'nt_glow',name:'Afterglow',title:'Afterglow',area:'city',x:-84,y:.15,z:24,yaw:.262,clear:[[-9,13,9,24]],door:[0,13.2],go:[0,15.8],size:[3.6,3.2],lot:[0,1.6,38,29.4],
    lights:[[0,15.4,8,10],[-7.4,15.2,5,8],[7.4,15.2,5,8],[-14.8,15.2,5,7],[14.8,15.2,5,7]],blocks:[[0,0,18.1,13.1],...[-1,1].flatMap(s=>[-.5,-2,-3.6].map(y=>[s*1.75,13-y,.17,.17])),[2.55,14.2,.32,.26],[6.15,14.75,2.7,.17],...[-16.2,-11.6,11.6,16.2].map(q=>[q,16.9,.13,.13])]},
  {id:'label',late:true,model:'nt_label',name:'Lyman Records',title:'Lyman Records',area:'city',x:75,y:.15,z:21,yaw:Math.PI,clear:[[-4.5,9,4.5,18]],door:[0,9],go:[0,11.4],size:[2.8,3],lot:[0,.8,30.8,19.6],
    lights:[[0,10.8,8,9],[-10,10,6,6],[10,10,6,6]],blocks:[[0,0,15.1,9.1],...[-3,3].map(q=>[q,9.75,.5,.5])]},
  // the schools, on the south side of School Lane, their fronts to it (2026-12-22; tools/city/schools.py). `props` = what stands on their
  // ground: a model, its place, its yaw and its own closed rectangles
  {id:'elementary',model:'elementary',name:'Riverside Elementary',title:'Riverside Elementary',area:'suburbs',x:-95,y:0,z:385.2,yaw:Math.PI,clear:[[-5,10,5,30]],door:[0,11.4],go:[0,12.7],size:[2.6,3.1],
  blocks:[[0,1,22.1,10.1],...[-4.15,-2.3,2.3,4.15].map(x=>[x,14.45,.4,.4]),[-4.15,11.3,.4,.4],[4.15,11.3,.4,.4],[-10,15.6,4.35,.9],[10,15.6,4.35,.9],[-3.6,17.9,.35,.95],[3.6,17.9,.35,.95],[-9.2,13.3,1.3,.15],[-12.6,13.3,1.3,.15],[9.2,13.3,1.3,.15],[-6.2,19.5,.55,.55],[8.6,20.6,2.45,.4]],
  lot:[0,4,48,38],lights:[[-1.9,13,5,8],[1.9,13,5,8],[0,20,6,6],[8.6,21.5,4,5]],
  props:[{model:'playground',x:-54,z:388,yaw:Math.PI,obb:[[-3.2,-.6,.85,.85],[-5.9,-.6,.85,.85],[-5.9,1.6,.4,1.4],[-3.2,-2.1,1,.8],[-1.9,.4,1.2,1.2],[-8,-.6,1.4,.5],[5.2,-3.6,3.7,.45],[6.6,2.6,1.15,1.15],[-8.6,4.4,.5,.4],[-7.3,4,.5,.4],[.8,6.3,.95,.35],[3.4,6.5,.95,.35]]},
    {model:'schoolbus',x:-109,z:357.1,yaw:-.052,obb:[[0,0,5.5,1.3]]},{model:'schoolbus',x:-80,z:358.25,yaw:-.02,obb:[[0,0,5.5,1.3]]}]},
  {id:'high',model:'highschool',name:'Empire High School',title:'Empire High School',area:'suburbs',x:90,y:0,z:389.2,yaw:Math.PI,clear:[[-5.5,10,5.5,32]],door:[0,13.1],go:[0,15.4],size:[2.8,3.2],
  blocks:[[0,1,26.2,11.2],[0,12.4,4.6,.6],[-12,17.2,5.75,1],[12,17.2,5.75,1],...[-4.2,4.2].flatMap(x=>[17.4,21.2].map(z=>[x,z,.35,.95])),[-18.4,14.5,1.3,.15],[-21.8,14.5,1.3,.15],[9.5,14.5,1.3,.15],[21.5,14.5,1.3,.15],[-7.4,20.6,.55,.55],[9.6,22.6,2.45,.4]],
  lot:[0,4,56,42],lights:[[-1.6,14.4,5,8],[1.6,14.4,5,8],[0,21,6,6],[9.6,23.6,4,5]],
  props:[{model:'ballfield',x:90,z:424,yaw:0,obb:[[0,26,13.1,3.4],[0,30.8,3.8,1.3],[-29,0,.3,.3],[29,0,.3,.3],[50.2,-2.6,.2,.2],[50.2,2.6,.2,.2],[-22,-22.6,.3,.3],[22,-22.6,.3,.3],[-22,30.4,.3,.3],[22,30.4,.3,.3]]},
    {model:'schoolbus',x:72,z:359.5,yaw:-.01,obb:[[0,0,5.5,1.3]]}]},
  // Empire International's terminal: the building itself is one of airportPlan.js's own pieces (`own`), this is the way in
  {id:'airport',own:true,name:'Empire International',title:'Empire International',area:'airport',x:-515,y:.15,z:250,yaw:0,clear:[],door:[0,12.4],go:[0,15.2],size:[7,3.1],blocks:[],lot:[0,0,152,38],lights:[]},
  // Westgate Mall: the building is one of westgatePlan.js's pieces
  {id:'mall',own:true,name:'Westgate Mall',title:'Westgate Mall',area:'westgate',x:-1030,y:.15,z:-20,yaw:0,clear:[],door:[0,23.4],go:[0,26.4],size:[12,3.4],blocks:[],lot:[0,0,64,46],lights:[]},
  // Empire University: the halls are universityPlan.js's pieces (HALLS), the insides universityIn.js
  {id:'library',own:true,name:'University Library',title:'Empire University Library',area:'university',x:-480,y:0,z:-161,yaw:Math.PI/2,clear:[],door:[0,11.3],go:[0,14.6],size:[2.8,3.2],blocks:[],lot:[0,0,42,26],lights:[]},
  {id:'science',own:true,name:'Science Hall',title:'Empire University Science Hall',area:'university',x:-370,y:0,z:-161,yaw:-Math.PI/2,clear:[],door:[0,9.3],go:[0,12.6],size:[2.8,3.2],blocks:[],lot:[0,0,46,24],lights:[]},
  {id:'founders',own:true,name:'Founders Hall',title:'Empire University Founders Hall',area:'university',x:-425,y:0,z:-222,yaw:0,clear:[],door:[0,14.3],go:[0,17.8],size:[2.8,3.2],blocks:[],lot:[0,0,54,30],lights:[]},
  {id:'hallA',own:true,name:'Northstar Hall',title:'Northstar Residence Hall',area:'university',x:-489,y:0,z:-222,yaw:0,clear:[],door:[0,7.3],go:[0,10.6],size:[2.6,2.9],blocks:[],lot:[0,0,42,20],lights:[]},
  // the port (portPlan.js PT; insides portIn.js): the bar and the hiring hall share one building, a door each
  {id:'anchor',own:true,name:'The Anchor',title:'The Anchor',area:'port',x:1127.5,y:.15,z:262,yaw:Math.PI,clear:[],door:[1.9,8.2],go:[1.9,10.6],size:[2,2.8],blocks:[],lot:[0,0,13,16],lights:[]},
  {id:'dockhall',own:true,name:"Dockworkers' Hall",title:"Dockworkers' Hall, Local 214",area:'port',x:1113.5,y:.15,z:262,yaw:Math.PI,clear:[],door:[-3.3,8.2],go:[-3.3,10.6],size:[2.4,2.8],blocks:[],lot:[0,0,15,16],lights:[]},
  {id:'works',own:true,name:'Empire Works',title:'Empire Works',area:'port',x:944,y:.15,z:200,yaw:0,clear:[],door:[0,20.2],go:[0,22.8],size:[3.4,3.2],blocks:[],lot:[0,0,58,40],lights:[]},
  {id:'ware7',own:true,name:'Warehouse 7',title:'Warehouse 7',area:'port',x:1020,y:.15,z:180,yaw:0,clear:[],door:[17.4,21.2],go:[17.4,23.8],size:[2.4,2.8],blocks:[],lot:[0,0,58,42],lights:[]},
  {id:'hallB',own:true,name:'Oakhurst Hall',title:'Oakhurst Residence Hall',area:'university',x:-361,y:0,z:-222,yaw:0,clear:[],door:[0,7.3],go:[0,10.6],size:[2.6,2.9],blocks:[],lot:[0,0,42,20],lights:[]},
  // the city museum at the north end of Bindery Lane (pressPlan.js MUSEUM is the building; the inside museumIn.js): he goes in from the foot of its steps
  {id:'museum',own:true,name:'Empire City Museum',title:'Empire City Museum',area:'press',x:-226,y:.15,z:-397,yaw:Math.PI/2,clear:[],door:[0,21.5],go:[0,23.2],size:[12,4.2],blocks:[],lot:[0,3,42,38],lights:[]},
  // The Ice House, the baths at the lane's turning circle (pressPlan.js BATHS is the building; the inside spaIn.js)
  ...BATHS_OPEN?[{id:'spa',own:true,name:'The Ice House',title:'The Ice House',area:'press',x:-144,y:.15,z:-407,yaw:-Math.PI/2,clear:[],door:[1.6,12.4],go:[1.6,14.4],size:[3,3.4],blocks:[],lot:[0,0,30,24],lights:[]}]:[],
  // The Night Shift, the karaoke bar in the paper company's loft on Press Row (pressPlan.js pr_loft_c is the building; the inside karaokeIn.js)
  {id:'karaoke',own:true,name:'The Night Shift',title:'The Night Shift',area:'press',x:-219,y:.15,z:-278.7,yaw:Math.PI,clear:[],door:[-6.24,8.3],go:[-6.24,11.4],size:[3,4.2],blocks:[],lot:[0,0,26,16],lights:[]},
  // the country club on Empire Hills: the house and its porch are hillsLayout.js's pieces (tools/city/club.py), the inside clubIn.js
  {id:'club',own:true,name:'Country Club',title:'Empire Hills Country Club',live:true,shell:['club_house'],area:'empirewood',x:-1061,y:5.05,z:-577,yaw:Math.PI,clear:[],door:[0,11.2],go:[0,13.4],size:[2.6,3.2],blocks:[],lot:[0,0,42,24],lights:[]},
  // the Boathouse on Lake Serene (lakePlan.js BOATHOUSE; tools/city/lakeside.py); its other door is the launching dock
  {id:'boathouse',own:true,name:'The Boathouse',title:'The Boathouse',live:true,shell:['lk_boathouse'],area:'lakeside',x:BOATHOUSE.x,y:.16,z:BOATHOUSE.z,yaw:BOATHOUSE.yaw,clear:[],door:[0,5.2],go:[0,8.2],size:[2,2.6],blocks:[],lot:[0,0,15.4,11],lights:[]},
  // the Flamingo on Ocean Drive (beachPlan.js HOTELS; tools/city/deco.py; inside decoIn.js)
  {id:'flamingo',own:true,name:'The Flamingo',title:'The Flamingo Hotel',area:'beach',x:331,y:.18,z:EB.line-11,yaw:0,clear:[],door:[0,11.2],go:[0,14.6],size:[2.5,2.9],blocks:[],lot:[0,0,28,22],lights:[]},
  // Fort Empire (fortPlan.js FT; tools/city/fort.py; insides fortIn.js)
  {id:'forthq',own:true,name:'Fort Headquarters',title:'Fort Empire Headquarters',area:'fort',x:1216,y:.15,z:-1206,yaw:Math.PI,clear:[],door:[0,8.2],go:[0,12.8],size:[2.6,2.9],blocks:[],lot:[0,0,30,16],lights:[]},
  {id:'fortbarracks',own:true,name:'The barracks',title:'Fort Empire Barracks',area:'fort',x:1382,y:.15,z:-1209,yaw:Math.PI,clear:[],door:[0,6.7],go:[0,9.6],size:[2.4,2.6],blocks:[],lot:[0,0,34,13],lights:[]},
  {id:'fortmess',own:true,name:'The mess hall',title:'Fort Empire Mess Hall',area:'fort',x:1432,y:.15,z:-1208,yaw:Math.PI,clear:[],door:[0,9.2],go:[0,12.4],size:[3.4,2.8],blocks:[],lot:[0,0,30,18],lights:[]},
  {id:'fortarmoury',own:true,name:'The armory',title:'Fort Empire Armory',area:'fort',x:1348,y:0,z:-1262,yaw:0,clear:[],door:[0,7.2],go:[0,9.8],size:[3,3.1],blocks:[],lot:[0,0,20,14],lights:[]}];
export const venue=id=>VENUES.find(v=>v.id===id);
export function venueAt(v,lx,lz){return spin(v.x,v.z,v.yaw,lx,lz);}
// kept clear of the city's other buildings (world.js, before the frontage is filled)
export function venueLots(late=true){return [...VENUES.filter(v=>late||!v.late).map(v=>{const [cx,cz]=venueAt(v,v.lot[0],v.lot[1]);return {cx,cz,w:v.lot[2],d:v.lot[3],yaw:v.yaw};}),...modLots()];}
// does a lot's rectangle stand where one of the late ones goes?
export const onLate=b=>VENUES.some(v=>{if(!v.late)return false;const [cx,cz]=venueAt(v,v.lot[0],v.lot[1]);return b.x1>cx-v.lot[2]/2&&b.x0<cx+v.lot[2]/2&&b.z1>cz-v.lot[3]/2&&b.z0<cz+v.lot[3]/2;});
export const venueItems=()=>VENUES.flatMap(v=>v.own?[]:[{id:v.model,x:v.x,y:v.y||0,z:v.z,yaw:v.yaw,obb:v.blocks},...(v.props||[]).map(p=>({id:p.model,x:p.x,y:p.y||0,z:p.z,yaw:p.yaw,obb:p.obb}))]);
// no parked car or tree where one of those stands
export const venueProps=()=>VENUES.flatMap(v=>v.props||[]);
// the rectangles above, turned with the building, closed cell by cell (a turned building's bounding box would close half the street)
export function blockTurned(nav,it){for(const [bx,bz,hw,hd] of it.obb){const [x,z]=spin(it.x,it.z,it.yaw,bx,bz);nav.turned(x,z,hw,hd,it.yaw);}}
// what lights the pavement at its door after dark (main.js LampPools)
export function venueLights(){return VENUES.flatMap(v=>(v.lights||[[-2.9,11.2,5,7],[2.9,11.2,5,7]]).map(([a,b,r,k])=>{const [x,z]=venueAt(v,a,b);return {x,y:(v.y||0)+.05,z,r,k};}));}
// is this kerb spot in the way of a building's doors or drive? (world.js: palms and lamps skip it)
export const inWay=(x,z,m=0)=>onShop(x,z,m)||VENUES.some(v=>(v.clear||[]).some(([x0,z0,x1,z1])=>{const c=Math.cos(v.yaw),s=Math.sin(v.yaw),dx=x-v.x,dz=z-v.z,a=dx*c-dz*s,b=dx*s+dz*c;return a>x0-m&&a<x1+m&&b>z0-m&&b<z1+m;}));

// the clubs' own lamps after dark, exact (lampLight.js): one down each stone pier, the canopy's spots, the glow of the signs. In the building's own metres [x, height, z, strength, reach, colour]
const SPOT=[1,.74,.44],ON={crown:[...[-18.27,-14.25,-10.3,-6.35,6.35,10.3,14.25,18.27].map(x=>[x,3.05,13.62,3.4,4.4,SPOT]),...[-3,0,3].flatMap(x=>[13.9,15.6].map(z=>[x,4.0,z,6,6.5,SPOT])),[0,9.2,14.6,14,11,[1,.62,.24]],[0,7.4,14.4,8,7,[1,.24,.5]],[17.4,8.2,15.6,9,9,[1,.55,.3]],
  ...[-16.3,-12.3,-8.3,8.3,12.3,16.3].flatMap(x=>[[x,2.4,13.7,1.8,4,[1,.42,.26]],[x,5.9,13.75,2.4,4.4,SPOT]])],
  glow:[...[-17.27,-12.34,-7.41,-2.47,2.47,7.41,12.34,17.27].map(x=>[x,3.05,13.62,3.4,4.4,SPOT]),[-1.5,4.0,14.6,6,6,SPOT],[1.5,4.0,14.6,6,6,SPOT],[0,4.0,15.7,6,6.5,SPOT],[0,8.2,15.2,20,15,[1,.42,.30]],[0,6.3,14.6,8,8,[1,.22,.5]],[-7.4,2.2,13.9,3,5,[1,.5,.28]],[7.4,2.2,13.9,3,5,[1,.5,.28]],...[-14.8,-9.9,9.9,14.8].map(x=>[x,2.4,13.6,2.2,4.5,[1,.6,.34]]),[17.4,8,15,8,8,[.9,.34,.7]],...[-14.8,-9.9,9.9,14.8].map(x=>[x,5.7,13.7,2.4,4.4,SPOT])]};
export const clubLamps=()=>Object.entries(ON).flatMap(([id,L])=>{const v=venue(id);return L.map(([x,y,z,i,R,c])=>{const [a,b]=venueAt(v,x,z);return {p:[a,v.y+y,b],i,R,c};});});
