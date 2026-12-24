// How Doom's powers look (rules: doomPowers.js): the green ray out of his palm, lightning, the field round a man, the hold, the jets under his boots, the step
// from one place to another. Everything is made once and used again; nothing here decides anything.
import * as THREE from 'three';
const V=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z),PI=Math.PI,cl=(v,a,b)=>v<a?a:v>b?b:v,G=[.35,1,.5];
export const HOV=1.15;
const SAY={ward:'“Stand inside it.”',storm:'“Look up.”',hold:'“That one is yours. Strike it.”',bot:'“Come.”',ray:'“Out of my road.”',blink:'“Too slow.”'};
export class DoomFx{
  constructor(Q){this.Q=Q;this.beams=[];this.bolts=[];this.rings=[];this.said={};const add=o=>{o.visible=false;o.frustumCulled=false;o.userData.area=Q.area;o.userData.noMerge=true;Q.h.scene.add(o);return o;},mat=(c,o={})=>new THREE.MeshBasicMaterial({color:c,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,toneMapped:false,...o});
    // the ray: a white core in a green sleeve
    const cyl=new THREE.CylinderGeometry(1,1,1,14,1,true).translate(0,.5,0).rotateX(PI/2);for(let i=0;i<2;i++){const g=new THREE.Group(),a=new THREE.Mesh(cyl,mat(0xeafff0)),b=new THREE.Mesh(cyl,mat(0x2fe06a,{opacity:.6}));g.add(a,b);add(g);this.beams.push({g,a,b,t:0});}
    // lightning: a jagged ribbon that faces the camera
    for(let i=0;i<8;i++){const N=15,q=new THREE.BufferGeometry(),I=[];q.setAttribute('position',new THREE.BufferAttribute(new Float32Array(N*6),3));for(let k=0;k<N-1;k++)I.push(k*2,k*2+1,k*2+2,k*2+2,k*2+1,k*2+3);q.setIndex(I);const m=add(new THREE.Mesh(q,mat(0xb8ffd0,{side:THREE.DoubleSide})));this.bolts.push({m,N,t:0});}
    // the field: bright where the eye looks along it, with plates of light moving over it
    this.fieldU={uT:{value:0}};const F=()=>new THREE.ShaderMaterial({transparent:true,depthWrite:false,side:THREE.DoubleSide,blending:THREE.AdditiveBlending,uniforms:{uT:this.fieldU.uT,uA:{value:0},uH:{value:0}},
      vertexShader:'varying vec3 vN,vV,vP;void main(){vP=position;vec4 m=modelViewMatrix*vec4(position,1.);vN=normalize(normalMatrix*normal);vV=normalize(-m.xyz);gl_Position=projectionMatrix*m;}',
      fragmentShader:'uniform float uT,uA,uH;varying vec3 vN,vV,vP;void main(){float f=pow(1.-abs(dot(vN,vV)),2.4);vec3 p=normalize(vP);vec2 q=vec2(atan(p.x,p.z)*4.775,p.y*7.);q.x+=.5*mod(floor(q.y),2.);vec2 c=abs(fract(q)-.5);float e=smoothstep(.42,.5,max(c.x,c.y));float w=.5+.5*sin(p.y*9.-uT*3.);vec3 col=mix(vec3(.10,.75,.32),vec3(.75,1.,.82),f);gl_FragColor=vec4(col*(f*.85+e*(.10+.22*w)+uH*.55),uA);}'});
    this.field=[0,1].map(()=>add(new THREE.Mesh(new THREE.SphereGeometry(1,40,26),F())));
    // rings on the ground (where lightning will land) and round a man who is held
    const c=document.createElement('canvas');c.width=c.height=128;const x=c.getContext('2d'),q=x.createRadialGradient(64,64,26,64,64,62);q.addColorStop(0,'rgba(255,255,255,.08)');q.addColorStop(.8,'rgba(255,255,255,.25)');q.addColorStop(.92,'#fff');q.addColorStop(1,'rgba(255,255,255,0)');x.fillStyle=q;x.fillRect(0,0,128,128);const map=new THREE.CanvasTexture(c),P=new THREE.PlaneGeometry(2,2).rotateX(-PI/2);
    for(let i=0;i<12;i++)this.rings.push(add(new THREE.Mesh(P,mat(0x63ff96,{map,polygonOffset:true,polygonOffsetFactor:-6,polygonOffsetUnits:-6}))));
    const T=new THREE.TorusGeometry(.62,.022,8,44).rotateX(PI/2);this.cuffs=[0,1,2,3,4,5].map(()=>add(new THREE.Mesh(T,mat(0x7dffa4))));}
  hide(){for(const b of this.beams)b.g.visible=false;for(const b of this.bolts)b.m.visible=false;for(const o of [...this.field,...this.rings,...this.cuffs])o.visible=false;for(const b of [...this.beams,...this.bolts])b.t=0;}
  voice(k){const Q=this.Q;if((this.said[k]||-99)>Q.t-45)return;this.said[k]=Q.t;Q.h.status(SAY[k],1900);}
  // the open palm, in the world
  hand(f){const a=this.Q.live.find(q=>q.f===f),r=a&&a.fig.userData.rigged,b=r&&r.active&&r.active.root.getObjectByName('hand_l');return b?b.getWorldPosition(V()):V(f.x+Math.sin(f.yaw)*.6,this.Q.gy(f.x,f.z)+1.35,f.z+Math.cos(f.yaw)*.6);}
  jag(a,b,w=.07,life=.26,rough=.5){const B=this.bolts.reduce((p,q)=>q.t<p.t?q:p),p=B.m.geometry.attributes.position,cam=this.Q.h.camera.position,n=B.N,d=b.clone().sub(a);let ox=0,oy=0,oz=0;for(let i=0;i<n;i++){const k=i/(n-1),e=Math.sin(k*PI)*rough,c=a.clone().addScaledVector(d,k);ox=(Math.random()-.5)*2*e;oy=(Math.random()-.5)*e;oz=(Math.random()-.5)*2*e;c.x+=ox;c.y+=oy;c.z+=oz;const s=d.clone().cross(cam.clone().sub(c)).normalize().multiplyScalar(w*(1-.45*k));p.setXYZ(i*2,c.x+s.x,c.y+s.y,c.z+s.z);p.setXYZ(i*2+1,c.x-s.x,c.y-s.y,c.z-s.z);}p.needsUpdate=true;B.t=B.T=life;B.m.visible=true;}
  event(e,far){const Q=this.Q,f=e.f,S=Q.h.sound,y=f?Q.gy(f.x,f.z):0;
    if(e.k==='ray'){const h=this.hand(f),B=this.beams.reduce((p,q)=>q.t<p.t?q:p),end=V(f.x+Math.sin(e.yaw)*e.len,Q.gy(f.x+Math.sin(e.yaw)*e.len,f.z+Math.cos(e.yaw)*e.len)+.85,f.z+Math.cos(e.yaw)*e.len);B.g.position.copy(h);B.g.lookAt(end);B.len=h.distanceTo(end);B.t=.42;B.g.visible=true;S.bolt(far);S.slam(far*.5);Q.burst(end.x,end.y,end.z,34,G,5);Q.burst(h.x,h.y,h.z,12,[.8,1,.85],2.4);Q.shake=Math.max(Q.shake,.22*far);this.voice('ray');}
    else if(e.k==='storm'){S.growl(far,.4);this.voice('storm');for(let i=0;i<2;i++)this.jag(this.hand(f),V(f.x+(Math.random()-.5)*3,y+13,f.z+(Math.random()-.5)*3),.05,.3,1.1);}
    else if(e.k==='boom'&&e.h.kind==='storm'){const g=Q.gy(e.x,e.z);for(const w of [.13,.05])this.jag(V(e.x+(Math.random()-.5)*5,g+17,e.z+(Math.random()-.5)*5),V(e.x,g,e.z),w,.34,1.5);S.slam(.9);Q.burst(e.x,g+.2,e.z,40,[.6,1,.72],6);Q.shake=Math.max(Q.shake,.4);}
    else if(e.k==='ward'){S.parry();this.voice('ward');Q.burst(f.x,y+1.2,f.z,26,G,3);}
    else if(e.k==='warded'){S.block(far);const o=this.field[f.hero?0:1];o.userData.hit=1;Q.burst(f.x,y+1.3,f.z,8,[.6,1,.7],3);}
    else if(e.k==='zap'){S.bolt(far);const h=this.hand(e.by);for(let i=0;i<3;i++)this.jag(h,V(f.x+(Math.random()-.5)*.5,y+.5+Math.random(),f.z+(Math.random()-.5)*.5),.03,.24,.3);Q.burst(f.x,y+1.1,f.z,16,[.7,1,.8],3.4);}
    else if(e.k==='held'){S.growl(far*.6,1.6);this.voice('hold');this.jag(this.hand(e.by),V(f.x,y+1.1*(f.scale||1),f.z),.035,.4,.35);}
    else if(e.k==='blink'){const [x,z]=e.from,g=Q.gy(x,z);S.bolt(far*.7);for(const [a,b,c] of [[x,g,z],[f.x,y,f.z]]){Q.burst(a,b+1,c,30,G,2.6);this.jag(V(a,b,c),V(a,b+2.6,c),.12,.28,.3);}this.voice('blink');}
    else if(e.k==='summon'){this.voice('bot');Q.summon(f);}
    else return false;return true;}
  // the lift of the jets, and what goes on in the picture
  lift(f){return HOV*cl((f.hovT||0)/.45,0,1)*cl((1.5-(f.hovT||0))/.35+.05,0,1);}
  step(dt){const Q=this.Q,F=Q.F;this.fieldU.uT.value+=dt;for(const b of this.beams)if(b.t>0){b.t-=dt;const k=cl(b.t/.42,0,1),r=.05+.035*Math.sin(Q.t*70);b.a.scale.set(r*k,r*k,b.len);b.b.scale.set((r*2.6+.05)*k,(r*2.6+.05)*k,b.len);b.b.material.opacity=.65*k;b.g.visible=b.t>0;}
    for(const b of this.bolts)if(b.t>0){b.t-=dt;b.m.material.opacity=b.t>0?(Math.random()<.25?.35:1)*cl(b.t/b.T*1.6,0,1):0;b.m.visible=b.t>0;}
    if(!F)return;const D=F.f.find(q=>q.F&&q.F.powers&&q.side===0);[F.hero,D].forEach((q,i)=>{const o=this.field[i],on=q&&q.hp>0&&q.ward>0,u=o.material.uniforms;u.uA.value+=((on?cl(q.wardT/1.2,.15,1):0)-u.uA.value)*Math.min(1,dt*7);u.uH.value=o.userData.hit=Math.max(0,(o.userData.hit||0)-dt*3.2);o.visible=u.uA.value>.02;if(o.visible&&q){o.position.set(q.x,Q.gy(q.x,q.z)+1.0+(i&&D?this.lift(D):0),q.z);o.scale.set(1.02,1.25,1.02);}});
    let i=0;for(const h of F.haz)if(h.kind==='storm'&&h.t<h.wait&&this.rings[i]){const m=this.rings[i++],k=h.t/h.wait;m.visible=true;m.position.set(h.x,Q.gy(h.x,h.z)+.06,h.z);m.scale.setScalar(h.r*(.4+.6*k));m.material.opacity=.3+.6*k;}for(;i<this.rings.length;i++)this.rings[i].visible=false;
    i=0;for(const f of F.f)if(f.heldT>0&&f.hp>0&&this.cuffs[i+1]){const s=f.scale||1,g=Q.gy(f.x,f.z);for(const [y,d] of [[.62,1],[1.28,-1]]){const m=this.cuffs[i++];m.visible=true;m.position.set(f.x,g+y*s+.04*Math.sin(Q.t*7+y),f.z);m.rotation.set(.16*Math.sin(Q.t*5*d),Q.t*3*d,.16*Math.cos(Q.t*4));m.scale.setScalar(s*(.98+.05*Math.sin(Q.t*21)));}}for(;i<this.cuffs.length;i++)this.cuffs[i].visible=false;
    if(D&&D.hovT>.15){const g=Q.gy(D.x,D.z)+this.lift(D);for(const s of [-.12,.12])Q.burst(D.x+Math.cos(D.yaw)*s,g+.02,D.z-Math.sin(D.yaw)*s,2,[.6,1,.7],1.2);}}
}
