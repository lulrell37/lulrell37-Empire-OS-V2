// The height chart in Create-A-Sim (owner, 2026-12-26: "lets add a height cart in creat a sim you you can see how tall they are"): a measuring board standing beside them, feet and inches on one
// side and centimetres on the other, and a gold pointer resting on the top of the head that says the number. It stands exactly as far from the camera as they do, so what it reads is true.
import * as THREE from 'three';
const TOP=2.75,W=.2,PX=1200,IN=.0254;
export const feet=m=>{const i=Math.round(m/IN);return `${Math.floor(i/12)}'${i%12}"`;};
export const tallText=m=>`${feet(m)} · ${Math.round(m*100)} cm`;
const canvas=(w,h)=>{const c=document.createElement('canvas');c.width=w;c.height=h;return c;},FONT='600 ',FF='px system-ui,"Segoe UI",Roboto,sans-serif';
function board(){const w=Math.round(W*PX),h=Math.round(TOP*PX),c=canvas(w,h),g=c.getContext('2d'),y=m=>h-m*PX;g.fillStyle='#e9e4d8';g.fillRect(0,0,w,h);
  // every other foot a shade deeper, the way a painted board has it
  for(let f=1;f*12*IN<TOP;f+=2){g.fillStyle='#dcd5c4';g.fillRect(0,y((f+1)*12*IN),w,12*IN*PX);}
  g.textBaseline='middle';for(let i=1;i*IN<TOP;i++){const big=i%12===0,half=i%6===0;g.fillStyle=big?'#b3261e':'#2b2a27';g.fillRect(0,y(i*IN)-(big?3:1.5),big?w*.46:half?w*.24:w*.14,big?6:3);if(big){g.font='800 '+66+FF;g.textAlign='left';g.fillText(i/12+"'",w*.18,y(i*IN)-42);}else if(i%3===0){g.font=FONT+25+FF;g.textAlign='left';g.fillText(i%12+'"',half?w*.26:w*.17,y(i*IN));}}
  for(let q=1;q<TOP*100;q++){const ten=q%10===0,five=q%5===0;g.fillStyle='#2b2a27';const l=ten?w*.2:five?w*.13:w*.07;g.fillRect(w-l,y(q/100)-1,l,ten?3:2);if(ten){g.font=FONT+30+FF;g.textAlign='right';g.fillText(q,w*.78,y(q/100));}}
  const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=8;return t;}
export class HeightChart{constructor(){const G=this.group=new THREE.Group(),wood=new THREE.MeshStandardMaterial({color:0x5b4431,roughness:.6}),gold=new THREE.MeshStandardMaterial({color:0xd9a93a,roughness:.35,metalness:.7});
    const add=(geo,m,x,y,z,p=G)=>{const o=new THREE.Mesh(geo,m);o.position.set(x,y,z);o.castShadow=o.receiveShadow=true;p.add(o);return o;};
    add(new THREE.BoxGeometry(W+.03,TOP+.03,.02),wood,0,TOP/2+.015,-.012);const face=add(new THREE.PlaneGeometry(W,TOP),new THREE.MeshStandardMaterial({map:board(),roughness:.75}),0,TOP/2,0);face.castShadow=false;add(new THREE.BoxGeometry(.36,.03,.26),wood,0,.015,-.03);
    const P=this.pointer=new THREE.Group();G.add(P);this.arm=add(new THREE.BoxGeometry(1,.008,.03),gold,0,.004,.02,P);this.c=canvas(512,128);this.tex=new THREE.CanvasTexture(this.c);this.tex.colorSpace=THREE.SRGBColorSpace;this.tex.anisotropy=8;
    const L=this.tag=add(new THREE.PlaneGeometry(.34,.085).translate(0,.0425,0),new THREE.MeshBasicMaterial({map:this.tex,toneMapped:false,transparent:true}),0,.01,.03,P);L.castShadow=L.receiveShadow=false;}
  // x: how far to the side it stands; m: how tall they are; y: where the top of the head is
  set(x,m,y=m,k=1){this.tag.scale.setScalar(k);this.group.position.x=x;const s0=Math.sign(x),L=Math.abs(x)+W/2;this.arm.scale.x=L;this.arm.position.x=s0*W/2-s0*L/2;this.pointer.position.y=y;const s=tallText(m);if(s===this.said)return;this.said=s;const g=this.c.getContext('2d');g.clearRect(0,0,512,128);g.fillStyle='#ffc84a';g.beginPath();g.roundRect(2,2,508,124,26);g.fill();g.fillStyle='#1b1404';g.textAlign='center';g.textBaseline='middle';g.font='800 62'+FF;g.fillText(s,256,68);this.tex.needsUpdate=true;}}
