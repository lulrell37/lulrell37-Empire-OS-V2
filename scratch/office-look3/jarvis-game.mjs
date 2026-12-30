// J.A.R.V.I.S.'s way to change the game (owner, 2026-12-30: "jarvis will be handling game updates soon"). Needs nothing from the owner's workspace: the live game is
// the starting point, only the changed files are built, tested against the live ones and sent, so an update is one small piece instead of 4.7 GB. How to use it: JARVIS.md
//   node jarvis-game.mjs status            what is live, what is waiting for his yes, what this branch would change
//   node jarvis-game.mjs build             builds this branch's code on top of the live game -> dist/jarvis
//   node jarvis-game.mjs test [file.mjs …] opens that build and checks it; with names, runs those tests on it too
//   node jarvis-game.mjs stage "words"     uploads it NEXT TO the live game. Nothing he plays changes
//   node jarvis-game.mjs publish <version> --his-yes "his exact words"     puts the staged one live. Only after he saw the list and said yes
//   node jarvis-game.mjs back --his-yes "his exact words"                  puts the game before the last update back
import {execFileSync,spawnSync} from 'child_process';import fs from 'fs';import path from 'path';import os from 'os';import crypto from 'crypto';
process.chdir(path.dirname(new URL(import.meta.url).pathname));
const REPO=process.env.GITHUB_REPOSITORY||'lulrell37/lulrell37-Empire-OS-V2',TAG='empire-city',LIST='empire-city.json',NEXT='empire-city-next.json',PREV='empire-city-prev.json',OUT='dist/jarvis';
const CITY=(process.env.EMPIRE_URL||'https://lulrell-37-empire-os-v-2--lulrell37.replit.app').replace(/\/$/,'')+'/city/';
// the code the live game was built from, for the one published before the list carried it
const FIRST={'20261230203716':'02bd7536'};
const [cmd,...args]=process.argv.slice(2),stop=m=>{console.error('STOPPED: '+m);process.exit(1);},git=(...a)=>execFileSync('git',a,{encoding:'utf8',maxBuffer:1e8}).trim(),gh=(...a)=>execFileSync('gh',[...a,'-R',REPO],{encoding:'utf8',maxBuffer:1e8});
const names=()=>JSON.parse(gh('release','view',TAG,'--json','assets')).assets.map(a=>a.name);
const take=n=>{const d=fs.mkdtempSync(path.join(os.tmpdir(),'jg-'));try{gh('release','download',TAG,'-p',n,'-D',d);return fs.readFileSync(path.join(d,n));}finally{fs.rmSync(d,{recursive:true,force:true});}};
const list=n=>names().includes(n)?JSON.parse(take(n)):null;
const put=(n,b)=>{const d=fs.mkdtempSync(path.join(os.tmpdir(),'jg-')),f=path.join(d,n);fs.writeFileSync(f,b);try{for(let i=1;;i++)try{gh('release','upload',TAG,f,'--clobber');break;}catch(e){if(i>=3)throw e;}}finally{fs.rmSync(d,{recursive:true,force:true});}};
const sha=b=>crypto.createHash('sha256').update(b).digest('hex'),page=async()=>{const r=await fetch(CITY,{cache:'no-store'});if(!r.ok)stop(`the live game didn't answer (${r.status})`);return r.text();},code=h=>(/type="module" src="(a\/[0-9a-f]{16}\.js)"/.exec(h)||[])[1];
const madeFrom=l=>l.commit||FIRST[l.version]||'';
const V=()=>new Date().toISOString().replace(/\D/g,'').slice(0,14);
// a whole little archive of its own, the last piece of the list: the server lays it over the game it has
function pack(dir,files){const f=path.join(os.tmpdir(),`jg-${process.pid}.tar.gz`);execFileSync('tar',['-czf',f,'-C',dir,...files]);const b=fs.readFileSync(f);fs.rmSync(f);return b;}
function changes(from){return {log:git('log','--oneline','--no-merges',`${from}..HEAD`,'--','.'),stat:git('diff','--stat',from,'HEAD','--','.')};}
// never build over somebody else's live work, and never from files nobody saved
function clean(l){const from=madeFrom(l);if(!from)stop('the live game doesn\'t say which code it was built from. Ask Mr. Burrus before going on.');
  try{git('merge-base','--is-ancestor',from,'HEAD');}catch{stop(`this branch does not have the live game's code in it (${from}). Merge main first: git fetch origin main && git merge origin/main`);}
  if(git('status','--porcelain','--','.'))stop('commit your changes first: what goes live must be what is saved');return from;}
const yes=()=>{const i=args.indexOf('--his-yes'),w=i>=0&&String(args[i+1]||'').trim();if(!w)stop('only with Mr. Burrus\'s own yes to the list of changes: --his-yes "his exact words"');return w;};

if(cmd==='status'){const l=list(LIST),n=list(NEXT),from=madeFrom(l);console.log(`LIVE: version ${l.version}, built from ${from||'(not recorded)'}${l.words?`: ${l.words}`:''}`);
  console.log(n&&n.from===l.version?`WAITING FOR HIS YES: version ${n.version}: ${n.words}`:'Nothing staged.');if(from){const c=changes(from);console.log(c.stat?`\nTHIS BRANCH CHANGES, compared with what is live:\n${c.log}\n${c.stat}`:'\nThis branch is the same as what is live.');}}
else if(cmd==='build'){const l=list(LIST);clean(l);const h=await page();fs.rmSync(OUT,{recursive:true,force:true});fs.mkdirSync(OUT+'/a',{recursive:true});fs.writeFileSync(OUT+'/index.html',h);fs.writeFileSync('dist/jarvis-base.json',JSON.stringify({version:l.version,code:code(h),html:sha(h)}));
  if(!fs.existsSync('node_modules/esbuild'))execFileSync('npm',['ci','--no-audit','--no-fund'],{stdio:'inherit'});const r=spawnSync('node',['js-build.mjs',OUT],{stdio:'inherit'});if(r.status)stop('it did not build');
  console.log(`built: ${fs.readdirSync(OUT+'/a').length} new files. Live runs ${code(h)}, this is ${code(fs.readFileSync(OUT+'/index.html','utf8'))}. Next: node jarvis-game.mjs test`);}
else if(cmd==='test'){if(!fs.existsSync(OUT+'/index.html'))stop('build first');const env={...process.env,LOOK3_DIR:path.resolve(OUT),LOOK3_LIVE:CITY},did=[];
  for(const f of ['jarvis-smoke.mjs',...args]){if(!fs.existsSync(f))stop(`no such test: ${f}`);const r=spawnSync('node',[f],{env,stdio:'inherit',timeout:15*60e3});did.push(`${r.status===0?'PASS':'FAIL'} ${f}`);}
  const ok=did.every(x=>x.startsWith('PASS'));fs.writeFileSync('dist/jarvis-tested.json',JSON.stringify({ok,did,html:sha(fs.readFileSync(OUT+'/index.html'))}));console.log(did.join('\n'));process.exit(ok?0:1);}
else if(cmd==='stage'){const words=args.join(' ').trim();if(!words)stop('say in plain words what he will see: stage "you can swim in the river"');const l=list(LIST),from=clean(l),base=JSON.parse(fs.readFileSync('dist/jarvis-base.json','utf8')),h=fs.readFileSync(OUT+'/index.html');
  if(base.version!==l.version)stop('a newer game went live since this was built. Merge main, build and test again');
  const t=fs.existsSync('dist/jarvis-tested.json')?JSON.parse(fs.readFileSync('dist/jarvis-tested.json','utf8')):{};if(!t.ok||t.html!==sha(h))stop('this exact build has not passed its test');
  const v=V(),b=pack(OUT,['index.html','a']),name=`city-${v}.patch`;put(name,b);put(`city-${v}.before.html`,Buffer.from(await page()));
  put(NEXT,JSON.stringify({...l,version:v,unpacked:l.unpacked+b.length*5,parts:[...l.parts,{name,size:b.length,sha256:sha(b)}],commit:git('rev-parse','HEAD'),from:l.version,words,tests:t.did}));
  const c=changes(from);console.log(`STAGED version ${v} (${(b.length/1e6).toFixed(1)} MB). Nothing he plays has changed.\n\nWHAT CHANGED, from the live code ${from} to this one:\n${c.log}\n${c.stat}\n\nTests: ${t.did.join(', ')}\n\nNow give him the list: (a) changed because he asked, (b) changed that he did not ask for, (c) not sure. Then wait for his yes.`);}
else if(cmd==='publish'){const w=yes(),v=args[0],n=list(NEXT),l=list(LIST);if(!n||n.version!==v)stop(`version ${v} is not the staged one (${n?n.version:'nothing is staged'})`);if(n.from!==l.version)stop('the live game changed since this was staged. Build, test and stage again');
  const N=names();for(const p of n.parts)if(!N.includes(p.name))stop(`piece ${p.name} is missing`);put(PREV,JSON.stringify(l));put(LIST,JSON.stringify({...n,yes:w,at:new Date().toISOString()}));await live(n);}
else if(cmd==='back'){const w=yes(),l=list(LIST),h=`city-${l.version}.before.html`;if(!l.from||!names().includes(h))stop('the live game is not one of these small updates: there is nothing to put back here');
  const p=list(PREV),d=fs.mkdtempSync(path.join(os.tmpdir(),'jg-')),v=V();fs.writeFileSync(d+'/index.html',take(h));const b=pack(d,['index.html']),name=`city-${v}.patch`;fs.rmSync(d,{recursive:true,force:true});put(name,b);
  const n={...l,version:v,parts:[...l.parts,{name,size:b.length,sha256:sha(b)}],commit:p&&p.version===l.from?madeFrom(p):'',from:'',words:`put back to the game before "${l.words}"`,yes:w,at:new Date().toISOString()};put(LIST,JSON.stringify(n));await live(n);}
else stop('status | build | test | stage "words" | publish <version> --his-yes "…" | back --his-yes "…"');
// done only when his server really serves it (it looks every 10 minutes)
async function live(n){const want=code(execFileSync('tar',['-xzOf','-','index.html'],{input:take(n.parts.at(-1).name),encoding:'utf8',maxBuffer:1e8})),t0=Date.now();if(process.env.JG_NOWAIT)return console.log('sent '+want);
  while(Date.now()-t0<25*60e3){try{if(code(await page())===want){console.log(`LIVE: version ${n.version}. Tell him to close the game everywhere and open it again.`);return;}}catch(e){}await new Promise(r=>setTimeout(r,20e3));}
  stop('it was sent but his server is not serving it after 25 minutes. Look at GET /diag for "city failed". Never tell him it is live');}
