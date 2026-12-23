// node test-tiles.mjs : the ground's tiles (src/tiles.js) hold exactly the same triangles as the sheet they came from, each once
import * as THREE from 'three';import {tile} from './src/tiles.js';
let bad=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)bad++;};
const g=new THREE.PlaneGeometry(3000,2000,200,150);g.rotateX(-Math.PI/2);const key=(I,t)=>[I[t*3],I[t*3+1],I[t*3+2]].join(),was=new Map(),I0=g.index.array.slice();for(let t=0;t<I0.length/3;t++)was.set(key(I0,t),1);
const m=new THREE.Mesh(g,new THREE.MeshBasicMaterial());m.receiveShadow=true;const n=tile(m,5000),all=[m,...m.children];let same=0,extra=0;for(const q of all){const I=q.geometry.index.array;for(let t=0;t<I.length/3;t++)was.delete(key(I,t))?same++:extra++;}
ok(n>8&&all.length===n,`cut into ${n} tiles`);ok(!extra&&!was.size&&same===I0.length/3,`the same ${same} triangles, each once, none turned over`);
ok(all.every(q=>q.geometry.index.count/3<=5000&&q.receiveShadow&&q.geometry.attributes.position===g.attributes.position),'none too big, the points shared, shadows still land');
ok(all.every(q=>{const b=new THREE.Box3(),v=new THREE.Vector3();for(const i of q.geometry.index.array)b.expandByPoint(v.fromBufferAttribute(g.attributes.position,i));return q.geometry.boundingSphere.radius>=b.getSize(v).length()/2-1e-3;}),'each tile knows its true size (so it is never skipped while in view)');
ok(tile(m,5000)===0,'never cut twice');console.log(bad?`${bad} FAILED`:'ALL PASS');process.exit(bad?1:0);
