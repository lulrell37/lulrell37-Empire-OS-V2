// node probe-door.mjs <place> <door id> [out.png]: the front door of an estate, up close, once its model is in
import {launch} from './lib.mjs';const [,,place='mansion',id='mansion',out]=process.argv;
const b=await launch({w:640,h:400,port:9492}),E=b.ev;const msgs=[];
await b.open('http://folder/?t=12&q=low');await E('window.__game.pause(true);document.getElementById("help").style.display="none";1');
await E(`window.__game.travel('${place}');1`);const t0=Date.now();let s;
for(let i=0;i<70;i++){await E('for(let i=0;i<4;i++)window.__game.step(.1);1');await new Promise(r=>setTimeout(r,250));
 s=JSON.parse(await E(`JSON.stringify((()=>{const k=__game.knock().state('${id}');const g=k.g;let vis=true;for(let o=g;o;o=o.parent)vis=vis&&o.visible;return {parts:g.children.filter(c=>c.children.length).length,meshes:(()=>{let n=0;g.traverse(o=>{if(o.isMesh)n++});return n})(),vis,parent:g.parent&&g.parent.name,busy:__game.busy}})())`));if(s.meshes>=6&&s.parts>=3)break;}
console.log((Date.now()-t0)+' ms',JSON.stringify(s),String(b.errors.slice(0,2)).slice(0,300));
if(out){await E(`(()=>{const g=__game,d=g.DOORS.find(q=>q.id==='${id}');g.P.x=d.x;g.P.z=d.z+d.out*4;g.P.path=null;g.act('knock',d);for(let i=0;i<30;i++)g.step(.05);g.placeCam(.1,true);g.render();return 1})()`);await b.shot(out);}
await b.close();process.exit(0);
