// The ground of Eastside, its wires and the numbers over its doors (eastsidePlan.js has the layout; the streets are roads.js's; the buildings are fronts.js items).
import * as THREE from 'three';
import {Site,round,rect} from './sitekit.js';
import {hash} from './trees.js';
import {cv,CT,col} from './util.js';
import {PITS} from './realStreet.js';import {plantPit} from './trees.js';import {ES,KERB_Y,lotCars,lots,alleys,poles,spot,COURT,FLATS,SCHOOL,REC,CHURCH,METRO,vacant} from './eastsidePlan.js';
const PI=Math.PI,h=hash,Y=KERB_Y;
export function buildEastside(scene){const S=new Site(scene,'eastside',Y),{white,yel}=S.C,y=Y+.012;
  // ---- the alleys: old concrete with a drain down the middle, tar patches, the yards' ends worn into it
  for(const [x0,z0,x1,z1] of alleys()){S.flat('stone',rect(x0,z0,x1,z1),y,3.4,'#8d8a82');const zm=(z0+z1)/2;S.flat('stone',rect(x0,zm-.28,x1,zm+.28),y+.003,1.1,'#6d6a64');
    for(let x=x0+4;x<x1-3;x+=7.3){const t=h(x,z0,4);if(t<.55){const w=.8+t*2.6,q=.6+h(x,z0,5)*1.2,cz=zm+(h(x,z0,6)-.5)*2.6;S.flat('patch',round(x-w,cz-q/2,x+w,cz+q/2,.2,3),y+.006,3,'#ffffff');}}}
  // behind the shops: the same broken old concrete as the alley, darker where the bins stand, oil and tar, not the pavement's big slabs
  for(const l of lots()){if(l.gap||l.house)continue;const a=l.z+l.sd*l.d/2,b=a+l.sd*ES.yard,z0=Math.min(a,b),z1=Math.max(a,b),x0=l.x-l.w/2,x1=l.x+l.w/2;S.flat('stone',rect(x0,z0,x1,z1),y+.0015,2.9,['#85827b','#79766f','#8c877c'][l.n%3]);
    for(let i=0;i<3;i++){const cx=x0+1+h(l.x,i,95)*(l.w-2),cz=z0+1+h(l.z,i,96)*(z1-z0-2),w=.5+h(i,l.x,97)*.9;S.flat('patch',round(cx-w,cz-w*.6,cx+w,cz+w*.6,.2,3),y+.006,3,'#ffffff');}S.flat('stone',rect(x0,z0,x0+.05,z1),y+.007,1,'#4a4844');}
  // between the yards' ends and the alley: the alley's own concrete, not a strip of pavement
  {const A=alleys(),seen=new Set();for(const l of lots()){const e=l.z+l.sd*(l.d/2+ES.yard);let n=null;for(const q of A)if(l.x>q[0]&&l.x<q[2]){const edge=l.sd<0?q[3]:q[1],gap=(edge-e)*l.sd;if(gap>-.3&&gap<4&&(!n||gap<n.gap))n={q,edge,gap};}if(!n)continue;
    const b=l.z+l.sd*(10.9/2+ES.yard-.6),k=n.q[0]+','+n.edge;if(seen.has(k))continue;seen.add(k);S.flat('stone',rect(n.q[0],Math.min(b,n.edge),n.q[2],Math.max(b,n.edge)),y+.0008,3.1,'#85827a');}}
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
  // a young street tree in a pit every few houses: a granite edge, bark, weeds, a trunk; the odd pit has lost its tree
  for(const [x,z] of PITS){const q=h(x,z,31);S.flat('stone',round(x-.8,z-.8,x+.8,z+.8,.05),y+.004,1.4,'#8b877f');S.flat('soil',rect(x-.62,z-.62,x+.62,z+.62),y+.01,1.2,'#8f7a60');if(q<.12)continue;plantPit('street_pear',x,z,5.6+h(x,z,34)*2);}
  const T=(k,x,z,H,s=.05)=>S.plant(k,x,z,H,s);
  T('tree_small_02',CHURCH.x+8.3,CHURCH.z+4,6.6);T('street_gum',CHURCH.x+8.3,CHURCH.z-5,7.2);
  for(let x=500;x<552;x+=8.6)for(const z of [-153,-140])if(h(x,z,3)<.78)T(['street_fig','tree_small_02','street_gum'][Math.floor(h(x,z,4)*3)],x+(h(x,z,5)-.5)*3,z+(h(x,z,6)-.5)*4,7+h(x,z,7)*3);
  for(let x=336;x<394;x+=8)T(h(x,1,8)<.5?'street_gum':'street_fig',x,-135,7.4+h(x,2,8)*2.4);
  for(let x=329;x<560;x+=7.4)if(!(x>395&&x<409)&&!(x>479&&x<493))T(['street_fig','street_gum','tree_small_02'][Math.floor(h(x,3,8)*3)],x,-356+(h(x,4,8)-.5)*8,7.5+h(x,5,8)*4);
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
  // the torn-down corners: earth, broken brick and old floor slab showing, weeds, chain-link with a way through
  const blob=(x,z,r,s,n=9)=>{const o=[];for(let i=0;i<n;i++){const t=i/n*2*PI,q=r*(.55+h(s,i,67)*.6);o.push([x+Math.cos(t)*q,z+Math.sin(t)*q*.8]);}o.push(o[0]);return o;},BR=[];
  for(const {r:[a,b,c,d],l} of vacant()){S.flat('gravel',rect(a,b,c,d),y+.03,2.2,'#77716a');const rx=(i,s)=>a+.9+h(i,a,s)*(c-a-1.8),rz=(i,s)=>b+.9+h(i,a,s)*(d-b-1.8);
    for(let i=0;i<15;i++)S.flat('soil',blob(rx(i,61),rz(i,62),.7+h(i,a,63)*1.5,i+a),y+.034+i*.0004,2.4,i%2?'#a3935c':'#7f8450');
    for(let i=0;i<8;i++)S.flat('stone',blob(rx(i,68),rz(i,69),.4+h(i,a,70)*1.0,i*3+a,6),y+.044+i*.0004,1.5,'#8f8b83');
    for(let i=0;i<150;i++){const g=i%5,cx=rx(g,83),cz=rz(g,84),t=h(i,a,85)*6.3,q=Math.pow(h(i,a,86),.6)*(i%3?1.5:5);const x=Math.max(a+.3,Math.min(c-.3,cx+Math.cos(t)*q)),z=Math.max(b+.3,Math.min(d-.3,cz+Math.sin(t)*q));BR.push([x,z,h(i,a,87)*6,h(i,a,88),i%3&&q<.8?.09:0]);}
    for(let i=0;i<34;i++){const e=i<18,x=e?(i%2?a+.35+h(i,c,64)*.5:c-.5-h(i,c,64)*.4):rx(i,64);S.plant('shrub_02',x,rz(i,65),.22+h(i,c,66)*.55,.04);}
    const f=l.sd<0?d:b,k=l.sd<0?b:d;S.fence([[a,f,a+3,f],[a+4.6,f,c,f],[c,f,c,k]]);}
  // the bricks that were left: whole, halves, some with mortar on
  {const m=new THREE.InstancedMesh(new THREE.BoxGeometry(.2,.062,.095),new THREE.MeshStandardMaterial({roughness:.95}),BR.length),M=new THREE.Matrix4(),q=new THREE.Quaternion(),e=new THREE.Euler(),k=new THREE.Color();
   BR.forEach(([x,z,r,s,u],i)=>{e.set((s-.5)*.7,r,(s*7%1-.5)*.7);const f=s<.3?.55:1;m.setMatrixAt(i,M.compose(new THREE.Vector3(x,y+.06+u,z),q.setFromEuler(e),new THREE.Vector3(f,1,1)));m.setColorAt(i,k.set(['#7d3f30','#6a3429','#8a5140','#5b3a32','#a39a8c'][Math.floor(s*17)%5]));});m.castShadow=m.receiveShadow=true;S.add(m,'rubble');}
  // the plaza by the metro
  S.flat('brickway',rect(496.3,-241.8,509.2,-229.4),y,2.2,'#ffffff');for(const [x,z] of [[498,-231.4],[503,-231.4],[508,-231.4]]){S.pad(x-.9,z-.9,x+.9,z+.9,.3,{top:'soil',y:Y+.4});T('street_fig',x,z,6.2+h(x,z,3),-.3);}
  {const b=S.b('patch');if(!b.empty){}}
  S.finish(lotCars());wires(scene);backs(scene);tags(scene);signs(scene);numbers(scene);return S;}
// ---- what hangs on the back of a shop: meters and their pipes, the kitchen's exhaust and the grease it has let down the wall, a cooler on a bracket, a bracket lamp, conduit
function backs(scene){const B=[],C=[],box=(l,a,b,yy,w,h2,d,c)=>{const [x,z]=spot(l,a,-l.d/2-b);B.push([x,yy,z,w,h2,d,l.yaw,c]);},pipe=(l,a,b,y0,y1,r,c)=>{const [x,z]=spot(l,a,-l.d/2-b);C.push([x,(y0+y1)/2,z,r*2,y1-y0,r*2,l.yaw,c]);},G='#7f8385',D='#4c5052',R='#6d5a4c';
  for(const l of lots()){if(l.gap||l.house)continue;const q=i=>h(l.x,l.z,i),top=Y+3.7,m=-l.w/2+.9+q(121)*.5;
    for(let i=0;i<2;i++){box(l,m+i*.42,.09,Y+1.35,.26,.44,.16,G);pipe(l,m+i*.42,.07,Y+1.57,top,.022,G);pipe(l,m+i*.42,.07,Y,Y+1.13,.022,D);}box(l,m+.21,.05,Y+1.95,.62,.34,.1,D);
    const v=m+1.55;box(l,v,.17,Y+2.75,.62,.62,.34,G);box(l,v,.36,Y+2.75,.5,.5,.05,'#2c2f31');pipe(l,v+.2,.2,Y+3.06,top+.5,.13,G);box(l,v,.012,Y+1.55,.44,1.8,.012,'#3b342e');
    const a=v+1.25;box(l,a,.42,Y+2.5,.86,.62,.36,'#a9aca9');box(l,a,.605,Y+2.5,.5,.46,.02,'#33383a');for(const s of [-.36,.36]){box(l,a+s,.3,Y+2.17,.04,.04,.6,D);}pipe(l,a+.5,.05,Y+.3,Y+2.4,.018,R);
    box(l,0,.03,Y+3.3,l.w-1.2,.05,.05,D);box(l,l.w/2-.7,.12,Y+2.9,.2,.12,.24,D);}
  const M=new THREE.Matrix4(),Q=new THREE.Quaternion(),U=new THREE.Vector3(0,1,0),k=new THREE.Color();
  for(const [L,g,n] of [[B,new THREE.BoxGeometry(1,1,1),'boxes'],[C,new THREE.CylinderGeometry(.5,.5,1,8),'pipes']]){const o=new THREE.InstancedMesh(g,new THREE.MeshStandardMaterial({roughness:.62,metalness:.35}),L.length);L.forEach(([x,yy,z,w,h2,d,yaw,c],i)=>{o.setMatrixAt(i,M.compose(new THREE.Vector3(x,yy,z),Q.setFromAxisAngle(U,yaw),new THREE.Vector3(w,h2,d)));o.setColorAt(i,k.set(c));});o.castShadow=o.receiveShadow=true;o.name='eastside-back-'+n;o.userData.areaFixed='eastside';o.frustumCulled=false;scene.add(o);}}
// ---- the wires: pole to pole down each alley on three levels, and a drop to the mast on the back of every house
function wires(scene){const P=[],I=[],R=.011,seg=(a,b,sag,n,r)=>{let pr=-1;const ux=b[0]-a[0],uz=b[2]-a[2],l=Math.hypot(ux,uz)||1,nx=-uz/l*r,nz=ux/l*r;for(let i=0;i<=n;i++){const t=i/n,x=a[0]+ux*t,z=a[2]+uz*t,y=a[1]+(b[1]-a[1])*t-sag*4*t*(1-t),k=P.length/3;P.push(x,y+r,z, x+nx,y-r*.6,z+nz, x-nx,y-r*.6,z-nz);if(pr>=0)for(let q=0;q<3;q++){const e=(q+1)%3;I.push(pr+q,k+q,pr+e,pr+e,k+q,k+e);}pr=k;}};
  const runs=poles();for(const run of runs)for(let i=1;i<run.length;i++){const a=run[i-1],b=run[i],L=b.x-a.x;for(const [o,y] of [[-1.05,9.42],[-.5,9.42],[.5,9.42],[1.05,9.42],[-1.05,8.32],[1.05,8.32]])seg([a.x,y,a.z+o],[b.x,y,b.z+o],L*.018+h(a.x,o*9,3)*.12,9,R);seg([a.x,6.3,a.z+.1],[b.x,6.3,b.z+.1],L*.022,9,.03);seg([a.x,5.9,a.z+.12],[b.x,5.9,b.z+.12],L*.03,9,.02);}
  for(const l of lots()){if(!l.house)continue;const [x,z]=spot(l,-.1,-l.d/2-.25),H=l.d>12?.95+3*3.05:.72+2*3.05,y=H+.35-.45-.3+Y;let best=null,bd=1e9;for(const run of runs)for(const p of run){const d=Math.hypot(p.x-x,p.z-z);if(d<bd){bd=d;best=p;}}if(best&&bd<22)seg([best.x,7.0,best.z],[x,y,z],.25+bd*.02,6,.012);}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setIndex(I);g.computeVertexNormals();const m=new THREE.Mesh(g,new THREE.MeshStandardMaterial({color:'#15161a',roughness:.7}));m.name='eastside-wires';m.castShadow=false;m.userData.areaFixed='eastside';scene.add(m);}
// ---- names sprayed on the walls: hand styles and filled letters of our own, drips, a few buffed over in the wrong paint
const TAGS=['ESK','RUE','NOVO','KEEN','ACRE','DOZ','LUMO','EAST','HUSH','VEX','OTIS','JAX','ROZ','4EVA','MIRE','ZEAL'];
function tags(scene){const C=4,N=TAGS.length,W=256,H=128,[k,g]=cv(C*W,C*H);g.clearRect(0,0,k.width,k.height);g.textAlign='center';g.textBaseline='middle';g.lineJoin='round';g.lineCap='round';
  TAGS.forEach((w,i)=>{const x0=(i%C)*W,y0=Math.floor(i/C)*H,big=i%2===0,n=w.length;g.save();g.beginPath();g.rect(x0,y0,W,H);g.clip();const ink=['#eceae2','#c3d4e2','#e9e6da','#e3c65a','#17171a'][(i>>1)%5],fill=['#c9ccd2','#5fb6d6','#e58f2c','#9a5fc0','#7fbf52'][(i*3)%5],s=(W-54)/n;
    for(const pass of big?[0,1,2]:[0])for(let j=0;j<n;j++){g.save();g.translate(x0+27+s*(j+.5),y0+62+(h(i,j,71)-.5)*16);g.rotate((h(i,j,72)-.5)*.42);g.transform(1,0,big?-.12:-.34,1,0,0);g.scale(s/(big?52:46),big?1.25:1.15);g.font=(big?'900':'italic 600')+' 70px Arial,sans-serif';
      if(big){if(pass===0){g.strokeStyle='#121216';g.lineWidth=24;g.strokeText(w[j],0,0);}else if(pass===1){g.strokeStyle=fill;g.lineWidth=12;g.strokeText(w[j],0,0);g.fillStyle=fill;g.fillText(w[j],0,0);}else{g.strokeStyle='#121216';g.lineWidth=2.4;g.strokeText(w[j],0,0);}}else{g.strokeStyle=ink;g.lineWidth=5.5;g.strokeText(w[j],0,0);g.globalCompositeOperation='destination-out';g.lineWidth=1;g.fillText(w[j],0,0);g.globalCompositeOperation='source-over';}g.restore();}
    if(!big){g.strokeStyle=ink;g.lineWidth=5;g.beginPath();g.moveTo(x0+30,y0+108);g.quadraticCurveTo(x0+130,y0+92,x0+226,y0+110);g.stroke();}
    for(let d=0;d<4;d++){const x=x0+40+h(i,d,73)*176;g.strokeStyle=big?'#121216':ink;g.lineWidth=2.2;g.beginPath();g.moveTo(x,y0+88);g.lineTo(x,y0+98+h(i,d,74)*24);g.stroke();}g.restore();});
  const P=[],U=[],I=[],put=(x,y,z,yaw,w,i)=>{const q=P.length/3,c=Math.cos(yaw),s=Math.sin(yaw),t=w/4,u=(i%C)/C,v=1-(Math.floor(i/C)+1)/C;for(const [a,b,m,n] of [[-w/2,-t,0,0],[w/2,-t,1,0],[w/2,t,1,1],[-w/2,t,0,1]]){P.push(x+a*c,y+b,z-a*s);U.push(u+m/C,v+n/C);}I.push(q,q+1,q+2,q,q+2,q+3);};
  const L=lots(),pick=(x,z,s)=>Math.floor(h(x,z,s)*N)%N;
  for(const l of L){if(l.gap)continue;const D=l.d/2,q=h(l.x,l.z,75);
    if(/board/.test(l.id)){const [x,z]=spot(l,-l.door*.72,D+.035);if(!l.key)put(x,Y+1.75,z,l.yaw,1.7,pick(l.x,l.z,76));}
    // the end walls onto a side street or an empty lot
    const nb=L.filter(o=>o.row===l.row&&!o.gap);for(const e of [0,1])if(l===nb[e?nb.length-1:0])for(let i=0;i<4;i++){const b=(i-1.5)/4*(l.d-2)+(h(l.x,i,77)-.5)*1.2;if(h(l.x+i,l.z,78)<.8)put(l.x+(e?1:-1)*(l.w/2+.055),Y+1.15+h(l.z,i,79)*.7,l.z+b,(e?1:-1)*PI/2,1.3+h(i,l.x,80)*(i===1?2.6:1.2),(pick(l.x,l.z,81)+i*5+e)%N);}}
  for(const l of L)if(!l.gap&&!l.house)for(let i=0;i<2;i++)if(h(l.x,l.z,83+i)<.75){const [x,z]=spot(l,(i?.12:-.3)*l.w+(h(l.z,i,85)-.5),-l.d/2-.03);put(x,Y+1.2+i*.25,z,l.yaw+PI,1.5+h(l.x,i,86)*1.1,(pick(l.x,l.z,87)+i*3)%N);}   // the shops' backs
  for(const [x,z] of [[REC.x-6,REC.z+5.68],[REC.x+7,REC.z+5.68],...FLATS.map(([x,z])=>[x+8,z+5.7])])put(x,Y+1.4,z,0,2.6,pick(x,z,82));
  const G=new THREE.BufferGeometry();G.setAttribute('position',new THREE.Float32BufferAttribute(P,3));G.setAttribute('uv',new THREE.Float32BufferAttribute(U,2));G.setIndex(I);G.computeVertexNormals();
  const m=new THREE.Mesh(G,new THREE.MeshStandardMaterial({map:CT(k),transparent:true,opacity:.93,depthWrite:false,roughness:.75,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2}));m.name='eastside-tags';m.receiveShadow=true;m.userData.areaFixed='eastside';scene.add(m);}
// ---- the painted advertisements of ninety years ago, high on the end walls, worn down to the brick (our own trades and names)
const OLD=[['HOLLIS & SONS','FURNITURE','CASH OR TERMS','#d9cfb4','#2c3a4a'],['Cherry Bell','SODA','5 CENTS · ICE COLD','#e6dcc2','#7d2a22'],['MERCER','COAL & ICE','WE DELIVER','#ddd5c0','#26262a'],['Lady Ardith','FLOUR','SIFTED TWICE','#24406a','#e0d8c4'],['UNION LOAN CO.','WATCHES','ROOMS UPSTAIRS','#e2c98a','#3a4a35']];
function signs(scene){const N=OLD.length,W=512,H=384,[k,g]=cv(W,H*N);g.clearRect(0,0,W,H*N);g.textAlign='center';g.textBaseline='middle';
  OLD.forEach(([a,b,c,ink,bg],i)=>{const y0=i*H;g.save();g.beginPath();g.rect(0,y0,W,H);g.clip();g.globalAlpha=.8;g.fillStyle=bg;g.fillRect(10,y0+10,W-20,H-20);g.globalAlpha=.95;g.strokeStyle=ink;g.lineWidth=5;g.strokeRect(24,y0+24,W-48,H-48);g.fillStyle=ink;const T=(t,y,s,f)=>{g.font=f.replace('$',s);const w=g.measureText(t).width;g.save();g.translate(W/2,y0+y);g.scale(Math.min(1.25,(W-84)/w),1);g.fillText(t,0,0);g.restore();};
    T(a,98,74,(i%2?'italic 700':'900')+' $px Georgia,serif');T(b,206,112,'900 $px Arial,sans-serif');T(c,310,40,'700 $px Georgia,serif');
    // weather: courses of brick showing through, whole patches gone, streaks from the top
    g.globalCompositeOperation='destination-out';for(let y=0;y<H;y+=6){g.globalAlpha=.25+h(y,i,21)*.4;g.fillRect(0,y0+y,W,1.3);}for(let q=0;q<900;q++){const x=h(q,i,22)*W,y=h(q,i,23)*H,s=3+h(q,i,24)**4*46;g.globalAlpha=.1+h(q,i,25)*.5;g.fillRect(x-s/2,y0+Math.round(y/6)*6,s,5);}
    for(let q=0;q<26;q++){g.globalAlpha=.1+h(q,i,26)*.22;g.fillRect(h(q,i,27)*W,y0,3+h(q,i,28)*20,H*(.2+h(q,i,29)*.8));}g.restore();});
  const P=[],U=[],I=[],R=new Map();for(const l of lots())if(!l.gap){const r=R.get(l.row)||[l,l];if(l.x<r[0].x)r[0]=l;if(l.x>r[1].x)r[1]=l;R.set(l.row,r);}let n=0;
  for(const r of R.values())for(const e of [0,1]){const l=r[e];if(!l.house||h(l.x,l.z,98)<.3)continue;const i=n++%N,w=Math.min(5.2,l.d-3),t=w*.75/2,s=e?1:-1,x=l.x+s*(l.w/2+.05),yc=Y+(l.d>12?6.6:5),z=l.z+(h(l.x,l.z,99)-.5)*(l.d-w-1.6),q=P.length/3;for(const [a,b,m,o] of [[-1,-1,0,0],[1,-1,1,0],[1,1,1,1],[-1,1,0,1]]){P.push(x,yc+b*t,z-s*a*w/2);U.push(m,1-(i+1-o)/N);}I.push(q,q+1,q+2,q,q+2,q+3);}
  if(!n)return;const G=new THREE.BufferGeometry();G.setAttribute('position',new THREE.Float32BufferAttribute(P,3));G.setAttribute('uv',new THREE.Float32BufferAttribute(U,2));G.setIndex(I);G.computeVertexNormals();
  const m=new THREE.Mesh(G,new THREE.MeshStandardMaterial({map:CT(k),transparent:true,opacity:.86,depthWrite:false,roughness:.95,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1}));m.name='eastside-signs';m.receiveShadow=true;m.userData.areaFixed='eastside';scene.add(m);}
// ---- every house has its own number, in gold leaf on the glass over the door
function numbers(scene){const L=lots().filter(l=>l.house&&!/board/.test(l.id)),C=16,Rr=Math.ceil(L.length/C),[k,g]=cv(C*64,Rr*32);g.clearRect(0,0,k.width,k.height);g.font='700 25px Georgia,serif';g.textAlign='center';g.textBaseline='middle';const P=[],U=[],I=[];
  L.forEach((l,i)=>{const c=i%C,r=Math.floor(i/C);g.lineWidth=3;g.strokeStyle='#1a1208';g.strokeText(l.no,c*64+32,r*32+17);g.fillStyle='#e3b75a';g.fillText(l.no,c*64+32,r*32+17);const a=l.door*(l.w/2-.78),b=l.d/2-.148,y=Y+l.base+2.33,q=P.length/3;for(const [da,dy] of [[-.29,-.145],[.29,-.145],[.29,.145],[-.29,.145]]){const [x,z]=spot(l,a+da,b);P.push(x,y+dy,z);}
    const u0=c/C,u1=(c+1)/C,v1=1-r/Rr,v0=1-(r+1)/Rr;U.push(u0,v0,u1,v0,u1,v1,u0,v1);I.push(q,q+1,q+2,q,q+2,q+3);});
  const G=new THREE.BufferGeometry();G.setAttribute('position',new THREE.Float32BufferAttribute(P,3));G.setAttribute('uv',new THREE.Float32BufferAttribute(U,2));G.setIndex(I);G.computeVertexNormals();
  const m=new THREE.Mesh(G,new THREE.MeshStandardMaterial({map:CT(k),alphaTest:.35,roughness:.4,metalness:.35,side:THREE.DoubleSide}));m.name='eastside-numbers';m.userData.areaFixed='eastside';scene.add(m);}
