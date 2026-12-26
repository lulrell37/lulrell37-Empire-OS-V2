// Soft-body follow-through behaves like weight, at any frame rate.   node test-soft-body.mjs
import * as THREE from 'three';import {SoftBody,PARTS} from './src/softBody.js';
let bad=0;const ok=(c,m)=>{console.log(c?'PASS':'FAIL',m);if(!c)bad++;};
const run=(spec,move,T=3,fps=60,yaw=0)=>{const root=new THREE.Group();for(const n of new Set(Object.values(PARTS).map(p=>p.bone))){const b=new THREE.Bone();b.name=n;b.position.y=1.2;root.add(b);}root.rotation.y=yaw;const S=new SoftBody(root,{adult:true,female:true,...spec});S.place('breast-l',new THREE.Vector3(.08,0,.12));const L=[];for(let i=0;i<T*fps;i++){move(root,i/fps);S.update(1/fps);L.push(S.get('breast-l')?S.get('breast-l').clone():null);}return L;};
const walk=(r,t)=>{r.position.y=.022*Math.cos(t*2*Math.PI*1.9);},jog=(r,t)=>{r.position.y=.05*Math.cos(t*2*Math.PI*2.7);},pk=(L,k='y',a=.4)=>Math.max(...L.slice(L.length*a|0).map(v=>Math.abs(v[k]))),cm=v=>(v*100).toFixed(2);
const P=o=>({'breast-l':o}),w=pk(run(P({}),walk)),j=pk(run(P({}),jog)),big=pk(run(P({size:3}),walk)),firm=pk(run(P({firm:1}),walk)),bra=pk(run(P({hold:'sport'}),jog)),off=pk(run(P({much:0}),jog)),lot=pk(run(P({much:2}),walk));
console.log('  cm: walk',cm(w),'jog',cm(j),'big',cm(big),'firm',cm(firm),'sports top, jogging',cm(bra),'turned up',cm(lot));
ok(w>.003&&w<.03,'walking: a natural amount');ok(j>w*1.1,'jogging moves it more than walking');ok(big>w*1.3,'bigger moves further');ok(firm<w*.8,'firm moves less');ok(bra<j*.35,'a sports top holds it');ok(off===0,'slider at zero: none');ok(lot>w*1.3,'turned up: more');
const still=run(P({}),()=>{});ok(pk(still)===0,'standing still: still');
const stop=run(P({}),(r,t)=>{r.position.z=t<1?t*3:3;},4);const after=stop.slice(60,75).map(v=>v.z);ok(Math.max(...after)>.004,'a sudden stop throws it forward');ok(stop.slice(180).every(v=>v.length()<.0008),'and it settles within two seconds');
const turn=run(P({}),(r,t)=>{r.rotation.y=t<.5?0:Math.min(1.6,(t-.5)*6);},2);ok(pk(turn,'x',0)>.002,'a quick turn swings it sideways');
const hop=run(P({size:4,much:2}),(r,t)=>{r.position.y=Math.abs(Math.sin(t*5))*1.2;},4);ok(hop.every(v=>v.length()<=.032*4**.75*2+1e-9&&Number.isFinite(v.x)),'the hardest landing never tears away');
const jump=run(P({}),(r,t)=>{r.position.x=t>1?500:0;},2);ok(pk(jump,'x',0)===0,'put down in another place: no shove');
const a=pk(run(P({}),walk,4,30)),b=pk(run(P({}),walk,4,120));console.log('  30 fps',cm(a),'120 fps',cm(b));ok(Math.abs(a-b)/b<.25,'the same on a slow and a fast screen');
const f1=run(P({}),(r,t)=>{r.position.z=t<1?t*3:3;},2),f2=run(P({}),(r,t)=>{r.position.x=t<1?t*3:3;},2,60,Math.PI/2);ok(Math.abs(pk(f1,'z',0)-pk(f2,'z',0))<1e-4,'whichever way they face');
ok(run({adult:false},jog).every(v=>v===null),'adults only');ok(run({female:false},jog).every(v=>v===null),'women only: a man has none');{const S=new SoftBody(new THREE.Group());ok(!S.parts.length,'nothing said about who it is: none');}console.log(bad?bad+' FAILED':'ALL PASS');process.exit(bad?1:0);
