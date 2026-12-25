// Kerbs and ground of every street, the way East Avenue has them (owner, 2026-12-25: "all out, entire game", outsides first): a real kerb
// stone with a rounded arris and its gutter swept along every edge, and big surfaces that never show the photo repeating.
import * as THREE from 'three';
import {col} from './util.js';
import {surface} from './pbr.js';
const STONE=col('#ffffff'),WET=col('#97a0ad');
// the section: [out from the edge toward the road, height]; h = the height of the land behind it, y = the road
const sec=(h,y)=>[[-.17,h+.003],[-.014,h+.003],[.004,h-.02],[.022,y+.012],[.40,y+.004]];
// run: [{p:[x,z], n:[x,z] unit toward the road}]; one strip a face, u along the run so the slab joints fall every 1.5 m
export function sweepKerb(b,run,h=.15,y=.02,closed=false){const S=sec(h,y),D=[0];for(let k=1;k<S.length;k++)D[k]=D[k-1]+Math.hypot(S[k][0]-S[k-1][0],S[k][1]-S[k-1][1]);/* the photo at its true size across it: a tenth of a metre stretched over the gutter's forty centimetres read as planks (2026-12-25) */let u=0;const R=closed?[...run,run[0]]:run;
  for(let i=0;i<R.length-1;i++){const A=R[i],B=R[i+1],L=Math.hypot(B.p[0]-A.p[0],B.p[1]-A.p[1]);if(L<1e-4)continue;
    for(let k=0;k<S.length-1;k++){const [o0,h0]=S[k],[o1,h1]=S[k+1],q=(V,o,hh)=>[V.p[0]+V.n[0]*o,hh,V.p[1]+V.n[1]*o],a=q(A,o0,h0),c=q(B,o0,h0),d=q(B,o1,h1),e=q(A,o1,h1);
      const nl=Math.hypot(o1-o0,h1-h0)||1,ny=(o1-o0)/nl,no=(h0-h1)/nl,base=b.p.length/3,f=k===3?WET:STONE;
      for(const [v,V,uu,kk] of [[a,A,u,k],[c,B,u+L,k],[d,B,u+L,k+1],[e,A,u,k+1]]){b.p.push(...v);b.n.push(V.n[0]*no,ny,V.n[1]*no);b.u.push(uu/6,(.45+D[kk])/6);b.c.push(f.r,f.g,f.b);}
      const ab=[c[0]-a[0],c[1]-a[1],c[2]-a[2]],ad=[d[0]-a[0],d[1]-a[1],d[2]-a[2]],cy=ab[2]*ad[0]-ab[0]*ad[2],cx=ab[1]*ad[2]-ab[2]*ad[1],cz=ab[0]*ad[1]-ab[1]*ad[0];
      if(cy*ny+(cx*A.n[0]+cz*A.n[1])*no>0)b.i.push(base,base+1,base+2,base,base+2,base+3);else b.i.push(base,base+2,base+1,base,base+3,base+2);}
    u+=L;}}
// the edges of land polygons as runs with mitred directions; skip(a,b) = an edge that is no kerb; road(x,z) = is there road there
export function kerbRuns(land,skip,road){const out=[];
  for(const poly of land)for(const ring of poly){const R=ring.slice(0,-1),n=R.length;if(n<3)continue;const cut=R.findIndex((p,i)=>skip(p,R[(i+1)%n]));let run=[];const all=[];
    const flush=()=>{if(run.length>1)all.push(run);run=[];};
    for(let k=0;k<n;k++){const i=(cut+1+k)%n,p=R[i],q=R[(i+1)%n];if(!run.length)run.push(p);if(skip(p,q)){flush();continue;}run.push(q);}flush();
    for(const r of all){const loop=cut<0,E=[];for(let i=0;i<r.length-1;i++){const d=[r[i+1][0]-r[i][0],r[i+1][1]-r[i][1]],L=Math.hypot(...d)||1;let m=[d[1]/L,-d[0]/L];const c=[(r[i][0]+r[i+1][0])/2,(r[i][1]+r[i+1][1])/2];
        if(!road(c[0]+m[0]*.4,c[1]+m[1]*.4)&&road(c[0]-m[0]*.4,c[1]-m[1]*.4))m=[-m[0],-m[1]];E.push(m);}
      out.push(r.map((p,i)=>{const a=E[i-1]||(loop?E[E.length-1]:E[0]),b=E[i]||(loop?E[0]:E[E.length-1]),s=[a[0]+b[0],a[1]+b[1]],L=Math.hypot(...s)||1,k=1/Math.max(.5,(s[0]/L)*a[0]+(s[1]/L)*a[1]);return {p,n:[s[0]/L*k,s[1]/L*k]};}));}}
  return out;}
// a big surface: light and dark over tens of metres (dust, wear, damp), and for the road a second look at the photo turned another way,
// so eight metres of it never repeat in a row. Costs one more photo read.
export function ground(m,{turn=false,amt=.26}={}){const old=m.onBeforeCompile,key=m.customProgramCacheKey?m.customProgramCacheKey():'';
  m.onBeforeCompile=(s,r)=>{old.call(m,s,r);s.fragmentShader=s.fragmentShader.replace('#include <map_fragment>',`
#ifdef USE_MAP
{vec2 g=vWP.xz;float n1=gN(g*.047),n2=gN(g*.19+7.3),n3=gN(g*.013+3.1);
vec4 c0=texture2D(map,vMapUv);${turn?'vec4 c1=texture2D(map,vec2(vMapUv.y,-vMapUv.x)*.83+vec2(.37,.61));c0=mix(c0,c1,smoothstep(.42,.58,gN(g*.085+11.7)));':''}
diffuseColor*=c0;diffuseColor.rgb*=1.+${amt.toFixed(3)}*(n1*.9+n2*.5+n3*.8-1.1);}
#endif`).replace('#include <map_pars_fragment>','#include <map_pars_fragment>\nfloat gH(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}\nfloat gN(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(gH(i),gH(i+vec2(1.,0.)),f.x),mix(gH(i+vec2(0.,1.)),gH(i+vec2(1.,1.)),f.x),f.y);}');};
  m.customProgramCacheKey=()=>key+'gnd'+(turn?1:0)+amt;return m;}
// the city's worn asphalt (8 m to a repeat) and poured pavement (6 m), for every place that lays its own ground
export const ROAD=new THREE.Color(2.1,2.1,2.12);   // the photo reads as fresh tar (3.5%); a used street gives back 7-8%
let RD,WK;export const rsRoad=()=>RD||(RD=ground(surface('rs_road',{envMapIntensity:.5,normalScale:1.25,color:ROAD}),{turn:true}));
export const rsWalk=()=>WK||(WK=ground(surface('rs_walk',{envMapIntensity:.45,normalScale:1.1,color:new THREE.Color(1.04,1.10,1.17)})));
export const rsKerb=()=>surface('rs_walk',{envMapIntensity:.4,color:new THREE.Color(1.45,1.62,1.8)});
