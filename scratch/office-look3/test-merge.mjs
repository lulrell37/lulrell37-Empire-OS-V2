// node test-merge.mjs : merge.js without a browser. Every copy a kit asks for is in the batch at the same place, colour and shape; hiding,
// moving, adding and removing pieces follow; odd data layouts (interleaved, 16-bit coordinates) read back the same numbers.
import * as THREE from 'three';import {Merge,FarRooms} from './src/merge.js';
let bad=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)bad++;};
const quant=(n,seed)=>{const g=new THREE.BufferGeometry(),ib=new THREE.InterleavedBuffer(new Int16Array(n*4).map((_,i)=>((i*7919+seed*31)%65000)-32000),4),nb=new THREE.InterleavedBuffer(new Int16Array(n*4).map((_,i)=>(i*131+seed)%30000),4);
  g.setAttribute('position',new THREE.InterleavedBufferAttribute(ib,3,0,true));g.setAttribute('normal',new THREE.InterleavedBufferAttribute(nb,3,0,true));
  g.setAttribute('uv',seed%2?new THREE.BufferAttribute(new Uint16Array(n*2).map((_,i)=>i*97%65000),2,true):new THREE.BufferAttribute(new Float32Array(n*2).map((_,i)=>i/7),2));
  g.setIndex(Array.from({length:n*3},(_,i)=>(i*5)%n));return g;};
const even0=()=>{const g=quant(24,2);g.setAttribute('uv',new THREE.BufferAttribute(new Float32Array(48),2));return g;};
const scene=new THREE.Scene(),G=new THREE.Group();scene.add(G);const mats=[new THREE.MeshStandardMaterial({name:'brick'}),new THREE.MeshStandardMaterial({name:'glass',transparent:true})];
const kit=(g,m,cap,count,colour)=>{const s=new THREE.InstancedMesh(g,m,cap);for(let i=0;i<cap;i++){s.setMatrixAt(i,new THREE.Matrix4().makeRotationY(i).setPosition(i*3,i,cap));if(colour)s.setColorAt(i,new THREE.Color(i/10,.5,.2));}s.count=count;G.add(s);return s;};
const S=[];for(let i=0;i<12;i++)S.push(kit(quant(30+i,i),mats[i%2],4+i,2+i%4,i%3===0));
const m=new Merge(scene);{const t0=m.tick.bind(m);m.tick=(dt,cam)=>{t0(dt,cam);for(let i=0;i<500&&(m.look0||m.todo.size);i++)t0(0,cam);};}   // the search and the building go a little every picture: until they are through
m.watch(G);const warn=[];const w0=console.warn;console.warn=(...a)=>warn.push(a.join(' '));m.tick(.016);console.warn=w0;
ok(!warn.length&&!m.failed.size,'nothing failed '+warn.slice(0,2).join(' | '));
const check=(name)=>{let e='';const A=new THREE.Matrix4(),B=new THREE.Matrix4(),c=new THREE.Color(),d=new THREE.Color();
  for(const s of S){const u=s.userData.mg;if(!s.parent){if(u)e+='removed piece still in;';continue;}if(!u){e+='piece not merged;';continue;}const b=u.b.mesh;
    for(let k=0;k<u.slots.length;k++){const vis=k<s.count&&s.visible,q=u.slots[k],D=b.data,o=q*16;if(!!b.on[q]!==vis){e+='visibility;';break;}if(!vis)continue;
      s.getMatrixAt(k,A);for(let i=0;i<16;i++)if(i%4!==3&&Math.abs(A.elements[i]-D[o+i])>1e-4){e+='matrix;';break;}
      if(s.instanceColor){s.getColorAt(k,c);if(Math.abs(c.r-D[o+3])+Math.abs(c.g-D[o+7])+Math.abs(c.b-D[o+11])>1e-3)e+='colour;';}
      const r=b.shapes[b.of[q]],p=s.geometry.attributes,bp=b.geometry.attributes;if(r.nv!==p.position.count||b._multiDrawStarts[q]!==r.i*b.bytes)e+='size;';
      for(const n of ['position','normal','uv'])for(const i of [0,5,p.position.count-1])for(const f of ['getX','getY'])if(Math.abs(p[n][f](i)-bp[n][f](r.v+i))>1e-4)e+=n+';';
      for(let i=0;i<s.geometry.index.count;i+=7)if(b.geometry.index.getX(r.i+i)-r.v!==s.geometry.index.getX(i)){e+='index;';break;}}}
  ok(!e,name+(e?' '+e.slice(0,200):''));};
check('every copy drawn where its kit put it, same shape and colour');ok(m.stats().batches===4,'two materials, plain and painted = four draws, from 12 ('+JSON.stringify(m.stats())+')');
S[3].count=7;S[3].setMatrixAt(0,new THREE.Matrix4().setPosition(99,1,2));S[3].instanceMatrix.needsUpdate=true;S[4].visible=false;S[0].setColorAt(1,new THREE.Color(.9,.1,.1));S[0].instanceColor.needsUpdate=true;m.tick();check('a piece moved, recoloured, grew and one hid');
G.visible=false;m.tick();ok(m.stats().drawn===0,'a hidden area draws nothing');
{const old=[...m.by.values()],k=old.map(b=>b.makes);G.visible=true;m.tick();const N=[];for(let j=0;j<9;j++){const q=kit(quant(26+j,2),mats[0],3,2,false);S.push(q);N.push(q);m.tick(1);}
 const L=[...m.by.values()],mine=L.filter(b=>b.key===N[0].userData.mg.b.key);ok(mine.length>1&&mine.length<=6&&old.every((b,i)=>b.mesh&&b.makes-k[i]<=1),'new shapes go beside the batch: it is not sent again, and never more than six ('+mine.length+' now)');check('and they are drawn right');for(const q of N){q.removeFromParent();S.splice(S.indexOf(q),1);}m.tick(1);ok([...m.by.values()].length===old.length,'gone again: so are their batches');G.visible=false;m.tick();}
{const k=[...m.by.values()].map(b=>b.makes+0);for(let i=0;i<5;i++){G.visible=true;m.tick();G.visible=false;m.tick();}ok([...m.by.values()].every((b,i)=>b.makes===k[i]&&b.mesh),'out of view for a moment: kept, not built again');for(let i=0;i<40;i++)m.tick(1);ok([...m.by.values()].every(b=>!b.mesh),'out of view for good: its memory goes back');}G.visible=true;m.tick();check('back in that area, everything is there again');m.restored();m.tick();check('and after the graphics were taken away and given back');
G.remove(S[5]);S.push(kit(quant(400,77),mats[0],30,30,true),kit(quant(31,1),mats[1],3,3,false));m.tick(1);check('one left, two new ones came (the batch grew)');
{const b=[...m.by.values()].map(x=>x.mesh).find(x=>x.n>20),cam=new THREE.PerspectiveCamera(50,1,.1,500);b.geometry.computeBoundingSphere();cam.position.set(20,10,60);cam.lookAt(20,10,0);cam.updateMatrixWorld();b.cull(cam);const front=[...b._multiDrawCounts].filter(x=>x).length;cam.lookAt(20,10,600);cam.updateMatrixWorld();b.cull(cam);const back=[...b._multiDrawCounts].filter(x=>x).length;ok(front>0&&back<front,`copies behind the camera aren't drawn (${front} facing them, ${back} facing away)`);}
{const g=quant(40,3),cap=260,s=new THREE.InstancedMesh(g,mats[0],cap);const ro=new THREE.InstancedBufferAttribute(new Float32Array(cap*2),2);g.setAttribute('aRoll',ro);s.userData.roll=ro;s.count=3;G.add(s);for(let i=0;i<cap;i++)s.setMatrixAt(i,new THREE.Matrix4().setPosition(i,0,0));ro.setXY(2,-3.21,.37);ro.needsUpdate=true;m.tick(1);
  const u=s.userData.mg,p=u.b.mesh.data[u.slots[2]*16+15],a=Math.floor(p);ok(u.slots.length<10&&Math.abs(a/1000-7+3.21)<2e-3&&Math.abs((p-a)*1.5-.7-.37)<4e-3,'wheels: roll and steer ride along; room for the cars out now, not all '+cap);
  s.count=200;s.instanceMatrix.needsUpdate=true;m.tick();ok(s.userData.mg.slots.length>=200&&s.userData.mg.on===200,'rush hour: the batch grows by itself');}
{const L=new THREE.Group();scene.add(L);const g=even0(),mt=new THREE.MeshStandardMaterial({name:'desk'}),A=[0,1,2].map(i=>{const x=new THREE.Mesh(g,mt);x.position.x=i*5;L.add(x);return x;}),lone=new THREE.Mesh(g,new THREE.MeshStandardMaterial({map:new THREE.Texture()}));L.add(lone);scene.updateMatrixWorld(true);m.watchLoose(L);m.tick(1);
  const u=A[1].userData.mg;ok(u&&u.b.mesh.data[u.slots[0]*16+12]===5&&!lone.userData.mg,'three desks drawn as one, a single piece with its own picture left alone');
  A[1].position.x=9;A[2].visible=false;scene.updateMatrixWorld(true);m.tick();ok(u.b.mesh.data[u.slots[0]*16+12]===9&&!u.b.mesh.on[A[2].userData.mg.slots[0]],'a desk moved and one put away follow');
  const red=new THREE.MeshStandardMaterial({color:'#ff0000'});A[1].material=red;m.tick(1);const v=A[1].userData.mg,T=()=>[3,7,11].map(i=>+v.b.mesh.data[v.slots[0]*16+i].toFixed(3)).join();ok(v.b===A[0].userData.mg.b&&T()==='1,0,0','a desk painted red is drawn with the white ones, in red ('+T()+')');
  red.color.set('#0000ff');m.tick();ok(T()==='0,0,1','and repainted blue it shows at once');red.emissive.set('#333333');m.tick(1);ok(!A[1].userData.mg||A[1].userData.mg.b!==A[0].userData.mg.b,'one that glows leaves them');
  const two=new THREE.Mesh(quant(60,4),[mt,red]);two.geometry.addGroup(0,90,0);two.geometry.addGroup(90,90,1);L.add(two);L.add(two.clone());scene.updateMatrixWorld(true);m.tick(1);const kids=two.userData.mgKids;
  let same=kids.length===2;for(const [q,k] of kids.entries())for(let i=0;i<90;i++){const a=two.geometry.index.getX(q*90+i),b=k.geometry.index.getX(i);if(Math.abs(two.geometry.attributes.position.getX(a)-k.geometry.attributes.position.getX(b))>1e-6)same=false;}
  ok(same&&two.layers.mask===0&&kids.every(k=>k.userData.mg),'a piece in two materials is cut in two, same triangles, both drawn with others');}
// furniture in a high room: gone from the street and from afar, all back when he is up there, and what was hidden for another reason stays so
{const R=new THREE.Group(),mk=(r,x)=>{const o=new THREE.Mesh(new THREE.SphereGeometry(r,8,6),new THREE.MeshStandardMaterial());o.position.set(x,71,0);R.add(o);return o;},chair=mk(.6,0),wall=mk(6,0),off=mk(.5,1),mine=mk(.5,2);off.layers.mask=0;mine.userData.mg={};R.updateMatrixWorld(true);
  const box={x0:-14,x1:14,y0:70,y1:74,z0:-9,z1:9},F=new FarRooms([R]),cam=new THREE.PerspectiveCamera(),at=(x,y,z)=>{cam.position.set(x,y,z);cam.updateMatrixWorld(true);F.tick(1,cam,box);return [chair,wall,off,mine].map(o=>o.layers.mask).join('');};
  ok(at(0,72,0)==='1101','up there: all of it');ok(at(0,2,20)==='0101','from the street: the chair is gone, the wall stays');ok(at(200,72,0)==='0101','from afar too');ok(at(0,72,3)==='1101','back up there: all of it again');}
console.log(bad?bad+' FAILED':'ALL PASSED');process.exit(bad?1:0);
