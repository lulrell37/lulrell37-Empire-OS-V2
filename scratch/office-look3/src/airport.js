// The ground of Empire International Airport and its moving aeroplanes (airportPlan.js has the numbers; the models are fronts.js items).
// Everything lies flat on the land and is cut from curves: taxiway fillets, the loop's two carriageways, rounded islands with real kerbs.
import * as THREE from 'three';
import {Batch,col,cv,CT} from './util.js';
import {fillPolys} from './roadmesh.js';
import {polygonClipping} from './roads.js';
import {surface} from './pbr.js';
import {hash,plantFixed} from './trees.js';
import {AIRPORT,GATES,WALKS,KERB_Y,LOT,stalls,FENCES,FLIGHTS,flightAt} from './airportPlan.js';
const {rwy,taxi,links,apron,term}=AIRPORT,PI=Math.PI;
const close=p=>[...p,p[0]],rect=(x0,z0,x1,z1)=>close([[x0,z0],[x1,z0],[x1,z1],[x0,z1]]);
// a rounded rectangle; r may be [nw, ne, se, sw]
function round(x0,z0,x1,z1,r,n=9){const R=Array.isArray(r)?r:[r,r,r,r],o=[];const c=(cx,cz,q,a)=>{for(let i=0;i<=n;i++){const t=a+PI/2*i/n;o.push([cx+q*Math.cos(t),cz+q*Math.sin(t)]);}};
  c(x0+R[0],z0+R[0],R[0],PI);c(x1-R[1],z0+R[1],R[1],-PI/2);c(x1-R[2],z1-R[2],R[2],0);c(x0+R[3],z1-R[3],R[3],PI/2);return close(o);}
// a smooth line through points, and a strip of a given width along it
function smooth(P,step=1.5){const o=[],at=i=>P[Math.max(0,Math.min(P.length-1,i))];for(let i=0;i<P.length-1;i++){const a=at(i-1),b=at(i),c=at(i+1),d=at(i+2),k=Math.max(1,Math.round(Math.hypot(c[0]-b[0],c[1]-b[1])/step));
    for(let j=0;j<k;j++){const t=j/k,q=m=>.5*(2*b[m]+(c[m]-a[m])*t+(2*a[m]-5*b[m]+4*c[m]-d[m])*t*t+(3*b[m]-a[m]-3*c[m]+d[m])*t*t*t);o.push([q(0),q(1)]);}}o.push(P[P.length-1]);return o;}
function strip(P,w,off=0){const L=[],R=[];P.forEach((p,i)=>{const a=P[Math.max(0,i-1)],b=P[Math.min(P.length-1,i+1)],l=Math.hypot(b[0]-a[0],b[1]-a[1])||1,nx=-(b[1]-a[1])/l,nz=(b[0]-a[0])/l;L.push([p[0]+nx*(off+w/2),p[1]+nz*(off+w/2)]);R.push([p[0]+nx*(off-w/2),p[1]+nz*(off-w/2)]);});return close([...L,...R.reverse()]);}
const arcPts=(cx,cz,r,a0,a1,n=16)=>Array.from({length:n+1},(_,i)=>{const a=a0+(a1-a0)*i/n;return [cx+r*Math.cos(a),cz+r*Math.sin(a)];});
// a taxiway link between the runway's edge and the taxiway's, its corners swept out
function link(x,w=9,f=15){const za=rwy.z+rwy.hw-.5,zb=taxi.z-taxi.hw+.5,m=(za+zb)/2,k=(zb-za)/2,o=[];const q=(sx,z0,z1)=>{for(let i=0;i<=10;i++){const t=i/10;o.push([x+sx*(w+f*(1-Math.sin(t*PI/2))),z0+(z1-z0)*(1-Math.cos(t*PI/2))]);}};
  q(-1,za,m);{const s=[];for(let i=10;i>=0;i--){const t=i/10;s.push([x-(w+f*(1-Math.sin(t*PI/2))),zb+(m-zb)*(1-Math.cos(t*PI/2))]);}o.push(...s);}
  {const s=[];for(let i=0;i<=10;i++){const t=i/10;s.push([x+(w+f*(1-Math.sin(t*PI/2))),zb+(m-zb)*(1-Math.cos(t*PI/2))]);}for(let i=10;i>=0;i--){const t=i/10;s.push([x+(w+f*(1-Math.sin(t*PI/2))),za+(m-za)*(1-Math.cos(t*PI/2))]);}o.push(...s);}return close(o);}
// ---- the loop road: in from the bridge (east), round the front of the terminal, out by Airport Road (south-west)
const ROAD={in:smooth([[-233,277.5],[-262,277.5],[-300,277.5],[-400,277.5],[-430,277]]),drop:smooth([[-425,277],[-440,276.6],[-515,276.6],[-590,276.6],[-603,277.5]]),back:smooth([[-425,277.5],[-438,282],[-450,289.2],[-470,290.2],[-560,290.2],[-580,289.2],[-592,282.5],[-603,278]]),out:smooth([[-600,277.4],[-612,279],[-624,287],[-629,300],[-630,320]])};
export function buildAirport(scene,world){const out={meshes:[]};const W=col('#ffffff');
  const mesh=(b,mat,name,o={})=>{if(b.empty)return;const m=new THREE.Mesh(b.geo(),mat);m.name='airport-'+name;m.receiveShadow=true;m.castShadow=!!o.cast;m.userData.areaFixed='airport';scene.add(m);out.meshes.push(m);return m;};
  const paintMat=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.8,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2});
  // ---- paving. The runway and the roads are asphalt, the taxiways and the apron concrete laid in slabs
  const asph=new Batch(),conc=new Batch(),joint=new Batch(),shoulder=new Batch();
  const rw=[rect(rwy.x0-8,rwy.z-rwy.hw,rwy.x1+8,rwy.z+rwy.hw)],tx=polygonClipping.union([round(-756,taxi.z-taxi.hw,-268,taxi.z+taxi.hw,8)],[round(apron[0],apron[1],apron[2],apron[3],[2,2,10,10])],...links.map(x=>[link(x)]),[rect(-655,236,-601,241.5)],[rect(-709,236,-655,241.5)]);
  const txo=polygonClipping.difference(tx,rw);
  fillPolys(shoulder,polygonClipping.difference(polygonClipping.union([rect(rwy.x0-14,rwy.z-rwy.hw-5,rwy.x1+14,rwy.z+rwy.hw+5)],...links.map(x=>[link(x,12.5,16)]),[round(-760,taxi.z-taxi.hw-4,-264,taxi.z+taxi.hw+4,10)]),rw,txo),.004,5,col('#8b8b86'));
  fillPolys(asph,[rw],.02,7,col('#a9abad'));fillPolys(conc,txo,.014,6,col('#dedbd2'));
  // slab joints, 7.5 m apart, sealed dark; now and then a slab cast later, a shade off
  {const inside=(x,z)=>x>apron[0]&&x<apron[2]&&z>apron[1]-9&&z<apron[3],line=(x0,z0,x1,z1)=>fillPolys(joint,[[rect(x0,z0,x1,z1)]],.017,1,col('#77746d'));
    for(let x=apron[0]+7.5;x<apron[2];x+=7.5)line(x-.03,154,x+.03,apron[3]-.4);for(let z=160.5;z<apron[3]-1;z+=7.5)line(apron[0]+.5,z-.03,apron[2]-.5,z+.03);
    for(let x=-398;x<-270;x+=7.5)line(x-.03,153.4,x+.03,170.6);
    for(let x=apron[0];x<apron[2]-8;x+=7.5)for(let z=160.5;z<apron[3]-8;z+=7.5){const h=hash(x,z,91);if(h>.16||!inside(x,z))continue;fillPolys(conc,[[rect(x+.03,z+.03,x+7.47,z+7.47)]],.0155,6,h<.08?col('#c6c2b7'):col('#ebe8df'));}}
  // the loop, the car park and its way in
  const roads=polygonClipping.union([strip(ROAD.in,12.4)],[strip(ROAD.drop,11.4)],[strip(ROAD.back,7.6)],[strip(ROAD.out,9)],[round(LOT.x0-1,LOT.z0,LOT.x1+7,LOT.z1,3)],[strip(smooth([[-462,288],[-452,291],[-443,296],[-441,303]]),6.6)],[strip(smooth([[-570,290],[-578,292],[-585,296.5],[-586,303]]),6)]);
  const islP=[round(...WALKS.island,1.75)],frontP=[round(...WALKS.front,[.5,.5,4,4])],apr=[round(-601,257.6,-429,262,1)];
  fillPolys(asph,roads,.016,6,col('#c2c3c4'));
  // ---- raised paving with kerbs: the front walk, the island, the car park's islands
  const pave=new Batch(),kerb=new Batch(),soil=new Batch();const wall=(ring,y0,y1)=>{let area=0;for(let i=0;i<ring.length-1;i++)area+=ring[i][0]*ring[i+1][1]-ring[i+1][0]*ring[i][1];const sg=area>0?1:-1;for(let i=0;i<ring.length-1;i++){const a=ring[i],b=ring[i+1],l=Math.hypot(b[0]-a[0],b[1]-a[1]);if(l<1e-4)continue;const nx=(b[1]-a[1])/l*sg,nz=-(b[0]-a[0])/l*sg,P=[[a[0],y0,a[1]],[b[0],y0,b[1]],[b[0],y1,b[1]],[a[0],y1,a[1]]];if(sg>0)kerb.quad(P[1],P[0],P[3],P[2],nx,0,nz,0,0,l/2,.1,W);else kerb.quad(...P,nx,0,nz,0,0,l/2,.1,W);}};
  const raised=(x0,z0,x1,z1,r,{top='pave',y=KERB_Y}={})=>{const o=round(x0,z0,x1,z1,r),rr=(Array.isArray(r)?r:[r,r,r,r]).map(q=>Math.max(.05,q-.18)),i=round(x0+.18,z0+.18,x1-.18,z1-.18,rr);wall(o,0,y);fillPolys(kerb,polygonClipping.difference([o],[i]),y,2,col('#e4e1d8'));fillPolys(top==='pave'?pave:soil,[[i]],y-(top==='pave'?.002:.02),top==='pave'?2.4:3,W);};
  raised(...WALKS.front,[.5,.5,4,4]);raised(...WALKS.island,1.75);
  fillPolys(pave,polygonClipping.difference(apr,frontP),.008,2.4,col('#e8e6e0'));
  for(let i=13;i<Math.floor((LOT.x1-LOT.x0)/LOT.stall);i+=14){const x=LOT.x0+(i+.5)*LOT.stall;for(const z0 of [LOT.z0+.15,LOT.z1-5.15]){raised(x-1.1,z0,x+1.1,z0+5,1,{top:'soil'});plantFixed('airport',hash(x,z0,5)<.5?'oak_live':'jacaranda_tree',x,z0+2.5,6+hash(x,z0,6)*1.6,.1);plantFixed('airport','shrub_02',x-.2,z0+.95,.8,.12);plantFixed('airport','shrub_04',x+.2,z0+4.1,.75,.12);}}
  // the planted verge between the loop and the car park
  raised(-572,294.4,-466,296.6,1,{top:'soil'});for(let x=-568;x<-469;x+=3.1)plantFixed('airport',hash(x,1,7)<.6?'shrub_02':'shrub_01',x+hash(x,2,7),295.5,.9+hash(x,3,7)*.5,.1);for(const x of [-566,-551,-542,-526,-504,-487,-478])plantFixed('airport','palm_royal',x,295.5,10+hash(x,4,7)*1.6,.1);
  for(const x of [-572,-545,-485,-458])plantFixed('airport','cypress_italian',x,284,5.4+hash(x,5,7),.14);
  // ---- paint
  const P=new Batch(),white=col('#cfcfc9'),yel=col('#e0a21c'),red=col('#b3271e'),blk=col('#26272a');
  const pr=(x0,z0,x1,z1,c=white,y=.03)=>fillPolys(P,[[rect(x0,z0,x1,z1)]],y,1,c),ps=(pts,w,c=white,off=0,y=.03)=>fillPolys(P,[[strip(pts,w,off)]],y,1,c);
  const dash=(pts,w,on,gap,c=white,off=0,y=.03)=>{let s=0,cur=[pts[0]],draw=true;for(let i=1;i<pts.length;i++){let a=pts[i-1],b=pts[i],l=Math.hypot(b[0]-a[0],b[1]-a[1]);while(l>0){const left=(draw?on:gap)-s;if(l<left){s+=l;if(draw)cur.push(b);break;}const t=left/l;a=[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t];if(draw){cur.push(a);if(cur.length>1)ps(cur,w,c,off,y);}l-=left;s=0;draw=!draw;cur=[a];}}if(draw&&cur.length>1&&s>.2)ps(cur,w,c,off,y);};
  const zc=rwy.z,hw=rwy.hw;for(const s of [-1,1])pr(rwy.x0,zc+s*(hw-.9)-.45,rwy.x1,zc+s*(hw-.9)+.45);
  for(let x=rwy.x0+62;x<rwy.x1-62;x+=30)pr(x,zc-.3,Math.min(x+18,rwy.x1-60),zc+.3);
  for(const [x,d] of [[rwy.x0,1],[rwy.x1,-1]]){for(let k=0;k<4;k++)for(const s of [-1,1]){const z=zc+s*(2.2+k*3);pr(Math.min(x+d*6,x+d*30),z-.9,Math.max(x+d*6,x+d*30),z+.9);}pr(Math.min(x,x+d*1.2),zc-hw+.5,Math.max(x,x+d*1.2),zc+hw-.5);
    for(const s of [-1,1]){pr(Math.min(x+d*96,x+d*124),zc+s*6-1.8,Math.max(x+d*96,x+d*124),zc+s*6+1.8);for(const [q,n] of [[72,3],[150,2],[180,1]])for(let k=0;k<n;k++)pr(Math.min(x+d*q,x+d*(q+14)),zc+s*(4.6+k*2.6)-.7,Math.max(x+d*q,x+d*(q+14)),zc+s*(4.6+k*2.6)+.7);}
    for(let k=0;k<3;k++){const a=x-d*(2+k*4);fillPolys(P,[[close([[a,zc-hw+1],[a-d*3.6,zc],[a,zc+hw-1],[a-d*.9,zc+hw-1],[a-d*4.5,zc],[a-d*.9,zc-hw+1]])]],.03,1,yel);}}
  // taxiway centre line and edges, the links' sweeps, the holding lines before the runway, the lead-ins to the gates and hangars
  const T=(pts,w=.32)=>{ps(pts,w+.22,blk,0,.026);ps(pts,w,yel);};T([[-742,taxi.z],[-282,taxi.z]]);
  for(const s of [-1,1])ps([[apron[2],taxi.z+s*8.2],[-277,taxi.z+s*8.2]],.16,yel);ps([[-748,taxi.z-8.2],[-277,taxi.z-8.2]],.16,yel);
  for(const x of links){const d=x<-500?1:-1;for(const sd of x===-742?[1]:x===-282?[-1]:[-1,1])T([...arcPts(x+sd*14,taxi.z-14,14,PI/2,sd>0?PI:0,14),...arcPts(x+sd*14,zc+14,14,sd>0?-PI:0,-PI/2,14)]);
    const h=147.6;for(const o of [0,.5])pr(x-9.4,h-o-.1,x+9.4,h-o+.1,yel);for(const o of [1,1.5])for(let k=-9.4;k<9;k+=1.8)pr(x+k,h-o-.1,x+k+.9,h-o+.1,yel);}
  const text=(t,x,z,w,h,c='#cfcfc9',yaw=0,bg=null,y=.031)=>{const [k,g]=cv(Math.min(1024,Math.round(256*w/h)),256);if(bg){g.fillStyle=bg;g.fillRect(0,0,k.width,256);}g.fillStyle=c;g.font='800 226px "Arial Narrow",Arial,sans-serif';g.textAlign='center';g.textBaseline='middle';const m=g.measureText(t).width;g.save();g.translate(k.width/2,136);g.scale(Math.min(1,k.width*.94/m)*(k.width*.94>m?Math.min(1.25,k.width*.94/m):1),1.12);g.fillText(t,0,0);g.restore();
    const q=new THREE.Mesh(new THREE.PlaneGeometry(w,h).rotateX(-PI/2),new THREE.MeshStandardMaterial({map:CT(k),transparent:!bg,roughness:.8,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-3,polygonOffsetUnits:-3}));q.position.set(x,y,z);q.rotation.y=yaw;q.name='airport-text';q.receiveShadow=true;q.userData.areaFixed='airport';scene.add(q);out.meshes.push(q);};
  text('27',rwy.x1-44,zc,14,18,undefined,PI/2);text('09',rwy.x0+44,zc,14,18,undefined,-PI/2);
  for(const g of GATES){const R=26;T([...arcPts(g.x-R,taxi.z+R,R,-PI/2,0,18),[g.x,221.4]],.28);pr(g.x-1.6,220.9,g.x+1.6,221.3,yel);pr(g.x-.9,221.3,g.x+.9,221.7,red);text(g.n,g.x,199.5,3.6,3,'#1b1b1b',PI,'#e0a21c');
    // the safety line round the parked aeroplane, equipment boxes, a no-parking patch under the bridge
    const e=[[g.x-18.4,189],[g.x-18.4,206],[g.x-6,219],[g.x-3.4,229.4],[g.x+3.2,229.4]];dash(e,.18,2,1.2,red);dash([[g.x+18.4,189],[g.x+18.4,206],[g.x+8,217]],.18,2,1.2,red);
    pr(g.x-15,224,g.x-14.85,233,white);pr(g.x-9,224,g.x-8.85,233,white);pr(g.x-15,223.9,g.x-8.85,224.05,white);for(let k=0;k<7;k++)fillPolys(P,[[close([[g.x+6.8,220+k*2],[g.x+10.2,218.4+k*2],[g.x+10.2,218.7+k*2],[g.x+6.8,220.3+k*2]])]],.03,1,red);}
  for(const x of [-628,-682])T([...arcPts(x-24,taxi.z+24,24,-PI/2,0,18),[x,241]],.28);
  // a road for the ramp's vehicles along the building, its zipper edges
  for(const z of [230.6,235])for(let x=-600;x<-406;x+=2)pr(x+(z>232?1:0),z-.09,x+1+(z>232?1:0),z+.09,white);
  // the loop's lanes, arrows, the crossings to the car park, the drop-off kerb
  ps(ROAD.in,.12,yel,-.12);ps(ROAD.in,.12,yel,.12);for(const o of [-5.7,5.7])ps(ROAD.in,.12,white,o);dash(ROAD.in,.12,3,6,white,3);dash(ROAD.in,.12,3,6,white,-3);
  const dr=ROAD.drop.slice(6,-5);dash(dr,.12,3,5,white,1.7);dash(dr,.12,3,5,white,-1.9);const bk=ROAD.back.filter(p=>p[0]<-452&&p[0]>-578);dash(bk,.12,3,5);ps(ROAD.out,.12,yel,-.12);ps(ROAD.out,.12,yel,.12);for(const o of [-4,4])ps(ROAD.out,.12,white,o);
  for(let x=-592;x<-440;x+=1.6)if(![-535,-515,-495].some(q=>Math.abs(q-x-.8)<4))pr(x,271.06,x+.8,271.24,red);
  for(const x of [-535,-515,-495])for(const [a,b] of [[271.3,282],[286,294.1]])for(let z=a;z<b-.4;z+=1.1)pr(x-2,z,x+2,z+.55);
  for(const x of [-556,-475])text('DROP-OFF',x,272.9,7,2.2,undefined,0);text('5 MIN',-576,272.9,4.4,2,undefined,0);
  const arrow=(x,z,d)=>fillPolys(P,[[close([[x,z-.12],[x+d*2.2,z-.12],[x+d*2.2,z-.5],[x+d*3.4,z],[x+d*2.2,z+.5],[x+d*2.2,z+.12],[x,z+.12]])]],.03,1,white);
  for(const x of [-448,-505,-565])for(const z of [276.8,280.4])arrow(x,z,-1);for(const x of [-565,-505,-468])for(const z of [288.4,292])arrow(x-3.4,z,1);for(const x of [-300,-370]){arrow(x,279,-1);arrow(x-3.4,274.2,1);}
  // the car park's bays, two for disabled drivers nearest the crossing
  const n=Math.floor((LOT.x1-LOT.x0)/LOT.stall);for(let i=0;i<=n;i++){const x=LOT.x0+i*LOT.stall;pr(x-.05,LOT.z0+.3,x+.05,LOT.z0+5.1);pr(x-.05,LOT.z1-5.1,x+.05,LOT.z1-.3);}
  for(const x of [-570,-530,-490,-452]){arrow(x,307.6,1);arrow(x+6.4,304.4,-1);}
  // rubber where the wheels come down, oil under the gates, sweeps where the nose wheels turn
  {const [k,g]=cv(1024,128);const gr=g.createLinearGradient(0,0,1024,0);gr.addColorStop(0,'rgba(18,18,20,0)');gr.addColorStop(.3,'rgba(18,18,20,.62)');gr.addColorStop(.75,'rgba(18,18,20,.4)');gr.addColorStop(1,'rgba(18,18,20,0)');for(let i=0;i<150;i++){const y=64+(hash(i,1,31)<.5?-1:1)*(16+18*hash(i,2,31)*hash(i,3,31))+(hash(i,4,31)-.5)*14,x=hash(i,5,31)*520;g.strokeStyle=gr;g.globalAlpha=.09+hash(i,6,31)*.2;g.lineWidth=1+hash(i,7,31)*3;g.beginPath();g.moveTo(x,y);g.lineTo(x+250+hash(i,8,31)*420,y+(hash(i,9,31)-.5)*5);g.stroke();}
    const mat=new THREE.MeshStandardMaterial({map:CT(k),transparent:true,roughness:.95,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-4,polygonOffsetUnits:-4});
    for(const [x,w,r] of [[-392,170,0],[-640,170,PI]]){const q=new THREE.Mesh(new THREE.PlaneGeometry(w,22).rotateX(-PI/2),mat);q.position.set(x,.034,zc);q.rotation.y=r+PI;q.name='airport-rubber';q.userData.areaFixed='airport';q.receiveShadow=true;scene.add(q);out.meshes.push(q);}
    const [k2,g2]=cv(128,128);for(let i=0;i<46;i++){const a=hash(i,1,33)*6.28,d=Math.sqrt(hash(i,2,33))*44,x=64+Math.cos(a)*d,y=64+Math.sin(a)*d,r=3+hash(i,3,33)*12,q=g2.createRadialGradient(x,y,0,x,y,r);q.addColorStop(0,'rgba(24,22,20,.34)');q.addColorStop(1,'rgba(24,22,20,0)');g2.fillStyle=q;g2.fillRect(0,0,128,128);}
    const m2=new THREE.MeshStandardMaterial({map:CT(k2),transparent:true,roughness:.6,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-4,polygonOffsetUnits:-4}),geo=new THREE.PlaneGeometry(1,1).rotateX(-PI/2),L=[];for(const g of GATES)for(const [a,b,s] of [[-5.8,-3,7],[5.8,-3,7],[0,11,5]])L.push([g.x+a,g.z+b,s]);for(const s of stalls())if(hash(s.x,s.z,3)<.55)L.push([s.x,s.z,2.6]);
    const im=new THREE.InstancedMesh(geo,m2,L.length),M=new THREE.Matrix4();L.forEach(([x,z,s],i)=>im.setMatrixAt(i,M.makeScale(s,1,s*1.2).setPosition(x,.033,z)));im.name='airport-oil';im.userData.areaFixed='airport';scene.add(im);out.meshes.push(im);}
  mesh(shoulder,surface('asphalt',{envMapIntensity:.25}),'shoulder');mesh(asph,surface('asphalt',{envMapIntensity:.25}),'asphalt');mesh(conc,surface('concrete',{envMapIntensity:.35}),'concrete');mesh(joint,paintMat,'joints');mesh(P,paintMat,'paint');
  mesh(pave,surface('paving',{envMapIntensity:.35}),'walk');mesh(kerb,surface('concrete',{envMapIntensity:.35}),'kerb',{cast:true});mesh(soil,surface('grass'),'verge');
  // ---- chain-link: galvanised posts with their domed caps, rails, the mesh a see-through weave, three strands leaning out on top
  {const posts=[],F=new Batch(),rail=[];const [k,g]=cv(128,128);g.strokeStyle='#aeb4b8';g.lineWidth=5;for(const [a,b,c,d] of [[0,64,64,0],[64,0,128,64],[128,64,64,128],[64,128,0,64]]){g.beginPath();g.moveTo(a,b);g.lineTo(c,d);g.stroke();}
    const t=CT(k);t.wrapS=t.wrapT=THREE.RepeatWrapping;
    for(const [x0,z0,x1,z1] of FENCES){const l=Math.hypot(x1-x0,z1-z0),m=Math.max(1,Math.round(l/3)),ux=(x1-x0)/l,uz=(z1-z0)/l;for(let i=0;i<=m;i++)posts.push([x0+(x1-x0)*i/m,z0+(z1-z0)*i/m,Math.atan2(ux,uz)]);F.quad([x0,.06,z0],[x1,.06,z1],[x1,2.3,z1],[x0,2.3,z0],-uz,0,ux,0,0,l/.16,14,W);
      for(const [y,r,o] of [[2.3,.024,0],[.1,.012,0],[2.44,.008,.1],[2.56,.008,.2],[2.68,.008,.3]])rail.push([[x0-uz*o,y,z0+ux*o],[x1-uz*o,y,z1+ux*o],r]);}
    const steel=new THREE.MeshStandardMaterial({color:'#b9bec2',metalness:.7,roughness:.42});
    const pg=new THREE.LatheGeometry([[.034,0],[.034,2.36],[.045,2.38],[.045,2.42],[.03,2.45],[0,2.46]].map(p=>new THREE.Vector2(...p)),10),im=new THREE.InstancedMesh(pg,steel,posts.length),M=new THREE.Matrix4();posts.forEach(([x,z],i)=>im.setMatrixAt(i,M.makeTranslation(x,0,z)));im.name='airport-fence-posts';
    const ag=new THREE.CylinderGeometry(.012,.016,.42,6).translate(0,.21,0).rotateZ(.72).translate(0,2.38,0),ai=new THREE.InstancedMesh(ag,steel,posts.length);posts.forEach(([x,z,a],i)=>ai.setMatrixAt(i,M.makeRotationY(a+PI).setPosition(x,0,z)));ai.name='airport-fence-arms';
    const V=new THREE.Vector3(),U=new THREE.Vector3(0,1,0),Q=new THREE.Quaternion(),rg=new THREE.CylinderGeometry(1,1,1,7),ri=new THREE.InstancedMesh(rg,steel,rail.length);rail.forEach(([a,b,r],i)=>{V.set(b[0]-a[0],b[1]-a[1],b[2]-a[2]);const l=V.length();Q.setFromUnitVectors(U,V.normalize());ri.setMatrixAt(i,M.compose(new THREE.Vector3((a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2),Q,new THREE.Vector3(r,l,r)));});ri.name='airport-fence-rails';
    for(const m of [im,ai,ri]){m.userData.areaFixed='airport';m.castShadow=true;m.frustumCulled=false;scene.add(m);out.meshes.push(m);}
    mesh(F,new THREE.MeshStandardMaterial({map:t,alphaTest:.35,transparent:false,side:THREE.DoubleSide,metalness:.6,roughness:.5}),'fence');}
  return out;}
// lamps along the loop and the car park (street.js draws the city's own cobra-head lamps there)
export function airportLamps(){const o=[],add=(x,z,dx,dz)=>o.push({x,z,dir:[dx,dz],style:'airport'});for(let x=-250;x>-420;x-=28)add(x,284.6,0,-1);for(const x of [-440,-465,-505,-525,-565,-590])add(x,x===-440||x===-590?284.4:284,0,-1);for(let x=-565;x<=-465;x+=33)add(x,295.5,0,1);for(const z of [292,308])add(-634.6,z,1,0);return o;}
// ---- the aeroplanes on the move. They hold still while he is in front of one on the ground
export class AirTraffic{
  constructor(fronts){this.f=fronts;this.t=20;this.held=0;this.pos=[];this.items=[];for(const L of Object.values(fronts.items))for(const it of L)if(it.flight!=null)this.items[it.flight]=it;this.step(0,null);}
  step(dt,him){const L=[];for(let i=0;i<FLIGHTS;i++)L.push(flightAt(i,this.t));
    const flying=L.some(p=>['takeoff','climb','approach','rollout'].includes(p.phase));let hold=false;
    if(him&&!flying)for(const p of L){if(p.gone||p.phase==='parked'||p.phase==='line')continue;const s=Math.sin(p.yaw),c=Math.cos(p.yaw),dx=him.x-p.x,dz=him.z-p.z,a=dx*s+dz*c,b=dx*c-dz*s;if(Math.abs(b)<9&&(p.phase==='push'?a<-12&&a>-40:a>12&&a<44))hold=true;}
    this.hold=hold;if(!hold)this.t+=dt;this.pos=L;L.forEach((p,i)=>{const it=this.items[i];if(!it)return;const same=it.x===p.x&&it.z===p.z&&it.y===p.y&&!!it.hidden===!!p.gone;Object.assign(it,{x:p.x,y:p.y,z:p.z,yaw:p.yaw,pitch:p.pitch,roll:p.roll,hidden:!!p.gone});if(!same)this.f.dirty=true;});}
}
