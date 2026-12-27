// node city-views.mjs: sharp pictures of the city as it looks with the 4K textures, safely on the 8 GB build machine: the window stays
// 640x360 and each picture is drawn in NxN pieces through camera.setViewOffset, then joined (N=3 -> 1920x1080). Pieces overlap by PAD
// pixels, so bloom / AO / sharpening don't leave seams. VIEWS=a,b picks views; N=1 for a quick look. One browser, memory guard (lib.mjs).
import {launch,pageUrl} from './lib.mjs';import fs from 'fs';import {execFileSync} from 'child_process';
const N=+(process.env.N||3),PAD=40,W=640,H=360,iw=W-2*PAD,ih=H-2*PAD,FW=1920*N/3|0,FH=1080*N/3|0;
const V=JSON.parse(fs.readFileSync(process.env.VFILE||new URL('./city-views.json',import.meta.url)));
const only=process.env.VIEWS?process.env.VIEWS.split(','):Object.keys(V);fs.mkdirSync('out/views',{recursive:true});
const T=process.env.T||11;
const b=await launch({w:W,h:H});await b.open(pageUrl()+`?q=low&capture=1&stream=1&t=${T}&still=1${process.env.LITE?"":"&shadows=1&post=1&hitex=color&aniso=16"}`);
const J=js=>b.ev(`(async()=>{const g=window.__game,wait=ms=>new Promise(r=>setTimeout(r,ms));${js}})()`);
await J(`for(const el of document.querySelectorAll('body *'))if(el.tagName!=='CANVAS'&&!el.querySelector('canvas'))el.style.visibility='hidden';return 1`);
for(const n of only){const v=V[n],[p,l]=[v.from,v.to];
  await J(`if(g.area!=='${v.area||'city'}'){g.travel('${v.area||'city'}');for(let i=0;i<80&&g.busy;i++){g.step(.1);await wait(60);}}
    g.camera.clearViewOffset();window.__shotCam=${JSON.stringify([...p,...l])};g.camera.fov=${v.fov||50};g.camera.updateProjectionMatrix();
    g.P.path=null;g.P.x=${v.at?v.at[0]:p[0]};g.P.z=${v.at?v.at[1]:p[2]};if(g.P.group)g.P.group.visible=false;
    for(let i=0;i<60;i++){g.step(.05);await wait(90);}await wait(4000);for(let i=0;i<5;i++)g.step(.03);g.cars.paused=true;g.pause(true);await wait(200);return 1`);
  const cols=Math.ceil(FW/iw),rows=Math.ceil(FH/ih),args=['-size',`${FW}x${FH}`,'xc:black'];
  for(let r=0;r<rows;r++)for(let c=0;c<cols;c++){const x=c*iw-PAD,y=r*ih-PAD;
    await J(`g.camera.setViewOffset(${FW},${FH},${x},${y},${W},${H});const po=g.postFx&&g.postFx();if(po&&po.grade)po.grade.uniforms.tile.value.set(${x/FW},${1-(y+H)/FH},${W/FW},${H/FH});g.render(0,true);return 1`);
    const f=`/tmp/cv-${process.pid}-${r}-${c}.png`;await b.shot(f);args.push('(',f,'-crop',`${iw}x${ih}+${PAD}+${PAD}`,'+repage',')','-geometry',`+${c*iw}+${r*ih}`,'-composite');}
  execFileSync('magick',[...args,'-quality','92',`out/views/${n}.jpg`]);
  for(const f of args.filter(a=>a.startsWith('/tmp/cv-')))fs.rmSync(f,{force:true});
  await J(`g.camera.clearViewOffset();g.cars.paused=false;g.pause(false);return 1`);
  console.log(n,b.errors.length?b.errors.slice(0,2).join(' | '):'ok');b.errors.length=0;}
b.close();process.exit(0);
