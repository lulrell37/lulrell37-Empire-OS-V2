// The Bayshore beach (owner, 2026-12-18: "i think that tan stuff is sand, lets add some more detail there"). The sand is a real
// surface: low dunes against the promenade, soft hollows, a shore that slopes down into the river with a dark wet band, and a close-up
// relief of wind ripples and footprints worked out here (no repeated photo seam: two scales, broken up by noise). What stands on it
// (umbrellas, loungers, the lifeguard tower, the net, dune grass, the tide line) is beachItems(), drawn by fronts.js.
// world.js calls setRuns() with the stretches of sand; sandY() is how high the sand is, so feet stand on it and not in it.
import * as THREE from 'three';
export const SAND_Y=.156,SHORE_Z=77.4,WATER_Z=82;   // the paved land ends at SHORE_Z; a shore's sand goes on down to WATER_Z
let RUNS=[];
// runs: [{x0,x1,step,tops:[z of the sand's landward edge at x0, x0+step, …],shore:bool}]
export function setRuns(r){RUNS=r;}
export const beachRuns=()=>RUNS;
const sm=(a,b,x)=>{const t=Math.max(0,Math.min(1,(x-a)/(b-a)));return t*t*(3-2*t);};
const h2=(x,z)=>{const s=Math.sin(x*127.1+z*311.7)*43758.5453;return s-Math.floor(s);};
function noise(x,z){const i=Math.floor(x),j=Math.floor(z),u=x-i,v=z-j,a=u*u*(3-2*u),b=v*v*(3-2*v);
  return (h2(i,j)*(1-a)+h2(i+1,j)*a)*(1-b)+(h2(i,j+1)*(1-a)+h2(i+1,j+1)*a)*b;}
export function topAt(r,x){const t=Math.max(0,Math.min(r.tops.length-1.0001,(x-r.x0)/r.step)),i=Math.floor(t);return r.tops[i]+(r.tops[Math.min(i+1,r.tops.length-1)]-r.tops[i])*(t-i);}
export function runAt(x,z,pad=0){for(const r of RUNS)if(x>=r.x0-pad&&x<=r.x1+pad&&z>=topAt(r,x)-pad&&z<=(r.shore?WATER_Z:SHORE_Z)+pad)return r;return null;}
// the sand's height above the paved land (never below it, so nothing shows through), and the slope into the water past the land's end
function lift(r,x,z){const t=topAt(r,x),e=Math.min(sm(0,1.6,z-t),sm(0,1.6,x-r.x0),sm(0,1.6,r.x1-x)),s=1-sm(SHORE_Z-5,SHORE_Z-1,z);
  const dune=Math.max(0,noise(x*.16+3,z*.2)-.45)*1.1*sm(.3,2.2,z-t)*(1-sm(3,6,z-t));
  return e*(.02+s*(.05+.13*noise(x*.35,z*.35)+.05*noise(x*1.1+9,z*1.1)+dune*.75));}
export function sandY(x,z){const r=runAt(x,z);if(!r)return null;if(z>SHORE_Z)return SAND_Y-(z-SHORE_Z)/(WATER_Z-SHORE_Z)*.42;return SAND_Y+lift(r,x,z);}

// the close-up relief, one 9 m tile: wind ripples bent by noise, and lines of footprints (heel, ball and toes pressed in, sand pushed up
// round them). RG = slope, B = height, A = how dark the trodden hollow is
let REL=null;
export function reliefTexture(N=1024){if(REL)return REL;const T=9,H=new Float32Array(N*N),px=N/T;
  const wrap=v=>((v%N)+N)%N,per=(u,v,f,s)=>{let o=0;for(const [a,b,p,g] of [[1,2,.3,1],[-2,1,1.7,.8],[3,1,4.1,.5],[1,-3,2.2,.5]])o+=g*Math.sin(2*Math.PI*f*(a*u+b*v)+p+s);return o/2.8;};
  for(let j=0;j<N;j++)for(let i=0;i<N;i++){const u=i/N,v=j/N,w=per(u,v,1,0)*.55+per(u,v,2,5)*.25;
    const rip=Math.sin(2*Math.PI*(58*v+5*u+w*2.1)),patch=.45+.55*sig(per(u,v,1,9)*2.2);H[j*N+i]=(.5+.5*rip)**1.4*.011*patch+(h2(i,j)-.5)*.0016+per(u,v,5,2)*.004;}
  const R=(()=>{let s=77;return()=>{s=(s*1664525+1013904223)>>>0;return s/4294967296;};})();
  const dent=(cx,cz,a,l,w,d)=>{const c=Math.cos(a),s=Math.sin(a),r=Math.ceil((l*1.7)*px);const ci=Math.round(cx*px),cj=Math.round(cz*px);
    for(let j=-r;j<=r;j++)for(let i=-r;i<=r;i++){const x=i/px,y=j/px,q=Math.hypot((x*c+y*s)/l,(-x*s+y*c)/w);if(q>1.7)continue;
      const k=wrap(cj+j)*N+wrap(ci+i);H[k]+=q<1?-d*(1-q*q)**.6+d*.12:d*.34*Math.exp(-(((q-1.16)/.2)**2));}};
  for(let k=0;k<11;k++){let x=R()*T,z=R()*T,a=R()*Math.PI*2,side=1;const n=12+Math.floor(R()*14);
    for(let i=0;i<n;i++){side=-side;const fx=x-Math.sin(a)*side*.1,fz=z+Math.cos(a)*side*.1,f=a+side*.12;const c=Math.cos(f),s=Math.sin(f);
      dent(fx-c*.085,fz-s*.085,f,.048,.04,.016);dent(fx+c*.06,fz+s*.06,f,.075,.05,.015);for(let t=0;t<5;t++)dent(fx+c*(.15-t*.011)-s*(t-2)*.021,fz+s*(.15-t*.011)+c*(t-2)*.021,f,.013,.011,.008);
      x+=Math.cos(a)*.62;z+=Math.sin(a)*.62;a+=(R()-.5)*.14;}}
  const D=new Uint8Array(N*N*4),g=px/2;for(let j=0;j<N;j++)for(let i=0;i<N;i++){const k=j*N+i,dx=(H[j*N+wrap(i+1)]-H[j*N+wrap(i-1)])*g,dz=(H[wrap(j+1)*N+i]-H[wrap(j-1)*N+i])*g;
    D[k*4]=127.5+Math.max(-1,Math.min(1,dx*1.6))*127;D[k*4+1]=127.5+Math.max(-1,Math.min(1,dz*1.6))*127;D[k*4+2]=Math.max(0,Math.min(255,128+H[k]*6000));D[k*4+3]=255*Math.max(.35,Math.min(1,1+H[k]*42));}
  const t=new THREE.DataTexture(D,N,N);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.magFilter=THREE.LinearFilter;t.minFilter=THREE.LinearMipmapLinearFilter;t.generateMipmaps=true;t.anisotropy=THREE.Texture.DEFAULT_ANISOTROPY;t.needsUpdate=true;return REL=t;}
const sig=x=>1/(1+Math.exp(-x));

// coast: the ocean beach (beachfront.js), whose wet band follows aU, the metres seaward of the waterline, instead of the river's straight one
export function sandMaterial(base,{low,coast=false}){const rel=reliefTexture(low?512:1024);base.name='sand';
  base.onBeforeCompile=s=>{s.uniforms.uRel={value:rel};
    s.vertexShader=(coast?'attribute float aU;varying float vU;\n':'')+'varying vec3 vSand;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n'+(coast?'vU=aU;':'')+'vSand=(modelMatrix*vec4(transformed,1.)).xyz;');
    s.fragmentShader=`${coast?'varying float vU;':''}varying vec3 vSand;uniform sampler2D uRel;
float sh2(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float sn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(sh2(i),sh2(i+vec2(1.,0.)),f.x),mix(sh2(i+vec2(0.,1.)),sh2(i+vec2(1.,1.)),f.x),f.y);}
vec4 relief(vec2 p){float k=smoothstep(.42,.58,sn(p*.11));vec2 q=vec2(p.x*.8-p.y*.6,p.x*.6+p.y*.8)/7.3;vec4 a=texture2D(uRel,p/9.),b=texture2D(uRel,q);
  vec2 sb=b.xy*2.-1.;sb=vec2(sb.x*.8+sb.y*.6,-sb.x*.6+sb.y*.8);b.xy=sb*.5+.5;return mix(a,b,k);}
float wetness(vec3 p){${coast?'float w=vU+sn(vec2(p.x*.16,2.))*2.2+sn(vec2(p.x*.7,7.))*.6;return smoothstep(-3.4,-1.6,w);':''}float e=p.z+sn(vec2(p.x*.35,2.))*1.4+sn(vec2(p.x*1.3,7.))*.4;return smoothstep(76.9,78.6,e);}
float foam(vec3 p){${coast?'return 0.;':''}float e=p.z+sn(vec2(p.x*.35,2.))*.5+sn(vec2(p.x*1.3,7.))*.25,l=sn(p.xz*5.)*.6+sn(p.xz*13.)*.4;
  return smoothstep(.45,.62,l+.35*(1.-smoothstep(0.,.35,abs(e-79.25))))*(1.-smoothstep(.1,.5,abs(e-79.25)));}
`+s.fragmentShader
      .replace('#include <map_fragment>',`#include <map_fragment>
  {vec4 R=relief(vSand.xz);float big=sn(vSand.xz*.22),mid=sn(vSand.xz*.9+4.);
   diffuseColor.rgb*=mix(vec3(.84,.8,.74),vec3(1.12,1.1,1.07),big)*mix(.92,1.06,mid);
   diffuseColor.rgb*=mix(.42,1.04,smoothstep(.3,1.,R.a));
   float grain=sh2(floor(vSand.xz*260.));diffuseColor.rgb*=.965+.07*grain;
   float shellbit=step(.9975,sh2(floor(vSand.xz*34.)));diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.86,.8,.72),shellbit*.55);
   diffuseColor.rgb*=mix(vec3(1.),vec3(.5,.45,.4),wetness(vSand));
   diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.92,.95,.95),foam(vSand)*.9);}`)
      .replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\n  roughnessFactor=mix(max(roughnessFactor,.82),.22,wetness(vSand)*.85);')
      .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
  {vec2 g=(relief(vSand.xz).xy*2.-1.)*(1.-.8*wetness(vSand));normal=normalize(normal-(viewMatrix*vec4(g.x*1.7,0.,g.y*1.7,0.)).xyz);}`);};
  base.customProgramCacheKey=()=>'bayshore-sand'+(coast?'-coast':'');return base;}

// one mesh for all the sand, a vertex about every 45 cm
export function buildSand(material,{low=false}={}){const P=[],N=[],U=[],C=[],I=[];
  for(const r of RUNS){const nx=Math.round((r.x1-r.x0)/.45),zEnd=r.shore?WATER_Z:SHORE_Z;let dm=0;for(const t of r.tops)dm=Math.max(dm,zEnd-t);const nz=Math.ceil(dm/.45),b=P.length/3;
    const y=(x,z)=>z>SHORE_Z?SAND_Y-(z-SHORE_Z)/(WATER_Z-SHORE_Z)*.42:SAND_Y+lift(r,x,z);
    for(let i=0;i<=nx;i++){const x=r.x0+(r.x1-r.x0)*i/nx,t=topAt(r,x);for(let j=0;j<=nz;j++){const z=t+(zEnd-t)*j/nz;P.push(x,y(x,z),z);U.push(x/3.2,z/3.2);C.push(1,1,1);
        const e=.2,n=new THREE.Vector3(-(y(x+e,z)-y(x-e,z))/(2*e),1,-(y(x,z+e)-y(x,z-e))/(2*e)).normalize();N.push(n.x,n.y,n.z);}}
    for(let i=0;i<nx;i++)for(let j=0;j<nz;j++){const a=b+i*(nz+1)+j,c=a+nz+1;I.push(a,a+1,c,c,a+1,c+1);}}
  if(!P.length)return null;const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(N,3));
  g.setAttribute('uv',new THREE.Float32BufferAttribute(U,2));g.setAttribute('color',new THREE.Float32BufferAttribute(C,3));g.setIndex(I);
  const m=new THREE.Mesh(g,sandMaterial(material,{low}));m.name='beach';m.receiveShadow=true;return m;}

// what stands on the sand, the same every visit. block = the footprint nobody walks through [half width, half depth]
export function beachItems(){const out=[],R=(()=>{let s=4242;return()=>{s=(s*1664525+1013904223)>>>0;return s/4294967296;};})();
  const add=(id,x,z,yaw,o={})=>{const y=sandY(x,z);if(y!=null)out.push({id,x,y:y+(o.dy||0),z,yaw,s:o.s||1,block:o.block||null});};
  for(const r of RUNS){const len=r.x1-r.x0;if(len<12)continue;const used=[],depth=x=>SHORE_Z-topAt(r,x),free=(x,w)=>used.every(([a,b])=>Math.abs(x-a)>b+w*.5);
    // the lifeguard tower and the net where the sand is deepest
    let best=r.x0+8;for(let x=r.x0+8;x<r.x1-8;x+=2)if(depth(x)>depth(best))best=x;
    if(depth(best)>9){add('lifeguard_tower',best,SHORE_Z-4.6,0,{dy:-.12,block:[1.6,2]});used.push([best,4.5]);
      for(const d of [13,-13,18,-18]){const x=best+d;if(x>r.x0+8&&x<r.x1-8&&depth(x)>8.5){add('volleyball_net',x,SHORE_Z-5,0,{dy:-.09,block:[4.4,.2]});used.push([x,7]);break;}}}
    // umbrellas with a pair of loungers facing the water
    for(let x=r.x0+3.5;x<r.x1-3.5;x+=4.4+R()*1.6){if(depth(x)<5||!free(x,2.2)||R()<.1)continue;const z=topAt(r,x)+Math.min(depth(x)-2.6,3.4+R()*1.6),a=(R()-.5)*.35;
      add('beach_umbrella',x,z,R()*6.28,{dy:-.03,block:[.2,.2]});for(const s of [-1,1])if(R()<.9)add('beach_lounger',x+s*(.82+R()*.12),z+.35+R()*.3,a+s*.06,{dy:-.02,block:[.45,1]});used.push([x,1.6]);}
    // dune grass in drifts along the promenade, thicker on the dunes
    for(let x=r.x0+1;x<r.x1-1;x+=.55){const g=noise(x*.16+3,(topAt(r,x)+2)*.2);if(g<.5||R()<.35)continue;const n=g>.68?2:1;for(let k=0;k<n;k++){const z=topAt(r,x)+.5+R()*R()*3.4;add('dune_grass',x+R()*.5,z,R()*6.28,{dy:-.02,s:.45+R()*.75});}}
    // the tide line: seaweed, shells and driftwood
    for(let x=r.x0+2.4;x<r.x1-2.4;x+=4.1+R()*2)if(depth(x)>2.5)add('beach_wrack',x,(SHORE_Z-.9)+(R()-.5)*.5,(R()<.5?Math.PI:0)+(R()-.5)*.14);}
  return out;}
