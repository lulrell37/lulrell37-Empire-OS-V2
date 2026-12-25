// node tour.mjs <tag> <area,area,…> [day|night] : several areas on ONE page load (the load and the shader work are most of shot-area.mjs's time):
// from the entrance ahead, back, and from above; also what each view costs. out/area/<tag>-<area>-<n>.png. VIEWS=0,1,2 picks. Stops before memory runs short.
process.env.TEXMAX??='512';import {launch,pageUrl,availMB} from './lib.mjs';import fs from 'fs';fs.mkdirSync('out/area',{recursive:true});
const [TAG='t',AS='westgate',T='day']=process.argv.slice(2),V=(process.env.VIEWS||'0,1,2').split(',').map(Number),el=()=>process.uptime()|0;
const b=await launch({w:+(process.env.W||800),h:+(process.env.H||450),port:9618});
const J=s=>b.ev(`(async()=>{const g=window.__game,P=g.P,wait=ms=>new Promise(r=>setTimeout(r,ms));${s}})()`,{timeout:90000});
try{await b.send('Page.addScriptToEvaluateOnNewDocument',{source:`localStorage.setItem('look3-help','1')`});
 await b.open(pageUrl()+'?q=low&capture=1&stream=1&t='+(T==='night'?22:14)+'&still=1&shadows=1&post=1&people=0');console.log('open',el()+'s',availMB());let first=true;
 for(const A of AS.split(',')){if(availMB()<2300){console.log('FAIL stopped before '+A+', memory',availMB());break;}
  try{const at=await J(`for(let i=0;i<100;i++){if(g.travel('${A}'))break;await wait(150);}for(let i=0;i<300&&g.busy;i++)await wait(80);g.pause&&g.pause(true);for(let i=0;i<14;i++){g.step(.05);await wait(30);}return [P.x,P.y||0,P.z,P.yaw,g.area];`);if(at[4]!==A)console.log('FAIL asked for '+A+', stands in '+at[4]);
   if(first){first=false;await J(`for(const e of document.querySelectorAll('body *'))if(e.tagName!=='CANVAS'&&!e.querySelector('canvas'))e.style.visibility='hidden';for(const c of document.querySelectorAll('canvas'))if(c!==g.renderer.domElement)c.style.display='none';g.sky.auto=false;const l=g.player&&g.player.userData.label;if(l){l.visible=false;Object.defineProperty(l,'visible',{get:()=>false,set(){}});}`);}
   const [x,y,z,w]=at,L=[0,Math.PI].map(d=>{const s=Math.sin(w+d),c=Math.cos(w+d);return [x-s*3,y+1.9,z-c*3,x+s*20,y+3.2,z+c*20,62];});L.push([x-Math.sin(w)*22,y+26,z-Math.cos(w)*22,x+Math.sin(w)*40,y,z+Math.cos(w)*40,55]);
   for(const n of V){const c=L[n],q=await J(`window.__shotCam=${JSON.stringify(c.slice(0,6))};g.camera.fov=${c[6]};g.camera.updateProjectionMatrix();g.render(.03,true);for(let i=0;i<24;i++){g.step(.03);await wait(50);}const FK=g.world&&g.world.facadeKit;if(FK)FK.update(g.camera.position.x,g.camera.position.z,true);for(let i=0;i<8;i++){g.step(.03);await wait(50);}g.render(.03,true);const I=g.renderer.info;I.autoReset=false;I.reset();g.render(.03,true);const q=[I.render.calls,Math.round(I.render.triangles/1e3)];I.autoReset=true;return q;`);
    await b.shot(`out/area/${TAG}-${A}-${n}.png`);console.log(A,n,el()+'s',availMB()+' MB','draws',q[0],'thousand triangles',q[1]);}
  }catch(e){console.log('FAIL',A,String(e).slice(0,200));}}
}catch(e){console.log('FAIL',String(e).slice(0,300));}finally{console.log('errors',b.errors.slice(0,4));b.close();}process.exit(0);
