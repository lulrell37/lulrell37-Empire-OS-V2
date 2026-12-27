// The radio (GTA style, all of it ours): seven stations, each with its own songs, written here as rules and worked out note by note, the same every time. The stations play on whether
// he listens or not: what is on is worked out from the clock, so he comes in halfway through a song, like a real one. No recordings, nobody else's tunes. The sound itself is carRadio.js.
export const STATIONS=[
  {id:'crown',name:'Crown 94.5',sub:'Empire City hip-hop',kit:'trap',ad:'“Ninety-four five, the Crown. If you know, you are already listening.”'},
  {id:'velvet',name:'Velvet 101',sub:'Slow jams, all night',kit:'rnb',ad:'“Velvet One-Oh-One. Turn it down a little. Now come closer.”'},
  {id:'hope',name:'Greater Hope 88.7',sub:'Gospel from the Eastside',kit:'gospel',ad:'“Greater Hope Radio. Sunday comes seven days a week here.”'},
  {id:'tide',name:'High Tide 106',sub:'House from the beachfront',kit:'house',ad:'“High Tide. The sun is optional.”'},
  {id:'ironworks',name:'Ironworks 97.3',sub:'Rock, from the port',kit:'rock',ad:'“Ninety-seven three, the Ironworks. Wear ear protection.”'},
  {id:'bluehour',name:'Blue Hour 91.9',sub:'Jazz after dark',kit:'jazz',ad:'“This is the Blue Hour. Nobody is in a hurry.”'},
  {id:'dial',name:'Old Dial 89.1',sub:'Funk and soul, from the crates',kit:'funk',ad:'“Old Dial. We had it first and we kept the record.”'}];
const MAJ=[0,2,4,5,7,9,11],MIN=[0,2,3,5,7,8,10],DOR=[0,2,3,5,7,9,10],MIX=[0,2,4,5,7,9,10];
// [title, artist, bpm, key (midi), scale, chords as degrees, seed]
const BOOK={
  trap:[['Corner Office','Kid Marquee',142,45,MIN,[0,0,5,6],11],['Nobody Called It Luck','Eastside Vonn',136,42,MIN,[0,3,5,4],23],['Two Phones','Lady Tariff',148,47,MIN,[0,5,3,4],37],['Gate Code','Kid Marquee ft. Sable',130,40,MIN,[0,6,5,5],41]],
  rnb:[['Leave The Lamp On','Marlowe Reign',68,49,DOR,[0,3,6,2],53],['Slow Elevator','Sable',74,46,MIN,[5,6,0,2],61],['Say It To My Face','The Linwoods',72,51,DOR,[0,4,3,3],73]],
  gospel:[['Morning On Eastside Avenue','The Greater Hope Choir',92,53,MAJ,[0,3,0,4],83],['He Kept The Light On','Mother Odessa Pruitt',76,48,MAJ,[0,5,3,4],97],['Carry Me Over','The Greater Hope Choir',108,50,MIX,[0,6,3,0],101]],
  house:[['Boardwalk, 5 AM','Tessellate',122,45,MIN,[0,5,2,6],113],['Salt In Your Hair','Coda Marine',124,41,DOR,[0,3,0,6],127],['Lighthouse','Tessellate & Wren Oda',126,43,MIN,[5,6,0,0],131]],
  rock:[['Dead Man On The Gangway','Rust Cathedral',138,40,MIN,[0,5,6,0],149],['Second Shift','The Longshore',152,45,MIX,[0,6,3,0],157],['Cut The Brakes','Rust Cathedral',164,38,MIN,[0,2,6,5],163]],
  jazz:[['The Last Ferry','Idris Calloway Trio',112,46,DOR,[1,4,0,5],173],['Rain On The Awning','Nell Abernathy Quartet',88,51,MAJ,[1,4,0,5],181],['Blue Plate','Idris Calloway Trio',138,48,MIX,[0,3,0,4],191]],
  funk:[['Grease The Rail','Sonny Tolliver & The Overtime',106,52,DOR,[0,0,3,0],199],['Your Mama Said Hi','The Paper Crowns',98,45,MIX,[0,3,0,4],211],['Double Parked','Sonny Tolliver & The Overtime',112,50,DOR,[0,3,0,6],223]]};
// how a song goes: [part, bars]. Which players are in: d drums, b bass, c chords, l lead, p the wide sound underneath
const FORM=[['intro',4,'cp'],['verse',8,'dbc'],['verse',8,'dbcl'],['hook',8,'dbclp'],['break',4,'bcp'],['verse',8,'dbcl'],['hook',8,'dbclp'],['hook',8,'dbclp'],['out',4,'cp']];
export const BARS=FORM.reduce((s,f)=>s+f[1],0),GAP=2.2;
export const SONGS=Object.fromEntries(STATIONS.map(s=>[s.id,BOOK[s.kit].map(([title,by,bpm,key,scale,chords,seed])=>({title,by,bpm,key,scale,chords,seed,kit:s.kit,secs:BARS*16*(60/bpm/4)}))]));
// what a station is playing at this moment. pos: seconds into it (over song.secs = the words between two songs)
export function onAir(id,ms){const L=SONGS[id];if(!L)return null;const all=L.reduce((s,q)=>s+q.secs+GAP,0),off=STATIONS.findIndex(s=>s.id===id)*97.3;let p=((ms/1000+off)%all+all)%all;for(let i=0;i<L.length;i++){const len=L[i].secs+GAP;if(p<len)return {song:L[i],i,pos:p,talk:p>=L[i].secs};p-=len;}return {song:L[0],i:0,pos:0,talk:false};}
export const partAt=bar=>{let b=bar;for(const [name,n,who] of FORM){if(b<n)return {name,who,bar:b,of:n};b-=n;}return null;};
const h=(s,a)=>{const v=Math.sin(s*12.9898+a*78.233)*43758.5453;return v-Math.floor(v);};
export const deg=(S,d,o=0)=>{const n=S.scale.length,k=((d%n)+n)%n;return S.key+S.scale[k]+12*(Math.floor(d/n)+o);};
export const chordAt=(S,bar)=>S.chords[bar%S.chords.length];
// a tune out of one small idea: two bars, said, said again a little changed, said, answered. Falls on a note of the chord where the ear expects it
const THEMES=new Map();
export function theme(S,hook){const id=S.seed+(hook?1000:0);if(THEMES.has(id))return THEMES.get(id);const dense={trap:.46,rnb:.38,gospel:.42,house:.40,rock:.40,jazz:.50,funk:.48}[S.kit]+(hook?.06:0),rh=[];
  for(let i=0;i<32;i++){const w=i%8===0?1.5:i%4===0?1.15:i%2===0?.9:S.kit==='trap'||S.kit==='funk'||S.kit==='rnb'?.45:.12;if(h(id,i)<dense*w)rh.push(i);}if(!rh.includes(0))rh.unshift(0);
  let d=hook?4:2;const a=rh.map((s,i)=>{const r=h(id,i+50);d+=r<.2?-2:r<.48?-1:r<.6?0:r<.88?1:2;if(d>8)d-=3;if(d<-1)d+=3;return {s,d};});
  const out=[];for(let k=0;k<4;k++)for(let i=0;i<a.length;i++){const n=a[i];if(k===3&&n.s>19)continue;if(k===1&&n.s>=24)out.push({s:k*32+n.s,d:n.d+(h(id,i+90)<.5?1:-1)});else out.push({s:k*32+n.s,d:k===3&&i%3===2?n.d+2:n.d});}
  out.push({s:3*32+24,d:0,end:true});out.sort((x,y)=>x.s-y.s);out.forEach((n,i)=>n.l=Math.min(n.end?8:6,(i+1<out.length?out[i+1].s:128)-n.s)||1);THEMES.set(id,out);return out;}
// the notes that begin on this step (a sixteenth) of a song: [who, midi, length in steps, how hard]. who: kick snare clap hat open ride tom | bass | keys | pad | lead
export function notesAt(S,step){const bar=Math.floor(step/16),b=step%16,P=partAt(bar);if(!P)return[];const N=[],on=c=>P.who.includes(c),kit=S.kit,hook=P.name==='hook',last=P.bar===P.of-1,c=chordAt(S,bar),ch=(k,o=0)=>deg(S,c+k,o),r=a=>h(S.seed+a,step%64),add=(w,m,l,v)=>N.push([w,m,l,v]);
  if(on('d')){const fill=last&&b>=12&&(kit!=='house');
    if(kit==='trap'){const K=[[0,7,10],[0,3,10],[0,6,11],[0,7,14]][bar%4];if(K.includes(b))add('kick',0,1,b?.8:1);if(b===8)add('clap',0,1,1);if(b%2===0)add('hat',0,1,b%4?.55:.8);else if((bar%4===1&&b>11)||(bar%4===3&&b>4&&b<9)||(hook&&bar%2&&b>13))add('hat',0,1,.45);if(bar%4===3&&b===14)add('open',0,2,.6);if(fill&&b%1===0&&b>12)add('snare',0,1,.35+.12*(b-12));}
    else if(kit==='rnb'){if([0,7,10].includes(b))add('kick',0,1,b?.7:1);if(b===4||b===12)add('clap',0,1,.8);if(b%2===0)add('hat',0,1,b%4?.35:.5);if(b===15&&bar%2)add('hat',0,1,.3);if(b===14&&bar%4===3)add('open',0,2,.35);}
    else if(kit==='gospel'){if(b===0||b===8||(b===10&&bar%2))add('kick',0,1,.9);if(b===4||b===12){add('clap',0,1,hook?1:.75);if(hook)add('snare',0,1,.7);}if(b%2===0)add('hat',0,1,b%4?.5:.3);if(fill)add('tom',50-(b-12)*3,1,.7);if(hook&&P.bar===0&&b===0)add('open',0,8,.8);}
    else if(kit==='house'){if(b%4===0)add('kick',0,1,1);if(b===4||b===12)add('clap',0,1,.8);if(b%4===2)add('open',0,1,.6);if(b%2===1&&r(3)<.6)add('hat',0,1,.35);if(last&&b>11)add('snare',0,1,.3+.12*(b-12));}
    else if(kit==='rock'){if([0,6,8].includes(b)||(hook&&b===14))add('kick',0,1,1);if(b===4||b===12)add('snare',0,1,1);if(b%2===0)add(hook?'open':'hat',0,1,hook?.4:.7);if(fill)add('tom',52-(b-12)*3,1,.9);if(P.bar===0&&b===0)add('open',0,10,1);}
    else if(kit==='jazz'){if([0,4,7,8,12,15].includes(b))add('ride',0,2,b%8===4?.75:.55);if(b===4||b===12)add('hat',0,1,.4);if(r(5)<.09)add('snare',0,1,.25);if(b===0&&bar%2===0)add('kick',0,1,.35);}
    else{if([0,3,10].includes(b)||(b===6&&bar%2))add('kick',0,1,b?.8:1);if(b===4||b===12)add('snare',0,1,1);else if([7,9,15].includes(b))add('snare',0,1,.2);if(b%2===0||r(9)<.25)add(b===14&&bar%2?'open':'hat',0,1,b%4?.5:.75);if(fill&&b>13)add('snare',0,1,.6);}}
  if(on('b')){const lo=m=>{while(m>47)m-=12;while(m<29)m+=12;return m;},R=lo(ch(0)),F=lo(ch(4)),O=R+12;
    if(kit==='trap'){const K=[[0,7,10],[0,3,10],[0,6,11],[0,7,14]][bar%4],i=K.indexOf(b);if(i>=0)add('sub',i===2&&bar%2?F:R,(K[i+1]??16)-b,.95);}
    else if(kit==='rnb'){if(b===0)add('sub',R,6,.85);if(b===7)add('sub',R,3,.7);if(b===10)add('sub',F,4,.75);if(b===14&&bar%2)add('sub',lo(deg(S,chordAt(S,bar+1)-1)),2,.6);}
    else if(kit==='gospel'||kit==='jazz'){if(b%4===0){const nx=lo(ch(0)),to=lo(deg(S,chordAt(S,bar+1))),w=[nx,lo(ch(2)),F,to+(to>nx?-1:1)*(kit==='jazz'?1:2)];let m=w[b/4];if(kit==='gospel'&&b===12)m=lo(deg(S,chordAt(S,bar+1)+(to>nx?-1:1)));add('bass',m,3.6,b%8?.7:.85);}}
    else if(kit==='house'){if(b%4===2)add('bass',R,1.6,.9);if(b===7||b===15)add('bass',b===7?O:F,1,.6);}
    else if(kit==='rock'){if(b%2===0)add('bass',b===14&&bar%2?F:R,1.8,b%4?.75:.95);}
    else{const L=[[0,R,2],[3,R,1],[6,O,1],[8,lo(ch(6)),1],[10,F,2],[13,lo(ch(2)),1],[14,R,1]];for(const [s,m,l] of L)if(s===b&&(s!==13||bar%2))add('bass',m,l,s?.75:1);}}
  if(on('c')){const v=[0,2,4,6].map(k=>{let m=ch(k);while(m<55)m+=12;while(m>70)m-=12;return m;});let at=null;
    if(kit==='trap')at=b===0?[v.slice(0,3),14,.5]:null;else if(kit==='rnb')at=b===0?[v,7,.8]:b===10?[v,5,.6]:null;else if(kit==='gospel')at=b===0?[v.slice(0,3),7,.8]:b===8?[v.slice(0,3),4,.7]:b===14?[v.slice(0,3),2,.6]:null;
    else if(kit==='house')at=[0,3,6,11].includes(b)?[v.slice(0,3),1.6,b?.7:.85]:null;else if(kit==='rock'){const p=[ch(0),ch(4),ch(0)+12].map(m=>m-(ch(0)>52?12:0));at=hook?(b===0?[p,15,.9]:null):(b%2===0?[p,b%8===0?1.8:1,b%8===0?.85:.5]:null);}
    else if(kit==='jazz'){const w=[[0,7],[3,10],[6],[2,11]][(bar+S.seed)%4];at=w.includes(b)?[v,b===0?4:2.2,.65]:null;}else at=[2,6,7,11,14].includes(b)&&!(b===7&&bar%2)?[v.slice(1),.9,b===2?.8:.6]:null;
    if(at)for(const m of at[0])add('keys',m,at[1],at[2]/Math.sqrt(at[0].length));}
  if(on('p')&&b===0)for(const k of [0,2,4]){let m=ch(k);while(m<48)m+=12;while(m>62)m-=12;add('pad',m,16,.4);}
  if(on('l')){const T=theme(S,hook),s=((P.bar%8)*16+b),n=T.find(q=>q.s===s);if(n){let d=n.d;if(s%8===0||n.end){let best=d,q=9;for(let k=d-2;k<=d+2;k++){const g=(((k-c)%7)+7)%7;if([0,2,4].includes(g)&&Math.abs(k-d)<q){best=k;q=Math.abs(k-d);}}d=best;}
      let m=deg(S,d);while(m<62)m+=12;while(m>81)m-=12;add('lead',m,n.l*(kit==='trap'?.8:.92),.6+.25*(s%8===0));}}
  return N;}
