// The ground of Linwood Courts (courtsPlan.js has the layout; Marsh Street and Linwood Drive are roads.js's; the buildings are fronts.js items).
import {Site,round,rect} from './sitekit.js';
import {hash as h} from './trees.js';
import {HC,KERB_Y as Y,COURTS,homes,doorsOf,spot,lotCars,CENTER,BALL,PLAY,BOILER,GARDEN,PLAZA,LOT,PYLON} from './courtsPlan.js';
const PI=Math.PI;
export function buildCourts(scene){const S=new Site(scene,'courts',Y),{white,yel,blue}=S.C,y=Y+.012,[X0,Z0,X1,Z1]=HC.box,D=HC.DRIVE,e=HC.edge,M0=HC.MARSH-HC.line,M1=HC.MARSH+HC.line;
  const lawn=(x0,z0,x1,z1,r=1)=>S.pad(x0,z0,x1,z1,r,{top:'soil',y:Y}),way=(x0,z0,x1,z1,c='#a9a69c')=>S.flat('stone',rect(Math.min(x0,x1),Math.min(z0,z1),Math.max(x0,x1),Math.max(z0,z1)),y,1.9,c);
  lawn(X0,Z0,M0,D-e);lawn(X0,D+e,M0,Z1);lawn(M1,Z0,X1,D-e);lawn(M1,D+e,X1,Z1);
  const blob=(x,z,r,s,k='soil',c='#8d7a55',up=.002)=>{const o=[],n=11;for(let i=0;i<n;i++){const t=i/n*2*PI,q=r*(.55+h(s,i,67)*.65);o.push([x+Math.cos(t)*q,z+Math.sin(t)*q*.8]);}o.push(o[0]);S.flat(k,o,y+up,2.2,c);};
  for(const c of COURTS){const z=c.z;
    // the walks: up the middle to the flats, one along each side, a spur to every door, one behind the homes; older slabs a shade off
    way(c.x-1.1,z(e),c.x+1.1,z(56.8));way(c.x-9.6,z(e+1.4),c.x+9.6,z(e+3));for(const q of [-1,1])way(c.x+q*8.6-.65,z(e),c.x+q*8.6+.65,z(58.2));way(c.x-9.3,z(56.4),c.x+9.3,z(58.2),'#b2afa5');way(c.x-7.95,z(35.2),c.x+7.95,z(36.6),'#9d9a90');
    for(const b of homes(c)){const d=doorsOf(b);if(b.id==='hc_block'){way(c.x-1.6,z(58),c.x+1.6,z(64),'#b2afa5');continue;}for(const [x,zz] of d)way(x,zz-.6,c.x+(x<c.x?-9.2:9.2),zz+.6,'#b2afa5');}
    for(const q of [-1,1])way(c.x+q*26.9-.55,z(e),c.x+q*26.9+.55,z(66),'#98958c');way(c.x-27.4,z(65.2),c.x-10.8,z(66.2),'#98958c');way(c.x+10.8,z(65.2),c.x+27.4,z(66.2),'#98958c');
    // where feet cut the corner and nothing grows, and round the washing lines
    for(let i=0;i<7;i++)blob(c.x-6.6+i*1.75,z(39.5+i*2.0+(h(c.x,i,5)-.5)),.75+h(i,c.x,6)*.6,i+c.x,'soil','#8a7650',.001+i*.0002);for(const q of [-1,1])if(!(c.name==='G'&&q>0))for(let i=0;i<3;i++)blob(c.x+q*24.4+(i-1)*.7,z((q>0?50:44)+(i-1)*2.4),.9+h(i,q,7)*.7,i*q+c.x,'soil','#8f7c57',.001+i*.0002);
    blob(c.x+4.4,z(22),1.9,c.x,'soil','#8a7650');
    // big old shade trees in the lawn, young ones that filled gaps, hedges at the mouth
    const T=(k,a,q,H)=>S.plant(k,c.x+a,z(q),H,.08);T('street_fig',-4.6,24.5,9.5+h(c.x,1,2)*2.5);T(h(c.x,2,2)<.5?'street_gum':'tree_small_02',4.9,45.5,8.5+h(c.x,3,2)*3);if(h(c.x,4,2)<.7)T('tree_small_02',-5.2,51,5.8);if(h(c.x,5,2)<.6)T('street_fig',5.2,17.6,6.4);
    for(const q of [-1,1]){T('street_gum',q*24,24.5+h(q,c.x,8)*6,8+h(c.x,q,9)*3);for(let i=0;i<5;i++)T(i%2?'shrub_02':'shrub_04',q*(3.4+i*1.0),e+4.4,.7+h(c.x+i,q,3)*.3);}
    for(let i=0;i<26;i++){const a=(h(c.x,i,11)-.5)*15,q=14+h(i,c.x,12)*42;if(Math.abs(a)>1.7&&Math.abs(q-36)>1.4)S.plant('shrub_02',c.x+a,z(q),.1+h(i,a,13)*.13,.03);}}
  // ---- between the third court and Marsh Street: the centre, the playground on its rubber, the ball court, the gardens, the lot
  const cx=CENTER.x;way(cx-13,CENTER.z+5.5,cx+13,CENTER.z+9.4,'#b2afa5');way(cx-1.2,CENTER.z+9,cx+1.2,D-e);way(cx+1,-72.4,M0,-70.8);way(444.4,-72.4,cx-1,-70.8);
  S.flat('conc',round(PLAY.x-6.4,PLAY.z-5.6,PLAY.x+4.6,PLAY.z+6,1.2),y+.004,3,'#4f7f6a');S.flat('conc',round(PLAY.x-3,PLAY.z-2.6,PLAY.x+2.4,PLAY.z+3,1),y+.008,3,'#b0704a');
  {const [x0,z0,x1,z1]=BALL,xm=(x0+x1)/2,zm=(z0+z1)/2,a=10.6,b=6.9,q=y+.018,w=.05,ln=(...p)=>S.pr(...p,white,q);S.flat('conc',rect(x0,z0,x1,z1),y+.004,4,'#6f7472');S.flat('conc',rect(xm-a,zm-b,xm+a,zm+b),y+.01,4,'#56605e');
   for(const s of [-1,1]){ln(xm-a,zm+s*b-w,xm+a,zm+s*b+w);ln(xm+s*a-w,zm-b,xm+s*a+w,zm+b);const f=xm+s*a;for(const k of [-1,1])ln(Math.min(f,f-s*5.2),zm+k*1.8-w,Math.max(f,f-s*5.2),zm+k*1.8+w);ln(f-s*5.2-w,zm-1.8,f-s*5.2+w,zm+1.8);
     const arc=(ax,az,r,t0,t1)=>{const P=[];for(let i=0;i<=24;i++){const t=t0+(t1-t0)*i/24;P.push([ax+Math.cos(t)*r,az+Math.sin(t)*r]);}S.ps(P,.1,white,0,q);};arc(f-s*1.4,zm,5.1,s>0?PI/2:-PI/2,s>0?PI*1.5:PI/2);if(s>0)arc(xm,zm,1.7,0,2*PI);}
   ln(xm-w,zm-b,xm+w,zm+b);S.fence([[x0,z0,x1,z0],[x0,z1,xm-1.4,z1],[xm+1.4,z1,x1,z1],[x0,z0,x0,z1],[x1,z0,x1,z1]]);}
  // the residents' lot, patched and faded
  {const [x0,z0,x1,z1]=LOT;S.flat('court',rect(x0,z0,x1,z1),y+.002,5,'#bcbab4');S.flat('court',rect(458,D+e-1.6,464,z0+.1),y+.002,5,'#bcbab4');S.bays(x0,x1,z0,z0+5,9);S.bays(x0,x1,z1-5,z1,9);for(let i=0;i<9;i++){const px=x0+2+h(i,1,31)*(x1-x0-4),pz=z0+2+h(i,2,31)*(z1-z0-4),w=.6+h(i,3,31)*1.8;S.flat('patch',round(px-w,pz-w*.4,px+w,pz+w*.4,.2,3),y+.006,3,'#ffffff');}S.access(x0+1.4,z0+2.6);}
  way(BOILER.x-1.6,LOT[3],BOILER.x+1.6,BOILER.z-4.4,'#8d8a82');S.fence([[450.6,16,450.6,34.6],[450.6,34.6,466,34.6],[466,34.6,466,16],[450.6,16,455.8,16],[460.2,16,466,16]]);S.flat('gravel',rect(450.7,16.1,465.9,34.5),y+.001,2.2,'#7a746a');
  for(const [x,z] of GARDEN)S.flat('soil',rect(x-6,z-7.4,x+6,z+7.4),y+.001,1.6,'#7d6a4c');
  // ---- the plaza: old asphalt, faded bays, light islands with a tree, the walk is part of the model
  {const [x0,z0,x1,z1]=PLAZA.lot;S.flat('court',rect(x0,z0-1.4,x1+2.4,z1+1.4),y+.002,6,'#a9a8a3');for(const z of [-14,9])S.flat('court',rect(M1-1.4,z-3.6,x0+.1,z+3.6),y+.002,6,'#a9a8a3');S.flat('stone',rect(549.4,z0,571.6,z1),y+.001,2.4,'#8d8a82');
   for(let i=0;i<=13;i++){const z=-22.1+i*3;S.pr(540.6,z-.05,546.2,z+.05,white,y+.01);if(i<13)S.pr(516.2,z-.05,527,z+.05,white,y+.01);if(i<5||i>7)S.pr(x0+.1,z-.05,504.4,z+.05,white,y+.01);}S.pr(521.55,-22.1,521.65,14,white,y+.01);S.access(543.4,-2.6,PI/2);S.access(543.4,.4,PI/2);S.arrow(511,-6,0,white);S.arrow(533.6,4,PI,white);S.pr(547,z0,547.2,z1,yel,y+.01);
   for(let i=0;i<22;i++){const px=x0+3+h(i,4,31)*(x1-x0-6),pz=z0+2+h(i,5,31)*(z1-z0-4),w=.5+h(i,6,31)*2.2;S.flat('patch',round(px-w,pz-w*.45,px+w,pz+w*.45,.2,3),y+.005,3,'#ffffff');}
   for(const z of [-25.6,20.6])for(const x of [521,533]){S.plant('street_fig',x+3,z+(z<0?-.4:.6),6+h(x,z,3)*1.6,.08);for(let i=0;i<4;i++)S.plant(i%2?'shrub_02':'shrub_04',x-3+i*1.1,z,.6+h(x+i,z,4)*.3);}}
  // trees and rough grass round the edges, where the mower stops
  const tree=(x,z,H)=>S.plant(['street_fig','street_gum','tree_small_02'][Math.floor(h(x,z,8)*3)],x,z,H,.08);
  for(let x=X0+4;x<X1-3;x+=9.2){if(Math.abs(x-HC.MARSH)<13)continue;if(h(x,1,14)<.75)tree(x+(h(x,2,14)-.5)*3,Z0+2.2,7+h(x,3,14)*4);if(x<440||x>508)if(h(x,4,14)<.75)tree(x,Z1-2.2,7+h(x,5,14)*4);}
  for(let i=0;i<120;i++){const n=i%2,x=X0+3+h(i,6,14)*(X1-X0-6);if(Math.abs(x-HC.MARSH)<12)continue;S.plant('shrub_02',x,n?Z0+1+h(i,7,14)*1.6:Z1-1-h(i,8,14)*1.6,.25+h(i,9,14)*.5,.04);}
  S.finish(lotCars());return S;}
