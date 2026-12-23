// The ground of Lakeside (lakePlan.js has the numbers, sitekit.js the tools; the houses are houses.js, everything standing is a fronts.js piece):
// Lakeshore Drive with its rolled kerb and walk, the lawns that fall to Lake Serene, the strand, the beach, the bed, the water, Heron Island, the woods.
import * as THREE from 'three';
import {Site,smooth,strip,close,rect} from './sitekit.js';
import {surface} from './pbr.js';import {hash as h,plantFixed} from './trees.js';import {col} from './util.js';
import {waterSkin} from './hillsHomes.js';import {reedBed,lilyPads} from './lake.js';
import {LK,LOOP,IN,FRONT,SECOND,SIZE,FACE,GARAGES,DOORS,PARK,PATH,GREEN,FIRE,BEACH,ISLE,RING_N,BOATHOUSE,LAMPS,roadAt,roadD,shoreAt,shoreD,isleAt,isleD,bedY,sandy,onDock,lakeSpin as spin,lakeLocal,lakeStalls} from './lakePlan.js';
const AREA='lakeside',PI=Math.PI,TAU=PI*2,cl=(v,a,b)=>Math.max(a,Math.min(b,v)),N=RING_N;
const PUBLIC=a=>a>-2.38&&a<-.74;                                            // the bearings of the public shore
function sheet(scene,name,mat,pts,rows,cols,{c=null,tile=4,lift=0,y=bedY,wrap=false,cast=false}={}){const P=[],Q=[],U=[],C=[],I=[],e=.35;
  for(const [x,z,k=1] of pts){const l=typeof lift==='function'?lift(x,z):lift,a=(y(x+e,z)-y(x-e,z))/(2*e),b=(y(x,z+e)-y(x,z-e))/(2*e),n=Math.hypot(a,1,b);P.push(x,y(x,z)+l,z);Q.push(-a/n,1/n,-b/n);U.push(x/tile,-z/tile);const q=c?c(x,z,k):[1,1,1];C.push(...q);}
  for(let i=0;i<rows-(wrap?0:1);i++)for(let j=0;j<cols-1;j++){const a=i*cols+j,b=((i+1)%rows)*cols+j;I.push(a,a+1,b,b,a+1,b+1);}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(Q,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(U,2));g.setAttribute('color',new THREE.Float32BufferAttribute(C,3));g.setIndex(I);
  mat.vertexColors=true;mat.side=THREE.DoubleSide;const m=new THREE.Mesh(g,mat);m.name=AREA+'-'+name;m.userData.areaFixed=AREA;m.receiveShadow=true;m.castShadow=cast;scene.add(m);return m;}
export function buildLakeside(scene){const S=new Site(scene,AREA,LK.walkY),{white,yel}=S.C,out={site:S},n=LOOP.length;
  // ---- Lakeshore Drive: one ring with a hole in it, the road in, its flared mouth, the car park
  const ring=d=>close(LOOP.map(p=>[p.x+p.nx*d,p.z+p.nz*d]));S.roads.push([ring(LK.hw),ring(-LK.hw)]);
  S.road(rect(IN.x-IN.hw,IN.z0,IN.x+IN.hw,IN.z1));
  for(const s of [-1,1]){const o=[],x0=IN.x+s*IN.hw,R=6.5;let z0=1e9;for(const p of LOOP)if(Math.abs(p.x-(x0+s*R))<1.2)z0=Math.min(z0,p.z);z0-=LK.hw;for(let i=0;i<=10;i++){const a=i/10*PI/2;o.push([x0+s*R-s*R*Math.cos(a),z0-R+R*Math.sin(a)]);}S.road(close([[x0-s,z0-R],...o,[x0+s*R,z0+2.5],[x0-s,z0+2.5]]));}
  const along=(s0,s1,d,step=2)=>{const o=[];const k=Math.max(1,Math.round((s1-s0)/step));for(let i=0;i<=k;i++){const p=roadAt(s0+(s1-s0)*i/k);o.push([p.x+p.nx*d,p.z+p.nz*d]);}return o;};
  S.road(close([...along(PARK.s0-1.5,PARK.s1+1.5,-PARK.in+1),...along(PARK.s0-1.5,PARK.s1+1.5,-PARK.out).reverse()]));
  for(let i=0;i<=PARK.n;i++){const p=roadAt(PARK.s0+i*(PARK.s1-PARK.s0)/PARK.n);S.ps([[p.x-p.nx*(PARK.in+.5),p.z-p.nz*(PARK.in+.5)],[p.x-p.nx*(PARK.out-.3),p.z-p.nz*(PARK.out-.3)]],.1);}
  {const p=roadAt(PARK.s1-1.36);S.access(p.x-p.nx*6.6,p.z-p.nz*6.6,Math.atan2(-p.nx,-p.nz));}
  // the rolled kerb and the walk on both sides, open at the way in and the car park
  const L=LOOP.len,runs={1:[[7.6+IN.hw,L-7.6-IN.hw]],'-1':[[2,PARK.s0-2.6],[PARK.s1+2.6,L+2]]};
  for(const side of [1,-1])for(const [a,b] of runs[side]){const k=along(a,b,side*(LK.hw+.17));S.raised(strip(k,.34),{y:.07,inner:strip(k,.2),top:'kerb'});const w=along(a,b,side*(LK.walk[0]+LK.walk[1])/2);S.raised(strip(w,LK.walk[1]-LK.walk[0]),{y:LK.walkY,inner:strip(w,LK.walk[1]-LK.walk[0]-.16)});
    for(let s=a+1;s<b-1;s+=1.6){const p=roadAt(s),d0=side*LK.walk[0],d1=side*LK.walk[1];S.ps([[p.x+p.nx*d0,p.z+p.nz*d0],[p.x+p.nx*d1,p.z+p.nz*d1]],.018,col('#8b877d'),0,LK.walkY+.004);}}
  S.dash(along(9,L-9,0),.12,3,5,yel);S.dash([[IN.x,IN.z0+2],[IN.x,IN.z1-9]],.12,3,5,yel);S.pr(IN.x-IN.hw+.3,IN.z1-6.6,IN.x-.2,IN.z1-6.2,white);S.text('20',roadAt(30).x,roadAt(30).z-1.9,1.7,2.4,{yaw:Math.atan2(roadAt(30).tx,roadAt(30).tz)+PI});
  // ---- the lakefront drives: brushed concrete from the garage to the road, a stone path to the front door
  for(const f of FRONT){const g=GARAGES[f.id],b=FACE[f.id],R=21.2-LK.hw+.3,q=(x,z)=>spin(f,x,z),w=f.id==='lk_shingle'?2.75:2.1,dr=DOORS[f.id];
    S.flat('conc',close([q(g-w,b),q(g+w,b),q(g+w+.2,R-1.2),q(g+w+1,R),q(g-w-1,R),q(g-w-.2,R-1.2)]),.022,3.4,'#d5d1c6');for(let z=b+3;z<R-1.5;z+=3)S.ps([q(g-w,z),q(g+w,z)],.025,col('#8f8b81'),0,.027);
    const P=smooth([q(dr[0],dr[1]-.4),q(dr[0],dr[1]+2),q((dr[0]+g+w)/2+.4,dr[1]+4.6),q(g+w-.2,dr[1]+5.4)],1);S.flat('pave',strip(P,1.35),.03,1.8,'#d9d2c2');
    // a bed of shrubs before the house, one shade tree and small ones in the front garden, a hedge down one side
    const [sw]=SIZE[f.id];for(let i=0;i<7;i++){const x=1.8+i*.95;if(x>sw/2-.4)break;const [u,v]=q(x,b*.5+2.2+(h(f.s,i,5)-.5)*.5);S.plant(['shrub_02','shrub_04','shrub_01'][i%3],u,v,.75+h(f.s,i,6)*.5,.04);}
    {const [u,v]=q(5.6,R-6.4);S.plant(h(f.s,1,7)<.5?'oak_live':'tree_small_02',u,v,7+h(f.s,2,7)*3,.05);const [a,c]=q(-sw/2-6.4,2+h(f.s,3,7)*5);S.plant('tree_small_02',a,c,6+h(f.s,4,7)*2,.05);const [k,l]=q(sw/2+6.6,-1-h(f.s,5,7)*3);S.plant(h(f.s,6,7)<.4?'pine_stone':'oak_live',k,l,8.5+h(f.s,7,7)*3.5,.05);}
    for(let z=-5;z<R-4;z+=1.25){const [u,v]=q(-sw/2-9.4,z);if(roadD(u,v).d>7.6)S.plant('shrub_02',u,v,1.05+h(u,v,8)*.3,.03);}}
  // ---- the shore path (packed gravel with a stone edge), a loop round the bandstand, the way down to the fire
  const path=(p,w)=>{S.flat('gravel',strip(p,w),.028,2.6,'#cbbf9f');for(const s of [-1,1])S.flat('conc',strip(p,.12,s*(w/2+.05)),.034,1,'#b7b1a2');};
  path(PATH,2.3);path(smooth([[GREEN.x-1.6,LOOP[0].z+LK.walk[1]-.2],[GREEN.x-.6,GREEN.z-7],[GREEN.x-5.6,GREEN.z-2.5],[GREEN.x-5.2,GREEN.z+4],PATH[Math.round(PATH.length*.44)]],1),1.9);
  {const o=[];for(let i=0;i<=26;i++){const a=i/26*TAU;o.push([GREEN.x+Math.cos(a)*5.4,GREEN.z+Math.sin(a)*5.4]);}path(o,1.7);const f=[];for(let i=0;i<=26;i++){const a=i/26*TAU;f.push([FIRE.x+Math.cos(a)*3.9,FIRE.z+Math.sin(a)*3.9]);}S.flat('gravel',f,.026,2.4,'#b9ad92');}
  {const p=roadAt((PARK.s0+PARK.s1)/2),[a,c]=spin(BOATHOUSE,0,7.3);path(smooth([[p.x-p.nx*(PARK.out-.1),p.z-p.nz*(PARK.out-.1)],[(p.x-p.nx*13+a)/2,(p.z-p.nz*13+c)/2],[a,c]],1),3);S.flat('pave',close([[-7.6,6.9],[7.6,6.9],[7.6,9.4],[-7.6,9.4]].map(([x,z])=>spin(BOATHOUSE,x,z))),.036,1.8,'#d2cbb9');}
  // ---- the lawn down to the water, the strand under it, the beach, the bed
  // its first ring lies over the edge of the hole cut in the land: meeting it edge to edge left a hairline of sky beside the path
  const D=[LK.lip+1.3,LK.lip+.4,13.5,11.5,9.5,7.5,5.8,4.3,3,1.9,1.1],lawn=[];for(let i=0;i<N;i++)for(const d of D)lawn.push([...shoreAt(i/N*TAU,d),d]);
  sheet(scene,'lawn',surface('grass'),lawn,N,D.length,{wrap:true,c:(x,z,d)=>{const k=.86+.14*cl(d/8,0,1);return [k,k,k*.97];}});
  const sh=[],E=[3.6,2.6,1.7,.9,.3,-.4,-1.4,-3,-5.5];for(let i=0;i<N;i++){const a=i/N*TAU,k=.62+.55*h(Math.floor(i/3),3,41)*.6+.2*Math.sin(a*11);for(const d of E)sh.push([...shoreAt(a,d>.4?d*k:d),d]);}
  sheet(scene,'strand',surface('gravel',{envMapIntensity:.4}),sh,N,E.length,{wrap:true,tile:2.4,lift:(x,z)=>shoreD(x,z)>1.5?.012:.035,c:(x,z,d)=>{const k=d>1.2?.98:d>-.1?.66:.42;return [k,k*.97,k*.9];}});
  {const M=60,F=[1,.85,.66,.46,.28,.12,0],p=[];for(let i=0;i<=M;i++){const a=BEACH.a0-.09+(BEACH.a1-BEACH.a0+.18)*i/M,w=sandy(a)*(11.2+1.3*Math.sin(a*31)+.8*Math.sin(a*67));for(const f of F)p.push([...shoreAt(a,-6+(6+Math.max(.2,w))*f),f]);}
    sheet(scene,'beach',surface('sand',{color:0xfff3da}),p,M+1,F.length,{tile:3,lift:(x,z)=>.05+.05*sandy(Math.atan2(z-LK.c[1],x-LK.c[0]))+.035*(h(Math.round(x*.7),Math.round(z*.7),9)-.5),c:(x,z,f)=>{const d=shoreD(x,z),k=d>1.6?1:d>-.2?.74:.55;return [k,k,k];}});}
  {const F=[1,.93,.84,.72,.58,.42,.25,.1,0],p=[];for(let i=0;i<N/2;i++){const a=i/N*2*TAU,[x,z]=shoreAt(a,-3.6);for(const f of F)p.push([LK.c[0]+(x-LK.c[0])*f,LK.c[1]+(z-LK.c[1])*f,f]);}sheet(scene,'bed',surface('gravel',{envMapIntensity:.2}),p,N/2,F.length,{wrap:true,tile:5,lift:-.06,c:()=>[.3,.31,.25]});}
  // Heron Island: turf on a stony rim
  {const F=[1.95,1.5,1.25,1.08,1,.93,.82,.66,.45,.22,.02],p=[],M=72;for(let i=0;i<M;i++)for(const f of F)p.push([...isleAt(i/M*TAU,f),f]);const y=(x,z)=>bedY(x,z)+(isleD(x,z)<-5?.16*Math.sin(x*.9)*Math.sin(z*.8):0);
    sheet(scene,'isle-shore',surface('gravel',{envMapIntensity:.35}),p,M,F.length,{wrap:true,tile:2.4,y,lift:.02,c:(x,z,f)=>{const k=f<.95?.9:f<1.06?.62:.4;return [k,k*.97,k*.9];}});sheet(scene,'isle-turf',surface('grass'),p.map(([x,z,f])=>{const g=Math.min(f,.93-.05*h(Math.round(x),Math.round(z),4));return [ISLE.x+(x-ISLE.x)*g/f,ISLE.z+(z-ISLE.z)*g/f,f];}),M,F.length,{wrap:true,y,lift:.05,c:()=>[.88,.92,.8]});}
  // the water, a hand past the shoreline so the bank cuts it
  {const P=[LK.c[0],LK.water,LK.c[1]],Q=[0,1,0],I=[],F=[.25,.5,.75,1],k=F.length;for(let i=0;i<N;i++){const [x,z]=shoreAt(i/N*TAU,.9);for(const f of F){P.push(LK.c[0]+(x-LK.c[0])*f,LK.water,LK.c[1]+(z-LK.c[1])*f);Q.push(0,1,0);}}
    for(let i=0;i<N;i++){const a=1+i*k,b=1+((i+1)%N)*k;I.push(0,b,a);for(let j=0;j<k-1;j++)I.push(a+j,b+j,a+j+1,b+j,b+j+1,a+j+1);}
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(Q,3));g.setIndex(I);const w=new THREE.Mesh(g,waterSkin({color:0x1f5560,roughness:.08,opacity:.86,envMapIntensity:1.2},.05));w.name=AREA+'-water';w.userData.areaFixed=AREA;w.userData.noMerge=true;w.receiveShadow=true;w.renderOrder=3;scene.add(w);out.water=w;}
  // ---- reeds and lilies in the wild coves: between the lawns' docks, and round the island
  const wild=a=>{const b=((a+PI)%TAU+TAU)%TAU-PI;if(PUBLIC(b))return 0;const [x,z]=shoreAt(a,-1);return onDock(x,z,3.4)?0:.5+.5*Math.sin(a*7+.8)*Math.sin(a*3.1+2);};
  {const R=[];for(let i=0;i<2400;i++){const a=h(i,7,52)*TAU;if(h(i,8,52)>wild(a)*1.15)continue;R.push(shoreAt(a,.4-h(i,9,52)**1.4*3));}for(let i=0;i<420;i++){const a=h(i,7,54)*TAU;if(h(i,8,54)<.35+.4*Math.sin(a*3))continue;R.push(isleAt(a,1.02+h(i,9,54)*.16));}out.reeds=reedBed(scene,AREA,R,bedY);
    const P=[],B=[];for(let c=0;c<16;c++){const a=h(c,1,61)*TAU;if(wild(a)<.45)continue;for(let i=0;i<30;i++){const [x,z]=shoreAt(a+(h(c,i,62)-.5)*.16,-3-h(c,i,63)*4.4),r=.16+h(c,i,64)*.2;if(onDock(x,z,2.6)||P.some(q=>Math.hypot(q[0]-x,q[1]-z)<(q[2]+r)*.93))continue;P.push([x,z,r]);if(h(c,i,65)<.16)B.push([x+r*.4,z,.8+h(c,i,66)*.6]);}}out.pads=lilyPads(scene,AREA,LK.water,P,B);}
  // ---- trees: along the drive, over the green, by the water, on the island; deep woods behind the second row
  const lot=(x,z,m)=>SECOND.some(s=>{const [a,b]=lakeLocal({x:s.cx,z:s.cz,yaw:s.yaw},x,z);return Math.abs(a)<s.w/2+m&&b>-s.d/2-m&&b<s.d/2+9;})||FRONT.some(f=>{const [a,b]=lakeLocal(f,x,z);return Math.abs(a)<SIZE[f.id][0]/2+m&&b>-8-m&&b<18;}),near=(x,z,P,m)=>P.some(([a,b])=>Math.hypot(a-x,b-z)<m);
  let c=0;const tree=(k,x,z,H,s=.08)=>{if(plantFixed(AREA,k,x,z,H,-s))c++;};
  for(let s=6;s<L;s+=15.5){for(const side of [1,-1]){const p=roadAt(s+side*3),x=p.x+p.nx*side*8.6,z=p.z+p.nz*side*8.6;if(Math.abs(x-IN.x)<12&&side>0)continue;if(side<0&&(s>PARK.s0-4&&s<PARK.s1+4))continue;if(lot(x,z,side>0?-1.4:1.5)||near(x,z,LAMPS,3.4)||near(x,z,PATH,3)||Math.hypot(x-GREEN.x,z-GREEN.z)<8.5)continue;tree(h(s,side,2)<.62?'oak_live':'tree_small_02',x,z,8+h(s,side,3)*3);}}
  for(let i=0;i<34;i++){const a=-2.3+h(i,1,71)*1.55,d=20.5+h(i,2,71)*17,[x,z]=shoreAt(a,d);if(roadD(x,z).d<8.5||near(x,z,PATH,3.4)||Math.hypot(x-GREEN.x,z-GREEN.z)<10||Math.hypot(x-FIRE.x,z-FIRE.z)<8||lot(x,z,4)||(([p,q])=>Math.abs(p)<12&&q<17)(lakeLocal(BOATHOUSE,x,z))||(roadD(x,z).side<0&&roadD(x,z).s>PARK.s0-6&&roadD(x,z).d<14))continue;tree(['oak_live','tree_small_02','pine_stone','spruce_alpine'][Math.floor(h(i,3,71)*3.4)],x,z,7.5+h(i,4,71)*4.5);}
  for(let i=0;i<70;i++){const a=(i+h(i,1,73))/70*TAU,[x,z]=shoreAt(a,5+h(i,2,73)*4.5);if(wild(a)<.35||onDock(x,z,2.4)||lot(x,z,3))continue;h(i,3,73)<.45?tree('tree_small_02',x,z,5.5+h(i,4,73)*3,.1-bedY(x,z)):tree(['shrub_01','shrub_02','shrub_04'][i%3],x,z,1+h(i,4,73)*1.4,.08-bedY(x,z));}
  for(let i=0;i<13;i++){const a=i*2.4,r=Math.sqrt((i+.6)/13)*.7,[x,z]=isleAt(a,r);tree(i%4===1?'spruce_alpine':i%3?'pine_stone':'oak_live',x,z,i%4===1?11+h(i,1,74)*4:8+h(i,1,74)*4,.1-bedY(x,z));}for(let i=0;i<26;i++){const [x,z]=isleAt(h(i,1,75)*TAU,.45+h(i,2,75)*.42);tree(['shrub_01','shrub_02','shrub_04'][i%3],x,z,.9+h(i,3,75)*1.3,.08-bedY(x,z));}
  const [bx0,bz0,bx1,bz1]=LK.box;for(let z=bz0+2;z<bz1;z+=6.2)for(let x=bx0+2;x<bx1;x+=6.2){const u=x+(h(x,z,81)-.5)*4.6,v=z+(h(x,z,82)-.5)*4.6,r=roadD(u,v);if(r.side<0||r.d<13||Math.abs(u-IN.x)<9.5+4*h(u,v,1)||lot(u,v,2.4))continue;if(h(x,z,83)<(r.d<30?.42:.16))continue;const t=h(x,z,84);
    if(t>.86){tree(['shrub_01','shrub_02','shrub_04'][Math.floor(h(x,z,85)*3)],u,v,1.2+h(x,z,86)*1.4);continue;}t<.34?tree('oak_live',u,v,9+h(x,z,86)*4):t<.62?tree('spruce_alpine',u,v,12+h(x,z,86)*6):t<.76?tree('spruce_alpine_b',u,v,13+h(x,z,86)*6):tree('tree_small_02',u,v,7+h(x,z,86)*3);}
  out.view=plantLakeView();out.trees=c;S.finish(lakeStalls().filter(s=>!s.home));return out;}
export const lakesideLamps=()=>LAMPS.map(([x,z,y])=>({x,z,dir:[Math.sin(y),Math.cos(y)],style:'airport'}));

// ---- what a lake house looks out on: inside, a house stands off the map (neighbors.js NB), so its own piece of shore goes round it: a stone terrace, the
// lawn falling to the water, reeds, Lake Serene and the woods across it. The trees are planted once with the area's; the rest comes and goes with the house.
const VX=2500,VZ=2000,WY=-1.25,edge=x=>-22-1.6*Math.sin(x*.09)-.9*Math.sin(x*.23+1),far=x=>-108-9*Math.sin(x*.021+.6)-4*Math.sin(x*.07);
const viewY=(x,z)=>{const e=edge(x),f=far(x);if(z<f)return WY+Math.min(5,(f-z)*.16);if(z<e)return WY-Math.min(2.4,(e-z)*.3);return -.03-(1.22)*Math.max(0,Math.min(1,(z+9)/(e+9)))**1.25*(z<-9?1:0);};
export function plantLakeView(){let n=0;const t=(k,x,z,H,d=.1)=>{if(plantFixed(AREA,k,VX+x,VZ+z,H,viewY(x,z)-d))n++;};
  for(let i=0;i<230;i++){const x=-150+h(i,1,91)*300,z=far(x)-3-h(i,2,91)*30,q=h(i,3,91);t(q<.4?'spruce_alpine':q<.65?'oak_live':q<.85?'spruce_alpine_b':'tree_small_02',x,z,8+h(i,4,91)*8);}
  for(const [x,z,k,H] of [[-15,-15,'oak_live',10],[17,-17,'pine_stone',11],[24,-7,'tree_small_02',7],[-26,-5,'oak_live',11],[-33,-18,'spruce_alpine',13],[34,-14,'spruce_alpine',14]])t(k,x,z,H);for(let i=0;i<22;i++){const s=i%2?1:-1,x=s*(12+h(i,1,92)*26),z=-19+h(i,2,92)*3;t(['shrub_01','shrub_02','shrub_04'][i%3],x,z,.9+h(i,3,92));}return n;}
export function lakeView(root){const G=new THREE.Group();G.name='lake-view';G.position.set(VX,0,VZ);root.add(G);const at={add:o=>G.add(o)};
  const grid=(xs,zs)=>xs.flatMap(x=>zs.map(z=>typeof z==='function'?[x,z(x)]:[x,z])),X=(a,b,s)=>Array.from({length:Math.round((b-a)/s)+1},(_,i)=>a+i*s);
  const own=m=>{delete m.userData.areaFixed;m.userData.noMerge=true;return m;},k1=()=>[.95,.95,.92];
  own(sheet(at,'view-lawn',surface('grass'),grid(X(-60,60,3),[40,20,8,-3,-9,-11,-13,-15,-17,-19,x=>edge(x)+1.2]),41,11,{y:viewY,c:k1}));
  own(sheet(at,'view-strand',surface('gravel',{envMapIntensity:.4}),grid(X(-60,60,1.5),[x=>edge(x)+1.7+.5*Math.sin(x*2.1),x=>edge(x)+.9,x=>edge(x)+.2,x=>edge(x)-.6,x=>edge(x)-3,x=>edge(x)-8]),81,6,{y:viewY,tile:2.4,lift:.02,c:(x,z)=>{const d=z-edge(x),k=d>.9?.96:d>0?.66:.38;return [k,k*.97,k*.9];}}));
  own(sheet(at,'view-far',surface('grass'),grid(X(-160,160,6),[x=>far(x)+4,x=>far(x),x=>far(x)-6,x=>far(x)-16,x=>far(x)-44]),54,5,{y:viewY,c:(x,z)=>z>far(x)-2?[.5,.46,.36]:[.8,.86,.74]}));
  own(sheet(at,'view-terrace',surface('paving'),grid([-6.4,0,6.4],[-5.4,-7,-8.9]),3,3,{y:()=>-.03,lift:.03,tile:1.6,c:()=>[1,1,1]}));
  {const g=new THREE.PlaneGeometry(330,112,12,8);g.rotateX(-PI/2);const w=own(new THREE.Mesh(g,waterSkin({color:0x1f5560,roughness:.08,opacity:.86,envMapIntensity:1.2},.05)));w.position.set(0,WY,-20-56);w.renderOrder=3;w.name='lake-view-water';G.add(w);}
  const R=[];for(let i=0;i<420;i++){const s=h(i,1,93)<.5?-1:1,x=s*(9+h(i,2,93)*34);if(h(i,3,93)<.35+.4*Math.sin(x*.5))continue;R.push([x,edge(x)+.3-h(i,4,93)*2.2]);}reedBed(at,AREA,R,viewY);G.traverse(o=>{delete o.userData.areaFixed;});return G;}
