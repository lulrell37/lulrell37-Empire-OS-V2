// node test-face.mjs : the moving face without a browser (words -> mouth, pauses, blinks, rest, a real voice, bodies with no shapes)
import assert from 'assert';import {Face,visemes,faceMeshes,applyFace} from './src/face.js';
let s=7;const R=()=>(s=(s*16807)%2147483647)/2147483647;
const v=visemes('Mr. Burrus. <b>Boom</b>, we made 42 sales!');assert(v.length>20);assert(v.some(x=>x.m[3]>.9)&&v.some(x=>x.m[2]>.8)&&v.some(x=>x.m[0]>.8),'lips meet, round and open');
assert(v.every((x,i)=>!i||x.t>=v[i-1].t)&&v.at(-1).m.every(q=>!q),'in order, ends closed');
assert(visemes('').length===0&&visemes('👍').length===0);assert(visemes('word '.repeat(5000)).at(-1).t<42,'a long reply stops');
assert(visemes('A.R.A.').length<6,'initials are a name, not three sentences');
const f=new Face(R);let top=0,shut=0,blinks=0,was=0;for(let i=0;i<60*20;i++){const w=f.step(1/60);top=Math.max(top,w.open+w.round+w.wide+w.press);if(w.blink>.9&&was<=.9)blinks++;was=w.blink;}
assert(top<.01,'silent: the mouth is still');assert(blinks>=3&&blinks<=12,'blinks '+blinks);
f.say('Good morning, Mr. Burrus. Your money is up this week.');let mx=0,n=0,moves=0,last=0,dir=0;while(f.talking&&n++<2000){const w=f.step(1/60);mx=Math.max(mx,w.open);const d=Math.sign(w.open-last);if(d&&d!==dir){moves++;dir=d;}last=w.open;for(const k in w)assert(Number.isFinite(w[k])&&w[k]<=1.01&&w[k]>=-1.01,k+' '+w[k]);}
assert(mx>.3&&moves>12,'it moves: '+mx+' '+moves);assert(n/60>2&&n/60<6,'about as long as saying it: '+n/60);for(let i=0;i<60;i++)f.step(1/60);assert(f.w.open<.01,'closes after');
f.voice(true,.9);for(let i=0;i<20;i++)f.step(1/60);assert(f.w.open+f.w.wide+f.w.round+f.w.press>.05);for(let i=0;i<120;i++)f.step(1/60);assert(!f.talking&&f.w.open<.02,'a voice that stops reporting closes the mouth');
assert(faceMeshes({traverse:g=>g({isMesh:true})})===null);const inf=[0,0];const m=faceMeshes({traverse:g=>g({morphTargetDictionary:{open:1,blink:0},morphTargetInfluences:inf})});applyFace(m,{open:.5,blink:1});assert.deepEqual(inf,[1,.5]);
console.log('face: ok',v.length,'mouth shapes',(n/60).toFixed(1)+'s',blinks,'blinks in 20 s');
