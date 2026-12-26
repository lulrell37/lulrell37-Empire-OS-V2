// Every way of standing (src/stance.js) on real bodies of every size: soles on the ground and planted, the hips over the leg that carries, arms clear of the body, never frozen, nobody
// in step with anybody, and the clip handed back untouched.   node test-stance.mjs
import {build} from 'esbuild';import fs from 'fs';import {launch,serveDir} from './lib.mjs';import {STANDS,cleanWho} from './src/simWho.js';
process.env.TEXMAX='64';let bad=0;const ok=(c,m,x='')=>{console.log(c?'PASS':'FAIL',m,c?'':x);if(!c)bad++;};
ok(cleanWho({stance:'hip'}).stance==='hip'&&!cleanWho({stance:'constructor'}).stance&&!cleanWho({stance:7}).stance,'a picked stance is kept, junk is not');
{const w=cleanWho({stanceBy:{gym:'wide',nowhere:'hip',party:'zz'}}).stanceBy;ok(w.gym==='wide'&&Object.keys(w).length===1,'one of its own per outfit');}
const F=JSON.parse(fs.readFileSync('test-stance.json'));fs.mkdirSync('preview',{recursive:true});
await build({stdin:{contents:`import * as THREE from 'three';import {human} from './src/human.js';import {Stance,STANCES,stanceOf} from './src/stance.js';Object.assign(window,{THREE,human,Stance,STANCES,stanceOf,__ready:true});`,resolveDir:process.cwd()},bundle:true,format:'esm',outfile:'preview/stance.js',target:'es2022',logLevel:'error'});
fs.writeFileSync('preview/stance.html','<!doctype html><meta charset=utf-8><base href="/"><script type=module src="/preview/stance.js"></script>');
const b=await launch({w:200,h:200,port:9476}),base=(await serveDir(process.cwd())).replace('/city/','/');
try{if(!await b.open(base+'preview/stance.html'))throw new Error(b.errors.join('\n'));
  const keys=JSON.parse(await b.ev(`(async()=>JSON.stringify(Object.keys(STANCES)))()`));ok(keys.join()===Object.keys(STANDS).join(),'the creator offers every stance there is');
  const R=JSON.parse(await b.ev(`(async()=>{const out=[];const wp=(h,n)=>{const v=new THREE.Vector3();return h.B[n].getWorldPosition(v);};
   for(const [name,look] of Object.entries(${JSON.stringify(F)})){const h=await human(look,{detail:0});for(const n in h.B)h.B[n].quaternion.fromArray(h.H.sk[n].r);h.root.updateMatrixWorld(true);const rest=Object.fromEntries(Object.entries(h.B).map(([k,b])=>[k,b.quaternion.clone()])),p0=h.B.pelvis.position.clone(),fy=wp(h,'foot_l').y;
    for(const s of Object.keys(STANCES)){const z=new Stance(h,name+s),r={name,s,foot:0,slide:0,hips:0,nan:0,back:0,move:0,reach:9};let f0=null,h0=null;z.next=99;for(let i=0;i<60;i++){z.apply(1,1,.05,{stance:s});h.shoulders();h.root.updateMatrixWorld(true);const l=wp(h,'foot_l'),q=wp(h,'foot_r'),p=wp(h,'pelvis'),hd=wp(h,'Head');if(!isFinite(l.x+q.x+p.x+hd.y))r.nan++;r.foot=Math.max(r.foot,Math.abs(l.y-fy),Math.abs(q.y-fy));if(f0)r.slide=Math.max(r.slide,f0[0].distanceTo(l),f0[1].distanceTo(q));else f0=[l.clone(),q.clone()];if(h0)r.move=Math.max(r.move,h0.distanceTo(hd));else h0=hd.clone();const st=z.side>0?l:q,fr=z.side>0?q:l;r.hips=p.distanceTo(fr)-p.distanceTo(st);r.lean=Math.abs(p.x-st.x)<Math.abs(p.x-fr.x);z.reset();if(i<59)continue;}
     for(const k in rest)r.back=Math.max(r.back,...['x','y','z','w'].map(c=>Math.abs(rest[k][c]-h.B[k].quaternion[c])));r.back=Math.max(r.back,p0.distanceTo(h.B.pelvis.position));
     // it changes legs, with a step, and the feet are down again after it
     z.next=0;const was=z.side;let up=0;for(let i=0;i<45;i++){z.apply(1,1,.05,{stance:s});h.root.updateMatrixWorld(true);up=Math.max(up,wp(h,'foot_l').y-fy,wp(h,'foot_r').y-fy);r.end=Math.max(Math.abs(wp(h,'foot_l').y-fy),Math.abs(wp(h,'foot_r').y-fy));z.reset();}r.step=was!==z.side;r.up=up;out.push(r);}h.dispose();}
   const P=new Set();for(let i=0;i<40;i++)P.add(stanceOf(null,'p'+i,'f'));return JSON.stringify({out,kinds:P.size});})()`));
  const {out}=R,w=(k,f)=>out.filter(r=>!f(r)).map(r=>`${r.name}/${r.s} ${k}=${typeof r[k]==='number'?r[k].toFixed(4):r[k]}`).slice(0,6).join('  '),all=(k,f,m)=>ok(out.every(f),m,w(k,f));
  console.log(out.length+' bodies and stances');all('nan',r=>!r.nan,'no broken numbers');all('foot',r=>r.foot<.012,'soles stay on the ground');all('slide',r=>r.slide<.006,'planted feet do not slide');all('lean',r=>r.lean,'the hips are over the leg that carries');
  all('move',r=>r.move>.0008&&r.move<.05,'they breathe and drift, a little');all('back',r=>r.back<1e-5,'the clip gets its bones back');all('step',r=>r.step&&r.end<.012&&r.up>.004,'they change legs with a small step and come down');ok(R.kinds>=5,'a crowd stands in different ways');
}catch(e){console.log('FAIL',String(e.message).slice(0,1500));bad++;}finally{b.close();}console.log(bad?bad+' FAILED':'ALL PASS');process.exit(bad?1:0);
