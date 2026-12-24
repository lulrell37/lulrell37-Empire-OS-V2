// How his powers look (rules: faithPowers.js): gold and white light, wind, and real-looking fire; nothing green, nothing drawn like a spell. Everything is made
// once and used again; nothing here decides anything. The horses and chariots are faithHost.js.
import * as THREE from 'three';
import {FAITH,HOST_R,WAY,LAST} from './faithPowers.js';import {Host} from './faithHost.js';
const V=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z),PI=Math.PI,cl=(v,a,b)=>v<a?a:v>b?b:v,GOLD=[1,.8,.42],WHITE=[1,.95,.82];
const NOISE='float h2(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}float n2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}float fb(vec2 p){return .55*n2(p)+.28*n2(p*2.1+7.)+.17*n2(p*4.3+3.);}';
const VS='varying vec2 vU;varying vec3 vN,vV,vP;void main(){vU=uv;vP=position;vec4 m=modelViewMatrix*vec4(position,1.);vN=normalize(normalMatrix*normal);vV=normalize(-m.xyz);gl_Position=projectionMatrix*m;}';
export class FaithFx{
  constructor(Q){this.Q=Q;this.uT={value:0};this.pool={};
    const add=o=>{o.visible=false;o.frustumCulled=false;o.userData.area=Q.area;o.userData.noMerge=true;Q.h.scene.add(o);return o;};this.addObj=add;
    const sh=(fs,o={})=>new THREE.ShaderMaterial({transparent:true,depthWrite:false,side:THREE.DoubleSide,blending:THREE.AdditiveBlending,uniforms:{uT:this.uT,uA:{value:0},uK:{value:0}},vertexShader:VS,fragmentShader:`uniform float uT,uA,uK;varying vec2 vU;varying vec3 vN,vV,vP;${NOISE}${fs}`,...o});
    const many=(k,n,geo,fs,o)=>{this.pool[k]=[];for(let i=0;i<n;i++)this.pool[k].push({m:add(new THREE.Mesh(geo,sh(fs,o))),t:0,T:1});};
    // the cut: a crescent of light, bright at its front edge, thinning to the points
    {const N=36,P=[],U=[],I=[];for(let i=0;i<=N;i++){const a=(i/N-.5)*2.5,w=.62*Math.cos(a*1.22);for(const j of [0,1]){const r=1.25-(j?Math.max(.02,w):0);P.push(Math.sin(a)*r,0,Math.cos(a)*r-.5);U.push(i/N,j);}if(i<N){const q=i*2;I.push(q,q+1,q+2,q+2,q+1,q+3);}}const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(U,2));g.setIndex(I);g.computeVertexNormals();
      many('cut',5,g,'void main(){float e=1.-vU.y,s=smoothstep(0.,.22,vU.x)*smoothstep(1.,.78,vU.x);float f=pow(e,2.2)+.35*e*fb(vec2(vU.x*9.,vU.y*3.-uT*6.));gl_FragColor=vec4(mix(vec3(1.,.66,.22),vec3(1.,.97,.88),pow(e,3.))*f*s*2.1,uA);}');}
    // the shield: a great curved shield of light standing before him, and a thin shell behind it
    many('shell',3,new THREE.SphereGeometry(1,40,26),'void main(){float f=pow(1.-abs(dot(vN,vV)),2.8);vec3 p=normalize(vP);float x=p.x,y=p.y;float c=max(smoothstep(.065,.03,abs(x))*smoothstep(.72,.66,abs(y+.02)),smoothstep(.055,.025,abs(y-.18))*smoothstep(.42,.37,abs(x)))*smoothstep(.1,.5,p.z);float w=fb(vec2(atan(p.x,p.z)*2.,p.y*3.-uT*.7));gl_FragColor=vec4(vec3(1.,.82,.46)*(f*(.55+.6*w)+uK*.6*(f+.25))+vec3(1.,.93,.72)*c*(.5+.25*sin(uT*2.4)),uA);}');
    // fire from heaven: a falling column, torn at its edges, white at the heart
    many('pillar',8,new THREE.CylinderGeometry(1.25,.75,1,28,12,true).translate(0,.5,0),'void main(){float f=abs(dot(vN,vV));float n=fb(vec2(vU.x*7.,vU.y*5.+uT*5.5)),m=fb(vec2(vU.x*15.+3.,vU.y*11.+uT*9.));float b=smoothstep(.18,.85,f*(.55+.75*n)+.25*m-.2*vU.y);vec3 c=mix(vec3(1.,.26,.04),vec3(1.,.72,.22),smoothstep(.2,.7,b));c=mix(c,vec3(1.,.96,.84),smoothstep(.80,1.05,b*f*1.2));gl_FragColor=vec4(c*b*.82*smoothstep(1.,.72,vU.y)*smoothstep(uK-.02,uK+.12,vU.y),uA);}');
    many('flame',8,new THREE.CylinderGeometry(1.15,1,1,30,8,true).translate(0,.5,0),'void main(){float n=fb(vec2(vU.x*13.,vU.y*2.2-uT*2.6)),m=n2(vec2(vU.x*29.,vU.y*4.-uT*4.4));float b=smoothstep(.12,.5,n*.9+m*.3-vU.y*.95);vec3 c=mix(vec3(.95,.2,.03),vec3(1.,.78,.3),b*(1.-vU.y));gl_FragColor=vec4(c*b*1.5,uA);}');
    // rings: where fire will fall; the shout going out; the light round his feet
    const ring=new THREE.RingGeometry(.01,1,72,1).rotateX(-PI/2),RO={polygonOffset:true,polygonOffsetFactor:-6,polygonOffsetUnits:-6};
    many('mark',10,ring,'void main(){float r=length(vP.xz);float e=smoothstep(.80,.95,r)*smoothstep(1.,.97,r),i=.16*r*r;gl_FragColor=vec4(vec3(1.,.76,.36)*(e+i),uA);}',RO);
    many('wave',4,ring,'void main(){float r=length(vP.xz);float a=atan(vP.x,vP.z);float e=smoothstep(.62,.96,r)*smoothstep(1.,.985,r);e*=.6+.7*fb(vec2(a*6.,r*5.-uT*2.));gl_FragColor=vec4(mix(vec3(1.,.7,.3),vec3(1.,.96,.86),e)*e*1.8,uA);}',RO);
    many('dome',2,new THREE.SphereGeometry(1,40,18,0,2*PI,0,PI/2),'void main(){float f=pow(1.-abs(dot(vN,vV)),3.2);gl_FragColor=vec4(vec3(1.,.88,.6)*f*.8,uA);}');
    // light from above
    many('beam',4,new THREE.CylinderGeometry(.5,1.05,1,32,1,true).translate(0,.5,0),'void main(){float f=pow(abs(dot(vN,vV)),1.7);float r=.65+.45*fb(vec2(vU.x*10.,uT*.35));gl_FragColor=vec4(mix(vec3(1.,.80,.46),vec3(1.,.93,.76),f)*f*r*.30*smoothstep(1.,.15,vU.y),uA);}');
    // the parted way: two standing walls of driven air and dust
    {const g=new THREE.PlaneGeometry(1,1,40,8).translate(.5,.5,0),p=g.attributes.position;for(let i=0;i<p.count;i++){const x=p.getX(i),y=p.getY(i);p.setZ(i,Math.sin(x*9)*.05+y*y*.5);}g.computeVertexNormals();
      many('wind',2,g,'void main(){float n=fb(vec2(vU.x*5.-uT*3.2,vU.y*13.+sin(vU.x*8.)*.6)),m=fb(vec2(vU.x*16.-uT*7.,vU.y*30.));float b=(.16+smoothstep(.34,.80,n+.28*m))*smoothstep(1.,.45,vU.y)*smoothstep(0.,.06,vU.x)*smoothstep(1.,.8,vU.x);gl_FragColor=vec4(mix(vec3(.72,.66,.52),vec3(1.,.95,.84),b)*b*1.35,uA);}');}
    // wings of light: long feathers, each its own blade, spread from the shoulders
    this.wings=add(new THREE.Group());for(const s of [-1,1]){const P=[],U=[],I=[];const fe=(ax,ay,az,ang,len,w)=>{const o=P.length/3,S=7;for(let i=0;i<=S;i++){const t=i/S,b=ang-t*t*.38,ww=w*Math.sin(Math.min(1,.12+t*1.02)*PI*.94)**.6;const cx=ax+Math.cos(b)*len*t,cy=ay+Math.sin(b)*len*t,cz=az-t*t*.22*len;for(const q of [-1,1]){P.push(s*(cx-Math.sin(b)*ww*q),cy+Math.cos(b)*ww*q,cz);U.push(q*.5+.5,t);}if(i<S){const e=o+i*2;I.push(e,e+1,e+2,e+2,e+1,e+3);}}};
      for(let i=0;i<11;i++){const t=i/10;fe(.16+t*.62,.12+Math.sin(t*2.1)*.42,-.10-t*.12,1.02-(1-t)*2.35,1.35-.55*(1-t),.085);}for(let i=0;i<10;i++){const t=i/9;fe(.12+t*.6,.14+Math.sin(t*2.1)*.40,-.07-t*.1,.9-(1-t)*2.1,.72-.2*(1-t),.075);}for(let i=0;i<9;i++){const t=i/8;fe(.10+t*.62,.17+Math.sin(t*2.1)*.40,-.04-t*.1,.75-(1-t)*1.7,.34,.06);}
      const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(U,2));g.setIndex(I);g.computeVertexNormals();const m=new THREE.Mesh(g,sh('void main(){float q=abs(vU.x-.5)*2.;float r=smoothstep(.12,.0,q)*.5+smoothstep(.55,1.,q)*.5+.16;r=r*.9+.10;r*=.78+.22*sin(vU.y*60.+q*9.);gl_FragColor=vec4(mix(vec3(1.,.95,.82),vec3(1.,.72,.32),vU.y)*r*.62,uA);}'));m.frustumCulled=false;m.userData.s=s;this.wings.add(m);}
    this.wa=0;this.sun=new THREE.PointLight(0xffd9a0,0,15,1.6);this.sun.userData.area=Q.area;Q.h.scene.add(this.sun);this.sunT=0;this.host=new Host(this);}
  hide(){for(const k in this.pool)for(const o of this.pool[k]){o.m.visible=false;o.t=0;o.on=null;}this.wings.visible=false;this.wa=0;this.sun.intensity=0;this.sunT=0;this.host.hide();}
  take(k,T,o={}){const q=this.pool[k].reduce((a,b)=>b.t<a.t?b:a);Object.assign(q,{t:T,T,on:null,...o});q.m.visible=true;return q;}
  light(x,y,z,p,t){this.sun.position.set(x,y,z);this.sunP=p;this.sunT=this.sunL=t;}
  event(e){const Q=this.Q,S=Q.h.sound,f=e.f,y=f?Q.gy(f.x,f.z):0;
    if(e.k==='wait'){Q.h.status(`${FAITH[e.p].name}: ${e.s} s`,900);return true;}
    if(e.k==='move'&&(e.m==='pray'||e.m==='witness')&&f===Q.me){const P=FAITH[f.grace];if(P)Q.h.status(`${P.verse} — ${P.ref}`,3400);return true;}
    if(e.k==='faith'){const P=FAITH[e.p],s=Math.sin(e.yaw),c=Math.cos(e.yaw);Q.shake=Math.max(Q.shake,.18);
      if(e.p==='sword'){S.bolt(1);S.swing(1.3);this.light(f.x+s*2,y+1.4,f.z+c*2,30,.4);}
      else if(e.p==='shield'){S.parry();Q.burst(f.x,y+1.2,f.z,30,GOLD,3);this.light(f.x,y+1.6,f.z,26,.8);}
      else if(e.p==='fire'){S.flare();S.growl(.5,.4);}
      else if(e.p==='shout'){(S.horn||S.toll)();S.slam(1);Q.shake=.75;for(let i=0;i<3;i++)this.take('wave',.75+i*.16,{on:{x:f.x,z:f.z,r:8.5,late:i*.13}});this.take('dome',.6,{on:{x:f.x,z:f.z,r:8}});for(let i=0;i<20;i++){const a=i/20*2*PI;Q.burst(f.x+Math.sin(a)*2,y+.2,f.z+Math.cos(a)*2,3,[.55,.5,.42],5);}this.light(f.x,y+2,f.z,40,.6);}
      else if(e.p==='strength'){S.growl(.7,.7);S.slam(.6);this.take('wave',.6,{on:{x:f.x,z:f.z,r:3}});Q.burst(f.x,y+1.1,f.z,44,WHITE,4.5);this.light(f.x,y+1.5,f.z,34,.7);}
      else if(e.p==='part'){(S.wind||S.flare)();Q.shake=.5;for(const d of [-1,1])this.take('wind',2.1,{on:{x:f.x+s*.6,z:f.z+c*.6,yaw:e.yaw,d}});for(let i=0;i<16;i++){const u=i/16*WAY[0];Q.burst(f.x+s*u,Q.gy(f.x+s*u,f.z+c*u)+.3,f.z+c*u,4,[.7,.65,.52],5);}}
      else if(e.p==='prayer')S.flare();
      else if(e.p==='wings'){S.roll();S.bolt(.4);Q.burst(f.x,y+1.4,f.z,34,WHITE,3.4);this.light(f.x,y+1.8,f.z,24,.8);}
      else if(e.p==='power'){S.toll();this.take('wave',1.1,{on:{x:f.x,z:f.z,r:13}});this.light(f.x,y+2.4,f.z,46,1.2);}
      else if(e.p==='chariots'){S.toll();S.growl(1,.35);Q.shake=.9;this.host.ride(f);}
      return true;}
    if(e.k==='raised'){this.take('beam',1.9,{on:{f,r:.95,h:9}});this.light(f.x,y+2.2,f.z,34,1.6);for(let i=0;i<3;i++)Q.burst(f.x,y+.5+i*.6,f.z,12,GOLD,1.1);return true;}
    if(e.k==='boom'&&e.h.kind==='heaven'){const g=Q.gy(e.x,e.z);S.slam(.95);S.flare();this.take('pillar',.62,{on:{x:e.x,z:e.z,g}});this.take('flame',2.3,{on:{x:e.x,z:e.z,g,r:e.h.r*.62}});Q.burst(e.x,g+.3,e.z,44,[1,.55,.16],6.5);Q.shake=Math.max(Q.shake,.45);this.light(e.x,g+2.6,e.z,70,.7);return true;}
    if(e.k==='cut'){S.hit(1.2);Q.burst(f.x,y+1.2,f.z,22,WHITE,4);return true;}
    if(e.k==='quench'){S.block(.7);Q.burst(e.x,y+1.3,e.z,16,[.85,.85,.85],2);const q=this.pool.shell.find(o=>o.on&&o.on.f===f);if(q)q.hit=1;return true;}
    if(e.k==='loosed'){S.block(1.2);Q.burst(f.x,y+1.1,f.z,34,WHITE,5);return true;}
    if(e.k==='spared'){S.toll();Q.shake=.6;this.take('beam',2.6,{on:{f,r:1.2,h:12}});this.take('wave',.9,{on:{x:f.x,z:f.z,r:4}});this.light(f.x,y+2,f.z,60,1.8);Q.h.status('“…no weapon forged against you will prevail…” — Isaiah 54:17',4200);return true;}
    return false;}
  step(dt){const Q=this.Q,F=Q.F;if(!F)return;const h=F.hero;this.uT.value+=dt;const A=(o,v)=>{o.m.material.uniforms.uA.value=v;};
    // shields follow whoever stands under them
    const under=F.f.filter(q=>q.side===0&&q.hp>0&&q.quenchT>0).slice(0,3);this.pool.shell.forEach((o,i)=>{const q=under[i];o.hit=Math.max(0,(o.hit||0)-dt*3);o.on=q?{f:q}:null;const v=o.m.material.uniforms.uA;v.value+=((q?cl(q.quenchT/1.2,.1,1):0)-v.value)*Math.min(1,dt*7);o.m.material.uniforms.uK.value=o.hit;o.m.visible=v.value>.02;if(q){o.m.position.set(q.x,Q.gy(q.x,q.z)+1.02,q.z);o.m.rotation.y=q.yaw;o.m.scale.set(1.02,1.26,1.02);}});
    // the light that goes out from his sword
    const cuts=F.bolts.filter(b=>b.cut);this.pool.cut.forEach((o,i)=>{const b=cuts[i];o.m.visible=!!b;if(!b)return;const g=Q.gy(b.x,b.z)+1.12;o.m.position.set(b.x,g,b.z);o.m.rotation.set(0,b.yaw,0);o.m.rotateZ(.32);const k=.9+b.t*.55;o.m.scale.set(k,1,k);A(o,cl(b.t*14,0,1)*cl((b.life-b.t)*5,0,1));if(Math.random()<.8)Q.burst(b.x,g,b.z,1,GOLD,1);});
    let i=0;for(const z of F.haz)if(z.kind==='heaven'&&z.t<z.wait&&this.pool.mark[i]){const o=this.pool.mark[i++],k=z.t/z.wait;o.m.visible=true;o.m.position.set(z.x,Q.gy(z.x,z.z)+.07,z.z);o.m.scale.setScalar(z.r*(.55+.45*k));A(o,.25+.75*k);}for(;i<this.pool.mark.length;i++)this.pool.mark[i].m.visible=false;
    for(const k of ['pillar','flame','wave','dome','beam','wind'])for(const o of this.pool[k])if(o.t>0){o.t-=dt;const q=o.on,u=1-o.t/o.T;if(o.t<=0||!q){o.m.visible=false;o.t=0;continue;}const m=o.m,U=m.material.uniforms;
      if(k==='pillar'){m.position.set(q.x,q.g-.2,q.z);m.scale.set(1.05-.45*u,17,1.05-.45*u);U.uK.value=u<.18?1-u/.18:-.1;A(o,cl((1-u)*2.2,0,1));}
      else if(k==='flame'){m.position.set(q.x,q.g-.08,q.z);const s=q.r*(.7+.5*Math.min(1,u*5));m.scale.set(s,2.3*(1-u*.65),s);A(o,cl((1-u)*2.4,0,1));if(Math.random()<dt*22)Q.burst(q.x+(Math.random()-.5)*s*2,q.g+.4,q.z+(Math.random()-.5)*s*2,1,[1,.5,.12],2);}
      else if(k==='wave'){const v=cl((u*o.T-(q.late||0))/(o.T-(q.late||0)),0,1);m.position.set(q.x,Q.gy(q.x,q.z)+.12,q.z);m.scale.setScalar(Math.max(.01,q.r*(1-(1-v)**2.2)));A(o,v>0?(1-v)**1.2:0);}
      else if(k==='dome'){m.position.set(q.x,Q.gy(q.x,q.z),q.z);m.scale.setScalar(q.r*(1-(1-u)**2));A(o,1-u);}
      else if(k==='beam'){const f=q.f;m.position.set(f.x,Q.gy(f.x,f.z)-.05,f.z);m.scale.set(q.r,q.h,q.r);A(o,.8*cl(u*7,0,1)*cl((1-u)*2.4,0,1));if(Math.random()<dt*16)Q.burst(f.x+(Math.random()-.5)*1.2,Q.gy(f.x,f.z)+.3,f.z+(Math.random()-.5)*1.2,1,GOLD,1.8);}
      else{const s=Math.sin(q.yaw),c=Math.cos(q.yaw),w=(WAY[1]*.45+1.5*Math.min(1,u*4))*q.d;m.position.set(q.x+c*w,Q.gy(q.x,q.z)-.2,q.z-s*w);m.rotation.set(0,q.yaw-PI/2,0);{const g=Q.gy(m.position.x+s*3,m.position.z+c*3);if(Math.random()<dt*60)Q.burst(m.position.x+s*WAY[0]*Math.random(),g+.2+Math.random()*1.6,m.position.z+c*WAY[0]*Math.random(),1,[.62,.52,.38],2.2);}m.scale.set(WAY[0],3.7,-q.d*1.9);A(o,1.0*cl(u*8,0,1)*cl((1-u)*2,0,1));}}
    // Samson: heat coming off his arms
    if(h&&h.mightT>0&&h.hp>0&&Math.random()<dt*34){const a=Math.random()*2*PI;Q.burst(h.x+Math.sin(a)*.34,Q.gy(h.x,h.z)+.7+Math.random()*.8,h.z+Math.cos(a)*.34,1,Math.random()<.5?WHITE:[1,.6,.2],1.6);}
    // the wings
    this.wa+=((h&&h.wingT>0&&h.hp>0?cl(h.wingT/1.4,0,1):0)-this.wa)*Math.min(1,dt*6);const W=this.wings;W.visible=this.wa>.02;if(W.visible&&h){const run=cl(h.walk/6,0,1),b=Math.sin(this.uT.value*(2.2+5*run))*(.10+.24*run);W.position.set(h.x-Math.sin(h.yaw)*.12,Q.gy(h.x,h.z)+1.3,h.z-Math.cos(h.yaw)*.12);W.rotation.set(0,h.yaw,0);for(const m of W.children){m.rotation.y=m.userData.s*(.42+b);m.rotation.z=m.userData.s*b*.55;m.scale.setScalar(.35+.65*this.wa);m.material.uniforms.uA.value=this.wa;}}
    // the cursed while it is on them: light clings to them
    for(const e of F.f)if(e.cowT>0&&e.hp>0&&Math.random()<dt*9)Q.burst(e.x,Q.gy(e.x,e.z)+.4+Math.random()*1.3*(e.scale||1),e.z,1,GOLD,.8);
    if(this.sunT>0){this.sunT-=dt;this.sun.intensity=this.sunP*cl(this.sunT/this.sunL,0,1);}else this.sun.intensity=0;
    this.host.step(dt,h);}
}
