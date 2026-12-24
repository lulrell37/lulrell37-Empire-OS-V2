// Armour and arms worn on the body (tools/city/harness.py): every plate hangs on the bone it covers, so it moves as he does; the skirt of a tabard is pushed by
// the knees and a cape by his walk. The plates were cut to one man's bind pose; on anyone else each is moved onto their own limb (measured from their mesh).
import * as THREE from 'three';
import {FRONTS_GLB} from './frontsCatalog.js';import {loadParts} from './homeModels.js';
const V=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z),PI=Math.PI,cl=(v,a,b)=>v<a?a:v>b?b:v;
// the middle of the flesh on each bone in the bind pose, of the man the plates were cut to [x (his left), y, z]
const REF={spine_03:[0,1.362,-.144],pelvis:[0,.975,-.138],Head:[0,1.657,-.099],upperarm_l:[.261,1.349,-.148],lowerarm_l:[.506,1.387,-.111],thigh_l:[.114,.753,-.136],calf_l:[.179,.291,-.142],foot_l:[.231,-.036,-.078]};
const PART={chest:['spine_03'],tabard:['spine_03'],belt:['pelvis'],fauld:['pelvis'],skirtf:['pelvis'],skirtb:['pelvis'],cape:['spine_03'],spaulder:['upperarm',2],arm:['upperarm',2],vambrace:['lowerarm',2],gauntlet:['hand',2],glove:['hand',2],tasset:['thigh',2],cuisse:['thigh',2],greave:['calf',2],sabaton:['foot',2],
  // the Ossuary's dead (tools/city/marches_gear.py): bones hung on the bones, the man himself not shown (`bare`)
  b_ribs:['spine_03'],b_hips:['pelvis'],b_arm:['upperarm',2],b_fore:['lowerarm',2],b_hand:['hand',2],b_thigh:['thigh',2],b_shin:['calf',2],b_foot:['foot',2],m_bonecrown:['Head']};
export const BONES=['b_ribs','b_hips','b_arm','b_fore','b_hand','b_thigh','b_shin','b_foot'];
export const GRIP=V(.722,1.384,-.05);           // the middle of a closed fist in the bind pose; the hilt runs along z there
// what each piece of armour is made of (combatSim.js PIECES)
export const PIECE={helm:[],chest:['chest','fauld','spaulder','arm'],gauntlets:['vambrace','gauntlet'],greaves:['tasset','cuisse','greave','sabaton'],cape:['cape']};
// the look of each set: [metal, how rough, trim, cloth]
export const LOOK={hide:['#8a6a48',.9,'#4e3520','#7a5b3c'],bone:['#d8ccb0',.7,'#d8ccb0','#4e3520'],cross:['#c9ced4',.24,'#c69a45','#e9e4d8'],iron:['#4a4d52',.5,'#2c2e31','#40383a'],ash:['#2b2927',.62,'#7a3a1c','#2c2422'],bell:['#8b6a35',.38,'#3c4038','#4b4a34'],crown:['#d2a94c',.25,'#e6e8ea','#1d5a38'],
  levy:['#4b4640',.72,'#33302c','#4a4036'],spear:['#555a5e',.55,'#3a352e','#5a2a24'],quarry:['#5b5049',.75,'#3d332b','#5b4a36'],aldric:['#3a3633',.5,'#8c4a1f','#1f1a18'],warden:['#5f6a4e',.5,'#2f3a30','#2a2f28'],doom:['#6f7a74',.3,'#c69a45','#1f5c3a'],thorn:['#4a2a2c',.6,'#6b2f2a','#3a1a20'],hexer:['#3b3436',.6,'#5a3038','#2a2430'],
  // the wider Marches: the four masters' plate, and the rest of them
  marrow:['#a79a7c',.5,'#8a6a2c','#2b2622'],tide:['#7f8f8a',.34,'#5c6a4a','#24352f'],forge:['#3d3532',.52,'#8a4a22','#241a16'],glass:['#aebfca',.2,'#dfe9ef','#8fa6b4'],drowned:['#3e463e',.8,'#2c3329','#2c3a30'],reed:['#6a5c3a',.85,'#4a3f28','#5a5232'],toll:['#5c6268',.5,'#7a5a2a','#3c3f4a'],
  frost:['#8d9aa3',.55,'#6d7a84','#5c6872'],ogre:['#6a5a48',.9,'#3a3026','#57483a'],char:['#2a2422',.85,'#1e1917','#1d1816'],cinder:['#3b3430',.6,'#7a4422','#33231b'],emberp:['#2f2725',.7,'#8a4a1e','#4a1f14'],grave:['#5e5a50',.72,'#4a3c22','#37322b'],
  // Gotham (gothamPlay.js): the suits are dull hard rubber, not plate
  suit:['#1b1d20',.62,'#2c2f33','#121315'],bat:['#22252a',.6,'#6a5520','#0c0d10'],cat:['#121215',.42,'#3a3b40','#101014'],hunt:['#2c1f38',.58,'#8c8f96','#3a2350'],robin:['#5a1519',.55,'#1f3a24','#1c2f20'],batg:['#15161a',.55,'#8a6d22','#0d0e11'],batw:['#17171a',.5,'#7c1218','#5c0d14'],wing:['#15181f',.5,'#1f5fa8','#10131a'],
  plain:['#2b2c2e',.7,'#232324','#26272a'],jack:['#4b2a4a',.7,'#8a6a1e','#6d5a3a'],riddle:['#1d3a2a',.6,'#a4803a','#16241c'],fear:['#4c4636',.8,'#5b5648','#8f8264'],boss:['#26242a',.6,'#a4803a','#2a2a31'],green:['#2d3b28',.8,'#4a3d25','#33482c'],brute:['#3b3a38',.7,'#4c4a46','#2c3038'],cold:['#56646e',.5,'#8fb6c9','#73848f']};
const cache=new Map(),url=id=>{const [n,f]=id.split('~'),g=FRONTS_GLB['hw_'+n];return g&&(f&&g.lod||g.url);};
// the packed models stand on the ground at the middle of their own box; `origin` takes each back to where it was cut, on the body (or the grip of a sword)
const home=(id,ps)=>{const o=((FRONTS_GLB['hw_'+id.split('~')[0]]||{}).anchors||{}).origin;return o?ps.map(p=>({...p,local:new THREE.Matrix4().makeTranslation(-o[0],-o[1],-o[2]).multiply(p.local)})):ps;};
export const loadPiece=id=>{if(!cache.has(id)){const u=url(id);cache.set(id,u?loadParts(u).then(ps=>home(id,ps)).catch(e=>{console.warn('harness',id,e&&e.message);return [];}):Promise.resolve([]));}return cache.get(id);};
// boots, trousers and sleeves are thicker than the bare man the legs were cut to: [wider, taller, longer, the height that stays put (0 its foot, 1 its top)]
const FIT={sabaton:[1.24,1.62,1.2,0],greave:[1.13,1.24,1.1,1],cuisse:[1.07,1.04,1.07,.5]};
const fit=id=>{const F=FIT[id],g=FRONTS_GLB['hw_'+id];if(!F||!g||!g.anchors)return null;const [ox,oy,oz]=g.anchors.origin,y=-oy+g.size[1]*F[3];return new THREE.Matrix4().makeTranslation(-ox,y,-oz).multiply(new THREE.Matrix4().makeScale(F[0],F[1],F[2])).multiply(new THREE.Matrix4().makeTranslation(ox,-y,oz));};
const mats=new Map();
// the Savage Land's sets aren't metal: they wear the leather, fur and bone of the things made there. look -> [plates on the body, plates on the limbs, trim, cloth]
const SOFT={hide:['sv_hide_light','sv_hide','sv_hide','sv_hide_light'],bone:['sv_hide','sv_bone','sv_bone','sv_hide']},donor=new Map();let donors=null;
const softMats=()=>donors||(donors=Promise.all(['sv_saddle_l','hw_longbow'].map(id=>{const g=FRONTS_GLB[id];return g?loadParts(g.lod||g.url).then(ps=>{for(const p of ps)donor.set(p.mat.name.split('.')[0],p.mat);}):0;})).catch(e=>{donors=null;console.warn('harness soft',e&&e.message);}));
function soft(src,role,look,id){const n=SOFT[look][role===0?(/^(chest|helm)/.test(id)?0:1):role],d=donor.get(n);if(!d)return null;const k='soft-'+n+(role===3?'-c':'');if(mats.has(k))return mats.get(k);const m=d.clone();if(role===3)m.side=THREE.DoubleSide;mats.set(k,m);return m;}
function metal(src,look,paint,id=''){const n=src.name.split('.')[0],role=n==='hw_metal'?0:n==='hw_trim'?2:/tabard|velvet|mr_cloth/.test(n)?3:n==='hw_hood'?3:-1;if(role<0)return src;if(SOFT[look]){const q=soft(src,role,look,id);if(q)return q;}const L=LOOK[look]||LOOK.iron,c=role===0&&paint?paint:L[role],k=n+c+L[1];if(mats.has(k))return mats.get(k);const m=src.clone();m.color.set(c);if(role===0||role===2){m.metalness=.92;m.roughness=role?L[1]+.06:L[1];if(m.map)m.map=null;m.envMapIntensity=1.25;}else m.side=THREE.DoubleSide;mats.set(k,m);return m;}
// the cross cut into the steel and laid with gold (owner, 2026-12-17: "engrave the cross"): on the breastplate, and on the cap of each shoulder. Drawn in the
// plate's own metres, so it sits where a chisel put it: a groove that turns the light, a dark edge, gilding in the floor of it.
const ENG={chest:{up:.075,h:.088,w:.058,y:.055},spaulder:{up:.03,h:.046,w:.034,top:1}},engs=new Map(),_b=new THREE.Box3();
function engraved(m,id,p,far){const E=ENG[id];if(!E||m.metalness<.5)return m;const k=m.uuid+id+(far?1:0);if(engs.has(k))return engs.get(k);p.geo.boundingBox||p.geo.computeBoundingBox();const c=_b.copy(p.geo.boundingBox).applyMatrix4(p.local).getCenter(V());
  // to the cross's own axes: across, up, out of the plate
  const A=new THREE.Matrix4();if(E.top)A.set(0,0,1,-c.z, -1,0,0,c.x, 0,1,0,-c.y, 0,0,0,1);else A.makeTranslation(-c.x,-c.y-E.y,-c.z);A.multiply(p.local);const q=m.clone(),u={uEng:{value:A},uEs:{value:new THREE.Vector4(E.h,E.w,E.up*.32,E.h*.105)}};
  q.onBeforeCompile=s=>{Object.assign(s.uniforms,u);s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nuniform mat4 uEng;varying vec3 vEng;').replace('#include <begin_vertex>','#include <begin_vertex>\nvEng=(uEng*vec4(position,1.)).xyz;');
    s.fragmentShader=s.fragmentShader.replace('#include <common>',`#include <common>
varying vec3 vEng;uniform vec4 uEs;
float engArm(vec2 p,float l,float w){float f=w*(1.+.75*smoothstep(l*.55,l,abs(p.y)));return max(abs(p.x)-f,abs(p.y)-l);}
float engD(){vec2 p=vEng.xy;float d=min(engArm(p,uEs.x,uEs.w),engArm((p-vec2(0.,uEs.z)).yx,uEs.y,uEs.w));return vEng.z>0.?d:1.;}`)
     .replace('#include <color_fragment>',`#include <color_fragment>
float eD=engD(),eW=max(fwidth(eD),.0004);float eIn=1.-smoothstep(-eW,eW,eD+.0022),eRim=1.-smoothstep(.0014,.0014+2.*eW,abs(eD+.0006));if(eD<.02){diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.86,.60,.22),eIn*.9);diffuseColor.rgb*=1.-.72*eRim;}`)
     .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
if(eD<.02){float eH=.0024*smoothstep(-.0045,.0006,eD);vec3 eX=dFdx(-vViewPosition),eY=dFdy(-vViewPosition),eA=cross(eY,normal),eB=cross(normal,eX);float eT=dot(eX,eA);vec3 eG=sign(eT)*(dFdx(eH)*eA+dFdy(eH)*eB);normal=normalize(abs(eT)*normal-eG);}`);};
  q.customProgramCacheKey=()=>'engraved';engs.set(k,q);return q;}
export class Harness{
  constructor(fig){this.fig=fig;this.want=null;this.of=new Map();this.held={};this.sw={f:0,b:0,c:.1};this.t=Math.random()*9;}
  // w: {helm:'cross'|'hood'|'bellhelm'|'thorncrown', parts:['chest',…], look, looks:{chest:'iron'}, paint, r:'longsword', l:'kite'}
  async wear(w){this.want=w;const one=[...(w.helm?[LOOKHELM(w.helm)]:[]),...(w.parts||[]),...(w.r?[w.r]:[]),...(w.l?[w.l]:[])],ids=one.flatMap(i=>[i,i+'~far']);await Promise.all([...ids.map(loadPiece),...(SOFT[w.look]||Object.values(w.looks||{}).some(l=>SOFT[l])?[softMats()]:[])]);if(this.want!==w)return;this.P=new Map(await Promise.all(ids.map(async i=>[i,await loadPiece(i)])));for(const s of this.of.values())this.strip(s);this.of.clear();}
  strip(s){for(const o of s.all)if(o.parent)o.parent.remove(o);for(const h of s.hid)h.visible=true;for(const b of s.small)b.scale.setScalar(1);}
  off(){this.want=null;for(const s of this.of.values())this.strip(s);this.of.clear();}
  // a body has two models (near and far): each is dressed the first time it is shown
  dress(m){const far=m===((this.fig.userData.rigged||{}).models||{}).lod,G=id=>(far&&this.P.get(id+'~far'))||this.P.get(id)||[];const s={all:[],hid:[],small:[],skirt:[],cape:[],m},w=this.want,root=m.root;let sk=null;root.traverse(o=>{if(o.isSkinnedMesh&&!sk)sk=o.skeleton;});if(!sk)return s;const I=n=>sk.bones.findIndex(b=>b.name===n),D=this.measure(root,sk);
    const hang=(id,bone,look,flip,kind)=>{const i=I(bone);if(i<0)return;const base=bone.replace(/_[lr]$/,''),key=REF[base]?base:base+'_l',d=D[key]||V(),g=new THREE.Group();g.matrixAutoUpdate=false;const bind=new THREE.Matrix4();if(flip)bind.makeScale(-1,1,1);bind.multiply(new THREE.Matrix4().makeTranslation(d.x,d.y,d.z));const ft=fit(id);if(ft)bind.multiply(ft);if(bone==='Head'&&/^g_/.test(id)&&D.skull){const q=D.skull;bind.multiply(new THREE.Matrix4().makeTranslation(0,1.60,-.085)).multiply(new THREE.Matrix4().makeScale(q.x,q.y,q.z)).multiply(new THREE.Matrix4().makeTranslation(0,-1.60,.085));}g.matrix.multiplyMatrices(sk.boneInverses[i],bind);g.userData.base=g.matrix.clone();
      for(const p of G(id)){let mt=metal(p.mat,look,w.paint,id);if(w.cross&&/^hw_metal/.test(p.mat.name))mt=engraved(mt,id,p,far);const q=new THREE.Mesh(p.geo,mt);q.matrixAutoUpdate=false;q.matrix.copy(p.local);q.castShadow=true;q.receiveShadow=true;q.frustumCulled=false;q.userData.noMerge=true;g.add(q);}g.name='harness-'+id;sk.bones[i].add(g);s.all.push(g);if(kind)s[kind].push([g,id,d]);return g;};
    const L=id=>(w.looks&&w.looks[id])||w.look;
    for(const id of w.parts||[]){const [b,two]=PART[id]||[];if(!b)continue;for(const e of two?['l','r']:[''])hang(id,e?`${b}_${e}`:b,L(id),e==='r',/^skirt/.test(id)?'skirt':id==='cape'?'cape':null);}
    if(w.helm){hang(LOOKHELM(w.helm),'Head',w.helmLook||(LOOK[w.helm]||SOFT[w.helm]?w.helm:w.look),false);if(!w.hair)root.traverse(o=>{if((o.isSkinnedMesh||o.isGroup)&&/^hair_/.test(o.name)&&o.visible){o.visible=false;s.hid.push(o);}});}
    if(w.bare)root.traverse(o=>{if(o.isSkinnedMesh&&o.visible){o.visible=false;s.hid.push(o);}});
    // the open hand folds away inside the closed one
    if((w.parts||[]).some(p=>p==='gauntlet'||p==='glove'))for(const e of ['l','r']){const b=sk.bones[I('hand_'+e)];if(!b)continue;s.small.push(b);const k=.34;b.scale.setScalar(k);for(const g of b.children)if(g.name==='harness-gauntlet'||g.name==='harness-glove'){g.matrix.premultiply(new THREE.Matrix4().makeScale(1/k,1/k,1/k));}}
    const inHand=(id,e)=>{const i=I('hand_'+e),b=sk.bones[i];if(!b)return null;const g=new THREE.Group();g.matrixAutoUpdate=false;const k=b.scale.x||1,sg=e==='l'?1:-1,B=e==='l'&&SHIELD.has(id)?new THREE.Matrix4().makeBasis(V(-1,0,0),V(0,0,1),V(0,1,0)).setPosition(GRIP.x-.05,GRIP.y+.035,GRIP.z):new THREE.Matrix4().makeBasis(V(0,sg,0),V(0,0,1),V(sg,0,0)).setPosition(sg*GRIP.x,GRIP.y,GRIP.z);
      if(/bow$/.test(id))B.makeBasis(V(sg,0,0),V(0,0,1),V(0,-sg,0)).setPosition(sg*GRIP.x,GRIP.y,GRIP.z);   // a bow: its back away from him
      g.matrix.makeScale(1/k,1/k,1/k).multiply(sk.boneInverses[i]).multiply(B);for(const p of G(id)){const q=new THREE.Mesh(p.geo,metal(p.mat,w.rLook||w.look,null));q.matrixAutoUpdate=false;q.matrix.copy(p.local);q.castShadow=true;q.frustumCulled=false;q.userData.noMerge=true;g.add(q);}g.name='held-'+id;b.add(g);s.all.push(g);return g;};
    if(w.r)s.r=inHand(w.r,'r');if(w.l)s.l=inHand(w.l,'l');s.pel=sk.bones[I('pelvis')];s.knee=[sk.bones[I('calf_l')],sk.bones[I('calf_r')]];s.hip=[sk.bones[I('thigh_l')],sk.bones[I('thigh_r')]];s.chest=sk.bones[I('spine_03')];return s;}
  // how far this body's limbs lie from the ones the plates were cut to
  measure(root,sk){if(root.userData.limbs)return root.userData.limbs;const E={},n=sk.bones.map(b=>b.name);root.traverse(o=>{if(!o.isSkinnedMesh||/hair|eye|lash|brow/.test(o.name+(o.parent?o.parent.name:'')))return;const p=o.geometry.attributes.position,j=o.geometry.attributes.skinIndex,w=o.geometry.attributes.skinWeight,own=o.skeleton.bones;for(let i=0;i<p.count;i+=2){let m=0,mw=w.getX(i);if(w.getY(i)>mw){m=1;mw=w.getY(i);}if(w.getZ(i)>mw){m=2;mw=w.getZ(i);}if(w.getW(i)>mw)m=3;const b=own[j.getComponent(i,m)].name;if(!REF[b])continue;const e=E[b]||(E[b]=[9,9,9,-9,-9,-9]);for(let c=0;c<3;c++){const v=p.getComponent(i,c);if(v<e[c])e[c]=v;if(v>e[c+3])e[c+3]=v;}}});
    const out={};const H=E.Head;for(const k in REF){const e=E[k];if(!e)continue;const d=V((e[0]+e[3])/2-REF[k][0],(e[1]+e[4])/2-REF[k][1],(e[2]+e[5])/2-REF[k][2]);if(/arm/.test(k))d.x=0;else if(/thigh|calf/.test(k))d.y=0;else if(k==='pelvis'||k==='spine_03')d.set(0,0,d.z);else d.x=0;d.clampLength(0,.12);if(k==='foot_l')d.set(Math.max(-.12,Math.min(.12,(e[0]+e[3])/2-REF[k][0])),Math.max(-.05,Math.min(.2,e[1]+.17)),0);   // its height from this shoe's own sole (the plates were cut to his boots)
      out[k]=d;}
    if(H&&out.Head){const d=out.Head,g=(have,need)=>cl((need+.013)/have,1,1.3);out.skull=V(g(.1,(H[3]-H[0]-.012)/2),g(.185,H[4]-d.y-1.60),g(.120,-.085-(H[2]-d.z)));root.userData.headBox=H.map(v=>+v.toFixed(3));}   // half its width (less the ears), its crown, its back
    return root.userData.limbs=out;}
  // after the body is posed this frame. v = metres a second he moves forward
  after(dt,v=0){const b=this.fig.userData.rigged,m=b&&b.active;if(!m||!this.want||!this.P)return;let s=this.of.get(m);if(!s){s=this.dress(m);this.of.set(m,s);}this.now=s;this.t+=dt;for(const k of s.small)k.scale.setScalar(.34);
    if(s.skirt.length&&s.pel){m.root.updateMatrixWorld(true);const q=s.pel.getWorldQuaternion(new THREE.Quaternion()).invert(),an=s.knee.map((k,i)=>{const d=k.getWorldPosition(V()).sub(s.hip[i].getWorldPosition(V())).applyQuaternion(q);return d;});
      const f=an.map(d=>Math.atan2(this.fwd(s,d),Math.max(.05,-this.down(s,d))));const F=cl(Math.max(f[0],f[1],0)+.05,0,1.5),B=cl(Math.min(f[0],f[1],0)-.04-Math.min(.3,Math.abs(v)*.05),-1.5,0),k=1-Math.exp(-dt*16);this.sw.f+=(F-this.sw.f)*k;this.sw.b+=(B-this.sw.b)*k;
      for(const [g,id,d] of s.skirt){const a=id==='skirtf'?this.sw.f:this.sw.b+Math.sin(this.t*2.3)*.012;swing(g,a,V(0,1.02+d.y,-.137+d.z));}}
    if(s.cape.length&&s.chest){const q=s.chest.getWorldQuaternion(new THREE.Quaternion()),fy=this.fig.rotation.y,want=(this.astride?.66+Math.min(.34,Math.max(0,v)*.026):cl(.06+Math.max(0,v)*.11,0,.75))+Math.sin(this.t*2.9)*(.015+.02*Math.min(3,Math.abs(v))),k=1-Math.exp(-dt*6);const over=this.astride?0:this.clear(s,fy);const up=V(0,1,0).applyQuaternion(q),lean=Math.atan2(up.x*Math.sin(fy)+up.z*Math.cos(fy),up.y)-CHEST;this.sw.c+=(want-this.sw.c)*k;this.sw.c=Math.max(this.sw.c,Math.min(over,1.35));for(const [g,,d] of s.cape)swing(g,-this.sw.c+lean,V(0,1.44+d.y,-.27+d.z));}}
  // how far out from the shoulders the cape must hang to lie over the back skirt and the seat as they are now
  clear(s,fy){const [cg,,cd]=s.cape[0],sk=s.skirt.find(q=>q[1]==='skirtb');if(!sk)return 0;const g=sk[0];
    if(!g.userData.rim){const L=[],v=V(),bx=new THREE.Box3();for(const m of g.children){const p=m.geometry.attributes.position;for(let i=0;i<p.count;i+=3){v.fromBufferAttribute(p,i).applyMatrix4(m.matrix);L.push(v.clone());bx.expandByPoint(v);}}const n=6,h=(bx.max.y-bx.min.y)/n||1,R=[];for(const q of L){const i=Math.min(n-1,Math.floor((q.y-bx.min.y)/h));if(Math.abs(q.x)<.22&&(!R[i]||q.z<R[i].z))R[i]=q;}g.userData.rim=R.filter(Boolean);}
    const cb=cg.parent.matrixWorld,o=V(0,1.44+cd.y,-.27+cd.z).applyMatrix4(cg.userData.base).applyMatrix4(cb),w=V(),sn=Math.sin(fy),cs=Math.cos(fy);let a=0;
    for(const q of g.userData.rim){w.copy(q).applyMatrix4(g.matrix).applyMatrix4(g.parent.matrixWorld).sub(o);const back=-(w.x*sn+w.z*cs)+.05,down=-w.y;if(down>.15)a=Math.max(a,Math.atan2(back,down));}return a;}
  // pelvis bone's own axes to the figure's forward and down (its rest is tipped back .24 rad)
  fwd(s,d){return d.z*.97-d.y*-.24;}
  down(s,d){return d.y*.97+d.z*-.24;}
  // where the blade is now: hilt and point, in the world
  edge(len=.95){const s=this.now,g=s&&s.r;if(!g)return null;g.updateWorldMatrix(true,false);return [V(0,.1,0).applyMatrix4(g.matrixWorld),V(0,len,0).applyMatrix4(g.matrixWorld)];}
}
const HELMOF={marrow:'m_marrow',tide:'m_tide',forge:'m_forge',glass:'m_glass'},CHEST=-.20,SHIELD=new Set(['kite','heater','tower','round']),LOOKHELM=h=>HELMOF[h]?HELMOF[h]:['cross','iron','ash','bell','crown','bone'].includes(h)?'helm_'+h:h,_m=new THREE.Matrix4(),_r=new THREE.Matrix4();
// turn a hung piece about the body's side-to-side axis through a point of the bind pose
function swing(g,a,p){g.matrix.copy(g.userData.base).multiply(_m.makeTranslation(p.x,p.y,p.z)).multiply(_r.makeRotationX(-a)).multiply(_m.makeTranslation(-p.x,-p.y,-p.z));g.matrixWorldNeedsUpdate=true;}
// what his record says he wears
export function heroWear(rec){const A=rec.armour,w={parts:['tabard'],looks:{},look:'cross',paint:rec.paint||null,r:rec.weapon==='gauntlet'?null:rec.weapon,l:null};let first=null;for(const p in A)if(A[p]){const set=A[p][0];if(!first)first=set;if(p==='helm'){w.helm=set;w.helmLook=set;continue;}for(const q of PIECE[p]){w.parts.push(q);w.looks[q]=set;}if(p==='chest')w.look=set;}
  const chest=A.chest&&A.chest[0];if(chest==='cross')w.parts.push('belt','skirtf','skirtb');else w.parts=w.parts.filter(q=>q!=='tabard');if(!w.parts.includes('gauntlet'))w.parts.push('glove');w.rLook='cross';if(rec.engraved)w.cross=1;return w;}
