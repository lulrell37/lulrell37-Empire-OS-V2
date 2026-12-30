// Opens a build the way he does and says whether the game really starts: his character stands in the city, he walks, the phone opens, no errors. Part of jarvis-game.mjs test.
import {launch,pageUrl} from './lib.mjs';let bad=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)bad++;},b=await launch({w:640,h:360,port:9593});
try{ok(await b.open(pageUrl()+'?q=low&t=11&capture=1&people=0&post=0'),'the game opens');
  const r=JSON.parse(await b.ev(`(async()=>{const g=__game,P=g.P;for(let i=0;i<200&&g.busy;i++)await new Promise(r=>setTimeout(r,50));const a=[P.x,P.z];let n=g.world.nav.nearest(P.x+8,P.z+4,12)||[P.x+5,P.z];P.path=[n];for(let i=0;i<160;i++){g.step(.05);if(i%8===0)await new Promise(r=>setTimeout(r,4));}
    const ui=g.playRef&&g.playRef()?g.ui||g.playRef().ui:null;let phone=null;try{ui.openPhone('home');phone=true;}catch(e){phone=String(e.message);}return JSON.stringify({mode:P.mode,area:g.area,moved:Math.hypot(P.x-a[0],P.z-a[1]),drawn:g.renderer.info.render.triangles,phone,faults:[...g.faults.keys()]});})()`));
  console.log(JSON.stringify(r));ok(r.mode==='city','he is in the city');ok(r.moved>1,'he walks');ok(r.drawn>1000,'the city is drawn');ok(r.phone===true,'the phone opens');ok(!r.faults.length,'no step of the game fails '+r.faults.slice(0,2).join(' | '));
  ok(!b.errors.length,'no page errors '+b.errors.slice(0,3).join(' | ').slice(0,300));}catch(e){ok(false,String(e).slice(0,300));}finally{b.close();}
console.log(bad?bad+' FAILED':'ALL PASS');process.exit(bad?1:0);
