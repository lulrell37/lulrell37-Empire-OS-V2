// The Batcave (2026-12-24, replaces the box walls and block furniture): what stands where in the cavern, and what moves in it.
// The stone is one carved shell (tools/interiors/cave_rock.py, with its own light baked in and its walking map in caveNav.js); the rest is
// tools/interiors/cave_in.py and the car tools/vehicles/nightcar.py. Plan numbers are u east, v south, metres from the middle of the cave.
import * as THREE from 'three';
import {place} from './estateProps.js';import {cv,CT,rng} from './util.js';import {CAVE_W,CAVE_H,CAVE_CELL,CAVE_ORG,caveOpen} from './caveNav.js';import {GT,BLOCKS,ROGUES} from './gothamPlan.js';
const PI=Math.PI,E=PI/2,hyp=Math.hypot;
export const MID={u:356,v:-78};                          // the plan's middle, in the old builder's numbers (places_a.js CAVE, moved by WAYNE_SHIFT)
export const LIFT={pad:[-22.5,24.6],go:[-22.5,21.6],spawn:[-22.5,19.4]},CONSOLE={at:[0,-16.4],go:[0,-13.3],bat:[2.0,-13.9]},CAR=[14.5,5];
const CHASM=[[25.5,-25.5,5.2],[27,-15,6.6],[26.5,-4,5.6],[30,5,3.6]],SHELF=[14.5,5,6.4],WATER=-6.6;   // the same numbers as cave_rock.py
export const edge=(u,v)=>{let d=1e3;for(let k=0;k<3;k++){const [a,b,r]=CHASM[k],[c,e,s]=CHASM[k+1],x=c-a,y=e-b,t=Math.max(0,Math.min(1,((u-a)*x+(v-b)*y)/(x*x+y*y)));d=Math.min(d,hyp(u-a-x*t,v-b-y*t)-(r+(s-r)*t));}return Math.max(d,SHELF[2]-hyp(u-SHELF[0],v-SHELF[1]));};
// the family's suits, his in the middle; each case looks at the middle of the bay
export const CASES=['batwoman','batgirl','nightwing','batman','robin','huntress','selina'].map((id,i)=>{const v=-15.4+i*3.5,k=i-3;return {id,u:-28.3+k*k*.10,v,yaw:E+k*.085};});
// the rail follows the drop down its west side: walk the line .75 m out from the edge, a length every 2.4 m
export const RAILS=(()=>{const o=[];let u=17,v=-26.6;while(edge(u,v)>.75&&u<30)u+=.05;const step=(u,v,d)=>{const e=.05,gx=(edge(u+e,v)-edge(u-e,v))/(2*e),gz=(edge(u,v+e)-edge(u,v-e))/(2*e),g=hyp(gx,gz)||1;return [u-gz/g*d*-1,v+gx/g*d*-1,gx/g,gz/g];};
  let sgn=1;{const a=step(u,v,.2);if(a[1]<v)sgn=-1;}
  for(let n=0;n<40&&u<30.5;n++){const p=[u,v];for(let k=0;k<12;k++){const a=step(u,v,.2*sgn);u=a[0];v=a[1];const c=edge(u,v)-.75,b=step(u,v,0);u-=b[2]*c;v-=b[3]*c;}const m=[(p[0]+u)/2,(p[1]+v)/2];o.push([m[0],m[1],Math.atan2(-(v-p[1]),u-p[0])]);}return o;})();
// [catalog key, u, v, yaw, what it takes of the floor (half width, half depth) or 0, height off the floor]
export const PIECES=[
  ['bcConsole',CONSOLE.at[0],CONSOLE.at[1],0,0],['bcScreens',0,-22.6,0,0],['bcChair',.1,-14.5,PI+.22,[.35,.35]],
  ['bcTurn',CAR[0],CAR[1],0,0],['bcCar',CAR[0],CAR[1],.62,0,.05],['bcLift',-22.5,25.6,PI,0],
  ...CASES.map(c=>['bcCase',c.u,c.v,c.yaw,[.8,.8]]),
  ['bcBench',3.4,24.2,PI,[1.6,.5]],['bcEngine',9.4,20.4,2.2,[.95,.95]],['bcWork',7.0,22.0,2.6,[.4,.4]],['toolchest',.6,24.3,PI,[.5,.4]],
  ['bcMats',-13.6,9.4,0,0],['bcBag',-13.6,12.9,PI,0],['bcStaves',-28.6,12.2,E,[.3,1]],['wmDummy',-19.2,7.2,2.2,[.4,.4]],
  ['bcMed',10.6,-17.6,-.5,[1.15,1.15]],['bcLab',-11.2,-20.4,.42,[1.3,.65]],['bcGen',-20.5,-22.4,.35,[1.6,.8]],
  ['bcClockface',21.4,24.6,PI+.35,[2.1,.6]],['bcFrost',17.4,24.9,PI,[.45,.45]],['bcJack',14.9,23.0,PI+.5,[.5,.5]],['bcScythe',24.6,21.3,-E-.5,[.4,.4]]];
// what blocks walking besides the stone: posts and curves that aren't one box
const ROUND=[[CAR[0],CAR[1],3.2]];
export const WC={x0:-14.4,z0:18.4,x1:-7.4,z1:24.6};      // the washroom, against the south wall (amenities.js fits it out)
export const USE=[   // [what, name, u, v, stand u, stand v, half w, half d, height]
  ['bccomp','The great computer',0,-16.2,...CONSOLE.go,3.2,1.0,1.4],['bcsuit','The suits',CASES[3].u,CASES[3].v,CASES[3].u+1.9,CASES[3].v,.8,8.4,2.6],['bccar','The car',CAR[0],CAR[1],10.2,2.2,2.2,2.2,1.6],['bcbench','The workbench',3.4,24.2,3.4,22.8,1.5,.5,2.2],
  ['bcbag','The heavy bag',-12.9,12.9,-12.9,11.6,.3,.3,2.1],['bcrings','The rings',-14.5,12.9,-14.5,11.6,.5,.3,2.4],['bcstaff','The staves',-28.6,12.2,-27.2,12.2,.4,1,2],['bcmed','The table where he gets stitched up',10.6,-17.6,8.8,-16.0,1.1,1.1,1.4],['bclab','The chemist’s bench',-11.2,-20.4,-10.4,-18.6,1.2,.6,1.5],
  ['bctroph','The stopped clock',21.4,24.6,20.4,21.6,2,.6,4],['bcwater','The black water',20.6,-9.4,18.9,-9.4,.5,2.4,1.1]];
// where whoever has come back to be patched up and catch their breath stands (caveSuits.js): by the table, on the mats, by the bench
export const RESTERS=[[8.2,-14.8,2.3],[-10.2,8.0,-1.9],[1.4,21.2,.5]];
export function layCave(nav){for(let j=0;j<CAVE_H;j++)for(let i=0;i<CAVE_W;i++)if(!caveOpen(i,j)){const x=nav.x0+(i+.5)*CAVE_CELL,z=nav.z0+(j+.5)*CAVE_CELL;nav.block(x-.02,z-.02,x+.02,z+.02,0);}
  const b=(u0,v0,u1,v1)=>nav.block(MID.u+u0,MID.v+v0,MID.u+u1,MID.v+v1,0);
  for(const [,u,v,yaw,h] of PIECES)if(h){const c=Math.abs(Math.cos(yaw)),s=Math.abs(Math.sin(yaw)),w=h[0]*c+h[1]*s,d=h[0]*s+h[1]*c;b(u-w,v-d,u+w,v+d);}
  for(const [u,v,r] of ROUND)for(let a=-r;a<=r;a+=.5)for(let c=-r;c<=r;c+=.5)if(hyp(a,c)<r)b(u+a-.02,v+c-.02,u+a+.02,v+c+.02);
  for(const [u,v,yaw] of RAILS)for(let k=-1.2;k<=1.2;k+=.3){const x=u+Math.cos(yaw)*k,z=v-Math.sin(yaw)*k;b(x-.05,z-.05,x+.05,z+.05);}
  // the desk's five leaves (radius 5.4 about a point south of it), the screens' masts, the lift's cage, the gantry's feet
  for(let a=-.78;a<=.78;a+=.05)for(const r of [5.1,5.6])b(Math.sin(a)*r-.1,-11.35-Math.cos(a)*r-.1,Math.sin(a)*r+.1,-11.35-Math.cos(a)*r+.1);
  b(-7.6,-23.6,7.6,-21.2);b(-24.4,24.0,-20.6,28.4);for(const s of [-1,1])b(-13.6+s*1.9-.2,12.2,-13.6+s*1.9+.2,13.6);b(-13.2,12.6,-12.5,13.3);}

// ------------------------------------------------------------------------------------------------ what is on the screens
const INK='#8fe3ff',DIM='rgba(110,190,225,.34)',bg=(g,w,h)=>{g.fillStyle='#03090f';g.fillRect(0,0,w,h);const k=g.createRadialGradient(w/2,h/2,h*.1,w/2,h/2,w*.62);k.addColorStop(0,'rgba(24,80,110,.38)');k.addColorStop(1,'rgba(0,0,0,0)');g.fillStyle=k;g.fillRect(0,0,w,h);};
const T=(g,s,x,y,z=16,c=INK,f='600')=>{g.fillStyle=c;g.font=`${f} ${z}px ui-monospace,Menlo,monospace`;g.fillText(s,x,y);};
// the city as it stands tonight: streets, water, who runs what, and every call that is open
function mapPic(g,w,h,t,C){bg(g,w,h);const [x0,z0,x1,z1]=GT.box,k=Math.min((w-30)/(x1-x0),(h-64)/(z1-z0)),ox=(w-(x1-x0)*k)/2,oy=48,X=x=>ox+(x-x0)*k,Y=z=>oy+(z-z0)*k;
  g.fillStyle='rgba(20,70,110,.35)';g.fillRect(X(x0),Y(z0),(GT.quay-x0)*k,(z1-z0)*k);g.strokeStyle='rgba(80,170,220,.25)';g.lineWidth=1;for(let i=0;i<16;i++){const y=Y(z0)+i*((z1-z0)*k)/16+Math.sin(t*.6+i)*2;g.beginPath();g.moveTo(X(x0),y);g.lineTo(X(GT.quay),y+3);g.stroke();}
  for(const b of BLOCKS){const [a,c,d,e]=b.kerb;g.fillStyle='rgba(60,130,165,.30)';g.fillRect(X(a),Y(c),(d-a)*k,(e-c)*k);g.strokeStyle=DIM;g.strokeRect(X(a),Y(c),(d-a)*k,(e-c)*k);}
  for(const r of ROGUES){const x=X(r.x),y=Y(r.z),st=C&&C.rec&&C.rec.rogues&&C.rec.rogues[r.id],plan=st?Math.min(1,st.plan||0):0,held=C&&C.free?!C.free(r.id):false;g.strokeStyle=held?'rgba(150,170,180,.6)':'#ffb43c';g.lineWidth=2;g.beginPath();g.arc(x,y,7,0,7);g.stroke();if(!held){g.beginPath();g.arc(x,y,11,-E,-E+plan*2*PI);g.stroke();}T(g,held?r.name+' · in Blackmere':r.name,Math.min(x+15,w-150),y+4,11,held?'#8a98a2':'#ffce7a');}
  const L=C?C.calls.filter(c=>c.st==='on'):[];for(const c of L){const x=X(c.x),y=Y(c.z),p=(t*.9+c.id*.37)%1;g.strokeStyle=`rgba(255,70,60,${1-p})`;g.lineWidth=2.5;g.beginPath();g.arc(x,y,4+p*20,0,7);g.stroke();g.fillStyle='#ff4a3c';g.beginPath();g.arc(x,y,4,0,7);g.fill();}
  for(const f of (C&&C.fam)||[]){g.fillStyle='#7dffb0';g.beginPath();g.moveTo(X(f.x),Y(f.z)-6);g.lineTo(X(f.x)+5,Y(f.z)+4);g.lineTo(X(f.x)-5,Y(f.z)+4);g.fill();T(g,f.name.toUpperCase(),X(f.x)+8,Y(f.z)+3,10,'#a9ffcf');}
  T(g,'GOTHAM · TONIGHT',18,30,21);T(g,L.length?`${L.length} OPEN ${L.length===1?'CALL':'CALLS'}`:'THE SCANNER IS QUIET',w-240,30,16,L.length?'#ff8a7c':INK);}
function callsPic(g,w,h,t,C){bg(g,w,h);T(g,'POLICE SCANNER',18,34,22);const L=C?C.calls.slice(-7).reverse():[];if(!L.length)T(g,'nothing on the air',18,80,17,'#6f93a5');L.forEach((c,i)=>{const y=76+i*46,on=c.st==='on';g.fillStyle=on?'rgba(255,70,60,.14)':'rgba(110,190,225,.08)';g.fillRect(12,y-22,w-24,40);T(g,(on?'● ':'✓ ')+c.where,22,y-4,15,on?'#ff9a8e':'#8fe3c0');T(g,String(c.say||'').slice(0,58),22,y+13,12,'#a9c7d6','500');});
  const y=h-34;g.strokeStyle=INK;g.lineWidth=2;g.beginPath();for(let x=16;x<w-16;x+=4){const a=L.some(c=>c.st==='on')?13:3;g.lineTo(x,y+Math.sin(x*.21+t*9)*a*Math.sin(x*.031+t*2)*Math.sin(x*.7));}g.stroke();}
function famPic(g,w,h,t,C){bg(g,w,h);T(g,'THE FAMILY',18,34,22);((C&&C.fam)||[]).slice(0,8).forEach((f,i)=>{const y=72+i*36,st={watch:'on a roof, watching',go:'on the way',fight:'in it now',rest:'patched up, resting'}[f.st]||(f.call?'on a call':'out');T(g,f.name,22,y,17,'#d7f3ff');T(g,st,170,y,14,f.call?'#ffce7a':'#7fb3c8','500');g.strokeStyle=f.call?'#ffce7a':'#59e0a0';g.lineWidth=1.6;g.beginPath();for(let x=0;x<130;x+=2){const p=(x+t*40+i*31)%46;g.lineTo(w-150+x,y-5-(p<4?p*4:p<8?(8-p)*4-6:0));}g.stroke();});}
function facePic(r,seedN){return (g,w,h,t,C)=>{bg(g,w,h);const R=rng(seedN);T(g,r.name.toUpperCase(),18,34,20,'#ffce7a');T(g,'at '+r.at,18,56,13,'#a9c7d6','500');const cx=w*.27,cy=h*.60;g.strokeStyle=INK;g.lineWidth=1.3;   // a wire head turning
    for(let i=0;i<9;i++){const a=t*.4+i*PI/9,q=Math.cos(a);g.beginPath();for(let j=0;j<=16;j++){const p=j/16*PI,rr=Math.sin(p)*(p>1.7?1-(p-1.7)*.22:1);g.lineTo(cx+q*rr*h*.21,cy-Math.cos(p)*h*.29);}g.stroke();}for(let j=1;j<7;j++){const p=j/7*PI,rr=Math.sin(p)*(p>1.7?1-(p-1.7)*.22:1);g.beginPath();g.ellipse(cx,cy-Math.cos(p)*h*.29,rr*h*.21,rr*h*.045,0,0,7);g.stroke();}
    const st=C&&C.rec&&C.rec.rogues&&C.rec.rogues[r.id],pl=st?Math.min(1,st.plan||0):R();['REACH','NERVE','CREW','PLAN'].forEach((s,i)=>{const y=98+i*30,v=i===3?pl:.35+R()*.6;T(g,s,w*.52,y,12,'#7fb3c8');g.fillStyle='rgba(110,190,225,.18)';g.fillRect(w*.52,y+6,w*.42,7);g.fillStyle=i===3?'#ffb43c':INK;g.fillRect(w*.52,y+6,w*.42*v,7);});};}
function tracePic(g,w,h,t){bg(g,w,h);T(g,'COMPOUND 4 · UNKNOWN',18,32,18);const R=rng(41);g.strokeStyle='#59e0a0';g.lineWidth=2;g.beginPath();for(let x=16;x<w-16;x+=2){let y=0;const R2=rng(7);for(let k=0;k<9;k++){const c=R2()*w,a=R2();y+=a*a*(h*.55)*Math.exp(-((x-c)**2)/(18+a*60));}g.lineTo(x,h-28-y);}g.stroke();const s=(t*60)%(w-32);g.fillStyle='rgba(89,224,160,.18)';g.fillRect(16+s,44,3,h-70);for(let i=0;i<6;i++)T(g,(40+R()*300|0)+'',30+i*w/6.4,h-10,11,'#7fb3c8');}
function camPic(g,w,h,t){bg(g,w,h);const y0=h*.52;g.fillStyle='#0a1822';g.fillRect(0,0,w,h);const R=rng(19);for(let i=0;i<16;i++){const x=i*w/16,b=h*(.25+R()*.4);g.fillStyle=`rgb(${8+R()*10|0},${22+R()*12|0},${32+R()*14|0})`;g.fillRect(x,h-b,w/16+1,b);for(let k=0;k<14;k++)if(R()<.4){g.fillStyle='rgba(255,208,130,.7)';g.fillRect(x+3+R()*(w/16-8),h-b+5+R()*b*.9,3,4);}}
  g.strokeStyle='rgba(170,215,235,.28)';g.lineWidth=1;const Q=rng(3);for(let i=0;i<70;i++){const x=Q()*w,y=((Q()+t*(1.2+Q()*.5))%1)*h;g.beginPath();g.moveTo(x,y);g.lineTo(x-3,y+13);g.stroke();}g.fillStyle=`rgba(255,40,30,${.5+.5*Math.sin(t*3)})`;g.beginPath();g.arc(w-26,24,6,0,7);g.fill();T(g,'ROOF CAM · CITY HALL',18,30,15);}
// x, y, z, w, h, turn in tools/interiors/cave_in.py SCREENS (its y goes away from the room)
const SCREENS=[[0,0,3.55,4.6,2.5,0],[-4.15,-.62,3.35,2.9,1.75,17],[4.15,-.62,3.35,2.9,1.75,-17],[-2.75,.10,5.55,2.3,1.25,9],[2.75,.10,5.55,2.3,1.25,-9],[0,.22,5.75,2.5,1.35,0],[-6.7,-1.75,3.1,1.7,1.15,30],[6.7,-1.75,3.1,1.7,1.15,-30]];
function screens(root){const by=id=>ROGUES.find(r=>r.id===id)||ROGUES[0],PIC=[mapPic,callsPic,famPic,facePic(by('jack'),3),facePic(by('fear'),8),camPic,tracePic,facePic(by('cold'),5)],o=[];
  SCREENS.forEach(([x,y,z,w,h,t],i)=>{const W=i?512:1024,[c,g]=cv(W,Math.round(W*h/w)),tx=CT(c,1),m=new THREE.Mesh(new THREE.PlaneGeometry(w,h),new THREE.MeshBasicMaterial({map:tx,toneMapped:false}));m.material.color.setScalar(.92);const a=t*PI/180,p=new THREE.Group();p.position.set(x,z,-y);p.rotation.y=a;p.rotation.order='YXZ';p.rotation.x=z>5?.07:0;m.position.z=.0355;p.add(m);root.add(p);o.push({c,g,tx,p:PIC[i],every:i?1.1:.5,left:i*.13});});return o;}

// ------------------------------------------------------------------------------------------------ water, bats
const NOISE=`float h2(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}float n2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}`;
function fall(){   // the water coming down the cleft: a bowed sheet, streaks running down it, torn at the edges
  const g=new THREE.PlaneGeometry(5.4,1,18,30),p=g.attributes.position;for(let i=0;i<p.count;i++){const u=p.getX(i)/2.7,q=.5-p.getY(i),y=15.5-q*(15.5-WATER);p.setXYZ(i,p.getX(i)*(.62+.38*q),y,(1-u*u)*.7+Math.pow(q,.6)*2.6);}g.computeVertexNormals();
  return new THREE.Mesh(g,new THREE.ShaderMaterial({transparent:true,depthWrite:false,side:THREE.DoubleSide,uniforms:{t:{value:0}},vertexShader:'varying vec2 w;void main(){w=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:`varying vec2 w;uniform float t;${NOISE}void main(){float y=pow(1.-w.y,.7)*9.;float a=n2(vec2(w.x*26.,y*1.3-t*3.1)),b=n2(vec2(w.x*60.+9.,y*2.6-t*4.6)),c=n2(vec2(w.x*7.,y*.5-t*1.6));float s=a*.5+b*.3+c*.45;float e=smoothstep(0.,.22,w.x+.10*(c-.5))*smoothstep(1.,.78,w.x+.10*(b-.5));float k=smoothstep(.38,.95,s)*e*(.55+.45*smoothstep(1.,.86,w.y));gl_FragColor=vec4(mix(vec3(.10,.24,.33),vec3(.72,.90,.98),smoothstep(.5,1.05,s)),k*.88);}`}));}
function pool(){   // the black water at the bottom: slow rings from the fall, a cold shine
  const g=new THREE.PlaneGeometry(22,42);g.rotateX(-E);return new THREE.Mesh(g,new THREE.ShaderMaterial({transparent:true,uniforms:{t:{value:0},f:{value:new THREE.Vector2()}},vertexShader:'varying vec3 p;varying vec3 e;void main(){vec4 q=modelMatrix*vec4(position,1.);p=q.xyz;e=cameraPosition-q.xyz;gl_Position=projectionMatrix*viewMatrix*q;}',
    fragmentShader:`varying vec3 p;varying vec3 e;uniform float t;uniform vec2 f;${NOISE}void main(){vec2 q=p.xz;float d=length(q-f);float r=sin(d*3.1-t*5.)*exp(-d*.12)*.30;vec2 g=vec2(n2(q*1.4+t*.5)-n2(q*1.4+vec2(.35,0.)+t*.5),n2(q*1.4+t*.5)-n2(q*1.4+vec2(0.,.35)+t*.5))*.8+normalize(q-f+.001)*r*.35;vec3 n=normalize(vec3(g.x,1.,g.y)),v=normalize(e);float k=pow(1.-max(dot(n,v),0.),4.);vec3 h=normalize(v+normalize(vec3(-.5,.6,-.55)));float s=pow(max(dot(n,h),0.),90.);float m=smoothstep(4.6,1.2,d)*(.35+.65*n2(q*3.-t*1.8));gl_FragColor=vec4(vec3(.004,.014,.022)+vec3(.05,.16,.22)*k+vec3(.5,.8,1.)*s*.9+vec3(.55,.74,.82)*m*.75,.97);}`}));}
function mist(){const [c,g]=cv(64,64),r=g.createRadialGradient(32,32,1,32,32,31);r.addColorStop(0,'rgba(255,255,255,.55)');r.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=r;g.fillRect(0,0,64,64);const G=new THREE.Group(),L=[];for(let i=0;i<12;i++){const s=new THREE.Sprite(new THREE.SpriteMaterial({map:CT(c,1),color:0x9cc4d6,transparent:true,depthWrite:false,opacity:0}));G.add(s);L.push([s,i/12,(i*7%12)/12]);}return {G,step(t){for(const [s,a,b] of L){const k=(t*.09+a)%1;s.position.set((b-.5)*5+Math.sin(t*.3+a*9)*.4,k*4.6,(a*5%1-.3)*3);s.scale.setScalar(2.2+k*3.4);s.material.opacity=.20*Math.sin(k*PI);}}};}
// a bat: a small body, two webbed wings with their fingers and scallops; the wings beat in the shader
function batGeo(){const P=[],I=[],tri=(...q)=>{const k=P.length/3;for(const v of q)P.push(...v);I.push(k,k+1,k+2);};
  for(const s of [-1,1]){const sh=[s*.05,.01,.06],el=[s*.20,.05,.13],wr=[s*.34,.04,.18],tip=[s*.66,0,.02],f=[[s*.52,-.01,-.13],[s*.36,-.015,-.16],[s*.20,-.02,-.13]],hip=[s*.03,0,-.12],mid=(a,b)=>[(a[0]+b[0])/2,(a[1]+b[1])/2+.012,(a[2]+b[2])/2+.055];
    tri(sh,el,hip);tri(el,mid(f[2],hip),hip);tri(el,f[2],mid(f[2],hip));tri(el,wr,f[2]);tri(wr,mid(f[1],f[2]),f[2]);tri(wr,f[1],mid(f[1],f[2]));tri(wr,mid(f[0],f[1]),f[1]);tri(wr,f[0],mid(f[0],f[1]));tri(wr,mid(tip,f[0]),f[0]);tri(wr,tip,mid(tip,f[0]));}
  const n=8,ring=[[.13,.004],[.10,.032],[.04,.045],[-.06,.040],[-.14,.004]];for(let a=0;a<ring.length-1;a++)for(let k=0;k<n;k++){const p=(r,j)=>[Math.cos(j/n*2*PI)*r[1],Math.sin(j/n*2*PI)*r[1]*.9,r[0]];tri(p(ring[a],k),p(ring[a+1],k),p(ring[a+1],k+1));tri(p(ring[a],k),p(ring[a+1],k+1),p(ring[a],k+1));}
  for(const s of [-1,1])tri([s*.010,.022,.10],[s*.034,.020,.095],[s*.030,.072,.09]);const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setIndex(I);g.computeVertexNormals();return g;}
function bats(n=22){const R=rng(77),m=new THREE.MeshLambertMaterial({color:0x17151a,emissive:0x07090d,side:THREE.DoubleSide}),u={value:0};m.onBeforeCompile=s=>{s.uniforms.t=u;s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nuniform float t;').replace('#include <begin_vertex>','#include <begin_vertex>\nfloat ph=float(gl_InstanceID)*1.7,fl=sin(t*17.+ph)*.95+.12,ax=abs(position.x);if(ax>.05){float q=ax-.05,a=fl*(.75+q*.9);transformed.x=sign(position.x)*(.05+q*cos(a));transformed.y+=q*sin(a);}else transformed.y-=fl*.022;');};
  const o=new THREE.InstancedMesh(batGeo(),m,n);o.frustumCulled=false;const L=[];for(let i=0;i<n;i++)L.push({r:7+R()*13,y:7.6+R()*4.4,a:R()*7,s:(.28+R()*.24)*(R()<.3?-1:1),cx:-3+(R()-.5)*8,cz:-1+(R()-.5)*8,q:.62+R()*.3,k:1.0+R()*.5});
  const M=new THREE.Matrix4(),q=new THREE.Quaternion(),e=new THREE.Euler(0,0,0,'YXZ'),p=new THREE.Vector3(),v=new THREE.Vector3(),at=(b,t)=>{const a=b.a+t*b.s;return p.set(b.cx+Math.cos(a)*b.r,b.y+Math.sin(t*.7+b.a*3)*1.1+Math.sin(t*2.3+b.a)*.25,b.cz+Math.sin(a)*b.r*b.q);};
  return {o,step(t){u.value=t;L.forEach((b,i)=>{at(b,t+.08);v.copy(p);at(b,t);e.set(-Math.atan2(v.y-p.y,.08*b.r*Math.abs(b.s)),Math.atan2(v.x-p.x,v.z-p.z),b.s*1.3);M.compose(p,q.setFromEuler(e),v.setScalar(b.k));o.setMatrixAt(i,M);});o.instanceMatrix.needsUpdate=true;}};}

// ------------------------------------------------------------------------------------------------ all of it
// c: {gCave, mkNav, anim, tags, sprite, mode()}; hooks.city() = the Gotham he plays in (gothamSim.js City), for the screens
export function buildCaveIn(c,CAVE,hooks){const nav=c.mkNav(CAVE.x0,CAVE.z0,CAVE_W,CAVE_H,CAVE_CELL),G=c.gCave,x=u=>MID.u+u,z=v=>MID.v+v;layCave(nav);
  const [a,b,d]=CAVE_ORG;place(G,'bcRock',x(-a),-b,z(-d),0).then(o=>{if(!o)return;const done=new Set();o.traverse(m=>{if(m.isMesh){m.castShadow=false;m.receiveShadow=false;m.userData.keepWhole=true;if(!done.has(m.material)){done.add(m.material);m.material.color.setScalar(2.3);m.material.envMapIntensity=.25;}}});});
  let S=null;for(const [k,u,v,yaw,,y=0] of PIECES){const p=place(G,k,x(u),y,z(v),yaw);if(k==='bcScreens')p.then(o=>{if(!o||S)return;const g=new THREE.Group();g.position.copy(o.children[0].position);o.add(g);S=screens(g);});}
  for(const [u,v,yaw] of RAILS)place(G,'bcRail',x(u),0,z(v),yaw);
  const F=fall(),W=pool(),mi=mist(),B=bats(),FX=[26,-29.6];F.position.set(x(FX[0]),0,z(FX[1]-1.6));W.position.set(x(27),WATER,z(-10));mi.G.position.set(x(FX[0]),WATER+.3,z(FX[1]+1.6));B.o.position.set(x(0),0,z(0));G.add(F,W,mi.G,B.o);
  const at=new THREE.Vector3();c.anim.push((dt,t)=>{if(!G.visible)return;F.material.uniforms.t.value=W.material.uniforms.t.value=t;W.getWorldPosition(at);W.material.uniforms.f.value.set(at.x-27+FX[0],at.z+10+FX[1]+1.4);mi.step(t);B.step(t);
    if(S){const C=hooks&&hooks.city?hooks.city():null;for(const s of S){s.left-=dt;if(s.left>0)continue;s.left=s.every;s.p(s.g,s.c.width,s.c.height,t,C);s.tx.needsUpdate=true;break;}}});
  const w=([u,v])=>({x:x(u),z:z(v)});
  return {nav,spawn:w(LIFT.spawn),pad:w(LIFT.pad),padGo:w(LIFT.go),computer:w(CONSOLE.go),bat:w(CONSOLE.bat),cases:CASES.map(k=>({id:k.id,x:x(k.u),z:z(k.v),yaw:k.yaw})),rest:RESTERS.map(([u,v,yaw])=>({x:x(u),z:z(v),yaw}))};}
