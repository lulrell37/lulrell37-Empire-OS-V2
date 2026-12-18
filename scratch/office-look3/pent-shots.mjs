// node pent-shots.mjs : pictures of the furnished penthouse in the real game (q=low, 960x600, memory watchdog). out/pent/*.png
import {launch,pageUrl} from './lib.mjs';import os from 'os';import fs from 'fs';
fs.mkdirSync('out/pent',{recursive:true});
const b=await launch({w:960,h:600,port:9489});
const dog=setInterval(()=>{if(os.freemem()<1.2e9){console.log('memory watchdog: stopping');b.close();process.exit(2);}},1000);dog.unref();
const E=b.ev;await b.open(pageUrl().replace(/\?.*$/,'')+'?q=low&t=15&capture=1');
await E(`(()=>{const g=window.__game;g.pause(true);localStorage.clear();g.P.home='tarell';const h=g.homes.tarell;h.setFloor(0);g.setMode('home');g.P.x=h.spawn.x;g.P.z=h.spawn.z;g.snapCam();window.__open=true;return 1})()`);
// [name, floor, camera local xyz (y above that floor), target local xyz]
const V=[['great-room-living',0,[-4.5,1.7,1.2],[-12,1,-8]],['dining-and-kitchen',0,[-6,1.7,-1],[8,1,-8]],['kitchen',0,[3,1.7,-3],[12,1,-10]],
 ['study',0,[-10.5,1.7,9.5],[-14.5,1,3]],['foyer',0,[2,1.7,9.5],[-4,1.2,4]],['media-room',0,[11.5,1.7,-1.5],[11.5,1.2,4.5]],['wine-room',0,[-6.4,1.7,1.8],[-8.6,1.1,4]],
 ['primary-bedroom',1,[-4,1.7,-2],[-9,.8,-10]],['primary-bath',1,[-9,1.7,2.5],[-13,1,10]],['walk-in-closet',1,[-3.5,1.7,1.6],[-3.5,1,10]],['lounge',1,[11.5,1.7,1],[11.5,1,10]],['terrace',1,[4,1.7,-2],[10,1,-10]]];
for(const [n,f,c,t] of V){
  await E(`(()=>{const g=window.__game,h=g.homes.tarell;h.setFloor(${f});g.setFloor&&g.setFloor(${f});const y=h.floors[${f}].y;
    const fl=h.floors[${f}];for(let i=0;i<30;i++)h.update(.1,fl.doors.map(d=>d.mid));
    window.__shotCam=[h.ox+${c[0]},y+${c[1]},h.oz+${c[2]},h.ox+${t[0]},y+${t[1]},h.oz+${t[2]}];g.P.x=h.ox+${c[0]};g.P.z=h.oz+${c[2]};
    for(let i=0;i<20;i++){g.step(.1);g.render(.1);}return 1})()`);
  await new Promise(r=>setTimeout(r,2500));   // streamed furniture loads in
  await E(`(()=>{const g=window.__game;for(let i=0;i<10;i++){g.step(.1);g.render(.1);}return 1})()`);
  await b.shot(`out/pent/${n}.png`);console.log('wrote',n);}
console.log('errors',b.errors.slice(0,3));await b.close();process.exit(0);
