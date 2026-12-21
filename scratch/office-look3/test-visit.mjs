// node test-visit.mjs : who opens the door and what they say (src/visit.js); everyone lets him in. No browser.
import {answers,line} from './src/visit.js';let bad=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)bad++;};
const p=(id,friend,o={})=>({id,name:id,home:true,stage:'adult',...o,rel:{friend,...(o.rel||{})}});
ok(answers([p('a',5),p('b',60)]).id==='b','the one who likes him most comes');
ok(answers([p('kid',90,{stage:'child'}),p('mum',10)]).id==='mum','a grown-up before a child');
ok(!answers([p('a',90,{home:false}),p('baby',90,{stage:'baby'})]),'nobody home (or only a baby): nobody comes');
ok(/let yourself in/.test(line(null,14)),'and he lets himself in');
for(const [f,h] of [[90,14],[25,14],[0,14],[-60,14],[0,3],[-60,3]])ok(/[Cc]ome (on )?in|let you in/.test(line(p('x',f),h)),`friendship ${f} at ${h}:00: he is let in`);
console.log(bad?bad+' FAILED':'ALL PASS');process.exit(bad?1:0);
