// The office floor as the street needs it while nobody is up there (src/officePlan.js): where he and the team can walk, sit and stand, and a small picture of the furnished floor from
// above, for whoever looks down on the tower. Run again when the office itself changes: LOOK3_DIR=… node office-bake.mjs   (test-insides.mjs fails when the two don't agree)
import {launch,pageUrl} from './lib.mjs';import fs from 'fs';
const b=await launch({w:480,h:270,port:9622});if(!await b.open(pageUrl()+'?q=low&stream=1&t=12'))throw new Error(b.errors.join('|'));
const r=JSON.parse(await b.ev(`(async()=>{const g=__game,o=g.office,T=THREE_=g.THREE||{},r3=v=>Math.round(v*1000)/1000;if(o.show)await o.show();await new Promise(r=>setTimeout(r,4000));
 const bits=o.nav.walk,by=new Uint8Array(Math.ceil(bits.length/8));bits.forEach((v,i)=>{if(v===1)by[i>>3]|=1<<(i&7);});const plan={nav:btoa(String.fromCharCode(...by)),seats:{},spots:{},elev:{},board:{}};
 for(const k in o.seats){const s=o.seats[k];plan.seats[k]=[r3(s.x),r3(s.z),r3(s.yaw)];}for(const k in o.spots){const s=o.spots[k];plan.spots[k]=s.door?{door:s.door.map(r3)}:{x:r3(s.x),z:r3(s.z),yaw:r3(s.yaw),act:s.act,emoji:s.emoji,sit:!!s.sit};}
 plan.elev={x:o.elev.x,z:o.elev.z,go:o.elev.go};plan.board={x:r3(o.boardPos.x),z:r3(o.boardPos.z),go:o.boardPos.go.map(r3)};
 const S=g.scene,C=S.constructor,R=g.renderer,M=g.camera.constructor;const kinds={};S.traverse(x=>{kinds[x.type]=kinds[x.type]||x.constructor;});
 const top=new C(),list=[];for(const q of g.OFFICE_ROOTS)q.traverse(m=>{if(!m.isMesh||m.isSkinnedMesh||m.isBatchedMesh||m.userData.mgPart)return;let p=m,ok=true;for(;p;p=p.parent)if(p.userData.setPose||p.name==='office-shell')ok=false;for(p=m;p&&!g.OFFICE_ROOTS.includes(p);p=p.parent)if(!p.visible)ok=false;const mt=[].concat(m.material)[0];if(!ok||mt.transparent)return;list.push(m);});
 for(const m of list){m.updateWorldMatrix(true,false);const c=new kinds.Mesh(m.geometry,m.material);c.matrixAutoUpdate=false;c.matrix.copy(m.matrixWorld);top.add(c);}
 const L=new kinds.HemisphereLight(0xffffff,0xffffff,Math.PI);top.add(L);
 const sun=[...function*(){const L=[];S.traverse(o=>{if(o.isDirectionalLight&&o.shadow)L.push(o);});yield* L;}()][0],cam=new sun.shadow.camera.constructor(-14,14,9,-9,.1,20);
 cam.position.set(25,80,-26);cam.up.set(0,0,-1);cam.lookAt(25,60,-26);cam.updateMatrixWorld();cam.updateProjectionMatrix();
 const rt=g.renderer.__rt||null;const W=640,H=412;let RT=null;S.traverse(()=>{});RT=g.mkRT?g.mkRT(W,H):null;
 const tm=R.toneMapping,pr=R.getPixelRatio(),sz=R.getSize({x:0,y:0,set(x,y){this.x=x;this.y=y;return this;}}),sh=R.shadowMap.autoUpdate;R.toneMapping=0;R.setPixelRatio(1);R.setSize(W,H,false);R.setRenderTarget(null);R.render(top,cam);
 const cv=document.createElement('canvas');cv.width=W;cv.height=H;cv.getContext('2d').drawImage(R.domElement,0,0,W,H);R.toneMapping=tm;R.setPixelRatio(pr);R.setSize(sz.x,sz.y,false);
 return JSON.stringify({plan,pic:cv.toDataURL('image/jpeg',.8),n:list.length});})()`));
fs.writeFileSync('src/officePlan.js',`// made by office-bake.mjs from the office itself: don't edit by hand\nexport const OFFICE_PLAN=${JSON.stringify(r.plan)};\nexport const OFFICE_TOP=${JSON.stringify(r.pic)};\n`);
fs.writeFileSync('out/office-top.jpg',Buffer.from(r.pic.split(',')[1],'base64'));console.log(r.n,'pieces;',r.pic.length,'characters of picture;',JSON.stringify(r.plan).length,'of plan');await b.close();process.exit(0);
