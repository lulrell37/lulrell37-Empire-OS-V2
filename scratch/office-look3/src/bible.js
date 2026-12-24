// The Bible he carries in the Marches (owner, 2026-12-24: "Can we add an animation where i take out and open the bible before i use the powers"). It hangs shut at his
// left hip. When he calls on a power his left hand goes down for it, brings it up before him and lets it fall open at the very passage (scripture.js), the leaves turning,
// the verse alight (NIV); then the power comes, and it is shut and put back. It decides nothing: combatSim.js pray / witness say when. The book: tools/city/marches.py mr_bible_*.
import * as THREE from 'three';
import {bonesOf,gripHand,bodyTurn,openHands} from './contact.js';import {PAGES} from './scripture.js';import {FRONTS_GLB} from './frontsCatalog.js';
const V=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z),cl=(v,a=0,b=1)=>v<a?a:v>b?b:v,sm=t=>{t=cl(t);return t*t*(3-2*t);},PI=Math.PI,ACTS=new Set(['pray','witness']);
export const DRAWN=.72;   // seconds to have it open in his hand
const W=512,H=700;
export class Bible{
  constructor(Q){this.Q=Q;this.a=0;this.k=null;this.g=null;this.page={};}
  async load(){if(this.g||this.loading)return;this.loading=true;const Q=this.Q,[l,r,s,f]=await Promise.all(['mr_bible_l','mr_bible_r','mr_bible_spine','mr_bible_leaf'].map(i=>Q.parts(i)));if(!l.length||!r.length)return;
    const g=this.g=new THREE.Group();g.userData.area=Q.area;g.userData.noMerge=true;this.tex=[0,1].map(()=>{const c=document.createElement('canvas');c.width=W;c.height=H;const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.flipY=false;t.anisotropy=4;return {c,t};});
    this.lit=[0,1].map(()=>{const c=document.createElement('canvas');c.width=W/2;c.height=H/2;const t=new THREE.CanvasTexture(c);t.flipY=false;return {c,t};});
    this.mats=[0,1].map(i=>new THREE.MeshStandardMaterial({map:this.tex[i].t,roughness:.92,emissive:0xffc878,emissiveMap:this.lit[i].t,emissiveIntensity:0}));const blank=this.blank=new THREE.MeshStandardMaterial({color:0xd8cbab,roughness:.92,side:THREE.DoubleSide,emissive:0xffc878,emissiveIntensity:0});
    const half=(P,id,m)=>{const o=new THREE.Group(),c=FRONTS_GLB[id].anchors.origin||[0,0,0],T=new THREE.Matrix4().makeTranslation(-c[0],-c[1],-c[2]);for(const p of P||[]){const q=new THREE.Mesh(p.geo,/mr_page/.test(p.mat.name)?m:p.mat);q.matrixAutoUpdate=false;q.matrix.copy(T).multiply(p.local);q.castShadow=true;q.receiveShadow=true;q.frustumCulled=false;o.add(q);}g.add(o);return o;};
    this.L=half(l,'mr_bible_l',this.mats[0]);this.R=half(r,'mr_bible_r',this.mats[1]);this.S=half(s,'mr_bible_spine');this.leaves=[0,1,2,3].map(()=>half(f,'mr_bible_leaf',blank));
    // the light that stands up out of the open page
    const n=20,P=[],U=[],I=[];for(let i=0;i<=n;i++){const u=i/n-.5;P.push(u*.17,.004,0,u*.52,.62,-.10);U.push(i/n,0,i/n,1);if(i<n){const q=i*2;I.push(q,q+1,q+2,q+2,q+1,q+3);}}const G=new THREE.BufferGeometry();G.setAttribute('position',new THREE.Float32BufferAttribute(P,3));G.setAttribute('uv',new THREE.Float32BufferAttribute(U,2));G.setIndex(I);
    this.uA={value:0};this.uT={value:0};this.ray=new THREE.Mesh(G,new THREE.ShaderMaterial({transparent:true,depthWrite:false,side:THREE.DoubleSide,blending:THREE.AdditiveBlending,uniforms:{uA:this.uA,uT:this.uT},vertexShader:'varying vec2 vU;void main(){vU=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:'uniform float uA,uT;varying vec2 vU;void main(){float x=vU.x,e=smoothstep(0.,.3,x)*smoothstep(1.,.7,x);float r=.55+.25*sin(x*31.+uT*.9)+.20*sin(x*67.-uT*1.4);gl_FragColor=vec4(vec3(1.,.84,.54)*e*r*pow(1.-vU.y,1.7),uA);}'}));this.ray.frustumCulled=false;g.add(this.ray);Q.h.scene.add(g);this.write('sword');}
  // the two pages: fine print too small to read, and the verse he called on, set large in the light on the right-hand page
  write(k){if(this.k===k||!this.tex)return;this.k=k;const p=PAGES[k],SF='Georgia,"Times New Roman",serif';let sd=k.length*7919+p.v*131;const rnd=()=>(sd=(sd*9301+49297)%233280)/233280;
    for(const s of [0,1]){const {c,t}=this.tex[s],x=c.getContext('2d'),l=this.lit[s],y=l.c.getContext('2d');x.fillStyle='#e6dabb';x.fillRect(0,0,W,H);for(let i=0;i<260;i++){x.fillStyle=`rgba(${120+i%60},${90+i%40},40,${.02+.02*(i%3)})`;x.fillRect((i*97)%W,(i*193)%H,2+i%5,1+i%3);}const g=x.createLinearGradient(s?0:W,0,s?70:W-70,0);g.addColorStop(0,'rgba(60,40,15,.5)');g.addColorStop(1,'rgba(60,40,15,0)');x.fillStyle=g;x.fillRect(0,0,W,H);
      y.fillStyle='#2a2015';y.fillRect(0,0,W/2,H/2);x.fillStyle='#2a2018';x.textBaseline='alphabetic';x.font=`600 25px ${SF}`;x.textAlign=s?'right':'left';x.fillText(`${p.b.toUpperCase()} ${p.c}`,s?W-34:34,44);x.textAlign='left';x.strokeStyle='#7a2a1e';x.lineWidth=1.4;x.beginPath();x.moveTo(28,57);x.lineTo(W-28,57);x.stroke();
      const print=(X,w,y0,y1)=>{for(let Y=y0;Y<y1;Y+=11.5){let q=X;const end=X+w*(rnd()<.10?.35+.4*rnd():1);x.fillStyle='rgba(43,34,26,.78)';while(q<end-5){const v=Math.min(end-q,5+rnd()*24);x.fillRect(q,Y+(rnd()<.3?-1:0),v,3.6);q+=v+4;}}},cols=(y0,y1)=>{print(30,214,y0,y1);print(268,214,y0,y1);x.strokeStyle='rgba(122,42,30,.6)';x.lineWidth=1;x.beginPath();x.moveTo(W/2,y0-8);x.lineTo(W/2,y1);x.stroke();};
      if(!s)cols(80,H-34);else{const F=`bold 33px ${SF}`,L=[];x.font=F;let line='';for(const w of p.t.split(' ')){const q=line?line+' '+w:w;if(x.measureText(q).width>(L.length?430:392)&&line){L.push(line);line=w;}else line=q;}L.push(line);const h=L.length*41+26;cols(80,128);const y0=150;x.fillStyle='rgba(255,216,128,.6)';x.fillRect(22,y0,W-44,h);y.fillStyle='#fff';y.fillRect(11,y0/2,(W-44)/2,h/2);x.fillStyle='#8a1d12';x.font=`bold 21px ${SF}`;x.fillText(String(p.v),36,y0+30);x.font=F;x.fillStyle='#32100a';L.forEach((q,i)=>x.fillText(q,i?38:70,y0+43+i*41));cols(y0+h+26,H-34);}
      t.needsUpdate=true;l.t.needsUpdate=true;}}
  hide(){this.a=0;if(this.g)this.g.visible=false;this.sling(false);}
  // while the book is out his shield hangs behind his shoulder
  sling(on){const Q=this.Q,s=Q.ha&&Q.ha.now;if(!s||!s.l)return;s.l.visible=!on;if(on&&!s.back&&s.chest){const b=s.back=s.l.clone(true);b.visible=true;b.matrixAutoUpdate=false;s.chest.add(b);s.all.push(b);}if(s.back){s.back.visible=on;if(on){const f=Q.h.player();s.chest.updateWorldMatrix(true,false);const y=f.rotation.y,p=s.chest.getWorldPosition(V());p.x-=Math.sin(y)*.30;p.z-=Math.cos(y)*.30;p.y-=.02;const m=new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(0,y+PI,.12,'YXZ')).setPosition(p);s.back.matrix.copy(s.chest.matrixWorld).invert().multiply(m);s.back.matrixWorldNeedsUpdate=true;}}}
  // after his body is posed, before his plates follow it. f = the fighter
  step(dt,f){const Q=this.Q;if(!f.faith){if(this.a||this.g&&this.g.visible)this.hide();return;}if(!this.g){this.load();return;}
    const on=ACTS.has(f.m)&&f.hp>0;if(on&&f.t<.05)this.sent=null;if(on&&f.grace)this.write(f.grace);const was=this.a;this.a=cl(this.a+dt*(on?1/DRAWN:-1/.55));const a=this.a,fig=Q.h.player(),A=bonesOf(fig);this.uT.value+=dt;
    if(!A||A.simple||!fig.visible){this.g.visible=false;return;}if(on&&was<.5&&a>=.5&&Q.h.sound.leaf)Q.h.sound.leaf();if(on&&was===0&&Q.h.sound.latch)Q.h.sound.latch();
    const y=fig.rotation.y,fw=V(Math.sin(y),0,Math.cos(y)),rt=V(-Math.cos(y),0,Math.sin(y)),up=V(0,1,0);fig.updateMatrixWorld(true);
    const hip=A.pelvis.getWorldPosition(V()).addScaledVector(rt,-.225).addScaledVector(fw,-.01).addScaledVector(up,-.07),g=this.g;g.visible=Q.on&&f.hp>0;
    // hung at his belt: shut, its spine forward, on its edge
    const rest=new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(rt.clone().negate().applyAxisAngle(up,.0),up,fw.clone().negate()));
    if(a<=0){g.position.copy(hip);g.quaternion.copy(rest);this.fold(0,0);this.glow(0);if(was>0){openHands(fig);this.sling(false);}return;}
    const go=sm(a/.28),lift=sm((a-.24)/.42),open=sm((a-.52)/.48);if(on||a>.3)this.sling(true);else this.sling(false);
    bodyTurn(fig,0,0,.24*lift);const ch=A.spine_03.getWorldPosition(V());
    const read=ch.clone().addScaledVector(fw,.36).addScaledVector(rt,-.055).addScaledVector(up,.02),mid=hip.clone().lerp(read,.45).addScaledVector(rt,-.10).addScaledVector(fw,.10),t=lift,p=hip.clone().multiplyScalar((1-t)*(1-t)).addScaledVector(mid,2*t*(1-t)).addScaledVector(read,t*t);
    // open before him: the foot of the page to him, the page tipped up to his eyes
    const pz=fw.clone().multiplyScalar(-.80).addScaledVector(up,-.60).normalize(),px=rt.clone(),py=V().crossVectors(pz,px).normalize(),show=new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(px,py,pz));g.quaternion.slerpQuaternions(rest,show,lift);
    // the hand under the spine, thumb up the gutter
    const low=V(0,-.030,.045).applyQuaternion(g.quaternion),dir=V(0,0,-1).applyQuaternion(g.quaternion),face=V(0,-1,0).applyQuaternion(g.quaternion);
    const q0=A.upperarm_l.quaternion.clone(),q1=A.lowerarm_l.quaternion.clone(),q2=A.hand_l.quaternion.clone(),slip=gripHand(fig,p.clone().add(low),dir,face,'l');if(go<1){A.upperarm_l.quaternion.slerpQuaternions(q0,A.upperarm_l.quaternion.clone(),go);A.lowerarm_l.quaternion.slerpQuaternions(q1,A.lowerarm_l.quaternion.clone(),go);A.hand_l.quaternion.slerpQuaternions(q2,A.hand_l.quaternion.clone(),go);A.upperarm_l.updateMatrixWorld(true);}
    g.position.copy(p);if(slip&&lift>0)g.position.addScaledVector(slip,lift);this.fold(open,on?cl((f.t-DRAWN*.62)/.62):1);this.glow(open*(on?1:.5));}
  fold(o,turn){const w=(1-o)*PI/2,y=o*-.0245;this.L.rotation.z=-w+o*.10;this.R.rotation.z=w-o*.10;this.S.position.y=y;this.S.scale.x=1+.12*o;this.leaves.forEach((l,i)=>{const t=sm(turn*1.7-i*.18);l.visible=o>.55&&t>.01&&t<.99;l.rotation.z=.10+t*(PI-.2);l.position.y=.0015;});}
  glow(k){this.ray.visible=k>.02;this.uA.value=.62*k*(1+.08*Math.sin(this.uT.value*9));for(const m of this.mats)m.emissiveIntensity=1.5*k;this.blank.emissiveIntensity=.25*k;this.lightK=k;}
  at(){return this.g?this.g.position:null;}
}
