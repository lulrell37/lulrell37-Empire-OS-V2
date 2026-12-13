// Renders the life round: bathrooms/kitchens per place, Dion, the city kiosks, the phone + HUD UI.
//   node life-views.mjs [outdir]
import {launch} from './lib.mjs';import path from 'path';import fs from 'fs';
const OUT=process.argv[2]||'out/life';fs.mkdirSync(OUT,{recursive:true});
const b=await launch({w:1100,h:700,port:+(process.env.PORT||9493)});await b.open('file://'+path.resolve('dist/empire-look3.html')+'?capture=1&still=1&t=11');
await b.ev(`new Promise(r=>{const w=()=>window.__ready?r():setTimeout(w,200);w();})`);
const shot=async(n,mode,px,pz,cam,look,home)=>{await b.ev(`(()=>{const g=window.__game;g.pause(true);${home?`g.P.home='${home}';`:''}g.setMode('${mode}');g.P.x=${px};g.P.z=${pz};g.snapCam();for(let i=0;i<4;i++)g.step(.2);
  document.querySelectorAll('.hud,#phone').forEach(e=>e.style.visibility='hidden');g.camera.position.set(${cam});g.camera.lookAt(${look});g.camera.fov=55;g.camera.updateProjectionMatrix();g.renderer.render(g.scene,g.camera);})()`);
  await b.shot(OUT+'/'+n+'.png');console.log(n,b.errors.length?b.errors.slice(-1)[0].slice(0,300):'ok');};
const HX=2000,HZ=2000,OX=25,OZ=-26,OY=70.3,LY=-60;
await shot('home_bath','home',HX,HZ+3,`${HX-3.5},7.5,${HZ+8}`,`${HX-5},0,${HZ+2.8}`,'tarell');
await shot('home_kitchen','home',HX,HZ+3,`${HX+4.5},5,${HZ+1.5}`,`${HX+4.4},.6,${HZ-4.4}`,'tarell');
await shot('dion_home','home',2100,HZ+3,`2100,11,${HZ+9}`,`2100,0,${HZ}`,'dion');
await shot('office_rest','office',OX,OZ,`${OX-8},${OY+6},${OZ+12}`,`${OX-12},${OY},${OZ+6.5}`);
await shot('wayne','city',356,-70,`356,22,-48`,`356,0,-66`);
await shot('mansion_kitchen','city',426,36,`418,14,58`,`412,0,46`);
await shot('mansion_bath','city',426,36,`440,10,41`,`451,0,41`);
await shot('chapel','city',266,25,`262,10,26`,`257,0,17.5`);
await shot('keep','city',540,-130,`540,18,-110`,`540,0,-125`);
await shot('cave','cave',348,-58,`348,${LY+12},-50`,`348,${LY},-63`);
await shot('lab','lab',414,50,`414,${LY+10},48`,`414,${LY},58.5`);
await shot('plaza_kiosks','city',25,-8,`25,9,6`,`25,1,-14`);
await shot('park_kiosks','city',-70,118,`-70,12,132`,`-72,0,114`);
await shot('dion_street','city',64,152,`64,5,147`,`64,1,159`);
// UI: status pill, phone home screen, needs panel, money app
await b.ev(`(()=>{const g=window.__game;g.setMode('city');g.P.x=25;g.P.z=-3;g.snapCam();document.querySelectorAll('.hud,#phone').forEach(e=>e.style.visibility='');document.getElementById('load').style.display='none';
  g.life.fill({hunger:-50,bladder:-70});g.ui.renderStatus();document.getElementById('lifePill').click();g.ui.openPhone('home');for(let i=0;i<3;i++)g.step(.1);g.render(.016,true);})()`);
await b.shot(OUT+'/ui_phone.png');
await b.ev(`(()=>{const g=window.__game;g.ui.show('money');g.render(.016,true);})()`);await b.shot(OUT+'/ui_money.png');
await b.ev(`(()=>{const g=window.__game;g.ui.closePhone();document.getElementById('lifePill').click();g.talkToPersona&&0;g.render(.016,true);})()`);
console.log('errors:',b.errors.length,b.errors.slice(0,5).map(e=>e.slice(0,200)));
b.close();process.exit(0);
