// node passes.mjs : every pass a FULL-quality picture is made of, and the game-side time of it (draws are written down, never drawn: safe here). P=eastside|city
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
 window.__ps=null;const vp=new WeakMap(),fb=new WeakMap();wrap('viewport',function(o,a){vp.set(this,a.slice());return o.apply(this,a);});wrap('bindFramebuffer',function(o,a){if(a[0]!==36008)fb.set(this,a[1]);return o.apply(this,a);});
 const names=new Map();const note=(c,n,k)=>{const L=window.__ps;if(!L)return;const f=fb.get(c),v=vp.get(c)||[0,0,0,0];if(f&&!names.has(f))names.set(f,names.size+1);const id=(f?'buf'+names.get(f):'screen')+' '+v[2]+'x'+v[3],p=L[L.length-1];if(p&&p.id===id){p.n+=k;p.i+=n;}else L.push({id,n:k,i:n,px:v[2]*v[3]});};
 wrap('drawArrays',function(o,a){note(this,a[2],1);});wrap('drawElements',function(o,a){note(this,a[1],1);});wrap('drawArraysInstanced',function(o,a){note(this,a[2]*a[3],1);});wrap('drawElementsInstanced',function(o,a){note(this,a[1]*a[4],1);});wrap('generateMipmap',function(){});
 wrap('blitFramebuffer',function(o,a){if(window.__ps)window.__ps.push({id:'copy '+(a[2]-a[0])+'x'+(a[3]-a[1]),n:0,i:0,px:(a[2]-a[0])*(a[3]-a[1])});return o.apply(this,a);});window.__note=(c,n,k)=>note(c,n,k);
 const ge=P.getExtension;P.getExtension=function(n){const e=ge.call(this,n);if(e&&n==='WEBGL_multi_draw'){for(const k of ['multiDrawArraysWEBGL','multiDrawElementsWEBGL','multiDrawArraysInstancedWEBGL','multiDrawElementsInstancedWEBGL'])try{Object.defineProperty(e,k,{value:(m,cn,...r)=>{const q=k.includes('Instanced')?null:cn;let t=0;const K=typeof r[0]==='number'&&0?0:0;const A=ArrayBuffer.isView(cn)?cn:null;if(A)for(const x of A)t+=x;window.__note(this,t,1);},configurable:true});}catch(_){}}return e;};
 const cib=window.createImageBitmap,fr=new FinalizationRegistry(h=>{G.bmp-=h.n;h.n=0;});window.createImageBitmap=async(...a)=>{const i=await cib(...a),h={n:i.width*i.height*4};G.bmp+=h.n;G.bmpMax=Math.max(G.bmpMax||0,G.bmp);const c=i.close.bind(i);i.close=()=>{G.bmp-=h.n;h.n=0;c();};fr.register(i,h);return i;};
})()`});
if(!await b.open('http://folder/?t=12&still=1'+(process.env.Q||'')))throw new Error(b.errors.join('|'));
const J=async js=>JSON.parse(await b.ev(`(async()=>{const g=window.__game;${js}})().then(x=>JSON.stringify(x??null))`));
const most={peak:0,bmp:0,n:''};
const at=async n=>{const r=await J(`const G=__gpu,by={};for(const [t,s] of G.T){const k=t.__s||'?';(by[k]=by[k]||[0,0])[0]++;by[k][1]+=s/1e6;}const p=G.peak,bm=G.bmpMax;G.peak=0;G.bmpMax=0;return {area:g.area,tex:G.tex/1e6|0,buf:G.buf/1e6|0,rb:G.rb/1e6|0,peak:p/1e6|0,bmp:G.bmp/1e6|0,bmpPeak:bm/1e6|0,heap:performance.memory.usedJSHeapSize/1e6|0,nT:G.T.size,nB:G.B.size,by:Object.entries(by).sort((a,b)=>b[1][1]-a[1][1]).slice(0,7).map(([k,v])=>k+' x'+v[0]+' '+Math.round(v[1])+'MB').join(', ')}`);
  if(r.peak>most.peak){most.peak=r.peak;most.n=n;}most.bmp=Math.max(most.bmp,r.bmpPeak);
  console.log(n.padEnd(9),JSON.stringify(r),'rss',Math.round(execSync("ps -eo rss,args | grep -i 'chrom' | grep -v grep | awk '{s+=$1} END {print s/1024}'").toString()));};
const walk=()=>J(`g.pause(false);for(let i=0;i<45;i++){g.step(.1);if(i%5===0)g.render(.1,true);await new Promise(r=>setTimeout(r,70));}`);
await walk();

const id=process.env.P||'eastside';
await J(`const e=(g.AREAS['${id}']||{}).entry;if(e)g.goArea({mode:'city',x:e.x,z:e.z,yaw:e.yaw,label:'x'});else g.travel('${id}');`);await walk();console.log('ready after',(performance.now()/1000)|0,'s');
const R=await J(`g.pause(true);const m=x=>x.sort((p,q)=>p-q)[x.length>>1],st=[],rd=[];for(let i=0;i<24;i++){const t=performance.now();g.step(.016);const u=performance.now();g.render(.016);const v=performance.now();st.push(u-t);rd.push(v-u);}
 const F=[];for(let i=0;i<3;i++){window.__ps=[];g.step(.016);g.render(.016);F.push(window.__ps);window.__ps=null;}return {step:m(st),stepMax:st[22],render:m(rd),renderMax:rd[22],px:g.renderer.domElement.width+'x'+g.renderer.domElement.height,F}`);
console.log(id,'step',R.step.toFixed(1),'worst',R.stepMax.toFixed(1),'| render (game side only)',R.render.toFixed(1),'worst',R.renderMax.toFixed(1),'| screen',R.px);
if(process.env.WHAT){const W=await J(`const R=g.renderer,old=R.renderBufferDirect;let L=null;R.renderBufferDirect=function(cam,sc,geo,mat,o,grp){if(L){const c=[];for(let p=o;p&&p!==g.scene;p=p.parent)c.unshift((p.name||p.type)+(p.isInstancedMesh?'*'+p.count:''));const n0=R.info.render.triangles;const r=old.apply(this,arguments);L.push([sc===null||mat.isMeshDepthMaterial?'SHADOW':'scene',c.slice(0,4).join('/')+' ['+(mat.name||mat.type)+']',R.info.render.triangles-n0]);return r;}return old.apply(this,arguments);};
  R.info.autoReset=false;R.info.reset();L=[];g.step(.016);g.render(.016);const l=L;L=null;R.renderBufferDirect=old;R.info.autoReset=true;const by={};for(const [k,n,t] of l){const x=by[k+' '+n]||(by[k+' '+n]=[0,0]);x[0]++;x[1]+=t;}return Object.entries(by).sort((a,b)=>b[1][1]-a[1][1]).slice(0,45)`);console.log('triangles by what');for(const [n,[c,t]] of W)console.log(String(c).padStart(4),(t/1e3).toFixed(0).padStart(6)+'k',n.slice(0,150));}
if(process.env.AB){const W=await J(`const R=g.renderer,S=R.twoSides,A=[],B=[],ms=new Set();const mats=()=>{ms.clear();g.scene.traverse(o=>{for(const m of [].concat(o.material||[]))if(m.forceSinglePass==='two'||m.__was)ms.add(m);});};
 const turn=off=>{S.off=off;mats();for(const m of ms){if(off){m.__was=1;m.forceSinglePass=false;}else if(m.__was)m.forceSinglePass='two';}};const med=x=>x.sort((p,q)=>p-q)[x.length>>1];
 for(let k=0;k<12;k++){const off=k%2===0;turn(off);for(let i=0;i<10;i++){g.step(.016);const t=performance.now();g.render(.016);if(i>2)(off?A:B).push(performance.now()-t);}}return {mats:ms.size,old:med(A),now:med(B)}`);console.log('same page, turn about: game side of drawing a picture',W.old.toFixed(2),'->',W.now.toFixed(2),'ms;',W.mats,'see-through materials');b.close();process.exit(0);}
if(process.env.REDO){const W=await J(`const R=g.renderer,old=R.renderBufferDirect,seen=new WeakSet();let now=null,L=null;const last=new WeakMap();
 R.renderBufferDirect=function(cam,sc,geo,mat,o){if(!seen.has(mat)){seen.add(mat);const f=mat.customProgramCacheKey;mat.customProgramCacheKey=function(){if(L&&now)now.hit=true;return f.apply(this,arguments);};}
  const P=R.properties.get(mat),was={};for(const k of ['environment','fog','receiveShadow','toneMapping','outputColorSpace','instancing','instancingColor','instancingMorph','skinning','morphTargets','morphNormals','morphTargetsCount','batching','vertexTangents','vertexAlphas','numClippingPlanes','lightsStateVersion','__version'])was[k]=P[k];now={hit:false};const r=old.apply(this,arguments);
  if(L&&now.hit){const why=[];for(const k in was)if(P[k]!==was[k])why.push(k+(typeof P[k]==='object'?'':' '+was[k]+'>'+P[k]));L.push((o.name||o.type)+' ['+(mat.name||mat.type)+'] '+why.join(', '));}now=null;return r;};
 for(let i=0;i<6;i++){g.step(.016);g.render(.016);}L=[];for(let i=0;i<30;i++){g.step(.016);g.render(.016);}const l=L;L=null;R.renderBufferDirect=old;const by={};for(const k of l)by[k]=(by[k]||0)+1;return {n:l.length/30,l:Object.entries(by).sort((a,b)=>b[1]-a[1]).slice(0,40)}`);console.log('worked out again a picture:',W.n);for(const [k,n] of W.l)console.log((n/30).toFixed(1).padStart(6),k.slice(0,190));}
if(process.env.HEAP){await b.send('HeapProfiler.enable');await J(`for(let i=0;i<20;i++){g.step(.016);g.render(.016);}`);await b.send('HeapProfiler.startSampling',{samplingInterval:4096,includeObjectsCollectedByMajorGC:true,includeObjectsCollectedByMinorGC:true});const N=60;await J(`for(let i=0;i<${N};i++){g.step(.016);g.render(.016);}`);const p=(await b.send('HeapProfiler.stopSampling')).result.profile,by={};let tot=0,mine=0;
 (function go(n,par){const c=n.callFrame,k=c.functionName+':'+c.lineNumber+':'+c.columnNumber+' < '+par,sz=n.selfSize/N/1024;tot+=sz;if(!c.url||c.url.includes('__puppeteer')||c.lineNumber<60&&!/\/a\//.test(c.url))mine+=sz;by[(/\/a\//.test(c.url)?'GAME ':'test/browser ')+k]=(by[(/\/a\//.test(c.url)?'GAME ':'test/browser ')+k]||0)+sz;for(const q of n.children||[])go(q,c.functionName);})(p.head,'');
 const g0=Object.entries(by).filter(([k])=>k.startsWith('GAME')).reduce((a,[,v])=>a+v,0);console.log('thrown away a picture, KB: all',tot.toFixed(0),'the game itself',g0.toFixed(0));for(const [k,v] of Object.entries(by).sort((a,b)=>b[1]-a[1]).slice(0,28))console.log(v.toFixed(1).padStart(8),k.slice(0,120));}
if(process.env.PROF){await b.send('Profiler.enable');await b.send('Profiler.setSamplingInterval',{interval:250});await b.send('Profiler.start');await J(`for(let i=0;i<80;i++){g.step(.016);g.render(.016);}`);const p=(await b.send('Profiler.stop')).result.profile,self={},by=new Map(p.nodes.map(n=>[n.id,n]));p.samples.forEach((s,i)=>{const n=by.get(s).callFrame,k=n.functionName+':'+n.lineNumber+':'+n.columnNumber;self[k]=(self[k]||0)+p.timeDeltas[i]/80000;});console.log('time by function, ms a picture');for(const [k,v] of Object.entries(self).sort((a,b)=>b[1]-a[1]).slice(0,30))console.log(v.toFixed(2).padStart(7),k);}
R.F.slice(0,1).forEach((f,i)=>{console.log('picture',i+1,'passes',f.length,'draws',f.reduce((a,p)=>a+p.n,0),'triangles',(f.reduce((a,p)=>a+p.i,0)/3e6).toFixed(2)+'M','(where a full-size pass = '+R.px+')');if(!process.env.WHAT)for(const p of f)console.log('   ',p.id.padEnd(20),String(p.n).padStart(4),'draws',(p.i/3e6).toFixed(3)+'M tris');});
console.log('errors',b.errors.slice(0,3).join('|')||'none');b.close();process.exit(0);
