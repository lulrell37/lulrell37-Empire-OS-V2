// node life-clip.mjs : a short low-quality clip of the life sim (Life panel, Dion's family in the yard, a drive), frames to
// out/clip-life/, then ffmpeg -> out/life-clip.mp4. Same light rules as test-life.mjs (?q=low, 640x360, memory watchdog).
import {launch,pageUrl} from './lib.mjs';import fs from 'fs';import {execSync} from 'child_process';
const PORT=9482,U=`[u]ser-data-dir=/tmp/chr-look3-${PORT}`;const reap=()=>{try{execSync(`pkill -f '${U}' || true`);}catch{}};reap();process.on('exit',reap);
const b=await launch({w:640,h:360,port:PORT});
setInterval(()=>{try{const kb=execSync(`for p in $(pgrep -f ${U}); do awk '/^Pss:/{print $2}' /proc/$p/smaps_rollup 2>/dev/null; done | awk '{s+=$1} END {print s+0}'`).toString().trim()|0;if(kb/1024>3500){console.log('memory watchdog');b.close();process.exit(1);}}catch{}},1000);
const E=b.ev,JA=async js=>E(`(async()=>{const g=window.__game;${js}})()`);
if(!await b.open(pageUrl()+'?q=low&capture=1&stream=1&t=12&still=1'))throw new Error('page failed '+b.errors.join('|'));
await E('window.__game.pause(true);1');
const D='out/clip-life';fs.rmSync(D,{recursive:true,force:true});fs.mkdirSync(D,{recursive:true});let n=0;
const frame=async(k=1,dt=1/15)=>{for(let i=0;i<k;i++){await E(`window.__game.step(${dt});window.__game.render(${dt},true);1`);await b.shot(`${D}/f${String(n++).padStart(4,'0')}.png`);}};
await JA(`g.travel('suburbs');for(let i=0;i<150&&g.busy;i++){g.step(.1);await new Promise(r=>setTimeout(r,60));}for(let i=0;i<60;i++)g.step(.1);return 1`);
await frame(20);
await JA(`document.getElementById('bLife').click();return 1`);await frame(30);
await JA(`document.querySelector('#simP [data-t="goals"]')&&document.querySelector('#simP [data-t="goals"]').click();return 1`);await frame(20);
await JA(`document.getElementById('bLife').click();return 1`);
// the boys in Dion's yard
await JA(`g.P.x=60;g.P.z=152;g.cam.dist=14;g.cam.pitch=.5;return 1`);await frame(40);
// drive
await JA(`await g.play.car.enter();return 1`);await frame(10);
await JA(`g.play.car.keys.arrowup=true;return 1`);await frame(60);
await JA(`g.play.car.keys.arrowleft=true;return 1`);await frame(15);
await JA(`g.play.car.keys.arrowleft=false;return 1`);await frame(30);
await JA(`g.play.car.keys={};return 1`);await frame(15);
await JA(`g.play.car.park();return 1`);await frame(20);
b.close();
execSync(`ffmpeg -y -loglevel error -framerate 15 -i ${D}/f%04d.png -c:v libx264 -pix_fmt yuv420p -crf 26 out/life-clip.mp4`);
console.log('frames',n,'->',(fs.statSync('out/life-clip.mp4').size/1024|0)+' KB');process.exit(0);
