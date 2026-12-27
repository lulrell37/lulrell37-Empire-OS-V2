// Gotham drawn (gothamPlan.js has the numbers; the buildings are fronts.js items from tools/city/gotham.py): black wet streets with their paint worn,
// pavements over granite kerbs, brick alleys, the quay's stone wall, the fairground's plank pier on its piles, steam from under the road, standing
// water, the train over Grand Avenue and the tug on the bay, the lamp on the police roof. The night and the rain are sky.js setGloom.
import * as THREE from 'three';
import {Site,rect,round} from './sitekit.js';import {surface} from './pbr.js';import {col,cv,CT,Batch} from './util.js';import {hash} from './trees.js';import {fillPolys} from './roadmesh.js';
import {GT,BLOCKS,LANDMARKS,KERB_Y,QUAY_Y,PIER_Y,WATER_Y,gothamItems} from './gothamPlan.js';
export {gothamItems};
const PI=Math.PI,A='gothcity',h=hash,V=(x,y,z)=>new THREE.Vector3(x,y,z),cl=(v,a,b)=>v<a?a:v>b?b:v;
const white=col('#8f8e88'),yel=col('#8a6a1e');
const fix=(o,n)=>{o.name=A+'-'+n;o.userData.areaFixed=A;return o;};
// a surface soaked: darker, and shining more the flatter you look at it
function wet(name,k,rough,env){return surface(name,{envMapIntensity:env,color:new THREE.Color(k,k*1.02,k*1.07),roughness:rough,roughnessMap:null});}
export function buildGotham(scene,{low=false}={}){const S=new Site(scene,A,KERB_Y);const z0=GT.st[0].z-GT.st[0].hw-18,z1=786,x1=GT.ave[4].x+GT.ave[4].hw,xq=GT.ave[0].x-GT.ave[0].hw;
  for(const a of GT.ave)S.road(rect(a.x-a.hw,z0,a.x+a.hw,GT.st[5].z+GT.st[5].hw));for(const s of GT.st)S.road(rect(xq,s.z-s.hw,x1,s.z+s.hw));
  // the road goes on north past the last street to the estate road, and both avenues' far ends run on into the dark
  S.road(rect(2002,300,2014,z0+1));
  for(const [n,b] of BLOCKS.entries()){const [a,c,d,e]=b.kerb,L=LANDMARKS[b.i+','+b.j];S.pad(a,c,d,e,2.4,{top:'pave'});const [p,q,r,s]=b.in,mx=(p+r)/2,mz=(q+s)/2,w=GT.alley/2;
    if(b.i===0&&b.j>=3){S.flat('conc',rect(p-1,q-1,r+1,s+1),KERB_Y+.004,4,'#6f6d68');continue;}if(L&&L.whole){S.flat('stone',rect(p-3.4,q-3.4,r+3.4,s+3.4),KERB_Y+.004,2.6,'#8d8b88');continue;}
    // the alleys: setts laid to a gutter down the middle
    const N=!L||L.half==='s',Z=!L||L.half==='n';S.flat('alley',rect(p-.4,mz-w,r+.4,mz+w),KERB_Y+.005,3,'#77726c');if(N)S.flat('alley',rect(mx-w,q-.4,mx+w,mz-w),KERB_Y+.005,3,'#77726c');if(Z)S.flat('alley',rect(mx-w,mz+w,mx+w,s+.4),KERB_Y+.005,3,'#77726c');S.pr(p,mz-.09,r,mz+.09,col('#2b2a29'),KERB_Y+.009);}
  // the back kerb of the city: a pavement along the last avenue and the last street, and rough ground behind it
  S.pad(x1,z0,x1+7,z1,.4);S.pad(xq+GT.ave[0].hw*2,GT.st[5].z+GT.st[5].hw,GT.ave[4].x+GT.ave[4].hw,z1,.4);S.flat('conc',rect(x1+7,300,2320,900),-.01,6,'#4b4a48');S.flat('conc',rect(GT.quay+4,300,x1+7,z0+.5),-.012,6,'#4b4a48');S.flat('conc',rect(2076,z1,2330,900),-.012,6,'#4b4a48');
  // the quay: big worn flags, a granite edge
  S.raised(rect(GT.quay+1.1,z0,xq,z1),{top:'conc',y:QUAY_Y,inner:rect(GT.quay+1.3,z0+.2,xq-.2,z1-.2)});S.flat('stone',rect(GT.quay-.25,z0,GT.quay+1.3,z1),QUAY_Y+.012,2.2,'#a19e97');
  // paint, mostly worn away
  const worn=(a,b,f)=>{for(let u=a;u<b;u+=3.4)if(h(u,a,31)>.24)f(u,Math.min(b,u+2.1+h(u,b,32)));};
  for(const v of GT.ave)for(let j=0;j<5;j++){const a=GT.st[j].z+GT.st[j].hw+7,b=GT.st[j+1].z-GT.st[j+1].hw-7;worn(a,b,(u,w)=>{for(const d of [-.13,.13])S.pr(v.x+d-.05,u,v.x+d+.05,w,yel);});if(v.hw>7)for(const s of [-1,1])worn(a,b,(u,w)=>S.pr(v.x+s*4.1-.05,u,v.x+s*4.1+.05,w,white));}
  for(const v of GT.st)for(let i=0;i<4;i++)worn(GT.ave[i].x+GT.ave[i].hw+7,GT.ave[i+1].x-GT.ave[i+1].hw-7,(u,w)=>{for(const d of [-.13,.13])S.pr(u,v.z+d-.05,w,v.z+d+.05,yel);});
  for(const a of GT.ave)for(const s of GT.st){for(const q of [-1,1]){const z=s.z+q*(s.hw+2.6);for(let x=a.x-a.hw+.6;x<a.x+a.hw-.5;x+=1.05)if(h(x,z,33)>.12)S.pr(x,z-1.2,x+.5,z+1.2,white);const x=a.x+q*(a.hw+2.6);if(x<x1&&x>xq)for(let y=s.z-s.hw+.6;y<s.z+s.hw-.5;y+=1.05)if(h(x,y,34)>.12)S.pr(x-1.2,y,x+1.2,y+.5,white);S.pr(a.x+(q>0?-a.hw+.3:.3),s.z+q*(s.hw+4.8)-.2,a.x+(q>0?-.3:a.hw-.3),s.z+q*(s.hw+4.8)+.2,white);}}
  S.finish();for(const m of S.meshes){const n=m.name.slice(A.length+1);if(n==='asphalt')m.material=wet('asphalt',.34,.34,.9);else if(n==='walk')m.material=wet('paving',.42,.44,.7);else if(n==='stone'||n==='kerb'||n==='concrete')m.material=wet('concrete',.38,.48,.65);}
  const al=S.B.alley;if(al&&!al.empty){const m=fix(new THREE.Mesh(al.geo(),wet('setts',.5,.36,.9)),'alleys');m.receiveShadow=true;scene.add(m);}
  quayWall(scene);pier(scene);const w=water(scene,low),L=lids(scene);return new Gotham(scene,S,w,L);}
// coursed blocks from the cap down past the water, weed below the tide, iron ladders and rubbing strakes
function quayWall(scene){const B=new Batch(),dk=col('#2f3230'),md=col('#6d6b66'),gr=col('#29332a'),x=GT.quay-.2,Z0=352,Z1=786;const run=(a,b,nx,nz,n)=>{for(let i=0;i<n;i++){const u=i/n,v=(i+1)/n,p=[a[0]+(b[0]-a[0])*u,a[1]+(b[1]-a[1])*u],q=[a[0]+(b[0]-a[0])*v,a[1]+(b[1]-a[1])*v],l=Math.hypot(b[0]-a[0],b[1]-a[1])/3;
      for(const [y0,y1,c0,c1] of [[-5,-2.0,dk,gr],[-2.0,QUAY_Y+.012,gr,md]])B.quad([p[0],y0,p[1]],[q[0],y0,q[1]],[q[0],y1,q[1]],[p[0],y1,p[1]],nx,0,nz,l*u,y0/3,l*v,y1/3,c0,c1);}};
  run([x,Z0],[x,Z1+.2],-1,0,40);run([x,Z1+.2],[2076,Z1+.2],0,1,30);const m=fix(new THREE.Mesh(B.geo(),wet('ashlar',.6,.5,.6)),'quaywall');m.material.side=THREE.DoubleSide;m.receiveShadow=true;scene.add(m);
  const iron=new THREE.MeshStandardMaterial({color:0x1d1b19,roughness:.6,metalness:.6}),wood=wet('deck',.3,.5,.5),lad=[],str=[];for(let z=402;z<780;z+=26)if(Math.abs(z-480)>8){for(const d of [-.24,.24])lad.push([x-.12,-1.6,z+d,.025,3.4,0]);for(let y=-3.1;y<0;y+=.32)lad.push([x-.12,y,z,.016,.48,1]);}for(let z=396;z<784;z+=4.4)if(Math.abs(z-480)>6)str.push([x-.17,-1.3,z]);
  const M=new THREE.Matrix4(),Q=new THREE.Quaternion(),g=new THREE.CylinderGeometry(1,1,1,7),im=fix(new THREE.InstancedMesh(g,iron,lad.length),'ladders');lad.forEach(([a,b,c,r,l,t],i)=>im.setMatrixAt(i,M.compose(V(a,b,c),t?Q.setFromAxisAngle(V(1,0,0),PI/2):Q.identity(),V(r,l,r))));scene.add(im);
  const sm=fix(new THREE.InstancedMesh(pileGeo(),wood,str.length),'fenders');str.forEach(([a,b,c],i)=>sm.setMatrixAt(i,M.compose(V(a,b-2.2,c),Q.setFromAxisAngle(V(0,1,0),i*1.7),V(.17,3.7,.17))));scene.add(sm);}
// plain geometry under a material that reads corner colours
const paintW=g=>{g.setAttribute('color',new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count*3).fill(1),3));return g;};
const pileGeo=()=>paintW(new THREE.LatheGeometry([[0,0],[1,0],[1.03,.4],[.98,.7],[.97,.96],[.8,1],[0,1.005]].map(p=>new THREE.Vector2(...p)),12));
// the pier: boards laid across, a few of them gone, kerb timbers, rails on turned posts, rows of piles with cross-braces
function pier(scene){const P=GT.pier,B=new Batch(),dk=col('#5a5046'),dirt=col('#443c34');const y=z=>PIER_Y*Math.min(1,(z-P.z0)/6);
  for(let z=P.z0;z<P.z1;z+=.3){const k=Math.round((z-P.z0)/.3),n=8,w=(P.x1-P.x0)/n;for(let i=0;i<n;i++){if(h(k,i,41)<.012&&z>P.z0+4)continue;const off=(k%2)*w*.4,x0=Math.max(P.x0,P.x0+i*w-off+.01),x1=i===n-1?P.x1:P.x0+(i+1)*w-off-.01,c=dk.clone().multiplyScalar(.84+h(k,i,42)*.32),d=(h(k,i,43)-.5)*.012,a=y(z)+d,b=y(z+.3)+d;
      B.quad([x0,b,z+.275],[x1,b,z+.275],[x1,a,z+.004],[x0,a,z+.004],0,1,0,x0/2.4,k*.13,x1/2.4,k*.13+.12,c);   // the near edge at its own height, the far edge at the next board's (the other way round, on the ramp, one saw under every board to the sea)
      {const e=y(z-.03)-.011,f=y(z+.33)-.011;B.quad([x0-.03,f,z+.33],[x1+.03,f,z+.33],[x1+.03,e,z-.03],[x0-.03,e,z-.03],0,1,0,x0/2.4,k*.13,x1/2.4,k*.13+.14,c.clone().multiplyScalar(.66));}   // shaded wood behind the joints: a slot down to black broke into stripes from a distance
      if(i<1||k%4===0)B.quad([x0,a-.07,z+.275],[x1,a-.07,z+.275],[x1,a,z+.275],[x0,a,z+.275],0,0,1,x0/2.4,0,x1/2.4,.03,dirt);}}
  const mat=wet('deck',.8,.42,.7);const m=fix(new THREE.Mesh(B.geo(),mat),'pierdeck');m.receiveShadow=true;scene.add(m);
  const U=new Batch();U.quad([P.x0,PIER_Y-.42,P.z0+6],[P.x1,PIER_Y-.42,P.z0+6],[P.x1,PIER_Y-.42,P.z1],[P.x0,PIER_Y-.42,P.z1],0,1,0,0,0,40,16,col('#0c0b0a'));const u=fix(new THREE.Mesh(U.geo(),new THREE.MeshStandardMaterial({vertexColors:true,roughness:1})),'under');scene.add(u);
  const posts=[],pil=[],bar=[];const edge=[[P.x0,P.z0+4,P.x0,P.z1],[P.x0,P.z1,P.x1,P.z1],[P.x1,P.z1,P.x1,P.z0+4]];for(const [a,b,c,d] of edge){const l=Math.hypot(c-a,d-b),n=Math.round(l/2.2);for(let i=0;i<=n;i++)posts.push([a+(c-a)*i/n,b+(d-b)*i/n]);for(const r of [.12,.55,1.02])bar.push([a,b,c,d,r]);}
  for(let x=P.x0+1;x<=P.x1-1;x+=8.7)for(let z=P.z0+7;z<=P.z1-.5;z+=9.8)pil.push([x,z]);for(let x=P.x0;x<=P.x1;x+=4.4)pil.push([x,P.z1-.2]);
  const M=new THREE.Matrix4(),Q=new THREE.Quaternion(),wood=wet('deck',.42,.5,.6),post=paintW(new THREE.LatheGeometry([[0,0],[.07,0],[.07,.2],[.05,.26],[.055,.6],[.05,.86],[.07,.92],[.07,1.04],[.045,1.08],[.06,1.14],[.03,1.2],[0,1.21]].map(p=>new THREE.Vector2(...p)),10));
  const pm=fix(new THREE.InstancedMesh(post,wood,posts.length),'railposts');posts.forEach(([x,z],i)=>pm.setMatrixAt(i,M.makeTranslation(x,y(z),z)));pm.castShadow=true;scene.add(pm);
  const lm=fix(new THREE.InstancedMesh(pileGeo(),wood,pil.length),'piles');pil.forEach(([x,z],i)=>lm.setMatrixAt(i,M.compose(V(x,-6,z),Q.setFromAxisAngle(V(0,1,0),i),V(.24,6+PIER_Y-.1,.24))));scene.add(lm);
  const rm=fix(new THREE.InstancedMesh(paintW(new THREE.CapsuleGeometry(1,1,3,8)),wood,bar.length),'rails');bar.forEach(([a,b,c,d,r],i)=>{const l=Math.hypot(c-a,d-b);rm.setMatrixAt(i,M.compose(V((a+c)/2,PIER_Y+r,(b+d)/2),Q.setFromUnitVectors(V(0,1,0),V((c-a)/l,0,(d-b)/l)),V(r>1?.045:.03,l/3*1,r>1?.045:.03)));});scene.add(rm);}
// rain standing in the low places: a mirror with an uneven edge, and rings where drops land
function water(scene,low){const mat=new THREE.MeshStandardMaterial({color:0x07090c,roughness:.03,metalness:.2,envMapIntensity:1.5,transparent:true,opacity:.9,polygonOffset:true,polygonOffsetFactor:-3,polygonOffsetUnits:-3}),B=new Batch(),c=col('#ffffff');const blob=(x,z,rx,rz,y,k)=>{const r=[];for(let i=0;i<22;i++){const a=i/22*2*PI,q=.7+.3*Math.sin(a*2+k)+.16*Math.sin(a*5+k*3);r.push([x+Math.cos(a)*rx*q,z+Math.sin(a)*rz*q]);}r.push(r[0]);fillPolys(B,[[r]],y,1,c);};let n=0;const spots=[];
  for(const a of GT.ave)for(let z=GT.st[0].z;z<GT.st[5].z;z+=13)if(h(a.x,z,51)<.72){const s=h(z,a.x,52)<.5?-1:1,x=a.x+s*(a.hw-.9-h(z,a.x,53)*1.6),q=z+h(a.x,z,54)*8;blob(x,q,.5+h(z,1,55)*.6,1.1+h(z,2,55)*2.4,.022,n++);spots.push([x,.03,q]);}
  for(const s of GT.st)for(let x=GT.ave[0].x;x<GT.ave[4].x;x+=14)if(h(s.z,x,56)<.7){const q=h(x,s.z,57)<.5?-1:1,z=s.z+q*(s.hw-.9-h(x,s.z,58)*1.4);blob(x+h(x,3,59)*8,z,1.1+h(x,4,59)*2.2,.45+h(x,5,59)*.5,.022,n++);spots.push([x+h(x,3,59)*8,.03,z]);}
  for(const [i,b] of BLOCKS.entries()){const [p,q,r,s]=b.in,L=LANDMARKS[b.i+','+b.j];if(b.i===0&&b.j>=3||L&&L.whole)continue;for(let k=0;k<3;k++){const x=p+6+h(i,k,61)*(r-p-12),z=(q+s)/2+(h(i,k,62)-.5)*2;blob(x,z,.8+h(i,k,63)*1.4,.35+h(i,k,64)*.5,KERB_Y+.014,n++);spots.push([x,KERB_Y+.02,z]);}}
  for(let z=400;z<780;z+=9)if(h(z,1,65)<.7){const x=1797+h(z,2,65)*48;blob(x,z,.7+h(z,3,65)*1.8,.5+h(z,4,65)*1.1,QUAY_Y+.016,n++);spots.push([x,QUAY_Y+.022,z]);}
  const m=fix(new THREE.Mesh(B.geo(),mat),'puddles');m.receiveShadow=true;scene.add(m);return {mat,spots};}
// cast-iron lids in the road and gratings at the kerb; every other one breathes steam
function lids(scene){const [k,g]=cv(256,256);g.fillStyle='#15161a';g.fillRect(0,0,256,256);g.translate(128,128);g.strokeStyle='#4b4d52';g.lineWidth=7;g.beginPath();g.arc(0,0,118,0,7);g.stroke();g.lineWidth=4;g.beginPath();g.arc(0,0,60,0,7);g.stroke();for(let i=0;i<24;i++){g.save();g.rotate(i*PI/12);g.fillStyle='#43454a';g.fillRect(-6,68,12,40);g.restore();}g.fillStyle='#5a5c61';g.font='800 26px Arial';g.textAlign='center';g.fillText('GOTHAM',0,-6);g.fillText('SEWER',0,24);
  const mat=new THREE.MeshStandardMaterial({map:CT(k),roughness:.32,metalness:.75,polygonOffset:true,polygonOffsetFactor:-4,polygonOffsetUnits:-4}),at=[],M=new THREE.Matrix4();for(const a of GT.ave)for(let j=0;j<5;j++)at.push([a.x+(h(a.x,j,71)-.5)*4,GT.st[j].z+24+h(a.x,j,72)*30]);for(const s of GT.st)for(let i=0;i<4;i++)at.push([GT.ave[i].x+22+h(s.z,i,73)*32,s.z+(h(s.z,i,74)-.5)*3]);
  const im=fix(new THREE.InstancedMesh(new THREE.CircleGeometry(.36,28).rotateX(-PI/2),mat,at.length),'lids');at.forEach(([x,z],i)=>im.setMatrixAt(i,M.makeRotationY(i).setPosition(x,.024,z)));im.receiveShadow=true;scene.add(im);
  const [q,c]=cv(128,64);c.fillStyle='#050506';c.fillRect(0,0,128,64);c.fillStyle='#4a4c50';for(let i=0;i<9;i++)c.fillRect(i*15,0,6,64);c.fillRect(0,0,128,6);c.fillRect(0,58,128,6);const gr=[];for(const b of BLOCKS){const [x0,z0,x1,z1]=b.kerb;gr.push([x0+4,z0-.32,0],[x1-4,z1+.32,0],[x0-.32,z1-4,PI/2],[x1+.32,z0+4,PI/2]);}
  const gm=fix(new THREE.InstancedMesh(new THREE.PlaneGeometry(1,.44).rotateX(-PI/2),new THREE.MeshStandardMaterial({map:CT(q),roughness:.4,metalness:.7,polygonOffset:true,polygonOffsetFactor:-4,polygonOffsetUnits:-4}),gr.length),'drains');gr.forEach(([x,z,a],i)=>gm.setMatrixAt(i,M.makeRotationY(a).setPosition(x,.023,z)));scene.add(gm);return at;}
const puff=()=>{const [c,x]=cv(128,128);for(let i=0;i<40;i++){const u=64+(h(i,1,81)-.5)*60,v=64+(h(i,2,81)-.5)*60,r=12+h(i,3,81)*20,g=x.createRadialGradient(u,v,0,u,v,r);g.addColorStop(0,'rgba(255,255,255,.11)');g.addColorStop(1,'rgba(255,255,255,0)');x.fillStyle=g;x.fillRect(0,0,128,128);}return new THREE.CanvasTexture(c);};
// where the train is: t seconds into its round. Off the map north, in to the station, a wait, off south; then back the other way
export function elAt(t){const T=96,u=((t%T)+T)%T,S=GT.el.station,ease=k=>1-(1-k)**2;if(u<18)return {z:250+(S-250)*ease(u/18),v:u<17?1:.2,open:false};if(u<32)return {z:S,v:0,open:u>19&&u<30};if(u<50){const k=(u-32)/18;return {z:S+(1010-S)*k*k,v:1,open:false};}return {z:0,v:0,gone:true};}
export class Gotham{
  constructor(scene,site,water,lid){this.scene=scene;this.site=site;this.w=water;this.t=0;this.fire=[];this.train=[];this.tug=null;this.sig=0;
    for(let i=0;i<lid.length;i++)if(h(i,1,82)<.55)this.fire.push([lid[i][0],.05,lid[i][1],1]);
    for(const i of gothamItems())if(i.id==='gt_stack')this.fire.push([i.x,2.5,i.z,1.6]);
    const m=new THREE.SpriteMaterial({map:puff(),color:0x8c93a0,transparent:true,opacity:.5,depthWrite:false});this.puffs=[];for(let i=0;i<54;i++){const s=fix(new THREE.Sprite(m.clone()),'steam');s.visible=false;scene.add(s);this.puffs.push({s,t:i/54*4.5,e:null,k:i});}
    // rings on the puddles round him
    const [c,x]=cv(64,64);x.strokeStyle='rgba(200,214,235,.9)';x.lineWidth=2.4;x.beginPath();x.arc(32,32,27,0,7);x.stroke();this.rings=fix(new THREE.InstancedMesh(new THREE.PlaneGeometry(1,1).rotateX(-PI/2),new THREE.MeshBasicMaterial({map:new THREE.CanvasTexture(c),transparent:true,opacity:.35,depthWrite:false}),70),'rings');this.rings.frustumCulled=false;this.rings.count=0;scene.add(this.rings);
    // the lamp on the police roof: a shaft of light through the rain and the sign it throws on the cloud
    const P=gothamItems().find(i=>i.id==='gt_police');this.lamp=V(P.x,28.7,P.z+7.6);const d=V(-.42,.62,.66).normalize(),len=230,g=new THREE.CylinderGeometry(17,1.1,len,28,1,true);g.translate(0,len/2,0);
    this.beam=fix(new THREE.Mesh(g,new THREE.ShaderMaterial({transparent:true,depthWrite:false,side:THREE.DoubleSide,blending:THREE.AdditiveBlending,uniforms:{k:{value:0}},vertexShader:'varying float vY;varying vec3 vN,vE;void main(){vY=uv.y;vec4 p=modelViewMatrix*vec4(position,1.);vN=normalMatrix*normal;vE=-p.xyz;gl_Position=projectionMatrix*p;}',fragmentShader:'varying float vY;varying vec3 vN,vE;uniform float k;void main(){float f=pow(abs(dot(normalize(vN),normalize(vE))),1.6);gl_FragColor=vec4(vec3(1.,.93,.76)*k*f*(.34*(1.-vY)*(1.-vY)+.05),1.);}'})),'beam');
    this.beam.position.copy(this.lamp);this.beam.quaternion.setFromUnitVectors(V(0,1,0),d);this.beam.frustumCulled=false;this.beam.visible=false;scene.add(this.beam);
    const [b,y]=cv(512,512);{const q=y.createRadialGradient(256,256,150,256,256,250);q.addColorStop(0,'rgba(255,238,196,1)');q.addColorStop(.8,'rgba(255,232,184,.75)');q.addColorStop(1,'rgba(255,230,180,0)');y.fillStyle=q;y.fillRect(0,0,512,512);y.globalCompositeOperation='destination-out';y.beginPath();const pts=[[0,-46],[14,-74],[24,-46],[60,-52],[82,-96],[196,-58],[176,18],[128,8],[96,44],[62,30],[26,62],[0,112]];y.moveTo(256,210);for(const [u,v] of pts)y.lineTo(256+u,256+v);for(const [u,v] of pts.slice().reverse())y.lineTo(256-u,256+v);y.closePath();y.filter='blur(3px)';y.fill();}
    this.sign=fix(new THREE.Mesh(new THREE.PlaneGeometry(74,74),new THREE.MeshBasicMaterial({map:CT(b),transparent:true,opacity:0,fog:false,depthWrite:false,blending:THREE.AdditiveBlending,side:THREE.DoubleSide})),'sign');this.sign.position.copy(this.lamp).addScaledVector(d,len);this.sign.lookAt(this.lamp);this.sign.visible=false;scene.add(this.sign);}
  // the moving things are items of the fronts kit
  bind(fronts){if(this.f||!fronts)return;this.f=fronts;for(const L of Object.values(fronts.items))for(const i of L)if(i.area===A&&i.mv){if(i.mv==='tug')this.tug=i;else this.train[+i.mv.slice(2)]=i;}}
  signal(on){this.sig=on?1:0;}
  update(dt,x,z,rain,cam){this.t+=dt;const t=this.t;
    // steam, only near him
    for(const p of this.puffs){p.t+=dt*(.75+h(p.k,3,83)*.5);if(p.t>4.5||!p.e){p.t=p.t>4.5?0:p.t;const L=this.fire.filter(f=>(f[0]-x)**2+(f[2]-z)**2<75*75);p.e=L.length?L[Math.floor(h(p.k,Math.floor(t*3),84)*L.length)%L.length]:null;p.s.visible=!!p.e;if(!p.e)continue;}const [a,b,c,s]=p.e,k=p.t/4.5,r=(.6+k*3.6)*s;p.s.position.set(a+Math.sin(p.k+t*.5)*.25*k+k*k*1.4,b+k*4.6*s*.8+r*.2,c+k*.7);p.s.scale.set(r,r,1);p.s.material.opacity=.62*Math.min(1,k*7)*(1-k)**1.3;}
    // drops on standing water
    let n=0;if(rain>.05){const M=new THREE.Matrix4();for(const [a,b,c] of this.w.spots){if((a-x)**2+(c-z)**2>28*28)continue;for(let q=0;q<4&&n<70;q++){const u=t*1.7+h(a,q,85)*9,k=u%1,i=Math.floor(u),s=.05+k*.34;M.makeScale(s,1,s).setPosition(a+(h(i,q,86)-.5)*.9,b+.004,c+(h(i,q,87)-.5)*.9);this.rings.setMatrixAt(n++,M);}}this.rings.instanceMatrix.needsUpdate=true;}this.rings.count=n;
    if(this.f){const e=elAt(t);this.train.forEach((c,i)=>{if(!c)return;const g=!!e.gone;c.z=e.z-i*16.6+16.6;if(g!==!!c.hidden||e.v)this.f.touch([c]);c.hidden=g;});this.el=e;
      if(this.tug){const a=t*.021,r=1;this.tug.x=1752+Math.cos(a)*22*r;this.tug.z=610+Math.sin(a)*150;this.tug.yaw=Math.atan2(-Math.sin(a)*22,Math.cos(a)*150);this.tug.y=WATER_Y+Math.sin(t*.9)*.05;this.tug.roll=Math.sin(t*.7)*.018;if(Math.floor(t*20)!==this._tg){this._tg=Math.floor(t*20);this.f.touch([this.tug]);}}}
    const B=this.beam.material.uniforms.k;B.value+=(this.sig-B.value)*Math.min(1,dt*1.5);this.beam.visible=this.sign.visible=B.value>.01;this.sign.material.opacity=B.value*(.62+.05*Math.sin(t*2.1));}
}
export function gothamLamps(){return [];}
