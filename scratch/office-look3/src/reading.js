// He reads for real: an open book in both hands, his head down to it, a page turned now and then, until he moves or the sitting is over (things.js read()).
import * as THREE from 'three';import {layHand,openHands,bonesOf} from './contact.js';
const V=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z),ss=(a,b,v)=>{const t=Math.min(1,Math.max(0,(v-a)/(b-a)));return t*t*(3-2*t);},COVER={'Crowns, a history':'#5b1f24','The Long Road':'#2f4a3c','Night City, a thriller':'#1c2436'};
// one side of the open book: the block of pages, bowed from the gutter
function side(s,mat){const W=.135,H=.205,n=10,P=[],U=[],I=[];for(let i=0;i<=n;i++){const u=i/n,x=s*u*W,y=.018*Math.sin(Math.min(1,u*1.5)*Math.PI*.62)*(1-u*.35);for(const z of [-H/2,H/2]){P.push(x,y+.004,z);U.push(s>0?u:1-u,z>0?0:1);}}for(let i=0;i<n;i++){const a=i*2;s>0?I.push(a,a+1,a+2,a+1,a+3,a+2):I.push(a,a+2,a+1,a+1,a+2,a+3);}const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(U,2));g.setIndex(I);g.computeVertexNormals();return new THREE.Mesh(g,mat);}
let PAGE=null;function pageMat(){if(PAGE)return PAGE;const c=document.createElement('canvas');c.width=256;c.height=384;const x=c.getContext('2d');x.fillStyle='#efe8d8';x.fillRect(0,0,256,384);x.fillStyle='rgba(45,38,30,.62)';for(let r=0;r<27;r++){let p=30+(r%7===0?14:0);const end=r%7===6?150:226;while(p<end){const w=Math.min(end-p,8+((r*37+p*13)%26));x.fillRect(p,34+r*11.6,w,3.1);p+=w+5;}}x.fillRect(122,362,13,4);const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=4;return PAGE=new THREE.MeshStandardMaterial({map:t,roughness:.95,side:THREE.DoubleSide});}
export class Reading{
  constructor(h){this.h=h;this.g=null;this.t=0;}
  start(name,secs,done){this.stop();const g=this.g=new THREE.Group(),cov=new THREE.MeshStandardMaterial({color:COVER[name]||'#3a2c20',roughness:.6});for(const s of [-1,1]){const c=new THREE.Mesh(new THREE.BoxGeometry(.142,.003,.215),cov);c.position.x=s*.071;g.add(c,side(s,pageMat()));}
    this.leaf=side(1,pageMat());this.leaf.position.y=.002;g.add(this.leaf);g.traverse(o=>{if(o.isMesh)o.castShadow=true;});this.h.scene.add(g);this.t=0;this.secs=secs;this.done=done;this.x=this.h.P.x;this.z=this.h.P.z;this.fig=this.h.player();}
  get on(){return !!this.g;}
  stop(){if(!this.g)return;if(this.fig)openHands(this.fig);this.h.scene.remove(this.g);this.g.traverse(o=>{if(o.isMesh)o.geometry.dispose();});this.g=null;}
  update(dt){if(!this.g)return;const P=this.h.P,f=this.h.player();this.t+=dt;if(f!==this.fig||Math.hypot(P.x-this.x,P.z-this.z)>.25||P.downT>0){this.stop();this.done(false);return;}if(this.t>=this.secs){this.stop();this.done(true);return;}
    const b=bonesOf(f);if(!b||b.simple||!b.Head)return;const e=ss(0,.6,this.t)*(1-ss(this.secs-.5,this.secs,this.t)),y=f.rotation.y,fw=V(Math.sin(y),0,Math.cos(y)),rt=V(Math.cos(y),0,-Math.sin(y)),ch=(b.spine_03||b.Head).getWorldPosition(V()),at=ch.clone().addScaledVector(fw,.33);at.y=ch.y-.04-.25*(1-e)+Math.sin(this.t*1.3)*.004;
    this.g.position.copy(at);this.g.rotation.set(0,0,0);this.g.quaternion.setFromEuler(new THREE.Euler(.72,y+Math.PI,0,'YXZ'));   // tipped up to his eyes, the text the right way up for him
    const c=this.t%3.1,k=ss(2.3,3.0,c);this.leaf.rotation.z=k*Math.PI;this.leaf.visible=c>2.3&&c<3.02;
    // each hand on its own side of the open book: the palm to the cover, fingers under it, thumb over the page; the right one leaves to turn a leaf
    const Q=this.g.quaternion,up=V(0,0,-1).applyQuaternion(Q),nrm=V(0,1,0).applyQuaternion(Q),wide=V(1,0,0).applyQuaternion(Q);
    for(const [sd,s] of [['l',-1],['r',1]]){const to=at.clone().addScaledVector(wide,s*.088).addScaledVector(up,-.045).addScaledVector(nrm,-.019),al=up.clone().multiplyScalar(.86).addScaledVector(wide,-s*.5),out=nrm.clone();let c1=.16;
      if(sd==='r'&&c>2.1){const q=Math.sin(Math.min(1,(c-2.1)/1.0)*Math.PI);to.addScaledVector(wide,.07*q-.16*q*Math.max(0,(c-2.45)/.65)).addScaledVector(nrm,q*.075);out.addScaledVector(wide,-1.5*q);c1=.16+.5*q;}
      layHand(f,to,al,out,sd,c1);}
    b.Head.rotateX&&this.nod(b.Head,f,.42*e);}
  // his head tips down to the page, about his own left-right line whatever way the bone's own lines run
  nod(head,f,a){const q=head.parent.getWorldQuaternion(new THREE.Quaternion()),ax=V(1,0,0).applyQuaternion(f.getWorldQuaternion(new THREE.Quaternion())).applyQuaternion(q.invert());head.quaternion.premultiply(new THREE.Quaternion().setFromAxisAngle(ax.normalize(),a));}
}
