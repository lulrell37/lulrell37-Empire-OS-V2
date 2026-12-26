// The bandana (owner, 2026-12-26: "i know we havent donclothes yet but we need to be able to put on bandana"). A square of printed cotton folded corner
// to corner, over the nose, tied behind the head; or pulled down round the neck. It is made to the face that wears it: the head's own points are
// measured, the cloth is drawn tight from the nose over the cheeks (it bridges the hollows, as cloth does), hangs from the nose and the chin to its
// corner, and is gathered into the knot. Up over the nose it hides his face: witnesses and the police know him by less (law.js), people he robs are
// more afraid (holdup.js menace). fitCloth() is sums only (test-bandana.mjs); FaceCover puts it on the man.
import * as THREE from 'three';import {reachTo,bonesOf} from './contact.js';
const PI=Math.PI,cl=(v,a,b)=>Math.min(b,Math.max(a,v)),ss=(a,b,v)=>{const t=cl((v-a)/(b-a),0,1);return t*t*(3-2*t);},wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
export const BANDANAS={black:['Black','#17181b'],red:['Dark red','#7d1719'],purple:['Purple','#4a2a80'],blue:['Blue','#1c3f86'],green:['Green','#1f5a37'],white:['White','#d9d6cd'],orange:['Orange','#b8551a'],yellow:['Yellow','#c4931c']};
// the outline of points [x,z] seen from the middle at angle a (0 = straight ahead, +z): the distance to their hull, 0 when there is none
function hull(P){P=[...P].sort((a,b)=>a[0]-b[0]||a[1]-b[1]);if(P.length<3)return P;const X=(o,a,b)=>(a[0]-o[0])*(b[1]-o[1])-(a[1]-o[1])*(b[0]-o[0]),half=L=>{const h=[];for(const p of L){while(h.length>1&&X(h[h.length-2],h[h.length-1],p)<=0)h.pop();h.push(p);}h.pop();return h;};return [...half(P),...half([...P].reverse())];}
function ray(H,a){const dx=Math.sin(a),dz=Math.cos(a);let best=0;for(let i=0;i<H.length;i++){const p=H[i],q=H[(i+1)%H.length],ex=q[0]-p[0],ez=q[1]-p[1],d=dx*ez-dz*ex;if(Math.abs(d)<1e-9)continue;const t=(p[0]*ez-p[1]*ex)/d,s=(p[0]*dz-p[1]*dx)/d;if(t>0&&s>=-1e-6&&s<=1+1e-6)best=Math.max(best,t);}return best;}
// skin: the head's own points, near: everything the cloth must clear below the chin (neck, collar), all [x,y,z] upright, face to +z, any unit.
// answers {pos, uv, idx, m} with m = one metre in that unit (a grown head is 0.2 m from nose to nape), or null when it isn't a head
export function fitCloth(skin,near=[],{mode='up',seg=128,rows=30,hair=[]}={}){
  if(skin.length<60)return null;let nose=null,lo=1e9,hi=-1e9;for(const p of skin){lo=Math.min(lo,p[1]);hi=Math.max(hi,p[1]);}
  const mx=skin.reduce((a,p)=>a+p[0],0)/skin.length,H=hi-lo;for(const p of skin)if(Math.abs(p[0]-mx)<H*.09&&(!nose||p[2]>nose[2]))nose=p;if(!nose)return null;
  let back=1e9;for(const p of skin)if(Math.abs(p[1]-nose[1])<H*.06)back=Math.min(back,p[2]);const m=(nose[2]-back)/.2;if(!(m>0))return null;
  let chin=nose[1];for(const p of skin)if(Math.abs(p[0]-nose[0])<.02*m&&p[2]>nose[2]-.055*m)chin=Math.min(chin,p[1]);chin=cl(chin,nose[1]-.1*m,nose[1]-.055*m);
  const cx=nose[0],cz=(nose[2]+back)/2-.01*m,neck=mode==='neck',Y=nose[1],deg=PI/180;
  // the two edges, by how far round: a straight fold over the nose and back under the ears' tops; the corner hangs in front, a narrow band behind
  const top=t=>{const a=Math.abs(t)/deg;return neck?chin-.03*m+.05*m*ss(35,140,a):Y+.021*m-.012*m*ss(12,60,a)-.006*m*ss(100,180,a);},
    bot=t=>{const a=Math.abs(t)/deg,band=neck?.03:.034+.014*(1-ss(95,170,a)),c=neck?chin-.155*m:chin-.082*m,k=cl(1-a/88,0,1);return Math.min(top(t)-band*m,(top(88*deg)-.05*m)*(1-k)+c*k+.012*m*Math.sin(k*PI)*(neck?0:-1));};
  const y1=Y+.03*m,y0=(neck?chin-.17*m:chin-.09*m),dy=.004*m,NY=Math.ceil((y1-y0)/dy)+1,NT=180,T=[],all=skin.concat(near);
  for(let j=0;j<NY;j++){const y=y1-j*dy,R=[];let w=.007*m,Q=[];const src=neck?(y>chin-.012*m?near.filter(p=>p[2]<cz+.075*m):all.filter(p=>p[1]<chin-.004*m)):y<chin+.012*m?all:skin;for(let k=0;k<4&&Q.length<10;k++,w*=1.7){Q=[];for(const p of src)if(Math.abs(p[1]-y)<w)Q.push([p[0]-cx,p[2]-cz]);}const hh=hull(Q);for(let i=0;i<NT;i++)R.push(hh.length>2?ray(hh,i/NT*2*PI):0);
    // over short hair, tied tight; long hair falls over it instead
    if(hair.length){const hq=[];for(const p of hair)if(Math.abs(p[1]-y)<.012*m&&p[2]<cz+.03*m)hq.push([p[0]-cx,p[2]-cz]);const hs=hull(hq);if(hs.length>2)for(let i=0;i<NT;i++){const a=Math.abs(wrap(i/NT*2*PI))/deg;if(a<75)continue;const q=ray(hs,i/NT*2*PI)-.004*m;if(q>R[i]&&q<R[i]+.045*m)R[i]=q;}}
    T.push(R);}
  // it hangs: from the nose down the cloth falls almost straight, tight round the sides and the back
  for(let j=1;j<NY;j++)for(let i=0;i<NT;i++){const a=Math.abs(wrap(i/NT*2*PI))/deg,y=y1-j*dy;if(y>(neck?chin-.03*m:Y))continue;const slope=neck?.8+.6*ss(50,110,a):.13+1.6*ss(62,105,a);T[j][i]=Math.max(T[j][i],T[j-1][i]-slope*dy);}
  const S=T.map((R,j)=>R.map((_,i)=>{let s=0,n=0;for(let b=-2;b<=2;b++){const q=T[cl(j+b,0,NY-1)];for(let a=-3;a<=3;a++){const k=1/(1+a*a*.4+b*b*.5);s+=q[(i+a+NT)%NT]*k;n+=k;}}return Math.max(s/n,T[j][i]);}));
  const at=(t,y)=>{const j=cl((y1-y)/dy,0,NY-1.001),i=((t/(2*PI)%1+1)%1)*NT,j0=j|0,i0=i|0,fj=j-j0,fi=i-i0,q=(a,b)=>S[a][b%NT];return (q(j0,i0)*(1-fi)+q(j0,i0+1)*fi)*(1-fj)+(q(j0+1,i0)*(1-fi)+q(j0+1,i0+1)*fi)*fj;};
  const pos=[],uv=[],idx=[],gap=(neck?.007:.0032)*m,side=.53*m,yP=bot(0);
  const fold=(t,v)=>{const a=Math.abs(t)/deg,s=t<0?1:0,g=ss(25,85,a);   // gathered towards the knot: long folds that run together; loose at the corner: soft flutes
    const w=Math.sin(v*PI*2*2.7+Math.sin(t*1.7+s)*1.5+s*1.9),w2=Math.sin(v*PI*2*5.3+t*2.3+s*4);
    return m*(g*(.0052*(.5+.5*w)**2.2+.0019*(.5+.5*w2))+(1-g)*(.0030*(.5+.5*Math.sin(v*11+a*.11+1+s*2.1))**2+.0072*v**1.6*(.5+.5*Math.sin(t*8.5+.7+v*.8))+.0016*(.5+.5*Math.sin(v*23-a*.16+s))*(1-v*.4)));};
  for(let r=-2;r<=rows+1;r++){const v=cl(r/rows,0,1),rim=r<0?-r:r>rows?r-rows:0;   // two turned-in rows at each edge: a hem with thickness
    for(let i=0;i<=seg;i++){const t=-PI+i/seg*2*PI,yt=top(t),yb=bot(t),y=yt+(yb-yt)*v+(rim?(r<0?-1:1)*.0014*m*rim:0),R=at(t,y)+gap+fold(t,v)-rim*.0016*m;
      pos.push(cx+Math.sin(t)*R,y,cz+Math.cos(t)*R);const s=t*.085*m;uv.push(((y-yP)+s)/Math.SQRT2/side,((y-yP)-s)/Math.SQRT2/side);}}
  const W=seg+1,rowsN=rows+4;for(let r=0;r<rowsN-1;r++)for(let i=0;i<seg;i++){const a=r*W+i,b=a+1,c=a+W,d=c+1;idx.push(a,c,b,b,c,d);}
  // the knot at the back and its two ends
  const ky=(top(PI)+bot(PI))/2,kr=at(PI,ky)+gap,add=(P,U,I)=>{const o=pos.length/3;P.forEach(p=>pos.push(...p));U.forEach(p=>uv.push(...p));I.forEach(i=>idx.push(o+i));};
  {const P=[],U=[],I=[],A=20,B=12;for(let b=0;b<=B;b++)for(let a=0;a<=A;a++){const u=a/A*2*PI,w=b/B*PI,k=1+.13*Math.sin(u*3+w*4)+.07*Math.sin(u*7-w*3);P.push([cx+Math.sin(w)*Math.cos(u)*.0165*m*k,ky+Math.cos(w)*.0135*m*k,cz-kr-.006*m-Math.sin(w)*Math.sin(u)*.0105*m*k]);U.push([a/A*.16,b/B*.12]);}for(let b=0;b<B;b++)for(let a=0;a<A;a++){const q=b*(A+1)+a;I.push(q,q+1,q+A+1,q+1,q+A+2,q+A+1);}add(P,U,I);}
  for(const s of [-1,1]){const P=[],U=[],I=[],N=14,K=6,L=(.088+.012*s)*m;for(let n=0;n<=N;n++){const e=n/N,x=s*(.006+.034*e+.006*Math.sin(e*4))*m,y=ky-L*(e*.92-.05*Math.sin(e*PI)),wid=(.009+.021*Math.sin(Math.min(1,e*1.35)*PI*.62))*m*(1-.55*ss(.72,1,e)),dx=.35*s;
      for(let k=0;k<=K;k++){const q=k/K-.5,z=cz-kr-.010*m-.010*m*Math.sin(e*2.4)-.0032*m*Math.sin(q*PI*3+e*3+s);P.push([cx+x+q*wid,y+q*wid*dx,z]);U.push([.2+q*wid/side,.3+e*L/side]);}}
    for(let n=0;n<N;n++)for(let k=0;k<K;k++){const q=n*(K+1)+k;I.push(q,q+1,q+K+1,q+1,q+K+2,q+K+1);}add(P,U,I);}
  return {pos,uv,idx,m,nose:Y,chin,R:at,cx,cz};}
// our own print: teardrops, small flowers, dots and a border along the edges of the square
let PRINT={};function print(key){if(PRINT[key])return PRINT[key];const N=2048,c=document.createElement('canvas');c.width=c.height=N;const x=c.getContext('2d'),col=BANDANAS[key][1],ink=key==='white'?'#20242c':'#e6e2d8';x.fillStyle=col;x.fillRect(0,0,N,N);x.strokeStyle=x.fillStyle=ink;x.lineCap='round';
  const dot=(a,b,r)=>{x.beginPath();x.arc(a,b,r,0,7);x.fill();},drop=(a,b,r,rot)=>{x.save();x.translate(a,b);x.rotate(rot);x.lineWidth=r*.1;for(const k of [1,.7]){x.beginPath();x.moveTo(0,-r*1.5*k);x.bezierCurveTo(r*1.1*k,-r*.7*k,r*k,r*.8*k,0,r*.85*k);x.bezierCurveTo(-r*1.05*k,r*.8*k,-r*.8*k,-r*.3*k,0,-r*1.5*k);x.stroke();}for(let i=0;i<5;i++)dot(Math.sin(i*1.26)*r*.27,r*.2+Math.cos(i*1.26)*r*.27,r*.09);dot(0,r*.2,r*.11);for(let i=0;i<9;i++){const q=-2.2+i*.55;dot(Math.sin(q)*r*1.18,r*.15-Math.cos(q)*r*-1.12,r*.055);}x.restore();},
    flower=(a,b,r)=>{for(let i=0;i<8;i++){x.save();x.translate(a,b);x.rotate(i*PI/4);x.beginPath();x.ellipse(0,-r*.62,r*.17,r*.36,0,0,7);x.fill();x.restore();}x.beginPath();x.lineWidth=r*.09;x.arc(a,b,r*1.12,0,7);x.stroke();dot(a,b,r*.16);};
  // the field: teardrops and flowers by turns, dots between; then a narrow band of diamonds, two fine lines, and a row of small drops inside it
  for(let i=0;i<9;i++)for(let j=0;j<9;j++){const a=264+i*190,b=264+j*190;(i+j)%2?flower(a,b,34):drop(a,b,40,(i*2+j)*PI/3);if(i<8&&j<8){dot(a+95,b+95,6);for(const [u,v] of [[0,-17],[0,17],[-17,0],[17,0]])dot(a+95+u,b+95+v,3.6);}if(i<8)dot(a+95,b,3.8);if(j<8)dot(a,b+95,3.8);}
  for(const q of [0,1,2,3]){x.save();x.translate(N/2,N/2);x.rotate(q*PI/2);x.translate(-N/2,-N/2);x.lineWidth=5;for(const [y,w] of [[36,6],[50,2.5],[128,2.5],[140,5]]){x.lineWidth=w;x.beginPath();x.moveTo(y,y);x.lineTo(N-y,y);x.stroke();}
    for(let i=0;i<31;i++){const a=89+i*62.33;x.save();x.translate(a,89);x.rotate(PI/4);x.fillStyle=ink;x.fillRect(-13,-13,26,26);x.fillStyle=col;x.fillRect(-7,-7,14,14);x.restore();x.fillStyle=ink;if(i<30)dot(a+31,89,5);}for(let i=0;i<27;i++)drop(172+i*65.5,176,15,PI);x.restore();}
  // worn: the ink a little uneven, the thread showing
  const im=x.getImageData(0,0,N,N),d=im.data;for(let i=0,p=0;i<d.length;i+=4,p++){const X=p%N,Z=(p/N)|0,w=1+.055*((X&1)-(Z&1))+.05*(Math.sin(X*.0065)*Math.sin(Z*.0085))+(((p*7919)%97)/97-.5)*.09;d[i]*=w;d[i+1]*=w;d[i+2]*=w;}x.putImageData(im,0,0);
  const t=new THREE.CanvasTexture(c);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=8;return PRINT[key]=t;}
let WEAVE=null;function weave(){if(WEAVE)return WEAVE;const c=document.createElement('canvas');c.width=c.height=64;const x=c.getContext('2d'),im=x.createImageData(64,64);for(let j=0;j<64;j++)for(let i=0;i<64;i++){const o=((i>>2)+(j>>2))&1,v=o?Math.sin((i%4+.5)/4*PI):Math.sin((j%4+.5)/4*PI),k=(j*64+i)*4;im.data[k]=im.data[k+1]=im.data[k+2]=70+150*v;im.data[k+3]=255;}x.putImageData(im,0,0);WEAVE=new THREE.CanvasTexture(c);WEAVE.wrapS=WEAVE.wrapT=THREE.RepeatWrapping;WEAVE.repeat.set(34,34);return WEAVE;}
const CLOTH={};export const cloth=k=>CLOTH[k]||(CLOTH[k]=new THREE.MeshStandardMaterial({map:print(k),bumpMap:weave(),bumpScale:.6,roughness:.94,metalness:0,side:THREE.DoubleSide}));
const isSkin=m=>/^skin|beard|mustache|goatee/i.test(m.name||''),isWear=m=>/cloth|outfit|^me_|collar|shirt/i.test(m.name||'');
// the points round one skeleton's head, upright, in the bone's own units. The bone's rest turn comes out of its bind matrix (a packed model's extra size too)
export function headPoints(meshes,bone){const skin=[],near=[],hair=[],v=new THREE.Vector3(),M=new THREE.Matrix4();let q=null;const anySkin=meshes.some(o=>[].concat(o.material).some(isSkin));
  for(const o of meshes){const B=o.skeleton.bones,h=B.indexOf(bone);if(h<0)continue;const mat=[].concat(o.material)[0],sk=anySkin?isSkin(mat):!/hair|brow|lash|eye|lens|glass/i.test(mat.name||''),wear=isWear(mat),hr=/hair|scalp/i.test(mat.name||'');if(!sk&&!wear&&!hr)continue;
    if(!q){const e=new THREE.Matrix4().copy(o.skeleton.boneInverses[h]),s=new THREE.Vector3(),p=new THREE.Vector3(),r=new THREE.Quaternion();e.decompose(p,r,s);q=r.invert();}
    M.multiplyMatrices(o.skeleton.boneInverses[h],o.bindMatrix);const G=o.geometry,P=G.attributes.position,I=G.attributes.skinIndex,W=G.attributes.skinWeight;if(!P||!I||!W)continue;const nk=B.findIndex(b=>/^neck/i.test(b.name));
    const pt=[],L=[];for(let i=0;i<P.count;i++){let wh=0,wn=0;for(let k=0;k<4;k++){const b=I.getComponent(i,k),w=W.getComponent(i,k);if(b===h)wh+=w;else if(b===nk)wn+=w;}
      v.fromBufferAttribute(P,i).applyMatrix4(M).applyQuaternion(q);pt.push([v.x,v.y,v.z]);const to=hr?(wh+wn>.4?hair:null):sk&&wh>.5?skin:near;L.push(to);if(to)to.push(pt[i]);}
    const X=G.index;if(X)for(let i=0;i<X.count;i+=3)for(let e=0;e<3;e++){const a=X.getX(i+e),b=X.getX(i+(e+1)%3);if(a<b)for(const f of [.25,.5,.75])if(L[a]&&L[b])(L[a]===L[b]?L[a]:near).push([0,1,2].map(k=>pt[a][k]*(1-f)+pt[b][k]*f));}}
  return {skin,near,hair,q};}
export function makeCloth(meshes,bone,key,mode){const {skin,near,hair,q}=headPoints(meshes,bone);if(!q||skin.length<60)return null;let hi=-1e9,lo=1e9,mx=0;for(const p of skin){hi=Math.max(hi,p[1]);lo=Math.min(lo,p[1]);mx+=p[0]/skin.length;}const H=hi-lo;
  const F=fitCloth(skin,near.filter(p=>Math.abs(p[0]-mx)<H*.62&&Math.abs(p[2])<H*.75&&p[1]<lo+H*.45&&p[1]>lo-H*.9),{mode,hair});if(!F)return null;
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(F.pos,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(F.uv,2));g.setIndex(F.idx);g.computeVertexNormals();
  const o=new THREE.Mesh(g,cloth(key));o.name='bandana';o.quaternion.copy(q).invert();
  // round the neck it goes with the neck, not with every turn of his head
  const S=meshes[0].skeleton,nb=S.bones.find(b=>/^neck/i.test(b.name));o.userData.bone=bone;if(mode==='neck'&&nb){o.updateMatrix();const M=new THREE.Matrix4().copy(S.boneInverses[S.bones.indexOf(bone)]).invert().premultiply(S.boneInverses[S.bones.indexOf(nb)]).multiply(o.matrix);M.decompose(o.position,o.quaternion,o.scale);o.userData.bone=nb;}o.castShadow=o.receiveShadow=true;o.frustumCulled=false;o.userData.fit=F;return o;}
const T=1.5;
export class FaceCover{
  // h: {P, player(), bag(), who(), status}
  constructor(h){this.h=h;this.on=[];this.t=0;this.move=null;this.key='';}
  rec(){const b=this.h.bag();return b?b.of(this.h.who()):null;}
  state(){const r=this.rec();return r&&r.face&&BANDANAS[r.face.c]?r.face:null;}
  options(){const s=this.state(),o=[];if(!s||s.k!=='up')o.push(['up','🧣 Bandana over his face']);if(!s||s.k==='up')o.push(['neck',s?'🧣 Pull the bandana down':'🧣 Bandana round his neck']);if(s)o.push(['off','🧣 Take the bandana off']);o.push(['colour','🎨 Bandana colour']);return o;}
  // up / neck / off, by his own hands: they go behind his head to tie it, or to his chin to pull it
  set(k,c){const r=this.rec();if(!r)return false;const was=this.state(),col=c||(was&&was.c)||r.bandana||'black';if(!BANDANAS[col])return false;const next=k==='off'?null:{k,c:col};r.bandana=col;if((was&&was.k)===(next&&next.k)&&was&&next&&was.c===col)return false;this.move={t:0,next,tie:!was||!next};this.h.P.path=null;return true;}
  toggle(){const s=this.state();return this.set(s&&s.k==='up'?'neck':'up');}
  wear(next){const r=this.rec();if(!r)return;if(next)r.face=next;else delete r.face;this.h.bag().save();this.t=0;}
  clear(){for(const o of this.on){o.removeFromParent();o.geometry.dispose();}this.on.length=0;}
  update(dt){const P=this.h.P,fig=this.h.player(),s=this.state();P.masked=!!(s&&s.k==='up');
    const key=s?s.k+s.c:'';if(key!==this.key){this.clear();this.key=key;this.t=0;}
    if(fig&&(this.t-=dt)<=0){this.t=.4;this.on=this.on.filter(o=>{let p=o.parent;while(p&&p!==fig)p=p.parent;if(!p){o.removeFromParent();o.geometry.dispose();}return !!p;});if(s)this.dress(fig,s);}
    const m=this.move;if(!m)return;m.t+=dt;if(!m.done&&m.t>=T*.55){m.done=true;this.wear(m.next);}if(m.t>=T||P.moving){if(!m.done)this.wear(m.next);this.move=null;return;}
    const b=fig&&bonesOf(fig);if(!b||b.simple||!b.Head)return;const e=ss(0,.3,m.t/T)*(1-ss(.72,1,m.t/T)),y=fig.rotation.y,w=o=>o.getWorldPosition(new THREE.Vector3()),hd=w(b.Head),f=m.tie?-.085:.105;
    for(const side of ['l','r']){const k=side==='l'?1:-1,sh=w(b['upperarm_'+side]),x=m.tie?.045:.05,up=m.tie?.055:.02,to=hd.clone().add(new THREE.Vector3(Math.sin(y)*f+Math.cos(y)*x*k,up+Math.sin(m.t*16+k)*.006,Math.cos(y)*f-Math.sin(y)*x*k)),rest=sh.clone().add(new THREE.Vector3(Math.sin(y)*.12+Math.cos(y)*.1*k,-.45,Math.cos(y)*.12-Math.sin(y)*.1*k));reachTo(fig,rest.lerp(to,e),e,side);}}
  // every body he has (close and far copies come and go): each head gets its own fit
  dress(fig,s){const by=new Map();fig.traverse(o=>{if(!o.isSkinnedMesh)return;const b=o.skeleton.bones.find(q=>q.name==='Head');if(b){if(!by.has(b))by.set(b,[]);by.get(b).push(o);}});
    for(const [b,L] of by){if(this.on.some(o=>o.userData.head===b))continue;const o=makeCloth(L,b,s.c,s.k);if(o){o.userData.head=b;o.userData.bone.add(o);this.on.push(o);}}}
}
