// node shot-savage.mjs : clean pictures of the Savage Land for him (out/savage-pics/). q=low.
import {launch,pageUrl} from './lib.mjs';import fs from 'fs';fs.mkdirSync('out/savage-pics',{recursive:true});
const b=await launch({w:1100,h:620,port:9571}),E=b.ev,only=process.env.ONLY;
const J=async js=>JSON.parse(await E(`(async()=>{const g=window.__game,Q=g.savager(),P=g.P,plan=g.savagePlan,wait=ms=>new Promise(r=>setTimeout(r,ms)),run=async(n,dt=.04)=>{for(let i=0;i<n;i++){g.step(dt);Q.after(dt);if(Q.me)Q.me.hp=Math.max(Q.me.hp,400);if(i%6===5)await wait(12);}};
 const look=(x,y,z,tx,ty,tz)=>{const G=plan.savageY(x,z),w=plan.waterY(x,z);g.camera.position.set(x,Math.max(G,w==null?-99:w)+y,z);g.camera.lookAt(tx,ty,tz);g.camera.updateMatrixWorld();g.render(.016,true);};
 const go=(x,z,yaw)=>{Q.reset({x,z,yaw});g.cam.yaw=yaw+Math.PI;};return JSON.stringify(await(async()=>{${js}})()??null);})()`));
const snap=async n=>{await b.shot(`out/savage-pics/${n}.png`);console.log('saved',n);};
try{await b.open(pageUrl()+'?q=low&t=10&capture=1&stream=1&at=chapel');await E('window.__game.pause(true);1');
console.log(await J(`g.travel('savage');for(let i=0;i<900&&!Q.on;i++){g.step(.05);if(i%5===4)await wait(20);}await run(40);return [Q.on,g.area];`));
await E(`{const s=document.createElement('style');s.textContent='body *{visibility:hidden!important}canvas#'+(document.querySelector('canvas').id||'c')+'{visibility:visible!important}';document.head.append(s);}1`);
const place=async(n,x,z,yaw,h,tx,ty,tz)=>{if(only&&!only.includes(n[0]))return;console.log(n,await J(`go(${x},${z},${yaw});await run(40);look(${x},${h},${z},${tx},${ty},${tz});return [plan.biome(${x},${z}),plan.savageY(${x},${z})];`));await snap(n);};
await place('1-landing-beach',2318,2446,1.57,3,2380,5,2425);
await place('2-volcano-old-ember',2690,2330,1.0,7,2806,62,2266);
await place('3-swamp',2736,2476,1.57,3,2800,2,2484);
await place('4-lake',2618,2350,2.1,4,2660,5,2325);
const beast=async(n,k,d,h)=>{if(only&&!only.includes(n[0]))return;console.log(n,await J(`const c=Q.isle.c.filter(f=>f.kind==='${k}'&&f.hp>0)[0];if(!c)return 'none';let s=[c.x+${d},c.z],best=1e9;for(let i=0;i<24;i++){const a=i*.2618,x=c.x+Math.sin(a)*${d},z=c.z+Math.cos(a)*${d};if(!Q.open(x,z)||plan.depth(x,z)>.3)continue;let t=0;for(let q=2;q<${d}-1;q+=1){const X=x+(c.x-x)*q/${d},Z=z+(c.z-z)*q/${d};if(!Q.open(X,Z))t++;t+=plan.nodesNear(X,Z,1.6).length;}if(t<best){best=t;s=[x,z];}}
 go(s[0],s[1],Math.atan2(c.x-s[0],c.z-s[1]));for(let i=0;i<60&&!Q.herd.some(q=>q.f===c&&q.b);i++){await run(2,.02);await wait(80);}await run(4,.02);const dx=s[0]-c.x,dz=s[1]-c.z,L=Math.hypot(dx,dz)||1,X=c.x+dx/L*${d},Z=c.z+dz/L*${d};g.player.visible=false;look(X,${h},Z,c.x,plan.savageY(c.x,c.z)+${h}*.8,c.z);g.player.visible=true;return [best,!!Q.herd.find(q=>q.f===c&&q.b),Math.hypot(c.x-X,c.z-Z).toFixed(1)];`));await snap(n);};
await beast('5-tyrant','rex',10,2.2);await beast('6-three-horns','trike',9,1.8);await beast('7-long-neck','brachio',24,3);await beast('8-plate-back','stego',9,1.8);await beast('9-raptor','raptor',5,1.2);
console.log('errors',b.errors.slice(0,3));}finally{b.close();}
