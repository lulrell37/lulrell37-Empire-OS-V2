// node test-smooth.mjs : the smart sharpness on made-up devices (no browser).
import {Smooth} from './src/smooth.js';let bad=0;const ok=(n,c,x='')=>{console.log((c?'ok   ':'FAIL ')+n,x);if(!c)bad++;};
// a device: full = ms for a full-size picture's pixels, cpu = ms that don't depend on size
const run=(s,{full,cpu},secs,moving)=>{let t=0,ch=0,ms=0,n=0;while(t<secs*1000){ms=Math.max(16.7,cpu+full*s.k*s.k);if(s.tick(ms,moving))ch++;t+=ms;n++;}return {ms,ch,k:s.k};};
let s=new Smooth({ratio:3}),r;const slow={full:80,cpu:8};
ok('stands still: full sharpness at the start',s.k===1);
r=run(s,slow,8,true);ok('slow tablet, moving: gets smoother',r.ms<=40&&r.k<.7,JSON.stringify(r));
r=run(s,slow,3,false);ok('slow tablet, standing still: sharp again',r.k>=.8,JSON.stringify(r));
const sv=s.save();let s2=new Smooth({ratio:3,saved:sv});r=run(s2,slow,1,true);ok('remembers what it learned',r.k===s.move,r.k);
s=new Smooth({ratio:3});r=run(s,{full:10,cpu:4},20,true);ok('fast phone: full sharpness while moving too',r.k===1,JSON.stringify(r));
s=new Smooth({ratio:3});r=run(s,{full:1,cpu:60},12,true);ok('slow for other reasons: not blurred for nothing',r.k>=.7,JSON.stringify(r));
s=new Smooth({ratio:1});r=run(s,{full:200,cpu:8},12,true);ok('plain screen never goes under its own points',r.k===1,JSON.stringify(r));
s=new Smooth({ratio:3});run(s,slow,10,true);r=run(s,slow,30,true);ok('settles, no flicker',r.ch<=4,r.ch);
s=new Smooth({ratio:2});ok('a long pause changes nothing',s.tick(5000,false)===0&&s.tick(NaN,false)===0);
s=new Smooth({ratio:2,saved:{move:'x'}});ok('a bad saved value is ignored',s.move===.8);
console.log(bad?`${bad} FAILED`:'all ok');process.exit(bad?1:0);
