// node build-pics.mjs : pictures of build mode for him: carrying a piece, one that doesn't fit, a new room, before/after. Laptop size.
import {launch,pageUrl} from './lib.mjs';import fs from 'fs';fs.mkdirSync('out/build',{recursive:true});
const b=await launch({w:1280,h:760,port:9553});await b.open(pageUrl().replace(/\?.*$/,'')+'?q=low&t=14&capture=1&stream=1');await b.ev('__game.pause(true);1');
const J=js=>b.ev(`(async()=>{const g=__game,P=g.P,B=g.hb(),HE=g.HE,wait=ms=>new Promise(r=>setTimeout(r,ms)),run=async n=>{for(let i=0;i<n;i++){g.step(.05);if(i%5===4)await wait(12);}},find=k=>B.list.find(p=>p.key===k);${js};return 1})()`);
const shot=async(n,x,z,d,yaw=0,pitch=1.02)=>{await J(`g.cam.yaw=${yaw};g.cam.px=B.ox+${x};g.cam.pz=B.oz+${z};g.cam.dist=${d};g.cam.pitch=${pitch};await run(60);await wait(2500);await run(10);g.placeCam(.1,true);g.render(.1,true)`);await b.shot('out/build/'+n+'.png');};
await J(`g.enterHome('tarell');for(let i=0;i<200&&(P.mode!=='home'||g.busy);i++){await run(2);await wait(50);}await run(40);g.playRef().sim.pay(B.me(),120000);B.start()`);
await shot('p0-before',-9,-7,15);
await J(`B.use('hand');const s=find('xSect');B.hold(s);B.move(s.x-1.5,s.z+.5)`);await shot('p1-move',-9,-7,15);
await J(`B.let();B.fetch('jkArt3');B.let();B.fetch('ciWing');B.move(-1,.6)`);await shot('p2-no',-1,1,12);
await J(`B.let();B.use('room');B.down=B.down;B.draw0=[-15,-11];B.draw1=[-10,-6.5];B.marks()`);await shot('p3-draw',-10,-7,15);
await J(`B.draw0=B.draw1=null;const o=HE.addRoom(B.F,-15,-11,-10,-6.5);console.log(o.why);B.rebuild(o,2000);B.rebuild(HE.paintWalls(B.F,-12.5,-8.5,'#5b7f94',false),200);B.rebuild(HE.layFloor(B.F,-12.5,-8.5,'parquet'),200);B.use('hand');B.marks()`);await shot('p4-room',-10,-7,15);
const D=[['xSect','#24503c'],['xArm','#d9a93a'],['lounge','#1c2740'],['xDTable','#1b1c1f'],['xDChair','#8d1f26']];
await J(`B.undo();B.undo();B.undo();B.use('dye');let e=E0();function E0(){return H().edits.e(0)}function H(){return g.homeById('tarell')}for(const [k,c] of ${JSON.stringify(D)})for(const p of B.list.filter(p=>p.key===k))e=g.dye1(e,p.id,c);B.commit(e)`);await shot('p5-dye',-6,-6.5,12);
await b.close();process.exit(0);
