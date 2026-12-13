// node city-views.mjs [prefix] -> out/<prefix>-<view>.png: fixed city cameras (street level, aerial, suburb, park, night) for before/after looks
import {launch} from './lib.mjs';import path from 'path';
const pre=process.argv[2]||'city';
const V={street:[[-30,2.2,-50],[30,8,-55]],avenue:[[2,2,20],[2,14,-120]],aerial:[[-140,90,60],[20,0,-70]],suburb:[[40,3,152],[90,2,128]],park:[[-20,4,150],[-50,2,118]],tower:[[60,3,-8],[25,30,-26]]};
const T={street:11,avenue:16,aerial:11,suburb:10,park:14,tower:11};
const b=await launch({w:1280,h:720});
for(const t of [11,21]){await b.open('file://'+path.resolve('dist/empire-look3.html')+'?capture=1&still=1&t='+t);
 for(const [n,[p,l]] of Object.entries(V)){if(t===21&&!['street','aerial','avenue'].includes(n))continue;
  await b.ev(`(async()=>{if(window.__pbrReady)await window.__pbrReady();const g=window.__game;g.pause(true);g.P.x=${p[0]};g.P.z=${p[2]};g.snapCam&&g.snapCam();for(let i=0;i<4;i++)g.step(.2);g.render(.016,true);document.querySelectorAll('.hud,#hud,.ui').forEach(e=>e.style.display='none');
   const c=g.camera;c.position.set(${p});c.lookAt(${l});c.fov=60;c.near=.3;c.updateProjectionMatrix();g.renderer.render(g.scene,c);})()`);
  const f=`out/${pre}-${n}${t===21?'-night':''}.png`;await b.shot(f);console.log(f,b.errors.length?b.errors.slice(0,2):'ok');b.errors.length=0;}}
b.close();process.exit(0);
