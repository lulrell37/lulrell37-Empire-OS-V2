// The ground of Empire University (universityPlan.js has the numbers, sitekit.js the tools; the buildings are fronts.js items).
import {Site,round,rect,smooth,strip} from './sitekit.js';
import {fillPolys} from './roadmesh.js';
import {polygonClipping} from './roads.js';
import {hash} from './trees.js';
import {col} from './util.js';
import {UN,TOWN,UNI_KERB,PADS,WALKS,HUB_R,hubRing,HALLS,walkGap,hallGap,uniStalls,uniCars,HEDGE_Z} from './universityPlan.js';
const PI=Math.PI,h=hash;
export function buildUniversity(scene){const S=new Site(scene,'university',UNI_KERB),{white,yel}=S.C,[x0,z0,x1,z1]=UN.box,[HX,HZ]=UN.hub,L=UN.lot,R=UN.road,za=R.z-R.w/2,zb=R.z+R.w/2;
  // ---- College Avenue, the car park and the lane into it
  S.road(rect(x0-4,za,x1+4,zb),round(L.x0,L.z0-.3,L.x1,L.z1+.3,3),rect(UN.lane[0],L.z1-1,UN.lane[1],za+1));
  for(const s of [-1,1]){const lx=s<0?UN.lane[0]:UN.lane[1],o=[[lx,za-4]];for(let i=0;i<=8;i++){const t=i/8*PI/2;o.push([lx+s*4*(1-Math.cos(t)),za-4+4*Math.sin(t)]);}o.push([lx-s*1,za+.5],[lx-s*1,za-4],[lx,za-4]);S.road(o);}
  for(const [a,b,c,d] of PADS)S.pad(a,b,c,d,[.6,.6,.6,.6]);
  S.ps([[x0-4,R.z],[x1+4,R.z]],.12,yel,-.13);S.ps([[x0-4,R.z],[x1+4,R.z]],.12,yel,.13);
  for(const s of [-1,1])S.ps([[x0-4,R.z+s*(R.w/2-1.6)],[x1+4,R.z+s*(R.w/2-1.6)]],.12,white);
  S.zebra(HX-2.6,za+.3,HX+2.6,zb-.3,'x');for(const s of [-1,1])S.pr(HX+s*4.6-.22,s<0?R.z+.4:za+1.9,HX+s*4.6+.22,s<0?zb-1.9:R.z-.4,white);
  for(let x=x0+14;x<x1-10;x+=38)if(Math.abs(x-HX)>12){for(const [q,yaw] of [[1,PI/2],[-1,-PI/2]])S.text('🚲',x,R.z+q*(R.w/2-.8),1.1,1.1,{yaw});}
  S.pr(UN.lane[0]+.5,za-.9,(UN.lane[0]+UN.lane[1])/2-.2,za-.45,white);S.ps([[(UN.lane[0]+UN.lane[1])/2,za-1],[(UN.lane[0]+UN.lane[1])/2,L.z1+.4]],.1,yel);
  S.bays(L.a,L.a+L.n*L.stall,L.z0,L.z0+5.2,L.n);S.bays(L.a,L.a+L.n*L.stall,L.z1-5.2,L.z1,L.n);for(const s of uniStalls())if(s.access)S.access(s.x,s.z+.8);
  for(const x of [-380,-362])S.arrow(x,-125.3,PI/2);S.arrow(-353,-128.4,-PI/2);S.text('PERMIT ONLY',(UN.lane[0]+UN.lane[1])/2,za-6.4,5.4,1.1);
  // ---- the paths: brick-coloured paving with a stone edge, every path joined to the next in one piece
  const band=e=>polygonClipping.union(...WALKS.map(([w,P])=>[strip(P.length>4&&w<2.5?smooth(P):P,w+e)]),[strip(hubRing,0.01),].length?[hubRing.map(([x,z])=>[HX+(x-HX)*(1+e/2/HUB_R[1]),HZ+(z-HZ)*(1+e/2/HUB_R[1])])]:[]);
  const inner=band(0),outer=band(.44),sq=[];for(const [x,z] of WALKS[2][1].slice(0,4))sq.push([hubRing.map(([a,b])=>[x+(a-HX)*.27,z+(b-HZ)*.27])]);
  const pave=polygonClipping.union(inner,...sq),edge=polygonClipping.difference(polygonClipping.union(outer,...sq.map(([r],i)=>{const [x,z]=WALKS[2][1][i];return [r.map(([a,b])=>[x+(a-x)*1.09,z+(b-z)*1.09])];})),pave);
  fillPolys(S.b('brickway'),pave,.022,2,col('#f2ddd2'));fillPolys(S.b('stone'),edge,.03,1.6,col('#d9cfb8'));
  // the middle: rings of stone, and the eight winds
  const disc=(r,c,y)=>S.poly(hubRing.map(([x,z])=>[HX+(x-HX)*r/HUB_R[1],HZ+(z-HZ)*r/HUB_R[1]]),col(c),y);
  disc(7.2,'#6d2b26',.028);disc(7.0,'#d5c8ab',.031);disc(4.1,'#6d2b26',.036);
  for(let k=0;k<16;k++){const a=k*PI/8,l=k%4===0?6.9:k%2?5.4:6.2,s=Math.sin(a),q=Math.cos(a),w=k%4===0?.42:.26;S.poly([[HX+s*l,HZ+q*l],[HX+q*w+s*4,HZ-s*w+q*4],[HX-q*w+s*4,HZ+s*w+q*4],[HX+s*l,HZ+q*l]],col(k%4===0?'#7a2f2a':k%2?'#a98f63':'#8a6a45'),.034);}
  for(const [t,a] of [['N',PI],['S',0],['E',PI/2],['W',-PI/2]]){const x=HX+Math.sin(a)*8.05,z=HZ+Math.cos(a)*8.05;S.text(t,x,z,.9,.9,{c:'#5b2a22',yaw:a});}
  // ---- planting: an oak walk up the middle, elms round the quad, beds against the buildings, a hedge on the avenue
  const ok=(x,z,g=1.5,b=4)=>walkGap(x,z)>g&&hallGap(x,z)>b;
  for(let z=-124;z>-188;z-=12.4)for(const s of [-1,1]){const x=HX+s*12.4;if(Math.hypot(x-HX,z-HZ)>17&&ok(x,z,1.3))S.plant('oak_live',x,z,6+h(x,z,3)*.9,0);}   // set well back and kept low, so Founders Hall and its tower stand clear at the end of the walk
  for(let z=-130;z>-200;z-=11.6)for(const x of [-456.4,-393.6])if(ok(x,z,1.2,4.5)&&Math.abs(z-HZ)>6)S.plant(h(x,z,5)<.6?'tree_small_02':'oak_live',x,z,7+h(x,z,6)*1.8,0);
  for(const [x,z,t] of [[-446.6,-176,6.6],[-403.4,-146,6.8],[-478,-117.6-4,7],[-497,-121,8],[-474,-134,7.4],[-511,-133,9],[-516,-168,9.4],[-515,-190,8],[-467,-195,7],[-383,-193,7],[-338,-186,8.6],[-335,-160,8.2],[-336,-144,7.4]])if(ok(x,z,1.2,3.4))S.plant(h(x,z,8)<.55?'oak_live':'jacaranda_tree',x,z,t,0);
  // clipped shrubs and flowers under the windows, down each side of each hall, gaps for the doors
  const W=(k,pts)=>{const v=HALLS[k],c=Math.cos(v.yaw),s=Math.sin(v.yaw);for(const [lx,lz] of pts){const x=v.x+lx*c+lz*s,z=v.z-lx*s+lz*c;if(walkGap(x,z)<.5||hallGap(x,z)<.45)continue;const t=h(lx,lz,v.x);S.plant(t<.5?'shrub_02':t<.8?'shrub_04':'shrub_01',x+(t-.5)*.3,z+(h(lz,lx,3)-.5)*.3,.7+h(x,z,4)*.45,.03);}};
  const row=(a,b,z,st=1.35)=>{const o=[];for(let x=a;x<=b;x+=st)o.push([x,z]);return o;},side=(x,a,b,st=1.4)=>{const o=[];for(let z=a;z<=b;z+=st)o.push([x,z]);return o;};
  W('founders',[...row(-25,-17,13.3),...row(17,25,13.3),...row(-15.4,-5.4,11.1),...row(5.4,15.4,11.1),...row(-25,-2.4,-11.1),...row(2.4,25,-11.1),...side(-27.2,-9,11),...side(27.2,-9,11)]);
  W('library',[...row(-18.4,-4.6,12.9),...row(4.6,18.4,12.9),...row(-19,19,-12.1),...side(-21.2,-10,10),...side(21.2,-10,10)]);
  W('science',[...row(-21,-3.2,10.5),...row(3.2,12,10.5),...row(-21,-2.2,-10.1),...row(2.2,21,-10.1),...side(-23.2,-8,8),...side(23.2,-8,1)]);
  for(const k of ['hallA','hallB'])W(k,[...row(-19,-3.2,8.1),...row(3.2,19,8.1),...row(-19,-2,-8.1),...row(2,19,-8.1),...side(-21.2,-6,6),...side(21.2,-6,6)]);
  for(let x=-517;x<-391;x+=1.15)if(Math.abs(x-HX)>13.6)S.plant(h(x,4,9)<.8?'shrub_02':'shrub_01',x,HEDGE_Z+(h(x,5,9)-.5)*.2,.95+h(x,6,9)*.2,.05);
  for(let x=-389;x<-336;x+=1.7)S.plant('shrub_02',x,L.z0-1.5+(h(x,7,9)-.5)*.3,.9+h(x,8,9)*.3,.05);
  // ---- Collegetown over the avenue: the raised block, its brick square with a stone edge, a clipped hedge and elms behind it, oaks either side
  {const [a,b,c,d]=TOWN.pad,[p,q,r,t]=TOWN.square,y=UNI_KERB;S.pad(a,b,c,d,[1.2,1.2,1.2,1.2]);S.flat('stone',rect(p,q,r,t),y+.012,1.6,'#d9cfb8');S.flat('brickway',rect(p+.35,q+.35,r-.35,t-.35),y+.02,2,'#f2ddd2');
    for(let x=a+.6;x<c;x+=1.15)S.plant(h(x,14,9)<.8?'shrub_02':'shrub_01',x,d+.8+(h(x,15,9)-.5)*.2,.95+h(x,16,9)*.25,.05);
    for(let x=a+4;x<c;x+=11.8)S.plant(h(x,3,21)<.6?'oak_live':'jacaranda_tree',x,d+6+h(x,3,22)*3,7.6+h(x,4,22)*2.2,0);}
  for(let x=x0+6;x<x1-4;x+=12.4)if(x<TOWN.pad[0]-4||x>TOWN.pad[2]+4)S.plant('oak_live',x,zb+4+h(x,3,12)*1.4,7.4+h(x,4,12)*2,0);
  S.finish(uniCars());return S;}
// the street's lamps: the car park and the avenue (street.js draws them); the walks have the campus's own, UNI_LAMPS
export function universityLamps(){const o=[],add=(x,z,dx,dz)=>o.push({x,z,dir:[dx,dz],style:'airport'});
  for(const x of [-376,-352])add(x,-136.5,0,1);for(const x of [-510,-478,-446,-404,-372,-331])add(x,-110.3,0,1);for(const x of [-456,-440,-409,-392])add(x,-98,0,-1);return o;}
