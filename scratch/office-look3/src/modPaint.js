// What a mod shop sprays on a car (mods.js: finish glitter / colour flip / brushed, the second colour, the liveries, mirrors in another colour) and what it covers its seats with. All of it is drawn by the
// car's own paint, in the car's own metres (nose +z, up +y, its left +x), so it follows every panel, door and dent and costs nothing on a car that has none of it. Designs: our own.
import * as THREE from 'three';import {SPOTS} from './modSpots.js';import {DOORS} from './doorShapes.js';
const NOISE=`float mdH(vec3 p){p=fract(p*vec3(.1031,.1030,.0973));p+=dot(p,p.yxz+33.33);return fract((p.x+p.y)*p.z);}
float mdV(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(mdH(i),mdH(i+vec3(1,0,0)),f.x),mix(mdH(i+vec3(0,1,0)),mdH(i+vec3(1,1,0)),f.x),f.y),mix(mix(mdH(i+vec3(0,0,1)),mdH(i+vec3(1,0,1)),f.x),mix(mdH(i+vec3(0,1,1)),mdH(i+vec3(1,1,1)),f.x),f.y),f.z);}`;
const HEAD=`varying vec3 vMp;varying vec3 vMn;uniform vec4 uFx;uniform vec3 uC2;uniform sampler2D uLiv;uniform vec4 uLbox;uniform vec2 uLfin;uniform vec3 uLed;uniform vec4 uMir;uniform vec4 uMbx;
float mdL,mdMi;`+NOISE;
// the picture has three rows: its left side, its right side (turned so words read), and looking down on it. uLbox: nose z, length, height, width
const BODY=`mdL=0.;mdMi=0.;if(uFx.w>.5){vec3 n=abs(vMn);float ws=smoothstep(-.07,.07,n.x-max(n.y,n.z*.85));float zf=vMp.z>uLed.z?max(0.,uLed.x-vMp.y):-max(0.,uLed.y-vMp.y),u=(uLbox.x-vMp.z)/uLbox.y,ut=(uLbox.x-vMp.z+zf*smoothstep(.45,.75,n.z))/uLbox.y,v=clamp(vMp.y/uLbox.z,.004,.996);
   vec4 s=texture2D(uLiv,vMp.x>0.?vec2(u,(2.+v)/3.):vec2(1.-u,(1.+v)/3.)),t=texture2D(uLiv,vec2(ut,clamp(.5+vMp.x/uLbox.w,.004,.996)/3.));
   vec4 q=mix(t,s,ws);mdL=q.a;diffuseColor.rgb=mix(diffuseColor.rgb,pow(clamp(q.rgb/max(q.a,.02),0.,1.),vec3(2.2)),q.a);}
  if(uMir.w>.5&&abs(vMp.x)>uMbx.x&&vMp.y>uMbx.y&&vMp.z>uMbx.z&&vMp.z<uMbx.w){mdMi=1.;mdL=1.;diffuseColor.rgb=uMir.rgb;}`;
const LATE=`{vec3 V=normalize(vViewPosition);float nv=clamp(abs(dot(normal,V)),0.,1.),own=1.-mdMi;
  if(uFx.y>.5&&mdL<.99){float f=1.-nv;f=smoothstep(.10,.72,f+(mdV(vMp*2.1)-.5)*.10);vec3 a=diffuseColor.rgb,b=uC2,mid=mix(a,b,.5)*1.25+.02;diffuseColor.rgb=mix(f<.5?mix(a,mid,f*2.):mix(mid,b,f*2.-1.),diffuseColor.rgb,mdL);}
  if(uFx.x>.5){float w=length(fwidth(vMp)),k=exp2(ceil(log2(max(w*.55,.0008)/.0008)))*.0008;vec3 c=floor(vMp/k);float h=mdH(c),h2=mdH(c+7.7),g=fract(h2*3.+dot(V,vec3(5.,7.,9.))*(1.5+h)),far=smoothstep(.0009,.006,w),on=smoothstep(mix(.80,.62,far),1.,g)*step(.25,h)*mix(1.,.30,far)*(1.-.75*smoothstep(.007,.016,w));diffuseColor.rgb=diffuseColor.rgb*(1.+on*4.2)+on*(.03+.10*h)*own;roughnessFactor=mix(roughnessFactor,.16,on);}
  if(uFx.z>.5&&mdL<.99){float w=length(fwidth(vMp)),fd=1.-smoothstep(.0012,.006,w);float s=mdV(vec3(vMp.x*900.,vMp.y*900.,vMp.z*7.))*.6+mdV(vec3(vMp.x*300.+9.,vMp.y*300.,vMp.z*2.))*.4,l=mdV(vec3(vMp.x*60.,vMp.y*60.,vMp.z*.7));float e=((s-.5)*fd+(l-.5)*.16)*(1.-mdL);diffuseColor.rgb*=1.+e*.55;roughnessFactor=clamp(roughnessFactor+e*.28,.12,1.);}
  if(uLfin.x>=0.){roughnessFactor=mix(roughnessFactor,uLfin.x,mdL*own);metalnessFactor=mix(metalnessFactor,uLfin.y,mdL*own);}
  if(mdMi>.5&&uMir.w>1.5){roughnessFactor=.06;metalnessFactor=1.;}}`;
export function paintUniforms(){return {uFx:{value:new THREE.Vector4()},uC2:{value:new THREE.Color('#111')},uLiv:{value:null},uLbox:{value:new THREE.Vector4(2.4,4.8,1.7,2.4)},uLfin:{value:new THREE.Vector2(-1,0)},uLed:{value:new THREE.Vector3()},uMir:{value:new THREE.Vector4()},uMbx:{value:new THREE.Vector4(9,9,9,9)}};}
function chain(m,tag,U,vs,edit,extra){const old=m.onBeforeCompile,key=m.customProgramCacheKey.call(m);m.onBeforeCompile=function(s,r){if(old)old.call(m,s,r);Object.assign(s.uniforms,U,extra);
    s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vMp;varying vec3 vMn;uniform vec3 uMoff;').replace('#include <begin_vertex>','#include <begin_vertex>\n  vMp=position+uMoff;vMn=normal;');edit(s);};m.customProgramCacheKey=()=>tag+'|'+key;m.needsUpdate=true;}
// fitted once to a paint, before the car is first drawn when it comes with any of this on it; what it shows is only numbers after that
export function sprayable(m,U,off){if(m.userData.spray)return;m.userData.spray=true;chain(m,'spray',U,0,s=>{s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\n'+HEAD).replace('#include <color_fragment>','#include <color_fragment>\n  '+BODY).replace('#include <lights_physical_fragment>',LATE+'\n#include <lights_physical_fragment>');},{uMoff:{value:off||new THREE.Vector3()}});}
export const needsSpray=q=>!!(q.liv||q.mirror||q.finish==='glitter'||q.finish==='flip'||q.finish==='brushed');
export function spray(U,id,q,paint){const s=SPOTS[id],D=DOORS[id];U.uFx.value.set(q.finish==='glitter'?1:0,q.finish==='flip'?1:0,q.finish==='brushed'?1:0,0);U.uC2.value.set(q.c2||second(paint));
  const mk=q.mirror;if(mk&&s&&s.m){const c=mk==='black'?'#0a0b0c':mk==='chrome'?'#e8ebed':q.c2||second(paint);const k=new THREE.Color(c);U.uMir.value.set(k.r,k.g,k.b,mk==='chrome'?2:1);U.uMbx.value.set(s.m[0]/1000,s.m[1]/1000-.004,s.m[3]/1000-.004,s.m[4]/1000+.004);}else U.uMir.value.set(0,0,0,0);
  const key=q.liv?[id,q.liv,q.c2||second(paint),paint].join():'';if(U.key!==key){U.key=key;if(U.uLiv.value)U.uLiv.value.dispose();U.uLiv.value=null;if(key&&s){const L=liveryOf(id,q.liv,q.c2||second(paint),paint);U.uLiv.value=L.tex;U.uLbox.value.copy(L.box);{const T=s.t[0],n=T.length;U.uLed.value.set(Math.max(T[n-1],T[n-2],T[n-3])/1000,Math.max(T[0],T[1],T[2])/1000,(s.z[0]+s.z[1])/2000);}U.uLfin.value.set(...(L.fin||[-1,0]));}}
  U.uFx.value.w=U.uLiv.value?1:0;if(!U.uLiv.value)U.uLfin.value.x=-1;}
// a second colour he has not picked yet: black on a light car, white on a dark one
export const second=p=>{const c=new THREE.Color(p||'#888');return c.r*.3+c.g*.59+c.b*.11>.09?'#0b0c0e':'#eef0f0';};

// ---- the liveries. Drawn in metres: side(x= metres back from the nose, y= metres up), top(x= metres back from the nose, y= metres to its left)
const rnd=s=>()=>((s=Math.imul(s^s>>>15,2246822519)+0x9e3779b9|0)>>>0)/4294967296;
function mixc(a,b,t){return '#'+new THREE.Color(a).lerp(new THREE.Color(b),t).getHexString();}
export const sillY=(s,D)=>{const a=s.sill.map(q=>q[1]).filter(v=>v>100);return a.length>2?Math.min(...a)/1000:D?D.y0:.3;};
export function facts(id){const s=SPOTS[id],D=DOORS[id],m=1/1000,z1=s.z[1]*m,z0=s.z[0]*m,zt=i=>s.z0*m+i*.1,tops=s.t[0].map(v=>v*m);
  let base=s.ws?s.ws[0]*m:null;if(base==null){for(let i=tops.length-2;i>tops.length*.4;i--)if(tops[i-1]-tops[i+1]>.2&&tops[i-1]>s.roof*m-.2){base=zt(i)+.05;break;}if(base==null)base=D?D.za+.35:.9;}
  const roof=D&&D.roof&&s.roof*m-D.roof>.2?D.roof:s.roof*m,hi=tops.reduce((a,v,i)=>v>roof-.12&&v<roof+.1?[Math.min(a[0],zt(i)),Math.max(a[1],zt(i))]:a,[9,-9]);let deck=null;if(s.rg&&s.rg[2]*m-z0>.3)deck=[z0,s.rg[2]*m];const belt=D?D.yb:roof*.68;
  return {s,D,z0,z1,L:z1-z0,W:s.s[0]*m,H:s.s[1]*m,base,hood:z1-base,roof,rz:hi,deck,belt,tops,zt,ax:s.a||[[330,1300,330],[330,-1300,330]]};}
const hoodY=(F,z)=>{const i=Math.max(0,Math.min(F.tops.length-1.001,(z-F.zt(0))/.1)),k=i|0,f=i-k;return F.tops[k]*(1-f)+F.tops[k+1]*f;};
const poly=(x,p)=>{x.beginPath();p.forEach((q,i)=>i?x.lineTo(q[0],q[1]):x.moveTo(q[0],q[1]));x.closePath();x.fill();};
// one tongue of flame from (x,y) back along +x, waving
function flame(x,X,Y,len,h,r){const n=22,up=[],dn=[],ph=r()*6.28,b=(r()-.5)*h*1.6;for(let i=0;i<=n;i++){const t=i/n,c=Y+Math.sin(ph+t*4.6)*h*.42*t+b*t*t,k=h*.5*Math.pow(1-t,.8)*(1+.35*Math.sin(t*9+ph));up.push([X+t*len,c+k]);dn.push([X+t*len,c-k]);}return up.concat(dn.reverse());}
const DRAW={
  twin(x,F){x.top(()=>{for(const s of [-1,1])x.fillRect(-1,s*.19-.125,9,.25);});},
  offset(x,F){x.top(()=>{x.fillRect(-1,.20,9,.30);x.fillRect(-1,.54,9,.035);});},
  rally(x,F){x.top(()=>{x.fillRect(-1,-.30,9,.60);x.fillStyle=x.c1;x.fillRect(-1,-.235,9,.022);x.fillRect(-1,.213,9,.022);});},
  rocker(x,F){x.side(()=>{const y=F.lo+.10;x.fillRect(F.fa,y,F.ra-F.fa,.10);x.fillRect(F.fa,y+.125,F.ra-F.fa,.022);},()=>word(x,'EMPIRE',F.ra-.52,y0(F)+.05,.075,x.c1));},
  wedge(x,F){x.side(()=>{poly(x,[[F.fa+.05,F.belt-.17],[F.L+.3,F.belt-.02],[F.L+.3,F.lo-.2],[F.ra-.9,F.lo-.2]]);poly(x,[[F.fa+.0,F.belt-.115],[F.L+.3,F.belt+.05],[F.L+.3,F.belt+.02],[F.fa+.02,F.belt-.14]]);});x.top(()=>{const b=F.L-F.tail;x.fillRect(b,-2,3,4);});},
  twotone(x,F){x.side(()=>{x.fillRect(-1,-.5,12,F.belt-.12+.5);x.fillStyle=x.pin;x.fillRect(-1,F.belt-.105,12,.010);});},
  roof(x,F){x.side(()=>x.fillRect(F.hood-.35,F.belt+.015,F.L-F.hood+.35-(F.deck?F.deck[1]-F.z0-.02:-.2),3));x.top(()=>{const a=F.z1-F.rz[1]-.25,b=F.z1-F.rz[0]+.35;x.fillRect(a,-2,b-a,4);});},
  bonnet(x,F){x.top(()=>{const n=.10,b=F.hood+.05;x.beginPath();x.moveTo(n,-.40);x.quadraticCurveTo(n-.03,0,n,.40);x.lineTo(n+.35,.56);x.lineTo(b,.60);x.lineTo(b,-.60);x.lineTo(n+.35,-.56);x.closePath();x.fill();});},
  flames(x,F){const lay=(col,g,L0,seed)=>{const q=rnd(seed);x.fillStyle=col;x.top(()=>{x.fillRect(-1,-2,1.02+.05*g,4);for(let i=0;i<9;i++)poly(x,flame(x,-.05,-.82+i*.205,(L0+q()*.7)*F.hood/1.5,.27*g,q));});x.side(()=>{for(let i=0;i<6;i++)poly(x,flame(x,0,F.lo+.10+i*(F.belt-F.lo-.12)/5.5,(L0*1.55+q()*1.0),.19*g,q));});};lay(x.c2,1.12,1.05,5);lay(mixc(x.c2,'#ffcf3a',.55),.74,.86,5);lay(mixc(x.c2,'#fff6c8',.8),.38,.62,5);},
  bolt(x,F){x.side(()=>{const y=(F.lo+F.belt)/2,a=F.fa+.05,b=F.L-.15,h=.13;const Z=[[a,y+h*.2],[a+(b-a)*.40,y+h*1.25],[a+(b-a)*.37,y+h*.42],[a+(b-a)*.70,y+h*1.0],[a+(b-a)*.66,y+h*.30],[b,y+h*.75],[a+(b-a)*.55,y-h*1.0],[a+(b-a)*.58,y-h*.15],[a+(b-a)*.28,y-h*.95],[a+(b-a)*.32,y-h*.1]];poly(x,Z);});x.top(()=>{const b=F.hood;poly(x,[[.12,.05],[b*.62,.42],[b*.50,.08],[b+.05,.30],[b*.42,-.40],[b*.55,-.06]]);});},
  tiger(x,F){const r=rnd(9),cut=(X,Y,l,w,a)=>{x.save();x.translate(X,Y);x.rotate(a);x.beginPath();x.moveTo(0,-w);x.bezierCurveTo(l*.35,-w*.9+.03,l*.7,-w*.2,l,.02);x.bezierCurveTo(l*.65,w*.5,l*.3,w*.9,0,w);x.closePath();x.fill();x.restore();};x.side(()=>{for(let X=.25;X<F.L-.1;X+=.21){cut(X+r()*.06,F.belt+.02,.42+r()*.24,.040+r()*.02,-1.25-r()*.45);cut(X+.1+r()*.06,F.lo-.02,.30+r()*.2,.036+r()*.018,1.2+r()*.5);}});x.top(()=>{for(let X=.2;X<F.L;X+=.19)for(const s of [-1,1])cut(X+r()*.08,s*.98,.50+r()*.28,.040+r()*.02,-s*(1.35+r()*.3));});},
  shards(x,F){const r=rnd(21),dk=mixc(x.c2,x.c1,.35),lt=mixc(x.c2,'#ffffff',.18),go=(H,d)=>{for(let i=0;i<30;i++){const X=F.L*(.30+.75*Math.sqrt(r())),Y=d+r()*H,a=-.45-r()*.25,l=.5+r()*1.3,w=.05+r()*.16;x.fillStyle=[x.c2,x.c2,dk,lt][r()*4|0];x.save();x.translate(X,Y);x.rotate(a);poly(x,[[-l*.5,0],[l*.1,w],[l*.6,w*.25],[l*.2,-w*.6]]);x.restore();}};
    x.side(()=>{x.fillStyle=x.c2;poly(x,[[F.L*.52,F.lo-.4],[F.L*.74,F.belt+.6],[F.L+1,F.belt+.6],[F.L+1,F.lo-.4]]);go(F.belt-F.lo+.3,F.lo-.05);});x.top(()=>{x.fillStyle=x.c2;poly(x,[[F.L*.62,-2],[F.L*.70,2],[F.L+1,2],[F.L+1,-2]]);go(2.2,-1.1);});},
  camo(x,F){const cols=[x.c2,mixc(x.c1,x.c2,.55),mixc(x.c1,'#000000',.45)],go=(H,d,sd)=>{const r=rnd(sd);cols.forEach((c,k)=>{x.fillStyle=c;for(let i=0;i<17;i++){const X=r()*F.L,Y=d+r()*H;x.beginPath();for(let j=0;j<5;j++){const a=X+(r()-.5)*.62,b=Y+(r()-.5)*.26,w=.10+r()*.17;x.moveTo(a+w,b);x.ellipse(a,b,w,w*(.45+r()*.4),(r()-.5)*.8,0,6.3);}x.fill();}});};x.side(()=>go(F.H,0,31));x.top(()=>go(2.3,-1.15,47));},
  hex(x,F){const R=.062,go=(H,d,fade)=>{let j=0;for(let Y=d;Y<d+H;Y+=R*1.5,j++)for(let X=(j%2)*R*.866;X<F.L+.1;X+=R*1.732){const k=(X/F.L)*1.35-.2+((X*37.7+Y*91.3)%1)*.18;if(k<.12)continue;const s=R*Math.min(.93,.30+k*.75);x.beginPath();for(let i=0;i<6;i++){const a=i*Math.PI/3+Math.PI/6;x[i?'lineTo':'moveTo'](X+Math.cos(a)*s,Y+Math.sin(a)*s);}x.closePath();x.fill();}};x.side(()=>go(F.H,0));x.top(()=>go(2.4,-1.2));},
  weave(x,F){const c=document.createElement('canvas');c.width=c.height=16;const y=c.getContext('2d'),a=mixc('#1b1d20',x.c2,.10),b=mixc('#08090a',x.c2,.05);for(let i=0;i<4;i++)for(let j=0;j<4;j++){y.fillStyle=((i+j)%4)<2?a:b;y.fillRect(i*4,j*4,4,4);}x.raw(y=>{y.fillStyle=y.createPattern(c,'repeat');y.fillRect(0,0,y.canvas.width,y.canvas.height);});},
  race(x,F){const Y=F.lo+(F.belt-F.lo)*.56,X=F.mid,r=Math.min(.25,(F.belt-F.lo)*.40);x.side(()=>{x.beginPath();x.ellipse(X,Y,r*1.02,r,0,0,6.3);x.fill();x.fillRect(-1,F.lo+.03,12,.045);},()=>word(x,'37',X,Y-r*.02,r*1.25,mixc(x.c1,'#000000',.35),1));x.top(()=>{x.fillRect(-1,-.42,9,.10);x.beginPath();x.ellipse(F.hood*.55,.18,.23,.23,0,0,6.3);x.fill();});x.topw(()=>word(x,'37',F.hood*.55,.18,.29,mixc(x.c1,'#000000',.35),1,1));},
  checks(x,F){const a=.085;x.side(()=>{for(let i=0;i<Math.ceil((F.ra-F.fa)/a);i++)for(let j=0;j<2;j++)if((i+j)%2)x.fillRect(F.fa+i*a,F.belt-.30+j*a,a,a);x.fillRect(F.fa,F.belt-.31,F.ra-F.fa,.008);x.fillRect(F.fa,F.belt-.30+2*a,F.ra-F.fa,.008);});x.top(()=>{const A=F.z1-F.rz[1]-.1,B=F.z1-F.rz[0]+.1,s=.15;for(let X=A,i=0;X<B;X+=s,i++)for(let j=-7;j<7;j++)if((i+j)&1)x.fillRect(X,j*s,s,s);});},
  crown(x,F){const C=(X,Y,s)=>{x.save();x.translate(X,Y);x.scale(s,s);poly(x,[[-.5,-.30],[.5,-.30],[.5,-.18],[-.5,-.18]]);poly(x,[[-.5,-.12],[-.62,.34],[-.28,.06],[0,.50],[.28,.06],[.62,.34],[.5,-.12]]);for(const [a,b] of [[-.62,.40],[0,.57],[.62,.40]]){x.beginPath();x.arc(a,b,.065,0,6.3);x.fill();}x.restore();};x.side(()=>C(F.mid+.42,(F.lo+F.belt)/2+.03,Math.min(.42,(F.belt-F.lo)*.8)));x.top(()=>{x.save();x.translate(F.hood*.55,0);x.rotate(-Math.PI/2);C(0,0,.62);x.restore();});},
  drips(x,F){const r=rnd(3);x.side(()=>{const y=F.belt-.10;x.fillRect(-1,y,12,3);for(let X=0;X<F.L;){const w=.022+r()*.035,l=.05+Math.pow(r(),1.8)*(F.belt-F.lo)*.85;x.beginPath();x.moveTo(X-w*1.9,y+.001);x.quadraticCurveTo(X-w,y,X-w,y-.05);x.lineTo(X-w*.8,y-l);x.arc(X,y-l,w*1.02,Math.PI,2*Math.PI);x.lineTo(X+w,y-.05);x.quadraticCurveTo(X+w,y,X+w*1.9,y+.001);x.closePath();x.fill();X+=w*2+.03+r()*.11;}});x.top(()=>x.fillRect(-1,-2,12,4));},
  waves(x,F){const go=(y0,amp,col,ph,k)=>{x.fillStyle=col;x.beginPath();x.moveTo(-1,-1);for(let X=-1;X<F.L+1;X+=.04)x.lineTo(X,y0+amp*Math.sin(X*k+ph)+amp*.5*Math.sin(X*k*2.3+ph*2)+X*.02);x.lineTo(F.L+1,-1);x.closePath();x.fill();};x.side(()=>{const h=F.belt-F.lo;go(F.lo+h*.72,.045,mixc(x.c2,'#ffffff',.45),.4,2.3);go(F.lo+h*.54,.05,x.c2,1.7,2.0);go(F.lo+h*.34,.045,mixc(x.c2,'#04121c',.5),3.1,2.6);x.fillStyle=mixc(x.c2,'#ffd27a',.75);x.beginPath();x.arc(F.mid+.45,F.lo+h*.80,h*.17,0,Math.PI);x.fill();});},
};
const y0=F=>F.lo+.10;
let word=()=>{};
export function liveryOf(id,kind,c2,c1){const F=facts(id),s=F.s,W=2048,R=682,N=R*3,pad=.12,Lm=F.L+pad*2,H=Math.max(1.5,F.H+.06),T=Math.max(2.3,F.W+.12),c=document.createElement('canvas');c.width=W;c.height=N;const x=c.getContext('2d');
  F.lo=Math.max(.16,s.sill?sillY(s,F.D):.25);F.fa=F.z1-(F.ax[0][1]-F.ax[0][2]*1.18)/1000;F.ra=F.z1-(F.ax[1][1]+F.ax[1][2]*1.18)/1000;F.mid=(F.fa+F.ra)/2;F.tail=.14;
  Object.assign(x,{c1,c2,pin:mixc(c2,'#c9ccd0',.7)});
  // canvas rows from the top: left side, right side (mirrored), looking down; y is flipped so up is up
  const sideM=[()=>x.setTransform(W/Lm,0,0,-R/H,W*pad/Lm,R),()=>x.setTransform(-W/Lm,0,0,-R/H,W-W*pad/Lm,2*R)],clip=(i,f)=>{x.save();x.setTransform(1,0,0,1,0,0);x.beginPath();x.rect(0,i*R,W,R);x.clip();f();x.restore();};
  x.side=(f,words)=>{const col=x.fillStyle;for(let i=0;i<2;i++)clip(i,()=>{sideM[i]();x.fillStyle=col;f();if(words){x.flip=i;words();}});};
  x.top=f=>{const col=x.fillStyle;clip(2,()=>{x.setTransform(W/Lm,0,0,-R/T,W*pad/Lm,2.5*R);x.fillStyle=col;f();});};x.topw=x.top;x.raw=f=>{x.save();x.setTransform(1,0,0,1,0,0);f(x);x.restore();};
  // letters the right way round whichever row they are on
  word=(x,t,X,Y,h,col,bold,nose)=>{x.save();x.translate(X,Y);if(nose)x.transform(0,1,-1,0,0,0);else if(x.flip===undefined||x.getTransform().a>0)x.scale(1,-1);else x.scale(-1,-1);x.fillStyle=col;x.font=`${bold?900:800} 100px "Arial Narrow",Arial,sans-serif`;x.textAlign='center';x.textBaseline='middle';x.scale(h/100,h/100);x.fillText(t,0,4);x.restore();};
  x.fillStyle=c2;(DRAW[kind]||DRAW.twin)(x,F);
  const tex=new THREE.CanvasTexture(c);tex.colorSpace=THREE.NoColorSpace;tex.anisotropy=8;tex.wrapS=tex.wrapT=THREE.ClampToEdgeWrapping;tex.premultiplyAlpha=true;tex.name='livery';
  return {tex,box:new THREE.Vector4(F.z1+pad,Lm,H,T),fin:kind==='weave'?[.34,.25]:kind==='bonnet'?[.42,.1]:null};}

// ---- the seats: leather in another colour, quilted, suede, cloth or carbon, the thread in its own colour. The same metres, so the pattern runs true over every cushion
const HIDE=`varying vec3 vMp;varying vec3 vMn;uniform vec3 uStc;uniform vec2 uHide;uniform vec4 uGone;uniform vec4 uDye;uniform vec4 uWhl;
float mdSt;`+NOISE+`
float mdLine(float d,float w,float f){return 1.-smoothstep(w,w+f,d);}`;
export function coverable(m,U){if(m.userData.cover)return;m.userData.cover=true;chain(m,'cover',U,0,s=>{s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\n'+HIDE).replace('#include <color_fragment>',`if(uGone.w>.5&&vMp.z>uGone.z)discard;
#include <color_fragment>
  mdSt=0.;bool own=distance(vMp,uWhl.xyz)>uWhl.w;if(own&&uDye.w>.5){float l=dot(diffuseColor.rgb,vec3(.3,.59,.11));diffuseColor.rgb=uDye.rgb*(.82+.18*smoothstep(0.,.12,l));}if(own){vec3 n=abs(vMn);vec2 p=n.x>max(n.y,n.z)?vMp.zy:n.y>n.z?vMp.xz:vMp.xy;float f=length(fwidth(p))*.9,k=uHide.x;
   if(k>.5&&k<1.5){vec2 q=mat2(.7071,-.7071,.7071,.7071)*p/.062,e=abs(fract(q)-.5);float d=min(.5-e.x,.5-e.y);mdSt=mdLine(d*.062,.0011,f*.6)*step(.22,fract((q.x+q.y)*6.));diffuseColor.rgb*=mix(.62,1.05,smoothstep(0.,.30,d));}
   else if(k>1.5&&k<2.5)diffuseColor.rgb*=.80+.40*mdV(vMp*620.)*(1.-smoothstep(.001,.004,f))+.10*mdV(vMp*9.);
   else if(k>2.5&&k<3.5){vec2 q=p/.0032;float w=step(.5,fract((floor(q.x)+floor(q.y))*.5));diffuseColor.rgb*=mix(1.,.72+.5*w,1.-smoothstep(.001,.004,f));}
   else if(k>3.5){vec2 q=floor(p/.006);float w=step(1.5,mod(q.x+q.y,4.));diffuseColor.rgb=mix(diffuseColor.rgb*.35,mix(vec3(.012),vec3(.06),w),mix(.9,.4,smoothstep(.002,.009,f)));}
   if(uHide.y>.5&&k<.5||uHide.y>.5&&k>1.5){float g=abs(fract(p.x/.155)-.5)*.155;mdSt=max(mdSt,mdLine(abs(g-.071),.0011,f)*step(.25,fract(p.y*130.)));}
   diffuseColor.rgb=mix(diffuseColor.rgb,uStc,mdSt);}`).replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\n  if(own)roughnessFactor=uHide.x>1.5&&uHide.x<3.5?.96:uHide.x>3.5?.30:roughnessFactor;');},{uMoff:{value:new THREE.Vector3()}});}
export const coverUniforms=()=>({uStc:{value:new THREE.Color('#e8e8e6')},uHide:{value:new THREE.Vector2()},uGone:{value:new THREE.Vector4()},uDye:{value:new THREE.Vector4()},uWhl:{value:new THREE.Vector4(0,-9,0,0)}});
export const HIDES={quilt:1,suede:2,cloth:3,carbon:4};

// ---- licence plates: our own states, his own words
export function plateTex(style,words,id){const c=document.createElement('canvas');c.width=512;c.height=256;const x=c.getContext('2d'),P={emp:['#f3efe2','#141416','#8a6a1f'],palm:['#f6f2e8','#0f5a4c','#e8743b'],night:['#10131f','#e9d9a2','#9b7bff'],black:['#0e0f10','#eab53a','#eab53a'],yellow:['#efb81f','#15161a','#15161a'],sky:['#cfe2f2','#16315e','#b7282c'],desert:['#ecd3a6','#6a2a14','#c65a2a'],white:['#f2f3f3','#1a2340','#1a2340']}[style]||['#f3efe2','#141416','#8a6a1f'];
  const g=x.createLinearGradient(0,0,0,256);g.addColorStop(0,P[0]);g.addColorStop(1,style==='night'?'#2a2350':style==='palm'?'#fbd9b2':style==='desert'?'#e6b27a':style==='sky'?'#f4f7f9':P[0]);x.fillStyle=g;x.fillRect(0,0,512,256);
  x.globalAlpha=.5;x.fillStyle=P[2];if(style==='palm')for(const [a,k] of [[78,1],[436,-1]]){x.save();x.translate(a,232);x.scale(k,1);x.fillRect(-4,-92,8,92);for(let i=0;i<7;i++){x.save();x.translate(0,-92);x.rotate(-2.9+i*.45);x.beginPath();x.ellipse(30,0,32,6,.2,0,6.3);x.fill();x.restore();}x.restore();}
  if(style==='desert'){x.beginPath();x.moveTo(0,206);for(const [a,b] of [[70,150],[120,150],[150,196],[250,206],[320,166],[400,160],[430,200],[512,190]])x.lineTo(a,b);x.lineTo(512,256);x.lineTo(0,256);x.fill();}
  if(style==='night')for(let i=0;i<40;i++){x.beginPath();x.arc((i*97)%512,(i*53)%150,1+(i%3)*.7,0,6.3);x.fill();}
  if(style==='emp'){x.globalAlpha=.16;x.save();x.translate(256,150);x.scale(150,-150);x.beginPath();[[-.5,-.3],[-.62,.34],[-.28,.06],[0,.5],[.28,.06],[.62,.34],[.5,-.3]].forEach((q,i)=>i?x.lineTo(...q):x.moveTo(...q));x.fill();x.restore();}
  if(style==='sky'){x.globalAlpha=.8;x.save();x.translate(60,46);x.beginPath();for(let i=0;i<10;i++){const a=i*Math.PI/5-Math.PI/2,r=i%2?9:23;x.lineTo(Math.cos(a)*r,Math.sin(a)*r);}x.fill();x.restore();}
  x.globalAlpha=1;x.textAlign='center';x.textBaseline='middle';x.fillStyle=P[2];x.font='800 34px Georgia,serif';x.fillText({emp:'EMPIRE CITY',palm:'PALM COAST',night:'CITY OF LIGHTS',black:'EMPIRE',yellow:'EMPIRE CITY',sky:'OPEN SKIES',desert:'RED MESA',white:'EMPIRE CITY'}[style]||'EMPIRE CITY',256,37);
  let t=words;if(!t){let h=7;for(const q of String(id))h=h*31+q.charCodeAt(0)>>>0;const L='ABCDEFGHJKLMNPRSTUVWXYZ';t=L[h%23]+L[(h>>5)%23]+L[(h>>9)%23]+' '+String(1000+(h>>>7)%9000);}
  x.font='800 132px "Arial Narrow","Roboto Condensed",Arial,sans-serif';const w=x.measureText(t).width,k=Math.min(1.05,440/w);x.save();x.translate(256,142);x.scale(k,1.08);x.fillStyle='rgba(0,0,0,.28)';x.fillText(t,2.5,6);x.fillStyle='rgba(255,255,255,.35)';x.fillText(t,-2,1);x.fillStyle=P[1];x.fillText(t,0,4);x.restore();
  x.fillStyle=P[2];x.font='600 20px Georgia,serif';x.fillText({emp:'THE CROWN STATE',palm:'SUN ALL YEAR',night:'NEVER SLEEPS',desert:'LAND OF RED ROCK',sky:'RIDE FREE'}[style]||'',256,234);
  x.strokeStyle=P[1];x.lineWidth=5;x.beginPath();x.roundRect(8,8,496,240,20);x.stroke();for(const a of [104,408])for(const b of [20,236]){x.fillStyle='#777b80';x.beginPath();x.arc(a,b,7,0,6.3);x.fill();x.fillStyle='#33363a';x.fillRect(a-5,b-1,10,2);}
  const T=new THREE.CanvasTexture(c);T.colorSpace=THREE.SRGBColorSpace;T.anisotropy=8;return T;}
