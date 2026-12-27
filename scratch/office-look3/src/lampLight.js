// Every lamp, shop window and sign outdoors really lights what stands near it, in every area (owner, 2026-12-25: "all out, entire game";
// East Avenue's rsLight did this for one block, and the rest of the city stayed black beside its glowing lamps). Any number of lamps: the
// ground around the camera is cut in CELL-metre squares and each square knows its strongest PER lamps, so a pixel only works out those.
// It is written into three's own light chunk, so every lit material in the game has it without being told; off by day and indoors, when
// the shader skips it. One small data texture: row 0..LR-1 the lamps (place + reach, colour), the rest the squares.
import * as THREE from 'three';
import {isDrawn} from './areas.js';
const CELL=4,CELL_=CELL,N=128,PER=8,W=N*2,LR=16,H=LR+N,MAXL=W*LR/4-1;   // 512 m across, up to 1023 lamps, four dots each: place + reach, colour + floor, its room's box, spare
const data=new Float32Array(W*H*4),tex=new THREE.DataTexture(data,W,H,THREE.RGBAFormat,THREE.FloatType);
tex.minFilter=tex.magFilter=THREE.NearestFilter;tex.generateMipmaps=false;tex.needsUpdate=true;tex.clone=()=>tex;   // three clones a material's own values: these stay the one shared copy
const K=new THREE.Vector4(0,0,0,0);K.clone=()=>K;const O=new THREE.Vector4(1,0,0,0);O.clone=()=>O;        // strength, the grid's corner x, z
for(const id of ['physical','standard','lambert','phong','toon']){const s=THREE.ShaderLib[id];if(s)Object.assign(s.uniforms,{clT:{value:tex},clK:{value:K},clO:{value:O}});}
// three r160 has getComponent on ordinary attributes only: packed ones (interleaved models: Alfred, Kate, Bruce) threw, and three of the ten guest bodies never came up
if(!THREE.InterleavedBufferAttribute.prototype.getComponent){const G=['getX','getY','getZ','getW'];THREE.InterleavedBufferAttribute.prototype.getComponent=function(i,c){return this[G[c]](i);};}
const C=THREE.ShaderChunk;
// matte things stay matte: at a low angle three gives brick, cloth, skin and bark the full mirror edge of glass, lit by an open sky the street would hide.
// It is what made everything look like plastic (2026-12-25, "i want the most realism"). Smooth paint, glass, wet road and metal keep theirs.
{const L=C.lights_physical_fragment,k='material.specularF90 = 1.0;',i=L.lastIndexOf(k);if(i>0)C.lights_physical_fragment=L.slice(0,i+k.length)+'\nmaterial.specularF90=mix(1.,.22,smoothstep(.38,.85,roughnessFactor)*(1.-metalnessFactor));'+L.slice(i+k.length);else console.warn('matte edge not applied');}
C.lights_pars_begin+=`
uniform highp sampler2D clT;uniform highp vec4 clK;uniform vec4 clO;
float clAO=1.,clIn=1.;
`;
C.lights_fragment_begin+=`
clAO=1.;clIn=1.;if(clK.x>0.){highp vec3 clW=(vec4(geometryPosition,1.)*viewMatrix).xyz+cameraPosition;   // view space back to the world (a camera only turns and moves)
ivec2 clC=ivec2(floor((clW.xz-clK.yz)/(clK.w>0.?clK.w:${CELL}.)));bool clRoom=false;if(clC.x>=0&&clC.y>=0&&clC.x<${N}&&clC.y<${N}){IncidentLight clL;clL.visible=true;
for(int j=0;j<2;j++){vec4 ids=texelFetch(clT,ivec2(clC.x*2+j,clC.y+${LR}),0);
for(int i=0;i<4;i++){int id=int(ids[i]);if(id==0){j=2;break;}ivec2 at=ivec2((id*4)%${W},(id*4)/${W});
highp vec4 clP=texelFetch(clT,at,0);highp vec3 d=clP.xyz-clW;float q=dot(d,d),R=clP.w*clP.w;if(q<R||clK.w>0.){float w=max(0.,1.-q/R),k=1.;highp vec4 clI=texelFetch(clT,at+ivec2(1,0),0);
if(clK.w>0.){   // indoors: a downlight shines down in a cone, and only in its own room (walls and floors stop it)
highp vec4 B=texelFetch(clT,at+ivec2(2,0),0);if(clW.x<B.x||clW.z<B.y||clW.x>B.z||clW.z>B.w||clW.y<clI.w-.06||clW.y>clP.y+3.)continue;
if(!clRoom){clRoom=true;clIn=.40;   // the corners of the room get less of the soft light: the second nearest of wall, wall, floor or ceiling tells how deep in a corner this is
vec3 e=vec3(min(clW.x-B.x,B.z-clW.x),min(clW.z-B.y,B.w-clW.z),min(clW.y-clI.w,clW.y>clP.y+.04?.85:clP.y+.04-clW.y))-vec3(.07,.07,0.);float m=max(min(e.x,e.y),min(max(e.x,e.y),e.z));clAO=mix(.46,1.,smoothstep(-.02,.85,m));}
if(q>=R||clW.y>clP.y+.12)continue;   // the room is known from any lamp of it, near or not: where a lamp's reach ended the wall used to change shade along a hard circle (tall rooms, 2026-12-27)
float c=d.y/sqrt(q);k=smoothstep(-.12,.2,d.y)*.10+.90*smoothstep(.52,.90,c);}
clL.direction=normalize((viewMatrix*vec4(d,0.)).xyz);clL.color=clI.rgb*(k*clK.x*w*w/(q+(clK.w>0.?.35:1.1)));
vec3 clS=reflectedLight.directSpecular;RE_Direct(clL,geometryPosition,geometryNormal,geometryViewDir,geometryClearcoatNormal,material,reflectedLight);
if(clK.w<=0.){vec3 s=reflectedLight.directSpecular-clS;reflectedLight.directSpecular=clS+s/(1.+1.8*max(s.r,max(s.g,s.b)));}   // a street lamp in a window pane is a small soft light, not a burnt-out sun
reflectedLight.indirectDiffuse+=clL.color*material.diffuseColor*.06;}}}
if(clK.w>0.&&!clRoom)reflectedLight.directDiffuse*=clO.x;}}   // what the paving and the walls throw back
`;
C.lights_fragment_maps+=`
#if defined(RE_IndirectDiffuse)
irradiance*=clAO*mix(1.,clIn,.4);
#if defined(USE_ENVMAP)&&defined(STANDARD)
iblIrradiance*=clAO*clIn;radiance*=mix(1.,clIn*.5,step(clIn,.99));
#endif
#endif
`;
export class LampLight{
  // lamps: [{x, y (the ground), z, r (metres it lights), k (strength), h (its height), c ([r,g,b])}] or exact ones: {p:[x,y,z], i, R, c}
  constructor(scene,lamps,{areaOf=null}={}){this.areaOf=areaOf;this.area=null;this.cam=null;this.dirty=true;this.sets={};this.add('lamps',lamps);this.stat={};}
  add(name,list){this.sets[name]=list.map(l=>{if(l.p)return {x:l.p[0],y:l.p[1],z:l.p[2],R:l.R,i:l.i,c:l.c||WARM};const h=l.h||Math.max(2.6,l.r*.5);
      return {x:l.x,y:l.y+h,z:l.z,R:l.R||Math.max(l.r*2,h*2.4),i:l.i||3.4*(l.k||7)/7*h*h,c:l.c||WARM};});this.dirty=true;}
  view(x,z){if(!this.cam||Math.hypot(x-this.cam[0],z-this.cam[1])>48){this.cam=[x,z];this.dirty=true;}}
  // indoors the same grid holds the downlights of the floor he is on (finer squares: more lamps, closer together): list = downlights() of interior.js, or null for outside
  indoor(key,list){if(this.inKey===key)return;this.inKey=key;this.room=key?list():null;this.dirty=true;}
  // in a home the sun stands in for the light of the ceiling (sky.js room): the city out of the window keeps its own strength
  outside(k){O.x=k;}
  setArea(a){this.area=a;this.dirty=true;}
  night(k){K.x=k>.02?k:0;K.w=this.room?1:0;if(K.x&&this.dirty&&this.cam)this.lay();}
  lay(){this.dirty=false;const CELL=this.room?1:CELL_,[cx,cz]=this.room&&this.room.length?[this.room.mid[0],this.room.mid[1]]:this.cam,x0=Math.floor(cx/CELL)*CELL-N*CELL/2,z0=Math.floor(cz/CELL)*CELL-N*CELL/2,half=N*CELL/2;data.fill(0);
    const L=[];for(const s of this.room?[this.room]:Object.values(this.sets))for(const l of s){const d=Math.max(Math.abs(l.x-cx),Math.abs(l.z-cz));if(d<half+l.R&&(this.room||!this.areaOf||isDrawn(this.areaOf(l.x,l.z))))L.push([d,l]);}
    L.sort((a,b)=>a[0]-b[0]);if(L.length>MAXL)L.length=MAXL;const cells=new Map();
    L.forEach(([,l],n)=>{const id=n+1,o=id*16;data[o]=l.x;data[o+1]=l.y;data[o+2]=l.z;data[o+3]=l.R;data[o+4]=l.c[0]*l.i;data[o+5]=l.c[1]*l.i;data[o+6]=l.c[2]*l.i;data[o+7]=l.y0||0;if(l.box)for(let i=0;i<4;i++)data[o+8+i]=l.box[i];
      const a=Math.max(0,Math.floor((l.x-l.R-x0)/CELL)),b=Math.min(N-1,Math.floor((l.x+l.R-x0)/CELL)),c=Math.max(0,Math.floor((l.z-l.R-z0)/CELL)),e=Math.min(N-1,Math.floor((l.z+l.R-z0)/CELL));
      for(let j=c;j<=e;j++)for(let i=a;i<=b;i++){if(l.box&&(x0+(i+1)*CELL<l.box[0]||x0+i*CELL>l.box[2]||z0+(j+1)*CELL<l.box[1]||z0+j*CELL>l.box[3]))continue;const dx=Math.max(0,Math.abs(x0+(i+.5)*CELL-l.x)-CELL/2),dz=Math.max(0,Math.abs(z0+(j+.5)*CELL-l.z)-CELL/2),q=dx*dx+dz*dz;if(q>=l.R*l.R)continue;
        const w=1-q/(l.R*l.R),v=l.i*w*w/(q+4),key=j*N+i;let g=cells.get(key);if(!g)cells.set(key,g=[]);g.push([v,id]);}});
    let over=0;for(const [key,g] of cells){g.sort((a,b)=>b[0]-a[0]);if(g.length>PER)over++;const o=((LR+Math.floor(key/N))*W+(key%N)*2)*4;for(let i=0;i<Math.min(PER,g.length);i++)data[o+i]=g[i][1];}
    K.y=x0;K.z=z0;tex.needsUpdate=true;this.stat={lamps:L.length,cells:cells.size,over};}
}
export const WARM=[1,.70,.40];
// what the shop windows and the neon throw on the pavement, from where the buildings and signs stand
const NEON={blade_hotel:[1,.25,.45],blade_diner:[.25,.85,1],blade_bar:[1,.35,.2],marquee:[1,.72,.42],script_nights:[1,.2,.6],script_cocktails:[.3,.9,1],flamingo:[1,.25,.55],palm:[.3,1,.5],cocktail:[1,.4,.75],script_open:[1,.25,.2]};
export const neonLights=list=>list.filter(n=>NEON[n.id]).map(n=>{const big=/^blade|marquee/.test(n.id);return {p:[n.x+Math.sin(n.yaw)*1.1,n.y-(big?1.6:.2),n.z+Math.cos(n.yaw)*1.1],i:big?9:4,R:big?13:7,c:NEON[n.id]};});
export function shopLights(jobs,out=.36){const L=[];for(const j of jobs){const [a0,b0,a1,b1]=j.tiers[0];
    for(const [s,e,nx,nz] of [[[a0,b1],[a1,b1],0,1],[[a1,b1],[a1,b0],1,0],[[a0,b0],[a0,b1],-1,0]]){const len=Math.hypot(e[0]-s[0],e[1]-s[1]),n=Math.max(1,Math.round(len/7));if(len<3)continue;
      for(let i=0;i<n;i++){const t=(i+.5)/n,[x,z]=j.xf(s[0]+(e[0]-s[0])*t+nx*(out+1),s[1]+(e[1]-s[1])*t+nz*(out+1));L.push({p:[x,2.3,z],i:5.5,R:8.5,c:[1,.80,.58]});}}}return L;}
