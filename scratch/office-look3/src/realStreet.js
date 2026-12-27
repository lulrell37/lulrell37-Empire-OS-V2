// The real-look street (owner, 2026-12-24: "do a street and show me"): East Avenue between Flagler and Brickell, by his garage. Scanned
// concrete paving and asphalt with joints, cracks, tar and stains (tools/city/rs_tex.py), a real kerb with its gutter, worn paint, the
// Meridian and the stone front of his own tower, cast-iron lamps, planted trees, scooters, leaves and litter (tools/city/rstreet.py).
import {ES} from './eastsidePlan.js';import {inCourts} from './courtsPlan.js';import * as THREE from 'three';
import {Batch,col} from './util.js';
import {polygonClipping} from './roads.js';
import {surface as photo} from './pbr.js';
import {rsLight} from './rsLight.js';
const surface=(n,o)=>rsLight(photo(n,o));
export const RS=[82,-114,128.6,-38];              // the ground laid anew: the block and both its corners
const LAND=.15,ROAD=.02;
export const rsRing=[[[RS[0],RS[1]],[RS[2],RS[1]],[RS[2],RS[3]],[RS[0],RS[3]],[RS[0],RS[1]]]];
export const inRS=(x,z,m=0)=>x>RS[0]-m&&x<RS[2]+m&&z>RS[1]-m&&z<RS[3]+m;
export const onRSedge=p=>inRS(p[0],p[1],.01)&&(Math.abs(p[0]-RS[0])<.01||Math.abs(p[0]-RS[2])<.01||Math.abs(p[1]-RS[1])<.01||Math.abs(p[1]-RS[3])<.01);
// the lots whose buildings give way to the Meridian
export const onRS=b=>b.x1>109.2&&b.x0<129.4&&b.z1>-87&&b.z0<-59;
// the tower's facade pieces behind its new stone front
export const behindFront=(x,y,z)=>x>89.4&&x<92&&z>-86.6&&z<-63.4&&y<10.7;
const SHORT=(x,z)=>x>89&&x<111&&z>-98&&z<-52;     // the stretch whose palms and lamps are replaced
export function rsStreet(RM){
  RM.palms=RM.palms.filter(([x,z,k])=>!(k==='street'&&SHORT(x,z)));
  RM.lamps=RM.lamps.filter(l=>!SHORT(l.x,l.z));
  for(const [x,z] of [[93.5,-86.4],[93.5,-67.2],[106.5,-83.6],[106.5,-63.6]])RM.lamps.push({x,z,dir:[x<100?1:-1,0],style:'city',rs:true});}
const PLANT=[[92.95,-89.6,.3],[92.95,-82.6,2.1],[92.95,-63.4,4.0],[107.05,-87.6,1.2],[107.05,-79.4,5.1],[107.05,-72.6,3.0],[107.05,-67.2,.7]];
const y0=LAND+.004,P=Math.PI;
// every other downtown and Midtown street is dressed the same way (owner, 2026-12-25: "all out, entire game"): planted trees, hydrants, bins, power boxes, parked
// scooters, drain covers and leaves in the gutter, each at its own spot along the kerb, never in a crossing, a doorway or a driveway
const DRESS=[];export const dressed=()=>DRESS;
// Eastside has trees in the ground, in pits cut in the pavement, not in downtown's tubs (eastside.js plants them)
export const PITS=[];
export function dressCity(net,bad){DRESS.length=0;PITS.length=0;const h=(a,b)=>{const v=Math.sin(a*12.9898+b*78.233)*43758.5453;return v-Math.floor(v);};
  net.edges.forEach((e,n)=>{const t=e.t;if(t.style!=='city'||!t.walk||e.s1-e.s0<24)return;
    for(const sd of [1,-1]){const at=(s,o)=>{const p=e.line.at(s),q=e.line.tan(s);return [p[0]-q[1]*o*sd,p[1]+q[0]*o*sd,-q[1]*sd,q[0]*sd];};   // x, z, and the way out from the road
      const put=(id,s,o,yaw,x={})=>{if(s<e.s0+8||s>e.s1-8)return;const [X,Z,nx,nz]=at(s,o);if(inRS(X,Z,3)||bad(X,Z)||inCourts(X,Z)&&(id==='rs_planter'||id==='rs_scooter'))return;if(X>ES.box[0]&&X<ES.box[2]&&Z>ES.box[1]&&Z<ES.box[3]){if(id==='rs_planter'){PITS.push([X,Z,Math.atan2(nx,nz)]);return;}if(id==='rs_scooter'&&h(X,Z)>.3)return;}DRESS.push({id,x:X,y:y0,z:Z,yaw:Math.atan2(nx,nz)+yaw,...x});};
      let k=Math.floor(h(n,sd)*5);
      for(let s=e.s0+12;s<e.s1-8;s+=26,k++){put('rs_planter',s+8.6,e.hw+1.05,h(s,n)*6.28,{s:.94+.12*h(n,s),post:.62});
        const w=k%5,s2=s+17.2;if(w===0)put('rs_hydrant',s2,e.hw+.45,P,{post:.2});else if(w===1)put('rs_bin',s2,e.hw+.8,h(s,3)*.4-.2,{post:.4});else if(w===2)put('rs_ubox',s2,e.hw+.65,P,{post:.4});
        else if(w===3)for(let i=0;i<2+Math.floor(h(s,7)*2);i++)put('rs_scooter',s2+i*.75,e.hw+.95,P/2+.2+h(s+i,5)*.4,{post:.22});else put('rs_planter',s2,e.hw+1.05,h(s,9)*6.28,{s:.94+.12*h(s,n),post:.62});
        if(h(s,11+sd)<.7)put('rs_litter',s+4+h(s,2)*9,e.hw-.22,0,{y:ROAD+.012});if(h(s,13+sd)<.35)put('rs_litter',s+3+h(s,4)*14,e.hw+t.walk+.2,0);
        if(sd>0&&h(s,17)<.8)put('rs_manhole',s+h(s,19)*20,(t.median/2||0)+t.lw*(.5+(h(s,21)<.5?0:t.lanes>1?1:0)),h(s,23)*6,{y:ROAD+.008-.062,flush:true});}}});
  // the covers in the middle of every crossing, each a little off the wheel tracks
  net.nodes.forEach((k,i)=>{if(k.kind!=='x'||!k.signal||!k.legs.some(g=>g.e.t.style==='city'))return;const c=k.c||[k.x,k.z];for(const [q,r] of [[0,2.2],[1,4.4]]){const a=h(i,q+31)*6.28,X=c[0]+Math.cos(a)*r,Z=c[1]+Math.sin(a)*r;if(!inRS(X,Z,3))DRESS.push({id:'rs_manhole',x:X,y:ROAD+.008-.062,z:Z,yaw:a,flush:true});}});
  return DRESS.length;}
export function realStreetItems(){const o=[...DRESS,{id:'rs_east',x:100,y:y0-.004,z:-75,yaw:0},{id:'rs_west',x:100,y:y0-.004,z:-75,yaw:0}];
  for(const [x,z] of [[93.5,-86.4],[93.5,-67.2],[106.5,-83.6],[106.5,-63.6],[106.5,-57.2]])o.push({id:'rs_lamp',x,y:y0,z,yaw:P/2,post:.24});
  for(const [x,z,yaw] of PLANT)o.push({id:'rs_planter',x,y:y0,z,yaw,s:.94+.1*((yaw*7)%1),post:.62});
  for(const [x,z,yaw] of [[106.9,-76.1,.35],[106.75,-75.3,.12],[91.75,-79.6,1.72]])o.push({id:'rs_scooter',x,y:y0,z,yaw,post:.22});
  o.push({id:'rs_hydrant',x:106.45,y:y0,z:-68.6,yaw:-P/2,post:.2},{id:'rs_ubox',x:93.35,y:y0,z:-93.4,yaw:P/2,post:.4},{id:'rs_bin',x:91.55,y:y0,z:-88.3,yaw:.6,post:.4});
  o.push({id:'rs_manhole',x:98.1,y:ROAD+.008-.062,z:-70.4,yaw:.4,flush:true},{id:'rs_manhole',x:102.2,y:ROAD+.008-.062,z:-85.2,yaw:1.9,flush:true},{id:'rs_manhole',x:108.8,y:y0+.004-.062,z:-66.1,yaw:.1,flush:true});
  o.push({id:'rs_van',x:104.62,y:ROAD,z:-61.4,yaw:P});
  // leaves: along both kerbs in the gutter, and at the foot of the walls
  for(const [x,y,z,yaw] of [[105.78,ROAD+.012,-83,P/2],[105.78,ROAD+.012,-66,P/2],[94.22,ROAD+.012,-85,-P/2],[94.22,ROAD+.012,-64.5,-P/2],[110.3,y0,-78.5,P/2],[110.3,y0,-65,P/2],[91.1,y0,-82,-P/2],[91.1,y0,-66.5,-P/2]])o.push({id:'rs_litter',x,y,z,yaw});
  return o;}
// what stands there stops him: the two fronts by their footprint, posts and planters by theirs
export function rsNav(nav,lots){nav.block(110.45,-86,128.4,-60,0);nav.block(90,-86,91.0,-77.6,0);nav.block(90,-72.4,91.0,-64,0);nav.block(103.45,-64.6,105.75,-58.2,0);lots.push({x0:110.4,z0:-86,x1:128.4,z1:-60,h:31.5});}
export function rsPosts(nav){if(!nav.solid)return;for(const it of realStreetItems())if(it.post)nav.solid(it.x,it.z,it.post,it.post);}

// street paint worn by tyres and rain
export function wornPaint(){const m=surface('rs_wear',{transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-4,roughness:.7,envMapIntensity:.4});m.alphaMap=m.map;m.map=null;m.normalMap=null;m.roughnessMap=null;m.color.set(0xffffff);return m;}
const AO=[];
export function buildRealStreet(RM,mk,scene){const G=RM.rs;if(!G)return;const W=col('#ffffff');
  const name=(m,n)=>{if(m){m.name=n;m.receiveShadow=true;}return m;};
  const land=new Batch(),road=new Batch();G.fill(land,G.land,LAND,6,W);G.fill(road,G.road,ROAD,8,W);
  name(mk(land,surface('rs_walk',{envMapIntensity:.45,normalScale:1.1,color:new THREE.Color(1.04,1.10,1.17)})),'rs-walk');
  name(mk(road,surface('rs_road',{envMapIntensity:.5,normalScale:1.25,color:new THREE.Color(1.8,1.8,1.82)})),'rs-road');
  // ---- kerb and gutter: one swept section round every land edge. u runs along it, so the slab photo's joints fall every 1.5 m
  const kerb=new Batch(),yel=new Batch(),SEC=[[-.17,LAND+.003],[-.022,LAND+.003],[-.006,LAND-.003],[.002,LAND-.02],[.018,ROAD+.014],[.024,ROAD+.010],[.40,ROAD+.004]],kc=col('#ffffff'),dk=col('#97a0ad'),yc=col('#e0a92c');
  const inside=(p,polys)=>polys.some(poly=>{let c=false;for(const r of poly)for(let i=0,j=r.length-1;i<r.length;j=i++){const a=r[i],b=r[j];if((a[1]>p[1])!==(b[1]>p[1])&&p[0]<(b[0]-a[0])*(p[1]-a[1])/(b[1]-a[1])+a[0])c=!c;}return c;});
  const sweep=(b,run,sec,color,lift,uvy)=>{let u=0;const D=[0];for(let k=1;k<sec.length;k++)D[k]=D[k-1]+Math.hypot(sec[k][0]-sec[k-1][0],sec[k][1]-sec[k-1][1]);for(let i=0;i<run.length-1;i++){const A=run[i],B=run[i+1],L=Math.hypot(B.p[0]-A.p[0],B.p[1]-A.p[1]);
      for(let k=0;k<sec.length-1;k++){const [o0,h0]=sec[k],[o1,h1]=sec[k+1],q=(V,o,h)=>[V.p[0]+V.n[0]*o,h+lift,V.p[1]+V.n[1]*o],a=q(A,o0,h0),c=q(B,o0,h0),d=q(B,o1,h1),e=q(A,o1,h1);
        const nl=Math.hypot(o1-o0,h1-h0)||1,ny=(o1-o0)/nl,no=(h0-h1)/nl,base=b.p.length/3,f=typeof color==='function'?color(k):color;
        for(const [v,V,uu,vv] of [[a,A,u,uvy+D[k]],[c,B,u+L,uvy+D[k]],[d,B,u+L,uvy+D[k+1]],[e,A,u,uvy+D[k+1]]]){b.p.push(...v);b.n.push(V.n[0]*no,ny,V.n[1]*no);b.u.push(uu/6,vv/6);b.c.push(f.r,f.g,f.b);}
        const ab=[c[0]-a[0],c[1]-a[1],c[2]-a[2]],ad=[d[0]-a[0],d[1]-a[1],d[2]-a[2]],cy=ab[2]*ad[0]-ab[0]*ad[2],cx=ab[1]*ad[2]-ab[2]*ad[1],cz=ab[0]*ad[1]-ab[1]*ad[0];
        if(cy*ny+(cx*A.n[0]+cz*A.n[1])*no>0)b.i.push(base,base+1,base+2,base,base+2,base+3);else b.i.push(base,base+2,base+1,base,base+3,base+2);}
      u+=L;}};
  const runs=[];
  for(const poly of G.land)for(const ring of poly){const R=ring.slice(0,-1),n=R.length;let cut=R.findIndex((p,i)=>onRSedge(p)&&onRSedge(R[(i+1)%n]));let run=[];
    const flush=()=>{if(run.length>1)runs.push(run);run=[];};
    for(let k=0;k<n;k++){const i=(cut+1+k)%n,p=R[i],q=R[(i+1)%n];if(!run.length)run.push(p);if(onRSedge(p)&&onRSedge(q)){flush();continue;}run.push(q);}flush();}
  for(const r of runs){const E=[];for(let i=0;i<r.length-1;i++){const d=[r[i+1][0]-r[i][0],r[i+1][1]-r[i][1]],L=Math.hypot(...d)||1;let n=[d[1]/L,-d[0]/L];const m=[(r[i][0]+r[i+1][0])/2,(r[i][1]+r[i+1][1])/2];if(!inside([m[0]+n[0]*.3,m[1]+n[1]*.3],G.road))n=[-n[0],-n[1]];E.push(n);}
    const V=r.map((p,i)=>{const a=E[Math.max(0,i-1)],b=E[Math.min(E.length-1,i)],s=[a[0]+b[0],a[1]+b[1]],L=Math.hypot(...s)||1,k=1/Math.max(.5,(s[0]/L)*a[0]+(s[1]/L)*a[1]);return {p,n:[s[0]/L*k,s[1]/L*k]};});
    sweep(kerb,V,SEC,k=>k===4?dk:kc,0,.45);
    // no parking: yellow on the kerb either side of the garage and by the hydrant
    for(let i=0;i<V.length-1;i++){const a=V[i],b=V[i+1],mx=(a.p[0]+b.p[0])/2;if(Math.abs(a.p[0]-b.p[0])>.05)continue;for(const [side,z0,z1] of [[-1,-80.4,-69.6],[1,-71.6,-65.6]]){if((mx<100?-1:1)!==side||Math.abs(mx-100)>8)continue;
        const lo=Math.max(z0,Math.min(a.p[1],b.p[1])),hi=Math.min(z1,Math.max(a.p[1],b.p[1]));if(hi-lo<.2)continue;const at=z=>({p:[a.p[0]+(b.p[0]-a.p[0])*(z-a.p[1])/(b.p[1]-a.p[1]),z],n:a.n});sweep(yel,[at(lo),at(hi)],SEC.slice(0,5),yc,.003,.2);}}}
  name(mk(kerb,surface('rs_walk',{envMapIntensity:.4,color:new THREE.Color(1.45,1.62,1.8)})),'rs-kerb');
  // ---- paint worn by tyres and rain
  const wm=wornPaint();
  const pnt=RM.rsPaint;if(pnt&&!pnt.empty)name(mk(pnt,wm),'rs-paint');if(!yel.empty)name(mk(yel,wm),'rs-yellow');
  // ---- the dark where things meet the ground
  const p=[],c=[],ix=[];const quad=(A,B,C,D,a0,a1)=>{const b=p.length/3;for(const [q,a] of [[A,a0],[B,a0],[C,a1],[D,a1]]){p.push(...q);c.push(0,0,0,a);}ix.push(b,b+1,b+2,b,b+2,b+3);};
  const y=LAND+.008;for(const [x,s] of [[110.42,-1],[91.0,1]])for(const [w,a0,a1] of [[.22,.55,.26],[1.1,.26,0]]){const o=w===.22?0:.22;const z0=-86,z1=x>100?-60:-64;quad([x+s*o,y,z0],[x+s*o,y,z1],[x+s*w,y,z1],[x+s*w,y,z0],a0,a1);}
  const disc=(x,z,r0,r1,a)=>{for(let i=0;i<20;i++){const t=i/20*2*P,u=(i+1)/20*2*P,q=(r,k)=>[x+Math.cos(k)*r,y,z+Math.sin(k)*r];quad(q(r0,t),q(r0,u),q(r1,u),q(r1,t),a,0);}};
  for(const [x,z] of PLANT)disc(x,z,.40,1.0,.6);for(const it of realStreetItems())if(it.post&&it.id!=='rs_planter')disc(it.x,it.z,it.post*.5,it.post*2,.45);
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.setAttribute('color',new THREE.Float32BufferAttribute(c,4));g.setIndex(ix);
  const m=new THREE.Mesh(g,new THREE.MeshBasicMaterial({vertexColors:true,transparent:true,depthWrite:false,side:THREE.DoubleSide,forceSinglePass:true,polygonOffset:true,polygonOffsetFactor:-3,polygonOffsetUnits:-6}));m.name='rs-contact';m.renderOrder=1;scene.add(m);}
// roadmesh.js hands over this block's pieces of road, land and paint
export function takeRS(out,net,lands,fill){const road=polygonClipping.intersection(rsRing,net.road),land=lands.flatMap(({land})=>polygonClipping.intersection(rsRing,land));out.rs={road,land,fill};}
export function splitPaint(out){const b=out.paint,keep=new Batch(),mine=new Batch();for(let t=0;t<b.i.length;t+=3){const v=[b.i[t],b.i[t+1],b.i[t+2]],x=(b.p[v[0]*3]+b.p[v[1]*3]+b.p[v[2]*3])/3,z=(b.p[v[0]*3+2]+b.p[v[1]*3+2]+b.p[v[2]*3+2])/3,d=inRS(x,z)?mine:keep,k=d.p.length/3;
    for(const i of v){d.p.push(b.p[i*3],b.p[i*3+1],b.p[i*3+2]);d.n.push(b.n[i*3],b.n[i*3+1],b.n[i*3+2]);d.u.push(b.u[i*2],b.u[i*2+1]);d.c.push(b.c[i*3],b.c[i*3+1],b.c[i*3+2]);}d.i.push(k,k+1,k+2);}
  out.paint=keep;out.rsPaint=mine;}
