// The park round downtown (2026-12-25): the woods past the last streets stood on one bare lawn. Winding gravel paths with an edging, benches facing them, low
// lights, bins, drifts of flowering shrubs in the bends and meadow glades between the trees. landscape.js keeps its trunks off the paths (pathGap).
import * as THREE from 'three';
import {Batch,col} from './util.js';import {surface} from './pbr.js';
import {hash,plantFixed,have,SHRUBS,TRUNKS,treesPlaced} from './trees.js';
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
      if(s>=lamp){const q=Math.round(lamp/11)%2?1:-1,[a,b]=off(HW+.38,q);if(ok(a,b,.15)){const tall=Math.round((lamp-4)/11)%2===0;if(tall){put('wy_lamp',a+nx*q*.25,b+nz*q*.25,Math.atan2(nx,nz),[.3,.3]);DT.lights.push({p:[a,y+3.5,b],i:30,R:15,c:[1,.80,.54]});}else{put('dt_post',a,b,0,[.13,.13]);DT.lights.push({p:[a,y+.9,b],i:12,R:9,c:[1,.78,.50]});}}lamp+=11;}
      if(s>=bench){const [a,b]=off(HW+.75),yaw=Math.atan2(-nx*sd,-nz*sd);if(DT.items.some(q=>Math.hypot(q.x-a,q.z-b)<2.4)){bench+=2.6;continue;}if(ok(a,b,.4)){put('pz_bench',a,b,yaw,[.95,.4]);DT.lights.push({p:[a-nx*sd*.4,y+1.6,b-nz*sd*.4],i:9,R:6,c:[1,.80,.55]});if(hash(x,z,92)<.4){const c=Math.cos(yaw),t=Math.sin(yaw);if(!DT.items.some(q=>Math.hypot(q.x-a-c*1.9,q.z-b+t*1.9)<1.1))put('pz_bin',a+c*1.9,b-t*1.9,yaw,[.68,.33]);}}bench+=23+9*hash(x,z,93);}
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

// what lies on the grass once the trees are in: leaves under each tree by a path and along the edging, daisies and clover in loose drifts, and a warm
// lamp in the ground at the foot of a tree every so often. One mesh, no shadows of its own.
const LEAF=['#8a6a2f','#a9772c','#7c4f22','#93853a','#6f7a34','#b58d3e'],BLOOM=['#f4f1e6','#f6f3ec','#e9d35a','#d9a7d6'];
export function parkFloor(scene,DT,y=0,street=null){const P=[],N=[],C=[],I=[],c=new THREE.Color();let ups=0;
  const bit=(x,z,r,yaw,tip,color,h)=>{const g=P.length/3,a=Math.cos(yaw)*r,b=Math.sin(yaw)*r,w=.55;c.set(color);const k=.8+.4*hash(x*7,z*5,3);
    for(const [u,v,t] of [[1,0,tip],[0,w,0],[-1,0,-tip*.4],[0,-w,0]]){P.push(x+a*u-b*v,h+t*r,z+b*u+a*v);N.push(-Math.cos(yaw)*tip*.3,1,-Math.sin(yaw)*tip*.3);C.push(c.r*k,c.g*k,c.b*k);}I.push(g,g+2,g+1,g,g+3,g+2);};
  const lit=[];for(let i=0;i<TRUNKS.length;i+=3){const x=TRUNKS[i],z=TRUNKS[i+1],R=TRUNKS[i+2];if(x<-330||x>340||z>30||z<-330)continue;const g=pathGap(x,z);if(g>9||R<.2)continue;
    const n=48+Math.floor(hash(x,z,31)*44);for(let k=0;k<n;k++){const a=hash(x+k,z,32)*6.283,d=R+.2+Math.pow(hash(x,z+k,33),.7)*4.6,u=x+Math.cos(a)*d,v=z+Math.sin(a)*d;bit(u,v,.065+.055*hash(k,x,34),a*3,.3+.5*hash(k,z,35),LEAF[Math.floor(hash(x+k,z+k,36)*LEAF.length)],y+(pathGap(u,v)<.1?.075:.062));}
    if(g>1&&!lit.some(q=>Math.hypot(q[0]-x,q[1]-z)<17)&&ups<46){lit.push([x,z]);ups++;const a=hash(x,z,37)*6.283;DT.lights.push({p:[x+Math.cos(a)*(R+.9),y+1.1,z+Math.sin(a)*(R+.9)],i:11,R:8.5,c:[1,.82,.56]});}}
  PATHS.forEach(Q=>Q.forEach(([x,z,nx,nz],i)=>{for(const sd of [-1,1]){if(hash(x,z,40+sd)<.55){const d=HW-.1+hash(x,z,42)*.35;bit(x+nx*d*sd,z+nz*d*sd,.05+.03*hash(x,z,43),i,.45,LEAF[i%LEAF.length],y+.095);}
    // a drift of flowers, thick in the middle, gone at the rim
    if(hash(x,z,44+sd)>.955){const ox=x+nx*sd*(HW+2.6+hash(x,z,46)*5),oz=z+nz*sd*(HW+2.6+hash(x,z,46)*5),col=BLOOM[Math.floor(hash(z,x,47)*BLOOM.length)];for(let k=0;k<70;k++){const a=hash(k,x,48)*6.283,d=hash(k,z,49)*(1.2+2.4*hash(k,1,50)),u=ox+Math.cos(a)*d,v=oz+Math.sin(a)*d;if(pathGap(u,v)<.35)continue;const h=y+.09+.07*hash(k,i,51);bit(u,v,.026+.012*hash(k,2,52),a,.1,col,h+.03);bit(u,v,.011,a,0,'#d9a92c',h+.034);}}}}));
  // the street trees shed too (owner's photo, 2026-12-26): a loose ring under each, thicker where the wind leaves them against the kerb; on the road they lie on the road
  if(street)for(const t of treesPlaced()){if(t.x<-200||t.x>200||t.z<-200||t.z>30||/shrub|bush|palm|pine/.test(t.name))continue;const n=46+Math.floor(hash(t.x,t.z,61)*44);
    for(let k=0;k<n;k++){const a=hash(t.x+k,t.z,62)*6.283,d=.7+Math.pow(hash(t.x,t.z+k,63),.8)*4.4,u=t.x+Math.cos(a)*d,v=t.z+Math.sin(a)*d,rd=street.road(u,v);if(!street.free(u,v)||rd&&hash(k,t.x,64)<.6)continue;
      bit(u,v,.055+.05*hash(k,t.x,65),a*3,.3+.6*hash(k,t.z,66),LEAF[Math.floor(hash(t.x+k,t.z+k,67)*LEAF.length)],rd?.032:.166);}}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(N,3));g.setAttribute('color',new THREE.Float32BufferAttribute(C,3));g.setIndex(I);
  const o=new THREE.Mesh(g,new THREE.MeshStandardMaterial({vertexColors:true,roughness:.85,side:THREE.DoubleSide,envMapIntensity:.5}));o.name='dt-park-floor';o.receiveShadow=true;scene.add(o);return {tris:I.length/3,ups};}
