// The mod shops, one in each part of town (owner, 2026-12-27: "add the mod shops around the map"). The buildings are tools/city/modshop.py: a drive-in bay with a real workshop
// inside, the front +z in the model's own metres. This file is where they stand, what is solid in them and what their lamps light; modPlay.js is what happens inside.
const H=Math.PI/2;
export const SHOPS=[
  {id:'kingsway',model:'ms_brick',name:'Kingsway Customs',area:'alder',x:308,y:.15,z:184,yaw:0,hi:'Kingsway. Bring it in, let me look at it.'},
  {id:'neonlab',model:'ms_neon',name:'Neon District Auto Lab',area:'midtown',x:199,y:.15,z:-365,yaw:-H,hi:'Welcome to the Lab. What are we building?'},
  {id:'dockside',model:'ms_dock',name:'Dockside Motorworks',area:'port',x:1039.6,y:.02,z:213,yaw:0,hi:'Mind the hoist. What does she need?'},
  {id:'oceandrive',model:'ms_deco',name:'Ocean Drive Auto',area:'beach',x:218.2,y:.15,z:1484,yaw:H,hi:'Salt air is murder on paint. Roll it in.'},
  {id:'nightshade',model:'ms_goth',name:'Nightshade Garage',area:'gothcity',x:1837.7,y:.15,z:458,yaw:H,hi:'We do not ask where you have been.'}];
export const BAY={x:-3.2,hw:2.7,lift:-.2,front:7,apron:12.4,out:16.6};   // its open bay: the middle line, where a car stops, the door, the apron's end, where a car is left when it is done
export const spot=(s,a,b)=>{const c=Math.cos(s.yaw),q=Math.sin(s.yaw);return [s.x+a*c+b*q,s.z-a*q+b*c];};
export const local=(s,x,z)=>{const c=Math.cos(s.yaw),q=Math.sin(s.yaw),dx=x-s.x,dz=z-s.z;return [dx*c-dz*q,dx*q+dz*c];};
export const shop=id=>SHOPS.find(s=>s.id===id);
// solid: the tyre racks and west wall, the bench and back wall, the paint booth and the office, the cones and tyres outside
const OBB=[[-9.4,0,.62,7],[0,-6.35,10,.65],[5.45,0,4.6,7],[-6.2,7.34,.12,.12],[-.15,7.34,.12,.12],[.22,9.8,.2,1],[8.9,7.75,1.05,.4]];
export const modItems=()=>SHOPS.map(s=>({id:s.model,x:s.x,y:s.y,z:s.z,yaw:s.yaw,obb:OBB,area:s.area}));
// its ground, building and apron: nothing else is put there (venueSites.js venueLots, onLate, inWay)
export const LOT=[0,2.7,21,20.4];
export const modLots=()=>SHOPS.map(s=>{const [cx,cz]=spot(s,LOT[0],LOT[1]);return {cx,cz,w:LOT[2],d:LOT[3],yaw:s.yaw};});
export const onShop=(x,z,m=.5)=>SHOPS.some(s=>{if(Math.abs(x-s.x)>30||Math.abs(z-s.z)>30)return false;const [a,b]=local(s,x,z);return Math.abs(a)<10.5+m&&b>-7.5-m&&b<17+m;});
// open ground for the wheels and his feet, from the back wall out to the road (the pieces above shut their own part again)
export function modNav(nav){for(const s of SHOPS){const a=spot(s,-10.4,-7.6),b=spot(s,10.4,15);nav.block(Math.min(a[0],b[0]),Math.min(a[1],b[1]),Math.max(a[0],b[0]),Math.max(a[1],b[1]),1);}}
export const modLights=()=>SHOPS.flatMap(s=>[[BAY.x,-2.5,6,13],[BAY.x,3.2,5.5,12],[BAY.x,9.6,6,8],[4,9.4,5.5,6]].map(([a,b,r,k])=>{const [x,z]=spot(s,a,b);return {x,y:s.y+.05,z,r,k};}));
// no parked car across the bay
export const modClear=()=>SHOPS.map(s=>{const [x,z]=spot(s,BAY.x,15.4);return {x,z,r:4.6,reach:0};});
