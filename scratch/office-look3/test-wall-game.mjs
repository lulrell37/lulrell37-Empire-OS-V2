// node test-wall-game.mjs : his car and his bike hit walls all over town, hard, and the game goes on; an error in one step never stops the picture.
import {launch,pageUrl} from './lib.mjs';
let fails=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fails++;};
const b=await launch({w:640,h:360,port:9596}),J=async s=>JSON.parse(await b.ev(`(async()=>{const g=window.__game,P=g.P,S=g.playRef().sim,me=S.me,D=g.drive,wait=ms=>new Promise(r=>setTimeout(r,ms)),run=async(n,dt=.05)=>{for(let i=0;i<n;i++){g.step(dt);if(i%6===5)await wait(0);}};const r=await (async()=>{${s}})();return JSON.stringify(r===undefined?1:r);})()`));
try{ok(await b.open(pageUrl()+`?q=low&t=13&capture=1&stream=1&people=4`),'page loads');await b.ev(`window.__game.pause(true);1`);
for(const id of ['sedan','h_ace','h_strada']){
const r=await J(`if(D.driving)D.getOut({quiet:true});S.pay(me,90000);${id[0]==='h'?`S.car(me).model='${id}';S.car(me).color=null;`:''}D.sync&&D.sync();await run(6);
const nav=g.world.nav,out=[];let hits=0,tries=0,off=0;for(let k=0;k<40&&hits<8;k++){const p=nav.nearest(6+(k%8)*7-28,-3+((k/8)|0)*9-18,20);if(!p)continue;const y=k*.7;D.setDamage(null,D.who);P.hp=100;P.downT=0;P.fly=null;P.act=null;D.put(D.who,{x:p[0],z:p[1],yaw:y,area:'city'});P.mode='city';P.x=p[0]+1;P.z=p[1];if(!D.getIn(D.raw(D.who)))continue;tries++;const c=D.car;D.keys={w:1};c.v=17;
for(let i=0;i<30;i++){try{g.step(.05);}catch(e){out.push(e.message);}if(!D.driving){off++;break;}if(D.damage()){hits++;await run(2);break;}}D.keys={};if(D.driving)D.getOut({quiet:true});await run(3);await wait(0);}
return {model:D.modelOf(D.who),tries,hits,off,errors:[...new Set(out)].slice(0,4)};`);
ok(r.hits+r.off>=3&&!r.errors.length,(id||'his car')+' into walls at speed: '+JSON.stringify(r));}
// one error in a step: the picture goes on
const r=await J(`window.__paused=false;g.pause(false);const V=g.miniMap,f=V.update;let n=0,after=0;await wait(300);V.update=function(){n++;throw new Error('test fault');};await wait(2500);delete V.update;if(V.update!==f)V.update=f;const at=g.faults.size;const F=g.drive.step||0;let ran=0;const o=V.update;V.update=function(...a){ran++;return o.apply(this,a);};await wait(2500);delete V.update;if(V.update!==f)V.update=f;return {n,ran,at};`);
ok(r.n>=2&&r.ran>=2&&r.at>=1,'an error in a step does not stop the game '+JSON.stringify(r));
}catch(e){fails++;console.log('FAIL',String(e.stack||e).slice(0,600));}finally{await b.close();}
console.log(fails?fails+' FAILED':'ALL PASS');process.exit(fails?1:0);
