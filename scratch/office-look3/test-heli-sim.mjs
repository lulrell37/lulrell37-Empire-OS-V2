// node test-heli-sim.mjs : the police helicopter's flying and its eyes, no browser (heli.js)
import {build} from 'esbuild';
globalThis.document={createElement:()=>({getContext:()=>({createRadialGradient:()=>({addColorStop(){}}),fillRect(){}})})};
const r=await build({stdin:{contents:"export {Heli,AIR} from './src/heli.js';export {Law} from './src/law.js';",resolveDir:'.'},bundle:true,write:false,format:'esm',logLevel:'error'});
const {Heli,AIR,Law}=await import('data:text/javascript;base64,'+Buffer.from(r.outputFiles[0].text).toString('base64'));
let fails=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fails++;};
const towers=[[20,50,20,50,62],[-60,-30,-10,30,45],[-5,5,60,70,20]],hits=[],said=[];let closed=false;
const H=new Heli({scene:{add(){}},load:()=>new Promise(()=>{}),blocks:()=>towers,ground:()=>0,night:()=>1,camera:{position:{x:0,y:2,z:0}},hurtMe:k=>hits.push(k),say:t=>said.push(t),closed:()=>closed});
const me={x:0,z:0,face:true,clothes:'a',car:null,gun:true,moving:false},L=new Law({rand:()=>.1});
L.points=100;L.mode='chase';L.known={face:true,clothes:'a'};L.point(0,0);H.update(.05,L,me);ok(!H.on,'three stars: no helicopter');
L.points=180;H.update(.05,L,me);ok(H.on&&Math.hypot(H.x,H.z)>150,'four stars: it comes from far off ('+Math.hypot(H.x,H.z).toFixed(0)+' m)');
let clip=0,near=1e9,seen=0,n=0;for(let i=0;i<20*90;i++){H.update(.05,L,me);const top=H.over(H.x,H.z);if(H.y<top+2&&towers.some(b=>H.x>b[0]-5&&H.x<b[1]+5&&H.z>b[2]-5&&H.z<b[3]+5))clip++;near=Math.min(near,Math.hypot(H.x,H.z));if(i>600){n++;if(H.sees(me))seen++;}}
ok(clip===0,'never within reach of a tower ('+clip+')');ok(near<45,'it circles him ('+near.toFixed(0)+' m)');ok(seen/n>.5,'it sees him in the open ('+(100*seen/n).toFixed(0)+'%)');{const q=[H.x,H.y,H.z];[H.x,H.y,H.z]=[70,60,35];ok(!H.sees({x:17,z:35}),'a tower between them hides him');ok(H.sees({x:55,z:35}),'on its side of the tower it sees him');[H.x,H.y,H.z]=q;}ok(said.length>=3,'it calls him out');ok(Math.abs(H.bank)<.41&&Math.abs(H.pitch)<.31,'it leans, never tips over');
ok(!H.sees({...me,inside:true}),'not through a roof');ok(L.spotted(me,[H.eye()])!==null,'the law takes it for a pair of eyes');
ok(hits.length===0,'four stars: nobody shoots from it');L.points=300;for(let i=0;i<20*120;i++)H.update(.05,L,me);ok(hits.length>0,'five stars and up: a marksman ('+hits.length+' hits in two minutes)');
L.points=0;L.mode='clear';let t=0;while(H.on&&t<120){H.update(.05,L,me);t+=.05;}ok(!H.on,'over: it flies off ('+t.toFixed(0)+' s)');
L.points=180;L.mode='chase';L.point(0,0);H.update(.05,L,me);closed=true;t=0;while(H.on&&t<120){H.update(.05,L,me);t+=.05;}ok(!H.on,'he is indoors: it leaves');
console.log(fails?fails+' FAILED':'ALL PASS');process.exit(fails?1:0);
