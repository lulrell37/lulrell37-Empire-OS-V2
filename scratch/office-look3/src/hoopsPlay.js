// The court, played: his ball, the shot bar, the score (hoops.js has the ball's sums).
import * as THREE from 'three';
import {Ball,BR,RIMY,THREE_PT,aimShot,timing,SWEET} from './hoops.js';
function skin(){const c=document.createElement('canvas');c.width=1024;c.height=512;const g=c.getContext('2d');g.fillStyle='#b4541f';g.fillRect(0,0,1024,512);
  for(let i=0;i<26000;i++){const y=Math.random()*512;g.fillStyle=Math.random()<.5?'rgba(70,24,6,.28)':'rgba(236,150,90,.22)';g.fillRect(Math.random()*1024,y,1.7,1.5);}
  g.strokeStyle='#17100c';g.lineWidth=7;g.lineCap='round';g.beginPath();g.moveTo(0,256);g.lineTo(1024,256);g.stroke();for(const x of [0,512,1024]){g.beginPath();g.moveTo(x,0);g.lineTo(x,512);g.stroke();}
  for(const s of [256,768]){for(const k of [-1,1]){g.beginPath();for(let y=0;y<=512;y+=8){const x=s+k*(64+120*Math.pow(Math.abs(y-256)/256,2)*.9);y?g.lineTo(x,y):g.moveTo(x,y);}g.stroke();}}
  const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=4;return t;}
export class HoopsPlay{
  // h: {scene, home, P, player(), act(k,s), hand(vec,w), walk(x,z,f), status, sound:{thump,rim,swish}, fill, skillOf(), learn(n), save, name()}
  constructor(h){this.h=h;const H=h.home,a=H.at('hoopA'),b=H.at('hoopB'),y=a.y+.045,mz=(a.z+b.z)/2;this.court={x0:Math.min(a.x,b.x)-7.9,x1:a.x+7.9,z0:Math.min(a.z,b.z)-3.3,z1:Math.max(a.z,b.z)+3.3,y};
    this.hoops=[a,b].map(q=>({x:q.x,z:q.z,dx:0,dz:Math.sign(q.z-mz)}));this.floor=a.floor;this.ball=new Ball(this.court,this.hoops);
    this.mesh=new THREE.Mesh(new THREE.SphereGeometry(BR,40,28),new THREE.MeshStandardMaterial({map:skin(),roughness:.78}));this.mesh.castShadow=true;this.mesh.visible=false;this.mesh.name='basketball';this.mesh.userData.areaShared=true;h.scene.add(this.mesh);this.on=false;this.t=0;}
  ui(){if(this.el)return this.el;const e=document.createElement('div');e.id='hoops';e.innerHTML='<style>#hoops{position:fixed;left:0;right:0;bottom:calc(92px + env(safe-area-inset-bottom));display:none;justify-content:center;align-items:flex-end;gap:14px;z-index:30;pointer-events:none;font:600 15px system-ui,sans-serif;color:#fff}#hoops>*{pointer-events:auto;user-select:none;-webkit-user-select:none;touch-action:none}#hoops .sc{background:rgba(12,14,20,.72);border-radius:14px;padding:9px 14px;line-height:1.35;text-align:center;min-width:92px}#hoops .sc b{display:block;font-size:24px}#hoops .sh{width:104px;height:104px;border-radius:50%;border:0;background:#c4591f;color:#fff;font:700 17px system-ui;box-shadow:0 4px 18px rgba(0,0,0,.45);position:relative}#hoops .sh:disabled{background:#4a4d55}#hoops .bar{width:20px;height:128px;border-radius:10px;background:rgba(12,14,20,.72);position:relative;overflow:hidden;visibility:hidden}#hoops .bar i{position:absolute;left:0;right:0;bottom:0;background:#f0a43c}#hoops .bar u{position:absolute;left:0;right:0;background:rgba(80,220,120,.85)}#hoops .dn{border:0;border-radius:14px;padding:13px 16px;background:rgba(12,14,20,.72);color:#fff;font:600 15px system-ui}</style><div class="sc"></div><div class="bar"><u></u><i></i></div><button class="sh">SHOOT</button><button class="dn">Done</button>';document.body.appendChild(e);
    const b=e.querySelector('.sh'),dn=ev=>{ev.preventDefault();ev.stopPropagation();this.press();},up=ev=>{ev.preventDefault();ev.stopPropagation();this.release();};b.addEventListener('pointerdown',dn);b.addEventListener('pointerup',up);b.addEventListener('pointercancel',up);b.addEventListener('contextmenu',ev=>ev.preventDefault());
    e.querySelector('.dn').addEventListener('click',ev=>{ev.stopPropagation();this.stop();});this.key=ev=>{if(!this.on||ev.code!=='Space'||/INPUT|TEXTAREA/.test((ev.target||{}).tagName||''))return;ev.preventDefault();ev.stopPropagation();if(ev.type==='keydown'){if(!ev.repeat)this.press();}else this.release();};
    addEventListener('keydown',this.key,true);addEventListener('keyup',this.key,true);return this.el=e;}
  start(){if(this.on)return;this.on=true;this.go=null;this.has=true;this.score=0;this.shots=0;this.madeN=0;this.streak=0;this.bar=null;this.tick20=0;this.mesh.visible=true;this.ui().style.display='flex';this.draw();this.h.status('Walk where you like. Hold Space or ✕, let go in the green.',4200);}
  stop(){if(!this.on)return;this.on=false;this.bar=null;this.mesh.visible=false;this.el.style.display='none';this.h.P.lift=0;if(this.shots)this.h.status(`${this.h.name()} hit ${this.madeN} of ${this.shots}, ${this.score} points.`,3600);this.h.save();}
  draw(){const e=this.el;e.querySelector('.sc').innerHTML=`<b>${this.score}</b>${this.madeN}/${this.shots}${this.streak>2?' 🔥'+this.streak:''}`;const b=e.querySelector('.sh');b.textContent=this.has?'SHOOT':'GET IT';}
  // the ring he is playing at: the one he faces, unless the other is a lot nearer
  target(){const P=this.h.P,f=q=>{const dx=q.x-P.x,dz=q.z-P.z,d=Math.hypot(dx,dz)||1;return d-(dx/d*Math.sin(P.yaw)+dz/d*Math.cos(P.yaw))*5;};return [...this.hoops].sort((a,b)=>f(a)-f(b))[0];}
  press(){if(!this.on)return;if(!this.has){const b=this.ball.p;this.go={x:b[0],z:b[2],t:0,n:0};this.h.walk(b[0],b[2]);return;}if(this.jump)return;const P=this.h.P,q=this.target();P.path=null;P.onArrive=null;P.yaw=Math.atan2(q.x-P.x,q.z-P.z);this.bar={t:0,q};this.h.act('show',1.6);}
  release(){const b=this.bar;if(!b)return;this.bar=null;const P=this.h.P,m=Math.min(1,b.t/.95),off=timing(m,this.h.skillOf()),q=b.q,dx=q.x-P.x,dz=q.z-P.z,d=Math.hypot(dx,dz)||.01;this.jump={t:0};P.yaw=Math.atan2(dx,dz);
    const p=[P.x+dx/d*.25,this.court.y+2.45,P.z+dz/d*.25],D=Math.max(.3,d-.25),s=aimShot(D,RIMY-2.45,off,off?(Math.random()-.5)*.05*(1+Math.abs(off)*3):0),ux=dx/d,uz=dz/d;
    this.ball.throw(p,[ux*s.fwd+uz*s.side,s.up,uz*s.fwd-ux*s.side]);this.has=false;this.shots++;this.pts=d>THREE_PT?3:2;this.from=d;this.told=false;this.idle=0;this.h.act('highfive',.7);this.draw();}
  // his frame; after he has been moved
  update(dt){if(!this.on)return;const {P,home,sound}=this.h,M=this.mesh;if(P.mode!=='home'||P.home!=='dion'||home.floor!==this.floor){this.stop();return;}this.t+=dt;
    const bar=this.el.querySelector('.bar');bar.style.visibility=this.bar?'visible':'hidden';if(this.bar){this.bar.t+=dt;const m=Math.min(1,this.bar.t/.95),w=.045+Math.min(10,this.h.skillOf())*.006;bar.querySelector('i').style.height=m*100+'%';const u=bar.querySelector('u');u.style.bottom=(SWEET-w)*100+'%';u.style.height=w*200+'%';if(this.bar.t>1.5)this.release();}
    if(this.jump){this.jump.t+=dt;const k=this.jump.t/.62;P.lift=k<1?Math.sin(Math.PI*k)*.34:0;if(k>=1)this.jump=null;}
    if((this.tick20+=dt)>20){this.tick20=0;this.h.fill({fun:5,energy:-2,hygiene:-2});this.h.learn(.02);}
    const s=Math.sin(P.yaw),c=Math.cos(P.yaw);
    if(this.has){let x,y,z;if(this.bar){x=P.x+s*.3;z=P.z+c*.3;y=this.court.y+1.3+Math.min(1,this.bar.t/.5)*.75;this.h.hand(new THREE.Vector3(x+c*.1,y-.03,z-s*.1),1);}
      else{const f=P.moving?2.1:1.7,k=Math.abs(Math.cos(this.t*Math.PI*f)),fw=P.moving?.5:.36;x=P.x+s*fw-c*.3;z=P.z+c*fw+s*.3;y=this.court.y+BR+k*(.92-BR);if(this.pk!=null&&this.pk>k&&k<.2&&!this.low){this.low=true;sound.thump(.5);}if(k>.5)this.low=false;this.pk=k;if(k>.55)this.h.hand(new THREE.Vector3(x,y+BR,z),(k-.55)/.45);M.rotation.x+=dt*4;}
      M.position.set(x,y,z);return;}
    for(const e of this.ball.step(dt)){if(e[0]==='floor'){sound.thump(Math.min(1,e[1]/6));}else if(e[0]==='rim')sound.rim(Math.min(1,e[1]/4));else if(e[0]==='board')sound.thump(.8);else if(e[0]==='made'&&!this.told){this.told=true;this.madeN++;this.streak++;this.score+=this.pts;sound.swish();this.h.fill({fun:this.pts*2});this.h.learn(.05);
        this.h.status(e[2]?(this.pts===3?'Three, off the iron!':'In, off the iron.'):this.pts===3?`Nothing but net from ${this.from.toFixed(1)} m!`:'Nothing but net.',1700);this.draw();if(this.madeN%3===0)this.h.act('cheer',1.4);}}
    const b=this.ball,sp=Math.hypot(...b.v);M.position.set(...b.p);M.rotation.x+=b.v[2]*dt/BR;M.rotation.z-=b.v[0]*dt/BR;
    if(!this.told&&(b.v[1]<=0&&b.p[1]<this.court.y+1.4)&&!this.lost){this.lost=true;this.streak=0;this.draw();}
    // sent after it, he goes where it rolls to, not where it was; if he is steered away himself, he stops chasing
    if(this.go){const o=this.go;o.t+=dt;o.n+=dt;const near=Math.hypot(P.x-o.x,P.z-o.z)<1.1;if(o.n>30||(o.n>.4&&!P.path&&!near))this.go=null;else if(o.t>.35&&(near||Math.hypot(b.p[0]-o.x,b.p[2]-o.z)>.6)){o.t=0;o.x=b.p[0];o.z=b.p[2];this.h.walk(o.x,o.z);}}
    // he picks it up when he reaches it
    this.idle=(this.idle||0)+dt;if(this.idle>.7&&b.p[1]<this.court.y+1.7&&Math.hypot(b.p[0]-P.x,b.p[2]-P.z)<.85){this.has=true;this.lost=false;b.live=false;if(this.go){this.go=null;P.path=null;}this.draw();}
    else if(sp<.2&&this.idle>25){this.has=true;this.lost=false;this.draw();}}
}
