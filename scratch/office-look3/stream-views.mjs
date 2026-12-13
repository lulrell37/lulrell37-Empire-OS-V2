// node stream-views.mjs <prefix> [page url]  ->  out/<prefix>-<view>.png
// Fixed stills used to check that the streamed (folder) build looks the same as the one-file build: the office, the tower, the
// estates inside and out, and a photo-built persona up close. Every view first pulls in what streams near its camera
// (window.__stream.near; the one-file build has no __stream and has everything already) and waits for it (__pbrReady).
import {launch,pageUrl} from './lib.mjs';import fs from 'fs';
const pre=process.argv[2]||'sv';const url=process.argv[3]||pageUrl();const only=process.argv[4];
const V={
  office:{mode:'office',P:[12,-18],cam:[12,70.3+9,-4],look:[22,70.3+.5,-24]},
  office2:{mode:'office',P:[30,-30],cam:[38,70.3+5,-14],look:[24,70.3+.8,-30]},
  tower_street:{mode:'city',P:[25,-8],cam:[25,4,30],look:[25,40,-26],fov:60},
  tower_far:{mode:'city',P:[25,-8],cam:[110,45,70],look:[25,38,-26],fov:45},
  spawn:{mode:'city',P:[25,-3],play:true},
  wayne:{mode:'city',P:[356,-34],cam:[392,22,-18],look:[356,7,-74]},
  in_wayne:{mode:'city',P:[356,-34],cam:[356,6.5,-61],look:[356,3,-84]},
  doom:{mode:'city',P:[540,-90],cam:[540,40,-30],look:[540,18,-128]},
  in_doom:{mode:'city',P:[540,-90],cam:[540,7,-122.5],look:[540,4,-150]},
  villa:{mode:'city',P:[426,-20],cam:[444,15,-12],look:[426,4,32]},
  in_villa:{mode:'city',P:[426,-20],cam:[426,6.5,22],look:[426,1.5,52],cutOff:true},
  chapel:{mode:'city',P:[264,66],cam:[292,15,-14],look:[264,6,26]},
  in_chapel:{mode:'city',P:[266,444],cam:[266,5.4,17.5],look:[266,1.6,44],cutOff:true},
  lab:{mode:'lab',P:[430,40],cam:[430,34-60,92],look:[430,-60,40]},
  lab_sci:{mode:'lab',P:[418,10],cam:[431,4.5-60,18],look:[418,.8-60,10]},
};
const b=await launch({w:1280,h:720,port:9471});
if(!await b.open(url+(url.includes('?')?'&':'?')+'capture=1&still=1&stream=1&t=11'))console.log('open failed',b.errors.slice(0,3));
fs.mkdirSync('out',{recursive:true});
for(const [n,v] of Object.entries(V)){if(only&&!n.startsWith(only))continue;
  const r=await b.ev(`(async()=>{const g=window.__game,v=${JSON.stringify(v)};g.pause(true);document.querySelectorAll('.hud').forEach(e=>e.style.display='none');
    g.setMode(v.mode);g.P.x=v.P[0];g.P.z=v.P[1];g.snapCam();
    if(window.__stream){window.__stream.near(v.P[0],v.P[1]);if(v.cam)window.__stream.near(v.cam[0],v.cam[2]);}
    if(v.mode==='office')for(let i=0;i<80&&!(g.sky.hdr.day&&g.sky.hdr.night);i++)await new Promise(r=>setTimeout(r,250));
    if(window.__pbrReady)await window.__pbrReady();
    for(let i=0;i<4;i++){g.step(.2);g.render(.016,true);}if(window.__pbrReady)await window.__pbrReady();g.render(.016,true);
    if(v.play){g.renderer.render(g.scene,g.camera);return 'play';}
    if(v.cutOff&&window.__CUT)window.__CUT.uOn.value=0;
    const c=g.camera;c.position.set(...v.cam);c.lookAt(...v.look);c.fov=v.fov||55;c.near=.3;c.far=6000;c.updateProjectionMatrix();g.renderer.render(g.scene,c);return 'ok';})()`);
  await b.shot(`out/${pre}-${n}.png`);console.log(n,r,b.errors.length?b.errors.slice(0,2):'');b.errors.length=0;}
// a photo persona up close (full-detail body), as char-views.mjs does
{const r=await b.ev(`(async()=>{const g=window.__game;g.pause(true);g.setMode('office');const X=30,Z=-20.6;const f=g.office.figs.ara,rb=f.userData.rigged;if(!rb)return 'no rigged body';
    f.position.set(X,70.3,Z);f.rotation.y=0;f.updateMatrixWorld(true);for(const o of Object.values(g.office.figs))if(o!==f)o.visible=false;
    rb.lod(2);for(let i=0;i<120&&!rb.models.hi;i++)await new Promise(r=>setTimeout(r,250));rb.lod(2);
    rb.state.phase='stand';for(let i=0;i<40;i++)rb.setPose({},1/30);
    g.camera.position.set(X,71.3,Z+4.4);g.camera.lookAt(X,71.05,Z);g.camera.fov=34;g.camera.near=.3;g.camera.updateProjectionMatrix();g.renderer.render(g.scene,g.camera);return rb.activeKey;})()`);
  await b.shot(`out/${pre}-char_ara.png`);console.log('char_ara',r,b.errors.length?b.errors.slice(0,2):'');}
b.close();process.exit(0);
