// The park round downtown (2026-12-25): the woods past the last streets stood on one bare lawn. Winding gravel paths with an edging, benches facing them, low
// lights, bins, drifts of flowering shrubs in the bends and meadow glades between the trees. landscape.js keeps its trunks off the paths (pathGap).
import * as THREE from 'three';
import {Batch,col} from './util.js';import {surface} from './pbr.js';
import {hash,plantFixed,have,SHRUBS} from './trees.js';
const RUNS=[
  [[-214,-116],[-224,-140],[-237,-168],[-226,-200],[-200,-221],[-160,-228],[-120,-218],[-80,-226],[-40,-236],[0,-226],[36,-231],[54,-222]],
  [[-200,-221],[-192,-254],[-152,-282],[-104,-275],[-62,-291],[-22,-272],[0,-226]],
  [[-214,-94],[-229,-74],[-238,-48],[-225,-16]],
  [[215,-14],[233,-52],[224,-94],[241,-134],[227,-174],[216,-200]],
  [[224,-94],[258,-104],[290,-92],[312,-58]]];
const HW=1.45,cat=(a,b,c,d,t)=>.5*(2*b+(c-a)*t+(2*a-5*b+4*c-d)*t*t+(3*b-a-3*c+d)*t*t*t);
// a point every 1.5 m or so: [x, z, nx, nz, s]
export const PATHS=RUNS.map(P=>{const o=[],at=i=>P[Math.max(0,Math.min(P.length-1,i))];for(let i=0;i<P.length-1;i++){const [a,b,c,d]=[at(i-1),at(i),at(i+1),at(i+2)],n=Math.ceil(Math.hypot(c[0]-b[0],c[1]-b[1])/1.1);for(let k=0;k<n;k++)o.push([cat(a[0],b[0],c[0],d[0],k/n),cat(a[1],b[1],c[1],d[1],k/n)]);}o.push(P[P.length-1].slice());
  let s=0;return o.map((p,i)=>{const a=o[Math.max(0,i-1)],b=o[Math.min(o.length-1,i+1)],l=Math.hypot(b[0]-a[0],b[1]-a[1])||1;if(i)s+=Math.hypot(p[0]-o[i-1][0],p[1]-o[i-1][1]);return [p[0],p[1],-(b[1]-a[1])/l,(b[0]-a[0])/l,s];});});
// metres from the nearest path's edge
const CELL=new Map(),C=12;PATHS.forEach(P=>P.forEach(p=>{const k=Math.floor(p[0]/C)+','+Math.floor(p[1]/C);(CELL.get(k)||CELL.set(k,[]).get(k)).push(p);}));
export function pathGap(x,z){let g=99;const i=Math.floor(x/C),j=Math.floor(z/C);for(let a=-1;a<2;a++)for(let b=-1;b<2;b++)for(const p of CELL.get((i+a)+','+(j+b))||[])g=Math.min(g,Math.hypot(p[0]-x,p[1]-z)-HW);return g;}
export function planPark(DT,nav,y=0){let n=0;const bush=SHRUBS.filter(have),put=(id,x,z,yaw,r)=>{DT.items.push({id,x,y,z,yaw});nav.solid(x,z,r[0],r[1],yaw);n++;};
  PATHS.forEach((P,w)=>{let bench=9,lamp=4,drift=14;for(const [x,z,nx,nz,s] of P){const sd=hash(x,z,91)<.5?-1:1,off=(d,q=sd)=>[x+nx*d*q,z+nz*d*q],ok=(a,b,m)=>pathGap(a,b)>m&&nav.at(a,b);
      if(s>=lamp){const q=Math.round(lamp/11)%2?1:-1,[a,b]=off(HW+.38,q);if(ok(a,b,.15)){put('dt_post',a,b,0,[.13,.13]);DT.lights.push({p:[a,y+.9,b],i:12,R:9,c:[1,.78,.50]});}lamp+=11;}
      if(s>=bench){const [a,b]=off(HW+.75),yaw=Math.atan2(-nx*sd,-nz*sd);if(ok(a,b,.4)){put('pz_bench',a,b,yaw,[.95,.4]);DT.lights.push({p:[a-nx*sd*.4,y+1.6,b-nz*sd*.4],i:9,R:6,c:[1,.80,.55]});if(hash(x,z,92)<.4){const c=Math.cos(yaw),t=Math.sin(yaw);put('pz_bin',a+c*1.9,b-t*1.9,yaw,[.68,.33]);}}bench+=23+9*hash(x,z,93);}
      // a drift: one kind together, tall at the back, spilling along the bend
      if(s>=drift&&bush.length){const k=bush[Math.floor(hash(x,z,94)*bush.length)],m=7+Math.floor(hash(x,z,95)*6);for(let i=0;i<m;i++){const u=hash(x+i,z,96),v=hash(x,z+i,97),d=HW+1.3+v*4.2,l=(u-.5)*9,a=x+nx*d*sd-nz*l,b=z+nz*d*sd+nx*l;if(pathGap(a,b)>.9&&!DT.items.some(q=>Math.abs(q.x-a)<1.7&&Math.abs(q.z-b)<1.7))plantFixed('city',k,a,b,.65+v*1.15,y-.06);}drift+=17+12*hash(x,z,98);}}});
  DT.park=n;return n;}
export function buildPark(scene,y=0){const b=new Batch(),e=new Batch(),W=col('#ffffff'),T=3,S=(p,d)=>[p[0]+p[2]*d,p[1]+p[3]*d];
  // a hair higher each run, so two that meet never fight
  PATHS.forEach((P,w)=>{const Y=y+.05+w*.004,road=pathGap;for(let i=0;i<P.length-1;i++){const p=P[i],q=P[i+1],wob=r=>HW+.09*Math.sin(r[4]*.23)+.05*Math.sin(r[4]*.61+1),A=S(p,-wob(p)),B=S(p,wob(p)),C1=S(q,wob(q)),D=S(q,-wob(q));
      const g=b.p.length/3;for(const [v,r] of [[A,p],[B,p],[C1,q],[D,q]]){b.p.push(v[0],Y,v[1]);b.n.push(0,1,0);b.u.push(v[0]/T,v[1]/T);b.c.push(1,1,1);}b.i.push(g,g+1,g+2,g,g+2,g+3);
      for(const sd of [-1,1]){const o=r=>S(r,wob(r)*sd),u=r=>S(r,(wob(r)+.09)*sd),a=o(p),c=o(q),d=u(q),f=u(p),m=S(p,(HW+.3)*sd);if(PATHS.some((R,k)=>k!==w&&R.some(t=>Math.hypot(t[0]-m[0],t[1]-m[1])<HW)))continue;
        const Q=(L,n)=>{const [k,l,m,o]=sd>0?L:[L[1],L[0],L[3],L[2]];e.quad(k,l,m,o,...n,0,0,1,.1,W);};Q([[c[0],Y+.035,c[1]],[a[0],Y+.035,a[1]],[f[0],Y+.035,f[1]],[d[0],Y+.035,d[1]]],[0,1,0]);Q([[c[0],Y,c[1]],[a[0],Y,a[1]],[a[0],Y+.035,a[1]],[c[0],Y+.035,c[1]]],[-p[2]*sd,0,-p[3]*sd]);}}});
  for(const [q,m,name] of [[b,surface('gravel',{color:0xe6d9c2,envMapIntensity:.4}),'dt-path'],[e,surface('setts',{color:0x8d8880,envMapIntensity:.4}),'dt-path-edge']]){m.side=THREE.DoubleSide;const o=new THREE.Mesh(q.geo(),m);o.name=name;o.receiveShadow=true;scene.add(o);}}
