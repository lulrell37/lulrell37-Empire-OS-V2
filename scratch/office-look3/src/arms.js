// The weapons in the game (owner, 2026-12-22: "I want a weapon wheel like GTA"; 2026-12-25: "the characters hold 2 guns they have out and one
// goes on their back hanging off their shoulder"). What he carries is bag.js; the models are tools/weapons/arms.py; here is how they sit on his
// body (two hands on the gun by its own anchors, the other long gun slung across his back on a strap, the swap brought round from one to the
// other), the wheel, aiming over the shoulder, firing, reloading, and what a shot reaches. Children are never hit, and nobody is hurt but
// people of the street. main.js gives it what it owns (h) and calls update(dt) right after his body is posed.
import * as THREE from 'three';
import {ITEMS,AMMO} from './bag.js';import {ARMS_GLB} from './armsCatalog.js';
import {gripHand,openHands,bodyTurn,bonesOf} from './contact.js';import {armsSound} from './horns.js';
const V=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z),cl=(v,a,b)=>Math.max(a,Math.min(b,v)),PI=Math.PI,ease=t=>t*t*(3-2*t),wp=o=>o.getWorldPosition(V()),wrap=a=>((a+PI)%(2*PI)+2*PI)%(2*PI)-PI;
const SWAP=.55,RAISE=.16,CSS=`
#armw{position:fixed;inset:0;z-index:64;display:none;align-items:center;justify-content:center;background:radial-gradient(circle,rgba(6,8,12,.35),rgba(4,5,8,.78) 75%);touch-action:none}
#armw svg{width:min(88vmin,620px);height:min(88vmin,620px);overflow:visible}
#armw path.s{fill:rgba(16,20,28,.82);stroke:rgba(255,255,255,.14);stroke-width:1.5;cursor:pointer;transition:fill .12s}#armw path.s.on{fill:rgba(242,201,76,.88)}#armw path.s.no{opacity:.45}
#armw text{fill:#f3f5f8;font:700 13px system-ui,-apple-system,sans-serif;text-anchor:middle;pointer-events:none}#armw text.a{font-weight:600;font-size:12px;fill:#c9ced8}#armw text.t{font-size:22px;font-weight:800}
#armw image{pointer-events:none}
#armh{position:fixed;right:calc(18px + env(safe-area-inset-right));top:calc(96px + env(safe-area-inset-top));z-index:30;display:none;text-align:right;color:#fff;font:800 22px system-ui,-apple-system,sans-serif;text-shadow:0 2px 6px rgba(0,0,0,.7);pointer-events:none}
#armh small{display:block;font-size:12px;font-weight:600;opacity:.85}#armh img{height:34px;display:block;margin:0 0 2px auto;filter:drop-shadow(0 2px 4px rgba(0,0,0,.7))}
#arms-pad{position:fixed;inset:0;z-index:29;display:none;touch-action:none;cursor:none}
#armx{position:fixed;left:50%;top:50%;z-index:30;width:4px;height:4px;margin:-2px;border-radius:50%;background:#fff;box-shadow:0 0 0 1.5px rgba(0,0,0,.55);display:none;pointer-events:none}#armx.hit{background:#ff5148}
#armb{position:fixed;right:calc(16px + env(safe-area-inset-right));bottom:calc(150px + env(safe-area-inset-bottom));z-index:31;display:none;gap:10px;flex-direction:column;align-items:flex-end}
#armb button{width:58px;height:58px;border-radius:50%;border:1.5px solid rgba(255,255,255,.35);background:rgba(14,18,27,.72);color:#fff;font:800 11px system-ui,sans-serif;touch-action:none}#armb button.big{width:74px;height:74px;border-color:#f2c94c}#armb button.on{background:#f2c94c;color:#111}`;
// a gun's side view as a white cut-out, drawn from its own shape: the wheel's and the corner's picture
export function silhouette(root,w=220,h=96){const c=document.createElement('canvas');c.width=w;c.height=h;const x=c.getContext('2d'),b=new THREE.Box3().setFromObject(root),s=Math.min((w-8)/Math.max(.05,b.max.z-b.min.z),(h-8)/Math.max(.05,b.max.y-b.min.y)),oz=(w-(b.max.z-b.min.z)*s)/2,oy=(h-(b.max.y-b.min.y)*s)/2,v=V();
  x.fillStyle='#fff';x.strokeStyle='#fff';x.lineWidth=.6;root.updateMatrixWorld(true);root.traverse(o=>{if(!o.isMesh)return;const P=o.geometry.attributes.position,I=o.geometry.index,n=I?I.count:P.count;x.beginPath();for(let i=0;i<n;i+=3){for(let j=0;j<3;j++){v.fromBufferAttribute(P,I?I.getX(i+j):i+j).applyMatrix4(o.matrixWorld);const px=oz+(v.z-b.min.z)*s,py=h-oy-(v.y-b.min.y)*s;j?x.lineTo(px,py):x.moveTo(px,py);}x.closePath();}x.fill('nonzero');x.stroke();});return c.toDataURL();}
// a flat strap through a few points, its shape rewritten in place every frame
class Strap{constructor(n=30){this.n=n;const g=this.g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(new Float32Array((n+1)*6),3));g.setAttribute('normal',new THREE.BufferAttribute(new Float32Array((n+1)*6),3));const I=[];for(let i=0;i<n;i++){const a=i*2;I.push(a,a+1,a+2,a+1,a+3,a+2);}g.setIndex(I);
    this.m=new THREE.Mesh(g,new THREE.MeshStandardMaterial({color:0x17181a,roughness:.88,side:THREE.DoubleSide}));this.m.frustumCulled=false;this.m.castShadow=true;this.c=new THREE.CatmullRomCurve3([V(),V()],false,'centripetal');}
  set(pts,mid){this.c.points=pts;const P=this.g.attributes.position,N=this.g.attributes.normal,p=V(),t=V(),out=V(),side=V();for(let i=0;i<=this.n;i++){const u=i/this.n;this.c.getPoint(u,p);this.c.getTangent(u,t);out.copy(p).sub(mid);out.y*=.2;out.addScaledVector(t,-out.dot(t)).normalize();side.crossVectors(t,out).multiplyScalar(.019);
      P.setXYZ(i*2,p.x+side.x,p.y+side.y,p.z+side.z);P.setXYZ(i*2+1,p.x-side.x,p.y-side.y,p.z-side.z);N.setXYZ(i*2,out.x,out.y,out.z);N.setXYZ(i*2+1,out.x,out.y,out.z);}P.needsUpdate=N.needsUpdate=true;}}
export class Arms{
  // h: {scene, P, cam, camera, player(), bag(), who(), load(url), warm(list), status(t,ms), can(), people(), hurt(p,dmg,dir), blocks(), ground(x,z), heard(x,z,loud), scared(x,z), act(k,s), busyAct()}
  constructor(h){Object.assign(this,{h,g:new THREE.Group(),kits:{},wait:{},out:{},aim:0,wantAim:false,raise:0,pitch:0,cool:0,kick:0,swing:0,rel:0,wheel:false,icons:{},brass:[],fx:[],shots:0,hits:0,spread:0});this.g.name='arms';this.g.userData.areaShared=true;h.scene.add(this.g);
    const flash=this.flash=new THREE.Mesh(new THREE.PlaneGeometry(.34,.34),new THREE.MeshBasicMaterial({map:flashMap(),transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,toneMapped:false,side:THREE.DoubleSide}));flash.visible=false;const f2=flash.clone();f2.rotation.y=PI/2;flash.add(f2);this.g.add(flash);
    this.case=new THREE.InstancedMesh(new THREE.CylinderGeometry(.0048,.0048,.02,8),new THREE.MeshStandardMaterial({color:0xc99a3a,metalness:1,roughness:.3}),24);this.case.frustumCulled=false;this.case.count=0;this.g.add(this.case);
    this.dust=[...Array(6)].map(()=>{const m=new THREE.Sprite(new THREE.SpriteMaterial({map:puffMap(),transparent:true,depthWrite:false,opacity:0}));m.visible=false;this.g.add(m);return m;});this.ui();}
  bag(){return this.h.bag();}
  who(){return this.h.who();}
  held(){return this.bag().gun(this.who());}
  def(){const e=this.held();return e?ITEMS[e.id]:null;}
  any(){const b=this.bag().of(this.who());return Object.keys(b.on).length>0;}
  isGun(){const d=this.def();return !!(d&&d.mag);}
  // ---- the models: fetched the first time one is on him
  kit(id){if(this.kits[id])return this.kits[id];if(!this.wait[id]&&ARMS_GLB[id])this.wait[id]=this.h.load(ARMS_GLB[id].url).then(g=>{const s=g.scene||g;s.traverse(o=>{if(o.isMesh){o.castShadow=true;o.frustumCulled=false;}});this.kits[id]=s;this.icons[id]=silhouette(s);if(this.wheel)this.drawWheel();return this.h.warm&&this.h.warm([s]);}).catch(e=>{console.warn('weapon model failed',id,e&&e.message);delete this.wait[id];});return null;}
  // every gun that shows on him right now, each with its own mesh: in = how much it is in his hands (1) or on his back / away (0)
  sync(){const b=this.bag().of(this.who()),want={};for(const k of ['h1','h2','l1','l2','m'])if(b.on[k])want[k]=b.on[k].id;
    for(const k in this.out)if(this.out[k].id!==want[k]||this.out[k].who!==this.who()){this.g.remove(this.out[k].m);if(this.out[k].strap)this.g.remove(this.out[k].strap.m);delete this.out[k];}
    for(const k in want)if(!this.out[k]&&(k[0]==='l'||b.hand===k)){const s=this.kit(want[k]);if(!s)continue;const m=s.clone(),o=this.out[k]={id:want[k],who:this.who(),m,in:k===b.hand&&this.now?0:k===b.hand?1:0,long:k[0]==='l',q:new THREE.Quaternion()};this.g.add(m);if(o.long){o.strap=new Strap();this.g.add(o.strap.m);}}
    return b;}
  // ---- after his body is posed: the guns onto him, his hands onto the gun
  update(dt){const h=this.h,P=h.P,fig=h.player();if(!fig)return;const vis=fig.visible&&!(P.act&&P.act.hide)&&!P.downT&&!P.swimY&&h.shown();this.g.visible=vis;
    const b=this.sync(),d=this.def(),free=vis&&h.can()&&!h.busyAct();if(b.hand&&(!free||P.climb)){if(!h.busyAct())this.wantAim=false;}
    if(!d||!d.mag)this.wantAim=this.wantAim&&!!d&&!!d.mag;const aim=this.wantAim&&free?1:0;this.aim+=cl(aim-this.aim,-dt/RAISE,dt/RAISE);this.aim=cl(this.aim,0,1);
    this.cool=Math.max(0,this.cool-dt);this.kick*=Math.exp(-dt*9);this.spread*=Math.exp(-dt*3.2);if(this.swing>0)this.swing=Math.max(0,this.swing-dt/.5);
    if(this.rel>0){this.rel-=dt;if(this.rel<=0){this.rel=0;const n=this.bag().reload(this.who());armsSound.rack();if(d&&d.single&&n&&this.held().clip<d.mag&&this.bag().ammo(this.who(),d.ammo)&&!this.trig)this.rel=.5;}}
    if(this.trig&&d&&(d.auto||this.fresh)&&free)this.fire();this.fresh=false;
    if(vis)this.place(dt,b,free);if(this.gripped&&(!b.hand||!free||!vis)){openHands(fig);this.gripped=false;}this.effects(dt);this.now=true;this.hud(b,d,free);}
  place(dt,b,free){const h=this.h,P=h.P,fig=h.player(),B=bonesOf(fig);if(!B||B.simple){for(const k in this.out){this.out[k].m.visible=false;if(this.out[k].strap)this.out[k].strap.m.visible=false;}return;}
    const d=this.def(),up=V(0,1,0),gun=d&&d.mag,long=d&&d.type==='long',a=ease(this.aim);
    if(this.aim>0){const y=h.cam.yaw+PI;P.yaw=y;fig.rotation.y=y;}
    if(b.hand&&free&&gun)bodyTurn(fig,.05*a,(long?-.5:-.12)*(.35+.65*a),.04);fig.updateMatrixWorld(true);
    const y=fig.rotation.y,fw=V(Math.sin(y),0,Math.cos(y)),lf=V(Math.cos(y),0,-Math.sin(y)),S=wp(B.upperarm_r),C=wp(B.spine_03),pel=wp(B.pelvis),nk=wp(B.neck_01),deg=PI/180;
    // where the gun is held: low and across him, or up at the shoulder along the way he looks
    const pit=this.pitch+this.kick,look=fw.clone().multiplyScalar(Math.cos(pit)).addScaledVector(up,Math.sin(pit)),low=gun?fw.clone().multiplyScalar(Math.cos(40*deg)).addScaledVector(up,-Math.sin(40*deg)).addScaledVector(lf,long?.42:.12):fw.clone().multiplyScalar(.55).addScaledVector(up,.8);
    const at=(q,f,l,u)=>q.clone().addScaledVector(fw,f).addScaledVector(lf,l).addScaledVector(up,u);
    let dir=low.clone().lerp(look,gun?a:0).normalize(),hand=(long?at(S,.20,.12,-.30):gun?at(S,.24,.12,-.34):at(S,.18,-.04,-.42)).lerp(long?at(S,.27,.075,.02).addScaledVector(up,Math.sin(pit)*.12):at(S,.47,.17,.05).addScaledVector(up,Math.sin(pit)*.3),gun?a:0);hand.addScaledVector(dir,-this.kick*.5);
    if(this.rel>0&&gun){const k=Math.sin(Math.min(1,this.rel/.35)*PI/2);dir.addScaledVector(up,.35*k).addScaledVector(lf,.2*k).normalize();hand.addScaledVector(up,-.05*k);}
    if(!gun&&this.swing>0){const u=1-this.swing,w=u<.35?ease(u/.35):1-ease((u-.35)/.65)*1.0,s=u<.35?0:ease(Math.min(1,(u-.35)/.3));dir=fw.clone().multiplyScalar(-.5*w+1.1*s).addScaledVector(up,1*w+.1).addScaledVector(lf,-.8*w+.9*s).normalize();hand=at(S,-.05*w+.38*s,-.06*w+.12*s,.12*w-.12*s);}
    const base=new THREE.Matrix4(),quat=dd=>{const X=V().crossVectors(up,dd).normalize(),Y=V().crossVectors(dd,X);return new THREE.Quaternion().setFromRotationMatrix(base.makeBasis(X,Y,dd));};
    let n=0;for(const k of ['l1','l2','h1','h2','m']){const o=this.out[k];if(!o)continue;const on=k===b.hand&&free,A=ARMS_GLB[o.id].at;o.in=cl(o.in+(on?dt:-dt)/SWAP,0,1);const e=ease(o.in);
      if(!o.long&&!on&&o.in<=0){this.g.remove(o.m);delete this.out[k];continue;}
      // slung: flat across the back, the barrel down past the hip, the butt over the shoulder (a second one crosses the first, further out)
      const sd=n?1:-1,bd=up.clone().multiplyScalar(-.86).addScaledVector(lf,-.5*sd).normalize(),mid=A.muzzle?(A.muzzle[2]+(A.sling0?A.sling0[2]:0)*1.3)/2:0;let p1,q1;
      if(o.long){const X=fw.clone().multiplyScalar(-1),Y=V().crossVectors(bd,X).normalize();q1=new THREE.Quaternion().setFromRotationMatrix(base.makeBasis(V().crossVectors(Y,bd),Y,bd));p1=C.clone().addScaledVector(fw,-.17-.07*n).addScaledVector(up,-.02).addScaledVector(bd,-mid);if(!on)n++;}
      else{p1=pel.clone().addScaledVector(fw,-.12).addScaledVector(lf,-.13).addScaledVector(up,.06);q1=quat(up.clone().multiplyScalar(-.95).addScaledVector(fw,.3).normalize());}
      const q2=quat(dir),pos=p1.clone().lerp(hand,e).addScaledVector(lf,-.34*Math.sin(PI*e)).addScaledVector(up,.10*Math.sin(PI*e)),q=q1.clone().slerp(q2,e);
      o.m.position.copy(pos);o.m.quaternion.copy(q);o.m.visible=o.long||o.in>.12;
      if(on&&o.in>.12){this.gripped=true;const D=V(0,0,1).applyQuaternion(q),U=V(0,1,0).applyQuaternion(q),L=V(1,0,0).applyQuaternion(q),stock=/porter|longview/.test(o.id)&&o.id!=='g_longview',T=d.mag?stock?D:U.clone().addScaledVector(D,.32).normalize():D;
        const g=pos.clone().addScaledVector(D,d.mag?-.012:0).addScaledVector(U,d.mag?-.018:0),slip=gripHand(fig,g,T,L,'r');
        if(slip){o.m.position.addScaledVector(slip,e);pos.addScaledVector(slip,e);}
        // the other hand: out along the gun as far as his arm really goes; to the magazine while he reloads; under a pistol's grip
        if(d.mag&&(long||this.aim>.25||this.rel>0)&&e>.6||d.type==='melee'&&this.swing>0&&o.id==='m_bat'){const LS=wp(B.upperarm_l),len=(LS.distanceTo(wp(B.lowerarm_l))+wp(B.lowerarm_l).distanceTo(wp(B.hand_l)))*.96+.06,to=v=>pos.clone().addScaledVector(L,v[0]).addScaledVector(U,v[1]).addScaledVector(D,v[2]);
          const off=A.off||[0,0,.2],near=[0,off[1],.07];let u=1;while(u>0&&LS.distanceTo(to(off.map((v,i)=>near[i]+(v-near[i])*u)))>len)u-=.08;u=Math.max(0,u);let t=to(off.map((v,i)=>near[i]+(v-near[i])*u));
          if(this.rel>0){const w=Math.abs(Math.sin(this.rel*4.2)),mg=to([0,-.12,long?.09:-.01]);t=mg.lerp(at(pel,.16,.17,.05),w);}
          if(long||d.type==='melee')gripHand(fig,t,D,U.clone().multiplyScalar(-1),'l');else gripHand(fig,pos.clone().addScaledVector(D,.018).addScaledVector(L,.022).addScaledVector(U,-.03),U.clone().addScaledVector(D,.25).normalize(),L,'l');}}
      if(o.strap){const w=v=>V(v[0],v[1],v[2]).applyQuaternion(o.m.quaternion).add(o.m.position),s0=w(A.sling0),s1=w(A.sling1),R=wp(B.upperarm_r),Lp=wp(B.upperarm_l),mix=(p,q,t)=>p.clone().lerp(q,t),sh=on||sd<0?R:Lp,far=on||sd<0?Lp:R,top=mix(sh,nk,.42).addScaledVector(up,.075),chest=C.clone().addScaledVector(fw,.17).addScaledVector(up,-.02),rib=mix(far,pel,.45).addScaledVector(lf,(on||sd<0?1:-1)*.03),rf=rib.clone().addScaledVector(fw,.11);
        o.strap.m.visible=true;o.strap.set(on&&o.in>.5?[s0,mix(sh,pel,.25).addScaledVector(fw,-.12),mix(R,nk,.3).addScaledVector(fw,-.09).addScaledVector(up,.03),mix(Lp,nk,.45).addScaledVector(up,.07),mix(Lp,C,.45).addScaledVector(fw,.17),s1]:[s0,top.clone().addScaledVector(fw,-.09).addScaledVector(up,-.01),top,top.clone().lerp(chest,.35).addScaledVector(fw,.05),chest,rf,rib.clone().addScaledVector(fw,-.08),s1],C);}
    }}
  flashAt(p,q){this.flash.position.copy(p);this.flash.quaternion.copy(q);this.flash.rotateZ(Math.random()*6);this.flash.visible=true;this.flashT=.045;}
  // ---- what he does with it
  draw(slot){const b=this.bag();if(slot&&!b.of(this.who()).on[slot])return false;this.rel=0;this.trig=false;b.draw(this.who(),slot);if(slot)armsSound.draw();if(!slot)this.wantAim=false;return true;}
  swap(){if(this.bag().swap(this.who())){this.rel=0;armsSound.draw();return true;}return false;}
  setAim(on){if(on&&!this.isGun())return false;if(on&&!this.wantAim){this.pitch=cl(-(this.h.cam.pitch-.35)*.4,-.4,.3);this.h.P.path=null;}this.wantAim=!!on;return true;}
  turn(dx,dy){const z=(this.def()||{}).scope&&this.aim>.9?.3:1;this.h.cam.yaw-=dx*z;this.pitch=cl(this.pitch-dy*z,-1.1,.9);}
  trigger(on){this.trig=!!on;if(on)this.fresh=true;}
  reload(){const d=this.def(),e=this.held();if(!d||!d.mag||this.rel>0||e.clip>=d.mag)return false;if(!this.bag().ammo(this.who(),d.ammo)){this.h.status(`No ${AMMO[d.ammo].name.toLowerCase()} left.`,1800);return false;}this.rel=d.single?.55:d.type==='long'?1.7:1.25;armsSound.mag();return true;}
  fire(){const d=this.def(),h=this.h;if(!d||this.cool>0||this.rel>0&&!d.single)return false;const me=this.who();
    if(!d.mag){if(this.swing>0)return false;this.swing=1;this.cool=1/d.rate;armsSound.swing();const y=h.P.yaw,p=this.inFront(h.P.x,h.P.z,y,d.reach+.5);if(p)h.later(()=>{h.hurt(p,d.dmg,[Math.sin(y),Math.cos(y)],'melee');armsSound.thump();},210);h.scared(h.P.x,h.P.z,8);return true;}
    if(this.aim<.95){if(!this.wantAim)this.setAim(true);this.trig=d.auto?this.trig:false;this.fresh=false;if(!d.auto&&!this.queued){this.queued=true;h.later(()=>{this.queued=false;if(this.wantAim)this.fire();},190);}return false;}
    this.rel=0;if(!this.bag().fire(me)){this.cool=.35;armsSound.dry();this.trig=false;if(!this.reload())return false;return false;}
    this.cool=1/d.rate;this.shots++;const o=this.out[this.bag().of(me).hand],A=o&&ARMS_GLB[o.id].at,m=o?V(...A.muzzle).applyQuaternion(o.m.quaternion).add(o.m.position):V(h.P.x,h.P.y+1.4,h.P.z);
    armsSound.shot(d.type==='long'?d.pellets?'shell':d.dmg>60?'heavy':'rifle':d.dmg>40?'heavy':'hand');this.flash.position.copy(m);if(o)this.flash.quaternion.copy(o.m.quaternion);this.flash.rotateZ(Math.random()*6);this.flash.visible=true;this.flashT=.045;
    if(o&&A.eject&&o.id!=='g_sheriff'){const c=V(...A.eject).applyQuaternion(o.m.quaternion).add(o.m.position),r=V(-1,.7,-.2).applyQuaternion(o.m.quaternion);this.brass.push({p:c,v:r.multiplyScalar(1.6+Math.random()),t:0,r:Math.random()*6});if(this.brass.length>24)this.brass.shift();}
    if(h.fired)h.fired();const ray=this.sight(),sp=(d.pellets?.045:.004)+this.spread*.05,got=new Map();for(let i=0;i<(d.pellets||1);i++){const dir=ray.d.clone().add(V((Math.random()-.5)*2*sp,(Math.random()-.5)*2*sp,(Math.random()-.5)*2*sp)).normalize(),hit=this.trace(ray.o,dir,d.reach*4);if(hit.p){const far=hit.t/d.reach,dm=d.dmg*(far>1?Math.max(.25,1.35-far*.35):1)*(hit.head?2.4:1);got.set(hit.p,(got.get(hit.p)||0)+dm);}else if(hit.at){if(hit.board)hit.board.hit(hit.u,hit.v);this.puff(hit.at);}}if(h.landed)h.landed();
    for(const [p,dm] of got){this.hits++;h.hurt(p,Math.round(dm),[ray.d.x,ray.d.z],'shot');this.mark=.12;}
    this.kick+=d.kick*PI/180*1.4;this.pitch=cl(this.pitch+d.kick*PI/180*.45,-1.1,.9);h.cam.yaw+=(Math.random()-.5)*d.kick*PI/180*.5;this.spread=Math.min(1,this.spread+.12);h.heard(h.P.x,h.P.z,d);if(!d.auto)this.trig=false;return true;}
  sight(){const c=this.h.camera;return {o:c.getWorldPosition(V()),d:c.getWorldDirection(V())};}
  // a grown person of the street straight in front, in arm's reach
  inFront(x,z,y,r){let best=null,bd=r;for(const p of this.h.people()){const dx=p.x-x,dz=p.z-z,D=Math.hypot(dx,dz);if(D<bd&&Math.abs(wrap(Math.atan2(dx,dz)-y))<.9){bd=D;best=p;}}return best;}
  // the first thing along the shot past him: a person (a body, and a head on it), a building, the ground
  trace(o,d,max){let best={t:max,p:null,at:null};const skip=Math.max(0,V(this.h.P.x,o.y,this.h.P.z).sub(o).dot(d)-.1);
    for(const [x0,x1,z0,z1,top] of this.h.blocks()){let a=skip,b=best.t;const e=(p,v,lo,hi)=>{if(Math.abs(v)<1e-7){if(p<lo||p>hi)b=-1;return;}let s=(lo-p)/v,q=(hi-p)/v;if(s>q)[s,q]=[q,s];a=Math.max(a,s);b=Math.min(b,q);};e(o.x,d.x,x0,x1);e(o.z,d.z,z0,z1);e(o.y,d.y,-5,top);if(b>=a&&a>skip&&a<best.t)best={t:a,p:null,at:o.clone().addScaledVector(d,a)};}
    for(const q of this.h.boards?this.h.boards():[]){if(Math.abs(d.x)<1e-6)continue;const t=(q.x-o.x)/d.x;if(t<skip||t>best.t)continue;const u=(q.z-(o.z+d.z*t)),v=o.y+d.y*t-q.y;if(Math.abs(u)<=q.w&&Math.abs(v)<=q.h)best={t,p:null,at:o.clone().addScaledVector(d,t),board:q,u,v};}
    if(d.y<0){for(let t=skip+.5,s=.5;t<best.t;t+=s,s=Math.min(3,s*1.2)){const x=o.x+d.x*t,z=o.z+d.z*t,g=this.h.ground(x,z);if(o.y+d.y*t<g){best={t,p:null,at:V(x,g+.03,z)};break;}}}
    for(const p of this.h.people()){const g=this.h.ground(p.x,p.z),H=(p.tall||1)*1.78,dx=p.x-o.x,dz=p.z-o.z,D2=d.x*d.x+d.z*d.z;if(D2<1e-6)continue;const t=(dx*d.x+dz*d.z)/D2;if(t<skip||t>best.t)continue;const cx=o.x+d.x*t-p.x,cz=o.z+d.z*t-p.z,off=Math.hypot(cx,cz),yy=o.y+d.y*t-g,down=p.downT>0;if(down?off<.6&&yy<.45&&yy>-.1:off<(yy>H-.26?.13:.27)&&yy>0&&yy<H)best={t,p,head:!down&&yy>H-.26,at:null};}
    return best;}
  puff(at){const s=this.dust[this.di=((this.di||0)+1)%this.dust.length];s.position.copy(at);s.visible=true;s.userData.t=0;}
  effects(dt){if(this.flash.visible&&(this.flashT-=dt)<=0)this.flash.visible=false;for(const s of this.dust)if(s.visible){const t=s.userData.t+=dt*2.4;s.material.opacity=.55*Math.max(0,1-t);s.scale.setScalar(.12+.55*t);s.position.y+=dt*.25;if(t>=1)s.visible=false;}
    const m=new THREE.Matrix4(),q=new THREE.Quaternion(),e=new THREE.Euler(),one=V(1,1,1);this.brass=this.brass.filter(c=>c.t<6);this.brass.forEach((c,i)=>{c.t+=dt;const g=this.h.ground(c.p.x,c.p.z)+.006;if(c.p.y>g||c.v.y>0){c.v.y-=9.8*dt;c.p.addScaledVector(c.v,dt);c.r+=dt*22;if(c.p.y<g){c.p.y=g;if(c.v.y<-1){armsSound.ting();c.v.y*=-.32;c.v.x*=.5;c.v.z*=.5;}else c.v.set(0,0,0);}}m.compose(c.p,q.setFromEuler(e.set(PI/2,c.r,0)),one);this.case.setMatrixAt(i,m);});this.case.count=this.brass.length;if(this.brass.length)this.case.instanceMatrix.needsUpdate=true;}
  // the camera over his right shoulder while he aims (main.js calls it after its own); through the glass when the gun has a scope
  view(){if(this.aim<=0)return false;const h=this.h,c=h.camera,P=h.P,d=this.def()||{},a=ease(this.aim),y=h.cam.yaw+PI,p=this.pitch,fw=V(Math.sin(y)*Math.cos(p),Math.sin(p),Math.cos(y)*Math.cos(p)),rt=V(-Math.cos(y),0,Math.sin(y)),sc=d.scope&&this.aim>.98,o=V(P.x,P.y+1.52,P.z).addScaledVector(rt,sc?.1:.48).addScaledVector(fw,sc?.35:-1.75);
    if(!sc){const from=V(P.x,P.y+1.5,P.z),dir=o.clone().sub(from),L=dir.length();dir.normalize();for(const [x0,x1,z0,z1,top] of h.blocks())if(o.x>x0-.2&&o.x<x1+.2&&o.z>z0-.2&&o.z<z1+.2&&o.y<top){for(let k=L;k>.3;k-=.15){o.copy(from).addScaledVector(dir,k);if(!(o.x>x0-.2&&o.x<x1+.2&&o.z>z0-.2&&o.z<z1+.2))break;}}}
    const q0=c.quaternion.clone();c.position.lerp(o,a);c.lookAt(c.position.clone().add(fw));if(a<1)c.quaternion.slerpQuaternions(q0,c.quaternion.clone(),a);const f=this.fov0||(this.fov0=c.fov),want=sc?f/d.scope:f-6*a;if(Math.abs(c.fov-want)>.01){c.fov=want;c.updateProjectionMatrix();}this.zoomed=true;c.updateMatrixWorld(true);return true;}
  unview(){if(this.zoomed&&this.aim<=0){this.zoomed=false;this.h.camera.fov=this.fov0;this.h.camera.updateProjectionMatrix();}}
  // ---- the wheel: hold the button, slide to one, let go (or tap one)
  ui(){const st=document.createElement('style');st.textContent=CSS;document.head.appendChild(st);const mk=(id,html='')=>{const e=document.createElement('div');e.id=id;e.innerHTML=html;document.body.appendChild(e);return e;};
    this.wel=mk('armw');this.hel=mk('armh');this.xel=mk('armx');this.pad=mk('arms-pad');this.bel=mk('armb','<button data-k="wheel">GEAR</button><button data-k="reload">LOAD</button><button data-k="aim">AIM</button><button class="big" data-k="fire">FIRE</button>');
    this.pad.addEventListener('pointerdown',e=>{e.preventDefault();e.stopPropagation();this.pd={x:e.clientX,y:e.clientY};try{this.pad.setPointerCapture(e.pointerId);}catch(q){}if(e.pointerType==='mouse'&&e.button===0)this.trigger(true);});
    this.pad.addEventListener('pointermove',e=>{const m=e.pointerType==='mouse';if(!m&&!this.pd)return;const q=this.pd||{x:e.clientX,y:e.clientY},dx=document.pointerLockElement?e.movementX:e.clientX-q.x,dy=document.pointerLockElement?e.movementY:e.clientY-q.y;this.pd={x:e.clientX,y:e.clientY};this.turn(dx*.0032,dy*.0032);});
    for(const n of ['pointerup','pointercancel'])this.pad.addEventListener(n,e=>{if(e.pointerType!=='mouse')this.pd=null;if(e.button===0)this.trigger(false);if(e.button===2)this.setAim(false);});this.pad.addEventListener('contextmenu',e=>e.preventDefault());
    for(const b of this.bel.querySelectorAll('button')){const k=b.dataset.k;b.addEventListener('pointerdown',e=>{e.preventDefault();e.stopPropagation();if(k==='wheel')this.openWheel(true);else if(k==='aim')this.setAim(!this.wantAim);else if(k==='reload')this.reload();else this.trigger(true);});for(const n of ['pointerup','pointercancel','pointerleave'])b.addEventListener(n,()=>{if(k==='fire')this.trigger(false);});}
    this.wel.addEventListener('pointerdown',e=>{e.stopPropagation();if(e.target===this.wel)this.closeWheel(false);});this.wel.addEventListener('pointermove',e=>this.point(e.clientX-innerWidth/2,innerHeight/2-e.clientY,60));}
  openWheel(tap=false){if(this.wheel||!this.any()||!this.h.can())return false;this.wheel=true;this.tap=tap;this.trig=false;const b=this.bag();this.slots=b.wheel(this.who());this.sel=Math.max(0,this.slots.findIndex(s=>s.on));for(const s of this.slots)if(s.id)this.kit(s.id);this.wel.style.display='flex';this.drawWheel();return true;}
  // a direction from the middle picks the piece that way
  point(x,y,min=.45){if(!this.wheel||Math.hypot(x,y)<min)return;const n=this.slots.length,i=Math.round(((Math.atan2(x,y)+2*PI)%(2*PI))/(2*PI/n))%n;if(i!==this.sel){this.sel=i;armsSound.tick();this.drawWheel();}}
  closeWheel(take=true){if(!this.wheel)return;this.wheel=false;this.wel.style.display='none';const s=this.slots[this.sel];if(take&&s&&(s.slot===null||s.id)&&!s.on)this.draw(s.slot);}
  drawWheel(){const n=this.slots.length,R=270,r=118,p=(a,q)=>[Math.sin(a)*q,-Math.cos(a)*q].map(v=>v.toFixed(1)).join(' ');let o='';this.slots.forEach((s,i)=>{const m=i*2*PI/n,a=m-PI/n+.018,b=m+PI/n-.018,c=[Math.sin(m)*196,-Math.cos(m)*196];
      o+=`<path class="s${i===this.sel?' on':''}${s.slot!==null&&!s.id?' no':''}" data-i="${i}" d="M${p(a,r)}L${p(a,R)}A${R} ${R} 0 0 1 ${p(b,R)}L${p(b,r)}A${r} ${r} 0 0 0 ${p(a,r)}Z"/>`;
      if(s.id&&this.icons[s.id])o+=`<image href="${this.icons[s.id]}" x="${c[0]-58}" y="${c[1]-34}" width="116" height="50"${i===this.sel?' style="filter:brightness(.12)"':''}/>`;else o+=`<text x="${c[0]}" y="${c[1]}">${s.slot===null?'✊':s.id?'…':'—'}</text>`;
      if(s.id&&ITEMS[s.id].mag)o+=`<text class="a" x="${c[0]}" y="${c[1]+34}"${i===this.sel?' style="fill:#111"':''}>${s.clip} / ${s.left}</text>`;});
    const s=this.slots[this.sel],d=s&&s.id&&ITEMS[s.id];o+=`<text class="t" y="-4">${s&&s.name||'Empty'}</text><text class="a" y="20">${d?d.maker||({handgun:'Handgun',long:'Long gun',melee:'In the hand'})[d.type]:s&&s.slot===null?'Nothing in his hands':''}</text>`;
    this.wel.innerHTML=`<svg viewBox="-290 -290 580 580">${o}</svg>`;for(const e of this.wel.querySelectorAll('path'))e.addEventListener('pointerdown',ev=>{ev.stopPropagation();this.sel=+e.dataset.i;this.drawWheel();this.closeWheel(true);});}
  hud(b,d,free){const on=!!(b.hand&&free),e=this.held(),touch=on&&(this.touch!==undefined?this.touch:(this.touch=matchMedia('(pointer:coarse)').matches)),aim=this.wantAim&&on;
    const key=[on,on&&e.id,on&&e.clip,on&&d.mag&&this.bag().ammo(this.who(),d.ammo),!!this.icons[on&&e.id],this.rel>0].join();if(key!==this.hk){this.hk=key;this.hel.style.display=on?'block':'none';if(on)this.hel.innerHTML=(this.icons[e.id]?`<img src="${this.icons[e.id]}" alt="">`:'')+(d.mag?`${e.clip}<small>${this.rel>0?'Reloading':this.bag().ammo(this.who(),d.ammo)+' left'}</small>`:`<small>${d.name}</small>`);}
    const gear=free&&this.any()&&(this.touch!==undefined?this.touch:(this.touch=matchMedia('(pointer:coarse)').matches)),k2=[touch,aim,d&&d.mag,gear].join();if(k2!==this.k2){this.k2=k2;this.bel.style.display=gear?'flex':'none';   // GEAR is there whenever he carries something, not only once it is out: on a phone it is the only way to the wheel
      for(const q of this.bel.querySelectorAll('button')){const k=q.dataset.k;q.style.display=k!=='wheel'&&!touch||(k==='aim'||k==='reload')&&!(d&&d.mag)?'none':'';q.classList.toggle('on',k==='aim'&&!!aim);if(k==='fire')q.textContent=d&&d.mag?'FIRE':'HIT';}this.pad.style.display=aim?'block':'none';this.xel.style.display=aim?'block':'none';if(!aim)this.pd=null;}
    if(this.mark>0)this.mark-=.016;this.xel.classList.toggle('hit',this.mark>0);}
  // time slows while the wheel is open
  slow(dt){return this.wheel?dt*.12:dt;}
  // keys: Tab (hold) the wheel, X swaps, T aims, R reloads, right mouse aims, left fires
  key(code,down,rep){if(code==='Tab'){if(down&&!rep)return this.openWheel();if(!down&&this.wheel){this.closeWheel();return true;}return this.wheel;}if(!down)return false;if(rep||!this.held())return false;if(code==='KeyT')return this.setAim(!this.wantAim);if(code==='KeyR')return this.reload();if(code==='KeyX'){this.swap();return true;}if(code==='Escape'&&this.wantAim){this.setAim(false);return true;}return false;}
}
function flashMap(){const c=document.createElement('canvas');c.width=c.height=128;const x=c.getContext('2d');x.translate(64,64);for(let i=0;i<9;i++){x.rotate(PI*2/9+.13*(i%3));const L=26+((i*37)%36),g=x.createLinearGradient(0,0,L,0);g.addColorStop(0,'rgba(255,248,214,1)');g.addColorStop(.4,'rgba(255,190,90,.8)');g.addColorStop(1,'rgba(255,120,30,0)');x.fillStyle=g;x.beginPath();x.moveTo(0,-6);x.lineTo(L,0);x.lineTo(0,6);x.fill();}const g=x.createRadialGradient(0,0,0,0,0,26);g.addColorStop(0,'rgba(255,255,240,1)');g.addColorStop(1,'rgba(255,170,60,0)');x.fillStyle=g;x.beginPath();x.arc(0,0,26,0,7);x.fill();const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;return t;}
function puffMap(){const c=document.createElement('canvas');c.width=c.height=64;const x=c.getContext('2d');for(let i=0;i<16;i++){const a=i*2.4,r=10*Math.sqrt(i/16),g=x.createRadialGradient(32+Math.cos(a)*r,32+Math.sin(a)*r,0,32+Math.cos(a)*r,32+Math.sin(a)*r,18);g.addColorStop(0,'rgba(170,160,148,.28)');g.addColorStop(1,'rgba(170,160,148,0)');x.fillStyle=g;x.fillRect(0,0,64,64);}return new THREE.CanvasTexture(c);}
