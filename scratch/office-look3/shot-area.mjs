// node shot-area.mjs <tag> <area|area:x,y,z,tx,ty,tz[,fov]> [day|night] [port] : an area as it is met: from its entrance, and along four ways from there. out/area/<tag>-<area>-<n>.png
import {launch,pageUrl,availMB} from './lib.mjs';import fs from 'fs';fs.mkdirSync('out/area',{recursive:true});
const TAG=process.argv[2]||'x',[A,C]=(process.argv[3]||'suburbs').split(':'),T=process.argv[4]||'day';
const b=await launch({w:+(process.env.W||800),h:+(process.env.H||450),port:9617});
try{await b.send('Page.addScriptToEvaluateOnNewDocument',{source:`localStorage.setItem('look3-help','1')`});
 await b.open(pageUrl()+'?q=low&capture=1&stream=1&t='+(T==='night'?22:14)+'&still=1&shadows=1&post=1&people=0');console.log('open',process.uptime()|0,availMB());
 const J=s=>b.ev(`(async()=>{const g=window.__game,P=g.P,wait=ms=>new Promise(r=>setTimeout(r,ms));${s}})()`,{timeout:120000});
 console.log('there',JSON.stringify(await J(`for(let i=0;i<100;i++){if(g.travel('${A}'))break;await wait(200);}for(let i=0;i<300&&g.busy;i++){await wait(100);}for(let i=0;i<30;i++){g.step&&g.step(.05);await wait(40);}return [P.x,P.y,P.z,P.yaw,P.mode];`)),availMB());
 await J(`g.pause&&g.pause(true);for(const e of document.querySelectorAll('body *'))if(e.tagName!=='CANVAS'&&!e.querySelector('canvas'))e.style.visibility='hidden';for(const c of document.querySelectorAll('canvas'))if(c!==g.renderer.domElement)c.style.display='none';g.sky.auto=false;g.scene.traverse(o=>{if(o.name==='labels')o.visible=false;});`);
 const at=await J('return [P.x,P.y||0,P.z,P.yaw]'),L=C?[C.split(',').map(Number)]:[0,1.2,-1.2,Math.PI].map((d,i)=>{const [x,y,z,w]=at,s=Math.sin(w+d),c=Math.cos(w+d);return [x-s*3,y+1.9,z-c*3,x+s*20,y+3.2,z+c*20,62];}).concat([[at[0]-Math.sin(at[3])*22,at[1]+26,at[2]-Math.cos(at[3])*22,at[0]+Math.sin(at[3])*40,at[1],at[2]+Math.cos(at[3])*40,55]]);
 for(const [n,c] of L.entries()){await J(`window.__shotCam=${JSON.stringify(c.slice(0,6))};g.camera.fov=${c[6]||58};g.camera.updateProjectionMatrix();for(let i=0;i<36;i++){g.step(.03);if(i%6===5)g.render(.03,true);await wait(60);}g.render(.03,true);g.render(.03,true);`);await b.shot(`out/area/${TAG}-${A}-${n}.png`);console.log('shot',n,availMB());}
if(process.env.PROBE)console.log('probe',JSON.stringify(await J(process.env.PROBE)));
}catch(e){console.log('FAIL',String(e).slice(0,300));}finally{console.log('errors',b.errors.slice(0,4));b.close();}process.exit(0);
