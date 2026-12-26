// What is behind the glass, and the towers themselves from any distance (owner, 2026-12-25: "all out, entire game", outsides first).
//   room / shop panes: a real furnished room, photographed straight on (tools/city/kit_rooms.py), stands behind every pane with its true depth:
//     the shader follows the line of sight through the glass to the floor, wall or ceiling it meets and looks that spot up in the picture.
//     Each bay has its own room, blinds and hours, from its building's number, its floor and its place, so a window keeps its room from
//     across the bay to right under it.
//   skin(): the walls of every tower drawn from the same modelled bays the facade kit builds near him (tools/city/facade_kit2.py bake):
//     colour, relief, shine, where the glass is and what the building's paint covers. One material and four quads a building, instead of eight
//     sets of facade photos and three drawn ones; facadeKit.js stands the real pieces in front of it and the skin steps back there.
import * as THREE from 'three';
import {track,manager,url} from './stream.js';
import {cutaway} from './textures.js';
const LOW=typeof location!=='undefined'&&new URLSearchParams(location.search).get('q')==='low'&&new URLSearchParams(location.search).get('hitex')!=='rs';
export const BAKED=['deco_shop','deco_awning','deco_bay','deco_balcony','deco_port','deco_corner','deco_cornice','brick_shop','brick_awning','brick_bay','brick_arch','brick_ac','brick_corner','brick_cornice',
  'modern_shop','modern_bay','modern_balcony','modern_corner','modern_cornice','glass_shop','glass_bay','glass_corner','glass_cornice'];   // the order of tools/city/kit_pack.sh
export const LAYER=Object.fromEntries(BAKED.map((n,i)=>[n,i]));
// a sheet of equal pictures as one layered texture: no picture bleeds into its neighbour however far away it is seen
function sheet(file,cols,rows,n,srgb){const t=new THREE.DataArrayTexture(new Uint8Array(4*n).fill(srgb?90:128),1,1,n);t.format=THREE.RGBAFormat;t.needsUpdate=true;
  t.minFilter=THREE.LinearMipmapLinearFilter;t.magFilter=THREE.LinearFilter;t.generateMipmaps=true;t.wrapS=t.wrapT=THREE.ClampToEdgeWrapping;t.anisotropy=8;if(srgb)t.colorSpace=THREE.SRGBColorSpace;
  const u=url(file);if(!u){console.warn('no picture',file);return t;}
  track(new Promise(done=>new THREE.ImageLoader(manager).load(u,im=>{const k=LOW?.5:1,w=Math.round(im.width/cols*k),h=Math.round(im.height/rows*k),c=document.createElement('canvas');c.width=w;c.height=h;
    const g=c.getContext('2d',{willReadFrequently:true}),d=new Uint8Array(w*h*4*n);
    for(let i=0;i<n;i++){g.setTransform(1,0,0,-1,0,h);g.drawImage(im,(i%cols)*im.width/cols,Math.floor(i/cols)*im.height/rows,im.width/cols,im.height/rows,0,0,w,h);d.set(g.getImageData(0,0,w,h).data,i*w*h*4);}
    t.dispose();t.image={data:d,width:w,height:h,depth:n};t.needsUpdate=true;t.onUpdate=()=>{t.image.data=null;t.onUpdate=null;};done();},undefined,()=>{console.warn('picture failed',file);done();})));
  return t;}
const U={wNight:{value:0},wRooms:{value:null},wShops:{value:null},kCol:{value:null},kNrm:{value:null},kRwp:{value:null},kNear:{value:null}};
let loaded=false;
function load(){if(loaded)return;loaded=true;const d='assets/city/kit/';U.wRooms.value=sheet(d+'rooms.jpg',4,4,16,true);U.wShops.value=sheet(d+'shops.jpg',4,2,8,true);
  const n=BAKED.length;U.kCol.value=sheet(d+'bay_col.jpg',5,5,n,true);U.kNrm.value=sheet(d+'bay_nrm.jpg',5,5,n,false);U.kRwp.value=sheet(d+'bay_rwp.jpg',5,5,n,false);
  const t=new THREE.DataTexture(new Uint8Array(1024),1024,1,THREE.RedFormat);t.needsUpdate=true;U.kNear.value=t;}
export const nightWindows=k=>{U.wNight.value=k;};
// building no. n has its lower f floors modelled right now: its skin leaves them out
export function setNear(n,f){const t=U.kNear.value;if(t&&n<1024&&t.image.data[n]!==f){t.image.data[n]=f;t.needsUpdate=true;}}
const LOOK=`
uniform float wNight;uniform mediump sampler2DArray wRooms;uniform mediump sampler2DArray wShops;
float wOn=.46;   // how many are up of an evening
float wBlind=1.; // fewer blinds down (glass-walled flats)
float wCoat=0.;   // 1 = a coated curtain wall: the rooms are dim behind it and few blinds are down
float wH(vec3 p){p=fract(p*vec3(.1031,.1030,.0973));p+=dot(p,p.yxz+33.33);return fract((p.x+p.y)*p.z);}
// where in the bay (0..1), the way of looking in room axes (right, up, in), the bay's own number, shop 1 / room 0
vec4 wLook(vec2 q,vec3 d,vec3 id,float shop,vec2 dx,vec2 dy){
 // one picture is a room two bays wide (6 m), as it was photographed; a shop is one open floor of two of them, the second mirrored so they join up
 float gw=shop>.5?4.:2.,gx=mod(id.x,gw);id.x-=gx;vec3 bay=vec3(id.x+gx,id.yz);
 vec3 S=vec3(3.*gw,3.6,mix(3.8,3.4,shop));float dist=9.;
 float h1=wH(id),h2=wH(id+17.3),h3=wH(id+41.7);bool fl=h2>.5;
 vec3 p=vec3((gx+q.x)*3.,q.y*3.6,0.);d.z=max(d.z,.02);vec3 t=vec3(((d.x>0.?S.x:0.)-p.x)/(abs(d.x)<1e-4?1e-4:d.x),((d.y>0.?S.y:0.)-p.y)/(abs(d.y)<1e-4?1e-4:d.y),S.z/d.z);
 float k=min(t.x,min(t.y,t.z));vec3 e=p+d*k;float zz=e.z/S.z*mix(3.4,3.,shop),s=dist/(dist+zz),bx=clamp(floor(e.x/6.),0.,gw*.5-1.),fx=clamp(e.x/6.-bx,0.,1.);
 vec2 r=vec2(.5)+(vec2(fx,e.y/3.6)-.5)*s;if(bx>.5)r.x=1.-r.x;if(fl)r.x=1.-r.x;dx.x*=.5;dy.x*=.5;
 vec3 c=shop>.5?textureGrad(wShops,vec3(r,floor(h1*7.99)),dx,dy).rgb:textureGrad(wRooms,vec3(r,floor(h1*15.99)),dx,dy).rgb;
 float on=shop>.5?1.:step(h3,wOn);                                  // who is up
 float day=mix(.16,.40,shop)*(1.-wNight),nite=wNight*mix(on*(.30+.42*h2),.46,shop)+wNight*.008;
 c=pow(c,vec3(1.22))*1.12;c*=day+nite;c*=mix(vec3(1.),mix(vec3(1.,.86,.66),vec3(.80,.92,1.),step(.86,h2)),wNight*(1.-shop)*.6);
 float near=0.;
 if(shop<.5){float half_=step(.5,q.x),b=wH(bay+vec3(7.,half_*3.,1.))*(1.-.4*wCoat)*wBlind,drop=b<.52?0.:b<.78?.26:b<.92?.52:1.;   // blinds: up, a third, half, down
  float y=1.-q.y,edge=.08+drop*.72;if(drop>0.&&y<edge){float sl=fract(q.y*46.),w=fwidth(q.y*46.);float a=mix(smoothstep(0.,.25,sl)*(1.-smoothstep(.75,1.,sl)),.6,clamp(w*1.4,0.,1.));
   vec3 bl=mix(vec3(.80,.77,.70),vec3(.62,.60,.58),step(.7,h1));near=1.;c=bl*((.20+.17*a)*(1.-wNight)+wNight*on*(.10+.13*a)*vec3(1.,.72,.42)+.004);}}
 c*=1.-.62*wCoat*(1.-wNight);return vec4(c,near);}
// no two panes of a wall hang quite true: each mirrors its own bit of sky, bowed a little at the edges
vec2 wHang(vec2 q,vec3 id){return (vec2(wH(id+3.1),wH(id+9.7))-.5)*vec2(.034,.026)+(q-.5)*vec2(.016,.012);}
// what the glass mirrors (2026-12-25: panes by the street were flat navy and far towers washed out, both throwing back nothing but open sky): the
// buildings over the road, 34 m off, each with its own height, stone and windows; sky above them. rgb and how much of the sky they hide
vec4 wAcross(vec3 at,vec3 r){r=normalize(r);bool zx=abs(r.x)>abs(r.z);float dm=max(zx?abs(r.x):abs(r.z),.12);vec3 p=at+r*(34./dm);float u=zx?p.z:p.x,sd=zx?step(0.,r.x):2.+step(0.,r.z);
 float c=floor(u/19.),h=wH(vec3(c,sd,5.)),h2=wH(vec3(c,sd,11.)),H=h<.2?6.:12.+40.*h2*h,a=max(fwidth(p.y),.02),hide=1.-smoothstep(H-a,H+a,p.y);
 vec2 g=vec2(u/3.1,p.y/3.6),w=fwidth(g);vec2 f=abs(fract(g)-.5);float far=clamp(max(w.x,w.y)*2.2,0.,1.),win=mix((1.-smoothstep(.29-w.x,.29+w.x,f.x))*(1.-smoothstep(.30-w.y,.30+w.y,f.y)),.36,far);
 vec3 wall=mix(mix(vec3(.45,.42,.38),vec3(.36,.32,.29),step(.8,h2)),vec3(.38,.41,.45),step(.6,h))*(.5+.6*wH(vec3(c,sd,23.))),day=mix(wall,vec3(.20,.245,.29),win*.75);
 // lit rooms over there are rooms, not flat squares: each its own lamp, colour and blind, brightest under the ceiling, a bar down the middle (2026-12-26)
 float r1=wH(vec3(floor(g),sd)),r2=wH(vec3(floor(g).yx,sd+31.)),fy=fract(g.y),fx=fract(g.x),blind=smoothstep(-.03,.03,(.80-.5*step(.62,r2)*r1)-fy),bar=smoothstep(.012,.03,abs(fx-.5));
 float glow=(.10+.34*r2*r2)*(.35+.9*smoothstep(.15,.85,fy))*mix(.45,1.,blind)*mix(.3,1.,bar)*(.75+.5*smoothstep(.1,.9,abs(fract(fx+r1)-.5)*2.));
 vec3 tint=mix(vec3(1.,.70,.42),vec3(.80,.90,1.),step(.82,r2));float lit=mix(step(.70,r1)*glow,.045,far);
 vec3 col=day*(1.-wNight)*.46+wNight*(wall*.035+win*lit*tint);
 col=mix(col,vec3(.16)*(1.-wNight)+.02,1.-smoothstep(-.5,1.,p.y));return vec4(col,hide);}
// k = how much of a mirror this glass is head on
vec3 wMirror(vec3 sky,vec3 n,vec3 at,vec3 k){vec3 v=normalize(at-cameraPosition);float c=clamp(-dot(v,n),0.,1.);vec3 F=k+(1.-k)*pow(1.-c,5.);vec4 b=wAcross(at,reflect(v,n));
 sky=mix(sky,vec3(dot(sky,vec3(.3,.59,.11)))*vec3(.97,1.,1.04),.28)*mix(.74,1.,wNight);return mix(sky,b.rgb*F,b.a);}
`;
const FRONT='varying vec3 vWP;varying vec3 wN;varying vec3 wId;';
// (merge.js draws them in one batch: there the room's number is the copy's colour and its turn is in the batch's own matrix. Until 2026-12-25 neither
// was read, so most windows downtown looked at the wrong wall of the wrong room: plain grey glass)
// kit panes: uv = the place in the bay, the instance colour = (place along the wall, floor, building number)
const COAT=new THREE.Color(.19,.235,.265);   // what a coated pane throws back straight on
// (a glTF counts v from the top. Until 2026-12-25 nobody turned it back, so every pane by the street looked into its room upside down: clothes hung
// from the ceiling over a blown-up blank wall)
function pane(shop,coat=false){load();const m=new THREE.MeshStandardMaterial(coat?{color:COAT,roughness:.04,metalness:1,envMapIntensity:1}:{color:0x07090b,roughness:.045,metalness:0,envMapIntensity:1.3});m.name=shop?'kit_shop':coat?'kit_coat':'kit_room';cutaway(m,{lot:true});const cut=m.onBeforeCompile;
  m.onBeforeCompile=(s,r)=>{cut(s,r);Object.assign(s.uniforms,U);
    s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 wN;varying vec3 wId;varying vec2 wUv;').replace('#include <color_vertex>','#if defined(USE_BATCHING)\nwId=batchTint();\n#elif defined(USE_INSTANCING_COLOR)\nwId=instanceColor;\n#else\nwId=vec3(1.);\n#endif')
      .replace('#include <begin_vertex>','wUv=vec2(uv.x,1.-uv.y);\n#if defined(USE_BATCHING)\nwN=mat3(modelMatrix)*mat3(batchingMatrix)*normal;\n#elif defined(USE_INSTANCING)\nwN=mat3(modelMatrix)*mat3(instanceMatrix)*normal;\n#else\nwN=mat3(modelMatrix)*normal;\n#endif\n#include <begin_vertex>');
    s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 wN;varying vec3 wId;varying vec2 wUv;'+LOOK).replace('#include <color_fragment>','')
      .replace('#include <emissivemap_fragment>',`{vec3 n=normalize(vec3(wN.x,0.,wN.z)),v=normalize(vWP-cameraPosition);vec3 d=vec3(dot(v,vec3(n.z,0.,-n.x)),v.y,-dot(v,n));
wCoat=${coat?'1.':'0.'};vec4 k=wLook(wUv,d,floor(wId+.5),${shop?'1.':'0.'},dFdx(wUv),dFdy(wUv));totalEmissiveRadiance+=k.rgb*(1.-.85*pow(1.-clamp(d.z,0.,1.),4.));}`);
    s.fragmentShader=s.fragmentShader.replace('#include <lights_fragment_end>',`#include <lights_fragment_end>
reflectedLight.indirectSpecular=wMirror(reflectedLight.indirectSpecular,normalize((vec4(normal,0.)*viewMatrix).xyz),vWP,${coat?'vec3(.19,.235,.265)':'vec3(.06)'});`);
    if(coat)s.fragmentShader=s.fragmentShader.replace('#include <normal_fragment_maps>',`{vec3 n=normalize(vec3(wN.x,0.,wN.z));vec2 h=wHang(wUv,floor(wId+.5));normal=normalize(normal+(viewMatrix*vec4(vec3(n.z,0.,-n.x)*h.x+vec3(0.,h.y,0.),0.)).xyz);}`);};
  m.customProgramCacheKey=()=>'kitpane'+(shop?1:0)+(coat?'c':'');return m;}
let P0,P1,P2;export const roomPane=()=>P0||(P0=pane(false)),coatPane=()=>P2||(P2=pane(false,true)),shopPane=()=>P1||(P1=pane(true));
// the windows of everything else (houses, the apartments, schools, the hospital, Gotham's blocks, the manor…): their models had one flat glowing
// colour behind each pane. The room is told from where on the wall the glass is: 3 m wide, 3.6 m a floor, counted from the building's own foot. on = how many are lit of an evening
export const ROOM_GLASS={lat_window:.7,hill_room:.8,hill_room_dark:.12,gt_lit:.95,gt_lit_cool:.95,uni_window_lit:.8,uni_pane_dim:.12,ap_lit:.85,ap_glass:.5,front_glass:.6,wy_glass_lit:.8,term_glass_lit:.95};
const GL={};
export function roomGlass(name){if(GL[name])return GL[name];load();const m=new THREE.MeshStandardMaterial({color:0x07090b,roughness:.05,metalness:0,envMapIntensity:1.7});m.name=name;cutaway(m);const cut=m.onBeforeCompile,on=ROOM_GLASS[name];
  m.onBeforeCompile=(s,r)=>{cut(s,r);Object.assign(s.uniforms,U);
    s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 wN;flat varying vec3 wFoot;')
      .replace('#include <begin_vertex>',`
#ifdef USE_BATCHING
mat4 wM=modelMatrix*batchingMatrix;
#elif defined(USE_INSTANCING)
mat4 wM=modelMatrix*instanceMatrix;
#else
mat4 wM=modelMatrix;
#endif
wN=mat3(wM)*normal;wFoot=wM[3].xyz;
#include <begin_vertex>`);
    s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 wN;flat varying vec3 wFoot;'+LOOK)
      .replace('#include <emissivemap_fragment>',`{vec3 n=vec3(wN.x,0.,wN.z);float nl=length(n);if(nl>.2){n/=nl;vec3 v=normalize(vWP-cameraPosition),R=vec3(n.z,0.,-n.x);vec3 d=vec3(dot(v,R),v.y,-dot(v,n));
vec2 g=vec2(dot(vWP-wFoot,R)/3.,(vWP.y-wFoot.y)/3.6),I=floor(g);wOn=${on.toFixed(2)};${/^(ap_|front_)/.test(name)?'wBlind=.62;':''}
vec4 k=wLook(g-I,d,vec3(I.x+floor(n.x*2.+n.z*5.+8.3)*64.,I.y,floor(wFoot.x*.37+wFoot.z*.73)),0.,dFdx(g),dFdy(g));totalEmissiveRadiance+=k.rgb*(1.-.85*pow(1.-clamp(d.z,0.,1.),4.));}}`)
      .replace('#include <lights_fragment_end>',`#include <lights_fragment_end>
if(vWP.x>-215.&&vWP.x<250.&&vWP.z>-450.&&vWP.z<90.)reflectedLight.indirectSpecular=wMirror(reflectedLight.indirectSpecular,normalize((vec4(normal,0.)*viewMatrix).xyz),vWP,vec3(.06));`);};
  m.customProgramCacheKey=()=>'roomglass'+on+(/^(ap_|front_)/.test(name)?'b':'');return GL[name]=m;}
// ---- the towers' own walls. uv = (bay, floor) along the wall; aS = (shop layer, first bay layer, how many bay designs, pattern);
// aF = (pattern shift, bays in the wall, building number, 1 = leaves out the floors that are modelled near him); color, aAcc, aTrim = its paints
let SK=null;
export function skin(){if(SK)return SK;load();const m=new THREE.MeshStandardMaterial({color:0xffffff,roughness:1,metalness:0,vertexColors:true,envMapIntensity:1});m.name='tower-skin';cutaway(m);const cut=m.onBeforeCompile;
  m.onBeforeCompile=(s,r)=>{cut(s,r);Object.assign(s.uniforms,U);
    s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nattribute vec4 aS;attribute vec4 aF;attribute vec3 aAcc;attribute vec3 aTrim;varying vec3 vTrim;varying vec3 wN;varying vec2 wUv;varying vec3 vAcc;flat varying vec4 fS;flat varying vec4 fF;')
      .replace('#include <begin_vertex>','wUv=uv;wN=mat3(modelMatrix)*normal;vAcc=aAcc;vTrim=aTrim;fS=aS;fF=aF;\n#include <begin_vertex>');
    s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 wN;varying vec2 wUv;varying vec3 vAcc;varying vec3 vTrim;flat varying vec4 fS;flat varying vec4 fF;uniform mediump sampler2DArray kCol;uniform mediump sampler2DArray kNrm;uniform mediump sampler2DArray kRwp;uniform sampler2D kNear;'+LOOK+'\nvec3 skN,skR,skQ;vec2 skF;float skG;')
      .replace('#include <color_fragment>',`
vec2 skI=floor(wUv);skF=wUv-skI;if(fF.w>.5&&skI.y<floor(texelFetch(kNear,ivec2(int(fF.z+.5),0),0).r*255.+.5))discard;
if(vWP.x>89.3&&vWP.x<92.2&&vWP.z>-86.6&&vWP.z<-63.4&&vWP.y<10.7)discard;   // his own tower's stone front stands here (realStreet.js)
float L=fS.z,m_=fS.w,k_=0.;if(L>1.5){k_=m_<.5?0.:m_<1.5?mod(skI.x+skI.y,L):m_<2.5?mod(skI.y+fF.x,L):(skI.x<.5||skI.x>fF.y-1.5)?1.+mod(fF.x,L-1.):0.;}
float lay=skI.y<.5&&fS.x>-.5?fS.x:fS.y+k_;vec2 dx=dFdx(wUv),dy=dFdy(wUv);vec3 at=vec3(skF,floor(lay+.5));
vec3 kc=textureGrad(kCol,at,dx,dy).rgb;skR=textureGrad(kRwp,at,dx,dy).rgb;skN=textureGrad(kNrm,at,dx,dy).rgb*2.-1.;
// unpainted, trim, accent, wall: the paint is looked up at four spots of the dot and then mixed. (Mixing the numbers first put trim and accent colours round every window from far off)
vec2 pz=vec2(textureSize(kRwp,0).xy);vec2 px=dx*max(1.,1./max(1e-5,length(dx*pz))),py=dy*max(1.,1./max(1e-5,length(dy*pz)));vec3 pt=vec3(0.);
for(int i=0;i<4;i++){vec2 o=i==0?vec2(.125,.375):i==1?vec2(-.375,.125):i==2?vec2(.375,-.125):vec2(-.125,-.375);
float pb=texelFetch(kRwp,ivec3(ivec2(clamp(skF+px*o.x+py*o.y,0.,.9999)*pz),int(at.z)),0).b;pt+=.25*(pb<.33?mix(vec3(1.),vTrim,pb*3.):pb<.66?mix(vTrim,vAcc,pb*3.-1.):mix(vAcc,vColor,pb*3.-2.));}
diffuseColor.rgb=kc*pt;if(lay>${(LAYER.glass_shop-.5).toFixed(1)})diffuseColor.rgb*=vTrim;   // the curtain wall's frames in their own finish

float gl=smoothstep(.4,.7,skR.g);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.007,.009,.011),gl);skQ=vec3(gl,skI);skG=step(${(LAYER.glass_bay-.5).toFixed(1)},fS.y)*gl*step(.5,skI.y+step(fS.x,-.5));diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.19,.235,.265),skG);`)
      .replace('#include <roughnessmap_fragment>','float roughnessFactor=mix(skR.r,.05,skQ.x);').replace('#include <metalnessmap_fragment>','float metalnessFactor=skG;')
      .replace('#include <normal_fragment_maps>',`{vec3 n=normalize(wN),rt=vec3(n.z,0.,-n.x);vec3 b=normalize(vec3(skN.xy,max(skN.z,.15))+vec3(wHang(skF,vec3(skI.x+floor(n.x*2.+n.z*5.+8.3)*64.,skI.y,fF.z))*skG,0.));normal=normalize((viewMatrix*vec4(rt*b.x+vec3(0.,1.,0.)*b.y+n*b.z,0.)).xyz);}`)
      .replace('#include <emissivemap_fragment>',`if(skQ.x>.02){vec3 n=normalize(wN),v=normalize(vWP-cameraPosition);vec3 d=vec3(dot(v,vec3(n.z,0.,-n.x)),v.y,-dot(v,n));
wCoat=skG;float sh=skI.y<.5&&fS.x>-.5?1.:0.;vec4 k=wLook(skF,d,vec3(skI.x+floor(n.x*2.+n.z*5.+8.3)*64.,skI.y,fF.z),sh,dx,dy);totalEmissiveRadiance+=k.rgb*skQ.x*(1.-.85*pow(1.-clamp(d.z,0.,1.),4.));}`)
      .replace('#include <envmap_physical_pars_fragment>','#include <envmap_physical_pars_fragment>')
      .replace('#include <lights_physical_fragment>','#include <lights_physical_fragment>')
      .replace('#include <lights_fragment_end>','#include <lights_fragment_end>\nreflectedLight.indirectSpecular*=mix(mix(.7,.6,skQ.x),.85,skG);if(fS.y>'+(LAYER.glass_bay-.5).toFixed(1)+')reflectedLight.indirectSpecular=mix(mix(vec3(dot(reflectedLight.indirectSpecular,vec3(.3,.59,.11))),reflectedLight.indirectSpecular,.3)*.30,reflectedLight.indirectSpecular,skQ.x);if(skQ.x>.02)reflectedLight.indirectSpecular=mix(reflectedLight.indirectSpecular,wMirror(reflectedLight.indirectSpecular,normalize((vec4(normal,0.)*viewMatrix).xyz),vWP,mix(vec3(.05),vec3(.19,.235,.265),skG)),skQ.x);\n// by day the glass of a tower is deeper than the sky it mirrors: tinted, no two panes the same, broad soft shapes of cloud and of other towers drifting over it, darker to the foot (the grade list, 2026-12-26: far towers read as a pale model)\nif(skG>.01){float dk=1.-wNight,pv=wH(vec3(skI.x,skI.y,fF.z+.5)),bn=fract(fF.z*.618);vec2 cq=vec2((vWP.x+vWP.z)*.021,vWP.y*.034)+fF.z*3.7;float cl=.5+.25*(sin(cq.x*2.1+1.7*sin(cq.y*1.3))+sin(cq.y*2.6+1.4*sin(cq.x*1.7+2.)));\nvec3 tn=mix(vec3(.60,.76,.86),mix(vec3(.62,.80,.76),vec3(.80,.74,.64),step(.66,bn)),step(.33,bn));float g_=(.42+.42*smoothstep(.25,.8,cl))*(.82+.36*pv)*mix(.70,1.,smoothstep(4.,70.,vWP.y));reflectedLight.indirectSpecular*=mix(vec3(1.),tn*g_,skG*dk);}');};   // a street of towers mirrors other towers, not only open sky: they had washed out to white by day (the smooth panels between the floors threw back raw sky too: dimmed like the modelled frames near him, facadeKit.js frame())
  m.customProgramCacheKey=()=>'towerskin';return SK=m;}
// Empire Tower's own wall (tower.js): uv = (bay, floor counted down from the office). Offices behind coated glass, and at every floor line the
// dark back-painted band that hides the slab. Until 2026-12-25 it was one flat blue mirror
export function towerGlass(){load();const m=new THREE.MeshStandardMaterial({color:COAT,roughness:.04,metalness:1});m.name='tower-glass';cutaway(m,{lot:true});const cut=m.onBeforeCompile;
  m.onBeforeCompile=(s,r)=>{cut(s,r);Object.assign(s.uniforms,U);
    s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 wN;varying vec2 wUv;').replace('#include <begin_vertex>','wUv=uv;wN=mat3(modelMatrix)*normal;\n#include <begin_vertex>');
    s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 wN;varying vec2 wUv;'+LOOK+'\nvec2 tQ;vec3 tI,tV;float tB;')
      .replace('#include <color_fragment>',`{vec3 n=normalize(wN),v=normalize(vWP-cameraPosition);tI=vec3(floor(wUv)+vec2(floor(n.x*2.+n.z*5.+8.3)*64.,0.),777.);tQ=fract(wUv);
tV=vec3(dot(v,vec3(n.z,0.,-n.x)),v.y,-dot(v,n));float e=max(fwidth(wUv.y),1e-4);tB=max(1.-smoothstep(.17-e,.17+e,tQ.y),smoothstep(.93-e,.93+e,tQ.y));diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.085,.10,.115),tB);}`)
      .replace('#include <roughnessmap_fragment>','float roughnessFactor=mix(.04,.12,tB);')
      .replace('#include <normal_fragment_maps>','{vec3 n=normalize(wN);vec2 h=wHang(tQ,tI+vec3(0.,0.,step(.17,tQ.y)));normal=normalize((viewMatrix*vec4(n+vec3(n.z,0.,-n.x)*h.x+vec3(0.,h.y,0.),0.)).xyz);}')
      .replace('#include <emissivemap_fragment>','wCoat=1.;wOn=.6;{vec4 k=wLook(tQ,tV,tI,0.,dFdx(wUv),dFdy(wUv));totalEmissiveRadiance+=k.rgb*(1.-tB)*(1.-.85*pow(1.-clamp(tV.z,0.,1.),4.));}')
      .replace('#include <lights_fragment_end>','#include <lights_fragment_end>\nreflectedLight.indirectSpecular=wMirror(reflectedLight.indirectSpecular,normalize((vec4(normal,0.)*viewMatrix).xyz),vWP,diffuseColor.rgb);');};
  m.customProgramCacheKey=()=>'towerglass';return m;}
// the number a bay's room is drawn from, the same near and far: which wall it is on is told by the way it faces
export const wallNo=(nx,nz)=>Math.floor(nx*2+nz*5+8.3);
