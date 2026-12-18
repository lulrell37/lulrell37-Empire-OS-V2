// node road-views.mjs [prefix] -> out/roads/<prefix>-<view>.png: low-quality (?q=low, 640x360) looks at the new road network.
// Never full quality on this 8 GB machine (AGENTS.md): small window, ?q=low, one page, memory watchdog in lib.mjs.
import {launch,pageUrl} from './lib.mjs';
const pre=process.argv[2]||'r';
const V={beach:['city',[-60,4,74],[-20,1,58]],beach2:['city',[30,12,76],[70,0,50]],aerial:['city',[-160,110,90],[10,0,-60]],junction:['city',[-12,9,22],[25,0,-8]],bayshore:['city',[-70,7,70],[0,0,48]],
  crescent:['suburbs',[20,22,190],[70,0,140]],street:['city',[48,1.7,-3],[48,2,-40]]};
const b=await launch({w:640,h:360});
await b.open(pageUrl()+'?q=low&capture=1&stream=1&t=11&still=1');
const only=process.env.VIEWS?process.env.VIEWS.split(','):null;
for(const [n,[area,p,l]] of Object.entries(V)){if(only&&!only.includes(n))continue;
  await b.ev(`(async()=>{const g=window.__game;if(g.area!=='${area}'){g.travel('${area}');for(let i=0;i<80&&g.busy;i++){g.step(.1);await new Promise(r=>setTimeout(r,60));}}for(let i=0;i<20;i++)g.step(.1);g.pause(true);
    document.querySelectorAll('body > div').forEach(d=>{if(d.id!=='app')d.style.visibility='hidden'});
    const c=g.camera;c.position.set(${p});c.lookAt(${l});c.fov=60;c.near=.3;c.updateProjectionMatrix();await new Promise(r=>setTimeout(r,1500));g.renderer.render(g.scene,c);return 1})()`);
  const f=`out/roads/${pre}-${n}.png`;await b.shot(f);console.log(f,b.errors.length?b.errors.slice(0,2):'ok');b.errors.length=0;}
b.close();process.exit(0);
