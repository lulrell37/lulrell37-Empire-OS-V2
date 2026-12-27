// Runs the game's checks and keeps every result in out/suite (survives a cut-off session: finished ones are skipped).
//   node suite.mjs            all that have no result for this build yet      node suite.mjs plain|browser   only one kind
//   node suite.mjs report     what passed, failed, timed out                  node suite.mjs again           only the failed ones
//   node suite.mjs test-a.mjs test-b.mjs   just these, again
import fs from 'fs';import {spawn} from 'child_process';
const D='out/suite/',J=+(process.env.JOBS||4),args=process.argv.slice(2),all=fs.readdirSync('.').filter(f=>/^test-.*\.mjs$/.test(f)).sort();fs.mkdirSync(D,{recursive:true});
const rf=f=>D+f.replace('.mjs','.json'),load=()=>{const R={};for(const f of all)try{R[f]=JSON.parse(fs.readFileSync(rf(f),'utf8'));}catch{}return R;},src=Math.max(...fs.readdirSync('src').map(f=>fs.statSync('src/'+f).mtimeMs)),build=(fs.readFileSync('dist/city/index.html','utf8').match(/a\/[0-9a-f]+\.js/g)||[]).join();
const browser=f=>/\blaunch\b|127\.0\.0\.1/.test(fs.readFileSync(f,'utf8')),id=f=>browser(f)?build+fs.statSync(f).mtimeMs:'plain'+src+'/'+fs.statSync(f).mtimeMs;
const put=(f,r)=>{fs.writeFileSync(rf(f)+'.tmp',JSON.stringify(r,null,1));fs.renameSync(rf(f)+'.tmp',rf(f));};
const report=()=>{const R=load();let n=[0,0,0];for(const f of all){const r=R[f];if(!r||r.id!==id(f)){n[2]++;continue;}if(r.ok)n[0]++;else{n[1]++;console.log(`${r.why} ${f} ${r.s}s\n   ${(r.fails||[]).join('\n   ')}`);}}console.log(`passed ${n[0]}, not passed ${n[1]}, not run ${n[2]} of ${all.length}`);};
if(args[0]==='report'){report();process.exit(0);}
const R=load(),named=args.filter(a=>a.endsWith('.mjs'));
const list=named.length?named:all.filter(f=>{const r=R[f],cur=r&&r.id===id(f);if(args.includes('again'))return cur&&!r.ok;if(args.includes('plain')&&browser(f))return false;if(args.includes('browser')&&!browser(f))return false;return !cur;});
const LIMIT=+(process.env.LIMIT||600)*1000;
const SPLIT={'test-go-round.mjs':4}; // long ones that can be cut up themselves (PART=n/of)
const one=f=>new Promise(res=>{const t=Date.now(),log=D+f.replace('.mjs','.log'),out=fs.openSync(log,'w'),N=SPLIT[f],c=N?spawn('bash',['-c',`p=();for i in $(seq 0 ${N-1});do PART=$i/${N} "${process.execPath}" ${f} & p+=($!);done;x=0;for q in ${'${p[@]}'};do wait $q||x=1;done;exit $x`],{stdio:['ignore',out,out]}):spawn(process.execPath,['--max-old-space-size=2048',f],{stdio:['ignore',out,out]});let late=false;
  const k=setTimeout(()=>{late=true;c.kill('SIGTERM');setTimeout(()=>c.kill('SIGKILL'),4000).unref();},LIMIT);
  c.on('exit',(code,sig)=>{clearTimeout(k);fs.closeSync(out);const s=fs.readFileSync(log,'utf8'),fails=s.split('\n').filter(l=>/^\s*(FAIL|✗|not ok|x )|memory guard|Error:/i.test(l)).slice(0,12).map(l=>l.slice(0,260)),ok=!late&&code===0&&!fails.length;
    const r={ok,why:ok?'ok':late?'TIME':/memory guard|not starting a browser/.test(s)?'MEMORY':'FAIL',code:code??sig,s:Math.round((Date.now()-t)/1000),fails,id:id(f)};put(f,r);console.log(`${r.why} ${f} ${r.s}s ${ok?'':fails[0]||s.trim().split('\n').pop().slice(0,200)}`);res();});});
// plain checks run J at once; browser checks strictly one at a time (one test browser on this 8 GB machine)
const P=list.filter(f=>!browser(f)),B=list.filter(browser),lane=async q=>{while(q.length)await one(q.shift());};const big=P.filter(f=>SPLIT[f]),small=P.filter(f=>!SPLIT[f]);await Promise.all(Array.from({length:J},()=>lane(small)));await lane(big);await lane(B); // browser last and alone: sharing the processor makes pages load three times slower
report();
