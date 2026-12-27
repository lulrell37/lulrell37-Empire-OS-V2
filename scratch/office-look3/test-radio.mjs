// node test-radio.mjs : the radio's songs (radioSongs.js): in key, never empty, none alike; the stations play on by the clock
import {STATIONS,SONGS,onAir,notesAt,BARS,GAP,theme,partAt} from './src/radioSongs.js';
let bad=0;const ok=(c,m)=>{if(!c)bad++;console.log((c?'PASS ':'FAIL ')+m);};
ok(STATIONS.length===7&&STATIONS.every(s=>SONGS[s.id].length>=3),'seven stations, three songs or more each');
const all=Object.values(SONGS).flat();ok(new Set(all.map(s=>s.title)).size===all.length,all.length+' songs, no title twice');ok(all.every(s=>s.secs>70&&s.secs<230),'each a proper length: '+Math.round(Math.min(...all.map(s=>s.secs)))+' to '+Math.round(Math.max(...all.map(s=>s.secs)))+' s');
const prints=new Set();let off=0,wild=0,hush=0,loud=0,n=0;for(const S of all){let p='';for(let b=0;b<BARS;b++){let k=0;for(let i=0;i<16;i++){const L=notesAt(S,b*16+i);let v=0;for(const [w,m,l,a] of L){n++;k++;v+=a;if(!(l>0&&l<=16)||!(a>0&&a<=1.2))wild++;if(['sub','bass','keys','pad','lead'].includes(w)){if(!Number.isInteger(m)||m<24||m>90)wild++;if(!S.scale.includes((((m-S.key)%12)+12)%12)&&!(S.kit==='jazz'&&w==='bass'))off++;}if(w==='lead')p+=m+':'+l+' ';}loud=Math.max(loud,v);}if(!k)hush++;}prints.add(p);}
ok(!off,'every note in its key ('+n+' notes)');ok(!wild,'no note out of reach');ok(!hush,'no empty bar');ok(prints.size===all.length,'no two tunes the same');ok(loud<9,'never more than '+loud.toFixed(1)+' at once');
ok(all.every(S=>{const a=notesAt(S,20*16).map(String).join();return a===notesAt(S,20*16).map(String).join();}),'the same every time');
ok(all.every(S=>{const t=theme(S,true);return t.length>18&&t.length<90&&t.every((q,i)=>!i||q.s>t[i-1].s);}),'every hook is a tune, not a scale or a gap');
{const t0=1.8e12,a=onAir('crown',t0),b=onAir('crown',t0+30000);ok(a.song===b.song?Math.abs(b.pos-a.pos-30)<.01:b.i!==a.i,'half a minute on it is half a minute further in');const L=SONGS.crown,all_=L.reduce((s,q)=>s+q.secs+GAP,0),seen=new Set();for(let i=0;i<all_;i+=5)seen.add(onAir('crown',t0+i*1000).song.title);ok(seen.size===L.length,'every song comes round');ok(new Set(STATIONS.map(s=>Math.round(onAir(s.id,t0).pos))).size>4,'the stations are not in step');}
ok(partAt(BARS)===null&&notesAt(all[0],BARS*16).length===0,'it ends');ok(onAir('nope',0)===null,'no such station');
console.log(bad?bad+' FAILED':'ALL PASS');process.exit(bad?1:0);
