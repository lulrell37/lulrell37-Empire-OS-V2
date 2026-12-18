// node shot-sharp.mjs [name] : the same street corner at k=1 / .7 / .5 and with old-style settings, full passes on, 2 dots per point. out/speed/
import {launch,pageUrl} from './lib.mjs';const b=await launch({w:480,h:270,port:9474});const n=process.argv[2]||'after';
await b.send('Page.addScriptToEvaluateOnNewDocument',{source:`localStorage.setItem('look3-help','1')`});
if(!await b.open(pageUrl()+'?q=low&t=11&still=1&post=1&shadows=1&pr=2'))throw new Error(b.errors.join('|'));
await b.ev(`(async()=>{const g=window.__game;g.pause(true);document.querySelectorAll('body>*:not(canvas)').forEach(e=>{if(!e.querySelector('canvas'))e.style.visibility='hidden'});g.cam.pitch=.25;g.cam.dist=12;g.cam.yaw=.6;g.snapCam();for(let i=0;i<6;i++){g.render(.016,true);await new Promise(r=>setTimeout(r,200));}})()`);
for(const k of [1,.7,.5]){const d=await b.ev(`(()=>{const g=window.__game;if(g.postFx().scale)g.postFx().scale(${k});g.render(.001,true);return g.renderer.domElement.toDataURL('image/png')})()`);(await import('fs')).writeFileSync(`out/speed/${n}-${k}.png`,Buffer.from(d.split(',')[1],'base64'));}
console.log('errors',b.errors.slice(0,2).join('|')||'none');b.close();process.exit(0);
