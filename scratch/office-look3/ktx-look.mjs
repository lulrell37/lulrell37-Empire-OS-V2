// node ktx-look.mjs [x,y,z,tx,ty,tz] : the same downtown picture with ordinary photos and with compressed ones (full textures, small window),
// out/ktx/{plain,ktx}.png, and how far apart they are. One browser after the other.
import {launch} from './lib.mjs';import fs from 'fs';import {createRequire} from 'module';
const sharp=createRequire(import.meta.url)('/home/runner/workspace/.tools/gltf/node_modules/sharp');
const cam=(process.argv[2]||'12,2.2,6,30,5,-20').split(',').map(Number);fs.mkdirSync('out/ktx',{recursive:true});
for(const [n,q] of [['plain','&ktx=0'],['ktx','&ktx=1']]){const b=await launch({w:640,h:360,port:9479});if(!await b.open('http://folder/?q=low&capture=1&stream=1&still=1&t=12&hitex=color'+q))throw new Error(b.errors.join('|'));
  await b.ev(`(async()=>{const g=window.__game;window.__shotCam=${JSON.stringify(cam)};for(let i=0;i<25;i++){g.step(.05);await new Promise(r=>setTimeout(r,120));}await window.__pbrReady();for(let i=0;i<4;i++){g.render(.05,true);await new Promise(r=>setTimeout(r,150));}})()`);
  console.log(n,await b.ev('JSON.stringify(window.__ktx)'),'errors',b.errors.slice(0,2).join('|')||'none');await b.shot(`out/ktx/${n}.png`);b.close();await new Promise(r=>setTimeout(r,1500));}
const [a,c]=await Promise.all(['plain','ktx'].map(n=>sharp(`out/ktx/${n}.png`).removeAlpha().raw().toBuffer()));let e=0,big=0;for(let i=0;i<a.length;i++){const d=Math.abs(a[i]-c[i]);e+=d*d;if(d>40)big++;}
console.log('psnr',(10*Math.log10(65025/(e/a.length))).toFixed(1),'pixels far apart',(100*big/a.length).toFixed(2)+'%');
await sharp({create:{width:1280,height:360,channels:3,background:'#000'}}).composite([{input:'out/ktx/plain.png',left:0,top:0},{input:'out/ktx/ktx.png',left:640,top:0}]).png().toFile('out/ktx/side.png');process.exit(0);
