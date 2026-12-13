// node walkthrough.mjs <outdir> [fps] [onlyShot]: a camera tour of Empire City (frames per shot + one still each); stitch with ffmpeg.
import {launch} from './lib.mjs';import path from 'path';import fs from 'fs';
const OUT=process.argv[2]||'out/walk',FPS=+(process.argv[3]||15),ONLY=(process.argv[4]||'').split(',').filter(Boolean);fs.mkdirSync(OUT,{recursive:true});
const W=+(process.env.W||960),H=+(process.env.H||540),PORT=+(process.env.PORT||9495);
const b=await launch({w:W,h:H,port:PORT});await b.open('file://'+path.resolve('dist/empire-look3.html')+`?capture=1&t=10&w=${W}&h=${H}`);
const OX=25,OY=70.3,OZ=-26,HX=2000,HZ=2000,LY=-60;
// each shot: mode, hour, seconds, focus (where the player stands, for shadows / zone), cam(u) -> [pos, look, fov] with u 0..1
const S=[
 {id:'01-city',title:'Empire City',mode:'city',hour:10,sec:5,focus:[25,-3],cam:u=>{const a=-.6+u*1.1;return[[40+Math.sin(a)*330,210,-10+Math.cos(a)*330],[40,0,-10],48];}},
 {id:'02-downtown',title:'Downtown, the avenue to the tower',mode:'city',hour:10.3,sec:4,focus:[25,0],cam:u=>[[25,3.2,70-u*55],[25,30-u*8,-26],60]},
 {id:'03-tower',title:'The Empire tower',mode:'city',hour:10.5,sec:4.5,focus:[25,-10],cam:u=>{const a=.9-u*.9;return[[25+Math.sin(a)*58,18+u*62,-26+Math.cos(a)*58],[25,40+u*30,-26],55];}},
 {id:'04-office',title:'The office, top floor',mode:'office',hour:11,sec:4.5,focus:[37,-20],cam:u=>{const a=-.35+u*.7;return[[OX+Math.sin(a)*22,OY+15.5,OZ+Math.cos(a)*22],[OX,OY,OZ-1.5],52];}},
 {id:'05-booths',title:'The booths',mode:'office',hour:11.1,sec:5,focus:[37,-20],cam:u=>[[OX-9.5+u*17,OY+2.1,OZ+8.3],[OX-6+u*15,OY+1.1,OZ-3],66]},
 {id:'06-lounge',title:'Lounge and kitchen',mode:'office',hour:11.2,sec:3.5,focus:[37,-20],cam:u=>[[OX-2+u*3,OY+3-u*.8,OZ+10.5-u*2],[OX+1,OY+.8,OZ+3],62]},
 {id:'07-river',title:'River, bridge and park',mode:'city',hour:13,sec:4.5,focus:[-20,110],cam:u=>[[-80+u*90,28,170],[-25+u*30,0,95],55]},
 {id:'08-suburbs',title:'The suburbs and your house',mode:'city',hour:16,sec:4.5,focus:[64,140],cam:u=>[[120-u*40,34-u*12,215-u*40],[64,2,133],50]},
 {id:'09-home',title:'Your place',mode:'home',hour:19,sec:3.5,focus:[HX,HZ+2],cam:u=>{const a=.7-u*.9;return[[HX+Math.sin(a)*9,6.5,HZ+Math.cos(a)*9],[HX,.6,HZ],55];}},
 {id:'10-chapel',title:"Abraham's chapel",mode:'city',hour:9,sec:4,focus:[266,11],cam:u=>{const a=.5+u*.6;return[[266+Math.sin(a)*42,16,30+Math.cos(a)*42],[266,5,30],50];}},
 {id:'11-wayne',title:'Wayne Manor',mode:'city',hour:17.5,sec:4.5,focus:[356,-52],cam:u=>{const a=.6-u*.8;return[[356+Math.sin(a)*62,24,-74+Math.cos(a)*62],[356,6,-74],50];}},
 {id:'12-batcave',title:'The Batcave',mode:'cave',hour:17.5,sec:4.5,focus:[356,-78],cam:u=>{const a=.4+u*.8;return[[356+Math.sin(a)*28,LY+13,-78+Math.cos(a)*28],[356,LY+1,-78],55];}},
 {id:'13-mansion',title:'The mansion, S.T.E.P.H.A.N.I.E. and Malaysia',mode:'city',hour:12,sec:4,focus:[426,13],cam:u=>{const a=.5-u*.7;return[[426+Math.sin(a)*58,22,37+Math.cos(a)*58],[426,6,37],50];}},
 {id:'14-lab',title:'The lab under the mansion',mode:'lab',hour:12,sec:4.5,focus:[430,40],cam:u=>{const a=-.3+u*.8;return[[430+Math.sin(a)*34,LY+15,40+Math.cos(a)*34],[430,LY+1,40],55];}},
 {id:'15-latveria',title:'Latveria and Castle Doom',mode:'city',hour:18.3,sec:5,focus:[540,-88],cam:u=>{const a=.3+u*.7;return[[540+Math.sin(a)*120,55-u*15,-130+Math.cos(a)*120],[540,14,-130],48];}},
 {id:'16-night',title:'Empire City at night',mode:'city',hour:21.5,sec:5,focus:[25,-3],cam:u=>{const a=.5+u*1.1;return[[40+Math.sin(a)*300,170,-10+Math.cos(a)*300],[40,10,-10],48];}},
];
await b.ev(`(()=>{document.querySelectorAll('.hud,#hint,#toast,#panel,#dlg,#where,#clock,#help').forEach(e=>e&&(e.style.display='none'));const st=document.createElement('style');st.textContent='.hud,#hint,#toast,#panel,#dlg,#help{display:none!important}';document.head.appendChild(st);window.__game.sky.auto=false;})()`);
for(const s of S){if(ONLY.length&&!ONLY.some(o=>s.id.startsWith(o)))continue;
  const dir=path.join(OUT,s.id);fs.mkdirSync(dir,{recursive:true});
  await b.ev(`(async()=>{const g=window.__game;g.setMode(${JSON.stringify(s.mode)});g.sky.set(${s.hour},true);g.P.x=${s.focus[0]};g.P.z=${s.focus[1]};g.P.path=null;for(let i=0;i<10;i++)g.step(.1);
    if(${JSON.stringify(s.mode)}==='office')for(let i=0;i<60&&!(g.sky.hdr.day&&g.sky.hdr.night);i++)await new Promise(r=>setTimeout(r,250));})()`);
  const n=Math.round(s.sec*FPS),t0=Date.now();
  for(let i=0;i<n;i++){const u=n>1?i/(n-1):0,e=u*u*(3-2*u);const [p,l,f]=s.cam(e);
    await b.ev(`(()=>{const g=window.__game;g.P.x=${s.focus[0]};g.P.z=${s.focus[1]};g.step(${1/FPS});g.camera.position.set(${p});g.camera.lookAt(${l});g.camera.fov=${f};g.camera.updateProjectionMatrix();g.renderer.render(g.scene,g.camera);})()`);
    await b.shot(path.join(dir,String(i).padStart(4,'0')+'.png'));}
  console.log(s.id,n,'frames',((Date.now()-t0)/n|0)+'ms/frame',b.errors.length?b.errors[0].slice(0,160):'');
  fs.writeFileSync(path.join(dir,'title.txt'),s.title);}
b.close();process.exit(0);
