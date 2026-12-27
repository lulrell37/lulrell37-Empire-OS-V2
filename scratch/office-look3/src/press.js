// The ground of Press Row (pressPlan.js has the layout; Press Street and Bindery Lane are roads.js's; the buildings are fronts.js items). Brick walks and yards, gravel under the tables, old rails still in the ground.
import * as THREE from 'three';
import {Site,round,rect} from './sitekit.js';
import {hash as h} from './trees.js';
import {PR,KERB_Y as Y,HOUSES,YARDS,LOTN,LOTS,lotCars,MUSEUM,MZ_PLAZA,inMuseum,BATHS,BATHS_OPEN,inBaths} from './pressPlan.js';
const PI=Math.PI;
export function buildPress(scene){const S=new Site(scene,'press',Y),{white,yel}=S.C,y=Y+.012,[X0,Z0,X1,Z1]=PR.box,T=PR.ST,L=PR.LANE,l=PR.line,e=PR.edge,box=(k,x0,z0,x1,z1,c,up=0,t=2.2)=>S.flat(k,rect(Math.min(x0,x1),Math.min(z0,z1),Math.max(x0,x1),Math.max(z0,z1)),y+up,t,c);
  const pad=(...a)=>S.pad(...a,1,{top:'soil',y:Y});// (cut back round the two turning circles, Press Street's west end and Bindery Lane's north end)
  const B=14.2,wx=-284+B,nz=-392+B;pad(X0,Z0,L-B,nz);pad(X0,nz,L-l,T-B);pad(wx,T-B,L-l,T-e);pad(L+B,Z0,X1,nz);pad(L+l,nz,X1,T-e);pad(wx,T+e,X1,T+B);pad(X0,T+B,X1,Z1);
  // hard ground: brick along the street, worn concrete round the buildings, packed gravel in the yards
  const BR='#a98f80',CO='#8f8b82';box('brickway',wx,T-e-.2,L-l,T-l-3.2,BR);box('brickway',L+l,T-e-.2,X1-1,T-l-3.2,BR);box('brickway',wx,T+e+.2,X1-1,T+l+5.8,BR);
  box('stone',-124,T-l-3.2,X1-1.4,-331,CO,.001);box('court',-166.6,T-l-3,-147,-334.6,'#a3a29c',.001,5);box('stone',-219,T-l-3.2,L-l,-338.4,CO,.001);box('stone',-266,-342,-240,T-l-3,CO,.001);box('stone',-168,-284.4,-94,-262,CO,.001);box('stone',-235,-284.4,-203,-262,CO,.001);box('stone',L-l-1.4,-371,L-l-20,-341,CO,.001);
  for(const [x0,z0,x1,z1] of [[-239,-337.6,-219.2,-313.4],[-146,-338,-121.6,-313.4],[-277,-289.4,-240,-258]])S.flat('gravel',round(x0,z0,x1,z1,1.2),y+.003,2.4,'#b1a68f');
  // the old rail spur: two rails set flush in the brick, running in to the food hall's dock and lost under the lot
  {const m=new THREE.MeshStandardMaterial({color:'#6b625a',metalness:.75,roughness:.42}),g=[];for(const q of [-.72,.72])for(const [x0,x1,z] of [[-236,-94,-259.4]]){const b=new THREE.Mesh(new THREE.BoxGeometry(x1-x0,.02,.07),m);b.position.set((x0+x1)/2,y+.012,z+q);b.receiveShadow=true;S.add(b,'rail');}box('stone',-236,-260.9,-94,-257.9,'#77716a',.004);}
  // the museum's forecourt: pale flags in a brick border, a walk round the building, clipped beds against the walls, a gravel apron at its art dock
  {const [a,b,c,d]=MZ_PLAZA,m=MUSEUM;box('brickway',a-.6,b-.6,c,d+.6,BR,.001);box('stone',a+.4,b+.4,c-1,d-.4,'#b9b2a2',.003,2.6);box('stone',m.x-14.6,m.z-22.6,a,m.z+22.6,'#a39c8d',.0005,2.6);box('court',m.x-24,m.z-16,m.x-14.6,m.z-7,'#a3a29c',.001,5);box('court',m.x-24,m.z-16,m.x-20,-364,'#a3a29c',.0012,5);box('court',m.x-24,-368,L-l-20,-364,'#a3a29c',.0012,5);
    for(const s of [-1,1]){const z0=m.z+s*9.4,z1=m.z+s*20;S.flat('soil',rect(m.x+13.5,Math.min(z0,z1),m.x+16.1,Math.max(z0,z1)),y+.006,1.4,'#4d4132');for(let z=Math.min(z0,z1)+.5;z<Math.max(z0,z1);z+=.72){S.plant('shrub_04',m.x+14.3,z,.75+h(z,s,51)*.2,.02);S.plant('shrub_02',m.x+15.5,z+.3,.4+h(z,s,52)*.15,.02);}
      S.plant("street_fig",m.x+27.4,m.z+s*14.2,7.4+h(15,s,53)*1.4,.06);S.flat('soil',rect(m.x+26.6,m.z+s*14.2-.8,m.x+28.2,m.z+s*14.2+.8),y+.006,1.4,'#5b4d3c');}}
  // the Ice House: brick from the circle to its door, flags round it, grasses against the brick, two trees either side of the way in
  if(BATHS_OPEN){const b=BATHS,fx=b.x-b.hd;box('brickway',-164.6,b.z-8,fx,b.z+8,BR,.001);box('stone',fx-3.4,b.z-b.hw-1.4,fx,b.z+b.hw+1.4,'#a39c8d',.0016,2.6);box('stone',fx,b.z-b.hw-1.6,b.x+b.hd+1.6,b.z+b.hw+1.6,'#a39c8d',.0005,2.6);
    for(const s of [-1,1]){const z=b.z+s*11.6;S.flat('soil',rect(fx-6.2,z-3,fx-3.6,z+3),y+.006,1.4,'#4d4132');S.plant('street_gum',fx-4.9,z+s*1.4,7.6+h(z,s,55)*1.4,.06);for(let i=0;i<9;i++)S.plant(i%3?'shrub_02':'shrub_04',fx-5.9+(i%3)*.95,z-2.6+Math.floor(i/3)*2.1,.4+h(i,s,56)*.35,.03);}}
  // the lots
  for(const [[x0,z0,x1,z1],k] of [[LOTN,0],[LOTS,1]]){S.flat('court',rect(x0,z0,x1,z1),y+.002,6,'#a9a8a2');for(let i=0;i<10;i++){const px=x0+2+h(i,k,31)*(x1-x0-4),pz=z0+2+h(i,k+2,31)*(z1-z0-4),w=.5+h(i,k+3,31)*1.8;S.flat('patch',round(px-w,pz-w*.45,px+w,pz+w*.45,.2,3),y+.005,3,'#ffffff');}}
  {const [x0,z0,x1,z1]=LOTN;S.flat('court',rect(L+l-1.4,-369.4,x0+.1,-363),y+.002,6,'#a9a8a2');for(let i=0;i<=11;i++){const x=x0+.95+i*3.1;S.pr(x-.05,z0+.1,x+.05,z0+5.3,white,y+.01);S.pr(x-.05,z1-5.3,x+.05,z1-.1,white,y+.01);S.pr(x-.05,z0+12.8,x+.05,z0+23,white,y+.01);}S.pr(x0+.95,z0+17.85,x0+35,z0+17.95,white,y+.01);S.access(x0+2.5,z0+2.6);}
  {const [x0,z0,x1,z1]=LOTS;S.flat('court',rect(-188.4,T+e-1.6,-182,z0+.1),y+.002,6,'#a9a8a2');for(let i=0;i<=9;i++){const z=z0+5.85+i*3.1;S.pr(x0+.1,z-.05,x0+5.4,z+.05,white,y+.01);S.pr(x1-5.4,z-.05,x1-.1,z+.05,white,y+.01);}S.arrow(-187,z0+9,0,white);S.arrow(-183.4,z0+22,PI,white);S.access(x0+2.8,z0+7.4,PI/2);}
  // trees in the brick, grasses where the yards meet the walls, weeds along the rails, rough edges
  for(const [x,s] of [[-238.6,-1],[-222,-1],[-140.8,-1],[-124.6,-1],[-236.6,1],[-202.6,1],[-167.6,1],[-126.2,1],[-272,1]]){const z=T+s*(l+1.1);S.flat('soil',rect(x-.8,z-.8,x+.8,z+.8),y+.004,1.4,'#5b4d3c');S.plant('street_fig',x,z,6.4+h(x,s,3)*1.8,.08);}
  for(const [x,z,H] of [[-222,-334,7.5],[-237,-334.6,6.4],[-143.6,-335,6.8],[-124,-336,7.4],[-275,-260.6,8],[-242,-260.4,7]])S.plant('street_gum',x,z,H,.08);
  for(let i=0;i<70;i++){const x=-234+h(i,1,41)*138,z=-259.4+(h(i,2,41)-.5)*2.6;S.plant('shrub_02',x,z,.1+h(i,3,41)*.16,.03);}
  for(const [x0,x1,z] of [[-238.4,-219.8,-337],[-145.4,-122.2,-337.4],[-276,-241,-258.6]])for(let x=x0;x<x1;x+=1.3)S.plant(h(x,z,5)<.5?'shrub_04':'shrub_02',x,z+(h(x,z,6)-.5)*.6,.5+h(x,z,7)*.5);
  const K=['oak_live','street_gum','street_fig','tree_small_02'],tree=(x,z,H)=>inMuseum(x,z,4)||inBaths(x,z,2.6)||S.plant(K[Math.floor(h(x,z,8)*4)],x,z,H,.08);
  for(let x=X0+4;x<X1-3;x+=8.8){if(h(x,1,14)<.8&&Math.abs(x-L)>13)tree(x+(h(x,2,14)-.5)*4,Z0+3+h(x,6,14)*5,7+h(x,3,14)*5);if(h(x,4,14)<.8)tree(x+(h(x,5,14)-.5)*3,Z1-2.4,7+h(x,7,14)*4);}
  for(let z=Z0+12;z<Z1-6;z+=8.6)if(Math.abs(z-T)>14)for(const s of [0,1])if(h(s,z,15)<.75)tree(s?X1-2:X0+3+h(z,s,17)*8,z,7+h(z,s,18)*4.5);
  for(let i=0;i<90;i++){const x=X0+4+h(i,8,14)*116,z=Z0+4+h(i,9,14)*74;if(Math.abs(x-L)<13||x>L-32&&z>-376||inMuseum(x,z,3)||inBaths(x,z,2)||x>L-54&&x<L-40&&z>-372||x<-246&&x>-251)continue;S.plant(h(i,1,15)<.3?'tree_small_02':'shrub_02',x,z,h(i,1,15)<.3?4+h(i,2,15)*3:.4+h(i,3,15)*.8,.06);}
  S.finish(lotCars());return S;}
