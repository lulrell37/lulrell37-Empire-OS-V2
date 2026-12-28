// A cape that is cloth, for the family in a fight (the cut cape is one stiff board: bent over a man it stood out behind him like a plank). Hung from the same place, the
// same width, length and stuff; it swings, falls over his back and to the floor, and lies over bodies, his own and the one he has hold of, never through them.
import * as THREE from 'three';
const V=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z),NX=9,NY=14,RX=33,N=NX*NY,H=1/100,CARRY=.82,SEWN=3;
const WIDE=[[0,.19],[.185,.25],[.435,.30],[1,.37]],half=v=>{for(let i=1;i<WIDE.length;i++)if(v<=WIDE[i][0]){const [a,p]=WIDE[i-1],[b,q]=WIDE[i];return p+(q-p)*(v-a)/(b-a);}return .37;};
// what it lies on: bone to bone, how thick, how far back of the bone (the back of a suit is thicker than the front of a spine)
const LIMB=[['pelvis','spine_02',.18,.055],['spine_02','spine_03',.160,.035],['spine_03','neck_01',.135,.045],['neck_01','Head',.085,0],['Head',null,.125,0],['upperarm_l','lowerarm_l',.078,0],['upperarm_r','lowerarm_r',.078,0],['lowerarm_l','hand_l',.06,0],['lowerarm_r','hand_r',.06,0],
  ['pelvis','thigh_l',.155,.03],['pelvis','thigh_r',.155,.03],['thigh_l','calf_l',.108,.01],['thigh_r','calf_r',.108,.01],['calf_l','foot_l',.082,0],['calf_r','foot_r',.082,0],['foot_l','ball_l',.06,0],['foot_r','ball_r',.06,0]];
// heavy matt cloth: three soft folds, none like the next, that run out toward the shoulders and the hem
const step01=(a,b,x)=>{x=Math.max(0,Math.min(1,(x-a)/(b-a)));return x*x*(3-2*x);},FOLD=[[.17,.085,1,.05],[.47,.13,.62,-.06],[.81,.10,.85,.02]];
const fold=(q,v)=>{let h=0;for(const [c,w,a,d] of FOLD){const x=(q-c-d*(v-.5)-.02*Math.sin(v*4+c*9))/(w*(.7+.5*v));h+=a*Math.exp(-x*x);}return h;};
const at=(o,v)=>v.setFromMatrixPosition(o.matrixWorld);
const bones=root=>root.userData.capeLimbs||(root.userData.capeLimbs=LIMB.map(([a,b,r,k])=>({a:root.getObjectByName(a),b:b&&root.getObjectByName(b),r,k})).filter(l=>l.a));
const _a=V(),_b=V(),_q=new THREE.Quaternion(),_m=new THREE.Matrix4(),_i=new THREE.Matrix4();
export class SoftCape{
  constructor(g,bat){this.g=g;this.bat=bat;const p=g.children[0],B=new THREE.Box3(),v=V(),P=p.geometry.attributes.position;for(let i=0;i<P.count;i++)B.expandByPoint(v.fromBufferAttribute(P,i).applyMatrix4(p.matrix));
    let z=0,n=0;for(let i=0;i<P.count;i++){v.fromBufferAttribute(P,i).applyMatrix4(p.matrix);if(v.y>B.max.y-.02){z+=v.z;n++;}}this.top=B.max.y;this.z=z/(n||1);this.x=(B.min.x+B.max.x)/2;this.len=(B.max.y-B.min.y)*1.1;
    this.p=new Float32Array(N*3);this.o=new Float32Array(N*3);this.on=false;this.left=0;
    const R=RX*NY,G=this.geo=new THREE.BufferGeometry(),uv=new Float32Array(R*4),ix=[];this.pos=new THREE.BufferAttribute(new Float32Array(R*6),3).setUsage(THREE.DynamicDrawUsage);this.nor=new THREE.BufferAttribute(new Float32Array(R*6),3).setUsage(THREE.DynamicDrawUsage);
    for(let j=0;j<NY;j++)for(let i=0;i<RX;i++)for(const s of [0,R]){const k=(j*RX+i+s)*2;uv[k]=(i/(RX-1)-.5)*2*half(j/(NY-1))/.3;uv[k+1]=j/(NY-1)*this.len/.3;}
    for(let j=0;j<NY-1;j++)for(let i=0;i<RX-1;i++){const a=j*RX+i,b=a+1,c=a+RX,d=c+1;ix.push(a,b,c,b,d,c,a+R,c+R,b+R,b+R,c+R,d+R);}
    G.setAttribute('position',this.pos);G.setAttribute('normal',this.nor);G.setAttribute('uv',new THREE.BufferAttribute(uv,2));G.setIndex(ix);
    const m=this.mesh=new THREE.Mesh(G,p.material);m.name='soft-cape';m.matrixAutoUpdate=false;m.castShadow=true;m.receiveShadow=false;/* thin cloth shades itself in stripes */m.frustumCulled=false;m.userData.noMerge=true;m.visible=false;g.add(m);}
  show(on){if(this.on===on)return;this.on=on;this.mesh.visible=on;for(const q of this.g.children)if(q!==this.mesh)q.visible=!on;this.fresh=on;}
  // where it hangs, in the world: the group as it was bound, on the bone as it is now. org = the feet, so the numbers stay small
  pins(M,org){for(let i=0;i<NX;i++){_a.set(this.x+(i/(NX-1)*2-1)*half(0),this.top,this.z).applyMatrix4(M).sub(org);const k=i*3;this.p[k]=this.o[k]=_a.x;this.p[k+1]=this.o[k+1]=_a.y;this.p[k+2]=this.o[k+2]=_a.z;}}
  step(dt,fig,root,other){this.show(true);const g=this.g,org=fig.position;g.parent.updateWorldMatrix(true,false);const M=_m.multiplyMatrices(g.parent.matrixWorld,g.userData.base),s=fig.scale.x||1,p=this.p,o=this.o;
    if(this.org){const dx=org.x-this.org.x,dy=org.y-this.org.y,dz=org.z-this.org.z;if(dx*dx+dy*dy+dz*dz>2.2)this.fresh=true;else for(let i=0;i<N;i++){const k=i*3;p[k]-=dx;p[k+1]-=dy;p[k+2]-=dz;o[k]-=dx;o[k+1]-=dy;o[k+2]-=dz;}}(this.org||(this.org=V())).copy(org);
    const pin=this.was||(this.was=new Float32Array(NX*3));if(!this.fresh)pin.set(p.subarray(0,NX*3));this.pins(M,org);const now=p.slice(0,NX*3);
    // most of his own travel it makes with him: heavy cloth, it swings a little behind, it is not left standing in the air
    if(!this.fresh){const d=[0,0,0];for(let i=0;i<NX*3;i++)d[i%3]+=(now[i]-pin[i])/NX*CARRY;for(let i=NX*3;i<N*3;i++){p[i]+=d[i%3];o[i]+=d[i%3];}}
    // near the shoulders it is cut and sewn to lie down his back: where those rows would be
    const S=this.S||(this.S=new Float32Array(SEWN*NX*3));for(let j=1;j<=SEWN;j++)for(let i=0;i<NX;i++){const v=j/(NY-1),k=((j-1)*NX+i)*3;_a.set(this.x+(i/(NX-1)*2-1)*half(v),this.top-v*this.len,this.z-.006*j).applyMatrix4(M).sub(org);S[k]=_a.x;S[k+1]=_a.y;S[k+2]=_a.z;}
    if(this.fresh){this.fresh=false;for(let j=1;j<NY;j++)for(let i=0;i<NX;i++){const k=(j*NX+i)*3,v=j/(NY-1);_a.set(this.x+(i/(NX-1)*2-1)*half(v),this.top-v*this.len,this.z-.08*v).applyMatrix4(M).sub(org);p[k]=o[k]=_a.x;p[k+1]=o[k+1]=Math.max(.02,_a.y);p[k+2]=o[k+2]=_a.z;}pin.set(now);}
    // stood up, it hangs behind him: whatever has swung round in front of his shoulders is on its way back, and if all of it has (put down somewhere else, turned at a stroke) it is hung afresh
    const e=M.elements,up=e[5]/s,bl=Math.hypot(e[8],e[10])||1;this.bx=-e[8]/bl;this.bz=-e[10]/bl;this.up=Math.max(0,Math.min(1,(up-.55)*4));let mx=0,mz=0,jump=0;for(let i=0;i<NX;i++){mx+=now[i*3]/NX;mz+=now[i*3+2]/NX;jump=Math.max(jump,Math.hypot(now[i*3]-pin[i*3],now[i*3+1]-pin[i*3+1],now[i*3+2]-pin[i*3+2]));}this.mx=mx-this.bx*.13*s;this.mz=mz-this.bz*.13*s;
    let front=0;if(this.up>.9)for(let i=NX*5;i<N;i++)if((p[i*3]-this.mx)*this.bx+(p[i*3+2]-this.mz)*this.bz<-.10*s)front++;this.ahead=front>(N-NX*5)*.45?(this.ahead||0)+dt:0;if(jump>.45*s||this.ahead>.12){this.ahead=0;this.fresh=true;this.show(true);return this.step(0,fig,root,other);}
    // the bodies it can touch
    const C=this.C||(this.C=[]);C.length=0;for(const r of [root,other])if(r){const z=r===root?s:1;for(const l of bones(r)){if(r===root&&l.a.name.startsWith('lowerarm'))continue;   /* his own forearms swept it up over a shoulder like a rope */at(l.a,_a).sub(org);if(l.b)at(l.b,_b).sub(org);else _b.copy(_a);let B=null;if(l.k){const q=l.a.getWorldQuaternion(_q),bk=this.back(l.a,r,q);_a.addScaledVector(bk,l.k*z);_b.addScaledVector(bk,l.k*z);if(r===root)B=bk;}C.push([_a.x,_a.y,_a.z,_b.x-_a.x,_b.y-_a.y,_b.z-_a.z,(l.r+.012)*z,B?B.x:0,B?B.y:0,B?B.z:0,B?1:0]);}}
    this.left=Math.min(.1,this.left+dt);const n=Math.max(1,Math.min(8,Math.round(this.left/H))),h=this.left/n;this.left=0;for(let q=1;q<=n;q++){const e=q/n;for(let i=0;i<NX*3;i++)p[i]=o[i]=pin[i]+(now[i]-pin[i])*e;this.sub(h,s,C);}
    this.lay(s,org);_i.copy(g.matrix);this.mesh.matrix.copy(g.parent.matrixWorld).multiply(_i).invert().multiply(_m.makeTranslation(org.x,org.y,org.z));this.mesh.matrixWorldNeedsUpdate=true;}
  // which way is backward of a trunk bone, from the pose the body was made in
  back(b,r,q){let v=b.userData.capeBack;if(!v){let sk=null;r.traverse(o=>{if(o.isSkinnedMesh&&!sk)sk=o.skeleton;});const i=sk?sk.bones.indexOf(b):-1;v=b.userData.capeBack=i>=0?V(0,0,-1).transformDirection((sk.tInverses||sk.boneInverses)[i]):V(0,0,0);}return v.clone().applyQuaternion(q);}
  sub(h,s,C){const p=this.p,o=this.o,g=9.8*h*h,keep=Math.pow(.03,h),lim=11*h,L=this.len*s/(NY-1);
    for(let i=NX;i<N;i++){const k=i*3;let a=(p[k]-o[k])*keep,b=(p[k+1]-o[k+1])*keep,c=(p[k+2]-o[k+2])*keep;const l=Math.hypot(a,b,c);if(l>lim){a*=lim/l;b*=lim/l;c*=lim/l;}if(b>1.8*h)b=1.8*h;o[k]=p[k];o[k+1]=p[k+1];o[k+2]=p[k+2];p[k]+=a;p[k+1]+=b-g;p[k+2]+=c;}
    if(this.up)for(let i=NX;i<N;i++){const k=i*3,d=(p[k]-this.mx)*this.bx+(p[k+2]-this.mz)*this.bz;if(d<0){const f=Math.min(.02,-d*.12)*this.up;p[k]+=this.bx*f;p[k+2]+=this.bz*f;}}
    const S=this.S;for(let j=1;j<=SEWN;j++){const w=.10*(1-(j-1)/SEWN);for(let i=0;i<NX;i++){const k=(j*NX+i)*3,q=((j-1)*NX+i)*3;for(let c=0;c<3;c++)p[k+c]+=(S[q+c]-p[k+c])*w;}}
    const link=(a,b,L,wa,push)=>{const i=a*3,j=b*3,x=p[j]-p[i],y=p[j+1]-p[i+1],z=p[j+2]-p[i+2],d=Math.sqrt(x*x+y*y+z*z)||1e-6;if(!push&&d<L)return;const f=(d-L)/d*(push||1),u=wa,w=1-wa;p[i]+=x*f*u;p[i+1]+=y*f*u;p[i+2]+=z*f*u;p[j]-=x*f*w;p[j+1]-=y*f*w;p[j+2]-=z*f*w;};
    // it keeps its width: gathered up, it opens again
    const wide=(a,b,L,f)=>{const i=a*3,j=b*3;let x=p[j]-p[i],y=p[j+1]-p[i+1],z=p[j+2]-p[i+2];const d=Math.sqrt(x*x+y*y+z*z)||1e-6;if(d>=L)return;const q=(d-L)/d*f*.5;x*=q;y*=q;z*=q;p[i]+=x;p[i+1]+=y;p[i+2]+=z;p[j]-=x;p[j+1]-=y;p[j+2]-=z;};
    // and hangs from both shoulders: a row that has slid off to one side comes back to the middle of his back
    if(this.up)for(let j=1;j<NY;j++){let m=0;for(let i=0;i<NX;i++){const k=(j*NX+i)*3;m+=((p[k]-this.mx)*this.bz-(p[k+2]-this.mz)*this.bx)/NX;}const lim=(.03+.09*j/(NY-1))*s,over=Math.abs(m)-lim;if(over<=0)continue;const f=-Math.sign(m)*Math.min(over*.10,.02*s)*this.up;for(let i=0;i<NX;i++){const k=(j*NX+i)*3;p[k]+=this.bz*f;p[k+2]-=this.bx*f;}}
    for(let it=0;it<5;it++){for(let j=0;j<NY;j++){const wd=2*half(j/(NY-1))*s/(NX-1);for(let i=0;i<NX;i++){const a=j*NX+i;if(j){link(a-NX,a,L,j===1?0:.42,1);if(i<NX-1)link(a,a+1,wd,.5,.55);}if(j>1)link(a-2*NX,a,2*L*.97,j===2?0:.4,.30);if(j>3)link(a-4*NX,a,4*L*.9,j===4?0:.4,.12);if(j&&i>1)wide(a-2,a,2*wd*.96,.5);if(j&&i>3)wide(a-4,a,4*wd*.92,.4);if(j&&i===NX-1)wide(a-i,a,i*wd*.84,.3);
          if(j&&i<NX-1){const D=Math.hypot(L,wd);link(a-NX,a+1,D*1.02,j===1?0:.5,.25);link(a-NX+1,a,D*1.02,j===1?0:.5,.25);}}}
      if(it>1)this.hit(C,s);}this.hit(C,s);this.hit(C,s);}
  hit(C,s){const p=this.p,o=this.o;for(let i=NX;i<N;i++){const k=i*3;for(const c of C){let x=p[k]-c[0],y=p[k+1]-c[1],z=p[k+2]-c[2];const l=c[3]*c[3]+c[4]*c[4]+c[5]*c[5],t=l>0?Math.max(0,Math.min(1,(x*c[3]+y*c[4]+z*c[5])/l)):0;x-=c[3]*t;y-=c[4]*t;z-=c[5]*t;const d=x*x+y*y+z*z;
      // his own back is one side only: cloth that a hard turn has carried into him, or through to his front, goes back the way it came, never out at the belly
      if(c[10]&&t>0&&t<1){const n=x*c[7]+y*c[8]+z*c[9],w=d-n*n,r2=c[6]*c[6];if(n<0&&w<r2*.8&&n>-.5*s){const f=(Math.sqrt(r2-w)-n)*.4;p[k]+=c[7]*f;p[k+1]+=c[8]*f;p[k+2]+=c[9]*f;o[k]+=c[7]*f;o[k+1]+=c[8]*f;o[k+2]+=c[9]*f;continue;}}
      if(d>=c[6]*c[6]||d<1e-9)continue;const f=c[6]/Math.sqrt(d)-1;p[k]+=x*f;p[k+1]+=y*f;p[k+2]+=z*f;o[k]+=(p[k]-o[k])*.2;o[k+1]+=(p[k+1]-o[k+1])*.2;o[k+2]+=(p[k+2]-o[k+2])*.2;}
      if(p[k+1]<.02){p[k+1]=.02;o[k]+=(p[k]-o[k])*.5;o[k+1]=.02;o[k+2]+=(p[k+2]-o[k+2])*.5;}}}
  // the drawn cloth: smooth across, with its gathers
  lay(s){const P=this.pos.array,Q=this.nor.array,R=RX*NY,W=this.w||(this.w=new Float32Array(R*3)),F=this.f||(this.f=new Float32Array(R*3)),p=this.e||(this.e=new Float32Array(N*3)),e2=this.e2||(this.e2=new Float32Array(N*3));p.set(this.p);
    // cloth this heavy takes no small crumples: evened out down and across, the shoulder line and the outer edges kept where they are
    for(let it=0;it<3;it++){e2.set(p);for(let j=1;j<NY;j++)for(let i=0;i<NX;i++){const k=(j*NX+i)*3;for(let c=0;c<3;c++){const m=e2[k+c],u=j<NY-1?(e2[k+c-NX*3]+e2[k+c+NX*3])/2:2*e2[k+c-NX*3]-e2[k+c-NX*6],w=i&&i<NX-1?(e2[k+c-3]+e2[k+c+3])/2:m;p[k+c]=m+(u-m)*(j<NY-1?.38:.3)+(w-m)*.34;}}}
    for(let j=0;j<NY;j++)for(let i=0;i<RX;i++){const u=i/(RX-1)*(NX-1),a=Math.min(NX-2,Math.floor(u)),t=u-a,r=j*NX,i0=(r+Math.max(0,a-1))*3,i1=(r+a)*3,i2=(r+a+1)*3,i3=(r+Math.min(NX-1,a+2))*3,k=(j*RX+i)*3;for(let c=0;c<3;c++){const A=p[i0+c],B=p[i1+c],C=p[i2+c],D=p[i3+c];W[k+c]=B+.5*t*(C-A+t*(2*A-5*B+4*C-D+t*(3*(B-C)+D-A)));}}
    const norm=(S,O)=>{for(let j=0;j<NY;j++)for(let i=0;i<RX;i++){const k=(j*RX+i)*3,l=(j*RX+Math.max(0,i-1))*3,r=(j*RX+Math.min(RX-1,i+1))*3,u=(Math.max(0,j-1)*RX+i)*3,d=(Math.min(NY-1,j+1)*RX+i)*3,ax=S[r]-S[l],ay=S[r+1]-S[l+1],az=S[r+2]-S[l+2],bx=S[d]-S[u],by=S[d+1]-S[u+1],bz=S[d+2]-S[u+2];let x=ay*bz-az*by,y=az*bx-ax*bz,z=ax*by-ay*bx;const n=Math.hypot(x,y,z)||1;O[k]=x/n;O[k+1]=y/n;O[k+2]=z/n;}};
    // a bat's hem is cut in four arches between points
    if(this.bat)for(let i=0;i<RX;i++){const c=Math.pow(Math.sin(i/(RX-1)*4*Math.PI)**2,.35),l=((NY-1)*RX+i)*3,m=l-RX*3,n=m-RX*3;for(let q=0;q<3;q++){W[l+q]+=(W[m+q]-W[l+q])*.72*c;W[m+q]+=(W[n+q]-W[m+q])*.30*c;}}
    norm(W,F);for(let j=0;j<NY;j++){const v=j/(NY-1),am=.040*step01(.02,.5,v)*(1-.45*step01(.7,1,v))*s;for(let i=0;i<RX;i++){const k=(j*RX+i)*3,q=i/(RX-1),w=am*fold(q,v)+.02*step01(.03,.25,v)*s;for(let c=0;c<3;c++)P[k+c]=W[k+c]+F[k+c]*w;if(P[k+1]<.008)P[k+1]=.008;}}
    norm(P,Q);const T=.005*s;for(let i=0;i<R*3;i++){const n=Q[i];P[R*3+i]=P[i]-n*T;Q[R*3+i]=-n;P[i]+=n*T;}this.pos.needsUpdate=this.nor.needsUpdate=true;}
  off(){this.show(false);this.org=null;}
  free(){this.geo.dispose();}
}
