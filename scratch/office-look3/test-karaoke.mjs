// node test-karaoke.mjs: the song book and the scoring at The Night Shift, and the room's plan (karaokeSongs.js, karaokeIn.js). No browser.
import {SONGS,score,judge,plain,grade,reward,syllables,chord,LANES} from './src/karaokeSongs.js';import {karaokePlan,KARA,ROOMS} from './src/karaokeIn.js';
let n=0,bad=0;const ok=(c,m)=>{n++;if(!c){bad++;console.log('FAIL '+m);}};
ok(SONGS.length===8&&new Set(SONGS.map(s=>s.id)).size===8&&new Set(SONGS.map(s=>s.name)).size===8,'eight songs, all different');
for(const S of SONGS){const K=score(S);ok(S.words.length===4&&S.chorus.length===4,S.id+' has a verse and a hook');
  for(const l of [...S.words,...S.chorus])ok(syllables(l).length===8,`${S.id}: “${l}” is ${syllables(l).length} syllables, the tune has 8`);
  for(const t of [S.verse,S.hook])ok(t.length===8&&t.reduce((a,q)=>a+q[1],0)<=8,S.id+' tune fits its two bars');
  ok(K.notes.length===64&&K.notes.every((q,i)=>!i||q.t>=K.notes[i-1].t+K.notes[i-1].len-1e-6),S.id+' notes follow each other');ok(K.notes.every(q=>q.len>.13&&q.lane>=0&&q.lane<LANES&&q.m>55&&q.m<95),S.id+' notes can be sung '+Math.min(...K.notes.map(q=>q.len)).toFixed(2));
  ok(K.end>25&&K.end<75,S.id+' lasts '+K.end.toFixed(0)+' s');ok(K.lines.every(l=>!l.text.includes('-')),S.id+' shows clean words');for(let b=0;b<8;b++)ok(chord(S,b).length>=3&&chord(S,b).every(m=>m>40&&m<84),S.id+' chord '+b);
  // perfect, silent, held all the way through, late by a tenth, every other note
  const all=K.notes.map(q=>[q.t,q.t+q.len]),J=s=>judge(K.notes,s).score;ok(J(all)===100,S.id+' perfect is '+J(all));ok(J([])===0,S.id+' silence is 0');const hold=J([[0,K.end]]);ok(hold<72,S.id+' holding from start to end is '+hold);ok(J(all.map(([a,b])=>[a+.09,b+.06]))>=78,S.id+' a little late is '+J(all.map(([a,b])=>[a+.09,b+.06])));const half=J(all.filter((_,i)=>i%2));ok(half>30&&half<65,S.id+' half the notes is '+half);ok(judge(K.notes,all).best===64,'longest run');}
for(let c=0;c<=10;c+=2)for(const l of [1,2,3])for(const r of [0,.5,1]){const v=plain(c,l,r);ok(v>=18&&v<=99,'plain '+v);}ok(plain(10,1,.5)>plain(0,1,.5)+30,'charisma carries it');
ok(grade(100)[1]==='S'&&grade(80)[1]==='A'&&grade(0)[1]==='D','grades');ok(reward(95).tip===40&&reward(95,true).tip===0&&reward(50).tip===0,'tips only on the stage, only for a good one');
const p=karaokePlan(),F=p.floors[0];ok(!p.lost.length,'every opening is on a wall');ok(ROOMS.length===3&&ROOMS.every(q=>F.uses.some(u=>u.use==='nsroom'&&u.label===q.name)),'three private rooms');for(const k of ['nsstage','nskj','nsbar','nscards','nsseat'])ok(F.uses.some(u=>u.use===k),k+' is there');
for(const [k,x,y,z,yaw] of KARA.screens){const nx=x+Math.sin(yaw)*.5,nz=z+Math.cos(yaw)*.5;ok(F.rooms.some(r=>nx>r.x0&&nx<r.x1&&nz>r.z0&&nz<r.z1&&(k==='main'?r.id==='main':r.id===k)),`the ${k} screen faces into its room`);ok(!F.blocks.some(b=>false),'');}
for(const u of F.uses.filter(u=>u.use==='nsroom'))ok(!F.blocks.some(b=>6.3>b[0]&&6.3<b[2]&&u.go[1]+.05>b[1]&&u.go[1]+.05<b[3]),u.label+': room to stand and sing');
console.log(bad?`${bad} of ${n} FAILED`:`ALL PASS (${n} checks)`);process.exit(bad?1:0);
