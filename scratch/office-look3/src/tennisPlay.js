// Tennis on the club's courts, played (tennis.js is the ball, the shots and the score): he runs to the ball by himself (or by the stick), holds ◀ ▶ to aim and
// presses HIT as the ring closes on the ball; to serve, once to throw it up and once at the top. The club's pro is across the net, for a hit or a match.
import * as THREE from 'three';
import {Match,BR,HL,HW} from './tennis.js';
const PI=Math.PI,V=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z),cl=(v,a,b)=>Math.max(a,Math.min(b,v)),ez=t=>t*t*(3-2*t);
export const PRO={name:'Elena, the club pro',skin:'#b9835a',hair:'#1d120c',gender:'f'};
// a racket: the butt of the grip is the origin, the head up +y, the strings' face to z
export function racket(color=0x14365e,trim=0xf2efe6){const g=new THREE.Group(),M=(c,r,m=0)=>new THREE.MeshStandardMaterial({color:c,roughness:r,metalness:m}),frame=M(color,.28,.25),band=M(trim,.35,.1),grip=M(0xf4f1ea,.85),dark=M(0x17181b,.5),str=M(0xe9e4cf,.5),add=(q,m)=>{const o=new THREE.Mesh(q,m);o.castShadow=true;g.add(o);return o;};
  const cy=.515,A=.132,B=.172,hp=(t,k=1)=>V(Math.cos(t)*A*k,cy+Math.sin(t)*B*k-(Math.sin(t)<0?.008*Math.sin(t)*Math.sin(t):0),0);
  // the hoop: a beam section swept round the oval, the bumper over its crown
  const hoop=(t0,t1,w,d,close)=>{const c=new THREE.CatmullRomCurve3(Array.from({length:49},(_,i)=>hp(t0+(t1-t0)*i/48)),close);const s=new THREE.Shape();s.absellipse(0,0,w,d,0,PI*2);return new THREE.ExtrudeGeometry(s,{steps:120,curveSegments:10,extrudePath:c,bevelEnabled:false});};
  add(hoop(0,PI*2,.0062,.0112,true),frame);add(hoop(PI*.3,PI*.7,.0074,.0122,false),band);
  // the throat: two arms running down into the shaft, a bridge across them
  for(const s of [-1,1]){const c=new THREE.CatmullRomCurve3([hp(-PI/2+s*.62),V(s*.052,.315,0),V(s*.024,.262,0),V(s*.0095,.215,0),V(s*.0075,.19,0)]);const q=new THREE.Shape();q.absellipse(0,0,.0062,.0105,0,PI*2);add(new THREE.ExtrudeGeometry(q,{steps:40,curveSegments:10,extrudePath:c}),frame);}
  // the handle: eight sides, wrapped, with the butt cap and the collar
  const oct=(r,y0,y1,m,k=1)=>{const o=add(new THREE.CylinderGeometry(r*k,r,y1-y0,8,1).rotateY(PI/8).scale(1.06,1,.92).translate(0,(y0+y1)/2,0),m);return o;};
  const wrap=[];for(let i=0;i<=44;i++)wrap.push(new THREE.Vector2(.0158+(i%4===0?-.0007:.0003),.008+i/44*.178));add(new THREE.LatheGeometry(wrap,8).rotateY(PI/8).scale(1.06,1,.92),grip);oct(.0186,-.004,.012,dark,.93);oct(.0166,.184,.196,dark,.86);
  // sixteen mains, nineteen crosses
  const P=[],tube=(a,b)=>{const d=b.clone().sub(a),L=d.length(),q=new THREE.CylinderGeometry(.00075,.00075,L,5,1);q.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0,1,0),d.normalize()));q.translate((a.x+b.x)/2,(a.y+b.y)/2,(a.z+b.z)/2);P.push(q);};
  for(let i=0;i<16;i++){const x=-A*.93+A*1.86*i/15,h=B*Math.sqrt(Math.max(0,1-(x/A)**2))*.985;tube(V(x,cy-h-.004,.0006),V(x,cy+h,.0006));}for(let i=0;i<19;i++){const y=-B*.93+B*1.86*i/18,w=A*Math.sqrt(Math.max(0,1-(y/B)**2))*.985;tube(V(-w,cy+y,-.0006),V(w,cy+y,-.0006));}
  const n=P.reduce((a,q)=>a+q.attributes.position.count,0),pos=new Float32Array(n*3),nor=new Float32Array(n*3),I=[];let o=0;for(const q of P){pos.set(q.attributes.position.array,o*3);nor.set(q.attributes.normal.array,o*3);for(const i of q.index.array)I.push(i+o);o+=q.attributes.position.count;}
  const s=new THREE.BufferGeometry();s.setAttribute('position',new THREE.BufferAttribute(pos,3));s.setAttribute('normal',new THREE.BufferAttribute(nor,3));s.setIndex(I);add(s,str);g.name='racket';return g;}
function felt(){const c=document.createElement('canvas');c.width=512;c.height=256;const g=c.getContext('2d');g.fillStyle='#d3e23c';g.fillRect(0,0,512,256);for(let i=0;i<5200;i++){g.strokeStyle=`rgba(${i%2?'245,255,150':'140,160,20'},.25)`;const x=(i*97.3)%512,y=(i*53.9)%256,a=i*2.4;g.beginPath();g.moveTo(x,y);g.lineTo(x+Math.cos(a)*4,y+Math.sin(a)*4);g.stroke();}
  g.strokeStyle='#f6f6ea';g.lineWidth=9;g.beginPath();for(let i=0;i<=512;i+=4){const y=128+58*Math.sin(i/512*PI*4);i?g.lineTo(i,y):g.moveTo(i,y);}g.stroke();const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=4;return t;}
// where the racket is through a stroke, in his own frame [right, forward, up]: the hand, down the shaft, the way the right palm looks
const K={ready:[[.10,.40,1.02],[-.30,.62,.72],[-.95,-.35,-.1]],
  fb:[[.60,-.26,1.12],[.42,-.72,.55],[.8,.58,.15]],fc:[[.52,.40,1],[.985,.12,.02],[-.1,1,.05]],ff:[[-.20,.34,1.50],[-.62,-.60,.45],[-.72,.40,-.55]],
  bb:[[-.40,.02,1.02],[-.62,-.70,.36],[.75,-.64,.05]],bc:[[-.36,.44,1],[-.985,.12,.02],[-.1,-1,.05]],bf:[[.34,.40,1.52],[.66,-.48,.56],[.55,.05,-.8]],
  sb:[[.36,-.12,1.62],[.10,-.62,.78],[-.92,.25,.25]],sc:[[.24,.30,2.02],[.06,.16,.98],[.05,1,-.16]],sf:[[-.26,.46,.92],[-.45,.30,-.84],[-.85,-.35,.35]],up:[[.30,.20,1.2],[.1,.55,.82],[-.95,.1,.1]]};
const mix=(a,b,t)=>a.map((q,i)=>q.map((v,j)=>v+(b[i][j]-v)*t));
export class TennisPlay{
  // h: {scene,P,cam,court:{x,z},y,player(),makePro(),grip(fig,at,dir,face,side),reach(fig,at,side),open(fig),body(fig,lean,turn,head),pose(fig,p,dt),status,sound,fill,skillOf(),learn(n),cheer(),save(),name(),clear()}
  constructor(h){this.h=h;this.on=false;this.t=0;const R=this.root=new THREE.Group();R.name='tennis';R.visible=false;R.userData.areaShared=true;R.userData.noMerge=true;this.R=[racket(0x14365e),racket(0x7d1f2b)];R.add(...this.R);
    const b=this.ball=new THREE.Mesh(new THREE.SphereGeometry(BR,28,20),new THREE.MeshStandardMaterial({map:felt(),roughness:.95,emissive:0x5a6608,emissiveIntensity:.35}));b.castShadow=true;b.scale.setScalar(1.55);R.add(b);
    const flat=(q,c,o)=>{const m=new THREE.Mesh(q,new THREE.MeshBasicMaterial({color:c,transparent:true,opacity:o,depthWrite:false}));R.add(m);return m;};
    this.dot=flat(new THREE.CircleGeometry(.10,24).rotateX(-PI/2),0x10202c,.42);this.spot=flat(new THREE.RingGeometry(.34,.42,40).rotateX(-PI/2),0xffe14d,.9);this.ring=flat(new THREE.RingGeometry(.92,1,56),0xffffff,.9);this.core=flat(new THREE.RingGeometry(.8,1,48),0xffe14d,.95);this.ring.material.depthTest=this.core.material.depthTest=false;this.ring.renderOrder=this.core.renderOrder=30;
    this.tp=new Float32Array(26*3);const tg=new THREE.BufferGeometry();tg.setAttribute('position',new THREE.BufferAttribute(this.tp,3));this.trail=new THREE.Line(tg,new THREE.LineBasicMaterial({color:0xe9f36b,transparent:true,opacity:.5}));this.trail.frustumCulled=false;R.add(this.trail);this.tn=0;h.scene.add(R);}
  ui(){if(this.el)return this.el;const e=document.createElement('div');e.id='tennis';e.innerHTML=`<style>#tennis{position:fixed;left:0;right:0;bottom:calc(92px + env(safe-area-inset-bottom));display:none;flex-direction:column;align-items:center;gap:9px;z-index:30;pointer-events:none;font:600 14px system-ui,sans-serif;color:#fff}#tennis button,#tennis .sc{pointer-events:auto;user-select:none;-webkit-user-select:none;touch-action:none}#tennis .row{display:flex;gap:9px;align-items:center}
#tennis .sc{position:fixed;top:calc(84px + env(safe-area-inset-top));left:50%;transform:translateX(-50%);background:rgba(9,20,34,.78);border-radius:14px;padding:8px 14px;text-align:center;line-height:1.35;min-width:170px}#tennis .sc b{font-size:15px}#tennis .sc td{padding:0 7px}#tennis button{border:0;border-radius:16px;background:rgba(9,20,34,.78);color:#fff;font:700 15px system-ui,sans-serif;min-width:52px;height:56px;padding:0 14px}#tennis button.on{background:#2f6fb2}#tennis .hit{background:#d3e23c;color:#1a220a;min-width:112px;height:66px;font-size:19px}#tennis .hit.now{box-shadow:0 0 0 5px rgba(211,226,60,.45)}@media (orientation:landscape) and (max-height:620px){#tennis{bottom:calc(14px + env(safe-area-inset-bottom));align-items:flex-end;padding-right:64px}}</style>
      <div class="sc" aria-live="polite"></div><div class="row"><button class="l" aria-label="Aim left">◀</button><button class="r" aria-label="Aim right">▶</button><button class="hit">HIT</button><button class="lob">Lob</button><button class="dn">Done</button></div>`;document.body.appendChild(e);const q=s=>e.querySelector(s),stop=ev=>{ev.preventDefault();ev.stopPropagation();};
    const hold=(b,dn,up)=>{b.addEventListener('pointerdown',ev=>{stop(ev);b.classList.add('on');dn();});for(const t of ['pointerup','pointercancel','pointerleave'])b.addEventListener(t,ev=>{stop(ev);b.classList.remove('on');up();});b.addEventListener('contextmenu',stop);},no=()=>{};
    hold(q('.hit'),()=>this.press(),no);hold(q('.lob'),()=>this.press(true),no);hold(q('.l'),()=>{this.L=1;},()=>{this.L=0;});hold(q('.r'),()=>{this.Rr=1;},()=>{this.Rr=0;});q('.dn').addEventListener('click',ev=>{ev.stopPropagation();this.stop();});
    this.key=ev=>{if(!this.on||/INPUT|TEXTAREA/.test((ev.target||{}).tagName||''))return;const d=ev.type==='keydown',k=ev.code;if(k==='Space'){if(d&&!ev.repeat)this.press();}else if(k==='KeyL'){if(d&&!ev.repeat)this.press(true);}else if(k==='ArrowLeft'||k==='KeyA')this.L=d?1:0;else if(k==='ArrowRight'||k==='KeyD')this.Rr=d?1:0;else return;ev.preventDefault();ev.stopPropagation();};addEventListener('keydown',this.key,true);addEventListener('keyup',this.key,true);return this.el=e;}
  start({rally=false,level=.5,court}={}){if(this.on)this.stop();const h=this.h,P=h.P;if(court)h.court=court;this.on=true;this.L=this.Rr=0;this.tn=0;this.level=level;this.rally=rally;const m=this.m=new Match({rally,level,games:3,skill:Math.min(10,h.skillOf()||0),rng:h.rng||Math.random}),c=h.court;
    P.path=null;P.onArrive=null;P.act=null;P.tennis=true;m.pl[0].x=cl(P.x-c.x,-7,7);m.pl[0].z=cl(P.z-c.z,2,16);m.pl[1].x=-3;m.pl[1].z=-HL-3;this.pro=this.pro||h.makePro();h.scene.add(this.pro);this.pro.visible=true;this.root.visible=true;const k=h.cam;this.was={yaw:k.yaw,pitch:k.pitch,dist:k.dist};k.yaw=0;k.pitch=.33;k.dist=8.6;k.loose=true;k.px=c.x;k.pz=c.z+HL-2.2;
    this.names(false);this.ui().style.display='flex';this.note='';h.status(rally?'A friendly hit. Press HIT as the ring closes on the ball.':'First to three games. Press HIT as the ring closes on the ball; hold ◀ ▶ to aim.',4600);this.draw();}
  names(v){for(const f of [this.h.player(),this.pro]){const l=f&&f.userData.label;if(l)l.visible=v;}}   // no name tags over the court
  stop(){if(!this.on)return;this.on=false;this.names(true);this.h.flood&&this.h.flood(null);const h=this.h,P=h.P,m=this.m;this.root.visible=false;this.el.style.display='none';P.tennis=false;if(this.pro){h.scene.remove(this.pro);this.pro.visible=false;}h.open(h.player());Object.assign(h.cam,this.was);h.cam.loose=false;
    if(!this.told){if(this.rally)h.status(`Good hit. Longest rally: ${m.best} shots.`,3600);else if(m.sc.over==null&&m.sc.gm[0]+m.sc.gm[1]>0)h.status(`You stop at ${m.sc.gm[0]} games to ${m.sc.gm[1]}.`,3200);}this.told=false;h.save();}
  press(lob=false){if(!this.on)return;const m=this.m;m.lob=lob;m.aim=this.aim();m.press();this.draw();}
  aim(){return cl((this.Rr?1:0)-(this.L?1:0)+(this.padX||0),-1,1);}
  pad(x,z){this.m.move=[x,z];this.padX=Math.abs(x)>.3?x:0;this.padT=.12;}
  draw(){const m=this.m,s=m.sc,n=this.h.name(),pt=i=>s.pt[i]>=3&&s.pt[1-i]>=3?(s.pt[i]>s.pt[1-i]?'AD':'40'):[0,15,30,40][Math.min(3,s.pt[i])];
    this.el.querySelector('.sc').innerHTML=this.rally?`<b>Rally ${m.run}</b><br>Longest ${m.best}`:`<table style="margin:auto"><tr><td>${s.server===0?'●':''}</td><td style="text-align:left">${n}</td><td><b>${s.gm[0]}</b></td><td>${pt(0)}</td></tr><tr><td>${s.server===1?'●':''}</td><td style="text-align:left">Elena</td><td><b>${s.gm[1]}</b></td><td>${pt(1)}</td></tr></table>`;
    this.el.querySelector('.hit').textContent=m.state==='ready'&&m.srv===0?'TOSS':m.state==='toss'&&m.srv===0?'SERVE':'HIT';}
  tell(e){const h=this.h,m=this.m,s=m.sc;switch(e[0]){
    case 'hit':h.sound.hit(e[2],e[1]);this.tn=0;if(e[1]===0&&e[3]!=null){if(e[3]>.86)h.status('Clean.',700);h.fill({fun:.5,energy:-.12});}if(this.rally)this.draw();break;
    case 'bounce':h.sound.bounce();break;case 'net':h.sound.net();break;case 'cord':h.sound.net();break;case 'toss':this.draw();break;
    case 'whiff':if(e[1]==='early')h.status('Swung early.',900);else h.status('Too late.',900);break;case 'fault':if(e[1]===1)h.status('Fault. Second serve.',1500);break;case 'call':h.status(e[1],1600);break;
    case 'point':{const me=e[1]===0,why={out:me?'Out! Your point.':'Out.',net:me?'She nets it. Your point.':'Into the net.',ace:me?'Ace!':'Ace. Too good.',winner:me?'Winner!':'Past you.','double fault':me?'Double fault. Your point.':'Double fault.'}[e[2]]||'';
      if(this.rally){h.status(m.best>5?`${why.replace(' Your point.','')} ${m.best} is the one to beat.`:why.replace(' Your point.',''),1500);h.learn(.03);}else{h.learn(me?.05:.03);h.status(e[3]==='game'?`${why} Game ${me?h.name():'Elena'}. ${s.gm[0]} to ${s.gm[1]}.`:e[3]==='match'?why:`${why} ${s.call()}.`,2300);if(me)h.fill({fun:2});}this.draw();break;}
    case 'match':{const me=e[1]===0;this.told=true;h.status(`Game and match, ${me?h.name():'Elena'}. ${s.gm[0]} games to ${s.gm[1]}.`,5200);h.fill({fun:me?20:9,energy:-8,hygiene:-10,social:8},'tennis');h.learn(me?.4:.2);if(me)h.cheer();this.endT=3.4;break;}}}
  update(dt){if(!this.on)return;const h=this.h,{P,cam}=h,c=h.court,m=this.m,y=h.y;if(P.mode!=='city'||Math.hypot(P.x-c.x,P.z-c.z)>40){this.stop();return;}this.t+=dt;
    if(this.padT>0){this.padT-=dt;if(this.padT<=0){m.move=null;this.padX=0;}}m.aim=this.aim();const st=m.state;for(const e of m.step(Math.min(dt,.05)))this.tell(e);if(m.state!==st)this.draw();
    if(this.endT>0){this.endT-=dt;if(this.endT<=0){this.endT=0;this.stop();return;}}
    // ---- the two of them: they run facing where they go, and square to the net to hit
    P.x=c.x+m.pl[0].x;P.z=c.z+m.pl[0].z;const figs=[h.player(),this.pro],b=m.b;h.flood&&h.flood([0,1].map(i=>[c.x+m.pl[i].x+2,y+6.5,c.z+m.pl[i].z+4]));
    for(const i of [0,1]){const p=m.pl[i],f=figs[i],face=i?0:PI,sp=Math.hypot(p.vx,p.vz),due=m.m&&m.last===1-i?m.m.t-m.T:9,busy=p.sw||due<.42||m.state==='toss'&&m.srv===i;let want=face;if(sp>1.3&&!busy){want=Math.atan2(p.vx,p.vz);const back=Math.cos(want-face);if(back<-.3)want=face;}
      p.yaw=p.yaw??face;const d=((want-p.yaw+PI)%(2*PI)+2*PI)%(2*PI)-PI;p.yaw+=d*(1-Math.exp(-(busy?16:9)*dt));f.position.set(c.x+p.x,y,c.z+p.z);f.rotation.y=p.yaw;const mv=sp>.7;if(i===0){P.yaw=p.yaw;P.y=y;if(mv)P.padMove={run:sp>3,t:.06};}else h.pose(f,{moving:mv,speed:sp>3?7:4.6},dt);this.stroke(i,f,p,b,y,c);}
    // ---- the ball, its shadow, its tail
    const bx=c.x+b.p[0],bz=c.z+b.p[2],B=this.ball;B.position.set(bx,y+b.p[1]+.012,bz);B.rotation.x+=b.v[2]*dt*3;B.rotation.z-=b.v[0]*dt*3;this.dot.position.set(bx,y+.016,bz);this.dot.scale.setScalar(1+b.p[1]*.16);this.dot.material.opacity=.42/(1+b.p[1]*.35);
    if(m.state==='play'){this.tp.copyWithin(3,0,75);this.tp.set([bx,y+b.p[1],bz],0);this.tn=Math.min(26,this.tn+1);this.trail.geometry.attributes.position.needsUpdate=true;}else this.tn=0;this.trail.geometry.setDrawRange(0,this.tn);
    // ---- the ring: it closes on the ball's meeting place; press as the two meet
    const mm=m.m,mine=m.state==='play'&&m.last===1&&mm&&!m.serving&&!(m.pl[0].sw),toss=m.state==='toss'&&m.srv===0;let left=null,at=null;if(mine){left=mm.t-m.T-.13;at=[c.x+mm.x,y+mm.y,c.z+mm.z];}else if(toss){left=.62-m.toss.t;at=[bx,y+b.p[1],bz];}
    const show=left!=null&&left>-.2&&left<1.4;this.ring.visible=this.core.visible=show;if(show){for(const r of [this.ring,this.core]){r.position.set(...at);r.quaternion.copy(h.camera.quaternion);}this.core.scale.setScalar(.17);this.ring.scale.setScalar(.17+Math.max(0,left)*.95);const ok=Math.abs(left)<.09;this.ring.material.color.set(ok?0x7dff7a:0xffffff);this.core.material.color.set(ok?0x7dff7a:0xffe14d);this.now(ok);}else this.now(false);
    this.spot.visible=!!mine&&!!m.pl[0].goal;if(this.spot.visible)this.spot.position.set(c.x+m.pl[0].goal.x,y+.02,c.z+m.pl[0].goal.z);
    // the camera stays behind him and leans the way he runs
    const k=1-Math.exp(-4*dt);cam.loose=true;cam.px+=(c.x+m.pl[0].x*.55-cam.px)*k;cam.pz+=(c.z+Math.max(5.5,Math.min(HL-1.6,m.pl[0].z-2.4))-cam.pz)*k;}
  now(v){if(v!==this._now){this._now=v;this.el.querySelector('.hit').classList.toggle('now',v);}}
  // his racket and arms at this moment
  stroke(i,f,p,b,y,c){const h=this.h,m=this.m,s=p.sw,hitT=s&&s.serve?.22:i?.2:.13;let k,turn=0,lean=.1,two=true,left=null;const due=m.m&&m.last===1-i&&m.state==='play'?m.m.t-m.T:9,at=q=>q.map(v=>[...v]);
    if(!s||!s.hit)p.side=due<8&&m.m?((m.m.x-(p.goal?p.goal.x:p.x))*(i?-1:1)>0):p.side??true;const A=p.side?['fb','fc','ff']:['bb','bc','bf'],by=cl(s&&s.hit?p.hy??1:m.m?m.m.y:1,.35,1.9);if(s&&s.hit&&p.hy==null)p.hy=cl(b.p[1],.35,1.9);if(!s)p.hy=null;
    if(m.state==='toss'&&m.srv===i){const u=ez(cl(m.toss.t/.5,0,1));k=mix(K.up,K.sb,u);turn=-.35*u;lean=-.1*u;two=false;left=[-.16,.42,1.05+cl(m.toss.t/.3,0,1)*.95];}
    else if(s&&s.serve){const t=s.t;if(t<hitT)k=mix(K.sb,K.sc,ez(t/hitT));else k=mix(K.sc,K.sf,ez(cl((t-hitT)/.3,0,1)));turn=.3*cl(t/.45,0,1);lean=.1+.22*cl(t/.45,0,1);two=false;}
    else if(s){const con=at(K[A[1]]);con[0][2]=by;if(s.t<hitT){const u=ez(cl(s.t/hitT,0,1));k=mix(K[A[0]],con,u);turn=(p.side?-.75:.7)*(1-u);}else{const u=ez(cl((s.t-hitT)/.3,0,1)),z=cl((s.t-.5)/.12,0,1);k=mix(con,K[A[2]],u);if(z>0)k=mix(k,K.ready,ez(z));turn=(p.side?.6:-.5)*u*(1-z);}two=!p.side;lean=.14;}
    else{const w=due<.75?ez(cl((.75-due)/.4,0,1)):0;k=mix(K.ready,K[A[0]],w);turn=(p.side?-.75:.7)*w;two=!p.side||w<.3;if(m.state==='ready'&&m.srv===i&&!m.toss){k=K.up;two=false;left=[-.16,.42,1.0];}}
    const yw=f.rotation.y,F=V(Math.sin(yw),0,Math.cos(yw)),Rt=V(-Math.cos(yw),0,Math.sin(yw)),W=q=>Rt.clone().multiplyScalar(q[0]).addScaledVector(F,q[1]).add(V(0,q[2],0)),big=(f.userData.tall||1);
    const o=V(c.x+p.x,y,c.z+p.z),hand=o.clone().add(W([k[0][0],k[0][1],k[0][2]*big])),d=W(k[1]).normalize(),n=W(k[2]);n.addScaledVector(d,-n.dot(d)).normalize();
    h.body(f,lean,turn,0);const Q=this.R[i],X=V().crossVectors(d,n).normalize(),slip=h.grip(f,hand,d,n,'r');if(slip&&slip.isVector3)hand.add(slip);if(left)h.reach(f,o.clone().add(W([left[0],left[1],left[2]*big])),'l');else if(two)h.grip(f,hand.clone().addScaledVector(d,p.side||!s&&due>.75?.17:.095),d,n,'l');
    Q.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(X,d,n));Q.position.copy(hand).addScaledVector(d,-.085);
    // before the serve the ball sits in his left hand
    if(m.state==='ready'&&m.srv===i&&left){const q=o.clone().add(W([left[0],left[1]+.05,left[2]*big+.03]));b.p=[q.x-c.x,q.y-y,q.z-c.z];}}
}
