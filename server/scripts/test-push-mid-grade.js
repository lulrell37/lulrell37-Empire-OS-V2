// node server/scripts/test-push-mid-grade.js — he pushes two jobs while one is still being graded, their branches clash, one combined branch goes
// through its check, and meanwhile the graded one is sent back, fixed and an A+ (owner, 2027-01-01). Real ship path, fake GitHub: the fixed version
// is never called live and can still go out. And when the run he pushed is the A+ one, nobody asks him to push it again.
process.env.DATABASE_URL = process.env.DATABASE_URL || 'postgres://x:x@127.0.0.1:1/x';
const R='../',assert=require('assert');
const Module=require('module'),settings={},load=Module._load;
process.env.WORKER_POLL_MS='5';process.env.WORKER_TG_BOARD='off';process.env.PERSONA_TG_BOARDS='off';
Module._load=function(q,p,...x){if(/\/syncStore$/.test(q))return{getSetting:async(k,f)=>k in settings?settings[k]:f,setSetting:async(k,v)=>{settings[k]=String(v)}};if(q==='./db')return{query:async()=>({rows:[]})};if(q==='./jobLessons')return{fromReport:async()=>[],forJob:async()=>'',learn:async()=>[],areaOf:()=>'all'};if(q==='./loud')return{tellAra:async(k,t)=>{console.log('LOUD',t);return{}}};if(q==='./redeploy')return{requestRedeploy:async()=>{},runningJobsNote:()=>'',publicUrl:()=>''};return load.call(this,q,p,...x)};
const W=require(R+'workers');const sleep=ms=>new Promise(r=>setTimeout(r,ms));const until=async f=>{for(let i=0;i<800;i++){if(f())return true;await sleep(5)}throw Error('timeout '+f)};
const play=async(same)=>{
 for(const k of Object.keys(settings))delete settings[k];
 const at=Date.now();const j=(id,x)=>({id,kind:'code',title:'Job '+id,task:'t',status:'done',branch:'worker/'+id,pushed:'pushed `worker/'+id+'`',issue:+id,issueUrl:'https://x/'+id,createdAt:at,startedAt:at,endedAt:at,leg:1,result:'DONE\nok',...x});
 settings.workers=JSON.stringify({11:j('11'),12:j('12',{grading:true,gradeAt:at+9e6})});settings.workers_seq='20';
 let clash=true;const comments={},told=[];let grade=null,n=100,merged=[];
 W._setDeps({repo:()=>({owner:'o',repo:'r'}),retryMs:0,slot:async()=>()=>{},tell:async t=>{told.push(t)},voice:null,keep:async()=>{},onDone:()=>null,siteLinks:async()=>[],saveNote:async()=>null,summarize:async()=>'',deadLinks:async()=>[],
  gradeJob:async()=>{while(!grade)await sleep(5);const g=grade;grade=null;return g},
  gh:async(p,o={})=>{
   if(/\/merges$/.test(p)){if(clash&&o.body.head==='worker/12')throw Object.assign(new Error('Merge conflict'),{status:409});merged.push(o.body.head);return{sha:'s'}}
   if(/\/issues$/.test(p))return{number:++n,html_url:'https://x/'+n};
   const c=/issues\/(\d+)\/comments/.exec(p);if(c){if(o.method==='POST'){(comments[c[1]]=comments[c[1]]||[]).push({body:o.body.body});return{}}return comments[c[1]]||[]}
   if(/compare/.test(p))return{files:[{filename:'docs/x.md'}],ahead_by:1};
   if(/git\/ref\//.test(p))return{object:{sha:'m'}};
   if(/runs/.test(p))return{workflow_runs:[]};return{}}});
 await W.list();const L=()=>W._list();
 const fin=(w)=>(comments[w.issue]=comments[w.issue]||[]).push({body:`<!-- worker-result status=done leg=${w.leg||1} -->\n**Worker #${w.id} — done** · branch: pushed \`${w.branch}\`\n\nDONE\nok`});
 assert.match(await W.ship('11, 12'),/NOTHING merged yet.*combining/s);
 await until(()=>Object.values(L()).some(w=>w.purpose==='rebase'&&w.issue));const fx=Object.values(L()).find(w=>w.purpose==='rebase');
 clash=false;fin(fx);
 await until(()=>Object.values(L()).some(w=>w.purpose==='integration'&&w.issue));const ic=Object.values(L()).find(w=>w.purpose==='integration');
 await sleep(40);const w=L()[12];
 W._report(w); // its grade is looked at (timer)
 if(!same){grade={grade:'C',grades:['C'],why:'w',fix:['Fix the real bug'],line:'My grade: C.',redo:'C'};await until(()=>w.leg===2&&w.status==='running'&&w.dispatchedAt);fin(w);}
 await until(()=>w.grading&&/grading/.test(w.progress));grade={grade:'A+',grades:['C','A+'],why:'',fix:[],line:'My grade: A+.',redo:''};
 await until(()=>told.some(t=>/Job 12"/.test(t)&&/✅/.test(t)));
 const t=told.find(x=>/Job 12"/.test(x)&&/✅/.test(x));
 if(same){assert.match(t,/You already said push/);assert.ok(!/Say "push"/.test(t))}else{assert.match(t,/Is it live\? Not yet\. Say "push"/);assert.ok(!/already said push/.test(t))}
 fin(ic);await until(()=>told.some(t=>/Integration check passed/.test(t)));await sleep(30);
 const st=(await W.statusText()).split('\n').find(l=>/Job 12/.test(l));
 if(same){assert.ok(w.shipped);assert.match(st,/shipped \(in main\)/)}
 else{assert.ok(!w.shipped&&w.shippedEarlier,'the fixed version is not in main');assert.match(st,/waiting to ship/);assert.match(await W.ship('12'),/^INTEGRATION CHECK running/)}
};
// Her C lands in the seconds the push is being merged: the push is of the run it took, and a clash fix never joins a job that is back at work.
const midMerge=async(clash)=>{
 for(const k of Object.keys(settings))delete settings[k];
 const at=Date.now();settings.workers=JSON.stringify({12:{id:'12',kind:'code',title:'Job 12',task:'t',status:'done',grading:true,gradeAt:at+9e6,branch:'worker/12',pushed:'pushed `worker/12`',issue:12,issueUrl:'https://x/12',createdAt:at,startedAt:at,endedAt:at,leg:1,result:'DONE\nok'}});settings.workers_seq='20';
 let n=100;W._setDeps({repo:()=>({owner:'o',repo:'r'}),retryMs:0,slot:async()=>()=>{},tell:async()=>{},voice:null,keep:async()=>{},onDone:()=>null,siteLinks:async()=>[],gradeJob:async()=>null,
  gh:async(p)=>{if(/\/merges$/.test(p)){const w=W._list()[12];Object.assign(w,{status:'running',leg:2,rerunCount:1,grading:false});if(clash)throw Object.assign(new Error('Merge conflict'),{status:409});return{sha:'s'}}
   if(/\/issues$/.test(p))return{number:++n,html_url:'https://x/'+n};if(/comments/.test(p))return[];if(/compare/.test(p))return{files:[{filename:'docs/x.md'}],ahead_by:1};if(/git\/ref\//.test(p))return{object:{sha:'m'}};if(/runs/.test(p))return{workflow_runs:[]};return{}}});
 await W.list();const out=await W.ship('12');
 if(clash){assert.match(out,/^NOTHING merged — "Job 12" went back to be fixed/);assert.ok(!Object.values(W._list()).some(w=>w.purpose==='rebase'),'no second job on its branch')}
 else{const b=Object.values(JSON.parse(settings.integration_pending))[0];assert.ok(b.runs['12'].startsWith('1:0:'),'the run that was pushed, not the one started since')}
};
(async()=>{const e=console.error;console.error=()=>{};process.on('exit',()=>{console.error=e});await play(false);W._setDeps(null);await play(true);W._setDeps(null);await midMerge(false);W._setDeps(null);await midMerge(true);console.error=e;console.log('push while it is graded: all passed');process.exit(0)})().catch(x=>{console.log('FAIL',x.message);process.exit(1)});
