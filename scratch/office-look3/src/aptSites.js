// Where the four city apartments' buildings stand and where their glass is (aptPlans.js has the rooms, tools/city/apts.py the models). Numbers only, so the map
// (world.js) and the models outside (fronts.js) can read them.
export const HX=14,HZ=11,LOBBY_H=4.2,APT_H=3.3;
// the buildings: where each stands (block centre), how high the apartment is, its name over the door, and where its glass is on the two floors ([from, to, kind] along each side)
const s=(a,b,o={})=>[a,b,'s',{sill:.7,h:2.7,...o}],g=(a,b)=>[a,b,'g'];
export const APTS={
  apt_ara:{name:'The Obsidian',owner:'ara',door:0,title:"A.R.A.'s apartment",x:25,z:-75,y:64.8,lift:[0,-7.4,'s'],core:[-3,-11,3,-7.4],
    glass:[{S:[g(-13,-7),g(-5.4,5.4),g(7,13)],N:[],W:[s(5,7),s(-6,-4)],E:[s(5,7)]},{S:[g(-13,-5),g(-3.4,7.4),g(8.6,13.4)],N:[g(4,13),s(-12,-9)],W:[g(3.4,10.2),s(-8,-5)],E:[g(3.4,10.2),g(-1.8,1.8),s(-8,-5)]}]},
  apt_koby:{name:'Harbor White',owner:'koby',door:0,title:"Koby's apartment",x:-25,z:-75,y:43.2,lift:[10.4,0,'w'],core:[10.4,-3,14,3],
    glass:[{S:[g(-13,-7),g(-5,9.4)],N:[s(-12,-9),s(5,8)],W:[g(1,9)],E:[s(-9,-6)]},{S:[g(-13,-6),g(-4,13)],N:[s(-12.6,-9.8),s(-3,1),s(6,9.6,{sill:1.1,h:2.2})],W:[g(6.4,10.2),s(-.7,.7),s(-7,-4.4)],E:[g(4,10.2),s(-9.4,-7)]}]},
  apt_aisha:{name:'The Lexington',owner:'aisha',door:-0.8,title:"A.I.S.H.A.'s apartment",x:75,z:-26.5,y:36,lift:[-10.4,0,'e'],core:[-14,-3,-10.4,3],
    glass:[{S:[s(-9.4,-6.6,{sill:.3,h:3.4}),g(-3.8,2.2),s(6.4,9,{sill:.3,h:3.4}),s(10.4,13,{sill:.3,h:3.4})],N:[s(-3,-.6),s(.8,3.2),s(7,9.4),s(10.6,13)],W:[],E:[s(-8,-5.6),s(3,5.4),s(7,9.4)]},
      {S:[s(-12.8,-10,{sill:.2,h:2.9}),s(-8.6,-5.8,{sill:.2,h:2.9}),s(-4.4,-1.6,{sill:.2,h:2.9}),s(4,6.8,{sill:.2,h:2.9}),s(9,11.8,{sill:.2,h:2.9})],N:[s(-12,-9.4),s(-8.2,-5.6),s(-2.2,.4,{sill:1.1,h:2.3}),s(6.2,8.2),s(10.8,12.8)],W:[s(4.4,6.4),s(7.8,9.8),s(-8.4,-5.8)],E:[s(-8.2,-5.6),s(5.4,8,{sill:.2,h:2.9})]}]},
  apt_deandre:{name:'The Foundry Lofts',owner:'deandre',door:-3.8,title:"DeAndre's loft",x:-75,z:-25,y:25.2,lift:[-11,-7.4,'s'],core:[-14,-11,-8,-7.4],
    glass:[{S:[s(-12.6,-9,{sill:.5,h:3.3}),g(-6.4,-1.2),g(5,13)],N:[s(6,8.4),s(10,12.4)],W:[s(-2,1),s(4,7)],E:[s(3,6),s(-6,-3)]},
      {S:[s(-13,-9.6,{sill:.4,h:2.95}),s(-8.4,-5,{sill:.4,h:2.95}),s(-3.8,-.4,{sill:.4,h:2.95}),s(2.6,5.4),s(8.4,12,{sill:.4,h:2.95})],N:[s(-5.6,-2,{sill:1.1,h:2.5}),s(5.6,8),s(10,13)],W:[s(-1.8,1,{sill:.4,h:2.95}),s(4.4,8.4,{sill:.4,h:2.95})],E:[s(6.4,9.6),s(-8,-5)]}]}};
export const APT_IDS=Object.keys(APTS);
// what stands there: the lobby storeys, the shaft, the apartment with the crown
export const aptItems=()=>APT_IDS.flatMap(id=>['base','shaft','top'].map(k=>({id:'ap_'+id.slice(4)+'_'+k,apt:id,x:APTS[id].x,y:.15,z:APTS[id].z,yaw:0,area:'city'})));
// a city lot in one of their blocks, or standing over their ground or forecourt: nothing is built on it. b: {x0,z0,x1,z1}
export const onApt=b=>APT_IDS.some(id=>{const A=APTS[id],cx=(b.x0+b.x1)/2,cz=(b.z0+b.z1)/2;return Math.abs(cx-A.x)<18&&Math.abs(cz-A.z)<18||b.x1>A.x-HX-1&&b.x0<A.x+HX+1&&b.z1>A.z-HZ-1&&b.z0<A.z+HZ+5;});
// the way in stays clear of palms, lamps and stands
export const byAptDoor=(x,z,m=0)=>APT_IDS.some(id=>{const A=APTS[id];return Math.abs(x-A.x-A.door)<3.4+m&&z>A.z+HZ-m&&z<A.z+HZ+9+m;});
