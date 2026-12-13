// node interior-views.mjs [prefix] [only] -> out/<prefix>-<view>.png: the furnished interiors (homes, Wayne Manor, Doom's hall, the
// villa, the lab, the chapel, the Batcave), checked the safe way (AGENTS.md rule 5): ?q=low, a small 640x360 window, state read
// through window.__game, and a memory watchdog that stops Chrome if the machine runs short. Needs the streamed build (node build.mjs).
// Each view also lists how many furniture pieces loaded and any that failed (console warnings "estate prop ...").
import {launch} from './lib.mjs';import fs from 'fs';import os from 'os';
const pre=process.argv[2]||'room';const only=process.argv[3];
const H={tarell:[2000,2000],dion:[2100,2000]};
// [mode, where he stands [x,z], camera [x,y,z], look at [x,y,z]] (lab: heights from the lab floor; game() adds its level)
const V={};
for(const [id,[x,z]] of Object.entries(H)){
  V[`home_${id}`]=['home:'+id,[x,z+3],[x,10.5,z+8.5],[x,0,z-1.2]];
  V[`home_${id}_bed`]=['home:'+id,[x,z+3],[x-1.2,4.2,z+.6],[x-5.4,.6,z-3.8]];
  V[`home_${id}_living`]=['home:'+id,[x,z+3],[x+.8,3,z+1.6],[x+.8,.8,z-4]];
  V[`home_${id}_kitchen`]=['home:'+id,[x,z+3],[x+2,3.6,z+3.2],[x+5.4,.8,z-2]];
}
Object.assign(V,{
  wayne_study:['city',[356,-60],[345.5,4.2,-77.5],[338,.6,-84]], wayne_hall:['city',[356,-60],[356,6.5,-61],[356,3,-84]],
  doom_hall:['city',[540,-120],[540,8,-121],[540,3,-148]], doom_wall:['city',[540,-120],[531,4,-126],[521.5,2.6,-134]],
  chapel:['city',[266,30],[266,5.4,17.5],[266,1.6,44]], chapel_nave:['city',[266,30],[266,2.2,18],[266,4.6,30]], chapel_altar:['city',[266,30],[261,3.2,33],[267,1.6,44]],
  villa:['city',[426,36],[426,6.5,22],[426,1.5,52]], villa_bedroom:['city',[426,36],[408.5,6.6,36],[402.6,4.3,29.5]],
  lab_atrium:['lab',[425,26],[425,5,26],[414,.8,40]], lab_sci:['lab',[431,18],[431,4.5,18],[418,.8,10]], lab_bench:['lab',[420,40],[424,3.4,30],[416,.9,33]],
  cave:['cave',[356,-80],[356,9,-80],[356,1,-98]], cave_bench:['cave',[356,-80],[340,5,-84],[334,1,-96]]});
const b=await launch({w:640,h:360,port:9447});
// memory watchdog: stop before the machine runs out
const dog=setInterval(()=>{if(os.freemem()<700e6){console.error('memory low, stopping');b.close();process.exit(2);}},1000);
const ok=await b.open('http://folder/?q=low&capture=1&still=1&stream=1&t=13');if(!ok){console.error('page did not start',b.errors.slice(0,3));b.close();process.exit(1);}
await b.send('Runtime.enable');
fs.mkdirSync('out',{recursive:true});
for(const [n,[mode,pl,c,l]] of Object.entries(V)){if(only&&!n.startsWith(only))continue;
  const r=await b.ev(`(async()=>{const g=window.__game;g.pause(true);const [m,hid]=${JSON.stringify(mode)}.split(':');
    if(m==='home'){g.P.home=hid;g.enterHome(hid);for(let i=0;i<30;i++){await new Promise(r=>setTimeout(r,60));g.step(.1);}}
    else if(m==='lab'){g.enterLab&&g.enterLab();for(let i=0;i<30;i++){await new Promise(r=>setTimeout(r,60));g.step(.1);}}
    else if(m==='cave'){g.enterCave&&g.enterCave();for(let i=0;i<30;i++){await new Promise(r=>setTimeout(r,60));g.step(.1);}}
    else g.setMode('city');
    const pl=${JSON.stringify(pl)};g.P.x=pl[0];g.P.z=pl[1];g.P.path=null;
    if(window.__stream){window.__stream.near(pl[0],pl[1]);window.__stream.near(${c[0]},${c[2]});}
    for(let i=0;i<6;i++){g.step(.2);g.render(.016,true);}if(window.__pbrReady)await window.__pbrReady();await new Promise(r=>setTimeout(r,400));if(window.__pbrReady)await window.__pbrReady();
    if(window.__CUT)window.__CUT.uOn.value=0;const lv=(m==='lab'||m==='cave')&&g.places.floorY?g.places.floorY(m):0;
    const cam=g.camera;cam.position.set(${c[0]},${c[1]}+lv,${c[2]});cam.lookAt(${l[0]},${l[1]}+lv,${l[2]});cam.fov=60;cam.near=.1;cam.far=3000;cam.updateProjectionMatrix();g.renderer.render(g.scene,cam);
    const h=g.home;return {mode:g.P.mode,home:g.P.home,lv,furniture:h&&h.furniture?h.furniture.children.length:null};})()`);
  const f=`out/${pre}-${n}.png`;await b.shot(f);console.log(f,JSON.stringify(r),b.errors.length?b.errors.slice(0,2):'ok');b.errors.length=0;}
clearInterval(dog);b.close();process.exit(0);
