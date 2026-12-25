// Downtown's shops have names and doors (owner, 2026-12-25: "all out, entire game"). Behind the ground floor glass every four bays look into one shop
// (windows.js); the same sum here says which one it is, so the coffee sign hangs over the coffee bar and the barber's over the barber chair.
// Every sign downtown is one picture and one material: a building's signs are one draw. Names are ours; none is a real shop.
import * as THREE from 'three';
import {cutaway} from './textures.js';
// in the order of the pictures in assets/city/kit/shops.jpg: [name, letter, board, letters' colour]
const S='Georgia,"Times New Roman",serif',H='"Arial Narrow",Arial,sans-serif',B='"Arial Black",Arial,sans-serif',I='italic ';
export const SHOPS=[
  [['Corner Pour',S,'#20342b','#f3e2b8'],['EMBER COFFEE',H,'#2a1a12','#f0b46a'],['Daybreak Cafe',I+S,'#ece3d0','#3a2417'],['SLOW DRIP',B,'#15181a','#e9e4d8']],
  [['Marlowe & Pine',S,'#f0ebe0','#1c1a18'],['THREAD COUNT',H,'#1a1a1c','#f4f0e6'],['Velour',I+S,'#4a1526','#f0cfa0'],['HEMLINE',B,'#dcd5c6','#7a2a24']],
  [['Lantern Books',S,'#1f2d24','#e2c787'],['SECOND CHAPTER',H,'#5a2a1c','#f3e3c4'],['The Reading Room',I+S,'#191714','#d9b566'],['PAGE & LADDER',S,'#26344a','#efe4cc']],
  [['Satchel House',S,'#e9dfcd','#5b3520'],['CARRY',B,'#17181a','#f1ede4'],['Bella Borsa',I+S,'#6b1f2c','#f5dcb6'],['TOTE & TASSEL',H,'#d9cbb2','#2b2722']],
  [['PHOTO BOOTH',B,'#8f1c1c','#fff1d2'],['Curtain Call',I+S,'#2c1626','#f0b8c6'],['FOUR FRAMES',H,'#131518','#ffd15c'],['Snapshot',S,'#1b3b46','#f2ecd9']],
  [['Cut to Last',S,'#14201c','#d7b36a'],['LAPEL',B,'#1b1b1f','#e9e2d3'],['Crown & Collar',I+S,'#2a2038','#e6c983'],['FINE FIT TAILORS',H,'#e6dcc8','#25211d']],
  [['CLEAN LINE BARBERS',H,'#10333a','#f3eee0'],['Fade Theory',B,'#17181b','#7fe0d4'],['The Straight Razor',S,'#ece4d3','#8c1f1f'],['TAPER',B,'#7a1d1d','#fbf3e2']],
  [['Flamingo Bar',I+S,'#231320','#ff8fb0'],['AFTER SIX',H,'#121a26','#7fd6ff'],['The Pink Stool',I+S,'#3a1030','#ffb3cf'],['LAST CALL',B,'#17130f','#ffb85a']]];
const fr=x=>x-Math.floor(x);
function wH(x,y,z){let a=fr(x*.1031),b=fr(y*.1030),c=fr(z*.0973);const d=a*(b+33.33)+b*(a+33.33)+c*(c+33.33);a+=d;b+=d;c+=d;return fr((a+b)*c);}   // windows.js wH
export const shopOf=(id,no)=>Math.floor(wH(Math.floor(id/4)*4,0,no)*7.99);
const W=512,HT=64;let T=null,M=null;
function picture(){const c=document.createElement('canvas');c.width=W*2;c.height=HT*16;const g=c.getContext('2d');g.textAlign='center';g.textBaseline='middle';
  SHOPS.flat().forEach(([n,f,bg,ink],k)=>{const x=(k%2)*W,y=Math.floor(k/2)*HT;g.fillStyle=bg;g.fillRect(x,y,W,HT);
    const l=g.createLinearGradient(0,y,0,y+HT);l.addColorStop(0,'rgba(255,255,255,.10)');l.addColorStop(.5,'rgba(255,255,255,0)');l.addColorStop(1,'rgba(0,0,0,.22)');g.fillStyle=l;g.fillRect(x,y,W,HT);
    g.strokeStyle=ink;g.globalAlpha=.55;g.lineWidth=2;g.strokeRect(x+7,y+6,W-14,HT-12);g.globalAlpha=1;
    const it=f.startsWith(I),face=it?f.slice(I.length):f;let px=39;g.font=(it?I:'')+(f===B?'900 ':'700 ')+px+'px '+face;const w=g.measureText(n).width;if(w>W-60){px=Math.floor(px*(W-60)/w);g.font=(it?I:'')+(f===B?'900 ':'700 ')+px+'px '+face;}
    g.fillStyle='rgba(0,0,0,.45)';g.fillText(n,x+W/2+2,y+HT/2+4);g.fillStyle=ink;g.fillText(n,x+W/2,y+HT/2+1);});
  T=new THREE.CanvasTexture(c);T.colorSpace=THREE.SRGBColorSpace;T.anisotropy=8;return T;}
export function signMat(){if(M)return M;picture();M=new THREE.MeshStandardMaterial({map:T,emissiveMap:T,emissive:0xffffff,emissiveIntensity:.02,roughness:.42,metalness:.1,envMapIntensity:.8});M.name='shop-signs';cutaway(M,{lot:true});return M;}
export const signNight=k=>{if(M)M.emissiveIntensity=.02+k*.85;};
// where a style carries its board: [middle height, board height, how far the board's face stands off the wall]
const AT={deco:[3.40,.34,.90],deco_awning:[3.42,.30,.09],brick:[3.24,.38,.17],brick_awning:[3.44,.28,.17],modern:[3.02,.34,.31],glass:[3.50,.36,1.34]};
export const signAt=(st,piece)=>AT[piece]||AT[st];
// boards: [{m: the middle of the shop at the wall (y = the floor, +z = out), w, k: shop 0-7, v: which of its four names, at}]
export function signGeo(L){const P=[],N=[],U=[],X=[],p=new THREE.Vector3(),n=new THREE.Vector3();
  for(const {m,w,k,v,at:[y,h,o]} of L){const q=k*4+v,u0=(q%2)*.5,v1=1-Math.floor(q/2)/16,b=.10,e=.004,
    face=(c,nn,uv)=>{const i=P.length/3;for(const a of c){p.set(...a).applyMatrix4(m);P.push(p.x,p.y,p.z);n.set(...nn).transformDirection(m);N.push(n.x,n.y,n.z);}U.push(...uv);X.push(i,i+1,i+2,i,i+2,i+3);};
    const x=w/2,a=y-h/2,c=y+h/2,s=[u0+e,v1-.058,u0+e*2,v1-.058,u0+e*2,v1-.052,u0+e,v1-.052];
    face([[-x,a,o],[x,a,o],[x,c,o],[-x,c,o]],[0,0,1],[u0,v1-1/16,u0+.5,v1-1/16,u0+.5,v1,u0,v1]);
    face([[-x,c,o],[x,c,o],[x,c,o-b],[-x,c,o-b]],[0,1,0],s);face([[-x,a,o-b],[x,a,o-b],[x,a,o],[-x,a,o]],[0,-1,0],s);
    face([[x,a,o],[x,a,o-b],[x,c,o-b],[x,c,o]],[1,0,0],s);face([[-x,a,o-b],[-x,a,o],[-x,c,o],[-x,c,o-b]],[-1,0,0],s);}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(N,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(U,2));g.setIndex(X);g.computeBoundingSphere();return g;}
// the shops along one wall: runs of up to four bays that look into the same room. have(i) = is bay i there (a modelled entrance may stand in its place)
export function shopsOn(n,wn,have){const R=[];for(let s=0;s<n;s+=4){let a=-1,b=-1;for(let i=s;i<Math.min(n,s+4);i++)if(have(i)){if(a<0)a=i;b=i;}else if(a>=0)break;if(a>=0)R.push({a,b,id:wn+s});}return R;}
