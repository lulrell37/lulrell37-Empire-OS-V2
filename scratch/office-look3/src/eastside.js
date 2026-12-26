// The ground of Eastside, its wires and the numbers over its doors (eastsidePlan.js has the layout; the streets are roads.js's; the buildings are fronts.js items).
import * as THREE from 'three';
import {Site,round,rect} from './sitekit.js';
import {hash} from './trees.js';
import {cv,CT,col} from './util.js';
import {PITS} from './realStreet.js';import {ES,KERB_Y,lotCars,lots,alleys,poles,spot,COURT,FLATS,SCHOOL,REC,CHURCH,METRO} from './eastsidePlan.js';
const PI=Math.PI,h=hash,Y=KERB_Y;
export function buildEastside(scene){const S=new Site(scene,'eastside',Y),{white,yel}=S.C,y=Y+.012;
  // ---- the alleys: old concrete with a drain down the middle, tar patches, the yards' ends worn into it
  for(const [x0,z0,x1,z1] of alleys()){S.flat('stone',rect(x0,z0,x1,z1),y,3.4,'#8d8a82');const zm=(z0+z1)/2;S.flat('stone',rect(x0,zm-.28,x1,zm+.28),y+.003,1.1,'#6d6a64');
    for(let x=x0+4;x<x1-3;x+=7.3){const t=h(x,z0,4);if(t<.55){const w=.8+t*2.6,q=.6+h(x,z0,5)*1.2,cz=zm+(h(x,z0,6)-.5)*2.6;S.flat('patch',round(x-w,cz-q/2,x+w,cz+q/2,.2,3),y+.006,3,'#ffffff');}}}
  // ---- lawns: the church's, the flats', the school's, the edge of the district where it meets the woods
  const lawn=(x0,z0,x1,z1,r=.6)=>S.pad(x0,z0,x1,z1,r,{top:'soil',y:Y+.1});
  lawn(CHURCH.x+2.95,CHURCH.z+10.4,CHURCH.x+8.4,CHURCH.z+13.8);lawn(CHURCH.x+7,CHURCH.z-9,CHURCH.x+9.6,CHURCH.z+9);
  for(const [x,z] of FLATS)for(const s of [-1,1])lawn(x+s*7.2-5.2,z-9.4,x+s*7.2+5.2,z-6.1);
  for(const s of [-1,1])lawn(SCHOOL.x+s*10.2-6.2,SCHOOL.z-10.9,SCHOOL.x+s*10.2+6.2,SCHOOL.z-8.1);
  for(const [x0,x1] of [[326,394],[410,478],[494,562]])lawn(x0,-363,x1,-349.6,2);
  // the open land round the blocks is grass, not pavement: both ends of the streets, the strip along the north, everything south of the yards
  for(const [x0,z0,x1,z1] of [[291,-365,307.6,-323.4],[291,-302.6,307.6,-262.4],[291,-241.6,307.6,-181.4],[291,-180.6,330.8,-129],[580.4,-365,593,-129],[331,-142.4,414.4,-129],[415,-151.6,447.6,-129],[448,-142.4,482,-129],[468.6,-180.6,482,-143],[485,-180.6,496.2,-129],[496.8,-157.6,558,-129],[558.6,-180.6,579.8,-129]])lawn(x0,z0,x1,z1,.8);
  for(const [x0,x1] of [[308,475.6],[496.4,579.8]])lawn(x0,-365.4,x1,-363.2,.5);
  // the path across the green from the flats to the ball court and the school gate
  const way=(...p)=>S.flat('stone',rect(...p),Y+.106,1.8,'#a9a69c');way(483,-181,484.6,-129);way(496.8,-144.8,558,-143.2);way(526,-157.6,527.6,-129);way(331,-136.6,482,-135);
  // the schoolyard's asphalt, the rec centre's cars, the flats' cars behind
  const lot=(...p)=>S.flat('court',rect(...p),y,5,'#c4c2bc');lot(331.7,-163.2,395.3,-143.2);lot(367.3,-178.8,395.3,-163.2);lot(396.4,-180.6,414.4,-143);lot(497,-165.4,557.6,-158.2);
  S.bays(396.6,414.2,-150,-143.4,7);S.bays(396.6,414.2,-172,-166.4,7);S.bays(497.4,557.4,-163.6,-158.4,23);
  // a young street tree in a pit every few houses: a brick edge, bark, weeds, a trunk; the odd pit has lost its tree
  const bt='brickway';for(const [x,z] of PITS){const q=h(x,z,31);S.flat(bt,round(x-.82,z-.82,x+.82,z+.82,.06),y+.004,1.1,'#b9a79b');S.flat('soil',rect(x-.62,z-.62,x+.62,z+.62),y+.01,1.2,'#8f7a60');if(q<.12)continue;S.plant(['tree_small_02','street_gum','tree_small_02','oak_live'][Math.floor(h(x,z,33)*4)],x,z,5.1+h(x,z,34)*1.7,.03);}
  const T=(k,x,z,H,s=.05)=>S.plant(k,x,z,H,s);
  T('tree_small_02',CHURCH.x+8.3,CHURCH.z+4,6.6);T('oak_live',CHURCH.x+8.3,CHURCH.z-5,7.2);
  for(let x=500;x<552;x+=8.6)for(const z of [-153,-140])if(h(x,z,3)<.78)T(['oak_live','tree_small_02','street_gum'][Math.floor(h(x,z,4)*3)],x+(h(x,z,5)-.5)*3,z+(h(x,z,6)-.5)*4,7+h(x,z,7)*3);
  for(let x=336;x<394;x+=8)T(h(x,1,8)<.5?'oak_live':'street_fig',x,-135,7.4+h(x,2,8)*2.4);
  for(let x=329;x<560;x+=7.4)if(!(x>395&&x<409)&&!(x>479&&x<493))T(['oak_live','street_gum','tree_small_02'][Math.floor(h(x,3,8)*3)],x,-356+(h(x,4,8)-.5)*8,7.5+h(x,5,8)*4);
  for(const [x,z] of FLATS)for(const s of [-1,1])for(let i=-2;i<=2;i++)T(i%2?'shrub_02':'shrub_04',x+s*7.2+i*2,z-7.7,.75+h(x+i,s,3)*.3,-.05);
  for(const s of [-1,1])for(let i=-2;i<=2;i++)T(i%2?'shrub_01':'shrub_02',SCHOOL.x+s*10.2+i*2.3,SCHOOL.z-9.5,.8+h(i,s,3)*.3,-.05);
  // ---- the ball court behind its fence: painted blue in red, lines, the city's own markings
  {const [x0,z0,x1,z1]=COURT,xm=(x0+x1)/2,zm=(z0+z1)/2,a=5.9,b=13.2;S.flat('conc',rect(x0,z0,x1,z1),y+.004,4,'#a8584a');S.flat('conc',rect(xm-a-.6,zm-b-.6,xm+a+.6,zm+b+.6),y+.01,4,'#4a7fae');const q=y+.018,ln=(p0,p1,p2,p3)=>S.pr(p0,p1,p2,p3,white,q),w=.05;
   for(const s of [-1,1]){ln(xm+s*a-w,zm-b,xm+s*a+w,zm+b);ln(xm-a,zm+s*b-w,xm+a,zm+s*b+w);const e=zm+s*b;for(const k of [-1,1])ln(xm+k*1.83-w,Math.min(e,e-s*5.8),xm+k*1.83+w,Math.max(e,e-s*5.8));ln(xm-1.83,e-s*5.8-w,xm+1.83,e-s*5.8+w);
     const arc=(cx,cz,r,t0,t1)=>{const P=[];for(let i=0;i<=26;i++){const t=t0+(t1-t0)*i/26;P.push([cx+Math.cos(t)*r,cz+Math.sin(t)*r]);}S.ps(P,.1,white,0,q);};arc(xm,e-s*5.8,1.83,s>0?PI:0,s>0?2*PI:PI);arc(xm,e-s*1.6,5.5,s>0?PI:0,s>0?2*PI:PI);if(s>0)arc(xm,zm,1.83,0,2*PI);}
   ln(xm-a,zm-w,xm+a,zm+w);S.text('EASTSIDE',xm,zm+4.2,8.4,1.9,{y:q+.002,c:'#e8c14a'});S.fence([[x0,z0,x0,z1],[x0,z1,x1,z1],[x1,z1,x1,z0],[x0,z0,xm-1.6,z0],[xm+1.6,z0,x1,z0]]);}
  // the schoolyard: fence, hopscotch, four square
  S.fence([[368.5,-179,395.5,-179],[395.5,-179,395.5,-143],[395.5,-143,331.5,-143]]);S.flat('conc',round(377.4,-172.6,388.6,-163.6,1.2),y+.004,3,'#5f8f68');
  for(let i=0;i<8;i++){const z=-158+i*.62,two=i===2||i===5||i===7;for(const k of two?[-.31,.31]:[0]){S.pr(372+k-.29,z-.29,372+k+.29,z+.29,[yel,white,S.C.blue,S.C.red][(i+(k>0?1:0))%4],y+.008);}}
  for(const i of [0,1])for(const j of [0,1])S.pr(384+i*2.1,-157+j*2.1,386+i*2.1,-155+j*2.1,(i+j)%2?S.C.blue:yel,y+.008);
  // the plaza by the metro
  S.flat('brickway',rect(496.3,-241.8,509.2,-229.4),y,2.2,'#ffffff');for(const [x,z] of [[498,-231.4],[503,-231.4],[508,-231.4]]){S.pad(x-.9,z-.9,x+.9,z+.9,.3,{top:'soil',y:Y+.4});T('street_fig',x,z,6.2+h(x,z,3),-.3);}
  {const b=S.b('patch');if(!b.empty){}}
  S.finish(lotCars());wires(scene);numbers(scene);return S;}
// ---- the wires: pole to pole down each alley on three levels, and a drop to the mast on the back of every house
function wires(scene){const P=[],I=[],R=.011,seg=(a,b,sag,n,r)=>{let pr=-1;const ux=b[0]-a[0],uz=b[2]-a[2],l=Math.hypot(ux,uz)||1,nx=-uz/l*r,nz=ux/l*r;for(let i=0;i<=n;i++){const t=i/n,x=a[0]+ux*t,z=a[2]+uz*t,y=a[1]+(b[1]-a[1])*t-sag*4*t*(1-t),k=P.length/3;P.push(x,y+r,z, x+nx,y-r*.6,z+nz, x-nx,y-r*.6,z-nz);if(pr>=0)for(let q=0;q<3;q++){const e=(q+1)%3;I.push(pr+q,k+q,pr+e,pr+e,k+q,k+e);}pr=k;}};
  const runs=poles();for(const run of runs)for(let i=1;i<run.length;i++){const a=run[i-1],b=run[i],L=b.x-a.x;for(const [o,y] of [[-1.05,9.42],[-.5,9.42],[.5,9.42],[1.05,9.42],[-1.05,8.32],[1.05,8.32]])seg([a.x,y,a.z+o],[b.x,y,b.z+o],L*.018+h(a.x,o*9,3)*.12,9,R);seg([a.x,6.3,a.z+.1],[b.x,6.3,b.z+.1],L*.022,9,.03);seg([a.x,5.9,a.z+.12],[b.x,5.9,b.z+.12],L*.03,9,.02);}
  for(const l of lots()){if(!l.house)continue;const [x,z]=spot(l,-.1,-l.d/2-.25),H=l.d>12?.95+3*3.05:.72+2*3.05,y=H+.35-.45-.3+Y;let best=null,bd=1e9;for(const run of runs)for(const p of run){const d=Math.hypot(p.x-x,p.z-z);if(d<bd){bd=d;best=p;}}if(best&&bd<22)seg([best.x,7.0,best.z],[x,y,z],.25+bd*.02,6,.012);}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setIndex(I);g.computeVertexNormals();const m=new THREE.Mesh(g,new THREE.MeshStandardMaterial({color:'#15161a',roughness:.7}));m.name='eastside-wires';m.castShadow=false;m.userData.areaFixed='eastside';scene.add(m);}
// ---- every house has its own number, in gold leaf on the glass over the door
function numbers(scene){const L=lots().filter(l=>l.house&&!/board/.test(l.id)),C=16,Rr=Math.ceil(L.length/C),[k,g]=cv(C*64,Rr*32);g.clearRect(0,0,k.width,k.height);g.font='700 25px Georgia,serif';g.textAlign='center';g.textBaseline='middle';const P=[],U=[],I=[];
  L.forEach((l,i)=>{const c=i%C,r=Math.floor(i/C);g.lineWidth=3;g.strokeStyle='#1a1208';g.strokeText(l.no,c*64+32,r*32+17);g.fillStyle='#e3b75a';g.fillText(l.no,c*64+32,r*32+17);const a=l.door*(l.w/2-.78),b=l.d/2-.148,y=Y+l.base+2.33,q=P.length/3;for(const [da,dy] of [[-.29,-.145],[.29,-.145],[.29,.145],[-.29,.145]]){const [x,z]=spot(l,a+da,b);P.push(x,y+dy,z);}
    const u0=c/C,u1=(c+1)/C,v1=1-r/Rr,v0=1-(r+1)/Rr;U.push(u0,v0,u1,v0,u1,v1,u0,v1);I.push(q,q+1,q+2,q,q+2,q+3);});
  const G=new THREE.BufferGeometry();G.setAttribute('position',new THREE.Float32BufferAttribute(P,3));G.setAttribute('uv',new THREE.Float32BufferAttribute(U,2));G.setIndex(I);G.computeVertexNormals();
  const m=new THREE.Mesh(G,new THREE.MeshStandardMaterial({map:CT(k),alphaTest:.35,roughness:.4,metalness:.35,side:THREE.DoubleSide}));m.name='eastside-numbers';m.userData.areaFixed='eastside';scene.add(m);}
