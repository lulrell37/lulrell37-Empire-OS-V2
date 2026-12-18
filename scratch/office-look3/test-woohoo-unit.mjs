// node test-woohoo-unit.mjs : the intimacy scene's own logic (woohoo.js) without a browser, so it runs on a busy machine:
// where the two lie on the bed, the duvet stops under their chins, it wiggles, hearts float, the partner is pinned, and stop()
// leaves nothing behind. (test-woohoo.mjs plays it in the real game when there is memory for a browser.)
globalThis.document={createElement:()=>({width:0,height:0,getContext:()=>new Proxy({},{get:(t,k)=>k==='createRadialGradient'?()=>({addColorStop(){}}):()=>{} ,set:()=>true})})};
const THREE=await import('three');const {Woohoo,bedLayout}=await import('./src/woohoo.js');
let fails=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fails++;};
// a king bed 2.1 wide (x) and 2.4 long (z), floor at y 100
const L=bedLayout([10,0,20,12.1,1.37,22.4],100);
ok(!L.alongX&&Math.abs(L.yaw)<1e-9,'a bed long in z lies the two along z');
ok(Math.abs(L.a.x-L.b.x)>.5&&Math.abs(L.a.x-L.b.x)<.8&&L.a.z===L.b.z,'side by side, '+Math.abs(L.a.x-L.b.x).toFixed(2)+' m apart');
ok(L.lift>.4&&L.lift<.7,'on the mattress (lift '+L.lift.toFixed(2)+')');
const scene=new THREE.Scene();const w=new Woohoo(scene);const fig=new THREE.Group();scene.add(fig);
w.start(L,fig,4);ok(w.active&&scene.children.length===2,'starts with its own group');
// heads toward +z (22.4 end)
const heads=()=>[new THREE.Vector3(L.a.x,100.7,22.0),new THREE.Vector3(L.b.x,100.7,22.0)];
const samples=[];let maxHearts=0;
for(let i=0;i<40;i++){w.update(.1,heads);const o=w.on;if(o.blanket)samples.push(o.blanket.geometry.attributes.position.array[1+3*300]);maxHearts=Math.max(maxHearts,o.hearts.length);
  if(i===10){ok(Math.abs(fig.position.x-L.b.x)<1e-9&&Math.abs(fig.position.y-(100+L.lift))<1e-9,'the partner is pinned into the bed');}}
const o=w.on;ok(!!o.blanket,'the duvet is built once they lie down');
o.blanket.updateMatrixWorld(true);o.blanket.geometry.computeBoundingBox();const bb=o.blanket.geometry.boundingBox.clone().applyMatrix4(o.blanket.matrixWorld);
ok(bb.max.z<22.0-.15,'it stops under their chins (top edge z '+bb.max.z.toFixed(2)+', heads at 22.0)');
ok(bb.min.z<20.1,'it reaches the foot of the bed');
ok(bb.max.x-bb.min.x>2.1,'it covers the width and drapes over the sides');
ok(samples.length>5&&Math.max(...samples)-Math.min(...samples)>.004,'it wiggles');
ok(maxHearts>0,'hearts float up ('+maxHearts+' at once)');
ok(w.done(),'it ends on time');
w.stop();ok(!w.active&&scene.children.length===1,'stop() takes everything away');
console.log(fails?fails+' FAILED':'ALL PASS');process.exit(fails?1:0);
