// The ground of Alder Heights (alderPlan.js has the layout; Alder Avenue, Juniper Street and Rowan Street are roads.js's; the buildings are fronts.js items).
import {Site,round,rect} from './sitekit.js';
import {hash as h} from './trees.js';
import {AH,KERB_Y as Y,HOUSES,SHOPS,doorsOf,driveOf,lotCars,LOTE,LOTW,spot} from './alderPlan.js';
const PI=Math.PI;
export function buildAlder(scene){const S=new Site(scene,'alder',Y),{white}=S.C,y=Y+.012,[X0,Z0,X1,Z1]=AH.box,A=AH.AVE,J=AH.JUN,R=AH.ROW,l=AH.line,e=AH.edge;
  const lawn=(x0,z0,x1,z1,r=1)=>S.pad(x0,z0,x1,z1,r,{top:'soil',y:Y}),way=(x0,z0,x1,z1,c='#b4b1a8',k='stone')=>S.flat(k,rect(Math.min(x0,x1),Math.min(z0,z1),Math.max(x0,x1),Math.max(z0,z1)),y,1.9,c);
  lawn(X0,Z0,A-l,J-e);lawn(A+l,Z0,X1,J-e);lawn(X0,J+e,A-l,R-e);lawn(A+l,J+e,X1,R-e);lawn(X0,R+e,X1,Z1);
  // the shops' walk: brick from the kerb to the fronts, worn paving behind; the library's forecourt
  for(const s of [-1,1]){const x0=A+s*(l-1.2),x1=A+s*(l+2.2);S.flat('brickway',rect(Math.min(x0,x1),s<0?107.6:138.6,Math.max(x0,x1),J-e-.2),y+.001,2.2,'#c9b9ab');}
  S.flat('brickway',rect(A-l-4.4,174,A-l,191.4),y+.0015,2.2,'#c9b9ab');
  // the square: lawn with crossing brick walks, a round bed in the middle under one big tree
  S.flat('brickway',rect(A+l-1,106.4,381,108.4),y+.001,2.2,'#c9b9ab');S.flat('brickway',rect(A+l-1,131.6,381,133.8),y+.001,2.2,'#c9b9ab');S.flat('brickway',rect(379.4,107,381.4,133.6),y+.001,2.2,'#c9b9ab');S.flat('brickway',rect(A+l-1,107,A+l+3.2,133.6),y+.001,2.2,'#c9b9ab');
  const ring=(x,z,r,n=30)=>{const o=[];for(let i=0;i<=n;i++)o.push([x+Math.cos(i/n*2*PI)*r,z+Math.sin(i/n*2*PI)*r]);return o;};S.flat('brickway',ring(374.7,120,4.6),y+.002,2.2,'#bda898');S.flat('soil',ring(374.7,120,3),y+.004,2,'#6f5c43');for(const q of [-1,1])S.flat('brickway',rect(373.8,120+Math.min(q*4,q*12.4),375.6,120+Math.max(q*4,q*12.4)),y+.001,2.2,'#c9b9ab');
  S.plant('oak_live',374.7,120,10.5,.08);for(let i=0;i<14;i++){const a=i/14*2*PI;S.plant(i%2?'shrub_02':'shrub_04',374.7+Math.cos(a)*2.4,120+Math.sin(a)*2.4,.42+h(i,1,3)*.2);}for(const [x,z] of [[367.6,114.4],[367.6,126],[378,114.8],[378,125.6]])S.plant('tree_small_02',x,z,5.4+h(x,z,2)*1.6,.08);
  // the two lots behind the shops, one way in off each side of Juniper Street
  for(const [[x0,z0,x1,z1],s] of [[LOTE,1],[LOTW,-1]]){S.flat('court',rect(x0,z0,x1,z1),y+.002,6,'#b9b8b2');const xm=(x0+x1)/2,n=Math.floor((z1-z0-2)/3);for(let i=0;i<=n;i++){const z=z0+2.1+i*3;S.pr(x0+.2,z-.05,x0+5.6,z+.05,white,y+.01);S.pr(x1-5.6,z-.05,x1-.2,z+.05,white,y+.01);}S.arrow(xm,z0+16,0,white);S.arrow(xm,z1-14,PI,white);S.access(x0+2.8,z0+3.6,PI/2);
    S.flat('court',rect(xm-3.2,z1-.1,xm+3.2,J-e+1.4),y+.002,6,'#b9b8b2');for(let i=0;i<9;i++){const px=x0+2+h(i,s,31)*(x1-x0-4),pz=z0+2+h(i,s+2,31)*(z1-z0-4),w=.5+h(i,s+3,31)*1.7;S.flat('patch',round(px-w,pz-w*.45,px+w,pz+w*.45,.2,3),y+.005,3,'#ffffff');}
    way(s>0?A+l+13:x1,z0,s>0?x0:A-l-13,z1,'#9d9a91');for(let i=0;i<6;i++){const x=s>0?x1+1.4:x0-1.4,z=z0+3+i*(z1-z0-6)/5;S.plant(i%2?'street_fig':'tree_small_02',x,z,6+h(x,z,3)*2,.08);for(let k=0;k<4;k++)S.plant(k%2?'shrub_02':'shrub_04',x,z+1.4+k*1.3,.7+h(i,k,4)*.3);}}
  // every house: its path, its drive, a hedge or bare lawn, the tree out front, the yard behind
  HOUSES.forEach((b,i)=>{const f=b.f,z0=(b.st==='J'?J:R)-f*e,d=driveOf(b),dc=['#a5a39b','#b3b0a7','#97948c'][i%3];
    for(const [x,z] of doorsOf(b))way(x-.62,z-f*.9,x+.62,z0,'#b9b5aa');way(d.x-1.5,d.z0+f*1.2,d.x+1.5,d.z1,dc);S.pr(d.x-.02,d.z0,d.x+.02,d.z1,'#77746c',y+.004);
    const at=(a,q)=>spot(b,a,q),front=b.hd+b.p,T=(k,a,q,H)=>{const [x,z]=at(a,q);if(x>X0+1&&x<X1-1)S.plant(k,x,z,H,.08);};
    // back yard: one tree, shrubs on the line, a rough edge
    T(h(i,1,5)<.5?'oak_live':'street_fig',(h(i,2,5)-.5)*7,-b.hd-6.6-h(i,3,5)*1.6,7+h(i,4,5)*3.5);for(let k=0;k<5;k++)T(k%2?'shrub_02':'shrub_04',-b.hw-1.6+h(i,k,6)*.5,-b.hd+k*2.4-2,.8+h(k,i,7)*.5);
    if(h(i,5,5)<.55)T(h(i,6,5)<.5?'tree_small_02':'jacaranda_tree',-b.hw+.8,front+3.0,4.6+h(i,7,5)*1.4);
    if(h(i,8,5)<.4)for(let k=0;k<9;k++){const a=-b.hw+k*(b.hw*2)/8;if(!doorsOf(b).some(([x])=>Math.abs(x-at(a,0)[0])<1.1))T('shrub_04',a,front+3.9,.55+h(k,i,8)*.12);}
    for(let k=0;k<5;k++)T('shrub_02',(h(i,k,9)-.5)*b.hw*2,-b.hd-2-h(k,i,9)*6,.12+h(i,k,10)*.16);});
  // rough grass and trees round the edge
  for(let x=X0+4;x<X1-3;x+=8.6){if(h(x,1,14)<.8)S.plant(['oak_live','street_fig','street_gum'][Math.floor(h(x,2,14)*3)],x+(h(x,3,14)-.5)*3,Z1-2,7+h(x,4,14)*4,.08);if(Math.abs(x-A)>19&&h(x,5,14)<.7)S.plant(h(x,6,14)<.5?'oak_live':'tree_small_02',x,Z0+1.8,6+h(x,7,14)*4,.08);}
  for(let z=Z0+8;z<Z1-6;z+=9)for(const s of [0,1]){if([J,R].some(q=>Math.abs(z-q)<13))continue;if(h(s,z,15)<.6)S.plant(h(z,s,16)<.5?'oak_live':'street_fig',s?X1-1.4:X0+1.4,z,6.5+h(z,s,17)*3.5,.08);}
  S.finish(lotCars());return S;}
