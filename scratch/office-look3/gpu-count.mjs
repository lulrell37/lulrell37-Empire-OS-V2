// node gpu-count.mjs : what the FULL-quality game (what his devices run) asks the graphics chip to hold, place by place, without
// drawing it (CHECK=1: pass / fail against his devices' budget): uploads and draws are counted and skipped, so it is safe on this 8 GB machine. P='city,suburbs,city' Q='&smooth=0'
import {launch} from './lib.mjs';import {execSync} from 'child_process';
process.env.LOOK3_FULL='1';
const b=await launch({w:640,h:360,port:9477});
await b.send('Page.addScriptToEvaluateOnNewDocument',{source:`(()=>{
 const G=window.__gpu={tex:0,buf:0,rb:0,texN:0,peak:0,bmp:0,bmpN:0,max:0,T:new Map(),B:new Map(),R:new Map()};
 const P=WebGL2RenderingContext.prototype,bt=new WeakMap(),cur=new WeakMap();
 const st=c=>{let s=cur.get(c);if(!s)cur.set(c,s={t:{},b:{},r:null,u:0});return s;};
 const bump=()=>{const n=G.tex+G.buf+G.rb;if(n>G.peak)G.peak=n;};
 const wrap=(n,f)=>{const o=P[n];if(o)P[n]=function(...a){return f.call(this,o,a);};};
 wrap('activeTexture',function(o,a){st(this).u=a[0];return o.apply(this,a);});
 wrap('bindTexture',function(o,a){const s=st(this);s.t[s.u+'|'+a[0]]=a[1];return o.apply(this,a);});
 wrap('bindBuffer',function(o,a){st(this).b[a[0]]=a[1];return o.apply(this,a);});
 wrap('bindVertexArray',function(o,a){delete st(this).b[34963];return o.apply(this,a);});
 wrap('bindRenderbuffer',function(o,a){st(this).r=a[1];return o.apply(this,a);});
 const face=t=>t>=34069&&t<=34074?34067:t;const tx=(c,t)=>{const s=st(c);return s.t[s.u+'|'+face(t)];};
 const bpp=f=>({37808:1,37840:1,36492:1,36493:1,37496:1,37497:1,33779:1,35919:1,33777:.5,33776:.5,37492:.5,37493:.5,35907:4,32856:4,34842:8,34836:16,35898:4,33321:1,33323:2,6408:4,6407:4,33190:4,35056:4,36012:4,36013:8,33325:2,33326:4,33327:4,33328:8,35901:4}[f]||4);
 const set=(M,k,key,n)=>{if(!k)return;const was=M.get(k)||0;M.set(k,n);G[key]+=n-was;bump();};
 const sz=a=>{const s=a[a.length-1];return s&&typeof s==='object'&&(s.width||s.videoWidth)?[s.width||s.videoWidth,s.height||s.videoHeight,true]:[a[3],a[4],a.length>8&&a[8]!=null];};
 const faces=new WeakMap();
 wrap('texStorage2D',function(o,a){const [t,l,f,w,h]=a,k=tx(this,t);set(G.T,k,'tex',w*h*bpp(f)*(l>1?1.333:1)*(t===34067?6:1));if(k)k.__s=w+'x'+h;return w*h>65536&&l>1?o.call(this,t,1,f,1,1):o.apply(this,a);});
 wrap('texStorage3D',function(o,a){const [t,l,f,w,h,d]=a;set(G.T,tx(this,t),'tex',w*h*d*bpp(f)*(l>1?1.333:1));return o.apply(this,a);});
 wrap('texImage2D',function(o,a){const k=tx(this,a[0]),[w,h,data]=sz(a);if(a[1]===0){const cube=a[0]!==3553;if(cube){const m=faces.get(k)||{};m[a[0]]=w*h*bpp(a[2]);faces.set(k,m);set(G.T,k,'tex',Object.values(m).reduce((x,y)=>x+y,0));}else set(G.T,k,'tex',w*h*bpp(a[2])*(data?1.333:1));if(k)k.__s=w+'x'+h;}
   if(data&&w*h>65536)return;return o.apply(this,a);});
 wrap('texSubImage2D',function(o,a){const s=a[a.length-1];if(s&&s.width*s.height>65536||(a[4]*a[5]>65536))return;return o.apply(this,a);});
 wrap('compressedTexImage2D',function(o,a){const d=a[6];if(a[1]===0)set(G.T,tx(this,a[0]),'tex',(d&&d.byteLength||0)*1.333);return o.apply(this,a);});
 wrap('compressedTexSubImage2D',function(o,a){if(a[4]*a[5]>65536)return;try{return o.apply(this,a);}catch(e){}});
 wrap('bufferData',function(o,a){const n=typeof a[1]==='number'?a[1]:a[1]?(a[4]?a[4]*a[1].BYTES_PER_ELEMENT:a[1].byteLength):0;set(G.B,st(this).b[a[0]],'buf',n);if(n>65536)return o.call(this,a[0],16,a[2]);return o.apply(this,a);});
 wrap('bufferSubData',function(o,a){});
 wrap('renderbufferStorage',function(o,a){set(G.R,st(this).r,'rb',a[2]*a[3]*bpp(a[1]));return o.apply(this,a);});
 wrap('renderbufferStorageMultisample',function(o,a){set(G.R,st(this).r,'rb',a[1]*a[3]*a[4]*bpp(a[2]));return o.apply(this,a);});
 wrap('deleteTexture',function(o,a){if(a[0]){set(G.T,a[0],'tex',0);G.T.delete(a[0]);}return o.apply(this,a);});
 wrap('deleteBuffer',function(o,a){if(a[0]){set(G.B,a[0],'buf',0);G.B.delete(a[0]);}return o.apply(this,a);});
 wrap('deleteRenderbuffer',function(o,a){if(a[0]){set(G.R,a[0],'rb',0);G.R.delete(a[0]);}return o.apply(this,a);});
 for(const n of ['drawArrays','drawElements','drawArraysInstanced','drawElementsInstanced','generateMipmap'])wrap(n,function(){});
 const ge=P.getExtension;P.getExtension=function(n){const e=ge.call(this,n);if(e&&n==='WEBGL_multi_draw'){for(const k of ['multiDrawArraysWEBGL','multiDrawElementsWEBGL','multiDrawArraysInstancedWEBGL','multiDrawElementsInstancedWEBGL'])try{Object.defineProperty(e,k,{value(){},configurable:true});}catch(_){}}return e;};
 const cib=window.createImageBitmap,fr=new FinalizationRegistry(h=>{G.bmp-=h.n;h.n=0;});window.createImageBitmap=async(...a)=>{const i=await cib(...a),h={n:i.width*i.height*4};G.bmp+=h.n;G.bmpMax=Math.max(G.bmpMax||0,G.bmp);const c=i.close.bind(i);i.close=()=>{G.bmp-=h.n;h.n=0;c();};fr.register(i,h);return i;};
})()`});
if(!await b.open('http://folder/?t=12&still=1'+(process.env.Q||'')))throw new Error(b.errors.join('|'));
const J=async js=>JSON.parse(await b.ev(`(async()=>{const g=window.__game;${js}})().then(x=>JSON.stringify(x??null))`));
const most={peak:0,bmp:0,n:''};
const at=async n=>{const r=await J(`const G=__gpu,by={};for(const [t,s] of G.T){const k=t.__s||'?';(by[k]=by[k]||[0,0])[0]++;by[k][1]+=s/1e6;}const p=G.peak,bm=G.bmpMax;G.peak=0;G.bmpMax=0;return {area:g.area,tex:G.tex/1e6|0,buf:G.buf/1e6|0,rb:G.rb/1e6|0,peak:p/1e6|0,bmp:G.bmp/1e6|0,bmpPeak:bm/1e6|0,heap:performance.memory.usedJSHeapSize/1e6|0,nT:G.T.size,nB:G.B.size,by:Object.entries(by).sort((a,b)=>b[1][1]-a[1][1]).slice(0,7).map(([k,v])=>k+' x'+v[0]+' '+Math.round(v[1])+'MB').join(', ')}`);
  if(r.peak>most.peak){most.peak=r.peak;most.n=n;}most.bmp=Math.max(most.bmp,r.bmpPeak);
  console.log(n.padEnd(9),JSON.stringify(r),'rss',Math.round(execSync("ps -eo rss,args | grep -i 'chrom' | grep -v grep | awk '{s+=$1} END {print s/1024}'").toString()));};
const walk=()=>J(`g.pause(false);for(let i=0;i<45;i++){g.step(.1);if(i%5===0)g.render(.1,true);await new Promise(r=>setTimeout(r,70));}`);
await walk();await at('start');
for(const id of (process.env.P||'suburbs,city').split(',')){await J(`const e=(g.AREAS['${id}']||{}).entry;if(e)g.goArea({mode:'city',x:e.x,z:e.z,yaw:e.yaw,label:'x'});else g.travel('${id}');`);await walk();await walk();await at(id);}
const K=await J(`return {ktx:window.__ktx||null}`);console.log('compressed pictures',JSON.stringify(K.ktx));
if(process.env.CHECK){let bad=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)bad++;};
  ok(K.ktx&&K.ktx.on&&K.ktx.loads>50&&!K.ktx.failed,'the big photos load compressed, none failed');
  ok(most.peak<900,`the graphics chip is never asked for more than 900 MB at full quality (${most.peak} MB in ${most.n}; 1,755 MB before compression)`);
  ok(most.bmp<250,`decoded picture copies stay under 250 MB (${most.bmp} MB; 809 MB before)`);ok(!b.errors.length,'no page errors '+b.errors.slice(0,2).join(' | '));b.close();console.log(bad?bad+' FAILED':'ALL PASS');process.exit(bad?1:0);}
console.log('errors',b.errors.slice(0,3).join('|')||'none');b.close();process.exit(0);
