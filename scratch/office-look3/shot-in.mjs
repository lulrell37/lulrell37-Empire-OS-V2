// Insides at eye level with the full picture effects:  node shot-in.mjs <tag> <apt id> [rooms: 0,3,5] [floor]  -> out/in/<tag>-<id>-r<n>.png   T=hour (14)
import {launch,pageUrl,availMB} from './lib.mjs';import fs from 'fs';
const [tag,id,rooms='0',fl='0']=process.argv.slice(2),T=process.env.T||14;fs.mkdirSync('out/in',{recursive:true});
const b=await launch({w:+(process.env.W||960),h:+(process.env.H||540),port:9553});
try{if(!await b.open(pageUrl().replace(/\?.*$/,'')+`?q=low&t=${T}&still=1&capture=1&stream=1&post=1&shadows=1&people=0`))console.log('page errors',b.errors.slice(0,3));
const J=async js=>JSON.parse(await b.ev(`(async()=>{const g=window.__game,P=g.P,wait=ms=>new Promise(r=>setTimeout(r,ms)),run=async(n,dt=.05)=>{for(let i=0;i<n;i++){g.step(dt);if(i%10===9)await wait(4);}},until=async(f,s=30,dt=.05)=>{for(let i=0;i<s/dt;i++){if(f())return true;g.step(dt);if(i%10===9)await wait(4);}return !!f();};
  const click=async t=>{const e=[...document.querySelectorAll('#dlg button')].find(q=>q.textContent.includes(t));if(!e)return false;e.click();await run(4);return true;};const out=await(async()=>{${js}})();return JSON.stringify(out===undefined?null:out);})()`));
await b.ev(`window.__game.pause(true);{const s=document.createElement('style');s.textContent='body>*:not(canvas):not(script){opacity:0!important}canvas{opacity:1!important}';document.head.append(s);}1`);
if(/^apt_/.test(id)){await J(`for(let i=0;i<60;i++){if(g.travel('${id}'))break;await run(4,.1);}await until(()=>!g.busy&&g.area==='city',40,.1);await run(10,.1);return 1`);
 console.log('inside',await J(`const d=g.interactables().find(i=>i.k==='apt'&&i.id==='${id}');g.act('apt',d);await run(5);await click('Knock');return await until(()=>P.mode==='home'&&P.home==='${id}'&&!g.busy,25)`));}
else{const G={dion:'dion',mansion:'mansion',lab:'mansion',wayne:'wayne',keep:'latveria',jackie:'jackie'}[id];
 if(G)console.log('went',await J(`let r=false;for(let i=0;i<60&&!r;i++){r=g.travel('${G}');if(!r)await run(4,.1);}await until(()=>!g.busy&&g.area!=='city',40,.1);await run(30,.1);return [r,g.area]`),availMB());
 await J(`g.P.home='${id}';const h=g.homes['${id}'];h.setFloor(${fl});g.setMode('home');P.x=h.spawn?h.spawn.x:P.x;P.z=h.spawn?h.spawn.z:P.z;g.snapCam();await run(10);return 1`);}
const H=/^apt_/.test(id)?`g.homeById('${id}')`:`g.homes['${id}']`;
await J(`const s=${H}.floors[${fl}];let n=-1;for(let k=0;k<40;k++){await run(3);await wait(150);const m=s.furniture.children.length;if(m===n&&m>4&&k>12)break;n=m;}return 1`);
const R=await J(`const h=${H};return {ox:h.ox,oz:h.oz,y:h.floors[${fl}].y,r:h.floors[${fl}].rooms.map(r=>[r.name,r.x0,r.z0,r.x1,r.z1])}`);console.log(R.r.map((r,i)=>i+':'+r[0]).join(' '),availMB());
const gc=async()=>{await b.send('HeapProfiler.collectGarbage');await new Promise(r=>setTimeout(r,1200));};console.log('let go',await J(`const keep=new Set();let n=0;const vis=o=>{if(!o.visible)return;for(const m of [].concat(o.material||[]))for(const k in m)if(m[k]&&m[k].isTexture)keep.add(m[k].source);for(const c of o.children)vis(c);};vis(g.scene);g.scene.traverse(o=>{for(const m of [].concat(o.material||[]))for(const k in m){const t=m[k];if(t&&t.isTexture&&!keep.has(t.source)){t.dispose();n++;}}});return n`));await gc();console.log('free',availMB());
for(const n of rooms.split(',')){const [name,x0,z0,x1,z1]=R.r[+n],i=.45,c=[R.ox+x0+i,R.y+1.75,R.oz+z1-i,R.ox+x1-(x1-x0)*.22,R.y+1.05,R.oz+z0+(z1-z0)*.2];
 await J(`window.__shotCam=${JSON.stringify(c)};g.camera.fov=68;g.camera.updateProjectionMatrix();for(let i=0;i<14;i++){g.step(.03);if(g.sweepPhotos)g.sweepPhotos(g.renderer,g.scene);await wait(120);}g.render(.03,true);g.render(.03,true);return 1`);
 await b.shot(`out/in/${tag}-${id}-r${n}.png`);console.log('saved',name,availMB());}
}catch(e){console.log('FAIL',String(e).slice(0,500));}finally{console.log('errors',b.errors.slice(0,4));b.close();}process.exit(0);
