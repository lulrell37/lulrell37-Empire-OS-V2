// The ground of Empire Beach (beachPlan.js has the numbers; sitekit.js the tools; buildings, rails, the pier, the wheel and what is on the sand are
// fronts.js items; the water is ocean.js): Ocean Drive, the pavements, the palm park with its winding path, the boardwalk's boards, the sand.
import * as THREE from 'three';
import {Site,round,rect,close,smooth,strip} from './sitekit.js';
import {surface} from './pbr.js';import {hash as h} from './trees.js';import {col} from './util.js';
import {sandMaterial} from './beach.js';import {buildOcean} from './ocean.js';import {shoreZ,seaU,bedAt} from './oceanSim.js';
import {EB,KERB_Y,DECK_Y,sandH,beachStalls} from './beachPlan.js';
const PI=Math.PI,X0=20,X1=640,cl=(v,a,b)=>Math.max(a,Math.min(b,v));
export function buildBeachfront(scene,{low=false}={}){const S=new Site(scene,'beach',KERB_Y),{white,yel}=S.C,D=EB.drive,R=EB.road,out={site:S},n0=D.z-D.hw,s0=D.z+D.hw;
  // ---- Ocean Drive and the way in from Shore Road
  S.road(rect(X0,n0,X1,s0),rect(R.x-R.hw,R.z0-30,R.x+R.hw,n0+1));
  for(const e of [-1,1]){const r=6,o=[],c=[R.x+e*(R.hw+r),n0-r];for(let i=0;i<=9;i++){const a=i/9*PI/2;o.push([c[0]-e*r*Math.cos(a),c[1]+r*Math.sin(a)]);}S.road(close([[R.x+e*(R.hw-1),n0+1],[R.x+e*(R.hw-1),n0-r],...o,[R.x+e*(R.hw+r),n0+1]]));}
  for(const d of [-.13,.13])for(const [a,b] of [[X0,R.x-11],[R.x+11,X1]])S.pr(a,D.z+d-.05,b,D.z+d+.05,yel);
  // parallel bays on both sides
  for(const z of [n0+2.35,s0-2.35])for(let i=0;i<=66;i++){const x=(z<D.z?148.3:151.3)+(i-0)*7.4;if(x>X1-4||z<D.z&&Math.abs(x-R.x)<12)continue;const a=z<D.z?n0+.1:z,b=z<D.z?z:s0-.1;S.pr(x-.05,a,x+.05,b,white);S.pr(x-.7,z-.05,x+.7,z+.05,white);}
  S.dash([[R.x,R.z0-28],[R.x,n0-9]],.12,3,4,yel);S.pr(R.x-R.hw+.3,n0-2.2,R.x-.3,n0-1.7,white);S.text('STOP',R.x-2.2,n0-4.4,2.6,2.1,{yaw:PI});
  for(const x of [R.x-14.5,R.x+14.5,330,404,478])S.zebra(x-2,n0+.4,x+2,s0-.4);S.text('OCEAN DR',290,D.z-1.7,8,1.7,{yaw:PI/2*0});
  // ---- the hotel side: broad pale paving up to the porches, the plots behind, split by the way in
  const kn=n0-.02;for(const [a,b,r] of [[X0,R.x-R.hw-.05,[.3,.3,6,.3]],[R.x+R.hw+.05,X1,[.3,.3,.3,6]]])S.pad(a,1484,b,kn,r,{y:KERB_Y});
  // a band of pink terrazzo along the kerb: the city's own pavement here
  for(const [a,b] of [[X0+1,R.x-12],[R.x+12,X1-1]]){S.flat('conc',rect(a,kn-2.2,b,kn-.5),KERB_Y+.004,2.2,'#e6b8ae');for(let x=a+1.6;x<b;x+=1.6)S.pr(x-.012,kn-2.2,x+.012,kn-.5,col('#8f6f68'),KERB_Y+.008);}
  // ---- the park side
  S.pad(X0,s0+.02,X1,1551,.4,{});S.flat('conc',rect(X0+1,s0+.5,X1-1,s0+2.2),KERB_Y+.004,2.2,'#e6b8ae');for(let x=X0+2.6;x<X1-1;x+=1.6)S.pr(x-.012,s0+.5,x+.012,s0+2.2,col('#8f6f68'),KERB_Y+.008);
  S.flat('soil',rect(X0,1550.9,X1,1570.1),KERB_Y-.004,3,'#eef3dc');
  // the winding path and the straight ones from the crossings to the steps
  const path=(p,w,c='#e9d9c4')=>{S.flat('stone',strip(p,w),KERB_Y+.012,2.2,c);for(const s of [-1,1])S.flat('conc',strip(p,.14,s*(w/2+.05)),KERB_Y+.016,1,'#c9b8a4');},wind=x=>1560.4+3.6*Math.sin(x*.062)+1.2*Math.sin(x*.15+1);
  {const p=[];for(let x=X0+2;x<X1-1;x+=2)p.push([x,wind(x)]);path(p,2.7,'#efc9bf');}
  for(const g of [...EB.gaps,EB.pier.x])path([[g,1550.6],[g,1570.2]],g===EB.pier.x?9:3.6);
  // the boardwalk's own low edge towards the park: a step all along it
  S.pad(X0,1569.4,X1,1570.3,.05,{y:.33});
  {const k=S.b('board'),b0=1570.2,b1=EB.walk.z1+.05,W=col('#ffffff');for(let x=X0;x<X1;x+=10)k.quad([x,DECK_Y,b1],[x+10,DECK_Y,b1],[x+10,DECK_Y,b0],[x,DECK_Y,b0],0,1,0,x/2.4,b0/2.4,(x+10)/2.4,b1/2.4,W);
    const m=new THREE.Mesh(k.geo(),surface('deck',{envMapIntensity:.3,color:0xe8d6bd}));m.receiveShadow=true;S.add(m,'boardwalk');delete S.B.board;
    // its face to the sand and to the park, a beam under the edge
    const f=S.b('kerb2');for(const [z,s,y0] of [[b1,1,-.4],[b0,-1,.2]]){const A=[[X0,y0,z],[X1,y0,z],[X1,DECK_Y+.004,z],[X0,DECK_Y+.004,z]];s>0?f.quad(...A,0,0,1,0,0,(X1-X0)/2.4,.3,W):f.quad(A[1],A[0],A[3],A[2],0,0,-1,0,0,(X1-X0)/2.4,.3,W);}
    const q=new THREE.Mesh(f.geo(),surface('deck',{envMapIntensity:.25,color:0x9c8a74}));q.receiveShadow=true;S.add(q,'boardwalk-edge');delete S.B.kerb2;}
  // ---- the sand: one sheet from the boards into the water, fine where he walks, coarse along the coast on both sides
  {const xs=[],P=[],N=[],U=[],C=[],A=[],I=[];for(let x=-600,d;x<1200;x+=d){xs.push(x);d=x<90?Math.max(1.1,Math.min(22,(110-x)*.09)):x<560?(low?1.6:1.05):Math.min(22,1.1+(x-560)*.09);}xs.push(1200);
    const top=x=>{const i=cl((X0-x)/70,0,1)+cl((x-X1)/70,0,1),k=i*i*(3-2*i);return (EB.walk.z1-.6)*(1-k)+(shoreZ(x)-74)*k;},R0=low?56:84;
    const vs=[];for(let j=0;j<=R0;j++)vs.push(j/R0);const nz=vs.length;
    const y=(x,z)=>{const s=sandH(x,z);return z<EB.walk.z1+.4?Math.min(s,.12):s;};
    for(const x of xs){const a=top(x),b=shoreZ(x)+17;for(const v of vs){const z=a+(b-a)*v,e=.3,gx=(y(x+e,z)-y(x-e,z))/(2*e),gz=(y(x,z+e)-y(x,z-e))/(2*e),l=Math.hypot(gx,1,gz);P.push(x,y(x,z),z);N.push(-gx/l,1/l,-gz/l);U.push(x/3.2,z/3.2);const u=seaU(x,z),k=u>2?.8:1;C.push(k,k,k);A.push(u);}}
    for(let i=0;i<xs.length-1;i++)for(let j=0;j<nz-1;j++){const a=i*nz+j,b=a+nz;I.push(a,a+1,b,b,a+1,b+1);}
    const g=new THREE.BufferGeometry();for(const [k,v,n] of [['position',P,3],['normal',N,3],['uv',U,2],['color',C,3],['aU',A,1]])g.setAttribute(k,new THREE.Float32BufferAttribute(v,n));g.setIndex(I);
    const mat=sandMaterial(surface('sand',{color:0xfff6e6,vertexColors:true,envMapIntensity:.4}),{low,coast:true});mat.vertexColors=true;const m=new THREE.Mesh(g,mat);m.receiveShadow=true;m.userData.noMerge=true;S.add(m,'sand');out.sand=m;}
  // ---- palms: a double row down the park, leaning clumps on the sand by the bar and the hut, planting before the hotels
  let c=0;const palm=(x,z,H,k='palm_coconut',y=KERB_Y)=>{S.plant(k,x,z,H,y-.08);c++;},near=(x,L,m)=>L.some(g=>Math.abs(x-g)<m);
  for(let x=X0+6,i=0;x<X1-4;x+=8.2,i++){const j=(h(i,1,31)-.5)*2.4;if(!near(x+j,[...EB.gaps,EB.pier.x],4.8))palm(x+j,1553.6+h(i,2,31)*1.2,11+h(i,3,31)*4.5,i%4===2?'palm_royal':'palm_coconut');const x2=x+4+(h(i,4,31)-.5)*2.4;if(!near(x2,[...EB.gaps,EB.pier.x],4.8))palm(x2,1567.2+h(i,5,31)*1,9.5+h(i,6,31)*5);
    for(let k=0;k<3;k++){const u=x+h(i,k,32)*8,z=1552.4+h(i,k,33)*15.6;if(Math.abs(z-wind(u))<2.7||near(u,[...EB.gaps,EB.pier.x],3.4))continue;S.plant(['shrub_02','shrub_04','shrub_01'][k],u,z,.7+h(i,k,34)*.9,KERB_Y-.05);}}
  for(const [x,z,H] of [[196.6,1588.6,9.5],[198.2,1590.4,11.5],[211.6,1589,10.5],[213,1591.6,8.5],[344.6,1588.2,10],[343,1590.2,8.5],[361.6,1590,11],[428,1588.4,10.5],[426.4,1590,8.6],[452.2,1588.2,11],[454,1590.4,9]])palm(x,z,H,'palm_coconut',sandH(x,z));
  for(let x=X0+8,i=0;x<X1;x+=13.4,i++){if(Math.abs(x-R.x)<13)continue;S.flat('soil',round(x-.85,n0-2.1,x+.85,n0-.7,.25),KERB_Y+.012,2,'#b7ab8c');palm(x,n0-1.4,10+h(i,1,36)*3.5,'palm_royal');}
  out.palms=c;out.ocean=buildOcean(scene);S.finish(beachStalls());return out;}
export const beachLamps=()=>{const o=[];for(let x=150;x<514;x+=26){if(Math.abs(x-EB.road.x)>9)o.push({x,z:EB.drive.z-EB.drive.hw-.5,dir:[0,1],style:'airport'});}for(let z=EB.road.z0+8;z<1526;z+=26)o.push({x:EB.road.x+EB.road.hw+1,z,dir:[-1,0],style:'airport'});return o;};
