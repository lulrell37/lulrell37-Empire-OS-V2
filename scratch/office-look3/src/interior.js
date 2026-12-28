// Multi-room, multi-floor interiors (owner, 2026-12-17: "every building gets real interiors: rooms, multiple floors, detail",
// "no blocks and cylinders at all", "utmost detail"). A home is built from a PLAN in its own metres (x east, z south, y up) and
// placed at (ox, y0, oz) in the world: physically on top of a tower (the penthouse) or inside its own house, so the windows
// look at the real city. Everything architectural is real profile work, not boxes: walls carry a two-step baseboard and a cove
// crown moulding on each painted face; every doorway gets an architrave on both faces, a jamb lining and a panelled door with a
// lever handle; windows get a frame, sash, glazing bar, stool and apron; glass curtain walls get bronze mullions, a head and a
// sill channel; stairs get bullnosed treads, risers, cut stringers, glass balustrade on stand-offs and a round handrail.
// Floors are photo materials (marble, oak, herringbone, carpet, tile) laid per room with marble saddles in the doorways.
// One walk grid per floor (util.js Nav is 2D); stairs are a tap-to-climb point at each end. Ceilings and their downlights are
// drawn only when the camera is below them (the game looks down into the rooms like The Sims). The returned object is the home
// contract main.js / amenities.js / lifeplay.js already use (nav, spawn, door, pc, bed, meshes, lights, ox, oz) plus floors,
// floorY, setFloor and exit.
import * as THREE from 'three';
import {Nav} from './util.js';
import {whenDrawn,surface} from './pbr.js';
import {cutaway} from './textures.js';
import {wallMap} from './wallCut.js';import {compact} from './compact.js';import {scope,register} from './stream.js';

// ---------------------------------------------------------------- geometry buckets (one merged mesh per material)
// A bucket writes straight into packed arrays that grow (2026-12-24, "still very laggy"): four corners a face instead of six, normals in 3 bytes instead of 12, colours in 6.
// The seven houses' shells came to 190 MB of corners, and building them out of plain lists took several times that for a moment, on the tablet, during loading.
class Bucket{
  constructor(){this.cap=0;this.v=0;this.i=[];this.hi=1;this.grow(256);}
  grow(n){const m=(T,k,o)=>{const a=new T(n*k);if(o)a.set(o);return a;};this.P=m(Float32Array,3,this.P);this.N=m(Int8Array,3,this.N);this.U=m(Float32Array,2,this.U);this.C=m(Float32Array,3,this.C);this.cap=n;}
  vert(x,y,z,n0,n1,n2,u,v,c){if(this.v===this.cap)this.grow(this.cap*2);const q=this.v++,a=q*3;this.P[a]=x;this.P[a+1]=y;this.P[a+2]=z;this.N[a]=Math.round(n0*127);this.N[a+1]=Math.round(n1*127);this.N[a+2]=Math.round(n2*127);this.U[q*2]=u;this.U[q*2+1]=v;
    this.C[a]=c[0];this.C[a+1]=c[1];this.C[a+2]=c[2];if(c[0]>this.hi||c[1]>this.hi||c[2]>this.hi)this.hi=Math.max(c[0],c[1],c[2]);return q;}
  geo(){const n=this.v,g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(this.P.slice(0,n*3),3));g.setAttribute('normal',new THREE.BufferAttribute(this.N.slice(0,n*3),3,true));g.setAttribute('uv',new THREE.BufferAttribute(this.U.slice(0,n*2),2));
    let c;if(this.hi>1)c=new THREE.BufferAttribute(this.C.slice(0,n*3),3);else{const q=new Uint16Array(n*3);for(let i=0;i<n*3;i++)q[i]=Math.round(Math.max(0,this.C[i])*65535);c=new THREE.BufferAttribute(q,3,true);}
    g.setAttribute('color',c);g.setIndex(new THREE.BufferAttribute(n>65535?new Uint32Array(this.i):new Uint16Array(this.i),1));g.computeBoundingSphere();return g;}}
class Geo{
  constructor(){this.b=new Map();}
  get(k){let g=this.b.get(k);if(!g){g=new Bucket();this.b.set(k,g);}return g;}
  // one triangle with a shared flat normal; vertices given in any order, wound to face n
  tri(k,a,b,c,n,ua,ub,uc,col){const g=this.get(k);const e1=[b[0]-a[0],b[1]-a[1],b[2]-a[2]],e2=[c[0]-a[0],c[1]-a[1],c[2]-a[2]];
    const gx=e1[1]*e2[2]-e1[2]*e2[1],gy=e1[2]*e2[0]-e1[0]*e2[2],gz=e1[0]*e2[1]-e1[1]*e2[0];
    if(gx*n[0]+gy*n[1]+gz*n[2]<0){[b,c]=[c,b];[ub,uc]=[uc,ub];}
    const w=col||WHITE;for(const [p,u] of [[a,ua],[b,ub],[c,uc]])g.i.push(g.vert(p[0],p[1],p[2],n[0],n[1],n[2],u[0],u[1],w));}
  quad(k,a,b,c,d,n,uv,col){const g=this.get(k),w=col||WHITE,q=[a,b,c,d].map((p,i)=>g.vert(p[0],p[1],p[2],n[0],n[1],n[2],uv[i][0],uv[i][1],w));
    const face=(i,j,l)=>{const A=[a,b,c,d],o=A[i],e=A[j],f=A[l],x1=e[0]-o[0],y1=e[1]-o[1],z1=e[2]-o[2],x2=f[0]-o[0],y2=f[1]-o[1],z2=f[2]-o[2];if((y1*z2-z1*y2)*n[0]+(z1*x2-x1*z2)*n[1]+(x1*y2-y1*x2)*n[2]<0)g.i.push(q[i],q[l],q[j]);else g.i.push(q[i],q[j],q[l]);};
    face(0,1,2);face(0,2,3);}
  // an axis-aligned slab with world-space UVs (tile = metres per texture repeat); faces: which of the six to draw; col(n) per face
  box(k,x0,y0,z0,x1,y1,z1,{tile=1,faces='xXyYzZ',col}={}){const c=n=>col?col(n):null,t=tile;
    if(faces.includes('Y'))this.quad(k,[x0,y1,z0],[x1,y1,z0],[x1,y1,z1],[x0,y1,z1],[0,1,0],[[x0/t,z0/t],[x1/t,z0/t],[x1/t,z1/t],[x0/t,z1/t]],c([0,1,0]));
    if(faces.includes('y'))this.quad(k,[x0,y0,z0],[x1,y0,z0],[x1,y0,z1],[x0,y0,z1],[0,-1,0],[[x0/t,z0/t],[x1/t,z0/t],[x1/t,z1/t],[x0/t,z1/t]],c([0,-1,0]));
    if(faces.includes('X'))this.quad(k,[x1,y0,z0],[x1,y1,z0],[x1,y1,z1],[x1,y0,z1],[1,0,0],[[z0/t,y0/t],[z0/t,y1/t],[z1/t,y1/t],[z1/t,y0/t]],c([1,0,0]));
    if(faces.includes('x'))this.quad(k,[x0,y0,z0],[x0,y1,z0],[x0,y1,z1],[x0,y0,z1],[-1,0,0],[[z0/t,y0/t],[z0/t,y1/t],[z1/t,y1/t],[z1/t,y0/t]],c([-1,0,0]));
    if(faces.includes('Z'))this.quad(k,[x0,y0,z1],[x1,y0,z1],[x1,y1,z1],[x0,y1,z1],[0,0,1],[[x0/t,y0/t],[x1/t,y0/t],[x1/t,y1/t],[x0/t,y1/t]],c([0,0,1]));
    if(faces.includes('z'))this.quad(k,[x0,y0,z0],[x1,y0,z0],[x1,y1,z0],[x0,y1,z0],[0,0,-1],[[x0/t,y0/t],[x1/t,y0/t],[x1/t,y1/t],[x0/t,y1/t]],c([0,0,-1]));}
  // sweep a 2D profile (points [x,y] in the frame X,Y) from P0 to P1. closed: profile is a loop; caps: close both ends (flat).
  // Each profile edge's normal points away from the profile's centroid (mouldings, rails, mullions are all near-convex).
  sweep(k,P0,P1,X,Y,prof,{closed=false,caps=false,tile=1,col,smooth=false,from}={}){   // from: a point behind the profile, for one with grooves in it (its own centroid would turn the grooves inside out)
    const L=Math.hypot(P1[0]-P0[0],P1[1]-P0[1],P1[2]-P0[2]);if(L<1e-5)return;const D=[(P1[0]-P0[0])/L,(P1[1]-P0[1])/L,(P1[2]-P0[2])/L];
    const at=(P,p)=>[P[0]+X[0]*p[0]+Y[0]*p[1],P[1]+X[1]*p[0]+Y[1]*p[1],P[2]+X[2]*p[0]+Y[2]*p[1]];
    let cx=0,cy=0;for(const p of prof){cx+=p[0];cy+=p[1];}cx/=prof.length;cy/=prof.length;if(from)[cx,cy]=from;
    const nOf=(p,q)=>{let nx=q[1]-p[1],ny=-(q[0]-p[0]);const l=Math.hypot(nx,ny)||1;nx/=l;ny/=l;const mx=(p[0]+q[0])/2-cx,my=(p[1]+q[1])/2-cy;if(nx*mx+ny*my<0){nx=-nx;ny=-ny;}
      return [X[0]*nx+Y[0]*ny,X[1]*nx+Y[1]*ny,X[2]*nx+Y[2]*ny];};
    const m=prof.length,last=closed?m:m-1;let v=0;
    for(let i=0;i<last;i++){const p=prof[i],q=prof[(i+1)%m],sl=Math.hypot(q[0]-p[0],q[1]-p[1]);const n=nOf(p,q);
      this.quad(k,at(P0,p),at(P1,p),at(P1,q),at(P0,q),n,[[0,v/tile],[L/tile,v/tile],[L/tile,(v+sl)/tile],[0,(v+sl)/tile]],col);v+=sl;}
    if(caps){const fan=(P,n)=>{const c=at(P,[cx,cy]);for(let i=0;i<m;i++){const p=prof[i],q=prof[(i+1)%m];this.tri(k,c,at(P,p),at(P,q),n,[cx,cy],p,q,col);}};
      fan(P0,[-D[0],-D[1],-D[2]]);fan(P1,D);}}
  // a rectangle loop of a moulding profile (door / panel / window surrounds): corners mitred by running each side to the
  // outer corner (the profile is extended to its own width), frame in the plane U (right) / V (up), N (out of the face)
  frame(k,C,U,V,N,w,h,prof,o={}){const pw=Math.max(...prof.map(p=>p[0]));const A=(a,b)=>[C[0]+U[0]*a+V[0]*b,C[1]+U[1]*a+V[1]*b,C[2]+U[2]*a+V[2]*b];
    const neg=v=>v.map(x=>-x);const hw=w/2,hh=h/2;
    // each side: profile x runs outward from the opening (away from its centre), y = out of the face
    this.sweep(k,A(-hw-pw,hh),A(hw+pw,hh),V,N,prof,o);           // top: outward = +V
    this.sweep(k,A(-hw-pw,-hh),A(hw+pw,-hh),neg(V),N,prof,o);     // bottom
    this.sweep(k,A(-hw,-hh),A(-hw,hh),neg(U),N,prof,o);           // left
    this.sweep(k,A(hw,-hh),A(hw,hh),U,N,prof,o);}                 // right
  // any three geometry, transformed
  add(k,geo,mat4,col){const g=geo;g.applyMatrix4(mat4);const P=g.attributes.position.array,N=g.attributes.normal?g.attributes.normal.array:null,U=g.attributes.uv?g.attributes.uv.array:null;
    const b=this.get(k),v0=b.v,n=P.length/3,w=col||WHITE;for(let i=0;i<n;i++)b.vert(P[i*3],P[i*3+1],P[i*3+2],N?N[i*3]:0,N?N[i*3+1]:1,N?N[i*3+2]:0,U?U[i*2]:0,U?U[i*2+1]:0,w);
    if(g.index)for(const q of g.index.array)b.i.push(v0+q);else for(let i=0;i<n;i++)b.i.push(v0+i);g.dispose();}
  meshes(mats){const out=[];for(const [k,g] of this.b){if(!g.i.length)continue;const geo=g.geo();
    const m=new THREE.Mesh(geo,mats(k));m.name='int:'+k;m.castShadow=!/glass|ceil|light/.test(k);m.receiveShadow=true;compact(m);out.push(m);}return out;}
}
// builds nothing: a sleeping house's plan is read for where he can walk, and nothing is drawn (home.wake)
class Mute extends Geo{tri(){}quad(){}box(){}sweep(){}frame(){}add(){}meshes(){return [];}}
const WHITE=[1,1,1];const hex=h=>{const c=new THREE.Color(h);return [c.r,c.g,c.b];};

// ---------------------------------------------------------------- profiles (metres): x = out of the surface / outward, y = up / along
// baseboard: a 12.5 cm two-step board with a bead and a cove at the top
const BASE=[[0,0],[.018,0],[.018,.088],[.014,.094],[.014,.104],[.009,.11],[.006,.12],[.0,.125]];
// crown: a 9 cm cove with a fillet top and bottom (y measured down from the ceiling, so negative)
const CROWN=(()=>{const p=[[0,-.092],[.006,-.092],[.006,-.084]];for(let i=0;i<=8;i++){const a=i/8*Math.PI/2;p.push([.006+.062*(1-Math.cos(a)),-.084+.068*Math.sin(a)]);}p.push([.074,-.012],[.074,0],[0,0]);return p;})();
// architrave: 7 cm, back band + ogee-ish step + bead toward the opening (x = outward from the opening edge, y = out of the wall)
const CASE=[[0,0],[0,.012],[.006,.016],[.012,.016],[.016,.012],[.05,.014],[.062,.022],[.07,.022],[.07,0]];
// panel moulding round a door's recessed panel (x = out over the stile, y = out of the leaf)
const BOLECTION=[[0,0],[.0,.004],[.006,.009],[.014,.009],[.02,.004],[.022,0]];
// chair rail: a rounded nosing over a small cove (x = out of the wall, y = up)
const DADO=1.12,RAILP=[[0,0],[.006,0],[.01,.01],[.02,.018],[.026,.028],[.026,.04],[.02,.05],[.008,.056],[0,.058]];
// window stool (the inside sill): x = into the room, y = up
const STOOL=[[-.02,-.025],[.055,-.025],[.062,-.019],[.064,-.009],[.06,0],[-.02,0]];
const roundProf=(r,seg=10)=>{const p=[];for(let i=0;i<seg;i++){const a=i/seg*Math.PI*2;p.push([Math.cos(a)*r,Math.sin(a)*r]);}return p;};
const roundRect=(w,h,r,seg=3)=>{const p=[];const c=[[w/2-r,h/2-r,0],[-w/2+r,h/2-r,1],[-w/2+r,-h/2+r,2],[w/2-r,-h/2+r,3]];for(const [cx,cy,q] of c)for(let i=0;i<=seg;i++){const a=(q+i/seg)*Math.PI/2;p.push([cx+Math.cos(a)*r,cy+Math.sin(a)*r]);}return p;};

// ---------------------------------------------------------------- materials
const MATDEF={
  paint:()=>surface('render',{map:null,color:0xffffff,roughness:.93,normalScale:.16}),                 // walls, tinted per face, with the fine nap a roller leaves (their old map-less paint was as smooth as plastic)
  trim:()=>new THREE.MeshStandardMaterial({color:0xf6f3ec,roughness:.38,vertexColors:true}),                  // satin enamel woodwork
  door:()=>new THREE.MeshStandardMaterial({color:0xffffff,roughness:.42,vertexColors:true}),
  brass:()=>new THREE.MeshStandardMaterial({color:0xc9a15a,roughness:.28,metalness:1}),
  chrome:()=>new THREE.MeshStandardMaterial({color:0xdfe3e8,roughness:.12,metalness:1}),
  bronze:()=>new THREE.MeshStandardMaterial({color:0x3b3530,roughness:.35,metalness:.85}),
  steel:()=>new THREE.MeshStandardMaterial({color:0x9aa0a6,roughness:.3,metalness:.9}),
  glass:()=>new THREE.MeshPhysicalMaterial({color:0xdde9ee,roughness:.04,metalness:0,transmission:0,transparent:true,opacity:.18,depthWrite:false,side:THREE.DoubleSide,envMapIntensity:1.6}),
  railglass:()=>new THREE.MeshPhysicalMaterial({color:0xcfe3dc,roughness:.05,transparent:true,opacity:.28,depthWrite:false,side:THREE.DoubleSide}),
  ceil:()=>new THREE.MeshStandardMaterial({color:0xfbfaf7,roughness:.95,emissive:0xfff6ea,emissiveIntensity:.22}),   // a little bounce light (the sun never reaches a ceiling)
  light:()=>new THREE.MeshBasicMaterial({color:0xfff2d6,toneMapped:false}),
  void:()=>new THREE.MeshStandardMaterial({color:0xffffff,roughness:1,vertexColors:true}),   // a club's painted-out ceiling: no shine off the lamps under it
  slab:()=>new THREE.MeshStandardMaterial({color:0xd9d6cf,roughness:.9}),
  walllight:()=>new THREE.MeshBasicMaterial({color:0xffe9c4,toneMapped:false}),   // a lit strip that belongs to a wall (it drops with it)
};
const FLOORDEF={oak:['lightoak',{roughness:.55},1.6],herring:['herring',{roughness:.5},1.1],walnut:['walnut',{},1.6],parquet:['parquet',{},2.4],
  marble:['whitemarble',{roughness:.18},1.6],calacatta:['marbleslab',{roughness:.9,color:0xe4e0da},2.4],travertine:['travertine',{roughness:.5},2],blackmarble:['blackmarble',{roughness:.15},1.6],clubmarble:['blackmarble',{roughness:.62},1.6],
  carpet:['carpet',{roughness:1},1.2],carpetw:['carpetw',{roughness:1},1.2],tile:['bathtile',{roughness:.3},1.2],porcelain:['porcelain',{roughness:.25},1.8],terrazzo:['terrazzo',{roughness:.3},2.4],
  checker:['checker',{roughness:.3},2],rubber:['epoxyflake',{roughness:.6,color:0x5c625c},2],
  epoxy:['epoxyflake',{roughness:.34},2],concrete:['concrete',{roughness:.8},3],
  castleflags:['flags',{roughness:.62,color:0x8d8a82},2.6],   // Castle Doom: worn dark flagstones
  // public buildings: grey-green station terrazzo, hard-wearing blue carpet, sealed dark concrete
  publictile:['bathtile',{roughness:.4,color:0x8d979a},1.2],publicporcelain:['porcelain',{roughness:.38,color:0x8b9094},1.8],
  clinic:['terrazzo',{roughness:.45,color:0x7d9490},1.6],theatre:['terrazzo',{roughness:.4,color:0x5d8278},1.6],
  school:['terrazzo',{roughness:.35,color:0xb9b3a4},2],schoolblue:['terrazzo',{roughness:.4,color:0x7f96ad},2],schoolgreen:['carpet',{roughness:1,color:0x6f8a6c},1.2],schoolred:['terrazzo',{roughness:.4,color:0xb08a72},2],court:['lightoak',{roughness:.22,color:0xf3e6d6},2],   // the schools
  // Westgate Mall (mallIn.js)
  labresin:['terrazzo',{roughness:.2,color:0xe9edf2},.8],labdark:['epoxyflake',{roughness:.42,color:0x6b6d70},2.6],vulcanrug:['carpet',{roughness:1,color:0x4a3f40},1.2],epoxylight:['terrazzo',{roughness:.22,color:0xe9edf2},3.2],toyblue:['carpet',{roughness:1,color:0x58aee0},1.2],taupecarpet:['carpet',{roughness:1,color:0xa8977c},1.2],rosecarpet:['carpet',{roughness:1,color:0xb98d88},1.2],cinemared:['carpet',{roughness:1,color:0x9c3a44},1.2],foodtile:['terrazzo',{roughness:.3,color:0xd9d2c2},2.2],
  roofdeck:['concrete',{roughness:.9,color:0x55585d},2.4],   // a dark sealed roof
  marblehome:['marbleslab',{roughness:.9,color:0xb4aea4},2.4],   // white marble indoors: real white marble gives back about half the light, so its veins show and it doesn't glare
  concourse:['travertine',{roughness:.34,color:0xa39a8c},2.4],
  station:['terrazzo',{roughness:.42,color:0x8f9893},2.4],navycarpet:['carpet',{roughness:1,color:0x5d6f8c},1.2],plumcarpet:['carpet',{roughness:1,color:0x7a3550},1.2],sealed:['concrete',{roughness:.6,color:0x858a88},3]};   // the garage: a polished epoxy floor, sealed concrete in the lobby edge
const matCache={};
function matFor(k){if(matCache[k])return matCache[k];let m;
  if(k.startsWith('floor:')){const [name,o]=FLOORDEF[k.slice(6)]||FLOORDEF.oak;m=whenDrawn(surface(name,{...o}));}
  else if(k.startsWith('wallsurf:')){m=whenDrawn(surface(k.slice(9),{roughness:.45}));}
  else m=(MATDEF[k]||MATDEF.paint)();
  // the shell drops with the walls (Sims walls up / cutaway / down); floors, ceilings, their lamps and the roof slab don't
  if(!k.startsWith('floor:')&&k!=='light'&&k!=='ceil'&&k!=='void'&&k!=='slab')cutaway(m,{wall:true});
  else if(k==='ceil'||k==='void'||k==='slab')cutaway(m);
  return matCache[k]=m;}
const tileOf=k=>k.startsWith('floor:')?((FLOORDEF[k.slice(6)]||FLOORDEF.oak)[2]):1;

// the ceiling's downlights as lights (lampLight.js): one per lamp the ceiling shows, each kept to its own room. FILL = what is left of the old lamp in the middle of the room, now only the light the walls throw back
export const FILL=.42;
export function downlights(home,fi=home.viewFloor??home.floor??0){const f=home.floors&&home.floors[fi],L=[],OX=home.ox||0,OZ=home.oz||0;if(!f||!f.rooms)return L;let a=1e9,b=1e9,c=-1e9,d=-1e9;const C=new THREE.Color();
  for(const r of f.rooms){if(r.void||r.x1==null)continue;a=Math.min(a,r.x0);b=Math.min(b,r.z0);c=Math.max(c,r.x1);d=Math.max(d,r.z1);const dark=r.lights===false||r.lamp===false||r.ceil===false;const w=r.x1-r.x0,e=r.z1-r.z0,h=r.ch||f.h||2.8;
    const step=Math.max(1.9,Math.sqrt(w*e/20)),nx=Math.max(1,Math.round(w/step)),nz=Math.max(1,Math.round(e/step)),gap=Math.max(w/nx,e/nz),i=dark?0:1.5*gap*gap*Math.max(.7,Math.min(1.35,(r.lamp||10)/10))*Math.min(1.6,h/2.8);C.set(r.lampColor||0xffdfb8);
    // wash: colours thrown down the walls by lamps hidden at the ceiling's edge (a club: dark overhead, the walls and the floor by them in colour)
    if(r.wash){const W=r.wash,box=[OX+r.x0-.07,OZ+r.z0-.07,OX+r.x1+.07,OZ+r.z1+.07],put=(x,z,n)=>{C.set(W.c[n%W.c.length]);L.push({x:OX+x,y:f.y+h-.25,z:OZ+z,R:h*1.5,i:W.i,c:[C.r,C.g,C.b],y0:f.y,box});};let n=0;
      for(const z of [r.z0+.75,r.z1-.75])for(let k=0,m=Math.round(w/3.2);k<m;k++)put(r.x0+(k+.5)*w/m,z,n++);for(const x of [r.x0+.75,r.x1-.75])for(let k=0,m=Math.round(e/3.2);k<m;k++)put(x,r.z0+(k+.5)*e/m,n++);}
    // spots: single lamps aimed by hand, [x, height, z, strength, reach, colour]: the key light on a stage, a picture light on a wall
    for(const [x,y,z,k,R,c] of r.spots||[]){C.set(c||0xffe2bd);L.push({x:OX+x,y:f.y+y,z:OZ+z,R,i:k,c:[C.r,C.g,C.b],y0:f.y,box:[OX+r.x0-.07,OZ+r.z0-.07,OX+r.x1+.07,OZ+r.z1+.07]});}
    if(dark)continue;
    for(let x=0;x<nx;x++)for(let z=0;z<nz;z++)L.push({x:OX+r.x0+(x+.5)*w/nx,y:f.y+h-.03,z:OZ+r.z0+(z+.5)*e/nz,R:Math.max(5.5,h*2.1),i,c:[C.r,C.g,C.b],y0:f.y,box:[OX+r.x0-.07,OZ+r.z0-.07,OX+r.x1+.07,OZ+r.z1+.07]});}
  L.mid=[OX+(a+c)/2,OZ+(b+d)/2];return L;}
// ---------------------------------------------------------------- the builder
// plan: {name, floors:[{y, h, rooms:[{id,name,x0,z0,x1,z1,floor,wall,ceil?,lights?}], walls:[{a:[x,z],b:[x,z],t?,l?,r?,
//   open:[{at,w,h?,kind:'door'|'arch'|'pass'|'window',sill?,leaf?,swing?}], glass?, half?}], stairs:[{x,z,dir,w,to,rail}]}],
//   spawn:[x,z,floor], exit:{...}, door:[x,z,floor]}   (all plan coordinates are local metres)
// o: {ox, oz, y0, area, physical, sign}
const awake=new Set();   // the big houses that are built now: the one he is in, and the last one until he goes into another
export function buildInterior(scene,plan,o={}){
  const OX=o.ox||0,OZ=o.oz||0,Y0=o.y0||0;const X=x=>OX+x,Z=z=>OZ+z;
  const root=new THREE.Group();root.name='interior:'+(plan.name||'home');scene.add(root);
  const floors=[];
  // the plan's bounds (every floor), for the nav grids
  let bx0=1e9,bz0=1e9,bx1=-1e9,bz1=-1e9;for(const f of plan.floors)for(const r of f.rooms){bx0=Math.min(bx0,r.x0);bz0=Math.min(bz0,r.z0);bx1=Math.max(bx1,r.x1);bz1=Math.max(bz1,r.z1);}
  const CELL=plan.cell||.25;
  let asleep=!!o.lazy,photos=null,under=false;
  const shell=(F,fi)=>{
    // far: a home built on top of a real building (the penthouse) while nobody is in it: only what the street sees through its glass, its outer walls, windows and
    // slabs, and the walls between the rooms as plain sheets. gi = everything only somebody inside can see
    const far=asleep&&!!o.facade,fy=Y0+F.y,H=F.h||3.0;const g=asleep&&!far?new Mute():new Geo(),gi=far?new Mute():g,gc=asleep?new Mute():new Geo();LEAVES=[];
    const nav=new Nav(X(bx0-1),Z(bz0-1),Math.ceil((bx1-bx0+2)/CELL),Math.ceil((bz1-bz0+2)/CELL),CELL);
    // everything starts closed; rooms open their floor (a nav cell is walkable only inside a room)
    nav.block(X(bx0-1),Z(bz0-1),X(bx1+1),Z(bz1+1),0);
    const roomAt=(x,z)=>F.rooms.find(r=>x>=r.x0&&x<=r.x1&&z>=r.z0&&z<=r.z1);
    // ---- floors (photo material per room, a slab edge under it) and ceilings
    // a hall as high as two floors (its upper half is a void room): `top` closes it with a beamed timber ceiling, seen from below only
    for(const r of F.rooms)if(r.void&&r.top===true)gc.box(r.ceilCol?'void':'ceil',X(r.x0),fy+H,Z(r.z0),X(r.x1),fy+H+.02,Z(r.z1),r.ceilCol?{faces:'y',col:()=>hex(r.ceilCol)}:{faces:'y'});   // top:true: a plain one (over a stair)
    for(const r of F.rooms)if(r.void&&r.top&&r.top!==true){const y=fy+H,col=hex(r.top),dk=()=>col,n=Math.max(2,Math.round((r.x1-r.x0)/3.3)),m=Math.max(1,Math.round((r.z1-r.z0)/3));gc.box('ceil',X(r.x0),y,Z(r.z0),X(r.x1),y+.02,Z(r.z1),{faces:'y'});
      const beam=(x0,z0,x1,z1,d)=>{gc.box('door',X(x0),y-d,Z(z0),X(x1),y,Z(z1),{faces:'xXyzZ',col:dk});};
      for(let i=0;i<=n;i++){const x=Math.min(r.x1-.13,Math.max(r.x0+.13,r.x0+i*(r.x1-r.x0)/n));beam(x-.13,r.z0,x+.13,r.z1,.34);beam(x-.17,r.z0,x+.17,r.z1,.06);}
      for(let j=0;j<=m;j++){const z=Math.min(r.z1-.09,Math.max(r.z0+.09,r.z0+j*(r.z1-r.z0)/m));beam(r.x0,z-.09,r.x1,z+.09,.24);beam(r.x0,z-.12,r.x1,z+.12,.05);}}
    // what a hung lamp hangs on, in a hall higher than its own rod: brass (or a black cord), a knuckle every metre or so, a turned rose at the ceiling
    for(const q of F.rods||[]){const k=q.cord?'bronze':'brass',r=q.cord?.004:.011,turn=(prof)=>{const N=20;for(let i=0;i<prof.length-1;i++){const [r0,h0]=prof[i],[r1,h1]=prof[i+1],dr=r1-r0,dh=h1-h0,l=Math.hypot(dr,dh)||1;
          for(let j=0;j<N;j++){const A=t=>[Math.cos(t),Math.sin(t)],[c0,s0]=A(j*Math.PI*2/N),[c1,s1]=A((j+1)*Math.PI*2/N),[cm,sm]=A((j+.5)*Math.PI*2/N),P=(R,c,s,h)=>[X(q.x)+R*c,fy+h,Z(q.z)+R*s];gi.quad(k,P(r0,c0,s0,h0),P(r0,c1,s1,h0),P(r1,c1,s1,h1),P(r1,c0,s0,h1),[cm*dh/l,-dr/l,sm*dh/l],[[0,0],[1,0],[1,1],[0,1]]);}}};
      const L=q.y1-q.y0,n=q.cord?0:Math.max(1,Math.round(L/1.1)),pr=[[r,q.y0]];for(let i=1;i<=n&&n>1;i++){const h=q.y0+L*i/(n+1);pr.push([r,h-.03],[r+.007,h-.026],[r+.014,h-.012],[r+.015,h],[r+.014,h+.012],[r+.007,h+.026],[r,h+.03]);}
      const R=q.cord?.05:.13;pr.push([r,q.y1-R*.62],[R*.2,q.y1-R*.56],[R*.42,q.y1-R*.44],[R*.72,q.y1-R*.26],[R*.92,q.y1-R*.16],[R,q.y1-R*.12],[R,q.y1]);turn(pr);}
    // where the storey below reaches out past this one: its flat roof, with a coping round the edge (it belongs to this floor, so it's there when he looks out from it)
    if(fi){const B=plan.floors[fi-1].rooms,cut=(q)=>[...new Set([...B,...F.rooms].flatMap(r=>[r[q+'0'],r[q+'1']]).map(v=>Math.round(v*1000)/1000))].sort((m,n)=>m-n),xs=cut('x'),zs=cut('z'),has=(L,x,z)=>L.some(r=>x>r.x0&&x<r.x1&&z>r.z0&&z<r.z1),
        open=(i,j)=>{if(i<0||j<0||i>=xs.length-1||j>=zs.length-1)return 0;const x=(xs[i]+xs[i+1])/2,z=(zs[j]+zs[j+1])/2;return !has(B,x,z)?0:has(F.rooms,x,z)?2:1;},cp=(a,b,c,d)=>g.box('trim',X(a),fy-.04,Z(b),X(c),fy+.16,Z(d),{faces:'YxXzZ'});
      for(let i=0;i<xs.length-1;i++)for(let j=0;j<zs.length-1;j++)if(open(i,j)===1){const [a,b,c,d]=[xs[i],zs[j],xs[i+1],zs[j+1]];g.box('slab',X(a),fy-.1,Z(b),X(c),fy-.03,Z(d),{faces:'YxXzZ'});
        if(!open(i-1,j))cp(a-.12,b,a+.2,d);if(!open(i+1,j))cp(c-.2,b,c+.12,d);if(!open(i,j-1))cp(a,b-.12,c,b+.2);if(!open(i,j+1))cp(a,d-.2,c,d+.12);}}
    for(const r of F.rooms){if(r.void)continue;const k='floor:'+(r.floor||'oak'),t=tileOf(k);
      // r.band: the room's floor inside a border of another floor (w metres wide, in metres from the walls), a brass strip let in between them
      if(r.band){const kb='floor:'+r.band.floor,tb=tileOf(kb),w=r.band.w||.45,q=r.band.in||0,A=[r.x0+q,r.z0+q,r.x1-q,r.z1-q],B=[A[0]+w,A[1]+w,A[2]-w,A[3]-w],
          put=(kk,tt,a,b,c,d,y=0)=>{if(c-a>.001&&d-b>.001)gi.box(kk,X(a),fy-.02,Z(b),X(c),fy+y,Z(d),{tile:tt,faces:'Y'});},
          ring=(kk,tt,P,Q,y=0)=>{put(kk,tt,P[0],P[1],P[2],Q[1],y);put(kk,tt,P[0],Q[3],P[2],P[3],y);put(kk,tt,P[0],Q[1],Q[0],Q[3],y);put(kk,tt,Q[2],Q[1],P[2],Q[3],y);};
        if(q)ring(k,t,[r.x0,r.z0,r.x1,r.z1],A);ring(kb,tb,A,B);put(k,t,...B);const b=.018;ring('brass',1,[B[0]-b,B[1]-b,B[2]+b,B[3]+b],B,.0015);if(q)ring('brass',1,[A[0]-b,A[1]-b,A[2]+b,A[3]+b],A,.0015);}
      else gi.box(k,X(r.x0),fy-.02,Z(r.z0),X(r.x1),fy,Z(r.z1),{tile:t,faces:'Y'});
      g.box('slab',X(r.x0),fy-.32,Z(r.z0),X(r.x1),fy-.02,Z(r.z1),{faces:far?'Yy':'y'});
      nav.block(X(r.x0),Z(r.z0),X(r.x1),Z(r.z1),1);   // the whole room; its walls (and glass, rails) block their own strips below
      // the ceiling, seen from below only; a grid of downlights (a trim ring, the lamp, a dark baffle) about every 1.8 m
      if(r.ceil!==false){const w=r.well,HC=r.ch||H;   // well [x0,z0,x1,z1]: a hole through to the floor above (a mall's court), with the floor's thickness round it
        for(const [a,b,c,d] of w?[[r.x0,r.z0,r.x1,w[1]],[r.x0,w[3],r.x1,r.z1],[r.x0,w[1],w[0],w[3]],[w[2],w[1],r.x1,w[3]]]:[[r.x0,r.z0,r.x1,r.z1]])if(c-a>.01&&d-b>.01)gc.box('ceil',X(a),fy+HC,Z(b),X(c),fy+HC+.02,Z(d),{faces:'y'});
        if(r.ceilCol){const c=hex(r.ceilCol);for(const [a,b,e,d] of w?[[r.x0,r.z0,r.x1,w[1]],[r.x0,w[3],r.x1,r.z1],[r.x0,w[1],w[0],w[3]],[w[2],w[1],r.x1,w[3]]]:[[r.x0,r.z0,r.x1,r.z1]])if(e-a>.01&&d-b>.01)gc.box('void',X(a),fy+HC-.012,Z(b),X(e),fy+HC-.004,Z(d),{faces:'y',col:()=>c});}   // a painted ceiling (the club's: black, so only the show is seen)
        const nx=Math.max(1,Math.round((r.x1-r.x0)/1.9)),nz=Math.max(1,Math.round((r.z1-r.z0)/1.9));
        // coffer (a colour): a beamed ceiling, each beam with a stepped moulding, the lamps in the middle of their coffers
        if(r.coffer&&!w){const col=hex(r.coffer),dk=()=>col,y=fy+HC,sx=nx%2?1:2,sz=nz%2?1:2,B=(a,b,c,d,h)=>gc.box('door',X(a),y-h,Z(b),X(c),y,Z(d),{faces:'xXyzZ',col:dk});
          for(let i=0;i<=nx;i+=sx){const q=r.x0+i*(r.x1-r.x0)/nx,e=i===0?.11:i===nx?-.11:0;B(q+e-.1,r.z0,q+e+.1,r.z1,.2);B(q+e-.15,r.z0,q+e+.15,r.z1,.11);B(q+e-.19,r.z0,q+e+.19,r.z1,.045);}
          for(let j=0;j<=nz;j+=sz){const q=r.z0+j*(r.z1-r.z0)/nz,e=j===0?.11:j===nz?-.11:0;B(r.x0,q+e-.1,r.x1,q+e+.1,.198);B(r.x0,q+e-.15,r.x1,q+e+.15,.108);B(r.x0,q+e-.19,r.x1,q+e+.19,.043);}}
        if(r.lights!==false)for(let i=0;i<nx;i++)for(let j=0;j<nz;j++){const lx=X(r.x0+(i+.5)*(r.x1-r.x0)/nx),lz=Z(r.z0+(j+.5)*(r.z1-r.z0)/nz);if(w&&lx>X(w[0])-.2&&lx<X(w[2])+.2&&lz>Z(w[1])-.2&&lz<Z(w[3])+.2)continue;
          const ring=new THREE.TorusGeometry(.055,.008,6,20);gc.add('trim',ring,new THREE.Matrix4().makeRotationX(Math.PI/2).setPosition(lx,fy+HC-.004,lz));
          const lamp=new THREE.CircleGeometry(.05,20);gc.add('light',lamp,new THREE.Matrix4().makeRotationX(Math.PI/2).setPosition(lx,fy+HC-.006,lz));}}}
    // lines painted on the floor: [x0,z0,x1,z1,colour]
    for(const [a,b,c,d,q] of F.paint||[]){const pc=hex(q);gi.box('trim',X(a),fy,Z(b),X(c),fy+.004,Z(d),{faces:'Y',col:()=>pc});}
    // ---- walls
    const wallCol=(r,def)=>hex((r&&r.wall)||def||'#ece7de');
    for(const W of byRoom(F.walls||[],F.rooms)){const [ax,az]=W.a,[bx,bz]=W.b,t=W.t||.14,L=Math.hypot(bx-ax,bz-az);if(L<.01)continue;
      const ux=(bx-ax)/L,uz=(bz-az)/L,nx=-uz,nz=ux;   // n = the wall's "left" side
      const hgt=W.half?1.05:H;
      // which room is on each side (for its paint colour and whether it gets trim): sampled 0.3 m off the wall's middle
      const mx=(ax+bx)/2,mz=(az+bz)/2,RL=roomAt(mx+nx*.3,mz+nz*.3),RR=roomAt(mx-nx*.3,mz-nz*.3);
      const colL=W.l?hex(W.l):wallCol(RL),colR=W.r?hex(W.r):wallCol(RR);
      const P=(s,y,side)=>[X(ax+ux*s+nx*side*t/2),fy+y,Z(az+uz*s+nz*side*t/2)];
      if(W.glass||W.rail){(W.rail?plan.rail?woodRail:railing:curtain)(g,plan.rail?{...W,col:hex(plan.rail)}:W,{ax,az,ux,uz,nx,nz,L,fy,H,X,Z,t});
        const g0=[ax,az],g1=[bx,bz];nav.block(X(Math.min(g0[0],g1[0])-.3),Z(Math.min(g0[1],g1[1])-.3),X(Math.max(g0[0],g1[0])+.3),Z(Math.max(g0[1],g1[1])+.3),0);
        for(const op of W.open||[]){const w=op.w||1.8,s0=op.at-w/2+.1,s1=op.at+w/2-.1;const xa=ax+ux*s0,za=az+uz*s0,xb=ax+ux*s1,zb=az+uz*s1;
          nav.block(X(Math.min(xa,xb)-Math.abs(nx)*.4),Z(Math.min(za,zb)-Math.abs(nz)*.4),X(Math.max(xa,xb)+Math.abs(nx)*.4),Z(Math.max(za,zb)+Math.abs(nz)*.4),1);}
        continue;}
      const opens=[...(W.open||[])].sort((p,q)=>p.at-q.at);
      // solid stretches between the openings, then the parts above and below each opening
      // a public room's dado (r.dado): the lower DADO metres in its own colour, under a chair rail
      const dL=RL&&RL.dado?hex(RL.dado):null,dR=RR&&RR.dado?hex(RR.dado):null;
      const seg=(s0,s1,y0,y1)=>{if(s1-s0<.005||y1-y0<.005)return;if((dL||dR)&&y0<DADO){const m=Math.min(y1,DADO);wallPiece(g,P,ux,uz,nx,nz,t,s0,s1,y0,m,dL||colL,dR||colR,s0===0,s1===L);if(y1-m<.005)return;y0=m;}
        wallPiece(g,P,ux,uz,nx,nz,t,s0,s1,y0,y1,colL,colR,s0===0,s1===L);};
      let cur=0;for(const op of opens){const w=op.w||.9,s0=op.at-w/2,s1=op.at+w/2;seg(cur,s0,0,hgt);
        const top=op.kind==='window'?(op.h||2.2):Math.min(hgt,op.h||(op.kind==='elevator'?2.3:2.1));if(op.kind!=='pass')seg(s0,s1,top,hgt);else seg(s0,s1,Math.min(hgt,op.h||2.4),hgt);
        if(op.kind==='window')seg(s0,s1,0,op.sill||.9);cur=s1;}
      seg(cur,L,0,hgt);
      // nav: the wall blocks its own strip; doors, arches and passes open again
      const blk=(s0,s1,val)=>{const xa=ax+ux*s0,za=az+uz*s0,xb=ax+ux*s1,zb=az+uz*s1,pad=t/2+.18;
        nav.block(X(Math.min(xa,xb)-Math.abs(nx)*pad),Z(Math.min(za,zb)-Math.abs(nz)*pad),X(Math.max(xa,xb)+Math.abs(nx)*pad),Z(Math.max(za,zb)+Math.abs(nz)*pad),val);};
      blk(0,L,0);for(const op of opens)if(op.kind!=='window'&&op.kind!=='elevator'){const w=op.w||.9;blk(op.at-w/2+.08,op.at+w/2-.08,1);}
      // trim along both faces (not on a half wall's top side, not across openings that reach the floor)
      if(!far&&!W.half&&!W.bare){const runs=[];cur=0;for(const op of opens){if(op.kind==='window')continue;const w=op.w||.9,ex=op.kind==='door'?.07:op.kind==='elevator'?.11:0;runs.push([cur,op.at-w/2-ex]);cur=op.at+w/2+ex;}runs.push([cur,L]);
        for(const side of[1,-1]){const col=side>0?colL:colR,R=side>0?RL:RR;if(!R)continue;const N=[nx*side,0,nz*side];
          for(const [s0,s1] of runs)if(s1-s0>.02){g.sweep('trim',P(s0-.02,0,side),P(s1+.02,0,side),N,[0,1,0],BASE,{col:hex(R.trim||'#f6f3ec')});}
          if(R.dado){const cut=[];let c=0;for(const op of opens){if(op.kind==='window'&&(op.sill||.9)>=DADO)continue;const w=op.w||.9,ex=op.kind==='window'?.08:op.kind==='door'?.07:0;cut.push([c,op.at-w/2-ex]);c=op.at+w/2+ex;}cut.push([c,L]);
            for(const [s0,s1] of cut)if(s1-s0>.02)g.sweep('trim',P(s0-.01,DADO-.03,side),P(s1+.01,DADO-.03,side),N,[0,1,0],RAILP,{col:hex(R.rail||R.trim||'#f6f3ec')});}
          if(R.crown!==false)g.sweep('trim',P(-.08,H,side),P(L+.08,H,side),N,[0,1,0],CROWN,{col:hex(R.trim||'#f6f3ec')});}}
      // the room's own wall finish (r.finish): moulded panels, timber slats, tiling, pilasters
      if(!far&&!W.half&&!W.bare)for(const side of[1,-1]){const R=side>0?RL:RR;if(R&&R.finish&&(!R.finish.face||R.finish.face[0]*nx*side+R.finish.face[1]*nz*side>.9))finish(g,P,ux,uz,[nx*side,0,nz*side],side,L,H,opens,R,side>0?colL:colR);}
      // openings: jamb linings, architraves, doors, windows
      // (seen from the street through the glass, a door between two rooms is a shut, plain one)
      if(far&&RL&&RR)for(const op of opens)if(op.kind==='door'){const w=op.w||.9,q=[ax+ux*(op.at-w/2),az+uz*(op.at-w/2),ax+ux*(op.at+w/2),az+uz*(op.at+w/2)],e=.02;
        g.box('door',X(Math.min(q[0],q[2])-Math.abs(nx)*e),fy,Z(Math.min(q[1],q[3])-Math.abs(nz)*e),X(Math.max(q[0],q[2])+Math.abs(nx)*e),fy+Math.min(hgt,op.h||2.1),Z(Math.max(q[1],q[3])+Math.abs(nz)*e),{col:()=>hex(op.color||RL.door||'#f4f1ea')});}
      if(!far||!RL||!RR)for(const op of opens){const w=op.w||.9;
        if(op.kind==='arch'&&op.round!==false){const top=Math.min(hgt,op.h||2.1);roundArch(g,P,ux,uz,nx,nz,t,op.at,w,top,colL,colR,RL&&RR&&RL.ceilCol&&RR.ceilCol?colL:null);}
        else if(op.kind==='door'||op.kind==='arch'){const top=Math.min(hgt,op.h||2.1);opening(g,P,ux,uz,nx,nz,t,op.at,w,top,RL,RR,op.kind==='door'?op:null);}
        if(op.kind==='window')(op.round?windowRound:windowIn)(g,P,ux,uz,nx,nz,t,op.at,w,op.sill||.9,op.h||2.2,RL,RR,op);
        if(op.kind==='elevator')elevator(g,P,ux,uz,nx,nz,t,op.at,w,Math.min(hgt,op.h||2.3));}}
    // ---- stairs (from this floor up to floor `to`)
    for(const S of F.stairs||[])stair(gi,plan.rail?{...S,wood:hex(plan.rail)}:S.paint?{...S,paint:hex(S.paint)}:S,{fy,X,Z,nav,rise:(plan.floors[S.to].y-F.y)});
    // ---- door thresholds: a marble saddle wherever two rooms with different floors meet in a doorway
    for(const W of F.walls||[])if(!W.glass&&!W.rail)for(const op of W.open||[]){if(op.kind==='window'||op.kind==='elevator')continue;const [ax,az]=W.a,[bx,bz]=W.b,L=Math.hypot(bx-ax,bz-az),ux=(bx-ax)/L,uz=(bz-az)/L,t=(W.t||.14),w=op.w||.9;
      const cx=ax+ux*op.at,cz=az+uz*op.at;const x0=cx-Math.abs(ux)*w/2-Math.abs(uz)*t/2,x1=cx+Math.abs(ux)*w/2+Math.abs(uz)*t/2,z0=cz-Math.abs(uz)*w/2-Math.abs(ux)*t/2,z1=cz+Math.abs(uz)*w/2+Math.abs(ux)*t/2;
      gi.box('floor:marble',X(x0),fy,Z(z0),X(x1),fy+.008,Z(z1),{tile:1.6,faces:'YxXzZ'});}
    // ---- meshes
    const grp=new THREE.Group();grp.name=`interior:${plan.name}:floor${fi}`;root.add(grp);
    for(const m of g.meshes(matFor)){m.userData.shell=true;grp.add(m);}
    // doors on hinges: open to 95 deg in their swing direction when anyone is within reach of the doorway, back to ajar after
    const doors=(asleep&&!far?[]:LEAVES).map(L=>{const pv=new THREE.Group();pv.position.set(...L.hinge);pv.rotation.y=L.closed+L.dir*L.ajar;for(const m of L.lg.meshes(matFor))pv.add(m);pv.userData.shell=true;grp.add(pv);
      return {pv,closed:L.closed,dir:L.dir,ajar:L.ajar,mid:L.mid,a:L.ajar};});LEAVES=[];
    const cg=new THREE.Group();cg.name='ceiling';grp.add(cg);for(const m of gc.meshes(matFor)){m.castShadow=false;m.userData.lid=true;cg.add(m);}
    // furniture group for this floor (the home's own builder fills it)
    const fur=new THREE.Group();fur.name='furniture';fur.userData.fy=fy;grp.add(fur);
    // room lights: one warm light per big room (none in closets / halls), off the ceiling
    const lights=[];for(const r of F.rooms){if(r.void||r.lamp===false)continue;const a=(r.x1-r.x0)*(r.z1-r.z0);if(a<9&&!r.lamp)continue;
      const L=new THREE.PointLight(r.lampColor||0xffe2bd,FILL*(r.lamp||(a>40?14:8)),Math.max(r.x1-r.x0,r.z1-r.z0)*1.6,1.6);L.position.set(X((r.x0+r.x1)/2),fy+(r.ch||H)-.35,Z((r.z0+r.z1)/2));grp.add(L);lights.push(L);}
    return {i:fi,y:fy,h:H,nav,bare:nav.walk.slice(),doors,group:grp,ceil:cg,furniture:fur,lights,rooms:F.rooms,walls:F.walls||[],stairs:F.stairs||[]};};   // bare = where he could walk with no furniture in
  plan.floors.forEach((F,fi)=>floors.push(shell(F,fi)));
  // ---- the roof (a physical home seen from outside): a slab over every top-floor room that has a ceiling, a parapet cap round
  // the edge; hidden while he is inside (the camera looks down into the rooms)
  const roof=new THREE.Group();roof.name='roof';root.add(roof);
  if(o.physical){const TF=floors[floors.length-1],rg=new Geo(),ry=TF.y+TF.h+.02;
    for(const r of TF.rooms){if(r.ceil===false||r.void)continue;rg.box('slab',X(r.x0),ry,Z(r.z0),X(r.x1),ry+.42,Z(r.z1),{faces:'Yy'});}
    const PAR=roundRect(.34,.5,.03,2);
    const edges=[[[bx0,bz0],[bx1,bz0]],[[bx1,bz0],[bx1,bz1]],[[bx1,bz1],[bx0,bz1]],[[bx0,bz1],[bx0,bz0]]];
    for(const [[xa,za],[xb,zb]] of edges)rg.sweep('bronze',[X(xa),ry+.2,Z(za)],[X(xb),ry+.2,Z(zb)],[0,1,0],[ -(zb-za)/(Math.hypot(xb-xa,zb-za)), 0, (xb-xa)/Math.hypot(xb-xa,zb-za)],PAR,{closed:true,caps:true});
    for(const m of rg.meshes(matFor))roof.add(m);}
  // ---- the home object
  let cur=0,vf=null,inside=true,ready=false;   // vf = the floor being LOOKED at when it isn't his own (the level switcher)
  const at=(p,f)=>({x:X(p[0]),z:Z(p[1]),floor:f??p[2]??0});
  // take what the builder drew off every floor, and put on what it is to be now (its rooms, or while he is out only its outside)
  const strip=()=>{const bin=c=>{c.removeFromParent();c.traverse(m=>{if(m.isMesh)m.geometry.dispose();});};for(const f of floors){for(const c of [...f.group.children])if(c.userData.shell)bin(c);for(const c of [...f.ceil.children])if(c.userData.lid)bin(c);f.doors=[];}},
    relay=()=>floors.forEach((f,fi)=>{const n=shell({...plan.floors[fi],rooms:f.rooms,walls:f.walls},fi);
      for(const c of [...n.group.children])if(c.userData.shell){f.group.add(c);if(!asleep)register(c);}for(const c of [...n.ceil.children]){f.ceil.add(c);if(!asleep)register(c);}n.group.removeFromParent();f.doors=n.doors;});
  const home={name:plan.name,ox:OX,oz:OZ,y0:Y0,physical:!!o.physical,cutaway:true,area:o.area,floors,root,roof,
    get floor(){return cur;},get nav(){return floors[cur].nav;},get floorY(){return floors[cur].y;},
    // the level switcher (owner, 2026-12-19: "a level switcher like sims"): which floor is shown, apart from the one he stands on
    get viewFloor(){return vf??cur;},get viewY(){return floors[vf??cur].y;},
    setView(i){const n=i==null?cur:Math.max(0,Math.min(floors.length-1,i));vf=n===cur?null:n;return this.refresh();},
    meshes:o.physical?[]:[root],lights:o.physical?[]:floors.flatMap(f=>f.lights),furniture:floors[0].furniture,
    setFloor(i){cur=Math.max(0,Math.min(floors.length-1,i));vf=null;return this.refresh();},
    // inside: the floors above his are hidden and the roof is off; outside (a physical home seen from the street): every floor's
    // shell shows, no furniture, no room lights, the roof on
    inside(v){inside=!!v;return this.refresh();},
    get isInside(){return inside;},
    // build mode (homeLive.js): this floor's rooms and walls drawn again from new ones. The floor object, its furniture, its walking map and its lamps stay the same
    // things (a different number of lamps would make every material compile again); only what the builder drew is swapped
    redraw(fi,E){const f=floors[fi],n=shell({...plan.floors[fi],...E},fi),bin=o=>{o.removeFromParent();o.traverse(m=>{if(m.isMesh)m.geometry.dispose();});};
      for(const c of [...f.group.children])if(c.userData.shell)bin(c);for(const c of [...f.ceil.children])if(c.userData.lid)bin(c);
      for(const c of [...n.group.children])if(c.userData.shell)f.group.add(c);for(const c of [...n.ceil.children])f.ceil.add(c);n.group.removeFromParent();
      f.doors=n.doors;f.rooms=n.rooms;f.walls=n.walls;f.bare=n.bare;const A=r=>(r.x1-r.x0)*(r.z1-r.z0),R=f.rooms.filter(r=>!r.void&&r.lamp!==false&&(A(r)>=9||r.lamp)).sort((a,b)=>A(b)-A(a));
      f.lights.forEach((l,i)=>{const r=R[i];if(!r){l.intensity=0;return;}l.color.set(r.lampColor||0xffe2bd);l.intensity=FILL*(r.lamp||(A(r)>40?14:8));l.distance=Math.max(r.x1-r.x0,r.z1-r.z0)*1.6;l.position.set(X((r.x0+r.x1)/2),f.y+f.h-.35,Z((r.z0+r.z1)/2));});
      return this.refresh();},
    // a big house's rooms (6-14 MB each) are only built as he goes in, and go again when he is in another one (o.lazy; 2026-12-25, for the lag)
    get asleep(){return asleep;},
    wake(){if(!asleep)return;for(const h of [...awake])h.rest();awake.add(home);asleep=false;if(o.facade)strip();photos=scope(()=>relay());},
    rest(){if(asleep||!o.lazy||inside)return;asleep=true;awake.delete(home);if(photos){photos();photos=null;}strip();if(o.facade)relay();},
    refresh(){if(inside&&asleep&&ready)home.wake();const top=vf??cur;floors.forEach((f,j)=>{f.group.visible=inside?j<=top:true;f.furniture.visible=inside;f.ceil.visible=inside&&j===top&&under;for(const l of f.lights)l.visible=inside&&(j===top||j===top-1);});roof.visible=!inside;return floors[cur];},
    // the camera has come down into the room with him: the ceiling and its lamps are there to see. From above they would only be in the way
    overhead(cam){const f=floors[vf??cur],p=cam.position,u=inside&&p.y<f.y+f.h-.12&&p.y>f.y&&p.x>X(bx0)&&p.x<X(bx1)&&p.z>Z(bz0)&&p.z<Z(bz1);if(u!==under){under=u;f.ceil.visible=u;}},
    // the floor's map of its walls, for cutaway (wallCut.js); made again when build mode changes the walls
    wallMap(){const f=floors[vf??cur];if(f.wmOf!==f.walls){f.wmOf=f.walls;if(f.wm&&f.wm.tex)f.wm.tex.dispose();f.wm=wallMap(f.rooms,f.walls);}return f.wm;},
    // how far the camera may go: over the whole house (world metres)
    bounds(){return [X(bx0)-3,Z(bz0)-3,X(bx1)+3,Z(bz1)+3];},
    // the stairs on his floor stay whole when the walls drop: their xz boxes (world), at most 4
    keepBoxes(){const f=floors[vf??cur],out=[];for(const S of f.stairs){const [x0,z0,x1,z1]=stairEnds(S).span;out.push([X(x0)-.3,Z(z0)-.3,X(x1)+.3,Z(z1)+.3]);}return out.slice(0,4);},
    // ceilings only when the camera is under them (called every frame)
    // swing the doors: people = [[x,z], ...] on this floor (him, the household)
    update(dt,people){const f=floors[cur];if(!f||!inside)return;for(const d of f.doors){let near=false;for(const p of people)if(Math.hypot(p[0]-d.mid[0],p[1]-d.mid[1])<1.5){near=true;break;}
      const tgt=near?1.66:d.ajar;if(Math.abs(d.a-tgt)>.002){d.a+=(tgt-d.a)*Math.min(1,dt*(near?5:2.2));d.pv.rotation.y=d.closed+d.dir*d.a;}}},
    // …and through a well, or up an open stair, the floor above is there to look up at while the camera is under this one's ceiling
    view(camY){for(const f of floors)f.ceil.visible=camY<f.y+f.h-.05;const i=vf??cur,f=floors[i];if(inside&&f&&floors[i+1]&&(f.stairs.length||f.rooms.some(r=>r.well)))floors[i+1].group.visible=camY<f.y+f.h-.05;},
    // stairs: the tap points at the bottom and top of each flight
    stairPoints(){const out=[];floors.forEach((f,fi)=>{for(const S of f.stairs){const e=stairEnds(S);const y0=f.y,y1=floors[S.to].y,B=[X(e.bottom[0]),Z(e.bottom[1])],T=[X(e.top[0]),Z(e.top[1])],up=e.path.map(([x,z,k])=>[X(x),Z(z),y0+(y1-y0)*k]);
      // flight = the walk up (or down) the treads: foot of the flight at its floor, a turn's landing, head of it at the other floor
      out.push({floor:fi,to:S.to,x:B[0],z:B[1],go:[X(e.below[0]),Z(e.below[1])],land:[X(e.above[0]),Z(e.above[1])],flight:up});
      out.push({floor:S.to,to:fi,x:T[0],z:T[1],go:[X(e.above[0]),Z(e.above[1])],land:[X(e.below[0]),Z(e.below[1])],flight:[...up].reverse()});}});return out;},
  };
  // spots the game needs (main.js interactables0): the front door, the computer, the bed
  // box = a size (square, 2.1 high) or [width, depth, height]; y from its floor (pick.js)
  const spot=(p,box=1)=>{if(!p)return null;const s=at(p),[bw,bd,bh]=Array.isArray(box)?box:[box,box,2.1];return {x:s.x,z:s.z,floor:s.floor,go:[s.x+(p[3]||0),s.z+(p[4]||0)],box:[s.x-bw/2,0,s.z-bd/2,s.x+bw/2,bh,s.z+bd/2]};};
  const sp=at(plan.spawn||[0,0,0]);home.spawn={x:sp.x,z:sp.z,floor:sp.floor};
  home.door=spot(plan.door);home.pc=spot(plan.pc,.9);home.bed=spot(plan.bed,plan.bedBox||2.2);
  home.exit=o.exit||null;
  home.setFloor(home.spawn.floor||0);if(o.physical||o.lazy)home.inside(false);ready=true;
  return home;
}

// ---------------------------------------------------------------- pieces
// a stretch of wall from s0 to s1 (along), y0 to y1, painted colL on the left face and colR on the right; open ends get a
// rounded plaster end (bullnose) instead of a flat cut
// one long wall past several rooms is drawn room by room, so each takes its own paint, trim and finish (2026-12-25: the wine room's red ran on through
// the penthouse's foyer, study and powder room). Never cut inside an opening. The plan's own walls stay whole, for build mode.
function byRoom(walls,rooms){const out=[];for(const W of walls){if(W.glass||W.rail||W.half||W.l||W.r){out.push(W);continue;}const [ax,az]=W.a,[bx,bz]=W.b,L=Math.hypot(bx-ax,bz-az);if(L<.01)continue;const ux=(bx-ax)/L,uz=(bz-az)/L,nx=-uz,nz=ux;
    const cuts=new Set();for(const r of rooms){const span=ux?[r.x0,r.x1]:[r.z0,r.z1],off=ux?[r.z0,r.z1]:[r.x0,r.x1],o=ux?az:ax;if(Math.abs(ux)>.01&&Math.abs(uz)>.01)continue;if(o<off[0]-.35||o>off[1]+.35)continue;for(const v of span){const s=ux?(v-ax)/ux:(v-az)/uz;if(s>.25&&s<L-.25&&!(W.open||[]).some(p=>Math.abs(p.at-s)<(p.w||.9)/2+.12))cuts.add(+s.toFixed(3));}}
    const S=[0,...[...cuts].sort((a,b)=>a-b),L],at=s=>[ax+ux*s,az+uz*s];if(S.length===2){out.push(W);continue;}
    for(let i=0;i<S.length-1;i++)out.push({...W,a:at(S[i]),b:at(S[i+1]),open:(W.open||[]).filter(p=>p.at>=S[i]&&p.at<S[i+1]).map(p=>({...p,at:p.at-S[i]}))});}
  return out;}
function wallPiece(g,P,ux,uz,nx,nz,t,s0,s1,y0,y1,colL,colR,startEnd,endEnd){
  s0-=.004;s1+=.004;y1+=.004;   // slices lap a little, sideways and up into the ceiling: edge to edge, a pixel of what is behind showed through
  const q=(side,col)=>{const N=[nx*side,0,nz*side];const a=P(s0,y0,side),b=P(s1,y0,side),c=P(s1,y1,side),d=P(s0,y1,side);g.quad('paint',a,b,c,d,N,[[s0,y0],[s1,y0],[s1,y1],[s0,y1]],col);};
  q(1,colL);q(-1,colR);
  // the top (only shows on half walls and in cut-away views): a plaster cap
  const tL=P(s0,y1,1),tR=P(s1,y1,1),bR=P(s1,y1,-1),bL=P(s0,y1,-1);g.quad('paint',tL,tR,bR,bL,[0,1,0],[[0,0],[1,0],[1,1],[0,1]],hex('#f1ede6'));
  // ends: a flat return (they meet other walls or a jamb lining covers them)
  for(const [s,dir] of [[s0,-1],[s1,1]]){const N=[ux*dir,0,uz*dir];const I=.97,a=P(s,y0,I),b=P(s,y0,-I),c=P(s,y1,-I),d=P(s,y1,I);   // a hair inside the faces: flush with them it showed as a line down every wall where a slice ends
    g.quad('paint',a,b,c,d,N,[[0,y0],[t,y0],[t,y1],[0,y1]],colL);}
  // the underside of a header over an opening
  if(y0>.01){const a=P(s0,y0,1),b=P(s1,y0,1),c=P(s1,y0,-1),d=P(s0,y0,-1);g.quad('paint',a,b,c,d,[0,-1,0],[[0,0],[1,0],[1,1],[0,1]],colL);}}

// ---- wall finishes: what a decorated room has on its walls instead of flat paint. R.finish = {style, …}
//   frames  two rows of moulded panels with a chair rail and a picture rail; fill = the colour inside them, rail = the mouldings' colour
//   slats   upright timber battens on a dark backing, `y1` high, a cap and a warm lit line over it; mat = a photo wood (walnut, oak…)
//   tile    glazed tiling to `y1` under a bullnose; mat = a photo tile
//   flush   smooth lab panels with dark joints between them, a steel line at hand height and a thin lit line on top; fill = the panels' colour
//   face: [x, z] puts it only on the wall that looks that way (the wall behind a bed)
//   pilasters: true adds a fluted pilaster on every stretch too narrow for a panel, and between the panels every ~4.5 m
const FLUTE=(w,d)=>{const p=[[-w/2,0],[-w/2,d]],n=5,e=.035,q=(w-2*e)/n;for(let i=0;i<n;i++){const x=-w/2+e+i*q;for(let j=0;j<=5;j++){const a=Math.PI*j/5;p.push([x+q/2-(q/2-.006)*Math.cos(a),d-.016*Math.sin(a)]);}}p.push([w/2,d],[w/2,0]);return p;};
const PICRAIL=[[0,0],[.008,0],[.012,.012],[.024,.02],[.03,.034],[.03,.044],[.018,.05],[.01,.062],[0,.066]];
const PANELP=[[0,0],[0,.006],[.008,.018],[.018,.022],[.026,.016],[.034,.018],[.042,.008],[.046,0]];
const BATTEN=roundRect(.046,.036,.008,2);
function pilaster(g,q,U,N,s,w,H,col){const V=[0,1,0],d=.06;g.sweep('trim',q(s,.34),q(s,H-.62),U,N,FLUTE(w,d),{col,from:[0,-1]});
  // base: plinth, torus, cove; capital: necking, ovolo, abacus. Each is a slab with a turned edge: a horizontal sweep plus its two returns
  const slab=(y0,y1,o,ww)=>{const h=y1-y0,r=Math.min(.012,h/3),pr=[[0,0],[o-r,0],[o,r],[o,h-r],[o-r,h],[0,h]];g.sweep('trim',q(s-ww/2,y0),q(s+ww/2,y0),N,V,pr,{closed:true,caps:true,col});};
  slab(0,.2,.1,w+.09);slab(.2,.25,.09,w+.07);slab(.25,.3,.075,w+.035);slab(.3,.34,.085,w+.055);
  slab(H-.62,H-.58,.08,w+.045);slab(H-.58,H-.42,.066,w+.012);slab(H-.42,H-.37,.085,w+.055);slab(H-.37,H-.3,.105,w+.1);slab(H-.3,H-.095,.12,w+.13);}
function finish(g,P,ux,uz,N,side,L,H,opens,R,wallC){const F=R.finish,U=[ux,0,uz],V=[0,1,0],trim=hex(F.rail||R.trim||'#f6f3ec'),q=(s,y,o=0)=>{const p=P(s,y,side);return [p[0]+N[0]*o,p[1],p[2]+N[2]*o];};
  // the clear stretches of this wall: from the room's own corners, between the openings
  const lo=.09,runs=[];let c=lo;for(const o of opens){const w=o.w||.9,e=o.kind==='window'?.17:o.kind==='elevator'?.45:o.kind==='door'?.12:.06;runs.push([c,o.at-w/2-e]);c=o.at+w/2+e;}runs.push([c,L-lo]);
  const over=opens.map(o=>({s0:o.at-(o.w||.9)/2,s1:o.at+(o.w||.9)/2,top:o.kind==='window'?(o.h||2.2):Math.min(H,o.h||2.1),win:o.kind==='window',sill:o.sill||.9}));
  const fill=F.fill?hex(F.fill):null,panel=(s0,s1,y0,y1)=>{const w=s1-s0,h=y1-y0;if(w<.22||h<.2)return;const C=q((s0+s1)/2,(y0+y1)/2);g.frame('trim',C,U,V,N,w-.092,h-.092,PANELP,{col:trim});
    if(fill){const e=.04;g.quad('paint',q(s0+e,y0+e,.0025),q(s1-e,y0+e,.0025),q(s1-e,y1-e,.0025),q(s0+e,y1-e,.0025),N,[[0,0],[1,0],[1,1],[0,1]],fill);}};
  const top=H-.52;
  if(F.style==='frames'){for(const [a,b] of runs){const w=b-a;if(w<.3)continue;
      if(F.pilasters&&w<1.15){pilaster(g,q,U,N,(a+b)/2,Math.min(.46,w-.16),H,trim);continue;}
      const bays=F.pilasters?Math.max(1,Math.round(w/4.6)):1,pw=.42,cuts=[];for(let i=1;i<bays;i++){const s=a+i*w/bays;pilaster(g,q,U,N,s,pw,H,trim);cuts.push(s);}
      let p0=a;for(const s of [...cuts,null]){const p1=s==null?b:s-pw/2-.09,m=p1-p0,n=Math.max(1,Math.round(m/(F.step||1.3))),gap=.13,pwid=(m-gap*(n+1))/n;
        for(let i=0;i<n;i++){const s0=p0+gap+i*(pwid+gap);if(!R.dado||true)panel(s0,s0+pwid,.24,DADO-.1);panel(s0,s0+pwid,DADO+.13,top);}
        if(!R.dado)g.sweep('trim',q(p0,DADO-.03),q(p1,DADO-.03),N,V,RAILP,{caps:true,col:trim});p0=s==null?0:s+pw/2+.09;}}
    // over the openings: a long shallow panel; the picture rail runs the whole wall
    for(const o of over)panel(o.s0+.02,o.s1-.02,Math.max(o.top+.2,DADO+.13),top);
    g.sweep('trim',q(-.02,H-.44),q(L+.02,H-.44),N,V,PICRAIL,{col:trim});}
  else if(F.style==='flush'){const y0=.12,yr=1.02,y1=F.y1||Math.min(H-.5,3.3),col=hex(F.fill||'#e9ecf0'),low=hex(F.low||F.fill||'#dfe3e9'),J=.014;for(const [a,b] of runs){const w=b-a;if(w<.12)continue;const n=Math.max(1,Math.round(w/(F.step||1.5))),pw=w/n;
      g.quad('paint',q(a,y0,.003),q(b,y0,.003),q(b,y1,.003),q(a,y1,.003),N,[[0,0],[1,0],[1,1],[0,1]],hex('#3a3f48'));
      for(let i=0;i<n;i++){const s=a+(i+.5)*pw,pr=roundRect(pw-J,.022,.006,2);g.sweep('trim',q(s,y0,.014),q(s,yr-.03,.014),U,N,pr,{closed:true,caps:true,col:low});g.sweep('trim',q(s,yr+.03,.014),q(s,y1,.014),U,N,pr,{closed:true,caps:true,col});}
      g.sweep('trim',q(a,yr-.022,.004),q(b,yr-.022,.004),N,V,[[0,0],[.024,0],[.03,.006],[.03,.038],[.024,.044],[0,.044]],{closed:true,caps:true,col:hex(F.line||'#8f97a3')});
      g.sweep('trim',q(a,y1),q(b,y1),N,V,[[0,0],[.05,0],[.056,.006],[.056,.03],[.05,.036],[0,.036]],{caps:true,col});g.sweep('walllight',q(a+.02,y1+.037),q(b-.02,y1+.037),N,V,[[.012,0],[.034,0],[.034,.008],[.012,.008]],{closed:true});}}
  else if(F.style==='slats'){const y0=.135,y1=F.y1||2.75,m='wallsurf:'+(F.mat||'walnut'),st=F.step||.092;for(const [a,b] of runs){const w=b-a;if(w<.2)continue;const n=Math.floor(w/st),e=(w-(n-1)*st)/2;
      g.quad('paint',q(a,y0,.004),q(b,y0,.004),q(b,y1,.004),q(a,y1,.004),N,[[0,0],[1,0],[1,1],[0,1]],hex(F.back||'#16130f'));
      for(let i=0;i<n;i++)g.sweep(m,q(a+e+i*st,y0,.021),q(a+e+i*st,y1,.021),U,N,BATTEN,{closed:true,col:F.tint?hex(F.tint):undefined});
      g.sweep(m,q(a,y1),q(b,y1),N,V,[[0,0],[.05,0],[.056,.006],[.056,.05],[.05,.056],[0,.056]],{caps:true,col:F.tint?hex(F.tint):undefined});g.sweep('walllight',q(a+.03,y1+.057),q(b-.03,y1+.057),N,V,[[.012,0],[.03,0],[.03,.008],[.012,.008]],{closed:true});}
    g.sweep('trim',q(-.02,H-.44),q(L+.02,H-.44),N,V,PICRAIL,{col:trim});}
  else if(F.style==='tile'){const y1=F.y1||2.4,m='wallsurf:'+(F.mat||'subway'),t=F.tile||1.2,col=F.tint?hex(F.tint):undefined,o=.012;const put=(a,b,c0,d)=>{if(b-a<.02||d-c0<.02)return;g.quad(m,q(a,c0,o),q(b,c0,o),q(b,d,o),q(a,d,o),N,[[a/t,c0/t],[b/t,c0/t],[b/t,d/t],[a/t,d/t]],col);};
    for(const [a,b] of runs){put(a-lo,b,0,y1);if(b-a>.05)g.sweep('trim',q(a-lo,y1),q(b,y1),N,V,[[0,0],[.014,0],[.02,.006],[.02,.022],[.014,.03],[0,.032]],{caps:true,col:trim});}
    for(const w of over){if(w.win){put(w.s0-.17,w.s1+.17,0,Math.min(y1,w.sill-.13));}}}}
// a doorway: jamb linings on the three inner faces, an architrave on each painted face, and (doors) a panelled leaf with a lever
// a modern rounded arch (owner 2026-12-17: "use big arches for a more modern look"): no casing, plaster wraps the opening. The
// opening is a rectangle up to `top`; this fills the two upper corners (spandrels) on both faces down to a curve that springs
// `rise` below the top, and lines the reveal: straight jambs to the springline, then a curved soffit.
function roundArch(g,P,ux,uz,nx,nz,t,at,w,top,colL,colR,inner){const hw=w/2,rise=Math.min(hw,.75),spring=top-rise,n=18;
  const pt=i=>{const a=Math.PI*(1-i/n);return [at+hw*Math.cos(a),spring+rise*Math.sin(a),a];};
  const plaster=inner||hex('#f1ede6');
  for(const side of[1,-1]){const N=[nx*side,0,nz*side],col=side>0?colL:colR;
    for(let i=0;i<n;i++){const [s1,y1]=pt(i),[s2,y2]=pt(i+1),cs=i<n/2?at-hw:at+hw;   // fan from each top corner
      g.tri('paint',P(s1,y1,side),P(s2,y2,side),P(cs,top,side),N,[s1,y1],[s2,y2],[cs,top],col);}}
  // reveal: jambs, then the curved soffit (normals point into the opening)
  // (the jambs are the wall pieces' own end returns, drawn full height; drawing them again here z-fought)
  for(let i=0;i<n;i++){const [s1,y1,a1]=pt(i),[s2,y2,a2]=pt(i+1),am=(a1+a2)/2;const N=[-Math.cos(am)*ux,-Math.sin(am),-Math.cos(am)*uz];
    g.quad('paint',P(s1,y1,1),P(s2,y2,1),P(s2,y2,-1),P(s1,y1,-1),N,[[0,0],[1,0],[1,1],[0,1]],plaster);}}
// a round-headed window or garden door (op.round; the country club): a half circle on top, slim bars with a fan in the head, a moulding that follows the curve
function windowRound(g,P,ux,uz,nx,nz,t,at,w,sill,top,RL,RR,op){const hw=w/2,spring=top-hw,n=28,bar=hex(op.bar||'#21493b'),Nz=[nx,0,nz],up=[0,1,0],U=[ux,0,uz];
  const pt=(i,r=hw)=>{const a=Math.PI*(1-i/n);return [at+r*Math.cos(a),spring+r*Math.sin(a),a];},J=(a,b,c,d,N,col)=>g.quad('trim',a,b,c,d,N,[[0,0],[1,0],[1,1],[0,1]],col);
  for(const side of [1,-1]){const R=side>0?RL:RR,N=[nx*side,0,nz*side],col=R?hex(R.wall||'#f1ede6'):hex('#f1ede6');
    for(let i=0;i<n;i++){const [s1,y1]=pt(i),[s2,y2]=pt(i+1),cs=i<n/2?at-hw:at+hw;g.tri('paint',P(s1,y1,side),P(s2,y2,side),P(cs,top,side),N,[s1,y1],[s2,y2],[cs,top],col);}
    if(!R)continue;const tc=hex(R.trim||'#f6f3ec'),q=(s,y,o)=>{const p=P(s,y,side);return [p[0]+N[0]*o,p[1],p[2]+N[2]*o];};
    // the moulding: a flat face, a raised outer bead
    const rings=[[hw,0],[hw,.016],[hw+.065,.016],[hw+.07,.030],[hw+.095,.030],[hw+.10,0]];
    for(let k=0;k<rings.length-1;k++){const [r1,o1]=rings[k],[r2,o2]=rings[k+1],dr=r2-r1,d0=o2-o1,l=Math.hypot(dr,d0)||1,nr=-d0/l,no=dr/l;
      for(let i=0;i<n;i++){const [a1,b1,t1]=pt(i,r1),[a2,b2,t2]=pt(i+1,r1),[c1,d1]=pt(i,r2),[c2,d2]=pt(i+1,r2),am=(t1+t2)/2;J(q(a1,b1,o1),q(a2,b2,o1),q(c2,d2,o2),q(c1,d1,o2),[Math.cos(am)*nr*ux+N[0]*no,Math.sin(am)*nr,Math.cos(am)*nr*uz+N[2]*no],tc);}
      for(const e of [-1,1])J(q(at+e*r1,sill,o1),q(at+e*r1,spring,o1),q(at+e*r2,spring,o2),q(at+e*r2,sill,o2),[e*nr*ux+N[0]*no,0,e*nr*uz+N[2]*no],tc);}
    if(sill>.2){g.sweep('trim',P(at-hw-.12,sill,side),P(at+hw+.12,sill,side),N,up,STOOL,{caps:true,col:tc});g.sweep('trim',P(at-hw-.09,sill-.025,side),P(at+hw+.09,sill-.025,side),[0,-1,0],N,[[0,0],[0,.014],[.09,.014],[.1,0]],{col:tc});}}
  // the reveal: two jambs, the sill, the curved head
  for(const [s,d] of [[at-hw,1],[at+hw,-1]])J(P(s,sill,1),P(s,sill,-1),P(s,spring,-1),P(s,spring,1),[ux*d,0,uz*d]);J(P(at-hw,sill,1),P(at+hw,sill,1),P(at+hw,sill,-1),P(at-hw,sill,-1),up);
  for(let i=0;i<n;i++){const [s1,y1,a1]=pt(i),[s2,y2,a2]=pt(i+1),am=(a1+a2)/2;J(P(s1,y1,1),P(s2,y2,1),P(s2,y2,-1),P(s1,y1,-1),[-Math.cos(am)*ux,-Math.sin(am),-Math.cos(am)*uz]);}
  // the frame and the bars
  const rod=(a,b,c,d,W=.032,D=.045)=>{const l=Math.hypot(c-a,d-b);if(l<.03)return;const dx=(c-a)/l,dy=(d-b)/l;g.sweep('trim',P(a,b,0),P(c,d,0),[-dy*ux,dx,-dy*uz],Nz,roundRect(W,D,.006).map(p=>[p[0],p[1]]),{closed:true,col:bar});},f=hw-.035,dbl=sill<.2,mid=op.bars||(w>1.5?3:2);
  for(const e of [-1,1])rod(at+e*f,sill,at+e*f,spring,.07,.06);rod(at-hw,sill+.04,at+hw,sill+.04,dbl?.16:.07,.06);rod(at-hw,spring,at+hw,spring,.06,.06);for(let i=0;i<n;i++){const [a,b]=pt(i,f),[c,d]=pt(i+1,f);rod(a,b,c,d,.07,.06);}
  for(let i=1;i<=mid;i++){const s=at-hw+w*i/(mid+1);rod(s,sill,s,spring,dbl&&mid%2&&i===(mid+1)/2?.12:.032);}const rows=Math.max(2,Math.round((spring-sill)/.62));for(let i=1;i<rows;i++){const y=sill+(spring-sill)*i/rows;rod(at-hw,y,at+hw,y);}
  const r0=hw*.36;for(let i=0;i<12;i++){const A=k=>Math.PI*k/12,p=k=>[at+r0*Math.cos(A(k)),spring+r0*Math.sin(A(k))];rod(...p(i),...p(i+1));}for(const k of [1,2,3,4,5]){const a=Math.PI*k/6;rod(at+r0*Math.cos(a),spring+r0*Math.sin(a),at+f*Math.cos(a),spring+f*Math.sin(a));}
  g.quad('glass',P(at-hw,sill,0),P(at+hw,sill,0),P(at+hw,spring,0),P(at-hw,spring,0),Nz,[[0,0],[1,0],[1,1],[0,1]]);
  for(let i=0;i<n;i++){const [a,b]=pt(i),[c,d]=pt(i+1);g.tri('glass',P(at,spring,0),P(c,d,0),P(a,b,0),Nz,[.5,0],[.6,1],[.4,1]);}}
function opening(g,P,ux,uz,nx,nz,t,at,w,top,RL,RR,door){const U=[ux,0,uz];
  const s0=at-w/2,s1=at+w/2,lin=.018;
  // jamb linings (18 mm boards proud of the plaster by 2 mm each side)
  const jc=hex((RL&&RL.trim)||(RR&&RR.trim)||'#f6f3ec'),J=(a,b,c,d,N)=>g.quad('trim',a,b,c,d,N,[[0,0],[1,0],[1,1],[0,1]],jc);
  for(const [s,dir] of [[s0,1],[s1,-1]]){const N=[ux*dir,0,uz*dir];J(P(s,0,1.02),P(s,0,-1.02),P(s,top,-1.02),P(s,top,1.02),N);}
  J(P(s0,top,1.02),P(s1,top,1.02),P(s1,top,-1.02),P(s0,top,-1.02),[0,-1,0]);void lin;
  // architraves both faces (a frame open at the bottom: legs and a head with mitred corners)
  for(const side of[1,-1]){const R=side>0?RL:RR;if(!R)continue;const N=[nx*side,0,nz*side];const col=hex(R.trim||'#f6f3ec');
    const pw=.07;const base=(s,y)=>P(s,y,side);
    g.sweep('trim',base(s0,0),base(s0,top),[-ux,0,-uz],N,CASE,{col});g.sweep('trim',base(s1,0),base(s1,top),U,N,CASE,{col});
    g.sweep('trim',base(s0-pw,top),base(s1+pw,top),[0,1,0],N,CASE,{col});
    // plinth blocks at the foot of each leg (where the baseboard stops)
    for(const [s,d] of [[s0,-1],[s1,1]]){const a=base(s,0),b=base(s+d*.085,0);const x0=Math.min(a[0],b[0]),x1=Math.max(a[0],b[0]),z0=Math.min(a[2],b[2]),z1=Math.max(a[2],b[2]);
      const o=.024;g.box('trim',x0-Math.abs(N[0])*0+Math.min(0,N[0]*o),a[1],z0+Math.min(0,N[2]*o),x1+Math.max(0,N[0]*o),a[1]+.15,z1+Math.max(0,N[2]*o),{col:()=>col});}}
  if(!door||door.leaf===false)return;
  // the leaf: 40 mm, hung on the swing side's face, shown slightly ajar (12 deg) so the room reads as open; two raised-and-fielded
  // panels each side (bolection moulding), a lever on a round rose both sides, three butt hinges
  const side=door.swing||1,ajar=(door.ajar??12)*Math.PI/180,lw=w-.006,lh=top-.012,th=.04;
  const hinge=P(s0+.003,0,side*.6);const m=new THREE.Matrix4();const yaw=Math.atan2(uz,ux);
  // leaf local frame: x along the leaf from the hinge, y up, z out of its face
  const ang=-yaw+(side>0?-ajar:ajar);
  m.makeRotationY(ang).setPosition(hinge[0],hinge[1]+.006,hinge[2]);
  const leafCol=hex(door.color||(RL&&RL.door)||'#f4f1ea');
  const lg=new Geo();
  lg.box('door',0,0,-th/2,lw,lh,th/2,{col:()=>leafCol});
  for(const face of[1,-1]){const N=[0,0,face];
    // stiles 12 cm, top rail 12 cm, lock rail at 1.0 m, bottom rail 22 cm: two tall panels and two short? keep a classic two-panel
    const pans=[[.12,.22,lw-.12,.92],[.12,1.08,lw-.12,lh-.12]];
    for(const [x0,y0,x1,y1] of pans){const C=[(x0+x1)/2,(y0+y1)/2,face*th/2];
      // the fielded panel: a shallow raised field with a bevel (sweep of a slope round the panel), then the bolection frame
      lg.frame('door',C,[face,0,0].map((v,i)=>i===0?1:0),[0,1,0],N,(x1-x0)-.06,(y1-y0)-.06,[[0,-.004],[.03,0]],{col:leafCol});
      lg.frame('door',C,[1,0,0],[0,1,0],N,(x1-x0),(y1-y0),BOLECTION,{col:leafCol});}}
  // lever handles (a rose, a neck, a curved lever) both faces at 1.0 m, 6 cm in from the latch edge
  for(const face of[1,-1]){const rose=new THREE.CylinderGeometry(.027,.029,.008,28);lg.add('brass',rose,new THREE.Matrix4().makeRotationX(Math.PI/2).setPosition(lw-.065,1.0,face*(th/2+.004)));
    const neck=new THREE.CylinderGeometry(.009,.011,.05,16);lg.add('brass',neck,new THREE.Matrix4().makeRotationX(Math.PI/2).setPosition(lw-.065,1.0,face*(th/2+.03)));
    const curve=new THREE.CatmullRomCurve3([new THREE.Vector3(lw-.065,1.0,face*(th/2+.055)),new THREE.Vector3(lw-.1,1.0,face*(th/2+.062)),new THREE.Vector3(lw-.16,.996,face*(th/2+.058)),new THREE.Vector3(lw-.19,.99,face*(th/2+.05))]);
    lg.add('brass',new THREE.TubeGeometry(curve,14,.0085,10,false),new THREE.Matrix4());}
  for(const hy of[.22,lh/2,lh-.22]){const k=new THREE.CylinderGeometry(.007,.007,.1,12);lg.add('brass',k,new THREE.Matrix4().setPosition(-.002,hy,side*th/2*.0));}
  // the leaf is its own piece on a hinge (the floor's builder hangs it), so it swings open for whoever walks through (home.update)
  const mid=P(at,0,0);LEAVES.push({lg,hinge:[hinge[0],hinge[1]+.006,hinge[2]],closed:-yaw,dir:side>0?-1:1,ajar,mid:[mid[0],mid[2]]});}
let LEAVES=[];

// a window in a solid wall: reveal linings, a frame with a sash and one glazing bar, glass, a stool and apron inside, a sill outside
function windowIn(g,P,ux,uz,nx,nz,t,at,w,sill,head,RL,RR){const s0=at-w/2,s1=at+w/2;
  const jc=hex((RL&&RL.trim)||(RR&&RR.trim)||'#f6f3ec'),J=(a,b,c,d,N)=>g.quad('trim',a,b,c,d,N,[[0,0],[1,0],[1,1],[0,1]],jc);
  for(const [s,dir] of [[s0,1],[s1,-1]])J(P(s,sill,1),P(s,sill,-1),P(s,head,-1),P(s,head,1),[ux*dir,0,uz*dir]);
  J(P(s0,head,1),P(s1,head,1),P(s1,head,-1),P(s0,head,-1),[0,-1,0]);J(P(s0,sill,1),P(s1,sill,1),P(s1,sill,-1),P(s0,sill,-1),[0,1,0]);
  // frame + sash in the middle of the wall: 6 cm frame, 5 cm sash, a horizontal glazing bar at 60 %
  const C=P(at,(sill+head)/2,0),U=[ux,0,uz],V=[0,1,0],N=[nx,0,nz],hgt=head-sill;
  for(const face of[1,-1]){const Nf=N.map(v=>v*face);const Cf=[C[0]+Nf[0]*.02,C[1],C[2]+Nf[2]*.02];
    g.frame('trim',Cf,face>0?U:U.map(v=>-v),V,Nf,w-.12,hgt-.12,[[0,0],[0,.012],[.06,.012],[.06,0]],{col:hex('#f3f1ec')});
    g.frame('trim',Cf,face>0?U:U.map(v=>-v),V,Nf,w-.22,hgt-.22,[[0,0],[0,.008],[.045,.016],[.05,0]],{col:hex('#f3f1ec')});}
  const gb=sill+hgt*.6;g.sweep('trim',P(s0+.06,gb,0),P(s1-.06,gb,0),[0,1,0],N,roundRect(.035,.03,.006).map(p=>[p[0],p[1]]),{closed:true});
  g.quad('glass',P(s0+.06,sill+.06,0),P(s1-.06,sill+.06,0),P(s1-.06,head-.06,0),P(s0+.06,head-.06,0),N,[[0,0],[1,0],[1,1],[0,1]]);
  // the stool and apron on each painted face; the architrave round the rest
  for(const side of[1,-1]){const R=side>0?RL:RR;if(!R)continue;const Ns=[nx*side,0,nz*side],col=hex(R.trim||'#f6f3ec');
    g.sweep('trim',P(s0-.1,sill,side),P(s1+.1,sill,side),Ns,[0,1,0],STOOL,{caps:true,col});
    g.sweep('trim',P(s0-.07,sill-.025,side),P(s1+.07,sill-.025,side),[0,-1,0],Ns,[[0,0],[0,.014],[.09,.014],[.1,0]],{col});
    g.sweep('trim',P(s0,sill,side),P(s0,head,side),U.map(v=>-v),Ns,CASE,{col});g.sweep('trim',P(s1,sill,side),P(s1,head,side),U,Ns,CASE,{col});
    g.sweep('trim',P(s0-.07,head,side),P(s1+.07,head,side),[0,1,0],Ns,CASE,{col});}}

// a glass curtain wall (floor to ceiling): bronze mullions every ~1.5 m with a rounded-rectangle section, a head channel and a sill
// channel, a slim transom at 0.45 m on the lower lites, glass, and the slab edge outside with a metal fascia
function curtain(g,W,{ax,az,ux,uz,nx,nz,L,fy,H,X,Z}){const U=[ux,0,uz],N=[nx,0,nz];
  const at=(s,y,o=0)=>[X(ax+ux*s+nx*o),fy+y,Z(az+uz*s+nz*o)];
  const MUL=roundRect(.06,.14,.008,2);
  // mullion positions: evenly ~1.5 m apart, plus both edges of every opening (a sliding glass door: no fixed glass there, a
  // slim bronze frame round the sliding leaf, pulled half open)
  const ops=(W.open||[]).map(o=>[o.at-(o.w||1.8)/2,o.at+(o.w||1.8)/2]);let cuts=[0];
  const stretch=(a,b)=>{const n=Math.max(1,Math.round((b-a)/1.5));for(let i=1;i<=n;i++)cuts.push(a+i*(b-a)/n);};
  let c0=0;for(const [a,b] of ops){stretch(c0,a);cuts.push(b);c0=b;}stretch(c0,L);cuts=[...new Set(cuts.map(v=>+v.toFixed(4)))].sort((p,q)=>p-q);
  const inOp=(s0,s1)=>ops.some(([a,b])=>s0>=a-.01&&s1<=b+.01);
  for(const s of cuts)g.sweep('bronze',at(s,0),at(s,H),U,N,MUL,{closed:true});
  for(const [a,b] of ops){const lw=(b-a)/2,sx=a+lw*.5;   // the sliding leaf, half open, on the outer track
    const C=at(sx+lw/2,H/2-.03,-.06);g.frame('bronze',C,U,[0,1,0],N.map(v=>-v),lw-.06,H-.2,[[0,0],[0,.03],[.05,.03],[.05,0]],{});
    g.quad('glass',at(sx+.03,.13,-.06),at(sx+lw-.03,.13,-.06),at(sx+lw-.03,H-.16,-.06),at(sx+.03,H-.16,-.06),N,[[0,0],[1,0],[1,1],[0,1]]);
    const pull=new THREE.CylinderGeometry(.012,.012,.9,12);const pp=at(sx+lw-.09,1.05,.0);g.add('steel',pull,new THREE.Matrix4().setPosition(pp[0],pp[1],pp[2]));}
  g.sweep('bronze',at(-.03,H-.03),at(L+.03,H-.03),U,[0,1,0],roundRect(.16,.06,.008,2),{closed:true,caps:true});
  g.sweep('bronze',at(-.03,.03),at(L+.03,.03),U,[0,1,0],roundRect(.16,.06,.008,2),{closed:true,caps:true});
  if(!W.noTransom)for(let i=0;i<cuts.length-1;i++)if(!inOp(cuts[i],cuts[i+1]))g.sweep('bronze',at(cuts[i]+.03,.48),at(cuts[i+1]-.03,.48),N,[0,1,0],roundRect(.08,.04,.006,2),{closed:true});
  for(let i=0;i<cuts.length-1;i++){const s0=cuts[i]+.03,s1=cuts[i+1]-.03;if(s1<=s0||inOp(cuts[i],cuts[i+1]))continue;g.quad('glass',at(s0,.06),at(s1,.06),at(s1,H-.06),at(s0,H-.06),N,[[0,0],[1,0],[1,1],[0,1]]);}
  // slab edge and a fascia band outside (between this floor's glass and the one below)
  const o=-.12;g.quad('bronze',at(-.05,-.34,o),at(L+.05,-.34,o),at(L+.05,0,o),at(-.05,0,o),N.map(v=>-v),[[0,0],[1,0],[1,1],[0,1]]);}

// a glass balustrade (terraces, the edge of a stair void): 12 mm panels in a floor shoe, a stainless round handrail on top
function railing(g,W,{ax,az,ux,uz,nx,nz,L,fy,X,Z}){const U=[ux,0,uz],N=[nx,0,nz],at=(s,y,o=0)=>[X(ax+ux*s+nx*o),fy+y,Z(az+uz*s+nz*o)];
  const ops=(W.open||[]).map(o=>[o.at-(o.w||1)/2,o.at+(o.w||1)/2]);const runs=[];let c=0;for(const [a,b] of ops){runs.push([c,a]);c=b;}runs.push([c,L]);
  for(const [r0,r1] of runs){if(r1-r0<.05)continue;
    g.sweep('steel',at(r0,.05),at(r1,.05),N,[0,1,0],roundRect(.07,.1,.006,2),{closed:true,caps:true});
    const n=Math.max(1,Math.round((r1-r0)/1.4));for(let i=0;i<n;i++){const s0=r0+i*(r1-r0)/n+.008,s1=r0+(i+1)*(r1-r0)/n-.008;
      g.quad('railglass',at(s0,.1),at(s1,.1),at(s1,1.02),at(s0,1.02),N,[[0,0],[1,0],[1,1],[0,1]]);}
    g.sweep('steel',at(r0-.03,1.06),at(r1+.03,1.06),N,[0,1,0],roundProf(.024,16),{closed:true,caps:true});}}

// a timber balustrade (plan.rail = its colour): turned balusters on a moulded kerb under a broad handrail, square newels with ball caps
const BALUSTER=[[0,0],[.024,0],[.024,.1],[.017,.115],[.021,.13],[.013,.16],[.022,.27],[.024,.33],[.014,.5],[.0105,.62],[.019,.665],[.013,.69],[.021,.715],[.021,.8]];
const HANDRAIL=[[-.034,0],[-.034,.016],[-.042,.026],[-.042,.044],[-.026,.062],[0,.068],[.026,.062],[.042,.044],[.042,.026],[.034,.016],[.034,0]];
let BALGEO=null;const baluster=h=>{BALGEO=BALGEO||new THREE.LatheGeometry(BALUSTER.map(([x,y])=>new THREE.Vector2(x,y/.8)),9);const b=BALGEO.clone();b.scale(1,h,1);return b;};
function newel(g,x,y,z,h,col){const m=new THREE.Matrix4(),put=(geo,yy)=>g.add('door',geo,m.clone().setPosition(x,y+yy,z),col),bx=(w,hh,yy)=>put(new THREE.BoxGeometry(w,hh,w),yy+hh/2);
  bx(.15,.16,0);bx(.11,h-.16,.16);bx(.135,.03,.3);bx(.135,.03,h-.28);bx(.16,.035,h);bx(.12,.02,h+.035);put(new THREE.SphereGeometry(.058,18,12),h+.1);}
function woodRail(g,W,{ax,az,ux,uz,nx,nz,L,fy,X,Z}){const N=[nx,0,nz],at=(s,y,o=0)=>[X(ax+ux*s+nx*o),fy+y,Z(az+uz*s+nz*o)],col=W.col,opt={closed:true,caps:true,col};
  const ops=(W.open||[]).map(o=>[o.at-(o.w||1)/2,o.at+(o.w||1)/2]);const runs=[];let c=0;for(const [a,b] of ops){runs.push([c,a]);c=b;}runs.push([c,L]);
  for(const [r0,r1] of runs){if(r1-r0<.05)continue;g.sweep('door',at(r0,0),at(r1,0),N,[0,1,0],[[-.06,-.3],[-.06,.05],[-.045,.075],[.045,.075],[.06,.05],[.06,-.3]],opt);g.sweep('door',at(r0,.93),at(r1,.93),N,[0,1,0],HANDRAIL,opt);
    const m=Math.max(1,Math.round((r1-r0)/2.6)),step=(r1-r0)/m;for(let i=0;i<=m;i++){const p=at(r0+i*step,0);newel(g,p[0],p[1],p[2],1.02,col);}
    for(let i=0;i<m;i++){const n=Math.max(1,Math.round((step-.2)/.155));for(let k=0;k<n;k++){const p=at(r0+i*step+.1+(k+.5)*(step-.2)/n,.075);g.add('door',baluster(.86),new THREE.Matrix4().setPosition(p[0],p[1],p[2]),col);}}}}

// elevator doors in a wall: a brushed-steel frame, two leaves meeting in the middle, a call panel beside it
function elevator(g,P,ux,uz,nx,nz,t,at,w,top){const U=[ux,0,uz];
  for(const side of[1,-1]){const N=[nx*side,0,nz*side];const C=P(at,top/2,side);
    g.frame('steel',[C[0],C[1],C[2]],U,[0,1,0],N,w,top,[[0,0],[0,.03],[.1,.03],[.11,0]],{});
    for(const half of[-1,1]){const s0=half<0?at-w/2:at,s1=half<0?at:at+w/2;const a=P(s0+.004,0,side*.45),b=P(s1-.004,0,side*.45),c=P(s1-.004,top,side*.45),d=P(s0+.004,top,side*.45);
      g.quad('steel',a,b,c,d,N,[[0,0],[1,0],[1,1],[0,1]]);}
    const pc=P(at+w/2+.28,1.1,side*1.15);const plate=new THREE.BoxGeometry(.09,.22,.012,1,1,1);
    g.add('steel',plate,new THREE.Matrix4().makeRotationY(Math.atan2(N[0],N[2])).setPosition(pc[0],pc[1],pc[2]));
    for(const dy of[.04,-.04]){const b=new THREE.CylinderGeometry(.016,.016,.01,20);const bp=P(at+w/2+.28,1.1+dy,side*1.2);
      g.add('light',b,new THREE.Matrix4().makeRotationX(Math.PI/2).premultiply(new THREE.Matrix4().makeRotationY(Math.atan2(N[0],N[2]))).setPosition(bp[0],bp[1],bp[2]));}}}

// a straight flight: S = {x,z (foot of the first riser, centre of its width), dir:'n'|'s'|'e'|'w' (going up), w, to, rail:'l'|'r'|'both'|'none'}
// S.turn 'l' / 'r': up, a landing, turn that way and up again beside the first flight (its head is next to its foot). e.path = the walk up, [x, z, how
// much of the rise is behind him]; e.span = the ground it covers
const TGAP=.3;
function stairEnds(S){const d={n:[0,-1],s:[0,1],e:[1,0],w:[-1,0]}[S.dir||'n'],n=S.steps||16,run=S.run||.28,w=S.w||1.1,sd=[-d[1],d[0]],at=(a,c=0)=>[S.x+d[0]*a+sd[0]*c,S.z+d[1]*a+sd[1]*c];
  const n1=S.turn?Math.ceil(n/2):n,len=n1*run,span=(a0,a1,c0,c1)=>{const p=at(a0,c0),q=at(a1,c1);return [Math.min(p[0],q[0]),Math.min(p[1],q[1]),Math.max(p[0],q[0]),Math.max(p[1],q[1])];};
  if(!S.turn)return {d,len,bottom:at(-.4),below:at(-1),top:at(len+.3),above:at(len+.9),span:span(0,len,-w/2-.15,w/2+.15),path:[[...at(-.4),0],[...at(len+.3),1]]};
  const o=(S.turn==='r'?1:-1)*(w+TGAP),n2=n-n1,h=len-n2*run,mid=n1/n,Ld=w+.1;
  return {d,len,n1,n2,off:o,Ld,mid,at,bottom:at(-.4),below:at(-1),top:at(h-.3,o),above:at(h-.9,o),span:span(Math.min(0,h),len+Ld,o>0?-w/2-.15:o-w/2-.15,o>0?o+w/2+.15:w/2+.15),
    path:[[...at(-.4),0],[...at(len),mid],[...at(len+Ld/2),mid],[...at(len+Ld/2,o),mid],[...at(len,o),mid],[...at(h-.3,o),1]]};}
function stair(g,S,{fy,X,Z,nav,rise}){const e=stairEnds(S);
  if(S.turn){const [fx,fz]=e.at(e.len,e.off),op={n:'s',s:'n',e:'w',w:'e'}[S.dir||'n'],ym=rise*e.mid,w=S.w||1.1,m=S.tread||'floor:oak',rl=S.rail||S.turn;
    stair(g,{...S,turn:null,steps:e.n1,rail:rl},{fy,X,Z,nav,rise:ym});stair(g,{...S,turn:null,steps:e.n2,x:fx,z:fz,dir:op,rail:rl},{fy:fy+ym,X,Z,nav,rise:rise-ym});
    // the landing: a slab across both flights, its edge painted like the stringers, a rail across the gap between them
    const p=e.at(e.len-.0,e.off>0?-w/2-.05:w/2+.05),q=e.at(e.len+e.Ld,e.off+(e.off>0?w/2+.05:-w/2-.05)),x0=Math.min(p[0],q[0]),x1=Math.max(p[0],q[0]),z0=Math.min(p[1],q[1]),z1=Math.max(p[1],q[1]),y=fy+ym;
    g.box(m,X(x0),y-.04,Z(z0),X(x1),y,Z(z1),{tile:tileOf(m)});g.box(S.wood?'door':'trim',X(x0),y-.32,Z(z0),X(x1),y-.04,Z(z1),{faces:'xXyzZ',...(S.wood?{col:()=>S.wood}:{})});
    nav.block(X(e.span[0]),Z(e.span[1]),X(e.span[2]),Z(e.span[3]),0);return e;}
  const d=e.d,n=S.steps||16,run=S.run||.28,riser=rise/n,w=S.w||1.1;
  const side=[-d[1],0,d[0]];          // to the right going up
  const F=[d[0],0,d[1]];
  const at=(along,y,across)=>[X(S.x+d[0]*along+side[0]*across),fy+y,Z(S.z+d[1]*along+side[2]*across)];
  const treadMat=S.tread||'floor:oak',tile=tileOf(treadMat);
  if(!S.bare){   // bare: an escalator (mallIn.js), its own model stands there
  for(let i=0;i<n;i++){const a0=i*run,y=(i+1)*riser;
    // tread: 40 mm with a bullnose overhanging the riser by 25 mm; riser board below it (painted)
    const T=[[-.025,-.04],[a0===0?0:0,-.04]];void T;
    const prof=[[run,-.04],[run,0],[-.012,0],[-.022,-.004],[-.026,-.012],[-.027,-.02],[-.026,-.028],[-.022,-.036],[-.012,-.04]];
    const P0=at(a0,y,-w/2),P1=at(a0,y,w/2);
    g.sweep(treadMat,P0,P1,F,[0,1,0],prof,{closed:true,caps:true,tile});
    g.quad(S.wood||S.paint?'door':'trim',at(a0,y-riser,-w/2),at(a0,y-riser,w/2),at(a0,y-.04,w/2),at(a0,y-.04,-w/2),F.map(v=>-v),[[0,0],[1,0],[1,1],[0,1]],S.wood||S.paint||undefined);}
  // cut stringers both sides: a sawtooth top following the steps, a straight soffit, 50 mm thick, painted
  for(const s of[-1,1]){const shp=new THREE.Shape();shp.moveTo(0,-.32);for(let i=0;i<n;i++){shp.lineTo(i*run,(i+1)*riser-.04);shp.lineTo((i+1)*run,(i+1)*riser-.04);}
    shp.lineTo(n*run,rise-.32);shp.lineTo(n*run-.3,rise-.32);shp.lineTo(0,-.32+0);
    const ge=new THREE.ExtrudeGeometry(shp,{depth:.05,bevelEnabled:true,bevelThickness:.004,bevelSize:.004,bevelSegments:2});
    const m=new THREE.Matrix4().makeBasis(new THREE.Vector3(...F),new THREE.Vector3(0,1,0),new THREE.Vector3(...side));
    const p=at(0,0,s*(w/2+(s>0?0:.05)));m.setPosition(p[0],p[1],p[2]);g.add(S.wood||S.paint?'door':'trim',ge,m,S.wood||S.paint||undefined);}
  // balustrade: glass panels on stand-off pins and a round handrail on brackets, on the open side(s)
  const rails=S.rail==='both'?[-1,1]:S.rail==='l'?[-1]:S.rail==='none'?[]:[1];
  if(S.wood)for(const s of rails){const off=s*(w/2-.05);   // turned balusters, two to a tread, a newel at the foot and the head
    for(let i=0;i<n;i++)for(const q of [.27,.77]){const P=at((i+q)*run,(i+1)*riser,off);g.add('door',baluster(.9+(q-.5)*riser-.035),new THREE.Matrix4().setPosition(P[0],P[1],P[2]),S.wood);}
    const k=Math.hypot(run,riser),up=[F[0]*-riser/k,run/k,F[2]*-riser/k];g.sweep('door',at(-.1,riser*.5+.86,off),at(n*run+.05,rise+riser*.6+.86,off),side,up,HANDRAIL,{closed:true,caps:true,col:S.wood});
    for(const [a,y] of [[-.1,0],[n*run+.06,rise]]){const P=at(a,y,off);newel(g,P[0],P[1],P[2],1.12,S.wood);}}
  else for(const s of rails){const off=s*(w/2+.06),seg=Math.max(2,Math.round(n/4));
    for(let k=0;k<seg;k++){const a0=k*n/seg*run+.03,a1=(k+1)*n/seg*run-.03,y0=a0/run*riser+.08,y1=a1/run*riser+.08;
      g.quad('railglass',at(a0,y0,off),at(a1,y1,off),at(a1,y1+.86,off),at(a0,y0+.86,off),side.map(v=>v*s),[[0,0],[1,0],[1,1],[0,1]]);
      for(const aa of[a0+.1,a1-.1])for(const dy of[.18,.62]){const yy=aa/run*riser+.08+dy,pin=new THREE.CylinderGeometry(.018,.018,.06,16),P=at(aa,yy,off-s*.03);
        g.add('chrome',pin,new THREE.Matrix4().makeBasis(new THREE.Vector3(...F),new THREE.Vector3(...side),new THREE.Vector3(0,1,0)).setPosition(P[0],P[1],P[2]));}}
    const h0=.95,c0=at(-.2,h0-.0,off),c1=at(n*run+.2,rise+h0,off);
    g.sweep('steel',c0,c1,side,[0,1,0],roundProf(.022,14),{closed:true,caps:true});}}
  // nav: the flight is not walkable on either floor (the tap points carry him up and down)
  const x0=Math.min(S.x,S.x+d[0]*e.len)-Math.abs(side[0])*w/2-.15,x1=Math.max(S.x,S.x+d[0]*e.len)+Math.abs(side[0])*w/2+.15;
  const z0=Math.min(S.z,S.z+d[1]*e.len)-Math.abs(side[2])*w/2-.15,z1=Math.max(S.z,S.z+d[1]*e.len)+Math.abs(side[2])*w/2+.15;
  nav.block(X(x0),Z(z0),X(x1),Z(z1),0);
  return e;}

export {stairEnds,Geo};
