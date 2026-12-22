// Where the public buildings stand (venues.js builds the insides). Numbers only, so the map, the city's lots and the tests can read it.
// where each stands: the model's origin, its yaw (0 = facing south), the tap box of the entrance, where he stands to go in, and the plain
// rectangles nobody can walk through ([x, z, half-width, half-depth], in the building's own coordinates)
const spin=(x,z,yaw,lx,lz)=>[x+lx*Math.cos(yaw)+lz*Math.sin(yaw),z-lx*Math.sin(yaw)+lz*Math.cos(yaw)];
export const VENUES=[{id:'police',model:'precinct',name:'Police precinct',title:'Empire City Police, 1st Precinct',area:'city',x:-134.16,y:.15,z:-129.7,yaw:-.4,clear:[[-2.4,9,2.4,18]],door:[0,9.4],go:[0,12.0],size:[3.4,3.2],
  blocks:[[0,0,13.1,8.6],[14.8,4.1,1.9,3.7],[0,9.75,3,1.25],[-8,9.1,4.8,.62],[8,9.1,4.8,.62]],lot:[1.6,1.6,33.4,21.5]},
  // Empire General, set back from General Avenue behind its drop-off; the ambulance bay is on its east side (2026-12-22)
  {id:'hospital',model:'hospital',name:'Empire General Hospital',title:'Empire General Hospital',area:'midtown',x:128,y:.15,z:-357,yaw:0,clear:[[-4,10,4,30],[19.5,-1,27.7,30]],   // clear: no palm or lamp in front of the doors or on the ambulance drive
  door:[0,11.4],go:[0,13.2],size:[3.2,3.2],
  blocks:[[0,1,20.1,10.1],[-14.3,12.5,5.3,.95],[14.3,12.5,5.3,.95],[-13.4,17.6,4.4,.85],[13.4,17.6,4.4,.85],[-16.9,14.1,1,.4],[-11.7,14.1,1,.4],[11.7,14.1,1,.4],[16.9,14.1,1,.4],
    ...[-6.2,6.2].flatMap(x=>[12.8,17.4].map(z=>[x,z,.45,.45])),[26.1,.7,.25,.25],[26.1,8.5,.25,.25]],lot:[3,5,60,31],
  lights:[[-4.4,13,6,9],[4.4,13,6,9],[0,17,6,9],[23.3,3,6,9],[23.3,7,6,9]]}];
export const venue=id=>VENUES.find(v=>v.id===id);
export function venueAt(v,lx,lz){return spin(v.x,v.z,v.yaw,lx,lz);}
// kept clear of the city's other buildings (world.js, before the frontage is filled)
export function venueLots(){return VENUES.map(v=>{const [cx,cz]=venueAt(v,v.lot[0],v.lot[1]);return {cx,cz,w:v.lot[2],d:v.lot[3],yaw:v.yaw};});}
export const venueItems=()=>VENUES.map(v=>({id:v.model,x:v.x,y:v.y||0,z:v.z,yaw:v.yaw,obb:v.blocks}));
// the rectangles above, turned with the building, closed cell by cell (a turned building's bounding box would close half the street)
export function blockTurned(nav,it){const c=nav.cell/2;for(const [bx,bz,hw,hd] of it.obb)for(let a=-hw;a<=hw+1e-6;a+=c)for(let b=-hd;b<=hd+1e-6;b+=c){const [x,z]=spin(it.x,it.z,it.yaw,bx+a,bz+b);nav.block(x-.01,z-.01,x+.01,z+.01,0);}}
// what lights the pavement at its door after dark (main.js LampPools)
export function venueLights(){return VENUES.flatMap(v=>(v.lights||[[-2.9,11.2,5,7],[2.9,11.2,5,7]]).map(([a,b,r,k])=>{const [x,z]=venueAt(v,a,b);return {x,y:(v.y||0)+.05,z,r,k};}));}
// is this kerb spot in the way of a building's doors or drive? (world.js: palms and lamps skip it)
export const inWay=(x,z,m=0)=>VENUES.some(v=>(v.clear||[]).some(([x0,z0,x1,z1])=>{const c=Math.cos(v.yaw),s=Math.sin(v.yaw),dx=x-v.x,dz=z-v.z,a=dx*c-dz*s,b=dx*s+dz*c;return a>x0-m&&a<x1+m&&b>z0-m&&b<z1+m;}));
