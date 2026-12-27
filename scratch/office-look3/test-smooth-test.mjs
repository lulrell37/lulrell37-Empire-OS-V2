// node test-smooth-test.mjs : the smoothness test's sums
import * as S from './src/smoothTest.js';let bad=0;const ok=(c,m)=>{if(!c)bad++;console.log((c?'PASS ':'FAIL ')+m);};
const a=S.sums(Array(600).fill(16.7));ok(a.fps===60&&a.low===60&&S.word(a)==='Smooth','a steady 60');
const b=S.sums([...Array(190).fill(33.3),...Array(10).fill(200)]);ok(b.fps>=23&&b.fps<=25&&b.low===5&&b.freeze===200&&b.hitches===10&&S.word(b)==='Choppy','dips are counted, not averaged away: '+S.line(b));ok(S.sums([1,2])===null,'too few pictures: no result');
let said='';const L=[],cam={yaw:1},t=new S.SmoothTest({save:()=>L,info:()=>({build:'b2'}),say:m=>{said=m;}});L.push({place:'Downtown',build:'b1',fps:20,low:9});t.start(cam,'Downtown');ok(!t.start(cam,'x'),'one at a time');let turned=0;for(let i=0;i<900&&t.on;i++){t.tick(16.7);turned=Math.max(turned,cam.yaw);}
ok(!t.on&&Math.abs(cam.yaw-1)<1e-9&&turned>7,'the view goes once round and ends where it was');ok(L.length===2&&/40 faster now/.test(said)&&/earlier version/.test(said),said);
for(let k=0;k<30;k++){t.start(cam,'p');while(t.on)t.tick(100);}ok(L.length===S.KEEP,'only the last '+S.KEEP+' are kept');const w=S.parts([[4,6,900,2e6],[6,8,1100,4e6]],[40,40]);ok(w.game===5&&w.send===7&&w.chipMs===28&&w.slowest==='chip'&&w.draws===1000&&/chip 28 ms/.test(S.why({...w,sharp:1})),'where the time goes: '+S.why({...w,sharp:1}));process.exit(bad?1:0);
